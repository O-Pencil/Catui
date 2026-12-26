/**
 * [WHO]: loadPrintSchema() compiles a local JSON Schema and validates one final JSON response
 * [FROM]: node:fs/promises, ajv, ajv-formats
 * [TO]: Loaded on demand by print-mode.ts for --output-schema
 * [HERE]: modes/print-schema.ts - typed output contract at the print boundary
 */
import { readFile } from "node:fs/promises";
import Ajv from "ajv";
import Ajv2019 from "ajv/dist/2019.js";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

export async function loadPrintSchema(path: string) {
	try {
		const schema = JSON.parse(await readFile(path, "utf8"));
		const dialect = schema?.$schema;
		const Validator = typeof dialect === "string" && dialect.includes("/2020-12/")
			? Ajv2020
			: typeof dialect === "string" && dialect.includes("/2019-09/") ? Ajv2019 : Ajv;
		const ajv = new Validator({ strictSchema: true, strictTypes: false, strictTuples: false, ownProperties: true });
		addFormats(ajv);
		// Only synchronous validation is supported. No external resolver, defaults or type coercion.
		const validate = ajv.compile(schema);
		if ("$async" in validate) throw new Error("asynchronous schemas are unsupported");
		return {
			instruction: `\n\nReturn the final response as a single JSON value, without Markdown or commentary. It must match this JSON Schema:\n${JSON.stringify(schema)}`,
			parse(text: string): unknown {
				let value: unknown;
				try {
					value = JSON.parse(text);
				} catch {
					throw new Error("The final response is not a single JSON value");
				}
				if (!validate(value)) throw new Error(ajv.errorsText(validate.errors, { dataVar: "response" }));
				return value;
			},
		};
	} catch (error) {
		throw new Error(`Invalid --output-schema file "${path}": ${error instanceof Error ? error.message : String(error)}`);
	}
}
