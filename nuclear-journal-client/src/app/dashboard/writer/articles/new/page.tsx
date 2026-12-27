"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { PageTitle, RoleGuard } from "@/components/dashboard/dashboard-shell";
import { ArticleForm } from "@/components/writer/article-form";

export default function NewArticlePage() {
  const [formKey, setFormKey] = useState(0);
  const saved = useRef(false);

  // Next keeps visited pages in memory. Once the article is saved, start with an empty
  // form next time; text that was not saved yet stays.
  useLayoutEffect(
    () => () => {
      if (!saved.current) return;
      saved.current = false;
      setFormKey((key) => key + 1);
    },
    [],
  );

  return (
    <RoleGuard role="writer">
      <PageTitle title="New article" description="Save a draft at any time. Submit when it is ready for the editors." />
      <ArticleForm
        key={formKey}
        onSaved={() => {
          saved.current = true;
        }}
      />
    </RoleGuard>
  );
}
