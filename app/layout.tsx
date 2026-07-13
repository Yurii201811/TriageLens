import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { ReviewWorkspaceProvider } from "@/components/review-workspace-provider";

export const metadata: Metadata = {
  title: "TriageLens",
  description: "Local-first, human-in-the-loop issue review ledger"
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ReviewWorkspaceProvider>
          <AppShell>{children}</AppShell>
        </ReviewWorkspaceProvider>
      </body>
    </html>
  );
}
