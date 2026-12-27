import type { Response } from "express";
import { AppError } from "./http.js";

const HEARTBEAT_MS = 10_000;

// Proxies drop a connection that stays silent for about 30 seconds, and an AI answer
// can take longer. Spaces before JSON are ignored when it is parsed, so they keep the
// connection open. Once they start the status is already 200, so a later failure is
// reported only by the `error` field, which the website checks for.
export async function sendWhenReady(res: Response, work: Promise<unknown>) {
  const heartbeat = setInterval(() => {
    if (!res.headersSent) res.status(200).type("json");
    res.write(" ");
  }, HEARTBEAT_MS);
  try {
    const data = await work;
    if (res.headersSent) res.end(JSON.stringify({ data }));
    else res.json({ data });
  } catch (error) {
    if (!res.headersSent) throw error;
    const known = error instanceof AppError;
    if (!known) console.error("Unhandled error:", error);
    res.end(JSON.stringify({ error: known ? { code: error.code, message: error.message } : { code: "INTERNAL_ERROR", message: "Something went wrong." } }));
  } finally {
    clearInterval(heartbeat);
  }
}
