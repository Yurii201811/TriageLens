import { SettingsView } from "@/components/settings-view";
import { providers } from "@/lib/demo-data";

export default function SettingsPage() {
  return <SettingsView providers={providers} />;
}
