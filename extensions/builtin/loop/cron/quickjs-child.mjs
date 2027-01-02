/**
 * [WHO]: Executes one candidate in a fresh QuickJS runtime per input
 * [FROM]: QuickJS WASM release variant and JSON input
 * [TO]: Batch runner over JSON on stdin and stdout
 * [HERE]: extensions/builtin/loop/cron/quickjs-child.mjs
 */

import { createInterface } from "node:readline";
import releaseSyncVariant from "@jitl/quickjs-wasmfile-release-sync";
import { DefaultIntrinsics, newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";

const outputLimit = 1024;
const bootstrap = `
delete Math.random;
delete globalThis.Date;
delete globalThis.performance;
delete globalThis.console;
delete globalThis.Atomics;
delete globalThis.SharedArrayBuffer;
delete globalThis.WeakRef;
delete globalThis.FinalizationRegistry;
delete globalThis.eval;
for (const fn of [function(){}, function*(){}, async function(){}, async function*(){}]) {
  delete Object.getPrototypeOf(fn).constructor;
}
delete globalThis.Function;
(() => {
  const {parse} = JSON;
  const {ownKeys} = Reflect;
  const {getOwnPropertyDescriptor, getPrototypeOf, hasOwn, prototype} = Object;
  return (decide, input) => {
    const answer = decide(parse(input));
    if (!answer || typeof answer !== "object" || getPrototypeOf(answer) !== prototype ||
        ownKeys(answer).length !== 1) return "invalid_output";
    const field = getOwnPropertyDescriptor(answer, "wakeAgent");
    if (!field || !hasOwn(field, "value") || !field.enumerable) return "invalid_output";
    if (typeof field.value === "string" && field.value.length > ${outputLimit}) return "output_limit";
    if (typeof field.value !== "boolean") return "invalid_output";
    return field.value ? '{"wakeAgent":true}' : '{"wakeAgent":false}';
  };
})()
`;

function execute(wasm, source, input) {
	const runtime = wasm.newRuntime();
	try {
		runtime.setMemoryLimit(16 * 1024 * 1024);
		runtime.setMaxStackSize(512 * 1024);
		runtime.removeModuleLoader();
		const context = runtime.newContext({
			intrinsics: { ...DefaultIntrinsics, Date: false, Proxy: false, TypedArrays: false },
		});
		try {
			const options = { type: "global", strict: true };
			const invoke = context.unwrapResult(context.evalCode(bootstrap, "setup.js", options));
			try {
				const deadline = performance.now() + 100;
				const expired = () => performance.now() >= deadline;
				runtime.setInterruptHandler(expired);
				const candidate = context.evalCode(`(\n${source}\n)`, "candidate.js", options);
				if (candidate.error) {
					candidate.error.dispose();
					return expired() ? "timeout" : "invalid_source";
				}
				const snapshot = context.newString(JSON.stringify(input));
				try {
					const result = context.callFunction(invoke, context.undefined, candidate.value, snapshot);
					if (result.error) {
						result.error.dispose();
						return expired() ? "timeout" : "runtime_error";
					}
					const output = result.value.consume((handle) => context.getString(handle));
					if (expired()) return "timeout";
					return Buffer.byteLength(output) > outputLimit ? "output_limit" : output;
				} finally {
					snapshot.dispose();
					candidate.value.dispose();
				}
			} finally {
				invoke.dispose();
			}
		} finally {
			context.dispose();
		}
	} finally {
		runtime.dispose();
	}
}

async function main() {
	const wasm = await newQuickJSWASMModuleFromVariant(releaseSyncVariant);
	const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
	for await (const line of lines) {
		const { source, inputs } = JSON.parse(line);
		if (!inputs.length) throw new Error("empty_batch");
		process.stdout.write(JSON.stringify(inputs.map((input) => execute(wasm, source, input))) + "\n");
	}
}

await main().catch(() => {
	process.exit(1);
});
