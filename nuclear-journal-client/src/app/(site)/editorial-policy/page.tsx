import type { Metadata } from "next";
import { StaticPage } from "@/components/site/static-page";

export const metadata: Metadata = {
  title: "Editorial Policy",
  description: "How articles are reviewed, decided and published at Nuclear Journal.",
};

export default function EditorialPolicyPage() {
  return (
    <StaticPage title="Editorial Policy" intro="How an article moves from submission to publication.">
      <h2>Review and decisions</h2>
      <p>
        Submissions are screened by an editor and may be sent to one or more reviewers with relevant expertise. Reviewers provide structured feedback and can approve an article. When several reviewers are assigned, all of those who review it must approve. If a reviewer recommends changes or rejection, an editor decides the outcome. Editors can also review and approve articles themselves, and only an editor can publish.
      </p>
      <h2>Confidentiality</h2>
      <p>
        The review process is confidential. Writers receive the official decision and the feedback released by the editor. Reviewer identities are not shared during review. A reviewer may be credited on a published article only if they choose public recognition.
      </p>
      <h2>Responsible content</h2>
      <p>
        We do not publish classified, restricted or proprietary material, or sensitive operational information about nuclear facilities. Contributors confirm this when submitting, and editors check it during screening.
      </p>
      <h2>Conflicts of interest</h2>
      <p>
        Reviewers are not assigned to their own work, and can decline any article where they have a conflict of interest.
      </p>
      <h2>Comments and ratings</h2>
      <p>
        Anyone can comment, with or without an account. Comments are moderated before they appear. Ratings are for reader feedback only and never influence editorial decisions or reviewer assignment.
      </p>
      <h2>Languages and AI</h2>
      <p>
        Articles may be published in English, Bangla or both. Writers may use AI to correct language or prepare a translation. The writer is responsible for checking the result, and both versions go through the same review before publication.
      </p>
      <h2>Corrections</h2>
      <p>
        If you believe a published article contains an error, please tell us through the contact page. Editors can correct, unpublish or archive articles.
      </p>
    </StaticPage>
  );
}
