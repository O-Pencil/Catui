/**
 * [WHO]: Checks queued setting snapshots, scoped overrides, migration and error recovery
 * [FROM]: Node test and the platform settings storage contract
 * [TO]: Offline configuration regression suite
 * [HERE]: test/settings-persistence.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
	InMemorySettingsStorage, SettingsManager, type Settings, type SettingsScope, type SettingsStorage,
} from "../core/platform/config/settings-manager.js";

class RecordingStorage extends InMemorySettingsStorage {
	writes: [SettingsScope, Settings][] = [];
	failNext = false;

	override withLock(scope: SettingsScope, fn: Parameters<SettingsStorage["withLock"]>[1]): void {
		super.withLock(scope, current => {
			const next = fn(current);
			if (next === undefined) return;
			if (this.failNext) {
				this.failNext = false;
				throw new Error("write failed");
			}
			this.writes.push([scope, JSON.parse(next)]);
			return next;
		});
	}
}

test("each queued write preserves its own fields, external siblings and profile boundaries", async () => {
	const store = new RecordingStorage();
	const manager = SettingsManager.fromStorage(store);
	const paths = ["project"];
	await store.withLockAsync("global", async () => JSON.stringify({ terminal: { showTokenStats: false } }));
	manager.setShowImages(false);
	manager.setProjectSkillPaths(paths);
	paths.push("late");
	manager.setBuddySpecies(3);
	manager.setDefaultModelAndProvider("provider", "model");
	await manager.flush();

	const terminal = { showTokenStats: false, showImages: false };
	assert.deepEqual(store.writes, [
		["global", { terminal }],
		["project", { skills: ["project"] }],
		["global", { terminal: { ...terminal, buddySpecies: 3 } }],
		["global", { terminal: { ...terminal, buddySpecies: 3 }, defaultModel: "model", defaultProvider: "provider" }],
	]);
});

test("a failed write retains pending changes for the next update", async () => {
	const store = new RecordingStorage();
	const manager = await SettingsManager.fromStorageAsync(store);
	store.failNext = true;
	manager.setShowImages(false);
	await manager.flush();
	assert.deepEqual(manager.drainErrors().map(({ scope, error }) => [scope, error.message]), [["global", "write failed"]]);
	manager.setBuddyEnabled(true);
	await manager.flush();
	assert.deepEqual(store.writes, [["global", { terminal: { showImages: false, buddyEnabled: true } }]]);
});

for (const asyncLoad of [false, true]) {
	test(`reload keeps the last valid scope and protects malformed storage (${asyncLoad ? "async" : "sync"})`, async () => {
		const store = new InMemorySettingsStorage();
		store.withLock("global", () => '{"queueMode":"all","websockets":true,"skills":{"customDirectories":["a"]}}');
		store.withLock("project", () => '{"skills":["b"]}');
		const manager = asyncLoad ? await SettingsManager.fromStorageAsync(store) : SettingsManager.fromStorage(store);
		const reload = () => asyncLoad ? manager.reloadAsync() : manager.reload();
		assert.deepEqual(manager.getGlobalSettings(), { steeringMode: "all", transport: "websocket", skills: ["a"] });
		assert.deepEqual(manager.getSkillPaths(), ["b"]);

		store.withLock("project", () => "{");
		await reload();
		assert.deepEqual(manager.drainErrors().map(item => item.scope), ["project"]);
		assert.deepEqual(manager.getSkillPaths(), ["b"]);
		manager.setProjectSkillPaths(["unsaved"]);
		manager.setSkillPaths(["global"]);
		await manager.flush();
		assert.equal(await store.readStorageAsync("project"), "{");

		store.withLock("project", () => "{}");
		await reload();
		assert.deepEqual(manager.getSkillPaths(), ["global"]);
		manager.setProjectThemePaths(["dark"]);
		await manager.flush();
		assert.deepEqual(JSON.parse((await store.readStorageAsync("project"))!), { themes: ["dark"] });
	});
}
