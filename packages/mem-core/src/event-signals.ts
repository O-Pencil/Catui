/**
 * [WHO]: Credential-safe transcript lines, task and tool keys, workspace references and freshness checks
 * [FROM]: Node path and filesystem metadata, local text scoring
 * [TO]: Event recall and NanoMem's stored trigger fields
 * [HERE]: packages/mem-core/src/event-signals.ts
 */
import { realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { extractTags } from "./scoring.js";

export interface MemoryTriggers {
	files: { path: string; stamp?: string }[];
	errors: string[];
	symbols: string[];
}

const errorCode = /\b(?:ERR_[A-Z0-9_]{2,48}|[A-Z]{1,6}\d{3,6}|E(?:NOENT|ACCES|PERM|XIST|CONNRESET|CONNREFUSED|ADDRINUSE|TIMEDOUT|ISDIR|PIPE|INVAL|NOTDIR|BUSY|LOOP|MFILE|NOMEM|NOSPC)|[A-Za-z]{2,36}(?:Error|Exception))\b/g;
const symbol = /\b(?:[A-Za-z]{2,30}[A-Z][a-z][A-Za-z0-9]{0,28}|[a-z]{2,24}_[a-z][a-z0-9_]{1,32})\b/g;
const pathRun = /[\w.@+\\/-]+/g;
const sensitive = /password|secret|token|api_?key|credential|authorization/i;

/** Avoid indexing recognizable keys from pasted provider settings or command diagnostics. */
export function redactCredentials(text: string): string {
	return text.replace(/\b(?:sk-|gh[pousr]_|github_pat_|Bearer\s+)[\w._+/=-]{12,}/gi, "[redacted]")
		.replace(/\b(password|api[_-]?key|access[_-]?token|secret)\s*[:=]\s*["']?[^\s,"']+/gi, "$1=[redacted]");
}

export function transcriptLine(role: string, text: string): string | undefined {
	if ((role !== "user" && role !== "assistant") || !text.trim()) return;
	return (role === "user" ? "User: " : "Assistant: ") + redactCredentials(text.trim().replace(/[\r\n\u2028\u2029]+/g, " "));
}

export function taskTags(prompt: string): string[] {
	const text = redactCredentials(prompt.slice(0, 12_000));
	if (!/[\u4e00-\u9fff]/.test(text)) return extractTags(text);
	const words = extractTags(text.replace(/([\u4e00-\u9fff])(?=[\w])|([\w])(?=[\u4e00-\u9fff])/g, "$& "));
	for (const block of text.match(/[\u4e00-\u9fff]{3,}/g) ?? []) {
		for (let i = 1; i < block.length && words.length < 30; i++) words.push(block.slice(i - 1, i + 1));
	}
	return [...new Set(words)];
}

export function workspaceFile(root: string, path: unknown, cwd = root): string | undefined {
	if (typeof path !== "string" || !path || path.length > 512 || /[\x00-\x1f]/.test(path)) return;
	const rel = relative(root, resolve(cwd, path.replaceAll("\\", "/"))).replaceAll("\\", "/");
	if (!rel || rel === ".." || rel.startsWith("../") || isAbsolute(rel) || sensitive.test(rel)
		|| /(?:^|\/)(?:\.env(?:\.|$)|\.git\/|\.ssh\/)|\.(?:pem|key)$/i.test(rel)) return;
	return rel;
}

export async function fileStamp(root: string, path: string): Promise<string | undefined> {
	try {
		if (workspaceFile(root, path) !== path) return;
		const absolute = await realpath(resolve(root, path));
		if (!workspaceFile(await realpath(root), absolute)) return;
		const info = await stat(absolute);
		if (info.isFile()) return info.size + "/" + info.mtimeMs;
	} catch { /* Missing or inaccessible files cannot verify an old observation. */ }
}

export function textKeys(text: string, root: string): string[] {
	const sample = redactCredentials(text.slice(0, 8192));
	const keys = new Set<string>();
	for (const code of sample.match(errorCode) ?? []) keys.add("error:" + code);
	for (const token of sample.match(symbol) ?? []) {
		if (!sensitive.test(token)) keys.add("symbol:" + token);
	}
	for (const run of sample.match(pathRun) ?? []) {
		if (run.length > 512 || !run.includes(".")) continue;
		const path = run.replace(/\.$/, "");
		if (!/\.[a-zA-Z][a-zA-Z0-9]{0,9}$/.test(path)) continue;
		const local = workspaceFile(root, path);
		if (local) keys.add("file:" + local);
	}
	return [...keys].slice(0, 64);
}

export function toolKeys(root: string, cwd: string, tool: string, args: Record<string, unknown>, text: string, failed: boolean) {
	const path = workspaceFile(root, args.path ?? args.file_path ?? args.file, cwd);
	const keys = new Set<string>();
	if (path) keys.add("file:" + path);
	const query = args.symbol ?? args.symbolName ?? args.pattern ?? args.query ?? args.oldText ?? args.old_string;
	if (typeof query === "string") for (const key of textKeys(query, root)) keys.add(key);
	if (failed || tool === "bash" || tool === "read" || tool === "grep" || tool === "lsp") {
		for (const key of textKeys(text, root)) {
			if (failed || key.startsWith("error:") || tool !== "bash") keys.add(key);
		}
	}
	return { path, keys: [...keys] };
}

/** Do not persist commands, tool output, or a listing of every identifier in a read file. */
export class TriggerLog {
	private files = new Set<string>();
	private errors = new Set<string>();
	private symbols = new Set<string>();

	constructor(private root: string) {}

	record(tool: string, keys: string[], path?: string) {
		if (path && this.files.size < 8) this.files.add(path);
		for (const key of keys) {
			if (key.startsWith("error:") && this.errors.size < 6) this.errors.add(key.slice(6));
			if (tool !== "read" && tool !== "bash" && key.startsWith("symbol:") && this.symbols.size < 8) {
				this.symbols.add(key.slice(7));
			}
		}
	}

	async snapshot(): Promise<MemoryTriggers | undefined> {
		const errors = [...this.errors], symbols = [...this.symbols];
		if (!this.files.size && !errors.length && !symbols.length) return;
		const files = await Promise.all([...this.files].map(async path => ({ path, stamp: await fileStamp(this.root, path) })));
		return { files, errors, symbols };
	}
}

/** One stat per referenced file, including shared episode/facet references. */
export function freshnessCheck(root: string) {
	const stamps = new Map<string, Promise<string | undefined>>();
	return async (files: MemoryTriggers["files"]) => {
		for (const { path, stamp } of files) {
			if (!stamp) continue;
			if (!stamps.has(path)) {
				stamps.set(path, fileStamp(root, path));
			}
			if (await stamps.get(path) !== stamp) return false;
		}
		return true;
	};
}
