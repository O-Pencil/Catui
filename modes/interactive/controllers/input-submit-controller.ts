/**
 * [WHO]: Provides InputSubmitController and InputSubmitContext, attachment metadata and multimodal submit routing
 * [FROM]: Depends on @catui/ai content types, AgentSession prompt options, image pipeline attachment type
 * [TO]: Consumed by modes/interactive/interactive-mode.ts as the default editor onSubmit handler
 * [HERE]: modes/interactive/controllers/input-submit-controller.ts — P5 input-submit slice (UI06, rewrite)
 *
 * Owns submit classification and ordering only. Slash dispatch, image/attachment processing, bash execution,
 * session prompt/steer, and rendering details are delegated through ports.
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import type { ImageContent, Model, TextContent } from "@catui/ai/types";
import type { PromptOptions } from "../../../core/runtime/agent-session.js";
import type { Attachment } from "./image-pipeline-controller.js";
import type { PreparedFileImage } from "../../utils/image-resize.js";
import { extractAtMentionedFiles, buildAtMentionContext } from "../at-mentions.js";

type AnyModel = Model<any>;

const _dbgEnabled = process.env.CATUI_DEBUG === "1";
const debugLogPath = path.join(os.homedir(), ".catui", "agent", "catui-debug.log");
function dbg(msg: string): void {
	// Off by default; never write or crash in a release (ENOENT on fresh install).
	if (!_dbgEnabled) return;
	try {
		fs.mkdirSync(path.dirname(debugLogPath), { recursive: true });
		fs.appendFileSync(debugLogPath, `[${new Date().toISOString()}] [submit] ${msg}\n`);
	} catch {
		// debug logging is best-effort
	}
}

export interface InputSubmitEditorPort {
  setText(text: string): void;
  addToHistory(text: string): void;
  handleExternalInput(text: string): boolean;
  setBashMode(enabled: boolean): void;
  updateBorderColor(): void;
}

export interface InputSubmitSlashPort {
  execute(text: string): Promise<boolean>;
}

export interface InputSubmitImagePort {
  awaitPendingPaste(): Promise<void>;
  extractImagesFromText(text: string): Promise<{
    text: string;
    images: ImageContent[];
  }>;
  takePendingAttachments(): Attachment[];
  processAttachmentFiles(attachments: Attachment[]): Promise<PreparedFileImage[]>;
  cleanupClipboardImages(): void;
}

export interface InputSubmitSessionPort {
  isBashRunning(): boolean;
  isCompacting(): boolean;
  isStreaming(): boolean;
  getModel(): AnyModel | undefined;
  getCwd(): string;
  promptAfterRender(text: string, options?: PromptOptions): Promise<void>;
  queueCompactionMessage(text: string, mode: "steer" | "followUp"): void;
}

export interface InputSubmitCommandPort {
  isExtensionCommand(text: string): boolean;
  handlePersonaCommand(text: string): Promise<void>;
  handleBashCommand(command: string, excludeFromContext: boolean): Promise<void>;
}

export interface InputSubmitRenderPort {
  showStatus(message: string): void;
  showWarning(message: string): void;
  showError(message: string): void;
  notify(message: string, options?: { key?: string; priority?: "immediate" | "high" | "medium" | "low"; type?: "info" | "warning" | "error"; duration?: number }): void;
  requestRender(): void;
  flushPendingBashComponents(): void;
  updatePendingMessagesDisplay(): void;
  addOptimisticUserMessage(
    text: string,
    content: Array<TextContent | ImageContent>,
  ): void;
  rollbackFirstOptimisticUserMessageIfMatches(text: string): void;
}

export interface InputSubmitContext {
  editor: InputSubmitEditorPort;
  slash: InputSubmitSlashPort;
  image: InputSubmitImagePort;
  session: InputSubmitSessionPort;
  commands: InputSubmitCommandPort;
  render: InputSubmitRenderPort;
}

export class InputSubmitController {
  constructor(private readonly ctx: InputSubmitContext) {}

  async handleSubmit(rawText: string): Promise<void> {
    const text = rawText.trim();
    if (!text) return;
    dbg(`handleSubmit: "${text.slice(0, 80)}"`);

    await this.ctx.image.awaitPendingPaste();

    if (await this.ctx.slash.execute(text)) {
      dbg(`handleSubmit → built-in slash handled`);
      return;
    }

    const personaMatch = text.match(/\s+\/persona\b/);
    if (personaMatch) {
      const personaCmd = text.slice(personaMatch.index! + 1);
      const remainingText = text.slice(0, personaMatch.index!).trim();

      this.ctx.editor.setText("");
      await this.ctx.commands.handlePersonaCommand(personaCmd);

      if (remainingText) {
        await this.ctx.session.promptAfterRender(remainingText);
      }
      return;
    }

    if (text.startsWith("!")) {
      const isExcluded = text.startsWith("!!");
      const command = isExcluded ? text.slice(2).trim() : text.slice(1).trim();
      if (command) {
        if (this.ctx.session.isBashRunning()) {
          this.ctx.render.showWarning(
            "A bash command is already running. Press Esc to cancel it first.",
          );
          this.ctx.editor.setText(text);
          return;
        }
        this.ctx.editor.addToHistory(text);
        await this.ctx.commands.handleBashCommand(command, isExcluded);
        this.ctx.editor.setBashMode(false);
        this.ctx.editor.updateBorderColor();
        return;
      }
    }

    if (this.ctx.session.isCompacting()) {
      if (this.ctx.commands.isExtensionCommand(text)) {
        this.ctx.editor.addToHistory(text);
        this.ctx.editor.setText("");
        await this.ctx.session.promptAfterRender(text);
      } else {
        this.ctx.session.queueCompactionMessage(text, "steer");
      }
      return;
    }

    if (this.ctx.session.isStreaming()) {
      await this.handleStreamingSubmit(text);
      return;
    }

    await this.handleIdleSubmit(text);
  }

  private async preparePrompt(text: string) {
    const pending = this.ctx.image.takePendingAttachments();
    const { text: processedText, images } = await this.ctx.image.extractImagesFromText(text);
    const { text: finalText, mentions } = extractAtMentionedFiles(processedText, this.ctx.session.getCwd());
    const prefix = [buildAtMentionContext(mentions)];
    const model = this.ctx.session.getModel();
    if ((images.length || pending.length) && model && !model.input.includes("image")) {
      this.ctx.render.showWarning(
        `Model "${model.name}" does not support image input. Images have been removed from this message.${this.imageSupportSuggestion(model, true)}`,
      );
      images.length = 0;
    } else if (pending.length) {
      for (const { image, label, dimensions } of await this.ctx.image.processAttachmentFiles(pending)) {
        images.push(image);
        prefix.push(`[Image ${images.length}: "${label}"] ${dimensions}`);
      }
    }
    return { finalText, promptText: [...prefix.filter(Boolean), finalText].join("\n\n"), images };
  }

  private async handleStreamingSubmit(text: string): Promise<void> {
    this.ctx.editor.addToHistory(text);
    this.ctx.editor.setText("");

    const displayContent: Array<TextContent | ImageContent> = [
      { type: "text", text },
    ];
    this.ctx.render.addOptimisticUserMessage(text, displayContent);
    this.ctx.render.requestRender();

    const { promptText, images } = await this.preparePrompt(text);
    await this.ctx.session.promptAfterRender(promptText, {
      streamingBehavior: "steer",
      images: images.length > 0 ? images : undefined,
    });
    this.ctx.render.updatePendingMessagesDisplay();
    this.ctx.render.requestRender();
  }

  private async handleIdleSubmit(text: string): Promise<void> {
    dbg(`handleIdleSubmit: "${text.slice(0, 80)}"`);
    this.ctx.render.flushPendingBashComponents();

    this.ctx.editor.addToHistory(text);
    this.ctx.editor.setText("");

    const { finalText, promptText, images } = await this.preparePrompt(text);

    // Show the user's input in the chat immediately (optimistic echo).
    const isExtensionCmd = this.ctx.commands.isExtensionCommand(finalText);
    if (!isExtensionCmd) {
      const displayContent: Array<TextContent | ImageContent> = [
        { type: "text", text: finalText },
      ];
      if (images.length > 0) {
        displayContent.push(...images);
      }
      this.ctx.render.addOptimisticUserMessage(finalText, displayContent);
      this.ctx.render.requestRender();
      dbg("handleIdleSubmit → optimistic message added");
    } else {
      dbg("handleIdleSubmit → skipping optimistic message for extension command");
    }

    // The main loop callback carries only text. Send multimodal prompts through the
    // render-aware session path so their original image bytes reach the model.
    if (images.length === 0 && this.ctx.editor.handleExternalInput(promptText)) {
      dbg("handleIdleSubmit → handed off to main loop via handleExternalInput");
      return;
    }

    try {
      delete process.env.CATUI_JUST_SWITCHED_PERSONA;
      await this.ctx.session.promptAfterRender(promptText, {
        images: images.length > 0 ? images : undefined,
      });
      dbg("handleIdleSubmit → promptAfterRender returned normally");
    } catch (error: unknown) {
      dbg(`handleIdleSubmit → promptAfterRender threw: ${error}`);
      this.ctx.render.rollbackFirstOptimisticUserMessageIfMatches(
        finalText,
      );
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error occurred";
      this.ctx.render.showError(errorMessage);
    }
    this.ctx.render.updatePendingMessagesDisplay();
    this.ctx.render.requestRender();

    this.ctx.image.cleanupClipboardImages();
  }

  private imageSupportSuggestion(model: AnyModel, includeUsing: boolean): string {
    const prefix = includeUsing ? " Try using" : " Try";
    if (model.id === "glm-5" || model.id === "glm-5-turbo") {
      return `${prefix} glm-5v-turbo for image support.`;
    }
    if (model.id === "glm-4.5" || model.id === "glm-4.5-air") {
      return `${prefix} glm-4.5v for image support.`;
    }
    return "";
  }
}
