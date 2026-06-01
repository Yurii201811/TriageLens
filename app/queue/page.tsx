import { IssueQueue } from "@/components/issue-queue";
import { issues } from "@/lib/demo-data";

export default function QueuePage() {
  return <IssueQueue issues={issues} />;
}
