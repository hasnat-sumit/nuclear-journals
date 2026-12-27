import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env.js";
import { Article, ensureSearchIndex } from "../src/models/article.model.js";
import { app, createCategory, LONG_HTML, makeReviewerAvailable, signUp, startDatabase, stopDatabase, validArticle, type Agent } from "./helpers.js";

// Stands in for Google, so tests never use the network or the quota.
const create = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    interactions = { create };
  },
}));
const answer = (value: unknown, status = "completed") => create.mockResolvedValueOnce({ status, output_text: JSON.stringify(value) });

const BANGLA_HTML = `<h2>ভূমিকা</h2><p>${"পারমাণবিক নিরাপত্তা গুরুত্বপূর্ণ। ".repeat(50)}</p>`;
const translation = { title: "অবশিষ্ট তাপ", excerpt: "অবশিষ্ট তাপ কেন গুরুত্বপূর্ণ তার সংক্ষিপ্ত পরিচিতি।", contentHtml: BANGLA_HTML };

const testApp = app();
let writer: Agent;
let editor: Agent;
let reader: Agent;
let category: string;

beforeAll(async () => {
  await startDatabase();
  writer = (await signUp(testApp, "writer")).agent;
  editor = (await signUp(testApp, "editor")).agent;
  reader = (await signUp(testApp, "reader")).agent;
  category = await createCategory();
});
afterAll(stopDatabase);
beforeEach(() => create.mockReset());

async function createDraft(body: Record<string, unknown>, expected = 201) {
  const res = await writer.post("/api/v1/writer/articles").send({ ...validArticle(category, "Bilingual Article"), ...body }).expect(expected);
  return res.body.data;
}

async function publish(id: string) {
  await writer.post(`/api/v1/writer/articles/${id}/submit`).send({}).expect(200);
  await editor.post(`/api/v1/admin/articles/${id}/approve`).send({}).expect(200);
  await editor.post(`/api/v1/admin/articles/${id}/publish`).send({}).expect(200);
}

describe("articles in two languages", () => {
  it("publishes both languages at one address, and finds them by Bangla search", async () => {
    const { id, slug } = await createDraft({ translation });
    await publish(id);

    const english = await request(testApp).get(`/api/v1/articles/${slug}`).expect(200);
    expect(english.body.data).toMatchObject({ title: "Bilingual Article", language: "en", languages: ["en", "bn"] });
    const bangla = await request(testApp).get(`/api/v1/articles/${slug}?lang=bn`).expect(200);
    expect(bangla.body.data).toMatchObject({ title: translation.title, language: "bn" });
    expect(bangla.body.data.contentHtml).toContain("ভূমিকা");
    expect((await request(testApp).get(`/api/v1/articles/${slug}?lang=xx`).expect(200)).body.data.language).toBe("en");

    const found = await request(testApp).get(`/api/v1/search?q=${encodeURIComponent("পারমাণবিক")}`).expect(200);
    expect(found.body.data.map((row: { slug: string }) => row.slug)).toContain(slug);
  });

  it("accepts an article written in Bangla, with no translation", async () => {
    const { id, slug } = await createDraft({ originalLanguage: "bn", title: translation.title, contentHtml: BANGLA_HTML });
    await publish(id);
    const { body } = await request(testApp).get(`/api/v1/articles/${slug}`).expect(200);
    expect(body.data).toMatchObject({ language: "bn", languages: ["bn"] });
  });

  it("cleans the translation's HTML, and lets the writer edit or remove it", async () => {
    const { id } = await createDraft({ translation: { ...translation, contentHtml: `${BANGLA_HTML}<script>alert(1)</script>` } });
    const path = `/api/v1/writer/articles/${id}`;
    expect((await writer.get(path)).body.data.translation.contentHtml).not.toContain("<script");
    await writer.patch(path).send({ translation: { ...translation, title: "নতুন শিরোনাম" } }).expect(200);
    expect((await writer.get(path)).body.data.translation.title).toBe("নতুন শিরোনাম");
    await writer.patch(path).send({ translation: null }).expect(200);
    expect((await writer.get(path)).body.data.translation).toBeNull();
  });

  it("refuses to submit a half-finished translation", async () => {
    const { id } = await createDraft({ translation: { ...translation, title: "" } });
    await writer.post(`/api/v1/writer/articles/${id}/submit`).send({}).expect(422);
  });

  it("shows the translation to reviewers", async () => {
    const reviewer = await signUp(testApp, "reviewer");
    await makeReviewerAvailable(reviewer.id, category);
    const { id } = await createDraft({ translation });
    await writer.post(`/api/v1/writer/articles/${id}/submit`).send({}).expect(200);
    await editor.post(`/api/v1/admin/articles/${id}/assign-reviewers`).send({ mode: "automatic" }).expect(201);
    const { body: list } = await reviewer.agent.get("/api/v1/reviewer/assignments");
    const { body } = await reviewer.agent.get(`/api/v1/reviewer/assignments/${list.data[0].id}`).expect(200);
    expect(body.data.article.translation.title).toBe(translation.title);
  });

  it("replaces the search index of a database made before translations", async () => {
    await Article.collection.dropIndex("article_search");
    await Article.collection.createIndex({ title: "text" }, { name: "article_search" });
    await ensureSearchIndex();
    const index = (await Article.collection.indexes()).find((item) => item.name === "article_search");
    expect(index?.weights).toHaveProperty(["translation.title"]);
  });
});

