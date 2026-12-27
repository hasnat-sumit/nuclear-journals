"use client";

import { Languages } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { Field } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage } from "@/lib/client-api";
import { LANGUAGE_LABELS, otherLanguage } from "@/lib/languages";
import type { Language } from "@/lib/types";
import { RichTextEditor } from "./rich-text-editor";
import type { AiDraft } from "./writer-assistant";

export interface TranslationDraft {
  title: string;
  excerpt: string;
  json: Record<string, unknown> | null;
  html: string;
}

export function TranslationEditor({
  from,
  value,
  outdated,
  getDraft,
  onChange,
  onTranslated,
}: {
  from: Language;
  value: TranslationDraft | null;
  // True when the original text changed after the translation was made.
  outdated: boolean;
  getDraft: () => AiDraft;
  // Receives an updater, so a slow translation cannot overwrite newer typing with stale values.
  onChange: (update: (current: TranslationDraft | null) => TranslationDraft | null) => void;
  onTranslated: (translation: TranslationDraft) => void;
}) {
  const [busy, setBusy] = useState(false);
  // A new key rebuilds the text editor around a new translation.
  const [editorKey, setEditorKey] = useState(0);
  const to = otherLanguage(from);
  const label = LANGUAGE_LABELS[to];

  async function translate() {
    setBusy(true);
    try {
      const { data } = await api.post<{ data: AiDraft }>("/ai/translate", getDraft());
      onTranslated({ title: data.title, excerpt: data.excerpt, html: data.html, json: null });
      setEditorKey((key) => key + 1);
      toast.success(`${label} translation ready. Please check it before you submit.`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  const edit = (change: Partial<TranslationDraft>) => onChange((current) => (current ? { ...current, ...change } : current));

  return (
    <section aria-labelledby="translation-heading" className="flex flex-col gap-4 rounded-lg border bg-card p-4">
      <h2 id="translation-heading" className="flex items-center gap-2 text-base font-semibold">
        <Languages aria-hidden="true" className="size-4 text-brand-teal-strong" /> {label} version (optional)
      </h2>
      <p className="text-xs text-muted-foreground">
        Readers can switch between languages. AI translation sends your draft to Google Gemini and can make mistakes: check every number, unit and technical term, and edit anything you like.
      </p>
      {busy ? <p role="status" className="text-sm text-muted-foreground">Translating. This can take a minute or two for a long article.</p> : null}
      {value && outdated ? (
        <p role="status" className="text-sm font-medium text-amber-700">You changed the original after this translation. Update it here, or translate again.</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {value ? (
          <>
            <ConfirmationDialog
              trigger={<Button type="button" size="sm" variant="outline" disabled={busy}>Translate again with AI</Button>}
              title="Replace this translation?"
              description="A new AI translation will replace the current one, including your edits."
              confirmLabel="Replace"
              onConfirm={() => void translate()}
            />
            <ConfirmationDialog
              trigger={<Button type="button" size="sm" variant="ghost" disabled={busy}>Remove translation</Button>}
              title={`Remove the ${label} version?`}
              description="It is deleted when you save the article."
              confirmLabel="Remove"
              onConfirm={() => onChange(() => null)}
            />
          </>
        ) : (
          <>
            <Button type="button" size="sm" disabled={busy} onClick={() => void translate()}>{busy ? "Translating..." : `Translate to ${label} with AI`}</Button>
            <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => onChange(() => ({ title: "", excerpt: "", json: null, html: "" }))}>
              Write it myself
            </Button>
          </>
        )}
      </div>
      {value ? (
        <fieldset disabled={busy} lang={to} className="flex flex-col gap-4">
          <Field label={`${label} title`} htmlFor="translation-title">
            <Input id="translation-title" maxLength={200} value={value.title} onChange={(event) => edit({ title: event.target.value })} />
          </Field>
          <Field label={`${label} summary`} htmlFor="translation-excerpt">
            <Textarea id="translation-excerpt" rows={3} maxLength={500} value={value.excerpt} onChange={(event) => edit({ excerpt: event.target.value })} />
          </Field>
          <div className="flex flex-col gap-1.5">
            <Label id="translation-content-label">{label} article content</Label>
            <RichTextEditor key={editorKey} labelId="translation-content-label" initialContent={value.json ?? value.html} onChange={edit} />
          </div>
        </fieldset>
      ) : null}
    </section>
  );
}
