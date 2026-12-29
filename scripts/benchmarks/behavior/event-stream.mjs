/**
 * [WHO]: Refactor observations for pending stream reads and final results
 * [FROM]: AI event stream
 * [TO]: Standalone verifier and Grub history replay
 * [HERE]: scripts/benchmarks/behavior/event-stream.mjs - reusable project spec
 */
import { EventStream } from "../../../core/lib/ai/src/utils/event-stream.ts";

export const inputs = [["$id", true], ["$id", false]];

export async function actual([id, push]) {
	const stream = new EventStream(value => value === id, value => value);
	const pending = stream[Symbol.asyncIterator]().next();
	if (push) stream.push(id);
	stream.end("empty");
	const event = await pending;
	return [event.done, event.value ?? null, await stream.result()];
}
