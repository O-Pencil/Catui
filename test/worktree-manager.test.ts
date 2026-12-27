/**
 * [WHO]: Regression tests for immutable Git and snapshot previews, recovery and checked writes
 * [FROM]: Node test, temporary Git repositories, SubAgentRunner and WorktreeManager
 * [TO]: Workspace reliability suite
 * [HERE]: test/worktree-manager.test.ts - isolated workspace tests
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { chmod, mkdir, rename, rm, stat, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { WorktreeManager, type WorkspacePath } from "../core/workspace/index.js";

function createTempDir(prefix: string): string {
	return mkdtempSync(join(tmpdir(), prefix));
}

test("worktree-manager: snapshot workspace tracks changes and applies them back", async () => {
	const sourceDir = createTempDir("catui-workspace-src-");
	const manager = new WorktreeManager();

	try {
		writeFileSync(join(sourceDir, "keep.txt"), "original\n", "utf-8");
		writeFileSync(join(sourceDir, "delete.txt"), "remove me\n", "utf-8");
		await mkdir(join(sourceDir, "nested"), { recursive: true });
		writeFileSync(join(sourceDir, "nested", "old.txt"), "old\n", "utf-8");

		const workspace = await manager.createSnapshotWorkspace(sourceDir);

		writeFileSync(join(workspace.path, "keep.txt"), "updated\n", "utf-8");
		await rm(join(workspace.path, "delete.txt"));
		writeFileSync(join(workspace.path, "nested", "new.txt"), "new\n", "utf-8");

		const changes = await manager.listChanges(workspace);
		assert.deepEqual(
			changes.sort((left, right) => left.path.localeCompare(right.path)),
			[
				{ path: "delete.txt", status: "deleted" },
				{ path: "keep.txt", status: "modified" },
				{ path: "nested/new.txt", status: "added" },
			],
		);

		const patchPath = join(sourceDir, ".catui", "subagent-runs", "snapshot.patch");
		const wrotePatch = await manager.writePatch(workspace, patchPath);
		assert.equal(wrotePatch, true);
		assert.equal(existsSync(patchPath), true);
		assert.match(readFileSync(patchPath, "utf-8"), /diff --git|deleted file mode|new file mode/);

		const applied = await manager.applyChanges(workspace, sourceDir);
		assert.equal(applied.length, 3);
		assert.equal(readFileSync(join(sourceDir, "keep.txt"), "utf-8"), "updated\n");
		assert.equal(existsSync(join(sourceDir, "delete.txt")), false);
		assert.equal(readFileSync(join(sourceDir, "nested", "new.txt"), "utf-8"), "new\n");
	} finally {
		await manager.disposeAll();
		rmSync(sourceDir, { recursive: true, force: true });
	}
});

test("worktree-manager: createGitWorktree falls back to snapshot outside a git repo", async () => {
	const sourceDir = createTempDir("catui-worktree-fallback-");
	const manager = new WorktreeManager();

	try {
		writeFileSync(join(sourceDir, "file.txt"), "hello\n", "utf-8");
		const workspace = await manager.createGitWorktree(undefined, sourceDir);
		assert.equal(workspace.type, "temp");

		writeFileSync(join(workspace.path, "file.txt"), "changed\n", "utf-8");
		const changedFiles = await manager.listChangedFiles(workspace);
		assert.deepEqual(changedFiles, ["file.txt"]);
	} finally {
		await manager.disposeAll();
		rmSync(sourceDir, { recursive: true, force: true });
	}
});

test("worktree-manager: worktree patch generation reads git diff output", async () => {
	const sourceDir = createTempDir("catui-worktree-git-");
	const manager = new WorktreeManager();

	try {
		writeFileSync(join(sourceDir, "tracked.txt"), "base\n", "utf-8");
		await import("node:child_process").then(({ execFileSync }) => {
			execFileSync("git", ["init"], { cwd: sourceDir, stdio: "ignore" });
			execFileSync("git", ["config", "user.name", "Test User"], { cwd: sourceDir, stdio: "ignore" });
			execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: sourceDir, stdio: "ignore" });
			execFileSync("git", ["add", "tracked.txt"], { cwd: sourceDir, stdio: "ignore" });
			execFileSync("git", ["commit", "-m", "init"], { cwd: sourceDir, stdio: "ignore" });
		});

		const workspace = await manager.createGitWorktree(undefined, sourceDir);
		assert.equal(workspace.type, "worktree");

		writeFileSync(join(workspace.path, "tracked.txt"), "updated\n", "utf-8");
		const patchPath = join(sourceDir, "worktree.patch");
		const wrotePatch = await manager.writePatch(workspace as WorkspacePath, patchPath);
		assert.equal(wrotePatch, true);
		assert.match(readFileSync(patchPath, "utf-8"), /tracked\.txt/);
	} finally {
		await manager.disposeAll();
		rmSync(sourceDir, { recursive: true, force: true });
	}
});

function fixture(t: import("node:test").TestContext) {
	const cwd = createTempDir("catui-reviewed-");
	const manager = new WorktreeManager();
	t.after(async () => {
		await manager.disposeAll();
		rmSync(cwd, { recursive: true, force: true });
	});
	const git = (where: string, ...args: string[]) => execFileSync("git", [
		"-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", ...args,
	], { cwd: where, stdio: "pipe" });
	git(cwd, "init", "-q");
	for (const name of ["a.txt", "z.txt", "old.txt", "drop.txt"]) writeFileSync(join(cwd, name), "base\n");
	git(cwd, "add", "a.txt", "z.txt", "old.txt", "drop.txt");
	git(cwd, "commit", "-qm", "fixture");
	return { cwd, manager, git, patch: join(cwd, ".catui", "changes.patch") };
}

test("Git recovery rejects replaced projects, old patch drift, changed sources and edited partial targets", async t => {
	const { cwd, manager, patch } = fixture(t);
	const workspace = await manager.createGitWorktree(undefined, cwd);
	writeFileSync(join(workspace.path, "a.txt"), "first\n");
	writeFileSync(join(workspace.path, "z.txt"), "last\n");
	await manager.writePatch(workspace, patch);
	await manager.applyChanges(workspace, cwd, "a.txt");
	const proof = manager.recoveryEvidence(workspace);
	const fresh = new WorktreeManager();
	const resume = (target = cwd) => fresh.recoverGitPreview(proof, target, patch + ".new");
	await assert.rejects(resume(fixture(t).cwd), /original Git checkout/);
	writeFileSync(join(cwd, "a.txt"), "human\n");
	await assert.rejects(resume(), /previously applied/);
	writeFileSync(join(cwd, "a.txt"), "first\n");
	writeFileSync(join(workspace.path, "z.txt"), "other\n");
	await assert.rejects(resume(), /isolated files changed/);
	writeFileSync(join(workspace.path, "z.txt"), "last\n");
	writeFileSync(patch, "tampered\n");
	await assert.rejects(resume(), /saved patch changed/);
	assert.equal(existsSync(patch + ".new"), false);
	assert.equal(readFileSync(join(cwd, "z.txt"), "utf8"), "base\n");
});

test("restarting an isolated run requires explicit re-preview and local confirmation for each remaining file", async t => {
	const { SubAgentRunner } = await import("../extensions/builtin/subagent/subagent-runner.js");
	const { cwd, manager } = fixture(t);
	const scope = { agentDir: join(cwd, ".catui", "test-config"), cwd, sessionId: "test-session" };
	const first = new SubAgentRunner(scope);
	Object.assign(first, { worktreeManager: manager, runtime: {
		spawn: async (opts: { cwd: string }) => {
			writeFileSync(join(opts.cwd, "a.txt"), "first\n");
			writeFileSync(join(opts.cwd, "z.txt"), "last\n");
			return { result: async () => ({ success: true, response: "updated" }) };
		},
	} });
	const report = await first.run("fake", { cwd, runRole: "implement" });
	assert.equal(report.success, true, report.summary);
	const originalPatch = report.patchPath;
	assert.deepEqual(await new SubAgentRunner({ ...scope, sessionId: "other" }).recoveries(), []);
	const second = new SubAgentRunner(scope);
	const third = new SubAgentRunner(scope);
	const [saved] = await second.recoveries();
	assert.equal(saved.runId, report.runId);
	await second.recover(saved);
	assert.notEqual(second.getState()?.report?.patchPath, originalPatch);
	await assert.rejects(third.recover(saved), /saved preview changed/);
	await assert.rejects(second.applyLatest(), /not applied/);
	await assert.rejects(second.applyLatest("a.txt", async () => false), /not applied/);
	assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), "base\n");
	await second.applyLatest("a.txt", async () => true);
	const [partial] = await third.recoveries();
	assert.deepEqual(partial.proof.pending, ["z.txt"]);
	await third.recover(partial);
	assert.deepEqual(third.getState()?.report?.appliedFiles, ["a.txt"]);
	assert.equal(readFileSync(join(cwd, "z.txt"), "utf8"), "base\n");
	await third.applyLatest(undefined, async () => true);
	assert.equal(readFileSync(join(cwd, "z.txt"), "utf8"), "last\n");
	assert.deepEqual(await new SubAgentRunner(scope).recoveries(), []);
});

test("Git preview exactly covers staged, committed, renamed, deleted, binary and nested untracked changes", async t => {
	const { cwd, manager, git, patch } = fixture(t);
	const workspace = await manager.createGitWorktree(undefined, cwd);
	const dir = workspace.path;
	git(dir, "mv", "old.txt", "moved name.txt");
	git(dir, "commit", "-qm", "rename");
	writeFileSync(join(dir, "a.txt"), "unstaged\n");
	writeFileSync(join(dir, "staged"), "new\n");
	git(dir, "add", "staged");
	await rm(join(dir, "drop.txt"));
	await mkdir(join(dir, "nested"));
	writeFileSync(join(dir, "nested", "二.bin"), Buffer.from([0, 255, 9, 160]));
	await manager.writePatch(workspace, patch);
	const names = ["a.txt", "drop.txt", "moved name.txt", "nested/二.bin", "old.txt", "staged"];
	assert.deepEqual(manager.reviewedFiles(workspace), names);
	assert.equal(readFileSync(patch, "utf8").match(/^diff --git /gm)?.length, names.length);
	assert.match(readFileSync(patch, "utf8"), /GIT binary patch/);
	git(cwd, "apply", "--check", patch);
	assert.deepEqual((await manager.applyChanges(workspace, cwd)).map(item => item.path), names);
	assert.deepEqual(readFileSync(join(cwd, "nested", "二.bin")), Buffer.from([0, 255, 9, 160]));
	assert.equal(existsSync(join(cwd, "old.txt")), false);
	assert.equal(readFileSync(join(cwd, "moved name.txt"), "utf8"), "base\n");
	assert.equal(readFileSync(join(cwd, "staged"), "utf8"), "new\n");
	await assert.rejects(manager.applyChanges(workspace, cwd), /No reviewed patch/);
});

for (const kind of ["worktree", "snapshot"]) {
	test(`${kind} checks every path before writing and retains conflict data`, async t => {
		const { cwd, manager, patch } = fixture(t);
		const work = kind === "snapshot" ? await manager.createSnapshotWorkspace(cwd) : await manager.createGitWorktree(undefined, cwd);
		writeFileSync(join(work.path, "a.txt"), "agent");
		await rm(join(work.path, "z.txt"));
		await manager.writePatch(work, patch);
		writeFileSync(join(cwd, "z.txt"), "human");
		await assert.rejects(manager.applyChanges(work, cwd), /Conflict.*z\.txt/);
		assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), "base\n");
		assert.equal(readFileSync(join(cwd, "z.txt"), "utf8"), "human");
		assert.equal(readFileSync(join(work.path, "a.txt"), "utf8"), "agent");
	});
	test(`${kind} rejects drift in source or preview and additions after review`, async t => {
		const { cwd, manager, patch } = fixture(t);
		const work = kind === "snapshot" ? await manager.createSnapshotWorkspace(cwd) : await manager.createGitWorktree(undefined, cwd);
		writeFileSync(join(work.path, "a.txt"), "agent");
		await manager.writePatch(work, patch);
		writeFileSync(join(work.path, "a.txt"), "changed");
		await assert.rejects(manager.applyChanges(work, cwd), /changed after review/);
		writeFileSync(join(work.path, "a.txt"), "agent");
		writeFileSync(join(work.path, "late"), "added later");
		await assert.rejects(manager.applyChanges(work, cwd), /changed after review/);
		await rm(join(work.path, "late"));
		writeFileSync(patch, "edited patch");
		await assert.rejects(manager.applyChanges(work, cwd), /Patch changed/);
		assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), "base\n");
	});
}

test("Git apply protects preexisting dirty files and separate staged content", async t => {
	const { cwd, manager, git, patch } = fixture(t);
	writeFileSync(join(cwd, "z.txt"), "dirty");
	const work = await manager.createGitWorktree(undefined, cwd);
	writeFileSync(join(work.path, "z.txt"), "agent");
	await manager.writePatch(work, patch);
	await assert.rejects(manager.applyChanges(work, cwd), /Conflict/);
	git(cwd, "add", "z.txt");
	writeFileSync(join(cwd, "z.txt"), "base\n");
	await assert.rejects(manager.applyChanges(work, cwd), /Conflict with index/);
	assert.equal(git(cwd, "show", ":z.txt").toString(), "dirty");
});

test("Snapshot never treats new human files as deletes, and refuses symlinked parents", async t => {
	const { cwd, manager, patch } = fixture(t);
	const work = await manager.createSnapshotWorkspace(cwd);
	writeFileSync(join(cwd, "only-human"), "human");
	await mkdir(join(work.path, "dir"));
	writeFileSync(join(work.path, "dir", "agent"), "agent");
	await manager.writePatch(work, patch);
	assert.deepEqual(manager.reviewedFiles(work), ["dir/agent"]);
	await symlink(cwd, join(cwd, "dir"), "dir");
	await assert.rejects(manager.applyChanges(work, cwd), /symbolic links/);
	assert.equal(existsSync(join(cwd, "agent")), false);
	assert.equal(readFileSync(join(cwd, "only-human"), "utf8"), "human");
});

test("a file can be accepted independently without losing the remaining preview", async t => {
	const { cwd, manager, patch } = fixture(t);
	const work = await manager.createGitWorktree(undefined, cwd);
	writeFileSync(join(work.path, "a.txt"), "X");
	writeFileSync(join(work.path, "z.txt"), "Y");
	await manager.writePatch(work, patch);
	await assert.rejects(manager.applyChanges(work, cwd, "../z.txt"), /No pending change/);
	await manager.applyChanges(work, cwd, "a.txt");
	assert.deepEqual(manager.reviewedFiles(work), ["z.txt"]);
	assert.equal(readFileSync(join(cwd, "z.txt"), "utf8"), "base\n");
	await assert.rejects(manager.applyChanges(work, cwd, "a.txt"), /No pending change/);
	writeFileSync(join(cwd, "a.txt"), "manual");
	await manager.applyChanges(work, cwd);
	assert.equal(readFileSync(join(cwd, "z.txt"), "utf8"), "Y");
	assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), "manual");
});

for (const kind of ["worktree", "snapshot"]) {
	test(`${kind} merges disjoint edits only after a fresh preview and rejects conflicts and later drift`, async t => {
		const { cwd, manager, git, patch } = fixture(t);
		const path = join(cwd, "a.txt");
		const base = "one\nb\nc\nd\ne\nlast\n";
		writeFileSync(path, base);
		git(cwd, "add", "a.txt");
		git(cwd, "commit", "-qm", "seed");
		const work = kind === "snapshot" ? await manager.createSnapshotWorkspace(cwd) : await manager.createGitWorktree(undefined, cwd);
		writeFileSync(join(work.path, "a.txt"), base.replace("last", "agent"));
		await manager.writePatch(work, patch);
		writeFileSync(path, base.replace("last", "human"));
		await assert.rejects(manager.mergePreview(work, cwd, patch + "-2"), /merge/i);
		assert.equal(existsSync(patch + "-2"), false);
		writeFileSync(path, base.replace("one", "human"));
		await manager.mergePreview(work, cwd, patch + "-2");
		assert.equal(readFileSync(path, "utf8"), base.replace("one", "human"));
		git(cwd, "apply", "--check", patch + "-2");
		writeFileSync(path, base.replace("one", "another"));
		await assert.rejects(manager.applyChanges(work, cwd), /Conflict/);
		writeFileSync(path, base.replace("one", "human"));
		await manager.applyChanges(work, cwd);
		assert.equal(readFileSync(path, "utf8"), base.replace("one", "human").replace("last", "agent"));
	});
}

test("unknown workspace, staged text conflict or replaced target cannot use a three-way merge", async t => {
	const { cwd, manager, git, patch } = fixture(t);
	const work = await manager.createGitWorktree(undefined, cwd);
	writeFileSync(join(work.path, "a.txt"), "agent");
	await manager.writePatch(work, patch);
	const other = new WorktreeManager();
	await assert.rejects(other.mergePreview(work, cwd, patch + "-2"), /Missing workspace baseline/);
	await assert.rejects(manager.mergePreview(work, work.path, patch + "-2"), /target differs/);
	writeFileSync(join(cwd, "a.txt"), "human");
	git(cwd, "add", "a.txt");
	await assert.rejects(manager.mergePreview(work, cwd, patch + "-2"), /Conflict with index/);
	assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), "human");
});

test("a replacement directory at the same path cannot inherit an earlier preview", async t => {
	const { cwd, manager, patch } = fixture(t);
	const work = await manager.createSnapshotWorkspace(cwd);
	writeFileSync(join(work.path, "a.txt"), "agent");
	await manager.writePatch(work, patch);
	const saved = cwd + "-previous";
	await rename(cwd, saved);
	t.after(() => rmSync(saved, { recursive: true, force: true }));
	await mkdir(join(cwd, ".catui"), { recursive: true });
	writeFileSync(patch, readFileSync(join(saved, ".catui", "changes.patch")));
	writeFileSync(join(cwd, "a.txt"), "base\n");
	await assert.rejects(manager.applyChanges(work, cwd), /target differs/);
	assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), "base\n");
});

test("checked Git apply preserves private file permissions", { skip: process.platform === "win32" }, async t => {
	const { cwd, manager, patch } = fixture(t);
	const file = join(cwd, "a.txt");
	await chmod(file, 0o600);
	const work = await manager.createGitWorktree(undefined, cwd);
	writeFileSync(join(work.path, "a.txt"), "agent");
	await manager.writePatch(work, patch);
	await manager.applyChanges(work, cwd);
	assert.equal((await stat(file)).mode & 0o777, 0o600);
});

test("binary conflict cannot be merged, including non-UTF-8 files without a null byte", async t => {
	const { cwd, manager, patch } = fixture(t);
	const file = join(cwd, "a.txt");
	const before = Buffer.from([0xff, 10, 2, 10, 3, 10, 4, 10, 5]);
	writeFileSync(file, before);
	const work = await manager.createSnapshotWorkspace(cwd);
	const after = Buffer.from(before);
	after[8] = 6;
	writeFileSync(join(work.path, "a.txt"), after);
	await manager.writePatch(work, patch);
	const human = Buffer.from(before);
	human[0] = 0xfc;
	writeFileSync(file, human);
	await assert.rejects(manager.mergePreview(work, cwd, patch + "-2"), /Cannot automatically merge/);
	assert.deepEqual(readFileSync(file), human);
});

test("a substituted copy cannot be applied or removed even if it has identical contents", async t => {
	const { cwd, manager, patch } = fixture(t);
	const work = await manager.createSnapshotWorkspace(cwd);
	writeFileSync(join(work.path, "a.txt"), "agent");
	await manager.writePatch(work, patch);
	const previous = work.path + "-previous";
	await rename(work.path, previous);
	try {
		await mkdir(work.path);
		for (const name of ["a.txt", "z.txt", "old.txt", "drop.txt"]) {
			writeFileSync(join(work.path, name), readFileSync(join(previous, name)));
		}
		await assert.rejects(manager.applyChanges(work, cwd), /workspace was replaced/);
		await assert.rejects(manager.dispose(work), /workspace was replaced/);
		assert.equal(readFileSync(join(work.path, "a.txt"), "utf8"), "agent");
		assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), "base\n");
	} finally {
		await rm(work.path, { recursive: true, force: true });
		await rename(previous, work.path);
	}
});

test("an unrecognized persisted path cannot be passed to workspace cleanup", async t => {
	const { cwd, manager } = fixture(t);
	await assert.rejects(manager.dispose({ path: cwd, type: "temp" }), /unrecognized workspace/);
	assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), "base\n");
});

test("concurrent appliers across workspace aliases cannot both replace the same bytes", async t => {
	const { cwd, manager } = fixture(t);
	const alias = cwd + "-alias";
	await symlink(cwd, alias, process.platform === "win32" ? "junction" : "dir");
	t.after(() => rmSync(alias, { force: true }));
	const before = await manager.files.capture(cwd, "a.txt");
	assert.ok(before);
	const update = (root: string, value: string) => new WorktreeManager().files.apply(root, [
		{ path: "a.txt", before, after: { mode: before.mode, data: Buffer.from(value) } },
	]);
	const results = await Promise.allSettled([update(cwd, "one"), update(alias, "two")]);
	const winner = results.findIndex(result => result.status === "fulfilled");
	assert.ok(winner >= 0);
	const loser = results[1 - winner];
	assert.equal(loser.status, "rejected");
	assert.match(loser.reason.message, /Conflict/);
	assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), ["one", "two"][winner]);
});

test("an independent process cannot publish while another workspace transaction is preparing", async t => {
	const { cwd, manager } = fixture(t);
	const before = await manager.files.capture(cwd, "a.txt");
	assert.ok(before);
	const operation = [{ path: "a.txt", before, after: { mode: before.mode, data: Buffer.from("parent") } }];
	const moduleUrl = new URL("../core/workspace/file-transactions.ts", import.meta.url).href;
	const child = `
		import { fileTransactions as files } from ${JSON.stringify(moduleUrl)};
		const cwd = process.argv[1];
		const before = await files.capture(cwd, "a.txt");
		try {
			await files.apply(cwd, [{ path: "a.txt", before, after: { mode: before.mode, data: Buffer.from("child") } }]);
			process.stdout.write("overwritten");
		} catch (error) {
			process.stdout.write(String(error.code));
		}
	`;
	await manager.files.apply(cwd, operation, undefined, async changes => {
		const result = execFileSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", child, cwd],
			{ encoding: "utf8", timeout: 12000 });
		assert.equal(result, "ELOCKED");
		assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), "base\n");
		return changes;
	});
	assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), "parent");
});

test("root identity is rechecked before publishing even after lock acquisition", async t => {
	const { cwd, manager } = fixture(t);
	const old = cwd + "-saved";
	t.after(() => rmSync(old, { recursive: true, force: true }));
	const before = await manager.files.capture(cwd, "a.txt");
	const origin = await manager.files.project(cwd);
	await assert.rejects(manager.files.apply(cwd, [{ path: "a.txt", before, after: null }], origin, async changes => {
		await rename(cwd, old);
		await mkdir(cwd);
		writeFileSync(join(cwd, "a.txt"), "base\n");
		return changes;
	}), /target differs/);
	for (const root of [cwd, old]) assert.equal(readFileSync(join(root, "a.txt"), "utf8"), "base\n");
});