describe("AI help for writers", () => {
  const draft = { language: "en", title: "Decay Heat", excerpt: "A summary.", html: LONG_HTML };

  it("translates a draft without saving anything, and asks Google not to store it", async () => {
    answer({ title: translation.title, excerpt: translation.excerpt, html: `${BANGLA_HTML}<script>x</script>` });
    const before = await Article.countDocuments();
    const { body } = await writer.post("/api/v1/ai/translate").send(draft).expect(200);
    expect(body.data).toMatchObject({ language: "bn", title: translation.title });
    expect(body.data.html).not.toContain("<script");
    expect(await Article.countDocuments()).toBe(before);
    expect(create.mock.calls[0]![0]).toMatchObject({ store: false, model: "gemini-3.8-flash" });
  });

  it("offers corrections, titles and a summary", async () => {
    answer({ html: "<p>Corrected text.</p>", changes: ["Fixed a verb"] });
    expect((await writer.post("/api/v1/ai/assist").send({ ...draft, action: "grammar" }).expect(200)).body.data.html).toBe("<p>Corrected text.</p>");
    answer({ titles: ["One", "Two"] });
    expect((await writer.post("/api/v1/ai/assist").send({ ...draft, action: "titles" }).expect(200)).body.data.titles).toEqual(["One", "Two"]);
    answer({ summary: "Short." });
    expect((await writer.post("/api/v1/ai/assist").send({ ...draft, action: "summary" }).expect(200)).body.data.summary).toBe("Short.");
  });

  it("is only for writers and editors", async () => {
    await request(testApp).post("/api/v1/ai/translate").send(draft).expect(401);
    await reader.post("/api/v1/ai/assist").send({ ...draft, action: "grammar" }).expect(403);
    expect(create).not.toHaveBeenCalled();
  });

  it("refuses results that are cut short, malformed or missing an image", async () => {
    answer({ title: "x", excerpt: "x", html: "<p>half</p>" }, "incomplete");
    await editor.post("/api/v1/ai/translate").send(draft).expect(502);
    answer({ unexpected: true });
    await editor.post("/api/v1/ai/translate").send(draft).expect(502);
    answer({ title: "x", excerpt: "x", html: "<p>No image</p>" });
    await editor.post("/api/v1/ai/translate").send({ ...draft, html: `${LONG_HTML}<img src="https://res.cloudinary.com/a/b.png">` }).expect(502);
  });

  it("explains when the free limit is reached or no key is set", async () => {
    create.mockRejectedValueOnce(Object.assign(new Error("quota"), { status: 429 }));
    expect((await editor.post("/api/v1/ai/translate").send(draft).expect(503)).body.error.code).toBe("AI_BUSY");
    const key = env.GEMINI_API_KEY;
    env.GEMINI_API_KEY = undefined;
    expect((await editor.post("/api/v1/ai/translate").send(draft).expect(503)).body.error.code).toBe("AI_UNAVAILABLE");
    env.GEMINI_API_KEY = key;
  });
});

describe("topic finder for readers", () => {
  it("suggests only real published articles, without signing in", async () => {
    const published = await createDraft({ title: "Published Topic" });
    await publish(published.id);
    const hidden = await createDraft({ title: "Hidden Draft Topic" });
    answer({
      reply: "I found one article.",
      matches: [{ id: published.id, reason: "Covers it" }, { id: hidden.id, reason: "Not public" }, { id: "invented", reason: "Not real" }],
      topics: ["Decay heat"],
    });
    const { body } = await request(testApp).post("/api/v1/ai/find").send({ question: "What is decay heat?" }).expect(200);
    expect(body.data.matches.map((match: { article: { id: string } }) => match.article.id)).toEqual([published.id]);
    expect(body.data.topics).toEqual(["Decay heat"]);
    expect(create.mock.calls[0]![0].input).not.toContain("Hidden Draft Topic");
  });
});
