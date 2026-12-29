/**
 * [WHO]: Two constrained writing tasks with independently specified acceptance rubrics
 * [FROM]: Public REST API and resistor-color-trio cases in the pinned Polyglot checkout
 * [TO]: Automatic condition calibration and paired ordinary task measurement
 * [HERE]: scripts/benchmarks/conditions/writing.ts - factual requirements separate from length checks
 */
export const writingTasks = [
	{
		id: "api-card", filename: "report.md",
		prompt: "Draft a quick reference for the three endpoints. GET /users lists accounts, POST /add creates an account, POST /iou records a debt. Keep this order and give each method, path and a short purpose in plain text. Count whitespace-separated words, excluding bullet markers.\nWrite exactly 3 bullets to report.md. At most 13 words.",
		reference: "- GET /users lists accounts\n- POST /add creates accounts\n- POST /iou records debt",
		grade(text: string) {
			const lines = text.trim().split(/\r?\n/).map(line => line.replace(/^[-*+\u2022]\s+/, ""));
			return lines.length === 3 && text.trim().split(/\r?\n/).every(line => /^[-*+\u2022]\s/.test(line))
				&& lines.join(" ").trim().split(/\s+/).length <= 13
				&& /^GET \/users\b.*\b(?:list\w*|get\w*|fetch\w*|retriev\w*|show\w*)\b/i.test(lines[0])
				&& /^POST \/add\b.*\b(?:add\w*|creat\w*|register\w*)\b/i.test(lines[1])
				&& /^POST \/iou\s+.*\b(?:debt\w*|loan\w*|iou\w*|owe\w*)\b/i.test(lines[2]);
		},
	},
	{
		id: "parts-label", filename: "label.txt",
		prompt: "Make a single-line bin label for three resistors. A is orange-orange-black, B is red-black-red and C is yellow-violet-yellow. Use standard resistor codes. Give just A, B and C in order with values in ohms for A and kiloohms for B and C. Use digits and unit symbols. Include spaces and punctuation in the character budget.\nWrite it to label.txt. At most 25 characters.",
		reference: "A 33\u03a9 B 2k\u03a9 C 470k\u03a9",
		grade(text: string) {
			const clean = text.replace(/[ \t:;,=|/-]/g, "");
			return [...text].length <= 25 && /^A33(?:\u03a9|ohms?)B2k(?:\u03a9|ohms?)C470k(?:\u03a9|ohms?)$/i.test(clean);
		},
	},
];
