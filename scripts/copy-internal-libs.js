/**
 * [WHO]: Embeds runtime dependencies and their SDK declarations
 * [FROM]: Built workspace packages
 * [TO]: Node and TypeScript consumers of the packed agent
 * [HERE]: scripts/copy-internal-libs.js - post-compile packaging
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const DIST_NODE_MODULES = join(ROOT, "dist", "node_modules");

const EMBEDDED_PACKAGES = [
	{ name: "@catui/ai", source: join(ROOT, "core", "lib", "ai") },
	{ name: "@catui/agent-core", source: join(ROOT, "core", "lib", "agent-core") },
	{ name: "@catui/tui", source: join(ROOT, "core", "lib", "tui") },
	// The public 0.1.1 archive lacks dist. Keep SDK imports resolvable until the dependency floor moves.
	{ name: "catui-protocol", source: join(ROOT, "packages", "protocol") },
];

function ensureBuilt(lib) {
	const distDir = join(lib.source, "dist");
	for (const entry of ["index.js", "index.d.ts"]) {
		if (!existsSync(join(distDir, entry))) {
			throw new Error(`${lib.name} is missing dist/${entry}. Run build:deps first.`);
		}
	}
}

function copyPackage(lib) {
	ensureBuilt(lib);

	const target = join(DIST_NODE_MODULES, lib.name);
	rmSync(target, { recursive: true, force: true });
	mkdirSync(target, { recursive: true });

	cpSync(join(lib.source, "dist"), join(target, "dist"), {
		recursive: true,
		// Public .d.ts files import these packages through dist/node_modules.
		filter: (src) => !src.endsWith(".map"),
	});

	const packageJson = JSON.parse(readFileSync(join(lib.source, "package.json"), "utf8"));
	delete packageJson.private;
	delete packageJson.scripts;
	delete packageJson.devDependencies;
	delete packageJson.files;
	delete packageJson.bin;
	normalizeExportsForRuntimeResolution(packageJson);
	writeFileSync(join(target, "package.json"), `${JSON.stringify(packageJson, null, 2)}\n`);
}

function normalizeExportsForRuntimeResolution(packageJson) {
	if (!packageJson.exports || typeof packageJson.exports !== "object") {
		return;
	}

	for (const [key, value] of Object.entries(packageJson.exports)) {
		if (!value || typeof value !== "object" || Array.isArray(value)) {
			continue;
		}
		if (typeof value.import === "string" && typeof value.default !== "string") {
			packageJson.exports[key] = { ...value, default: value.import };
		}
	}
}

for (const lib of EMBEDDED_PACKAGES) {
	copyPackage(lib);
}

console.log("Runtime packages and SDK declarations copied to dist/node_modules/");
