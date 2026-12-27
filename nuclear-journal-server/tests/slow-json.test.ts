import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../src/lib/http.js";
import { sendWhenReady } from "../src/lib/slow-json.js";

// Only the heartbeat timer is faked, so the network still works normally.
afterEach(() => void vi.useRealTimers());

function serve(finish: () => Promise<unknown>) {
  const app = express();
  app.get("/", (_req, res) => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const work = new Promise((resolve, reject) => setImmediate(() => {
      vi.advanceTimersByTime(25_000);
      finish().then(resolve, reject);
    }));
    return sendWhenReady(res, work);
  });
  return request(app).get("/");
}

describe("slow AI answers", () => {
  it("keeps the connection alive and still sends valid JSON", async () => {
    const res = await serve(async () => ({ title: "Done" }));
    expect(res.text.startsWith("  ")).toBe(true);
    expect(res.body).toEqual({ data: { title: "Done" } });
  });

  it("reports a late failure in the body", async () => {
    const res = await serve(async () => {
      throw new AppError(502, "AI_FAILED", "Please try again.");
    });
    expect(res.status).toBe(200);
    expect(res.body.error).toEqual({ code: "AI_FAILED", message: "Please try again." });
  });
});
