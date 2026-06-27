"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const nav = [
  { href: "/",           label: "Dashboard",   kbd: "1", icon: <Ico d="M3 12h7V3H3v9zm11 9h7V10h-7v11zM3 21h7v-6H3v6zm11-12h7V3h-7v6z" /> },
  { href: "/workouts",   label: "Workouts",    kbd: "2", icon: <Ico d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /> },
  { href: "/lifting",    label: "Lifting",     kbd: "3", icon: <Ico d="M6 12h12M6 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm12 0a2 2 0 1 1 4 0 2 2 0 0 1-4 0zM9 12v-2m6 2v-2M9 12v2m6-2v2" /> },
  { href: "/running",    label: "Running",     kbd: "4", icon: <Ico d="M13 4a1 1 0 1 0 2 0 1 1 0 0 0-2 0zm-2 4l-3 8m5-8l2 3-3 2 2 3" /> },
  { href: "/activities", label: "Activities",  kbd: "5", icon: <Ico d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 3c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm0 14.2a7.2 7.2 0 0 1-6-3.22c.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08a7.2 7.2 0 0 1-6 3.22z" /> },
  { href: "/sleep",      label: "Sleep",       kbd: "6", icon: <Ico d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /> },
  { href: "/profile",    label: "Profile",     kbd: "7", icon: <Ico d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1A2 2 0 1 1 4.3 17l.1-.1A1.7 1.7 0 0 0 4.7 15a1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.09a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 4.7V4.7a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.09a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 19.4 9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.09a1.7 1.7 0 0 0-1.5 1Z" /> },
];

export default function Sidebar({ displayName }: { displayName?: string }) {
  const path = usePathname();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT" || (e.target as HTMLElement).tagName === "TEXTAREA") return;
      const item = nav.find((n) => n.kbd === e.key);
      if (item) document.querySelector<HTMLAnchorElement>(`a[href="${item.href}"]`)?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const initials = displayName
    ? displayName.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)
    : "FT";

  return (
    <aside className="fit-side">
      <div className="brand">
        <span className="mark fit-brand-text">Fit</span>
        <span className="dot" />
      </div>

      <div>
        <div className="fit-group-label">Workspace</div>
        <nav className="fit-side-nav">
          {nav.map((item) => (
            <Link key={item.href} href={item.href} className={path === item.href ? "active" : ""}>
              {item.icon}
              <span className="fit-side-label">{item.label}</span>
              <span className="nav-kbd">{item.kbd}</span>
            </Link>
          ))}
        </nav>
      </div>

      <div style={{ marginTop: 8 }}>
        <Link href="/workouts/log" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", padding: "10px 14px", background: "var(--accent)", color: "var(--accent-ink)", borderRadius: 10, textDecoration: "none", fontSize: 13.5, fontWeight: 600 }}>
          <span style={{ fontSize: 18, lineHeight: 1 }}>+</span>
          <span className="fit-side-label">Log Workout</span>
        </Link>
      </div>

      <div className="fit-foot">
        <div className="avatar">{initials}</div>
        <div style={{ minWidth: 0 }}>
          <div style={{ color: "var(--ink-2)", fontSize: 12.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{displayName || "My Fitness"}</div>
          <div style={{ color: "var(--ink-4)", fontSize: 11 }}>Personal</div>
        </div>
      </div>
    </aside>
  );
}

function Ico({ d, size = 14 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d={d} />
    </svg>
  );
}
