import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Article } from "../src/models/article.model.js";
import { ArticleRevision } from "../src/models/article-revision.model.js";
import { Category } from "../src/models/category.model.js";
import { EditorialLog } from "../src/models/editorial-log.model.js";
import { app, createCategory, LONG_HTML, signUp, startDatabase, stopDatabase, submitArticle, type Agent } from "./helpers.js";

describe("correcting published articles", () => {
  const testApp = app();
  let editor: Agent;
  let writer: Agent;
  let reviewer: Agent;
  let category: string;
  let id: string;
  let path: string;
  const changeSummary = "Fixed a wrong figure";

  beforeAll(async () => {
    await startDatabase();
    editor = (await signUp(testApp, "editor")).agent;
    writer = (await signUp(testApp, "writer")).agent;
    reviewer = (await signUp(testApp, "reviewer")).agent;
  });
  afterAll(stopDatabase);

  beforeEach(async () => {
    category = await createCategory();
    id = await submitArticle(writer, category, "Correctable Article");
    path = `/api/v1/admin/articles/${id}`;
    await editor.post(`${path}/approve`).send({}).expect(200);
    await editor.post(`${path}/publish`).send({}).expect(200);
  });

  it("updates the public page, keeps its address and date, and records the change", async () => {
    const before = (await Article.findById(id).lean())!;
    const opened = await editor.get(`${path}/content`).expect(200);
    await editor
      .patch(path)
      .send({
        version: opened.body.data.version,
        changeSummary,
        title: "Corrected Title",
        slug: "hijacked-address",
        categoryId: category,
        contentHtml: `${LONG_HTML}<p>Corrected figure.</p><script>alert(1)</script>`,
      })
      .expect(200);

    const { body } = await request(testApp).get(`/api/v1/articles/${before.slug}`).expect(200);
    expect(body.data.title).toBe("Corrected Title");
    expect(body.data.contentHtml).toContain("Corrected figure.");
    expect(body.data.contentHtml).not.toContain("<script");
    expect(new Date(body.data.publishedAt)).toEqual(before.publishedAt);

    const revisions = await ArticleRevision.find({ article: id }).sort({ version: 1 }).lean();
    expect(revisions.map((row) => [row.version, row.title])).toEqual([[1, "Correctable Article"], [2, "Corrected Title"]]);
    expect(await EditorialLog.exists({ article: id, action: "correct_published_article" })).toBeTruthy();
    const { body: notices } = await writer.get("/api/v1/me/notifications").expect(200);
    expect(JSON.stringify(notices)).toContain("The editorial team corrected");
  });

  it("is for editors only, and needs a description of the change", async () => {
    const body = { version: 1, changeSummary, title: "Changed Title" };
    await writer.patch(path).send(body).expect(403);
    await reviewer.patch(path).send(body).expect(403);
    await editor.patch(path).send({ version: 1, title: "Changed Title" }).expect(400);
    expect((await Article.findById(id).lean())?.title).toBe("Correctable Article");
  });

  it("refuses to overwrite another editor's correction", async () => {
    await editor.patch(path).send({ version: 1, changeSummary, title: "First Correction" }).expect(200);
    const res = await editor.patch(path).send({ version: 1, changeSummary, title: "Second Correction" }).expect(409);
    expect(res.body.error.code).toBe("EDIT_CONFLICT");
    expect((await Article.findById(id).lean())?.title).toBe("First Correction");
  });

  it("keeps the original text of an article that has no stored revision", async () => {
    await ArticleRevision.deleteMany({ article: id });
    await editor.patch(path).send({ version: 1, changeSummary, title: "New Title" }).expect(200);
    const original = await ArticleRevision.findOne({ article: id, version: 1 }).lean();
    expect(original?.title).toBe("Correctable Article");
  });

  it("does not let a correction leave the article incomplete", async () => {
    await editor.patch(path).send({ version: 1, changeSummary, contentHtml: "<p>Too short.</p>" }).expect(422);
    await editor.patch(path).send({ version: 1, changeSummary, categoryId: null }).expect(422);
  });

  it("accepts an unchanged category that has since been deactivated", async () => {
    await Category.updateOne({ _id: category }, { $set: { isActive: false } });
    await editor.patch(path).send({ version: 1, changeSummary, categoryId: category }).expect(200);
  });

  it("only applies to published articles", async () => {
    await editor.post(`${path}/unpublish`).send({}).expect(200);
    await editor.get(`${path}/content`).expect(409);
    await editor.patch(path).send({ version: 1, changeSummary, title: "Changed Title" }).expect(409);
  });
});
