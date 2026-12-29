/**
 * [WHO]: Keyboard input handling - setKittyProtocolActive, isKittyProtocolActive, Key, matchesKey, parseKey
 * [FROM]: No external dependencies
 * [TO]: Consumed by core/lib/tui/src/index.ts, TUI components
 * [HERE]: core/lib/tui/src/keys.ts - keyboard input handling for terminal applications
 *
 * Supports both legacy terminal sequences and Kitty keyboard protocol.
 * See: https://sw.kovidgoyal.net/kitty/keyboard-protocol/
 */


// =============================================================================
// Global Kitty Protocol State
// =============================================================================

let _kittyProtocolActive = false;

/**
 * Set the global Kitty keyboard protocol state.
 * Called by ProcessTerminal after detecting protocol support.
 */
export function setKittyProtocolActive(active: boolean): void {
	_kittyProtocolActive = active;
}

/**
 * Query whether Kitty keyboard protocol is currently active.
 */
export function isKittyProtocolActive(): boolean {
	return _kittyProtocolActive;
}

// =============================================================================
// Type-Safe Key Identifiers
// =============================================================================

type Letter =
	| "a"
	| "b"
	| "c"
	| "d"
	| "e"
	| "f"
	| "g"
	| "h"
	| "i"
	| "j"
	| "k"
	| "l"
	| "m"
	| "n"
	| "o"
	| "p"
	| "q"
	| "r"
	| "s"
	| "t"
	| "u"
	| "v"
	| "w"
	| "x"
	| "y"
	| "z";

type SymbolKey =
	| "`"
	| "-"
	| "="
	| "["
	| "]"
	| "\\"
	| ";"
	| "'"
	| ","
	| "."
	| "/"
	| "!"
	| "@"
	| "#"
	| "$"
	| "%"
	| "^"
	| "&"
	| "*"
	| "("
	| ")"
	| "_"
	| "+"
	| "|"
	| "~"
	| "{"
	| "}"
	| ":"
	| "<"
	| ">"
	| "?";

type SpecialKey =
	| "escape"
	| "esc"
	| "enter"
	| "return"
	| "tab"
	| "space"
	| "backspace"
	| "delete"
	| "insert"
	| "clear"
	| "home"
	| "end"
	| "pageUp"
	| "pageDown"
	| "up"
	| "down"
	| "left"
	| "right"
	| "f1"
	| "f2"
	| "f3"
	| "f4"
	| "f5"
	| "f6"
	| "f7"
	| "f8"
	| "f9"
	| "f10"
	| "f11"
	| "f12";

type BaseKey = Letter | SymbolKey | SpecialKey;

/**
 * Union type of all valid key identifiers.
 * Provides autocomplete and catches typos at compile time.
 */
export type KeyId =
	| BaseKey
	| `ctrl+${BaseKey}`
	| `shift+${BaseKey}`
	| `alt+${BaseKey}`
	| `ctrl+shift+${BaseKey}`
	| `shift+ctrl+${BaseKey}`
	| `ctrl+alt+${BaseKey}`
	| `alt+ctrl+${BaseKey}`
	| `shift+alt+${BaseKey}`
	| `alt+shift+${BaseKey}`
	| `ctrl+shift+alt+${BaseKey}`
	| `ctrl+alt+shift+${BaseKey}`
	| `shift+ctrl+alt+${BaseKey}`
	| `shift+alt+ctrl+${BaseKey}`
	| `alt+ctrl+shift+${BaseKey}`
	| `alt+shift+ctrl+${BaseKey}`;

/**
 * Helper object for creating typed key identifiers with autocomplete.
 *
 * Usage:
 * - Key.escape, Key.enter, Key.tab, etc. for special keys
 * - Key.backtick, Key.comma, Key.period, etc. for symbol keys
 * - Key.ctrl("c"), Key.alt("x") for single modifier
 * - Key.ctrlShift("p"), Key.ctrlAlt("x") for combined modifiers
 */
