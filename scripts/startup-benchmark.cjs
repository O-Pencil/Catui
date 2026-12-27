/**
 * [WHO]: Offline CLI help, first input, first completion request and MCP readiness timing
 * [FROM]: Node child_process, fs, os, path, util and local fixtures
 * [TO]: npm run benchmark, benchmark:save and benchmark:compare
 * [HERE]: scripts/startup-benchmark.cjs - cold and warm CLI probes
 */
const { spawn } = require("node:child_process");
const { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join, dirname } = require("node:path");
const { pathToFileURL } = require("node:url");
const { parseArgs } = require("node:util");

const root = join(__dirname, "..");
const fixture = (name) => join(__dirname, "benchmarks", name);

function summarize(samples) {
	if (!samples.length) return null;
	const sorted = [...samples].sort((a, b) => a - b);
	const percentile = (p) => sorted[Math.ceil(p * sorted.length) - 1];
	return { samples: samples.length, p50Ms: percentile(0.50), p95Ms: percentile(0.95) };
}

function seed(home) {
	const cwd = join(home, "project");
	const agent = join(home, "agent");
	mkdirSync(cwd);
	mkdirSync(agent);
	const write = (file, value) => writeFileSync(join(agent, file), JSON.stringify(value));
	write("models.json", { providers: { bench: {
		baseUrl: "https://benchmark.invalid/v1", api: "openai-completions", apiKey: "fixture",
		models: [{ id: "offline", name: "Offline", input: ["text"], contextWindow: 128000, maxTokens: 512 }],
	} } });
	write("settings.json", { defaultProvider: "bench", defaultModel: "offline", autoUpdate: "never" });
	const mcpConfig = { mcpServers: [
		...["filesystem", "sequential-thinking", "memory"].map((id) => ({ id, enabled: false })),
		{ id: "probe", name: "Probe", command: process.execPath, args: [fixture("startup-mcp.cjs")], enabled: true, transport: "stdio" },
	] };
	write("mcp.json", mcpConfig);
	// The interactive persona reload activates its own MCP configuration.
	mkdirSync(join(agent, "personas", "probe"), { recursive: true });
	writeFileSync(join(agent, "personas", "probe", "CATUI.md"), "Benchmark persona.");
	write("persona.json", { activePersonaId: "probe" });
	write(join("personas", "probe", "mcp.json"), mcpConfig);
	// Keep credentials, user config, plugins and project data out of the measurement.
	const env = {
		HOME: home, USERPROFILE: home, CATUI_CODING_AGENT_DIR: agent, MCP_CONFIG_PATH: join(agent, "mcp.json"),
		CATUI_PROFILE_STARTUP: "1", CATUI_SKIP_VERSION_CHECK: "1", NODE_ENV: "production",
		npm_config_offline: "true", PATH: process.env.PATH, TERM: "xterm-256color",
	};
	for (const key of ["SystemRoot", "COMSPEC", "TEMP", "TMP", "TMPDIR"]) {
		if (process.env[key]) env[key] = process.env[key];
	}
	return { cwd, env };
}

function runChild(kind, directory, cli, timeoutMs) {
	const args = [...cli];
	if (kind !== "help") args.unshift("--require", fixture("startup-offline.cjs"));
	if (kind === "help") args.push("--help");
	else args.push("--model", "bench/offline", "--no-session");
	if (kind === "print") args.push("--offline", "--print", "--fail-on-agent-error", "Return benchmark-ok");
	return new Promise((resolve, reject) => {
		const start = performance.now();
		const child = spawn(process.execPath, args, { ...directory, stdio: ["ignore", "pipe", "pipe"] });
		const timeout = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
		let stdout = "";
		let stderr = "";
		let closing = false;
		child.stdout.on("data", (chunk) => { stdout += chunk; });
		child.stderr.on("data", (chunk) => {
			stderr += chunk;
			if (kind === "tui" && !closing && /\[profile\] interactive_mcp_(ready|empty):/.test(stderr)) {
				closing = true;
				child.kill("SIGTERM");
			}
		});
		child.on("error", (error) => {
			clearTimeout(timeout);
			reject(error);
		});
		child.on("close", (code, signal) => {
			clearTimeout(timeout);
			try {
				if (code !== 0) throw new Error(`${kind} exited with ${signal ?? code}. ${stderr.slice(-600)}`);
				const checkpoint = (name) => {
					const line = stderr.split("\n").find((value) => value.startsWith(`[profile] ${name}: `));
					const value = Number.parseFloat(line?.split(": ")[1]);
					if (!Number.isFinite(value)) throw new Error(`Missing ${name}. Rebuild dist or use --source. ${stderr.slice(-400)}`);
					return value;
				};
				if (kind === "help") {
					if (!stdout.includes("--print")) throw new Error("CLI help is incomplete. Rebuild dist or use --source.");
					resolve({ help: Math.round(performance.now() - start) });
				} else if (kind === "print") {
					if (!stdout.includes("benchmark-ok")) throw new Error(`Missing offline response. ${stderr.slice(-400)}`);
					resolve({ firstRequest: checkpoint("offline_request_ready") });
				} else {
					resolve({ firstInput: checkpoint("interactive_input_ready"), mcp: checkpoint("interactive_mcp_ready") });
				}
			} catch (error) {
				reject(error);
			}
		});
	});
}

