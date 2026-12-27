import { LANGUAGE_LABELS, otherLanguage } from "@/lib/languages";
import type { Language } from "@/lib/types";

// The article's second language, shown to whoever is checking it.
export function TranslationPreview({
  originalLanguage,
  translation,
}: {
  originalLanguage: Language;
  translation: { title: string; excerpt: string; contentHtml: string } | null;
}) {
  if (!translation) return null;
  const language = otherLanguage(originalLanguage);
  return (
    <section aria-labelledby="translation-preview-heading" className="flex flex-col gap-3 rounded-xl border bg-card p-6">
      <h2 id="translation-preview-heading" className="text-sm font-semibold text-muted-foreground">{LANGUAGE_LABELS[language]} version</h2>
      <div lang={language} className="flex flex-col gap-3">
        <p className="font-heading text-2xl font-semibold text-primary">{translation.title}</p>
        <p className="text-muted-foreground">{translation.excerpt}</p>
        {/* Sanitized by the server before storage. */}
        <div className="article-body" dangerouslySetInnerHTML={{ __html: translation.contentHtml }} />
      </div>
    </section>
  );
}
