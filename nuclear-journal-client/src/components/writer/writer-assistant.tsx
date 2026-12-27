"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/client-api";
import type { Language } from "@/lib/types";

export interface AiDraft {
  language: Language;
  title: string;
  excerpt: string;
  html: string;
}

type Action = "grammar" | "clarity" | "titles" | "summary";
type Result = { html?: string; changes?: string[]; titles?: string[]; summary?: string };

const ACTIONS: { action: Action; label: string }[] = [
  { action: "grammar", label: "Fix grammar and spelling" },
  { action: "clarity", label: "Make it clearer" },
  { action: "titles", label: "Suggest titles" },
  { action: "summary", label: "Write the summary" },
];

// Suggestions are shown first. Nothing in the article changes until the writer accepts one.
export function WriterAssistant({
  getDraft,
  onUseText,
  onUseTitle,
  onUseSummary,
}: {
  getDraft: () => AiDraft;
  onUseText: (html: string) => void;
  onUseTitle: (title: string) => void;
  onUseSummary: (summary: string) => void;
}) {
  const [running, setRunning] = useState<Action | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [checkedHtml, setCheckedHtml] = useState("");

  async function run(action: Action) {
    const draft = getDraft();
    setRunning(action);
    setResult(null);
    try {
      const { data } = await api.post<{ data: Result }>("/ai/assist", { action, ...draft });
      setCheckedHtml(draft.html);
      setResult(data);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setRunning(null);
    }
  }

  function acceptText(html: string) {
    if (getDraft().html !== checkedHtml) {
      toast.error("You changed the article after asking. Run the assistant again so your changes are kept.");
      return;
    }
    onUseText(html);
    setResult(null);
    toast.success("Text replaced. Use Undo in the editor to go back.");
  }

  return (
    <section aria-labelledby="assistant-heading" className="flex flex-col gap-3 rounded-lg border bg-card p-4">
      <h2 id="assistant-heading" className="flex items-center gap-2 text-base font-semibold">
        <Sparkles aria-hidden="true" className="size-4 text-brand-teal-strong" /> AI assistant
      </h2>
      <p className="text-xs text-muted-foreground">
        Your draft is sent to Google Gemini. AI can make mistakes, so check every number, unit and technical term.
      </p>
      <div className="flex flex-wrap gap-2">
        {ACTIONS.map(({ action, label }) => (
          <Button key={action} type="button" size="sm" variant="outline" disabled={running !== null} onClick={() => void run(action)}>
            {running === action ? "Working..." : label}
          </Button>
        ))}
      </div>
      <div aria-live="polite" className="flex flex-col gap-3 text-sm empty:hidden">
        {running ? <p className="text-muted-foreground">This can take a minute or two for a long article.</p> : null}
        {result?.html ? (
          <>
            {result.changes?.length ? (
              <ul className="list-disc pl-5">{result.changes.map((change, index) => <li key={index}>{change}</li>)}</ul>
            ) : null}
            {/* Sanitized by the server before it is returned. */}
            <div className="article-body max-h-96 overflow-y-auto rounded-md border p-4" dangerouslySetInnerHTML={{ __html: result.html }} />
            <div className="flex gap-2">
              <Button type="button" size="sm" onClick={() => acceptText(result.html!)}>Use this text</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setResult(null)}>Discard</Button>
            </div>
          </>
        ) : null}
        {result?.titles?.map((title) => (
          <div key={title} className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
            <span>{title}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => onUseTitle(title)}>Use title</Button>
          </div>
        ))}
        {result?.summary ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
            <span>{result.summary}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => onUseSummary(result.summary!)}>Use summary</Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
