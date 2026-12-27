import { Router } from "express";
import { z } from "zod";
import { LANGUAGES } from "../constants.js";
import { parse } from "../lib/http.js";
import { sendWhenReady } from "../lib/slow-json.js";
import { requireRole } from "../middleware/auth.js";
import { writeLimiter } from "../middleware/rate-limit.js";
import { findTopics } from "../services/topic-finder.js";
import { ASSIST_ACTIONS, assistWriter, translateDraft } from "../services/writing-assistant.js";

export const aiRouter = Router();

// Nothing here saves an article. Results go back to the form, where a person checks,
// edits and saves them, and then the normal review applies.

const draftSchema = z.object({
  language: z.enum(LANGUAGES),
  title: z.string().trim().max(200).default(""),
  excerpt: z.string().trim().max(500).default(""),
  html: z.string().max(60_000, "is too long for the AI assistant"),
});

const canWrite = requireRole("writer", "editor");
const writerLimit = writeLimiter(20);

aiRouter.post("/translate", canWrite, writerLimit, async (req, res) => {
  const { language, ...draft } = parse(draftSchema, req.body);
  await sendWhenReady(res, translateDraft(draft, language));
});

aiRouter.post("/assist", canWrite, writerLimit, async (req, res) => {
  const { action, language, ...draft } = parse(draftSchema.extend({ action: z.enum(ASSIST_ACTIONS) }), req.body);
  await sendWhenReady(res, assistWriter(action, draft, language));
});

// Open to everyone, so the limit per visitor is low: all AI use shares one quota.
aiRouter.post("/find", writeLimiter(8), async (req, res) => {
  const { question } = parse(z.object({ question: z.string().trim().min(2).max(300) }), req.body);
  await sendWhenReady(res, findTopics(question));
});