export const Key = {
	// Special keys
	escape: "escape" as const,
	esc: "esc" as const,
	enter: "enter" as const,
	return: "return" as const,
	tab: "tab" as const,
	space: "space" as const,
	backspace: "backspace" as const,
	delete: "delete" as const,
	insert: "insert" as const,
	clear: "clear" as const,
	home: "home" as const,
	end: "end" as const,
	pageUp: "pageUp" as const,
	pageDown: "pageDown" as const,
	up: "up" as const,
	down: "down" as const,
	left: "left" as const,
	right: "right" as const,
	f1: "f1" as const,
	f2: "f2" as const,
	f3: "f3" as const,
	f4: "f4" as const,
	f5: "f5" as const,
	f6: "f6" as const,
	f7: "f7" as const,
	f8: "f8" as const,
	f9: "f9" as const,
	f10: "f10" as const,
	f11: "f11" as const,
	f12: "f12" as const,

	// Symbol keys
	backtick: "`" as const,
	hyphen: "-" as const,
	equals: "=" as const,
	leftbracket: "[" as const,
	rightbracket: "]" as const,
	backslash: "\\" as const,
	semicolon: ";" as const,
	quote: "'" as const,
	comma: "," as const,
	period: "." as const,
	slash: "/" as const,
	exclamation: "!" as const,
	at: "@" as const,
	hash: "#" as const,
	dollar: "$" as const,
	percent: "%" as const,
	caret: "^" as const,
	ampersand: "&" as const,
	asterisk: "*" as const,
	leftparen: "(" as const,
	rightparen: ")" as const,
	underscore: "_" as const,
	plus: "+" as const,
	pipe: "|" as const,
	tilde: "~" as const,
	leftbrace: "{" as const,
	rightbrace: "}" as const,
	colon: ":" as const,
	lessthan: "<" as const,
	greaterthan: ">" as const,
	question: "?" as const,

	// Single modifiers
	ctrl: <K extends BaseKey>(key: K): `ctrl+${K}` => `ctrl+${key}`,
	shift: <K extends BaseKey>(key: K): `shift+${K}` => `shift+${key}`,
	alt: <K extends BaseKey>(key: K): `alt+${K}` => `alt+${key}`,

	// Combined modifiers
	ctrlShift: <K extends BaseKey>(key: K): `ctrl+shift+${K}` => `ctrl+shift+${key}`,
	shiftCtrl: <K extends BaseKey>(key: K): `shift+ctrl+${K}` => `shift+ctrl+${key}`,
	ctrlAlt: <K extends BaseKey>(key: K): `ctrl+alt+${K}` => `ctrl+alt+${key}`,
	altCtrl: <K extends BaseKey>(key: K): `alt+ctrl+${K}` => `alt+ctrl+${key}`,
	shiftAlt: <K extends BaseKey>(key: K): `shift+alt+${K}` => `shift+alt+${key}`,
	altShift: <K extends BaseKey>(key: K): `alt+shift+${K}` => `alt+shift+${key}`,

	// Triple modifiers
	ctrlShiftAlt: <K extends BaseKey>(key: K): `ctrl+shift+alt+${K}` => `ctrl+shift+alt+${key}`,
} as const;

// =============================================================================
// Constants
// =============================================================================

// Every single-character constant on Key is a supported symbol.
const SYMBOL_KEYS = new Set<string>(Object.values(Key).filter(
	(value): value is SymbolKey => typeof value === "string" && value.length === 1,
));

const MODIFIERS = {
	shift: 1,
	alt: 2,
	ctrl: 4,
} as const;

const LOCK_MASK = 64 + 128; // Caps Lock + Num Lock

const CONTROL_KEYS: Partial<Record<number, SpecialKey>> = {
	27: "escape",
	9: "tab",
	13: "enter",
	57414: "enter", // Kitty numpad Enter
	32: "space",
	127: "backspace",
};

const ARROWS = { A: "up", B: "down", C: "right", D: "left" } as const;
const CSI_FINALS = { ...ARROWS, H: "home", F: "end" } as const;
const TILDE_KEYS = new Map<number, SpecialKey>([
	[2, "insert"],
	[3, "delete"],
	[5, "pageUp"],
	[6, "pageDown"],
	[7, "home"],
	[8, "end"],
]);