async function run(argv = process.argv.slice(2)) {
	const { values } = parseArgs({ args: argv, options: {
		runs: { type: "string", default: "5" }, output: { type: "string" }, baseline: { type: "string" },
		compare: { type: "boolean" }, source: { type: "boolean" }, timeout: { type: "string", default: "60000" },
	} });
	const runs = Number(values.runs);
	const timeout = Number(values.timeout);
	if (!Number.isSafeInteger(runs) || runs <= 0 || !Number.isSafeInteger(timeout) || timeout <= 0) {
		throw new Error("--runs and --timeout must be positive integers");
	}
	const dist = join(root, "dist", "cli.js");
	const source = values.source || !existsSync(dist);
	const cli = source ? ["--import", pathToFileURL(require.resolve("tsx")).href, join(root, "cli.ts")] : [dist];
	const report = {
		version: 2, timestamp: new Date().toISOString(), entry: source ? "source" : "dist", runs,
		method: "Fresh and reused isolated profiles. Help measures wall time. Other samples use Node process time at readiness.",
		results: {}, failures: [],
	};
	for (const kind of ["help", "print", "tui"]) {
		const samples = { cold: [], warm: [] };
		for (let i = 0; i < runs; i++) {
			const home = mkdtempSync(join(tmpdir(), "catui-benchmark-"));
			try {
				const directory = seed(home);
				for (const phase of ["cold", "warm"]) {
					try {
						const sample = await runChild(kind, directory, cli, timeout);
						samples[phase].push(sample);
						console.error(`${kind} ${phase} ${i + 1}/${runs} ${JSON.stringify(sample)}`);
					} catch (error) {
						report.failures.push({ kind, phase, message: error.message });
						console.error(error.message);
						break;
					}
				}
			} finally {
				rmSync(home, { recursive: true, force: true });
			}
		}
		const metrics = kind === "tui" ? ["firstInput", "mcp"] : [kind === "help" ? "help" : "firstRequest"];
		for (const name of metrics) {
			report.results[name] = Object.fromEntries(Object.entries(samples)
				.map(([phase, list]) => [phase, summarize(list.map((sample) => sample[name]))]));
		}
	}
	if (values.baseline) {
		const baseline = JSON.parse(readFileSync(values.baseline, "utf8"));
		if (baseline.version !== report.version || baseline.entry !== report.entry || baseline.failures?.length) {
			throw new Error("Baseline must be a successful v2 report from the same entry path");
		}
		report.comparison = [];
		for (const [metric, phases] of Object.entries(report.results)) {
			for (const [phase, value] of Object.entries(phases)) {
				const before = baseline.results[metric]?.[phase];
				if (!value || !before) continue;
				const delta = value.p95Ms - before.p95Ms;
				report.comparison.push({ metric, phase, p95DeltaMs: delta, regression: delta > 10 && delta > before.p95Ms * 0.1 });
			}
		}
	}
	const json = JSON.stringify(report, null, 2) + "\n";
	if (values.output) {
		mkdirSync(dirname(values.output), { recursive: true });
		writeFileSync(values.output, json);
	}
	process.stdout.write(json);
	if (report.failures.length) process.exitCode = 1;
}

module.exports = { runChild, seed, summarize };
if (require.main === module) run().catch((error) => {
	console.error(error.message);
	process.exitCode = 1;
});
