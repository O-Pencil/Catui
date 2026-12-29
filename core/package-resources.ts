/**
 * [WHO]: PackageResources, first-wins discovery for manifests, configured paths and automatic roots
 * [FROM]: Node filesystem and path APIs, visible directory entries, ignore, minimatch and package metadata types
 * [TO]: DefaultPackageManager resolves each source before collecting its resources here
 * [HERE]: core/package-resources.ts - filesystem discovery without package installation
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import ignore from "ignore";
import { minimatch } from "minimatch";
import type { PathMetadata, ResolvedPaths, ResolvedResource } from "./package-manager.js";
import { visibleEntries } from "./platform/utils/visible-entries.js";

type ResourceType = keyof ResolvedPaths;
type ResourceEntries = Partial<Record<ResourceType, string[]>>;

interface ResourceScope {
	scope: "project" | "user";
	baseDir: string;
	settings: ResourceEntries;
}

export function resolvePackagePath(input: string, baseDir: string): string {
	const trimmed = input.trim();
	if (trimmed === "~") return homedir();
	if (trimmed.startsWith("~/")) return join(homedir(), trimmed.slice(2));
	if (trimmed.startsWith("~")) return join(homedir(), trimmed.slice(1));
	return resolve(baseDir, trimmed);
}

const RESOURCE_TYPES: ResourceType[] = ["extensions", "skills", "prompts", "themes"];

const FILE_PATTERNS: Record<ResourceType, RegExp> = {
	extensions: /\.(ts|js)$/,
	skills: /\.md$/,
	prompts: /\.md$/,
	themes: /\.json$/,
};

function isPattern(s: string): boolean {
	return s.startsWith("!") || s.startsWith("+") || s.startsWith("-") || s.includes("*") || s.includes("?");
}

function splitPatterns(entries: string[]): { plain: string[]; patterns: string[] } {
	const plain: string[] = [];
	const patterns: string[] = [];
	for (const entry of entries) {
		if (isPattern(entry)) {
			patterns.push(entry);
		} else {
			plain.push(entry);
		}
	}
	return { plain, patterns };
}

function collectAncestorAgentsSkillDirs(startDir: string): string[] {
	const skillDirs: string[] = [];
	let dir = resolve(startDir);
	while (true) {
		skillDirs.push(join(dir, ".agents", "skills"));
		const parent = dirname(dir);
		if (existsSync(join(dir, ".git")) || parent === dir) return skillDirs;
		dir = parent;
	}
}

function collectTopLevelFiles(dir: string, kind: "prompts" | "themes"): string[] {
	const entries: string[] = [];
	try {
		for (const { name, fullPath, isDirectory } of visibleEntries(dir)) {
			if (!isDirectory && FILE_PATTERNS[kind].test(name)) entries.push(fullPath);
		}
	} catch (err) {
		const label = kind === "prompts" ? "collectAutoPromptEntries" : "collectAutoThemeEntries";
		console.error(`[package-manager] ${label} failed:`, err);
	}
	return entries;
}

function readManifest(dir: string): ResourceEntries | null {
	const packageJsonPath = join(dir, "package.json");
	if (!existsSync(packageJsonPath)) return null;
	try {
		const content = readFileSync(packageJsonPath, "utf-8");
		const pkg = JSON.parse(content) as { catui?: ResourceEntries };
		return pkg.catui ?? null;
	} catch {
		return null;
	}
}

function resolveExtensionEntries(dir: string): string[] | null {
	const declared = readManifest(dir)?.extensions;
	if (declared?.length) {
		const entries: string[] = [];
		for (const entry of declared) {
			const path = resolve(dir, entry);
			if (existsSync(path)) entries.push(path);
		}
		if (entries.length) return entries;
	}
	for (const index of ["index.ts", "index.js"]) {
		const path = join(dir, index);
		if (existsSync(path)) return [path];
	}
	return null;
}

function collectAutoExtensionEntries(dir: string): string[] {
	const entries: string[] = [];
	if (!existsSync(dir)) return entries;

	// First check if this directory itself has explicit extension entries (package.json or index)
	const rootEntries = resolveExtensionEntries(dir);
	if (rootEntries) {
		return rootEntries;
	}

	try {
		for (const { name, fullPath, isDirectory } of visibleEntries(dir)) {
			if (!isDirectory && FILE_PATTERNS.extensions.test(name)) {
				entries.push(fullPath);
			} else if (isDirectory) {
				const resolvedEntries = resolveExtensionEntries(fullPath);
				if (resolvedEntries) {
					entries.push(...resolvedEntries);
				}
			}
		}
	} catch (err) {
		console.error("[package-manager] collectAutoExtensionEntries failed:", err);
	}

	return entries;
}

/**
 * Collect resource files from a directory based on resource type.
 * Extensions use smart discovery (index.ts in subdirs), others use recursive collection.
 */
