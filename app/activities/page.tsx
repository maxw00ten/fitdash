"use client";
import { useEffect, useState } from "react";
import { ActivityDonut } from "@/components/Charts";

interface ActData {
  totalSessions: number;
  totalMin: number;
  breakdown: { sport: string; count: number; totalMin: number; color: string }[];
  recentSessions: { id: string; date: string; sport: string; durationMin: number; intensity: number | null; score: string | null; notes: string | null }[];
}

const SPORT_EMOJI: Record<string, string> = {
  Pickleball:        "🏓",
  Squash:            "🟡",
  Basketball:        "🏀",
  Golf:              "⛳",
  Tennis:            "🎾",
  Cycling:           "🚴",
  "Indoor cycling":  "🚴",
  Swimming:          "🏊",
  "Open water":      "🌊",
  Yoga:              "🧘",
  Hiking:            "🥾",
  Walking:           "🚶",
  Running:           "🏃",
  Rowing:            "🚣",
  Elliptical:        "🔄",
  Cardio:            "💪",
  Soccer:            "⚽",
  Volleyball:        "🏐",
  Skiing:            "⛷️",
  Snowboarding:      "🏂",
  Surfing:           "🏄",
  Boxing:            "🥊",
  "Martial arts":    "🥋",
  "Rock climbing":   "🧗",
  Triathlon:         "🏊",
  "Fitness equipment": "🏋️",
};

export default function ActivitiesPage() {
  const [data, setData] = useState<ActData | null>(null);
  const [range, setRange] = useState("1");

  useEffect(() => { fetch(`/api/activities?weeks=${range}`).then((r) => r.json()).then(setData).catch(console.error); }, [range]);

  const totalHours = data ? Math.round(data.totalMin / 60) : 0;
  const topSport = data?.breakdown[0]?.sport ?? null;

  return (
    <>
      <div className="fit-topbar">
        <div className="fit-crumbs"><span>FitDash</span><span className="dim">/</span><span style={{ color: "var(--ink-2)" }}>Activities</span></div>
        <div className="fit-range">
          {(["1", "4", "8", "12"] as const).map((r) => (
            <button key={r} className={range === r ? "active" : ""} onClick={() => setRange(r)}>{r === "1" ? "This Week" : `${r}W`}</button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 24 }}>
        <div className="fit-stat"><div className="lbl">Total Sessions</div><div className="val" style={{ color: "var(--sport)" }}>{data?.totalSessions ?? 0}</div></div>
        <div className="fit-stat"><div className="lbl">Total Time</div><div className="val">{totalHours}</div><div className="sub">hours played</div></div>
        <div className="fit-stat"><div className="lbl">Top Sport</div><div className="val" style={{ fontSize: 20 }}>{topSport ? `${SPORT_EMOJI[topSport] ?? "🏅"} ${topSport}` : "—"}</div></div>
      </div>

      <div className="fit-grid" style={{ marginBottom: 24 }}>
        {/* Donut */}
        <div className="col-5">
          <div className="fit-card" style={{ height: "100%" }}>
            <div className="fit-card-h"><div className="title"><span className="num">01</span><span>Sport Breakdown</span></div></div>
            {!data || data.breakdown.length === 0 ? (
              <div className="fit-empty"><strong>No activities yet</strong></div>
            ) : (
              <div>
                <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
                  <ActivityDonut data={data.breakdown.map((b) => ({ name: b.sport, value: b.count, color: b.color }))} size={180} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {data.breakdown.map((b) => (
                    <div key={b.sport} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12.5 }}>
                      <div style={{ width: 8, height: 8, borderRadius: 2, background: b.color, flexShrink: 0 }} />
                      <span style={{ flex: 1, color: "var(--ink-2)" }}>{SPORT_EMOJI[b.sport] ?? "🏅"} {b.sport}</span>
                      <span className="tab-num" style={{ color: "var(--ink-4)" }}>{b.count}×</span>
                      <span className="tab-num" style={{ color: "var(--ink)", minWidth: 50, textAlign: "right" }}>{Math.round(b.totalMin / 60)}h</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Recent sessions */}
        <div className="col-7">
          <div className="fit-card">
            <div className="fit-card-h"><div className="title"><span className="num">02</span><span>Recent Sessions</span></div></div>
            {!data || data.recentSessions.length === 0 ? (
              <div className="fit-empty"><strong>No sessions yet</strong>Log pickleball, squash, basketball, golf, or any sport.</div>
            ) : (
              <div className="fit-list">
                {data.recentSessions.map((s) => (
                  <div key={s.id} className="fit-row">
                    <div className="lead">
                      <div className="fit-row icon-wrap sport" style={{ fontSize: 18 }}>{SPORT_EMOJI[s.sport] ?? "🏅"}</div>
                      <div className="meta">
                        <div className="name">
                          {s.sport}
                          {s.score && <span className="tab-num" style={{ fontSize: 12, color: "var(--ink-4)", marginLeft: 8 }}>{s.score}</span>}
                        </div>
                        <div className="sub">
                          {new Date(s.date + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                          {s.intensity && ` · RPE ${s.intensity}/10`}
                        </div>
                      </div>
                    </div>
                    <div className="val">{s.durationMin} min</div>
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
