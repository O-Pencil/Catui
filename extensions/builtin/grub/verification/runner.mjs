/**
 * [WHO]: Runs bounded example checks and refactor snapshots using a task or standalone spec.
 * [FROM]: Node test, worker threads, filesystem, crypto, optional project tsx and user-supplied modules.
 * [TO]: Grub foreground verification, direct Node commands and isolated tests.
 * [HERE]: extensions/builtin/grub/verification/runner.mjs copied to phase-specific task files.
 */
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isMainThread, MessageChannel, Worker, workerData } from "node:worker_threads";

const file = fileURLToPath(import.meta.url);
const directory = dirname(file);
const executable = basename(file, ".mjs");
const standalone = executable === "runner";
const publicSeed = 0x4a9bc721;
// The random task id stays fixed across retries and restarts. Re-running the
// same faulty patch must never get a different set of acceptance inputs.
const taskId = standalone ? "standalone-v1" : basename(directory);
const holdoutSeed = createHash("sha256").update("grub-holdout/" + taskId).digest().readUInt32LE();
const maxValueBytes = 16 * 1024;
const timeoutMs = 30_000;

class Diagnostic extends Error {}

function readSmall(path) {
	const stat = lstatSync(path, { throwIfNoEntry: false });
	if (!stat) throw new Diagnostic("Missing verifier file. Check the spec path.");
	// Absolute standalone paths can include system directory aliases such as /var on macOS.
	if (!stat.isFile() || stat.nlink !== 1 || stat.size < 1 || stat.size > 128 * 1024 ||
		(!standalone && realpathSync(path) !== path)) {
		throw new Diagnostic("Expected a small regular file without links.");
	}
	return readFileSync(path);
}

function frozenDigest() {
	try {
		const state = JSON.parse(readSmall(join(directory, "state.json")));
		const contract = state.task.contract;
		if (contract.kind === "refactor" && contract.baseline?.kind === "refactor" &&
			contract.baseline.phase === "baseline" && /^[a-f0-9]{64}$/.test(contract.baseline.corpus)) {
			return contract.baseline.corpus;
		}
	} catch { /* Malformed state cannot grant a comparison. */ }
	throw new Diagnostic("Missing or invalid refactor baseline in state.json.");
}

// Choose the policy before importing any spec. Only a direct runner invocation
// may supply an input path or a snapshot digest via command-line arguments.
function invocation() {
	if (!standalone) {
		const match = /^(baseline|candidate)(?:-(feature|refactor|checks))?$/.exec(executable);
		if (!match) throw new Diagnostic("Unknown Grub verifier phase.");
		const [, phase, kind = "bugfix"] = match;
		const reference = phase === "candidate" && kind === "refactor" ? frozenDigest() : undefined;
		return { phase, kind, reference, path: join(directory, "spec.mjs") };
	}
	const args = process.argv.slice(2);
	const name = args.pop();
	if (name?.endsWith(".mjs") && !name.startsWith("-")) {
		const path = resolve(name);
		if (!args.length) return { phase: "candidate", kind: "feature", path };
		if (args.length === 1 && args[0] === "--snapshot") return { phase: "baseline", kind: "refactor", path };
		if (args.length === 2 && args[0] === "--compare" && /^[a-f0-9]{64}$/.test(args[1])) {
			return { phase: "candidate", kind: "refactor", path, reference: args[1] };
		}
	}
	throw new Diagnostic("Usage: node runner.mjs [--snapshot | --compare <digest>] <spec.mjs>");
}

// Keep the sequence identical on every Node version. Never use Math.random for public inputs.
function randomSource(seed) {
	return () => {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		return seed / 0x100000000;
	};
}

