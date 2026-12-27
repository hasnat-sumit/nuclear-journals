import { z } from "zod";
import { countWords, isCloudinaryUrl, readingTimeMinutes, sanitizeArticleHtml, toPlainText } from "../lib/content.js";
import { LANGUAGES } from "../constants.js";
import { AppError, objectId, slugSchema } from "../lib/http.js";
import type { ArticleDocument } from "../models/article.model.js";
import { ArticleRevision } from "../models/article-revision.model.js";
import { Category } from "../models/category.model.js";

// Shared by writers editing drafts and editors correcting published articles.

const MIN_SUBMISSION_WORDS = 100;

export const articleBodySchema = z.object({
  title: z.string().trim().min(3).max(200),
  slug: slugSchema.optional(),
  excerpt: z.string().trim().max(500).optional(),
  categoryId: objectId.nullable().optional(),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(10).optional(),
  references: z
    .array(z.object({ citation: z.string().trim().min(3).max(1000), url: z.url().nullable().optional() }))
    .max(100)
    .optional(),
  contentJson: z.looseObject({ type: z.literal("doc") }).nullable().optional(),
  contentHtml: z.string().max(1_000_000).optional(),
  coverImage: z
    .object({
      url: z.url().refine(isCloudinaryUrl, "must be an uploaded image"),
      publicId: z.string().max(300),
      alt: z.string().trim().max(300),
    })
    .nullable()
    .optional(),
  originalLanguage: z.enum(LANGUAGES).optional(),
  // The article in the other language. Null removes it.
  translation: z
    .object({
      title: z.string().trim().max(200),
      excerpt: z.string().trim().max(500),
      contentJson: z.looseObject({ type: z.literal("doc") }).nullable().optional(),
      contentHtml: z.string().max(1_000_000),
    })
    .nullable()
    .optional(),
  declarations: z
    .object({ author: z.boolean(), originality: z.boolean(), confidentiality: z.boolean() })
    .optional(),
});

// Turns validated input into database fields. Sanitizing here means unsafe HTML
// can never be stored, whatever a client sends.
export async function toArticleFields(body: Partial<z.output<typeof articleBodySchema>>) {
  const fields: Record<string, unknown> = {};

  if (body.title !== undefined) fields.title = body.title;
  if (body.slug !== undefined) fields.slug = body.slug;
  if (body.excerpt !== undefined) fields.excerpt = body.excerpt;
  if (body.tags !== undefined) fields.tags = [...new Set(body.tags)];
  if (body.references !== undefined) fields.references = body.references;
  if (body.coverImage !== undefined) fields.coverImage = body.coverImage ?? { url: null, publicId: null, alt: null };
  if (body.contentJson !== undefined) fields["content.json"] = body.contentJson;
  if (body.declarations !== undefined) fields.declarations = body.declarations;

  if (body.originalLanguage !== undefined) fields.originalLanguage = body.originalLanguage;
  if (body.translation !== undefined) {
    const html = sanitizeArticleHtml(body.translation?.contentHtml ?? "");
    fields.translation = body.translation && {
      title: body.translation.title,
      excerpt: body.translation.excerpt,
      content: { json: body.translation.contentJson ?? null, html },
      plainText: toPlainText(html),
    };
  }

  if (body.categoryId !== undefined) {
    if (body.categoryId && !(await Category.exists({ _id: body.categoryId, isActive: true }))) {
      throw new AppError(400, "VALIDATION_ERROR", "Please choose an active category.");
    }
    fields.category = body.categoryId;
  }
  if (body.contentHtml !== undefined) {
    const html = sanitizeArticleHtml(body.contentHtml);
    const plainText = toPlainText(html);
    fields["content.html"] = html;
    fields.plainText = plainText;
    fields.readingTime = readingTimeMinutes(plainText);
  }
  return fields;
}

// What an article needs before it can be reviewed, or stay published.
export function contentProblems(article: {
  excerpt?: string | null;
  category?: unknown;
  plainText?: string | null;
  coverImage?: { url?: string | null; alt?: string | null } | null;
  translation?: { title?: string | null; excerpt?: string | null; plainText?: string | null } | null;
}) {
  const problems: string[] = [];
  if (!article.excerpt || article.excerpt.length < 20) problems.push("Add a summary of at least 20 characters.");
  if (!article.category) problems.push("Choose a main category.");
  if (countWords(article.plainText ?? "") < MIN_SUBMISSION_WORDS) {
    problems.push(`Write at least ${MIN_SUBMISSION_WORDS} words.`);
  }
  if (article.coverImage?.url && !article.coverImage.alt) problems.push("Add alt text for the cover image.");
  const { translation } = article;
  if (translation && !(translation.title && translation.excerpt && translation.plainText)) {
    problems.push("Complete the translation's title, summary and text, or remove the translation.");
  }
  return problems;
}

export function snapshot(article: ArticleDocument, editedBy: string, version: number, changeSummary: string) {
  return ArticleRevision.create({
    article: article._id,
    version,
    title: article.title,
    excerpt: article.excerpt,
    content: article.content,
    references: article.references,
    translation: article.translation,
    editedBy,
    changeSummary,
  });
}
