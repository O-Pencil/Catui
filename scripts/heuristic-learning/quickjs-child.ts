/**
 * [WHO]: Executes one candidate in a fresh QuickJS runtime per input
 * [FROM]: QuickJS WASM release variant and the snapshot type
 * [TO]: Batch runner over JSON on stdin and stdout
 * [HERE]: scripts/heuristic-learning/quickjs-child.ts
 */

import releaseSyncVariant from "@jitl/quickjs-wasmfile-release-sync";
import { DefaultIntrinsics, newQuickJSWASMModuleFromVariant, type QuickJSWASMModule } from "quickjs-emscripten-core";
import type { Snapshot } from "./feed-cases.js";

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
  const {parse, stringify} = JSON;
  const {ownKeys} = Reflect;
  const {getOwnPropertyDescriptor, getPrototypeOf, prototype} = Object;
  return (decide, input) => {
    const answer = decide(parse(input));
    const json = stringify(answer);
    if (json && json.length > ${outputLimit}) return "output_limit";
    if (!answer || typeof answer !== "object" || getPrototypeOf(answer) !== prototype ||
        ownKeys(answer).length !== 1) return "invalid_output";
    const field = getOwnPropertyDescriptor(answer, "wakeAgent");
    if (!field || !field.enumerable || typeof field.value !== "boolean") return "invalid_output";
    return field.value ? '{"wakeAgent":true}' : '{"wakeAgent":false}';
  };
})()
`;

function execute(wasm: QuickJSWASMModule, source: string, input: Snapshot): string {
	const runtime = wasm.newRuntime();
	try {
		runtime.setMemoryLimit(16 * 1024 * 1024);
		runtime.setMaxStackSize(512 * 1024);
		runtime.removeModuleLoader();
		const context = runtime.newContext({
			intrinsics: { ...DefaultIntrinsics, Date: false, Proxy: false, TypedArrays: false },
		});
		try {
			const options = { type: "global", strict: true } as const;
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
	let data = "";
	process.stdin.setEncoding("utf8");
	for await (const chunk of process.stdin) data += chunk;
	const { source, inputs }: { source: string; inputs: Snapshot[] } = JSON.parse(data);
	if (!inputs.length) throw new Error("empty_batch");
	const wasm = await newQuickJSWASMModuleFromVariant(releaseSyncVariant);
	process.stdout.write(JSON.stringify(inputs.map((input) => execute(wasm, source, input))));
}

await main().catch(() => {
	process.exitCode = 1;
});
