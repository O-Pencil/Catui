# Editor responsiveness and file references

The terminal editor reuses wrapped rows for navigation and rendering. Editing one line preserves the wrapping of unchanged lines. Resizing the terminal rebuilds the layout for the new width. The cache holds the current document only. While output streams, the UI applies every event and groups redraw requests from partial assistant messages and tool updates into 16 ms frames. Input and completion request a redraw immediately.

Run `npm run build:deps` and `node scripts/benchmarks/editor.mjs` to measure Up followed by rendering with 1,000 mixed-script lines at 100 columns. The benchmark warms five frames, measures 100, and fails if either P95 reaches 16 ms. It excludes terminal writes, network activity, model latency and the initial layout.

## File references

Use `@src/index.ts` in a prompt or as a CLI attachment. To reference a path that starts with a literal at sign, use `@@types/global.d.ts`. In the editor, quote paths containing spaces, for example `@"docs/my file.md":2-6`. The attachment parser consumes one marker. Read, edit, write and search tools receive literal paths including leading at signs and Unicode spaces. Home directory expansion remains available. After an exact read misses, Catui can still resolve common macOS screenshot spelling variants.

File image results include a relative label, the original dimensions when available, and the displayed size when resized. For files outside the workspace, only the basename is shown. CLI image attachments are numbered in input order. If a decoder cannot determine the image dimensions, the label indicates that the size is unavailable.