// The parser and matcher share the same unambiguous legacy sequences.
// Raw letters and control aliases are handled separately because some overlap.
const LEGACY_KEY_IDS: Record<string, KeyId> = {
	"\x1b": "escape",
	"\t": "tab",
	"\x1b[Z": "shift+tab",
	"\r": "enter",
	"\x1bOM": "enter",
	" ": "space",
	"\x7f": "backspace",
	"\b": "backspace",
	"\x1b\x7f": "alt+backspace",
	"\x1b\b": "alt+backspace",
	"\x1b[E": "clear",
	"\x1bOE": "clear",
	"\x1b[[5~": "pageUp",
	"\x1b[[6~": "pageDown",
	"\x1bb": "alt+left",
	"\x1bf": "alt+right",
	"\x1bp": "alt+up",
	"\x1bn": "alt+down",
	"\x1bOP": "f1",
	"\x1bOQ": "f2",
	"\x1bOR": "f3",
	"\x1bOS": "f4",
	"\x1b[11~": "f1",
	"\x1b[12~": "f2",
	"\x1b[13~": "f3",
	"\x1b[14~": "f4",
	"\x1b[[A": "f1",
	"\x1b[[B": "f2",
	"\x1b[[C": "f3",
	"\x1b[[D": "f4",
	"\x1b[[E": "f5",
	"\x1b[15~": "f5",
	"\x1b[17~": "f6",
	"\x1b[18~": "f7",
	"\x1b[19~": "f8",
	"\x1b[20~": "f9",
	"\x1b[21~": "f10",
	"\x1b[23~": "f11",
	"\x1b[24~": "f12",
};

for (const [code, key] of Object.entries(CSI_FINALS)) {
	LEGACY_KEY_IDS["\x1b[" + code] = key;
	LEGACY_KEY_IDS["\x1bO" + code] = key;
}

// rxvt uses lowercase letters for arrows and clear, and $ or ^ for editing keys.
for (const [code, key] of Object.entries({ ...ARROWS, E: "clear" } as const)) {
	LEGACY_KEY_IDS["\x1b[" + code.toLowerCase()] = Key.shift(key);
	LEGACY_KEY_IDS["\x1bO" + code.toLowerCase()] = Key.ctrl(key);
}
for (const [code, key] of TILDE_KEYS) {
	LEGACY_KEY_IDS["\x1b[" + code + "~"] = key;
	LEGACY_KEY_IDS["\x1b[" + code + "$"] = Key.shift(key);
	LEGACY_KEY_IDS["\x1b[" + code + "^"] = Key.ctrl(key);
}

function legacyKey(data: string): KeyId | undefined {
	// Kitty and Ghostty custom mappings reuse legacy newline and Alt+Enter.
	if (data === "\n") return _kittyProtocolActive ? "shift+enter" : "enter";
	if (data === "\x1b\r") return _kittyProtocolActive ? "shift+enter" : "alt+enter";
	if (!_kittyProtocolActive) {
		if (data === "\x00") return "ctrl+space";
		if (data === "\x1b ") return "alt+space";
		if (data === "\x1bB") return "alt+left";
		if (data === "\x1bF") return "alt+right";
	}
	return LEGACY_KEY_IDS[data];
}

// =============================================================================
// Kitty Protocol Parsing
// =============================================================================

/**
 * Event types from Kitty keyboard protocol (flag 2)
 * 1 = key press, 2 = key repeat, 3 = key release
 */
export type KeyEventType = "press" | "repeat" | "release";

/**
 * Check if the last parsed key event was a key release.
 * Only meaningful when Kitty keyboard protocol with flag 2 is active.
 */
export function isKeyRelease(data: string): boolean {
	// A bracketed paste can contain these suffixes as plain text.
	return !data.includes("\x1b[200~") && /:3[u~ABCDHF]/.test(data);
}

/**
 * Check if the last parsed key event was a key repeat.
 * Only meaningful when Kitty keyboard protocol with flag 2 is active.
 */
export function isKeyRepeat(data: string): boolean {
	return !data.includes("\x1b[200~") && /:2[u~ABCDHF]/.test(data);
}

interface ParsedKittySequence {
	key: number | SpecialKey;
	modifier: number;
	baseLayoutKey?: number;
}

function isLetterOrSymbol(code: number): boolean {
	return (code >= 97 && code <= 122) || SYMBOL_KEYS.has(String.fromCharCode(code));
}

function kittyModifier(value: string | undefined): number {
	return ((value ? parseInt(value, 10) : 1) - 1) & ~LOCK_MASK;
}

