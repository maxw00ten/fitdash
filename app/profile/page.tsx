"use client";
import { useEffect, useState } from "react";
import { AreaChart } from "@/components/Charts";

interface Profile {
  displayName: string; heightIn: number | null; weightLb: number | null;
  vo2Max: number | null; restingHr: number | null; trainingGoals: string;
  preferredSplit: string | null; daysPerWeek: number;
}

const SPLITS = ["Push / Pull / Legs", "Upper / Lower", "Full Body", "Bro Split (5-day)", "Custom"];
const GOAL_OPTIONS = [
  "Build muscle mass", "Build strength", "Lose weight", "Improve endurance",
  "Run a 5K under 25 min", "Run a 10K", "Complete a marathon",
  "Increase VO₂ max", "Improve flexibility", "General fitness",
];

function fmtHeight(inches: number | null) {
  if (!inches) return "";
  const ft = Math.floor(inches / 12);
  const i = Math.round(inches % 12);
  return `${ft}'${i}"`;
}

interface FitnessGoal { id: string; description: string; status: string }

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bodyweights, setBodyweights] = useState<{ date: string; weightLb: number }[]>([]);
  const [form, setForm] = useState<Record<string, string>>({});
  const [goals, setGoals] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [fitnessGoals, setFitnessGoals] = useState<FitnessGoal[]>([]);
  const [newGoal, setNewGoal] = useState("");

  const loadGoals = () =>
    fetch("/api/goals?status=active").then((r) => r.json()).then((d) => setFitnessGoals(d.goals ?? []));

  useEffect(() => {
    fetch("/api/profile").then((r) => r.json()).then(({ profile: p, bodyweights: bw }) => {
      setProfile(p);
      setBodyweights(bw ?? []);
      if (p) {
        const heightFt = p.heightIn ? Math.floor(p.heightIn / 12) : "";
        const heightIn = p.heightIn ? Math.round(p.heightIn % 12) : "";
        setForm({ displayName: p.displayName, heightFt: String(heightFt), heightIn: String(heightIn), weightLb: p.weightLb ? String(p.weightLb) : "", vo2Max: p.vo2Max ? String(p.vo2Max) : "", restingHr: p.restingHr ? String(p.restingHr) : "", preferredSplit: p.preferredSplit ?? "", daysPerWeek: String(p.daysPerWeek) });
        try { setGoals(JSON.parse(p.trainingGoals)); } catch { setGoals([]); }
      }
    });
    loadGoals();
  }, []);

  const addGoal = async () => {
    if (!newGoal.trim()) return;
    await fetch("/api/goals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ description: newGoal.trim() }) });
    setNewGoal("");
    loadGoals();
  };

  const completeGoal = async (id: string) => {
    await fetch(`/api/goals/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "completed" }) });
    loadGoals();
  };

  const deleteGoal = async (id: string) => {
    await fetch(`/api/goals/${id}`, { method: "DELETE" });
    loadGoals();
  };

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const toggleGoal = (g: string) => setGoals((prev) => prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]);

  const save = async () => {
    setSaving(true);
    const heightIn = (parseInt(form.heightFt ?? "0") || 0) * 12 + (parseInt(form.heightIn ?? "0") || 0);
    await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, heightIn: heightIn || null, trainingGoals: goals }),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const bwValues = bodyweights.map((b) => b.weightLb);
  const bwLabels = bodyweights.map((b) => b.date.slice(5));

  return (
    <>
      <div className="fit-topbar">
        <div className="fit-crumbs"><span>FitDash</span><span className="dim">/</span><span style={{ color: "var(--ink-2)" }}>Profile</span></div>
        <button className={`fit-btn primary`} onClick={save} disabled={saving}>
          {saving ? "Saving…" : saved ? "✓ Saved" : "Save Changes"}
        </button>
      </div>

      <div className="fit-grid">
        {/* Left: form */}
        <div className="col-7">
          <div className="fit-card" style={{ marginBottom: 16 }}>
            <div className="fit-card-h"><div className="title"><span className="num">01</span><span>Personal Info</span></div></div>
            <div className="fit-field">
              <label className="fit-label">Display Name</label>
              <input className="fit-input" value={form.displayName ?? ""} onChange={(e) => set("displayName", e.target.value)} placeholder="Your name" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
              <div>
                <label className="fit-label">Height (ft)</label>
                <input className="fit-input" type="number" value={form.heightFt ?? ""} onChange={(e) => set("heightFt", e.target.value)} placeholder="6" min="4" max="7" />
              </div>
              <div>
                <label className="fit-label">Height (in)</label>
                <input className="fit-input" type="number" value={form.heightIn ?? ""} onChange={(e) => set("heightIn", e.target.value)} placeholder="1" min="0" max="11" />
              </div>
              <div>
                <label className="fit-label">Weight (lb)</label>
                <input className="fit-input" type="number" value={form.weightLb ?? ""} onChange={(e) => set("weightLb", e.target.value)} placeholder="180" />
              </div>
            </div>
          </div>

          <div className="fit-card" style={{ marginBottom: 16 }}>
            <div className="fit-card-h"><div className="title"><span className="num">02</span><span>Fitness Metrics</span></div></div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="fit-field">
                <label className="fit-label">VO₂ Max (mL/kg/min)</label>
                <input className="fit-input" type="number" value={form.vo2Max ?? ""} onChange={(e) => set("vo2Max", e.target.value)} placeholder="48" />
              </div>
              <div className="fit-field">
                <label className="fit-label">Resting HR (bpm)</label>
                <input className="fit-input" type="number" value={form.restingHr ?? ""} onChange={(e) => set("restingHr", e.target.value)} placeholder="58" />
              </div>
            </div>
            {profile && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, paddingTop: 12, borderTop: "1px solid var(--line-soft)", marginTop: 4 }}>
                <Metric label="Height" value={fmtHeight(profile.heightIn) || "—"} />
                <Metric label="Weight" value={profile.weightLb ? `${profile.weightLb} lb` : "—"} />
                <Metric label="VO₂ Max" value={profile.vo2Max ? `${profile.vo2Max}` : "—"} unit="mL/kg/min" />
              </div>
            )}
          </div>

          <div className="fit-card" style={{ marginBottom: 16 }}>
            <div className="fit-card-h"><div className="title"><span className="num">03</span><span>Training Goals</span></div></div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {GOAL_OPTIONS.map((g) => (
                <button key={g} onClick={() => toggleGoal(g)} style={{ padding: "6px 12px", borderRadius: 99, border: "1px solid", fontSize: 12.5, cursor: "pointer", transition: "120ms", ...(goals.includes(g) ? { background: "var(--accent)", color: "var(--accent-ink)", borderColor: "transparent" } : { borderColor: "var(--line)", color: "var(--ink-3)", background: "transparent" }) }}>
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="fit-card" style={{ marginBottom: 16 }}>
            <div className="fit-card-h"><div className="title"><span className="num">04</span><span>Workout Structure</span></div></div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div className="fit-field">
                <label className="fit-label">Preferred Split</label>
                <select className="fit-select" value={form.preferredSplit ?? ""} onChange={(e) => set("preferredSplit", e.target.value)}>
                  <option value="">Select a split…</option>
                  {SPLITS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="fit-field">
                <label className="fit-label">Days per Week</label>
                <select className="fit-select" value={form.daysPerWeek ?? "4"} onChange={(e) => set("daysPerWeek", e.target.value)}>
                  {[2,3,4,5,6].map((d) => <option key={d} value={d}>{d} days</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="fit-card">
            <div className="fit-card-h"><div className="title"><span className="num">05</span><span>Active Goals</span></div></div>
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <input
                className="fit-input"
                placeholder="e.g. Bench 225 lb by September"
                value={newGoal}
                onChange={(e) => setNewGoal(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addGoal()}
                style={{ flex: 1, fontSize: 13 }}
              />
              <button className="fit-btn primary" onClick={addGoal} style={{ flexShrink: 0 }}>Add</button>
            </div>
            {fitnessGoals.length === 0 ? (
              <div className="fit-empty" style={{ padding: "8px 0" }}><strong>No active goals</strong>Type a goal above and press Add.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {fitnessGoals.map((g) => (
                  <div key={g.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid var(--line-soft)" }}>
                    <button
                      onClick={() => completeGoal(g.id)}
                      title="Mark complete"
                      style={{ width: 18, height: 18, borderRadius: 4, border: "2px solid var(--accent)", background: "transparent", cursor: "pointer", flexShrink: 0 }}
                    />
                    <span style={{ flex: 1, fontSize: 13, color: "var(--ink-2)" }}>{g.description}</span>
                    <button onClick={() => deleteGoal(g.id)} style={{ color: "var(--ink-5)", fontSize: 16, lineHeight: 1 }}>×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: body metrics chart */}
        <div className="col-5">
          <div className="fit-card" style={{ marginBottom: 16 }}>
            <div className="fit-card-h"><div className="title"><span className="num">06</span><span>Bodyweight Trend</span></div></div>
            {bwValues.length < 2 ? (
              <div className="fit-empty"><strong>No weight history</strong>Save your weight to start tracking.</div>
            ) : (
              <AreaChart data={bwValues} labels={bwLabels} height={200} color="var(--accent)" fmt={(v) => `${v} lb`} />
            )}
          </div>

          <div className="fit-card">
            <div className="fit-card-h"><div className="title"><span className="num">07</span><span>Current Summary</span></div></div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {[
                { label: "Split", value: profile?.preferredSplit ?? "—" },
                { label: "Days / week", value: profile?.daysPerWeek ? `${profile.daysPerWeek}×` : "—" },
                { label: "VO₂ Max", value: profile?.vo2Max ? `${profile.vo2Max} mL/kg/min` : "—" },
                { label: "Resting HR", value: profile?.restingHr ? `${profile.restingHr} bpm` : "—" },
              ].map(({ label, value }) => (
                <div key={label} style={{ display: "flex", justifyContent: "space-between", paddingBottom: 10, borderBottom: "1px solid var(--line-soft)", fontSize: 13 }}>
                  <span style={{ color: "var(--ink-4)" }}>{label}</span>
                  <span style={{ color: "var(--ink)", fontFamily: "var(--mono)" }}>{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div>
      <div className="eyebrow" style={{ marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 600, color: "var(--ink)", lineHeight: 1 }}>{value}</div>
      {unit && <div style={{ fontSize: 10, color: "var(--ink-5)", marginTop: 3 }}>{unit}</div>}
    </div>
  );
}