function collectResourceFiles(dir: string, resourceType: ResourceType, root = dir, ig = ignore()): string[] {
	if (resourceType === "extensions") return collectAutoExtensionEntries(dir);
	const files: string[] = [];
	const nestedSkill = resourceType === "skills" && dir !== root;
	try {
		for (const { name, fullPath, isDirectory } of visibleEntries(dir, root, ig)) {
			if (isDirectory) {
				files.push(...collectResourceFiles(fullPath, resourceType, root, ig));
			} else if (nestedSkill ? name === "SKILL.md" : FILE_PATTERNS[resourceType].test(name)) {
				files.push(fullPath);
			}
		}
	} catch (err) {
		const label = resourceType === "skills" ? "collectSkillEntries" : "collectFiles";
		console.error(`[package-manager] ${label} failed:`, err);
	}
	return files;
}

function matchesAnyPattern(filePath: string, patterns: string[], baseDir: string): boolean {
	const rel = relative(baseDir, filePath);
	const name = basename(filePath);
	const isSkillFile = name === "SKILL.md";
	const parentDir = isSkillFile ? dirname(filePath) : undefined;
	const parentRel = isSkillFile ? relative(baseDir, parentDir!) : undefined;
	const parentName = isSkillFile ? basename(parentDir!) : undefined;

	return patterns.some((pattern) => {
		if (minimatch(rel, pattern) || minimatch(name, pattern) || minimatch(filePath, pattern)) {
			return true;
		}
		if (!isSkillFile) return false;
		return minimatch(parentRel!, pattern) || minimatch(parentName!, pattern) || minimatch(parentDir!, pattern);
	});
}

function normalizeExactPattern(pattern: string): string {
	if (pattern.startsWith("./") || pattern.startsWith(".\\")) {
		return pattern.slice(2);
	}
	return pattern;
}

function matchesAnyExactPattern(filePath: string, patterns: string[], baseDir: string): boolean {
	if (patterns.length === 0) return false;
	const rel = relative(baseDir, filePath);
	const name = basename(filePath);
	const isSkillFile = name === "SKILL.md";
	const parentDir = isSkillFile ? dirname(filePath) : undefined;
	const parentRel = isSkillFile ? relative(baseDir, parentDir!) : undefined;

	return patterns.some((pattern) => {
		const normalized = normalizeExactPattern(pattern);
		if (normalized === rel || normalized === filePath) {
			return true;
		}
		if (!isSkillFile) return false;
		return normalized === parentRel || normalized === parentDir;
	});
}

function getOverridePatterns(entries: string[]): string[] {
	return entries.filter((pattern) => pattern.startsWith("!") || pattern.startsWith("+") || pattern.startsWith("-"));
}

/**
 * Apply patterns to paths and return a Set of enabled paths.
 * Pattern types:
 * - Plain patterns: include matching paths
 * - `!pattern`: exclude matching paths
 * - `+path`: force-include exact path (overrides exclusions)
 * - `-path`: force-exclude exact path (overrides force-includes)
 */
function applyPatterns(allPaths: string[], patterns: string[], baseDir: string): Set<string> {
	const includes: string[] = [];
	const excludes: string[] = [];
	const forceIncludes: string[] = [];
	const forceExcludes: string[] = [];

	for (const p of patterns) {
		if (p.startsWith("+")) {
			forceIncludes.push(p.slice(1));
		} else if (p.startsWith("-")) {
			forceExcludes.push(p.slice(1));
		} else if (p.startsWith("!")) {
			excludes.push(p.slice(1));
		} else {
			includes.push(p);
		}
	}

	const included = includes.length ? allPaths.filter(path => matchesAnyPattern(path, includes, baseDir)) : allPaths;
	const result = new Set(excludes.length ? included.filter(path => !matchesAnyPattern(path, excludes, baseDir)) : included);
	// A forced inclusion appends a removed entry. Filtered packages preserve that order.
	if (forceIncludes.length) {
		for (const path of allPaths) {
			if (!result.has(path) && matchesAnyExactPattern(path, forceIncludes, baseDir)) result.add(path);
		}
	}
	if (forceExcludes.length) {
		for (const path of result) {
			if (matchesAnyExactPattern(path, forceExcludes, baseDir)) result.delete(path);
		}
	}
	return result;
}

