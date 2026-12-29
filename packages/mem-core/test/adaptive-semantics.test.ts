/**
 * [WHO]: Paraphrase, diagnostic, contradiction and transfer regression tests
 * [FROM]: Local adaptive semantic profiles
 * [TO]: NanoMem package tests
 * [HERE]: packages/mem-core/test/adaptive-semantics.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { guidance, meaning, similarity } from "../src/adaptive/semantics.js";

const diagnostics = [
	["missing-module", "TS2307", "ERR_MODULE_NOT_FOUND", "找不到模块", "Could not resolve import"],
	["missing-file", "ENOENT", "FileNotFoundError", "文件不存在"],
	["missing-export", "TS2305", "has no exported member", "没有导出"],
	["missing-name", "TS2304", "ReferenceError", "找不到名称"],
	["missing-field", "TS2339", "Property 'side' does not exist", "缺少字段"],
	["implicit-any", "TS7006", "Parameter 'x' implicitly has an 'any' type", "隐式 any"],
	["null-access", "TS2531", "TypeError: Cannot read properties of undefined", "空指针异常"],
	["not-callable", "TS2349", "TypeError: x is not a function", "不可调用"],
	["argument-count", "TS2554", "Expected 2 arguments, but got 1", "参数个数错误"],
	["duplicate-name", "TS2300", "Cannot redeclare block-scoped variable", "重复声明"],
	["invalid-json", "JSONDecodeError", "SyntaxError: unexpected end of JSON input", "JSON 解析失败"],
	["syntax-error", "TS1005", "Unexpected token", "语法错误"],
	["type-mismatch", "TS2322", "ts(2345)", "TypeError", "类型不兼容"],
	["permission-denied", "EACCES", "operation not permitted", "权限不足"],
	["address-in-use", "EADDRINUSE", "Port 8000 is already in use", "端口已被占用"],
	["connection-refused", "ECONNREFUSED", "Connection was refused", "连接被拒绝"],
	["connection-reset", "ECONNRESET", "socket hang up", "连接重置"],
	["dns-failure", "ENOTFOUND", "Could not resolve host", "域名解析失败"],
	["timeout", "ETIMEDOUT", "deadline exceeded", "请求超时"],
	["rate-limit", "HTTP 429", "Too many requests", "请求过于频繁"],
	["out-of-memory", "ENOMEM", "Heap limit", "内存耗尽"],
	["disk-full", "ENOSPC", "No space left on device", "磁盘空间不足"],
	["stack-overflow", "RecursionError", "Maximum call stack size exceeded", "递归过深"],
	["race-condition", "concurrent update", "lost update", "竞态条件"],
	["flaky-test", "non-deterministic tests", "tests fail intermittently", "测试不稳定"],
	["stale-cache", "cache invalidation", "stale cache", "缓存未刷新"],
	["dependency-conflict", "ERESOLVE", "unable to resolve dependency tree", "版本不兼容"],
	["assertion-failure", "ERR_ASSERTION", "AssertionError", "断言失败"],
	["encoding", "UnicodeDecodeError", "invalid UTF-8", "乱码"],
] as const;

test("normalize independent compiler diagnostics, runtime errors and bilingual paraphrases", () => {
	for (const [id, cause, ...variants] of diagnostics) {
		assert.ok(guidance(id));
		const profile = meaning(cause);
		assert.equal(profile.concepts[0], id, cause);
		for (const text of [id, ...variants]) {
			const alternative = meaning(text);
			assert.equal(alternative.concepts[0], id, text);
			assert.ok(similarity(profile, alternative) >= 0.55, text);
			assert.equal(similarity(profile, alternative), similarity(alternative, profile));
		}
	}
});

test("topics can align without an identical identifier or diagnostic", () => {
	for (const [a, b] of [
		["Recover the user's login credentials", "恢复登录凭据"],
		["Save settings on exit", "Persist configuration at shutdown"],
		["Terminal redraw is sluggish", "终端渲染卡顿"],
		["refreshSessionToken", "refresh_session_token"],
		["HTTPClientFactory", "http_client_factory"],
	]) {
		assert.ok(similarity(meaning(a), meaning(b)) >= 0.55, a);
	}
	assert.equal(similarity(meaning("Please fix this issue"), meaning("Fix this error, please")), 0);
	assert.ok(similarity(meaning("test terminal"), meaning("test arithmetic")) < 0.25);
	assert.ok(similarity(meaning("cache colors"), meaning("cache rotation")) < 0.55);
});

test("opposing instructions and negated or distinct diagnoses cannot produce a confident hit", () => {
	for (const [a, b] of [
		["Disable caching", "enable cache"],
		["不要启用缓存", "enable caching"],
		["Permission denied, not a timeout", "ETIMEDOUT"],
		["不是超时，而是端口冲突", "deadline expired"],
		["TypeError: not a function", "TypeError: Cannot read properties of undefined"],
		["SyntaxError: unexpected end of JSON input", "SyntaxError: Unexpected token"],
		["The server refused the connection", "ETIMEDOUT while connecting to server"],
	]) {
		assert.equal(similarity(meaning(a), meaning(b)), 0, a);
	}
	assert.deepEqual(meaning("No timeout").concepts, []);
	assert.ok(!meaning("new timeoutMs setting").concepts.includes("timeout"));
	assert.ok(!meaning("select encoding").concepts.includes("encoding"));
});

test("portable guidance admits only predefined diagnoses, never raw terms or prototype keys", () => {
	for (const text of ["", "session", "clipboard", "cache", "constructor", "toString", "__proto__", "timeout\nother"]) {
		assert.equal(guidance(text), undefined);
	}
	const p = meaning("ERR_MODULE_NOT_FOUND confidentialFooBar.ts password=sample_secret_here");
	assert.doesNotMatch(JSON.stringify(p), /sample|secret|here/);
	const advice = p.concepts.map(guidance).filter(Boolean);
	assert.equal(advice.length, 1);
	assert.doesNotMatch(advice[0]!, /confidential|foobar/i);
});

test("profiles are bounded on noisy inputs and handle colored diagnostic output", () => {
	const clipped = meaning("\x1b[31mTS2345\x1b[0m " + "word".repeat(5000) + " timeout");
	assert.deepEqual(clipped.concepts, ["type-mismatch"]);
	const verbose = meaning(Array.from({length: 500}, (_, i) => "exampleInput" + i).join(" "));
	assert.ok(verbose.terms.length <= 48);
	assert.ok(meaning(diagnostics.flat().join(" ")).concepts.length <= 16);
	assert.equal(similarity(meaning(""), meaning("")), 0);
});
