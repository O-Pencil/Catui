/**
 * [WHO]: Offline 1,000-line cursor and viewport benchmark
 * [FROM]: Built @catui/tui editor and Node performance clock
 * [TO]: Local performance checks after npm run build:deps
 * [HERE]: scripts/benchmarks/editor.mjs - excludes terminal writes and model work
 */
import { Editor } from "@catui/tui";

const sample = "\u8bf7\u68c0\u67e5\u8fd9\u4e2a\u9879\u76ee\u4e2d\u7684 HTTP \u8bf7\u6c42\u548c\u65ad\u7ebf\u540e\u81ea\u52a8\u91cd\u8bd5\u7684\u72b6\u6001\uff0c\u4ee5\u53ca\u6d4b\u8bd5\u8986\u76d6\u7387\u3002Test \u{1f34a} ";
for (const repeat of [1, 2]) {
	const editor = new Editor({ terminal: { rows: 36, columns: 100 }, requestRender() {} }, { borderColor: s => s });
	editor.setText(Array.from({ length: 1000 }, (_, i) => i + ": " + sample.repeat(repeat)).join("\n"));
	editor.render(100);
	const samples = [];
	for (let i = 0; i < 105; i++) {
		const start = performance.now();
		editor.handleInput("\x1b[A");
		editor.render(100);
		if (i >= 5) samples.push(performance.now() - start);
	}
	if (editor.getCursor().line >= 999) throw new Error("No cursor movement measured");
	samples.sort((a, b) => a - b);
	const p95 = samples[94];
	console.log(JSON.stringify({ lines: 1000, repeat, samples: samples.length, p50Ms: samples[49], p95Ms: p95 }));
	if (p95 >= 16) process.exitCode = 1;
}
