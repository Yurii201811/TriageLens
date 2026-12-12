import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "./globals.css";
import { QueueSearchProvider } from "@/components/queue-search";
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

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Render the bootstrap scripts with the current request's nonce.
  await connection();
  return (
    <html lang="en">
      <body>
        <ReviewWorkspaceProvider>
          <QueueSearchProvider>
            <AppShell>{children}</AppShell>
          </QueueSearchProvider>
        </ReviewWorkspaceProvider>
      </body>
    </html>
  );
}