function collectFilesFromPaths(paths: string[], resourceType: ResourceType): string[] {
	const files: string[] = [];
	for (const p of paths) {
		if (!existsSync(p)) continue;

		try {
			const stats = statSync(p);
			if (stats.isFile()) {
				files.push(p);
			} else if (stats.isDirectory()) {
				files.push(...collectResourceFiles(p, resourceType));
			}
		} catch (err) {
			console.error("[package-manager] collectFilesFromPaths failed:", err);
		}
	}
	return files;
}

/** Accumulate in source order. A disabled entry also reserves its path. */
export class PackageResources {
	private readonly resources: Record<ResourceType, Map<string, ResolvedResource>> = {
		extensions: new Map(),
		skills: new Map(),
		prompts: new Map(),
		themes: new Map(),
	};

	private add(kind: ResourceType, path: string, metadata: PathMetadata, enabled = true): void {
		const entries = this.resources[kind];
		if (path && !entries.has(path)) entries.set(path, { path, enabled, metadata });
	}

	addLocal(path: string, filter: ResourceEntries | undefined, metadata: PathMetadata): void {
		if (!existsSync(path)) return;
		try {
			const stats = statSync(path);
			if (stats.isFile()) {
				metadata.baseDir = dirname(path);
				this.add("extensions", path, metadata);
			} else if (stats.isDirectory()) {
				metadata.baseDir = path;
				if (!this.addPackage(path, filter, metadata)) this.add("extensions", path, metadata);
			}
		} catch {
			// Ignore unavailable local sources.
		}
	}

	addPackage(root: string, filter: ResourceEntries | undefined, metadata: PathMetadata): boolean {
		// An unfiltered manifest owns every category, including omissions.
		// Filtered packages resolve defaults per category and can use conventional directories.
		const manifest = filter ? null : readManifest(root);
		let found = Boolean(filter || manifest);
		for (const kind of RESOURCE_TYPES) {
			const patterns = filter?.[kind];
			const entries = (filter ? readManifest(root) : manifest)?.[kind];
			let files: string[];
			if (entries && (patterns === undefined || entries.length > 0)) {
				const paths = entries.filter(entry => !isPattern(entry)).map(entry => resolve(root, entry));
				const all = collectFilesFromPaths(paths, kind);
				const enabled = applyPatterns(all, entries.filter(isPattern), root);
				files = patterns === undefined ? all.filter(path => enabled.has(path)) : [...enabled];
			} else {
				const dir = join(root, kind);
				if (manifest) continue;
				const exists = existsSync(dir);
				found ||= exists;
				files = exists ? collectResourceFiles(dir, kind) : [];
			}
			// An explicit empty package filter keeps disabled rows for the selector.
			const selected = patterns === undefined ? undefined
				: patterns.length ? applyPatterns(files, patterns, root) : new Set<string>();
			for (const path of files) this.add(kind, path, metadata, selected?.has(path) ?? true);
		}
		return found;
	}

	addConfigured(cwd: string, scopes: ResourceScope[]): void {
		// Explicit paths precede all automatic resources, even across scopes.
		for (const kind of RESOURCE_TYPES) {
			for (const { scope, baseDir, settings } of scopes) {
				const entries = settings[kind] ?? [];
				if (entries.length === 0) continue;
				const { plain, patterns } = splitPatterns(entries);
				const files = collectFilesFromPaths(plain.map(path => resolvePackagePath(path, baseDir)), kind);
				const enabled = applyPatterns(files, patterns, baseDir);
				const metadata: PathMetadata = { source: "local", scope, origin: "top-level" };
				for (const path of files) this.add(kind, path, metadata, enabled.has(path));
			}
		}

		const userSkills = [join(homedir(), ".agents", "skills")];
		const projectSkills = collectAncestorAgentsSkillDirs(cwd);
		for (const { scope, baseDir, settings } of scopes) {
			const metadata: PathMetadata = { source: "auto", scope, origin: "top-level", baseDir };
			const extraSkills = scope === "project" ? projectSkills : userSkills;
			for (const kind of RESOURCE_TYPES) {
				const dir = join(baseDir, kind);
				const files = kind === "skills"
					? [dir, ...extraSkills].flatMap(root => collectResourceFiles(root, "skills"))
					: kind === "extensions" ? collectAutoExtensionEntries(dir) : collectTopLevelFiles(dir, kind);
				if (!files.length) continue;
				const overrides = getOverridePatterns(settings[kind] ?? []);
				const enabled = applyPatterns(files, overrides, baseDir);
				for (const path of files) this.add(kind, path, metadata, enabled.has(path));
			}
		}
	}

	toResolvedPaths(): ResolvedPaths {
		const { extensions, skills, prompts, themes } = this.resources;
		return {
			extensions: [...extensions.values()],
			skills: [...skills.values()],
			prompts: [...prompts.values()],
			themes: [...themes.values()],
		};
	}
}
