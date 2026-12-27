import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Article } from "../src/models/article.model.js";
import { EditorialLog } from "../src/models/editorial-log.model.js";
import { app, createCategory, makeReviewerAvailable, signUp, startDatabase, stopDatabase, submitArticle, type Agent } from "./helpers.js";

type User = Awaited<ReturnType<typeof signUp>>;

describe("reviewer approval", () => {
  const testApp = app();
  let editor: Agent;
  let writer: Agent;
  let first: User;
  let second: User;
  let category: string;

  beforeAll(async () => {
    await startDatabase();
    editor = (await signUp(testApp, "editor")).agent;
    writer = (await signUp(testApp, "writer")).agent;
    first = await signUp(testApp, "reviewer");
    second = await signUp(testApp, "reviewer");
    category = await createCategory();
    await makeReviewerAvailable(first.id, category);
    await makeReviewerAvailable(second.id, category);
  });

  afterAll(stopDatabase);

  async function assign(title: string, reviewers: User[]) {
    const articleId = await submitArticle(writer, category, title);
    await editor
      .post(`/api/v1/admin/articles/${articleId}/assign-reviewers`)
      .send({ mode: "manual", reviewerIds: reviewers.map((reviewer) => reviewer.id) })
      .expect(201);
    return articleId;
  }

  async function assignmentPath(reviewer: User, title: string) {
    const { body } = await reviewer.agent.get("/api/v1/reviewer/assignments").expect(200);
    const row = body.data.find((item: { articleTitle: string }) => item.articleTitle === title);
    return `/api/v1/reviewer/assignments/${row.id}`;
  }

  async function review(reviewer: User, title: string, recommendation: string) {
    const path = await assignmentPath(reviewer, title);
    await reviewer.agent.post(`${path}/accept`).send({}).expect(200);
    const { body } = await reviewer.agent
      .post(`${path}/review`)
      .send({
        recommendation,
        criteria: { technicalAccuracy: 4, clarity: 4, relevance: 4, references: 4, overall: 4 },
        comments: "A detailed assessment of the technical content and supporting references.",
      })
      .expect(200);
    return body.data.articleApproved as boolean;
  }

  const statusOf = async (articleId: string) => (await Article.findById(articleId).lean())?.status;

  it("approves on a reviewer's approval, and leaves publishing to an editor", async () => {
    const articleId = await assign("Single Approval", [first]);
    expect(await review(first, "Single Approval", "accept")).toBe(true);
    expect(await statusOf(articleId)).toBe("approved");

    const log = await EditorialLog.findOne({ article: articleId, action: "reviewer_approve" }).lean();
    expect(String(log?.actor)).toBe(first.id);
    const { body: notices } = await editor.get("/api/v1/me/notifications").expect(200);
    expect(JSON.stringify(notices)).toContain("ready to publish");

    await first.agent.post(`/api/v1/admin/articles/${articleId}/publish`).send({}).expect(403);
    await editor.post(`/api/v1/admin/articles/${articleId}/publish`).send({}).expect(200);
    expect(await statusOf(articleId)).toBe("published");
  });

  it.each(["minor_revision", "major_revision", "reject"])("leaves a %s recommendation for an editor to decide", async (recommendation) => {
    const title = `Not Approved ${recommendation}`;
    const articleId = await assign(title, [first]);
    expect(await review(first, title, recommendation)).toBe(false);
    expect(await statusOf(articleId)).toBe("under_review");
  });

  it("waits for every reviewer to approve", async () => {
    const articleId = await assign("Both Approve", [first, second]);
    expect(await review(first, "Both Approve", "accept")).toBe(false);
    expect(await statusOf(articleId)).toBe("under_review");
    expect(await review(second, "Both Approve", "accept")).toBe(true);
    expect(await statusOf(articleId)).toBe("approved");
  });

  it("does not approve when reviewers disagree", async () => {
    const articleId = await assign("Disagreement", [first, second]);
    await review(first, "Disagreement", "reject");
    expect(await review(second, "Disagreement", "accept")).toBe(false);
    expect(await statusOf(articleId)).toBe("under_review");
  });

  it("approves when the last outstanding reviewer declines after the others approved", async () => {
    const articleId = await assign("Late Decline", [first, second]);
    await review(first, "Late Decline", "accept");
    await second.agent
      .post(`${await assignmentPath(second, "Late Decline")}/decline`)
      .send({ reason: "No time this month" })
      .expect(200);
    expect(await statusOf(articleId)).toBe("approved");
  });

  it("ignores approvals from an earlier round", async () => {
    const articleId = await assign("Second Round", [first]);
    await review(first, "Second Round", "accept");
    await editor.post(`/api/v1/admin/articles/${articleId}/request-revision`).send({ feedback: "Please add a reference." }).expect(200);
    await writer.post(`/api/v1/writer/articles/${articleId}/resubmit`).send({}).expect(200);
    await editor
      .post(`/api/v1/admin/articles/${articleId}/assign-reviewers`)
      .send({ mode: "manual", reviewerIds: [second.id] })
      .expect(201);
    await second.agent
      .post(`${await assignmentPath(second, "Second Round")}/decline`)
      .send({ reason: "No time this month" })
      .expect(200);
    expect(await statusOf(articleId)).toBe("editorial_screening");
  });
});