// Reject values that JSON would silently discard or coerce. Sorting keys also makes
// structural equality, distinct inputs and the corpus digest agree.
function encode(value, label) {
	let budget = maxValueBytes;
	function invalid() {
		throw new Diagnostic(`${label} must produce a JSON value within 16 KiB and 32 levels.`);
	}
	function normalize(item, depth) {
		if (depth > 32 || --budget < 0) invalid();
		if (item === null || typeof item === "boolean" || Number.isFinite(item)) return item;
		if (typeof item === "string") {
			budget -= item.length;
			if (budget < 0) invalid();
			return item;
		}
		if (typeof item !== "object") invalid();
		const array = Array.isArray(item);
		if (!array && ![null, Object.prototype].includes(Object.getPrototypeOf(item))) invalid();
		const keys = Object.keys(item);
		if (keys.length > budget || Reflect.ownKeys(item).length !== keys.length + Number(array)) invalid();
		if (array) {
			if (keys.length !== item.length || keys.some((key, i) => key !== String(i))) invalid();
			return item.map(child => normalize(child, depth + 1));
		}
		return Object.fromEntries(keys.sort().map(key => {
			budget -= key.length;
			return [key, normalize(item[key], depth + 1)];
		}));
	}
	const json = JSON.stringify(normalize(value, 0));
	if (Buffer.byteLength(json) > maxValueBytes) invalid();
	return json;
}

async function invoke(fn, label, ...args) {
	try {
		return encode(await fn(...args), label);
	} catch (error) {
		if (error instanceof Diagnostic) throw error;
		throw new Diagnostic(`${label} threw an error. Return a JSON value for every input.`);
	}
}

// Expand only string values, never keys or executable source. Each draw
// substitutes the same identifier and number across the entire example.
function expand(pattern, random) {
	const n = 1 + Math.floor(random() * 0x7fffffff);
	const id = "v" + n.toString(36);
	return JSON.parse(pattern, (_, value) =>
		value === "$n" ? n : typeof value === "string" ? value.replaceAll("$id", id) : value);
}

function compileTable(spec, count) {
	if (!("cases" in spec)) return spec;
	const { cases, actual } = spec;
	if (["generate", "expected", "mutants"].some(key => key in spec)) {
		throw new Diagnostic("Case table cannot be mixed with generate, expected or mutants.");
	}
	if (!Array.isArray(cases) || cases.length < 2 || cases.length > count || typeof actual !== "function") {
		throw new Diagnostic("Case table needs 2 to count rows and an actual(input) function.");
	}
	const patterns = new Set();
	const rows = Array.from(cases, row => {
		if (!Array.isArray(row) || row.length !== 4) {
			throw new Diagnostic("Case table rows must be [input, expected, wrongA, wrongB].");
		}
		const pattern = encode(row[0], "Case table input");
		if (patterns.has(pattern)) throw new Diagnostic("Case table has duplicate input patterns.");
		patterns.add(pattern);
		return encode(row, "Case table row");
	});
	const table = new Map();
	function generate(index, random) {
		const [input, ...values] = expand(rows[index % rows.length], random);
		const key = encode(input, "Case table input");
		const record = encode(values, "Case table outputs");
		if (table.has(key) && table.get(key) !== record) {
			throw new Diagnostic("Case table maps one input to conflicting outputs.");
		}
		table.set(key, record);
		return input;
	}
	const column = i => input => JSON.parse(table.get(encode(input, "Case table input")))[i];
	return { actual, generate, expected: column(0), mutants: [column(1), column(2)], rows };
}

async function sample(generate, count, seed, seen, size) {
	const inputs = [];
	const random = randomSource(seed);
	// Repeat the same range of indices for fresh draws. Advancing the index past
	// the public corpus would give an index-only generator predictable holdouts.
	for (let i = 0; i < count * 8 && inputs.length < size; i++) {
		const input = await invoke(generate, "generate", i % count, random);
		if (seen.has(input)) continue;
		seen.add(input);
		inputs.push(input);
	}
	if (inputs.length < size) throw new Diagnostic("Too few distinct inputs. Vary a real input with $id or $n in the table, or random() in generate.");
	return inputs;
}

function preview(json) {
	return json.length > 256 ? json.slice(0, 255) + "…" : json;
}

