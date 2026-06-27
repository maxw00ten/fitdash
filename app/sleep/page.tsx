"use client";
import { useEffect, useState } from "react";
import { AreaChart } from "@/components/Charts";

interface SleepData {
  totalNights: number;
  avgTotalHr: number | null;
  avgDeepHr: number | null;
  avgRemHr: number | null;
  bestNightHr: number | null;
  weeklyAvg: { label: string; value: number }[];
  recent: {
    id: string; date: string;
    totalHr: number | null; deepHr: number | null;
    lightHr: number | null; remHr: number | null;
  }[];
}

function fmtHr(hr: number | null) {
  if (!hr) return "—";
  const h = Math.floor(hr);
  const m = Math.round((hr - h) * 60);
  return `${h}h ${m}m`;
}

function sleepScore(totalHr: number | null, deepHr: number | null) {
  if (!totalHr) return null;
  if (totalHr >= 8) return "great";
  if (totalHr >= 7) return "good";
  if (totalHr >= 6) return "fair";
  return "poor";
}

const SCORE_COLOR: Record<string, string> = {
  great: "oklch(0.72 0.18 145)",
  good: "var(--accent)",
  fair: "oklch(0.78 0.16 80)",
  poor: "oklch(0.68 0.18 20)",
};

export default function SleepPage() {
  const [data, setData] = useState<SleepData | null>(null);
  const [range, setRange] = useState("1");

  useEffect(() => {
    fetch(`/api/sleep?weeks=${range}`).then((r) => r.json()).then(setData).catch(console.error);
  }, [range]);

  const isWeekView = range === "1";
  const nightlyForChart = isWeekView
    ? [...(data?.recent ?? [])].reverse().filter((r) => r.totalHr)
    : [];
  const chartValues = isWeekView
    ? nightlyForChart.map((r) => r.totalHr as number)
    : (data?.weeklyAvg.map((w) => w.value) ?? []);
  const chartLabels = isWeekView
    ? nightlyForChart.map((r) => new Date(r.date + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "numeric", day: "numeric" }))
    : (data?.weeklyAvg.map((w) => w.label) ?? []);

  return (
    <>
      <div className="fit-topbar">
        <div className="fit-crumbs"><span>FitDash</span><span className="dim">/</span><span style={{ color: "var(--ink-2)" }}>Sleep</span></div>
        <div className="fit-range">
          {(["1", "4", "8", "12"] as const).map((r) => (
            <button key={r} className={range === r ? "active" : ""} onClick={() => setRange(r)}>{r === "1" ? "This Week" : `${r}W`}</button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
        <div className="fit-stat">
          <div className="lbl">Avg Sleep</div>
          <div className="val" style={{ fontSize: 20 }}>{fmtHr(data?.avgTotalHr ?? null)}</div>
          <div className="sub">per night</div>
        </div>
        <div className="fit-stat">
          <div className="lbl">Avg Deep</div>
          <div className="val" style={{ fontSize: 20, color: "oklch(0.60 0.18 260)" }}>{fmtHr(data?.avgDeepHr ?? null)}</div>
          <div className="sub">deep sleep</div>
        </div>
        <div className="fit-stat">
          <div className="lbl">Avg REM</div>
          <div className="val" style={{ fontSize: 20, color: "oklch(0.68 0.18 300)" }}>{fmtHr(data?.avgRemHr ?? null)}</div>
          <div className="sub">REM sleep</div>
        </div>
        <div className="fit-stat">
          <div className="lbl">Best Night</div>
          <div className="val" style={{ fontSize: 20, color: "var(--lift)" }}>{fmtHr(data?.bestNightHr ?? null)}</div>
          <div className="sub">this period</div>
        </div>
      </div>

      {/* Chart */}
      <div className="fit-card" style={{ marginBottom: 24 }}>
        <div className="fit-card-h">
          <div className="title"><span className="num">01</span><span>{isWeekView ? "Nightly Sleep" : "Weekly Avg Sleep"}</span></div>
          <span className="muted" style={{ fontSize: 11 }}>hours per night (7h target)</span>
        </div>
        {chartValues.length < (isWeekView ? 1 : 2) ? (
          <div className="fit-empty" style={{ height: 160 }}><strong>Not enough data yet</strong>Sync Garmin to populate.</div>
        ) : (
          <AreaChart data={chartValues} labels={chartLabels} height={160} color="oklch(0.60 0.18 260)" fmt={(v) => fmtHr(v)} />
        )}
      </div>

      {/* Recent nights */}
      <div className="fit-card">
        <div className="fit-card-h"><div className="title"><span className="num">02</span><span>Recent Nights</span></div></div>
        {!data || data.recent.length === 0 ? (
          <div className="fit-empty"><strong>No sleep data yet</strong>Sync Garmin to populate.</div>
        ) : (
          <div className="fit-list">
            {data.recent.map((r) => {
              const score = sleepScore(r.totalHr, r.deepHr);
              return (
                <div key={r.id} className="fit-row" style={{ gridTemplateColumns: "1fr auto auto auto auto" }}>
                  <div className="lead">
                    <div style={{ fontSize: 18, width: 32, textAlign: "center" }}>😴</div>
                    <div className="meta">
                      <div className="name" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        {fmtHr(r.totalHr)}
                        {score && <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 4, background: SCORE_COLOR[score] + "22", color: SCORE_COLOR[score], border: `1px solid ${SCORE_COLOR[score]}44`, textTransform: "capitalize" }}>{score}</span>}
                      </div>
                      <div className="sub">{new Date(r.date + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</div>
                    </div>
                  </div>
                  <div className="tab-num" style={{ fontSize: 11.5, color: "oklch(0.60 0.18 260)", textAlign: "right" }}>
                    {r.deepHr ? <>{fmtHr(r.deepHr)}<div style={{ fontSize: 10, color: "var(--ink-5)" }}>deep</div></> : null}
                  </div>
                  <div className="tab-num" style={{ fontSize: 11.5, color: "oklch(0.68 0.18 300)", textAlign: "right" }}>
                    {r.remHr ? <>{fmtHr(r.remHr)}<div style={{ fontSize: 10, color: "var(--ink-5)" }}>REM</div></> : null}
                  </div>
                  <div className="tab-num" style={{ fontSize: 11.5, color: "var(--ink-4)", textAlign: "right" }}>
                    {r.lightHr ? <>{fmtHr(r.lightHr)}<div style={{ fontSize: 10, color: "var(--ink-5)" }}>light</div></> : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
