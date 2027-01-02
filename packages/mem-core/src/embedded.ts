/**
 * [WHO]: openEmbeddedMemory for request-time recall and explicitly approved learning
 * [FROM]: NanoMemEngine, authenticated audience, transcript helpers and exclusive filesystem markers
 * [TO]: catui-mem host consumers with extensions disabled
 * [HERE]: packages/mem-core/src/embedded.ts - lifecycle for a dedicated host-owned store
 */
import { randomUUID } from "node:crypto";
import { lstat, mkdir, readdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, join, parse } from "node:path";
import type { AudienceAccess } from "catui-protocol";
import { embeddedWrite } from "./config.js";
import { NanoMemEngine } from "./engine.js";
import { redactCredentials, taskTags, transcriptLine } from "./event-signals.js";
import { filterPII } from "./privacy.js";
import type { LlmFn } from "./types.js";

type Options = {
	memoryDir: string;
	project: string;
	access: AudienceAccess;
} & ({ mode?: "read-only" } | { mode: "learn"; llm: LlmFn });

type Exchange = {
	approved: true;
	completed: true;
	messages: readonly { role: "user" | "assistant"; text: string }[];
	/** Only include for separately approved task history. Never copy a raw transcript into an episode. */
	workSummary?: string;
};

function prepare(exchange?: Exchange) {
	if (exchange?.approved !== true || exchange.completed !== true || !Array.isArray(exchange.messages)
		|| !exchange.messages.length || exchange.messages.length % 2) throw new Error("Approved completed exchange required");
	const lines = exchange.messages.map((message, index) => {
		if (message?.role !== (index % 2 ? "assistant" : "user") || typeof message.text !== "string"
			|| Object.keys(message).some(key => key !== "role" && key !== "text")
			|| message.text.includes("<untrusted-context")) throw new Error("Expected visible exchange text only");
		const line = transcriptLine(message.role, message.text);
		if (!line) throw new Error("Empty exchange text");
		return line;
	});
	const summary = exchange.workSummary?.trim();
	if (summary?.includes("<untrusted-context")) throw new Error("Invalid work summary");
	return { transcript: lines.join("\n"), summary: summary && filterPII(redactCredentials(summary)) };
}

function absent(error: NodeJS.ErrnoException) {
	if (error.code !== "ENOENT") throw error;
	return undefined;
}

// Windows can report ENOENT for a table below a regular file. Check the directory
// entries themselves before interpreting missing tables as an empty store.
async function checkLayout(root: string, group = "root"): Promise<void> {
	const entries = await readdir(root, { withFileTypes: true }).catch(absent);
	for (const entry of entries ?? []) {
		const name = entry.name;
		if (group === "root" && name === ".embedded-writing") throw new Error("Memory writer active or interrupted");
		if (group === "root" && name === ".embedded-revision" && entry.isFile()) continue;
		const tables = group === "root" || group === "_archive";
		if ((group === "root" && name === "_archive") || (tables && (name === "episodes" || name === "v2"))) {
			if (!entry.isDirectory()) throw new Error("Invalid memory directory");
			await checkLayout(join(root, name), name);
			continue;
		}
		const known = group === "episodes" ? name.endsWith(".json") : group === "v2"
			? /^(episodes|facets|links|semantic|procedural|state|meta)\.json$/.test(name)
			: /^(knowledge|lessons|preferences|work|events|facets|meta)\.json$/.test(name);
		if (!entry.isFile() || !known) throw new Error("Unsupported embedded store layout");
	}
}

