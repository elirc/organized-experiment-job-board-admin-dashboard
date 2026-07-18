import type { Metadata } from "next";
import type { ReactNode } from "react";

import "@/app/globals.css";
import { QueryProvider } from "@/components/providers/query-provider";

export const metadata: Metadata = {
  title: "Job Board Admin Dashboard",
  description: "Admin dashboard for job posting approval, moderation, and saved searches."
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
