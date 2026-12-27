/**
 * [WHO]: Literal path, attachment and image identification regression fixtures
 * [FROM]: Core file tools, CLI argument parser, interactive mentions and Photon
 * [TO]: Offline tool tests
 * [HERE]: test/continuity-paths.test.ts - file identity across input surfaces
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { parseArgs } from "../cli/args.js";
import { processFileArguments } from "../cli/file-processor.js";
import { createEditTool } from "../core/tools/edit.js";
import { createReadTool } from "../core/tools/read.js";
import { createWorkspaceWriteGuard } from "../core/tools/write-guard.js";
import { createWriteTool } from "../core/tools/write.js";
import { extractAtMentionedFiles } from "../modes/interactive/at-mentions.js";
import { ImagePipelineController } from "../modes/interactive/controllers/image-pipeline-controller.js";
import { prepareFileImage } from "../modes/utils/image-resize.js";
import { loadPhoton } from "../utils/photon.js";

test("read, edit and write keep @ and Unicode spaces through strict guards", async t => {
	const cwd = mkdtempSync(join(tmpdir(), "catui-paths-"));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	const guard = createWorkspaceWriteGuard(cwd, true);
	for (const [name, other] of [["@types/foo.ts", "types/foo.ts"], ["plan\u3000now.txt", "plan now.txt"]]) {
		for (const path of [name, other]) mkdirSync(dirname(join(cwd, path)), { recursive: true });
		writeFileSync(join(cwd, other), "untouched");
		writeFileSync(join(cwd, name), "first");
		const beforeWrite = async (path: string) => {
			assert.equal(path, join(cwd, name));
			await guard(path);
		};
		const read = await createReadTool(cwd).execute("r", { path: name });
		assert.equal(read.content[0].text, "first");
		await createEditTool(cwd, { beforeWrite }).execute("e", { path: name, oldText: "first", newText: "second" });
		assert.equal(readFileSync(join(cwd, name), "utf8"), "second");
		await createWriteTool(cwd, { beforeWrite }).execute("w", { path: name, content: "third" });
		assert.equal(readFileSync(join(cwd, name), "utf8"), "third");
		assert.equal(readFileSync(join(cwd, other), "utf8"), "untouched");
		assert.deepEqual(parseArgs(["@" + name]).fileArgs, [name]);
		for (const input of ["@" + name, '@"' + name + '":1']) {
			const result = extractAtMentionedFiles(input, cwd);
			assert.equal(result.mentions[0]?.path, name);
			assert.equal(result.mentions[0]?.content, "1\tthird");
		}
	}
});

test("image reads keep names, dimensions and bytes associated across resize modes", async t => {
	const cwd = mkdtempSync(join(tmpdir(), "catui-images-"));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	const photon = await loadPhoton();
	assert.ok(photon);
	const image = new photon.PhotonImage(new Uint8Array(2100 * 21 * 4), 2100, 21);
	const png = Buffer.from(image.get_bytes());
	image.free();
	const paths = ["before/sample.png", "after/sample.png"];
	const results = await Promise.all(paths.map(async (path, i) => {
		mkdirSync(dirname(join(cwd, path)), { recursive: true });
		writeFileSync(join(cwd, path), png);
		return createReadTool(cwd, { autoResizeImages: i === 1 }).execute("image", { path });
	}));
	for (const [i, result] of results.entries()) {
		const note = result.content[0].text;
		assert.equal(result.content[1].type, "image");
		assert.ok(note.includes(paths[i]));
		assert.ok(!note.includes(cwd));
		assert.match(note, /original 2100x21/);
		assert.equal(note.includes("displayed at 2000x20"), i === 1);
	}
	const cli = await processFileArguments(paths.map(p => join(cwd, p)), { autoResizeImages: false });
	assert.equal(cli.images.length, 2);
	assert.match(cli.text, /image="1".*2100x21.*\n.*image="2".*2100x21/);
	assert.ok(!cli.text.includes(cwd));
	const local = await processFileArguments(paths, { autoResizeImages: false, cwd });
	for (const path of paths) assert.ok(local.text.includes(path));
	const pipeline = new ImagePipelineController({ getCwd: () => cwd, getAutoResizeImages: () => false } as never);
	const prepared = await pipeline.processAttachmentFiles(paths.map(path => ({
		path: join(cwd, path), bytes: png, mimeType: "image/png",
	})));
	assert.deepEqual(prepared.map(item => item.label), paths);
	assert.deepEqual(prepared.map(item => item.image), cli.images);
	for (const item of prepared) assert.match(item.dimensions, /original 2100x21/);
	const escaped = await prepareFileImage(cli.images[0], join(cwd, "line\n\u001b\"<x>.png"), cwd, false);
	assert.doesNotMatch(escaped.label, /[\n\u001b"<>]/);
});
