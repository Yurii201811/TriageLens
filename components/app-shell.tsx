"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Gauge,
  Github,
  LayoutDashboard,
  ListChecks,
  LockKeyhole,
  Settings,
  ShieldCheck
} from "lucide-react";
import type { ReactNode } from "react";

const navItems = [
  { href: "/", label: "Dashboard", shortLabel: "Home", icon: LayoutDashboard },
  { href: "/queue", label: "Queue", shortLabel: "Queue", icon: ListChecks },
  { href: "/issues/issue-1842", label: "Review", shortLabel: "Review", icon: Github },
  { href: "/evals", label: "Evals", shortLabel: "Evals", icon: Gauge },
  { href: "/settings", label: "Settings", shortLabel: "Setup", icon: Settings }
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <div className="app-shell">
        <aside className="sidebar" aria-label="Primary navigation">
          <Link href="/" className="brand" aria-label="TriageLens dashboard">
            <span className="brand-mark" aria-hidden="true">
              TL
            </span>
            <span>
              <strong>TriageLens</strong>
              <small>Local review ledger</small>
            </span>
            <span className="brand-version">v0.2</span>
          </Link>

          <nav className="nav-list" aria-label="Main">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  aria-current={active ? "page" : undefined}
                  className={active ? "nav-item is-active" : "nav-item"}
                  href={item.href}
                  key={item.href}
                  title={item.label}
                >
                  <Icon aria-hidden="true" size={17} strokeWidth={1.9} />
                  <span className="nav-label">{item.label}</span>
                  <span className="nav-label-short">{item.shortLabel}</span>
                </Link>
              );
            })}
          </nav>

          <div className="sidebar-lock">
            <ShieldCheck aria-hidden="true" size={18} strokeWidth={1.9} />
            <span className="sidebar-lock-label">No GitHub writes</span>
            <span className="sidebar-lock-short">No writes</span>
          </div>
        </aside>

        <div className="workspace">
          <header className="topbar">
            <div>
              <p className="eyebrow">Human-in-the-loop triage</p>
              <h1>{pageTitle(pathname)}</h1>
            </div>
            <div className="topbar-status" aria-label="Runtime safety status">
              <span className="status-chip success">
                <Activity aria-hidden="true" size={14} />
                Mock mode
              </span>
              <span className="status-chip neutral demo-intake-status">
                <ShieldCheck aria-hidden="true" size={14} />
                Demo intake · unsigned
              </span>
              <span className="status-chip warning">
                <LockKeyhole aria-hidden="true" size={14} />
                Draft only
              </span>
            </div>
          </header>

          <main className="main-content" id="main-content" tabIndex={-1}>
            {children}
          </main>
        </div>
      </div>
    </>
  );
}

function pageTitle(pathname: string) {
  if (pathname.startsWith("/queue")) {
    return "Queue";
  }
  if (pathname.startsWith("/issues")) {
    return "Review issue";
  }
  if (pathname.startsWith("/evals")) {
    return "Evals";
  }
  if (pathname.startsWith("/settings")) {
    return "Settings";
  }
  return "Dashboard";
}