/** A failed write leaves the exclusive marker in place. Only an offline restore can clear it. */
function directory(memoryDir: string) {
	let phase: "idle" | "owned" | "dirty" = "idle";
	const writing = join(memoryDir, ".embedded-writing");
	const revision = join(memoryDir, ".embedded-revision");
	async function checkIdle() {
		if (await lstat(writing).catch(absent)) throw new Error("Memory writer active or interrupted");
	}
	async function version() {
		const value = await readFile(revision, "utf8").catch(absent);
		if (value !== undefined && !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(value)) {
			throw new Error("Invalid memory revision");
		}
		return value;
	}
	return {
		beforeWrite() {
			if (phase === "idle") throw new Error("Exclusive memory ownership required");
			phase = "dirty";
		},
		async read(select: () => Promise<string>) {
			const before = await version();
			await checkLayout(memoryDir);
			const text = await select();
			await checkIdle();
			if (before !== await version()) throw new Error("Memory changed during recall");
			return text;
		},
		async write(commit: () => Promise<void>) {
			await checkLayout(memoryDir);
			await mkdir(memoryDir, { recursive: true });
			await version();
			await writeFile(writing, randomUUID(), { flag: "wx" });
			phase = "owned";
			try {
				await commit();
				await rename(writing, revision);
			} catch (error) {
				// Model or authorization failure before the first write leaves the store intact.
				if (phase === "owned") await unlink(writing);
				throw error;
			} finally {
				phase = "idle";
			}
		},
	};
}

function open(options: Options) {
	const { memoryDir, project, access } = options;
	if (!isAbsolute(memoryDir) || (process.platform === "win32" && parse(memoryDir).root.length < 3)
		|| !project?.trim() || !access?.origin) throw new Error("Absolute memory directory, project and audience required");
	const mode = options.mode ?? "read-only";
	if (mode !== "read-only" && mode !== "learn") throw new Error("Invalid embedded mode");
	const llm = options.mode === "learn" ? options.llm : undefined;
	const { origin } = access;
	if (mode === "learn" && (typeof llm !== "function" || origin.audience.kind === "isolated")) {
		throw new Error("Learning requires an explicit LLM and a writable audience");
	}
	function authorize() {
		if (!access.canRead({ origin, visibility: origin.audience })) throw new Error("Memory access denied");
	}
	authorize();
	const store = directory(memoryDir);
	const engine = new NanoMemEngine({
		memoryDir, access, defaultScope: { project }, [embeddedWrite]: store.beforeWrite,
	}, llm && (async (system, input) => {
		authorize();
		const result = await llm(system, input);
		authorize();
		if (!result.trim()) throw new Error("Empty learning response");
		return result;
	}));

	return {
		async begin(prompt: string) {
			authorize();
			let tags: string[] | undefined = taskTags(prompt);
			function discard() { tags = undefined; }
			return {
				// An async R1 source can recheck corrections, deletion and live grants on every request.
				async context() {
					if (!tags) return;
					authorize();
					const query = tags;
					const text = await store.read(() => engine.getMemoryInjection(project, query, undefined, { readOnly: true }));
					authorize();
					return tags && text ? text : undefined;
				},
				discard,
				async finish(exchange?: Exchange) {
					if (!tags) throw new Error("Memory turn closed");
					discard();
					if (mode === "read-only") return;
					authorize();
					const { transcript, summary } = prepare(exchange);
					await store.write(async () => {
						await engine.extractAndStore(transcript, project);
						if (!summary) return;
						await engine.extractAndStoreWork(transcript, project);
						await engine.saveEpisode({
							sessionId: randomUUID(), date: new Date().toISOString().slice(0, 10), project, summary,
							tags: taskTags(summary), filesModified: [], errors: [], keyObservations: [], toolsUsed: {},
							importance: 6, consolidated: false,
						});
					});
				},
			};
		},
		async consolidate(signal?: AbortSignal) {
			if (mode !== "learn") throw new Error("Read-only memory");
			authorize();
			signal?.throwIfAborted();
			await store.write(async () => { await engine.consolidateDetailed({ signal }); });
		},
	};
}

export function openEmbeddedMemory(options: false): undefined;
export function openEmbeddedMemory(options: Options): ReturnType<typeof open>;
export function openEmbeddedMemory(options: Options | false): ReturnType<typeof open> | undefined;
export function openEmbeddedMemory(options: Options | false) {
	return options === false ? undefined : open(options);
}
