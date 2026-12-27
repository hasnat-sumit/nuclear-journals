import type { Metadata } from "next";
import Link from "next/link";
import { StaticPage } from "@/components/site/static-page";

export const metadata: Metadata = {
  title: "How to Publish",
  description: "Learn how to submit an article to Nuclear Journal and what happens during editorial review.",
};

export default function HowToPublishPage() {
  return (
    <StaticPage
      title="How to Publish"
      intro="Nuclear Journal articles move through writer approval, editorial screening and expert review before publication. Reviewers and editors can approve an article, and an editor publishes it."
    >
      <h2>1. Become an approved writer</h2>
      <p>
        <Link href="/sign-up">Create an account</Link>, choose Writer, verify your email, and send your application. An editor reviews your application. You can start a submission after your writer application is approved. See our <Link href="/contributor-guidelines">contributor guidelines</Link> for the writing standards and submission requirements.
      </p>

      <h2>2. Prepare your article</h2>
      <p>
        Write in English or Bangla. You can add the other language yourself, or let AI prepare a translation for you to check and edit. Write for a clear audience and purpose. Support important claims with reliable references, explain technical terms, and submit original work that you have the right to publish. Do not include classified, restricted, proprietary or sensitive operational nuclear facility information.
      </p>

      <h2>3. Submit for editorial screening</h2>
      <p>
        Submit your article from your writer dashboard. It will appear as Pending Review while an editor checks its scope, quality, references and sensitive content. The editor may send it for expert review or decide that it is not suitable to proceed.
      </p>

      <h2>4. Expert review</h2>
      <p>
        An editor may assign the article to one or more reviewers with relevant expertise. Reviewers evaluate the article and either approve it or recommend changes or rejection. An editor can also review and approve an article directly.
      </p>

      <h2>5. Receive the decision</h2>
      <p>
        You receive one official decision: approved, revision requested, or rejected. If revisions are requested, use the feedback to update your article and resubmit it for further consideration. Only an editor can request revisions or reject an article.
      </p>

      <h2>6. Publication</h2>
      <p>
        An editor publishes approved articles, which makes them available for everyone to read. For more detail about review, confidentiality and editorial decisions, read our <Link href="/editorial-policy">editorial policy</Link>.
      </p>
    </StaticPage>
  );
}
