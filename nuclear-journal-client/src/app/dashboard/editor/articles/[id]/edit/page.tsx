"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { PageTitle, RoleGuard } from "@/components/dashboard/dashboard-shell";
import { ErrorState, LoadingSkeleton } from "@/components/feedback-states";
import { ArticleForm } from "@/components/writer/article-form";
import { useApiQuery } from "@/hooks/use-api-query";
import type { WriterArticle } from "@/lib/types";

export default function CorrectArticlePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, loading, reload } = useApiQuery<{ data: WriterArticle }>(`/admin/articles/${id}/content`);

  return (
    <RoleGuard role="editor">
      <div className="flex flex-col gap-8">
        <PageTitle title="Correct published article" description="Your changes go live as soon as you save them. The web address stays the same." />
        <Link href={`/dashboard/editor/articles/${id}`} className="text-sm font-medium text-brand-teal hover:underline">Back to article</Link>
        {loading ? <LoadingSkeleton /> : null}
        {error ? <ErrorState message={error} onRetry={reload} /> : null}
        {/* Next keeps visited pages in memory. The key drops old text when the article has changed since. */}
        {data ? <ArticleForm key={data.data.version} article={data.data} correction onSaved={() => router.push(`/dashboard/editor/articles/${id}`)} /> : null}
      </div>
    </RoleGuard>
  );
}
