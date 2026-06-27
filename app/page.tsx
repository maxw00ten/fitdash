"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

export const dynamic = "force-dynamic";

interface DashData {
  profile: { displayName: string; vo2Max: number | null; weightLb: number | null; daysPerWeek: number } | null;
  weeklyStats: { sessions: number; volumeLb: number; distanceKm: number; distanceUnit: string; activeDays: number };
  heatmap: Record<string, string>;
  streak: number;
  recent: { type: "lift" | "run" | "sport"; date: string; label: string; meta: string }[];
  latestBodyweight: { weightLb: number; date: string } | null;
  goals: { id: string; description: string; targetValue: number | null; targetMetric: string | null }[];
}

const TYPE_EMOJI: Record<string, string> = { lift: "🏋️", run: "🏃", sport: "🎾" };
const TYPE_LABEL: Record<string, string> = { lift: "Lifting", run: "Running", sport: "Sport" };

export default function Dashboard() {
  const [data, setData] = useState<DashData | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);

  useEffect(() => { fetch("/api/dashboard").then((r) => r.json()).then(setData).catch(console.error); }, []);

  async function syncGarmin() {
    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch("/api/garmin/sync", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setSyncResult("Error: " + (json.error ?? "Unknown error"));
      } else {
        const { imported } = json;
        setSyncResult(`Synced — ${imported.runs} runs · ${imported.workouts} strength sessions · ${imported.sports} sports · ${imported.sleep} sleep records · ${imported.dailyStats} daily stats`);
        // Refresh dashboard data
        fetch("/api/dashboard").then((r) => r.json()).then(setData).catch(console.error);
      }
    } catch (e) {
      setSyncResult("Sync failed — is GarminDB set up?");
    } finally {
      setSyncing(false);
    }
  }

  const today = new Date();
  const todayStr = today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  // Build last 56-day heatmap grid (newest right to left)
  const heatDays = data
    ? Array.from({ length: 56 }, (_, i) => {
        const d = new Date(today);
        d.setDate(d.getDate() - (55 - i));
        const key = d.toISOString().slice(0, 10);
        return { key, type: data.heatmap[key] ?? "rest" };
      })
    : [];

  return (
    <>
      {/* Topbar */}
      <div className="fit-topbar">
        <div className="fit-crumbs">
          <span>FitDash</span>
          <span className="dim">/</span>
          <span style={{ color: "var(--ink-2)" }}>Overview</span>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            onClick={syncGarmin}
            disabled={syncing}
            className="fit-btn"
            style={{ opacity: syncing ? 0.6 : 1 }}
          >
            {syncing ? "Downloading…" : "⟳ Sync Garmin"}
          </button>
          <Link href="/workouts/log" className="fit-btn primary">+ Log Workout</Link>
        </div>
      </div>
      {syncResult && (
        <div style={{ margin: "0 0 16px", padding: "10px 14px", borderRadius: 8, background: syncResult.startsWith("Error") ? "oklch(0.95 0.05 15)" : "oklch(0.95 0.05 145)", fontSize: 13, color: "var(--ink-3)" }}>
          {syncResult}
        </div>
      )}

      {/* Hero */}
      <section style={{ paddingBottom: 28, borderBottom: "1px solid var(--line-soft)", marginBottom: 28 }}>
        <div className="eyebrow" style={{ marginBottom: 10 }}>Week of {todayStr}</div>
        <div style={{ fontSize: 36, fontWeight: 700, letterSpacing: "-0.025em", lineHeight: 1, marginBottom: 4 }}>
          {data?.profile?.displayName ? `Hey, ${data.profile.displayName}.` : "Workout Tracker"}
        </div>
        <div style={{ color: "var(--ink-4)", fontSize: 14 }}>
          {data?.streak ? <><span style={{ color: "var(--lift)" }}>🔥 {data.streak}-day streak</span> · Keep it going.</> : "Start your first workout below."}
        </div>
      </section>

      {/* Weekly stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 28 }}>
        <StatCard label="Sessions" value={data?.weeklyStats.sessions ?? 0} sub="this week" />
        <StatCard label="Volume" value={data?.weeklyStats.volumeLb ? `${(data.weeklyStats.volumeLb / 1000).toFixed(1)}k` : "0"} sub="lb lifted" color="var(--lift)" />
        <StatCard label="Distance" value={data?.weeklyStats.distanceKm ? `${data.weeklyStats.distanceKm}` : "0"} sub={`${data?.weeklyStats.distanceUnit ?? "km"} run`} color="var(--run)" />
        <StatCard label="Active days" value={data?.weeklyStats.activeDays ?? 0} sub={`of ${data?.profile?.daysPerWeek ?? 5} goal`} color="var(--accent)" />
      </div>

      <div className="fit-grid" style={{ marginBottom: 24 }}>
        {/* Activity heatmap + recent */}
        <div className="col-7">
          <div className="fit-card" style={{ marginBottom: 16 }}>
            <div className="fit-card-h">
              <div className="title"><span className="num">01</span><span>Activity · last 8 weeks</span></div>
              <div style={{ display: "flex", gap: 12, fontSize: 11, color: "var(--ink-5)" }}>
                <Dot cls="lift" label="Lifting" />
                <Dot cls="run" label="Running" />
                <Dot cls="sport" label="Sport" />
              </div>
            </div>
            <div className="fit-streak" style={{ gap: 4 }}>
              {heatDays.map((d) => <div key={d.key} className={`fit-streak day ${d.type}`} title={`${d.key} · ${d.type}`} />)}
            </div>
          </div>

          <div className="fit-card">
            <div className="fit-card-h">
              <div className="title"><span className="num">02</span><span>Recent Activity</span></div>
              <Link href="/workouts" className="muted" style={{ fontSize: 12, textDecoration: "none" }}>View all →</Link>
            </div>
            {!data || data.recent.length === 0 ? (
              <div className="fit-empty"><strong>No workouts logged yet</strong>Hit &ldquo;Log Workout&rdquo; to get started.</div>
            ) : (
              <div className="fit-list">
                {data.recent.map((item, i) => (
                  <div key={i} className="fit-row">
                    <div className="lead">
                      <div className={`fit-row icon-wrap ${item.type}`}>{TYPE_EMOJI[item.type]}</div>
                      <div className="meta">
                        <div className="name">{item.label}</div>
                        <div className="sub">{new Date(item.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {TYPE_LABEL[item.type]}</div>
                      </div>
                    </div>
                    <div className="val">{item.meta}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column */}
        <div className="col-5" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Body metrics */}
          <div className="fit-card">
            <div className="fit-card-h">
              <div className="title"><span className="num">03</span><span>Body Metrics</span></div>
              <Link href="/profile" className="muted" style={{ fontSize: 12, textDecoration: "none" }}>Edit →</Link>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Metric label="Weight" value={data?.latestBodyweight ? `${data.latestBodyweight.weightLb} lb` : "—"} />
              <Metric label="VO₂ Max" value={data?.profile?.vo2Max ? `${data.profile.vo2Max}` : "—"} unit="mL/kg/min" />
            </div>
          </div>

          {/* Goals */}
          <div className="fit-card" style={{ flex: 1 }}>
            <div className="fit-card-h">
              <div className="title"><span className="num">04</span><span>Active Goals</span></div>
            </div>
            {!data || data.goals.length === 0 ? (
              <div className="fit-empty" style={{ padding: "16px 12px" }}>
                <strong>No goals set</strong>
                <Link href="/profile" style={{ color: "var(--accent)", textDecoration: "none" }}>Add goals in Profile →</Link>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {data.goals.map((g) => (
                  <div key={g.id} style={{ fontSize: 13, color: "var(--ink-2)", padding: "8px 0", borderBottom: "1px solid var(--line-soft)" }}>
                    {g.description}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function StatCard({ label, value, sub, color }: { label: string; value: string | number; sub: string; color?: string }) {
  return (
    <div className="fit-stat">
      <div className="lbl">{label}</div>
      <div className="val" style={{ color: color ?? "var(--ink)" }}>{value}</div>
      <div className="sub">{sub}</div>
    </div>
  );
}

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div>
      <div className="eyebrow" style={{ marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 600, color: "var(--ink)", lineHeight: 1 }}>{value}</div>
      {unit && <div style={{ fontSize: 10.5, color: "var(--ink-5)", marginTop: 3 }}>{unit}</div>}
    </div>
  );
}

function Dot({ cls, label }: { cls: string; label: string }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <span className={`fit-dot ${cls}`} style={{ width: 8, height: 8, borderRadius: 2 }} />
      {label}
    </span>
  );
}