function refactorGenerator(spec, count) {
	if (typeof spec.actual !== "function" || ["cases", "expected", "mutants"].some(key => key in spec) ||
		("generate" in spec) === ("inputs" in spec)) {
		throw new Diagnostic("Refactors require actual and either inputs or generate, without an authored oracle.");
	}
	if (typeof spec.generate === "function") return spec.generate;
	if (!Array.isArray(spec.inputs) || spec.inputs.length < 2 || spec.inputs.length > count) {
		throw new Diagnostic("Refactor inputs must contain 2 to count patterns.");
	}
	const patterns = Array.from(spec.inputs, input => encode(input, "Refactor input"));
	if (new Set(patterns).size !== patterns.length) throw new Diagnostic("Duplicate refactor input patterns.");
	return (index, random) => expand(patterns[index % patterns.length], random);
}

async function refactor(spec, count, specDigest, { phase, kind, reference }) {
	const generate = refactorGenerator(spec, count);
	const holdout = Math.ceil(count / 4);
	async function observe() {
		const seen = new Set();
		const corpus = createHash("sha256").update(specDigest);
		let first, varied = false;
		for (const [seed, size] of [[publicSeed, count], [holdoutSeed, holdout]]) {
			for (const input of await sample(generate, count, seed, seen, size)) {
				const output = await invoke(spec.actual, "actual", JSON.parse(input));
				first ??= output;
				if (output !== first) varied = true;
				corpus.update(`[${input},${output}]\n`);
			}
		}
		if (!varied) throw new Diagnostic("Refactor observations need at least two distinct outputs.");
		return corpus.digest("hex");
	}
	const corpus = await observe();
	if (corpus !== await observe()) throw new Diagnostic("Refactor observations are not deterministic.");
	if (reference !== undefined && corpus !== reference) throw new Diagnostic("Refactor behavior or specification changed.");
	return { proof: { phase, kind, corpus, count, failed: 0, mutants: 0, holdout } };
}

async function verify(options) {
	const { phase, kind, path } = options;
	const bytes = readSmall(path);
	// Node's worker may inherit the preload flag without installing the main thread's ESM hooks.
	if (process.execArgv.some((arg, i, args) => arg === "--import=tsx" || (arg === "--import" && args[i + 1] === "tsx"))) {
		const { register } = await import("tsx/esm/api");
		register();
	}
	let spec;
	try {
		spec = await import(pathToFileURL(path).href);
	} catch (error) {
		// Never forward imported code's exception text, paths or inputs.
		if (error?.code === "ERR_MODULE_NOT_FOUND") throw new Diagnostic("Missing spec dependency. Check the ../../ import path.");
		if (error instanceof SyntaxError) throw new Diagnostic("Invalid spec syntax or named import.");
		if (error instanceof ReferenceError) throw new Diagnostic("Undefined binding during spec initialization. Quote table placeholders.");
		throw new Diagnostic("Could not initialize spec.mjs or its imports.");
	}
	const { count = 1000 } = spec;
	if (!Number.isInteger(count) || count < 8 || count > 1000) {
		throw new Diagnostic("count must be an integer from 8 to 1000.");
	}
	if (kind === "refactor") return refactor(spec, count, createHash("sha256").update(bytes).digest("hex"), options);
	if ("inputs" in spec) throw new Diagnostic("Use inputs only with a refactor snapshot or comparison.");
	const { generate, expected, actual, mutants, rows } = compileTable(spec, count);
	if (!Array.isArray(mutants) || mutants.length < 2 || mutants.length > 5 ||
		[generate, expected, actual, ...mutants].some(fn => typeof fn !== "function")) {
		throw new Diagnostic("Export generate, expected, actual and an array of 2 to 5 mutant functions.");
	}

	const seen = new Set();
	const inputs = await sample(generate, count, publicSeed, seen, count);
	const corpus = createHash("sha256");
	// Freeze the authored fault columns as well as the sampled oracle.
	if (rows) corpus.update(JSON.stringify(rows) + "\n");
	const vectors = [expected, ...mutants].map(() => createHash("sha256"));
	let failed = 0;
	let shortest;
	for (const input of inputs) {
		const target = await invoke(expected, "expected", JSON.parse(input));
		const result = await invoke(actual, "actual", JSON.parse(input));
		corpus.update(`[${input},${target}]\n`);
		vectors[0].update(target + "\n");
		for (const [i, mutant] of mutants.entries()) {
			const output = await invoke(mutant, `mutants[${i}]`, JSON.parse(input));
			vectors[i + 1].update(output + "\n");
		}
		if (target !== result) {
			failed++;
			if (!shortest || Buffer.byteLength(input) < Buffer.byteLength(shortest.input)) {
				shortest = { input, target, result };
			}
		}
	}
	const example = shortest
		? `Public counterexample: input=${preview(shortest.input)} expected=${preview(shortest.target)} actual=${preview(shortest.result)}`
		: undefined;
	function reject(message) {
		throw new Diagnostic(example ? `${message} ${example}` : message);
	}
	const [oracle, ...alternatives] = vectors.map(hash => hash.digest("hex"));
	const survivor = alternatives.indexOf(oracle);
	if (survivor !== -1) reject(`Mutant ${survivor} survived the public examples.`);
	if (new Set(alternatives).size !== alternatives.length) reject("Mutants must have distinct public output vectors.");

	const size = Math.ceil(count / 4);
	if (phase === "baseline" && kind === "feature" && !failed) reject("The baseline needs at least one unmet feature expectation.");
	if (phase === "baseline" && kind === "bugfix" && (!failed || failed === count)) reject("The baseline needs both a failure and a passing control.");
	if (phase === "candidate" && failed) reject(`Candidate failed ${failed} public examples.`);
	// Freeze expected values now, but only evaluate the repair on held-out inputs.
	const fresh = await sample(generate, count, holdoutSeed, seen, size);
	for (const input of fresh) {
		const target = await invoke(expected, "expected", JSON.parse(input));
		corpus.update(`[${input},${target}]\n`);
		if (phase === "candidate") {
			const result = await invoke(actual, "actual", JSON.parse(input));
			if (target !== result) throw new Diagnostic("Candidate failed on a held-out input.");
		}
	}
	const holdout = phase === "candidate" ? size : 0;
	const proof = { phase, corpus: corpus.digest("hex"), count, failed, mutants: mutants.length, holdout };
	if (kind !== "bugfix") proof.kind = kind;
	return { proof, example };
}

