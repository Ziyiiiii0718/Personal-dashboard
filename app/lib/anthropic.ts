import { objectValue } from "./aiResponse";

/**
 * Server-only helper for calling the Anthropic Messages API.
 * The API key lives in the ANTHROPIC_API_KEY env var and never reaches the client.
 *
 * Setup: add to .env.local
 *   ANTHROPIC_API_KEY=sk-ant-...
 *   ANTHROPIC_MODEL=claude-sonnet-4-6   # optional, this is the default
 */

const API_URL = "https://api.anthropic.com/v1/messages";
const DEFAULT_MODEL = "claude-sonnet-4-6";

export type TextBlock = { type: "text"; text: string };
export type ImageBlock = {
  type: "image";
  source: { type: "base64"; media_type: string; data: string };
};
export type ContentBlock = TextBlock | ImageBlock;

interface CallOptions {
  system: string;
  content: ContentBlock[];
  maxTokens?: number;
}

export class AnthropicError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function callClaude({
  system,
  content,
  maxTokens = 1024,
}: CallOptions): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new AnthropicError(
      "Missing ANTHROPIC_API_KEY. Add it to .env.local (and your Vercel project env).",
      500
    );
  }
  const model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;

  const signal = AbortSignal.timeout(20_000);
  let res: Response;
  try {
    res = await fetch(API_URL, {
      signal,
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content }],
      }),
    });
  } catch {
    throw providerConnectionError(signal);
  }

  if (!res.ok) {
    if (res.status === 429) {
      throw new AnthropicError("The AI service is busy. Please try again shortly.", 429);
    }
    throw new AnthropicError("The AI service is unavailable. Please retry or use manual entry.", 502);
  }

  let payload: unknown;
  try {
    payload = await res.json();
  } catch (error) {
    if (error instanceof SyntaxError && !signal.aborted) {
      throw new AnthropicError("The AI service returned an unreadable response. Please retry.", 502);
    }
    throw providerConnectionError(signal);
  }

  try {
    const { content, stop_reason } = objectValue(payload);
    if (!Array.isArray(content) || stop_reason === "max_tokens") throw new Error("Incomplete response");
    const text = content.map(objectValue)
      .filter((block) => block.type === "text" && typeof block.text === "string")
      .map((block) => block.text)
      .join("\n")
      .trim();
    if (!text) throw new Error("Missing response text");
    return text;
  } catch {
    throw new AnthropicError("The AI service returned an incomplete response. Please retry or use manual entry.", 502);
  }
}

function providerConnectionError(signal: AbortSignal) {
  return signal.aborted
    ? new AnthropicError("The AI service timed out. Please retry or use manual entry.", 504)
    : new AnthropicError("Could not reach the AI service. Please retry or use manual entry.", 502);
}
