/**
 * [WHO]: Verifies recap header accounting and text extraction across Free, Smart and rendered messages
 * [FROM]: Depends on node:test, node:assert, recap renderer, extractor, synthesizer and local types
 * [TO]: Guards recap output and the model input assembled for Smart recap
 * [HERE]: test/recap-renderer.test.ts - content and rendering coverage for recap
 */
import assert from "node:assert/strict";
import test from "node:test";
import type { Usage } from "@catui/ai/types";
import type { ExtensionCommandContext, MessageRenderer } from "../core/extensions-host/types.js";
import { extractFreeRecap } from "../extensions/builtin/recap/recap-extractor.js";
import { createRecapRenderer } from "../extensions/builtin/recap/recap-renderer.js";
import { buildRecapContext } from "../extensions/builtin/recap/recap-synthesizer.js";
import type { RecapEntry } from "../extensions/builtin/recap/recap-types.js";

const theme = {
	fg: (_name: string, text: string) => text,
	italic: (text: string) => text,
} as any;

function renderRecap(input: { content: unknown; details?: Partial<RecapEntry>; width?: number }): string {
	const renderer = createRecapRenderer() as MessageRenderer<Partial<RecapEntry>>;
	const component = renderer(
		{
			type: "custom",
			customType: "recap",
			content: input.content as any,
			details: input.details,
		} as any,
		{},
		theme,
	);
	return component.render(input.width ?? 120).join("\n");
}

function usage(overrides: Partial<Usage> = {}): Usage {
	return {
		input: 412,
		output: 89,
		cacheRead: 0,
		cacheWrite: 0,
		totalTokens: 501,
		cost: {
			input: 0.0008,
			output: 0.00125,
			cacheRead: 0,
			cacheWrite: 0,
			total: 0.00205,
		},
		...overrides,
		cost: {
			input: 0.0008,
			output: 0.00125,
			cacheRead: 0,
			cacheWrite: 0,
			total: 0.00205,
			...overrides.cost,
		},
	};
}

test("Free and Smart recaps keep text order and exclude non-text blocks from the prompt", () => {
	const content = [{ type: "text", text: "  First" }, { type: "image", data: "hidden" }, { type: "text", text: "last  " }];
	const ctx = { sessionManager: { getEntries: () => [
		{ type: "message", message: { role: "user", content } },
		{ type: "message", message: { role: "assistant", content: [
			{ type: "thinking", thinking: "hidden" }, { type: "text", text: "Done." },
			{ type: "toolCall", name: "read", arguments: { file_path: "hidden" } },
		] } },
	] } } as unknown as ExtensionCommandContext;
	assert.equal(extractFreeRecap(ctx.sessionManager.getEntries()).goal, "First\nlast");
	assert.deepEqual(buildRecapContext(ctx), {
		prompt: "Recent conversation turns:\nUser:   First\nlast  \n\nAssistant: Done.\n\nRecent tool calls (names only): read",
		userTurns: 1, assistantTurns: 1, toolCalls: 1,
	});
});

test("recap renderer shows free header without token accounting", () => {
	const output = renderRecap({
		content: "Focus on the remaining verification gap.",
		details: {
			source: "free",
			trigger: "manual",
			triggeredAt: 1700000000000,
		},
	});

	assert.match(output, /※ recap · free/);
	assert.match(output, /Focus on the remaining verification gap\./);
	assert.doesNotMatch(output, /in \/ .* out/);
	assert.doesNotMatch(output, /~\$/);
});

test("recap renderer shows smart usage and extracts text parts", () => {
	const output = renderRecap({
		content: [
			{ type: "text", text: "First recap line." },
			{ type: "image", data: "ignored" },
			{ type: "text", text: "Second recap line." },
		],
		details: {
			source: "smart",
			trigger: "manual",
			triggeredAt: 1700000000000,
			usage: usage(),
		},
	});

	assert.match(output, /※ recap · 412 in \/ 89 out · ~\$0\.0021/);
	assert.match(output, /First recap line\./);
	assert.match(output, /Second recap line\./);
	assert.doesNotMatch(output, /ignored/);
});