function parseKittySequence(data: string): ParsedKittySequence | undefined {
	if (!data.startsWith("\x1b[")) return;

	// CSI codepoint[:shifted[:base]][;modifier][:event]u. Alternate layouts
	// may omit shifted. Latin letters and symbols take priority over the
	// physical key so remapped keyboards keep their logical shortcuts.
	const unicode = data.match(/^\x1b\[(\d+)(?::\d*)?(?::(\d+))?(?:;(\d+))?(?::\d+)?u$/);
	if (unicode) {
		const key = parseInt(unicode[1]!, 10);
		const baseLayoutKey = unicode[2] && !isLetterOrSymbol(key) ? parseInt(unicode[2], 10) : undefined;
		return { key, baseLayoutKey, modifier: kittyModifier(unicode[3]) };
	}

	const cursor = data.match(/^\x1b\[1;(\d+)(?::\d+)?([ABCDHF])$/);
	if (cursor) {
		const key = CSI_FINALS[cursor[2] as keyof typeof CSI_FINALS];
		return { key, modifier: kittyModifier(cursor[1]) };
	}

	const tilde = data.match(/^\x1b\[(\d+)(?:;(\d+))?(?::\d+)?~$/);
	if (tilde) {
		const key = TILDE_KEYS.get(parseInt(tilde[1]!, 10));
		if (key) return { key, modifier: kittyModifier(tilde[2]) };
	}
}

function matchesKittySequence(data: string, key: string, modifier: number): boolean {
	const parsed = parseKittySequence(data);
	if (!parsed || parsed.modifier !== modifier) return false;
	if (typeof parsed.key === "string") return parsed.key.toLowerCase() === key;

	// Both the reported key and the alternate layout can match a binding.
	if (key.length === 1) {
		const code = key.charCodeAt(0);
		return parsed.key === code || parsed.baseLayoutKey === code;
	}
	return CONTROL_KEYS[parsed.key] === key ||
		(parsed.baseLayoutKey !== undefined && CONTROL_KEYS[parsed.baseLayoutKey] === key);
}

function formatKey(key: string, modifier: number): string {
	if (modifier & MODIFIERS.alt) key = "alt+" + key;
	if (modifier & MODIFIERS.ctrl) key = "ctrl+" + key;
	if (modifier & MODIFIERS.shift) key = "shift+" + key;
	return key;
}

/**
 * Match xterm modifyOtherKeys format: CSI 27 ; modifiers ; keycode ~
 * This is used by terminals when Kitty protocol is not enabled.
 * Modifier values are 1-indexed: 2=shift, 3=alt, 5=ctrl, etc.
 */
function matchesModifyOtherKeys(data: string, expectedKeycode: number, expectedModifier: number): boolean {
	const match = data.match(/^\x1b\[27;(\d+);(\d+)~$/);
	if (!match) return false;
	const modValue = parseInt(match[1]!, 10);
	const keycode = parseInt(match[2]!, 10);
	// Convert from 1-indexed xterm format to our 0-indexed format
	const actualMod = modValue - 1;
	return keycode === expectedKeycode && actualMod === expectedModifier;
}

// =============================================================================
// Generic Key Matching
// =============================================================================

/**
 * Get the control character for a key.
 * Uses the universal formula: code & 0x1f (mask to lower 5 bits)
 *
 * Works for:
 * - Letters a-z → 1-26
 * - Symbols [\]_ → 27, 28, 29, 31
 * - Also maps - to same as _ (same physical key on US keyboards)
 */
function rawCtrlChar(key: string): string | null {
	const char = key.toLowerCase();
	const code = char.charCodeAt(0);
	if ((code >= 97 && code <= 122) || char === "[" || char === "\\" || char === "]" || char === "_") {
		return String.fromCharCode(code & 0x1f);
	}
	// Handle - as _ (same physical key on US keyboards)
	if (char === "-") {
		return String.fromCharCode(31); // Same as Ctrl+_
	}
	return null;
}

/**
 * Match input data against a key identifier string.
 *
 * Supported key identifiers:
 * - Single keys: "escape", "tab", "enter", "backspace", "delete", "home", "end", "space"
 * - Arrow keys: "up", "down", "left", "right"
 * - Ctrl combinations: "ctrl+c", "ctrl+z", etc.
 * - Shift combinations: "shift+tab", "shift+enter"
 * - Alt combinations: "alt+enter", "alt+backspace"
 * - Combined modifiers: "shift+ctrl+p", "ctrl+alt+x"
 *
 * Use the Key helper for autocomplete: Key.ctrl("c"), Key.escape, Key.ctrlShift("p")
 *
 * @param data - Raw input data from terminal
 * @param keyId - Key identifier (e.g., "ctrl+c", "escape", Key.ctrl("c"))
 */
export function matchesKey(data: string, keyId: KeyId): boolean {
	const parts = keyId.toLowerCase().split("+");
	const base = parts[parts.length - 1];
	if (!base) return false;
	const key = base === "esc" ? "escape" : base === "return" ? "enter" : base;
	let modifier = 0;
	if (parts.includes("shift")) modifier |= MODIFIERS.shift;
	if (parts.includes("alt")) modifier |= MODIFIERS.alt;
	if (parts.includes("ctrl")) modifier |= MODIFIERS.ctrl;

	if (key.length === 1) {
		if (!isLetterOrSymbol(key.charCodeAt(0))) return false;
		if (modifier === 0 && data === key) return true;
		if (modifier === MODIFIERS.shift && data === key.toUpperCase()) return true;
		if (modifier === MODIFIERS.ctrl && data === rawCtrlChar(key)) return true;
		if (!_kittyProtocolActive) {
			// An ESC-prefixed control byte takes precedence over CSI u for this chord.
			if (modifier === (MODIFIERS.ctrl | MODIFIERS.alt)) {
				const raw = rawCtrlChar(key);
				if (raw) return data === "\x1b" + raw;
			}
			if (modifier === MODIFIERS.alt && key >= "a" && key <= "z" && data === "\x1b" + key) return true;
		}
	} else {
		if (key === "escape" && modifier !== 0) return false;
		const legacy = legacyKey(data);
		if (typeof legacy === "string" && legacy.toLowerCase() === formatKey(key, modifier)) return true;

		// CSI 1~ and 4~ are accepted bindings, but parseKey has never named them.
		if (modifier === 0 && key === "home" && data === "\x1b[1~") return true;
		if (modifier === 0 && key === "end" && data === "\x1b[4~") return true;
		if (key === "enter" && (modifier === MODIFIERS.shift || modifier === MODIFIERS.alt)) {
			if (matchesModifyOtherKeys(data, 13, modifier)) return true;
		}
	}

	return matchesKittySequence(data, key, modifier);
}

/**
 * Parse input data and return the key identifier if recognized.
 *
 * @param data - Raw input data from terminal
 * @returns Key identifier string (e.g., "ctrl+c") or undefined
 */
export function parseKey(data: string): string | undefined {
	const kitty = parseKittySequence(data);
	if (kitty) {
		const code = kitty.baseLayoutKey ?? kitty.key;
		if (typeof code === "string") return formatKey(code, kitty.modifier);
		const name = CONTROL_KEYS[code] ?? (isLetterOrSymbol(code) ? String.fromCharCode(code) : undefined);
		if (name) return formatKey(name, kitty.modifier);
	}

	const legacy = legacyKey(data);
	if (legacy) return legacy;

	// Raw control bytes are named even when Kitty suppresses legacy matches.
	if (data === "\x00") return "ctrl+space";
	if (data === "\x1c") return "ctrl+\\";
	if (data === "\x1d") return "ctrl+]";
	if (data === "\x1f") return "ctrl+-";
	if (data === "\x1b\x1b") return "ctrl+alt+[";
	if (data === "\x1b\x1c") return "ctrl+alt+\\";
	if (data === "\x1b\x1d") return "ctrl+alt+]";
	if (data === "\x1b\x1f") return "ctrl+alt+-";

	if (!_kittyProtocolActive && data.length === 2 && data[0] === "\x1b") {
		const code = data.charCodeAt(1);
		if (code >= 1 && code <= 26) {
			return `ctrl+alt+${String.fromCharCode(code + 96)}`;
		}
		// Legacy alt+letter (ESC followed by letter a-z)
		if (code >= 97 && code <= 122) {
			return `alt+${String.fromCharCode(code)}`;
		}
	}

	// Raw Ctrl+letter
	if (data.length === 1) {
		const code = data.charCodeAt(0);
		if (code >= 1 && code <= 26) {
			return `ctrl+${String.fromCharCode(code + 96)}`;
		}
		if (code >= 32 && code <= 126) {
			return data;
		}
	}

	return undefined;
}
