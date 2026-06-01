import { notFound } from "next/navigation";
import { IssueDetailView } from "@/components/issue-detail-view";
import { getIssueById, issues } from "@/lib/demo-data";

export function generateStaticParams() {
  return issues.map((issue) => ({ id: issue.id }));
}

export default async function IssuePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const issue = getIssueById(id);

  if (!issue) {
    notFound();
  }

  return <IssueDetailView issue={issue} />;
}
