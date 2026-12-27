import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "./http.js";

// The only file that knows which AI provider is used.

// Just under the hosting limit in vercel.json, so a slow request ends with a clear message.
const TIMEOUT_MS = 270_000;

let client: GoogleGenAI | undefined;

// Asks Gemini for JSON in the given shape and validates what comes back.
export async function generateJson<T extends z.ZodType>(request: {
  system: string;
  input: string;
  schema: T;
  maxOutputTokens: number;
}): Promise<z.output<T>> {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(503, "AI_UNAVAILABLE", "The AI assistant is not set up yet.");
  }
  client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  let interaction;
  try {
    interaction = await client.interactions.create(
      {
        model: env.GEMINI_MODEL,
        system_instruction: request.system,
        input: request.input,
        // Google keeps every request by default. Drafts are confidential, so opt out.
        store: false,
        generation_config: { max_output_tokens: request.maxOutputTokens, thinking_level: "low" },
        response_format: { type: "text", mime_type: "application/json", schema: z.toJSONSchema(request.schema) },
      },
      { timeout: TIMEOUT_MS },
    );
  } catch (error) {
    const status = typeof error === "object" && error !== null && "status" in error ? error.status : undefined;
    // Status only: provider messages can quote the draft back.
    console.error("AI request failed with status:", status ?? "none");
    if (status === 429) {
      throw new AppError(503, "AI_BUSY", "The AI assistant has reached its usage limit. Please try again later.");
    }
    throw new AppError(502, "AI_FAILED", "The AI assistant could not be reached. Please try again.");
  }

  // Anything but "completed" may be cut short, so it is never used.
  const result = interaction.status === "completed" ? request.schema.safeParse(readJson(interaction.output_text)) : null;
  if (!result?.success) {
    console.error("AI request gave no usable result, status:", interaction.status);
    throw new AppError(502, "AI_FAILED", "The AI assistant could not finish this. Try again, or use a shorter text.");
  }
  return result.data;
}

function readJson(text: string | undefined): unknown {
  try {
    return JSON.parse(text ?? "");
  } catch {
    return null;
  }
}
