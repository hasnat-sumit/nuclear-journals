"use client";

import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/client-api";
import type { ArticleSummary } from "@/lib/types";

interface Result {
  reply: string;
  matches: { article: ArticleSummary; reason: string }[];
  topics: string[];
}

// Helps readers who don't know what to search for. It suggests articles and related
// topics from what is published here, and does not answer technical questions itself.
export function TopicFinder() {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function ask(text: string) {
    setQuestion(text);
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post<{ data: Result }>("/ai/find", { question: text });
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="finder-heading" className="flex flex-col gap-4 rounded-xl border bg-card p-5">
      <div>
        <h2 id="finder-heading" className="flex items-center gap-2 text-lg font-semibold">
          <Sparkles aria-hidden="true" className="size-5 text-brand-teal-strong" /> Not sure what to read?
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Tell the AI assistant what interests you, in English or <span lang="bn">বাংলা</span>. Questions are sent to Google Gemini, so leave out personal details.
        </p>
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          void ask(question.trim());
        }}
      >
        <Input
          aria-label="What would you like to read about?"
          placeholder="For example: how are reactors kept cool?"
          value={question}
          required
          minLength={2}
          maxLength={300}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <Button type="submit" disabled={busy}>{busy ? "Looking..." : "Find articles"}</Button>
      </form>
      <div aria-live="polite" className="flex flex-col gap-4 empty:hidden">
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        {result ? (
          <>
            <p className="leading-7">{result.reply}</p>
            {result.matches.length > 0 ? (
              <ul className="flex flex-col gap-3">
                {result.matches.map(({ article, reason }) => (
                  <li key={article.id} className="border-t pt-3">
                    <Link href={`/articles/${article.slug}`} className="font-heading font-semibold text-primary hover:underline">{article.title}</Link>
                    <p className="text-sm text-muted-foreground">{reason}</p>
                  </li>
                ))}
              </ul>
            ) : null}
            {result.topics.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">Related topics:</span>
                {result.topics.map((topic) => (
                  <Button key={topic} type="button" size="sm" variant="outline" disabled={busy} onClick={() => void ask(topic)}>{topic}</Button>
                ))}
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
