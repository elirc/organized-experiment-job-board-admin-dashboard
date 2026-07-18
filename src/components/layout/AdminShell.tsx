import Link from "next/link";
import type { ReactNode } from "react";

const navItems = [
  { href: "/admin/job-postings", label: "Posting Queue" },
  { href: "/admin/moderation", label: "Moderation" },
  { href: "/admin/saved-searches", label: "Saved Searches" }
];

export function AdminShell({
  title,
  description,
  children
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-8 px-6 py-10 lg:px-10">
      <section className="rounded-[2rem] border border-[var(--line)] bg-[var(--panel-strong)]/95 p-8 shadow-[0_20px_80px_rgba(91,72,38,0.12)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs uppercase tracking-[0.35em] text-[var(--accent)]">
              Job Board Admin Console
            </p>
            <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
            <p className="text-base leading-7 text-[var(--muted)]">{description}</p>
          </div>
          <nav className="flex flex-wrap gap-3">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full border border-[var(--line)] px-4 py-2 text-sm transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </section>
      {children}
    </main>
  );
}
