import { notFound } from "next/navigation";
import { IssueDetailView } from "@/components/issue-detail-view";
import { getIssueById } from "@/lib/demo-data";

export default async function IssuePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const issue = getIssueById(id);

  if (!issue) {
    notFound();
  }

  return <IssueDetailView issueId={issue.id} />;
}
