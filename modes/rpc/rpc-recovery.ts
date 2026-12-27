/**
 * [WHO]: RpcRecovery retains unanswered dialogs and scoped input receipts for an authenticated server
 * [FROM]: Node crypto, RPC command, response and snapshot contracts
 * [TO]: RpcCommandHandler with reconnect support enabled
 * [HERE]: modes/rpc/rpc-recovery.ts - process-local replay guards, no transcript or token persistence
 */
import { createHash, randomUUID } from "node:crypto";
import type {
	RpcCommand, RpcDialog, RpcExtensionUIResponse, RpcInputStatus, RpcRecoveryEvent, RpcRecoverySnapshot,
} from "./rpc-types.js";

type InputCommand = Extract<RpcCommand, { type: "prompt" | "steer" | "follow_up" }>;
type Receipt = { inputId: string; status: RpcInputStatus; digest: string };
type Pending = { request: RpcDialog; resolve: (response: RpcExtensionUIResponse) => void; cancel: () => void };
type CloseReason = Extract<RpcRecoveryEvent, { type: "extension_ui_closed" }>["reason"];

export class RpcRecovery {
	private epoch = randomUUID();
	private revision = 0;
	private readonly receipts = new Map<string, Receipt>();
	private readonly pending = new Map<string, Pending>();

	constructor(private scope: string, private readonly output?: (event: RpcRecoveryEvent) => void) {}

	sync(scope: string, sessionId: string): void {
		if (scope === this.scope) return;
		this.scope = scope;
		this.clear();
		this.output?.({ type: "remote_session_changed", sessionId });
	}

	clear(): void {
		this.epoch = randomUUID();
		this.receipts.clear();
		for (const item of this.pending.values()) item.cancel();
	}

	add(pending: Pending): void {
		this.pending.set(pending.request.id, pending);
		this.revision++;
	}

	close(id: string, reason: CloseReason): void {
		if (!this.pending.delete(id)) return;
		this.revision++;
		this.output?.({ type: "extension_ui_closed", id, reason });
	}

	answer(response: RpcExtensionUIResponse): boolean {
		const pending = this.pending.get(response.id);
		if (!pending) return false;
		const { request } = pending;
		if ("cancelled" in response && response.cancelled === true) {
			pending.cancel();
			return true;
		}
		if (request.method === "confirm" || request.method === "openExternalEditor") {
			if (!("confirmed" in response) || typeof response.confirmed !== "boolean") return false;
		} else if (!("value" in response) || typeof response.value !== "string" ||
			(request.method === "select" && !request.options.includes(response.value))) return false;
		pending.resolve(response);
		return true;
	}

	snapshot(): RpcRecoverySnapshot {
		return {
			epoch: this.epoch, revision: this.revision,
			dialogs: Array.from(this.pending.values(), p => p.request),
			receipts: Array.from(this.receipts.values(), ({ inputId, status }) => ({ inputId, status })),
		};
	}

	/** Claim synchronously before dispatch. Duplicate frames never call the runtime twice. */
	claim(command: InputCommand): { duplicate: boolean; receipt: Receipt } {
		const input = command.input;
		if (!this.output || !input || input.epoch !== this.epoch || typeof input.inputId !== "string" ||
			!/^[a-zA-Z0-9_-]{1,96}$/.test(input.inputId)) throw new Error("Invalid or stale input. Refresh the session.");
		const { inputId } = input;
		const digest = createHash("sha256").update(JSON.stringify([
			command.type, command.message, command.images, command.type === "prompt" && command.streamingBehavior,
		])).digest("hex");
		const existing = this.receipts.get(inputId);
		if (existing) {
			if (existing.digest !== digest) throw new Error("Input ID reused with different content.");
			return { duplicate: true, receipt: existing };
		}
		if (this.receipts.size >= 256) {
			const retired = Array.from(this.receipts.values()).find(r => r.status !== "pending");
			if (!retired) throw new Error("Too many unresolved inputs.");
			this.receipts.delete(retired.inputId);
		}
		const receipt: Receipt = { inputId, digest, status: "pending" };
		this.receipts.set(inputId, receipt);
		this.revision++;
		return { duplicate: false, receipt };
	}

	settle(receipt: Receipt, status: "failed" | "accepted"): void {
		if (this.receipts.get(receipt.inputId) !== receipt) return;
		receipt.status = status;
		this.revision++;
		this.output?.({ type: "remote_input_settled", inputId: receipt.inputId, epoch: this.epoch, status });
	}
}
