import { EvalsView } from "@/components/evals-view";
import { evalRuns } from "@/lib/demo-data";

export default function EvalsPage() {
  return <EvalsView evals={evalRuns} />;
}