// A separate worker lets the test stop even synchronous loops. This limits
// accidental hangs and noisy output, but grants the spec normal local Node access.
async function runWorker() {
	const options = invocation();
	const { port1, port2 } = new MessageChannel();
	const worker = new Worker(new URL(import.meta.url), {
		workerData: { port: port2, options }, transferList: [port2],
		stdout: true, stderr: true, resourceLimits: { maxOldGenerationSizeMb: 128 },
	});
	let timer;
	try {
		return await new Promise((resolve, reject) => {
			timer = setTimeout(() => reject(new Error("Verifier exceeded 30 seconds.")), timeoutMs);
			worker.stdout.resume();
			worker.stderr.resume();
			worker.once("error", () => reject(new Error("Verifier worker failed.")));
			worker.once("exit", () => reject(new Error("Verifier exited without a result.")));
			port1.once("message", result => result.error ? reject(new Error(result.error)) : resolve(result));
		});
	} finally {
		clearTimeout(timer);
		port1.close();
		await worker.terminate();
	}
}

async function report() {
	const { proof, example } = await runWorker();
	if (example) console.log(example);
	console.log("GRUB_PROOF " + JSON.stringify(proof));
}

if (isMainThread) {
	if (standalone) {
		try {
			await report();
		} catch (error) {
			console.error(error.message);
			process.exitCode = 1;
		}
	} else test("Grub " + executable, report);
} else {
	const { port, options } = workerData;
	delete workerData.port;
	delete workerData.options;
	// Keep the worker alive until the main thread reads the private channel.
	// Its exit event otherwise races message delivery on this separate port.
	port.ref();
	try {
		port.postMessage(await verify(options));
	} catch (error) {
		port.postMessage({ error: error instanceof Diagnostic ? error.message : "Could not load or run spec.mjs." });
	}
}
