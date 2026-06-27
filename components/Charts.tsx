"use client";
import { useRef, useState, useEffect } from "react";

// ===== Sparkline (SVG) =====
export function Sparkline({ data, color = "var(--accent)", height = 30 }: { data: number[]; color?: string; height?: number }) {
  const w = 200;
  const h = height;
  const pad = 2;
  if (!data || data.length < 2) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const stepX = (w - pad * 2) / (data.length - 1);
  const pts = data.map((v, i) => [pad + i * stepX, h - pad - ((v - min) / span) * (h - pad * 2)]);
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0]} ${h} L${pts[0][0]} ${h} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: "block", width: "100%", height }}>
      <path d={area} fill={color} opacity="0.15" />
      <path d={line} stroke={color} strokeWidth={1.5} fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// ===== Bar Chart (weekly, custom SVG) =====
export function WeeklyBarChart({
  data,
  height = 160,
  color = "var(--accent)",
  fmt = (v: number) => String(v),
}: {
  data: { label: string; value: number }[];
  height?: number;
  color?: string;
  fmt?: (v: number) => string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    if (!wrapRef.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const pad = { l: 4, r: 4, t: 16, b: 28 };
  const chartH = height - pad.t - pad.b;
  const barCount = data.length;
  const totalGap = 6;
  const barW = (w - pad.l - pad.r) / barCount - totalGap;

  if (!data.length) return <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ink-5)", fontSize: 12 }}>No data</div>;

  return (
    <div ref={wrapRef} style={{ position: "relative", height }}>
      <svg width={w} height={height} style={{ display: "block", overflow: "visible" }}>
        {/* Grid lines */}
        {[0.25, 0.5, 0.75, 1].map((pct) => {
          const y = pad.t + chartH * (1 - pct);
          return <line key={pct} x1={pad.l} x2={w - pad.r} y1={y} y2={y} stroke="var(--line-soft)" strokeWidth={1} />;
        })}
        {/* Bars */}
        {data.map((d, i) => {
          const x = pad.l + i * (barW + totalGap + (totalGap / barCount));
          const barHeight = (d.value / maxVal) * chartH;
          const y = pad.t + chartH - barHeight;
          const isHover = hover === i;
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={x} y={y} width={barW} height={Math.max(barHeight, 2)} rx={4} fill={isHover ? color : `color-mix(in oklch, ${color} 70%, transparent)`} style={{ transition: "fill 100ms" }} />
              <text x={x + barW / 2} y={height - 4} textAnchor="middle" fontSize={10} fill="var(--ink-5)" fontFamily="var(--mono)">{d.label}</text>
              {isHover && (
                <text x={x + barW / 2} y={y - 6} textAnchor="middle" fontSize={11} fill="var(--ink)" fontFamily="var(--mono)">{fmt(d.value)}</text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ===== Area / Trend Chart (SVG) =====
export function AreaChart({
  data,
  labels,
  height = 200,
  color = "var(--accent)",
  fmt = (v: number) => String(v),
}: {
  data: number[];
  labels: string[];
  height?: number;
  color?: string;
  fmt?: (v: number) => string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  const [hover, setHover] = useState<{ idx: number; mx: number } | null>(null);

  useEffect(() => {
    if (!wrapRef.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  if (!data || data.length < 2) {
    return (
      <div className="fit-chart-frame fit-empty" style={{ height, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12 }}>
        No data yet
      </div>
    );
  }

  const pad = { l: 8, r: 8, t: 18, b: 28 };
  const h = height;
  const maxV = Math.max(...data) * 1.06;
  const minV = Math.min(...data) * 0.92;
  const span = maxV - minV || 1;
  const stepX = (w - pad.l - pad.r) / (data.length - 1);
  const yy = (v: number) => pad.t + (1 - (v - minV) / span) * (h - pad.t - pad.b);
  const xx = (i: number) => pad.l + i * stepX;
  const pts = data.map((v, i) => [xx(i), yy(v)] as [number, number]);
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${h - pad.b} L${pts[0][0].toFixed(1)} ${h - pad.b} Z`;

  return (
    <div className="fit-chart-frame" ref={wrapRef} style={{ height, padding: 0 }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const idx = Math.round((mx - pad.l) / stepX);
        if (idx >= 0 && idx < data.length) setHover({ idx, mx });
      }}
      onMouseLeave={() => setHover(null)}
    >
      <svg width={w} height={h} style={{ display: "block" }}>
        <defs>
          <linearGradient id="area-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.25" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((pct) => {
          const y = pad.t + (1 - pct) * (h - pad.t - pad.b);
          return <line key={pct} x1={pad.l} x2={w - pad.r} y1={y} y2={y} stroke="var(--line-soft)" strokeWidth={1} />;
        })}
        <path d={area} fill="url(#area-grad)" />
        <path d={line} stroke={color} strokeWidth={1.8} fill="none" vectorEffect="non-scaling-stroke" />
        {labels.map((lbl, i) => (
          <text key={i} x={xx(i)} y={h - 6} textAnchor="middle" fontSize={10} fill="var(--ink-5)" fontFamily="var(--mono)">{lbl}</text>
        ))}
        {hover && (
          <>
            <line x1={xx(hover.idx)} x2={xx(hover.idx)} y1={pad.t} y2={h - pad.b} stroke="var(--line-strong)" strokeWidth={1} strokeDasharray="3 3" />
            <circle cx={xx(hover.idx)} cy={pts[hover.idx][1]} r={4} fill={color} stroke="var(--bg)" strokeWidth={2} />
          </>
        )}
      </svg>
      {hover && (
        <div className="fit-tip" style={{ left: xx(hover.idx), top: pts[hover.idx][1] + pad.t }}>
          <div className="v">{fmt(data[hover.idx])}</div>
          <div className="l">{labels[hover.idx]}</div>
        </div>
      )}
    </div>
  );
}

// ===== Activity Donut =====
export function ActivityDonut({
  data,
  size = 160,
  thickness = 20,
}: {
  data: { name: string; value: number; color: string }[];
  size?: number;
  thickness?: number;
}) {
  const r = size / 2 - thickness / 2;
  const circ = 2 * Math.PI * r;
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  let offset = 0;
  const [hover, setHover] = useState<string | null>(null);
  const GAP = 3;

  return (
    <div className="fit-donut-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {data.map((d) => {
          const len = (d.value / total) * circ;
          const visLen = Math.max(len - GAP, 2);
          const seg = (
            <circle
              key={d.name}
              cx={size / 2} cy={size / 2} r={r}
              fill="none"
              stroke={d.color}
              strokeWidth={hover === d.name ? thickness + 4 : thickness}
              strokeDasharray={`${visLen} ${circ - visLen}`}
              strokeDashoffset={-(offset + GAP / 2)}
              strokeLinecap="butt"
              style={{ transform: "rotate(-90deg)", transformOrigin: "center", transition: "stroke-width 120ms", cursor: "pointer" }}
              onMouseEnter={() => setHover(d.name)}
              onMouseLeave={() => setHover(null)}
            />
          );
          offset += len;
          return seg;
        })}
      </svg>
      <div className="fit-donut-center">
        <div className="l">{hover ?? "Total"}</div>
        <div className="v">{hover ? data.find((d) => d.name === hover)?.value ?? 0 : total}</div>
        <div style={{ fontSize: 10, color: "var(--ink-5)", marginTop: 2 }}>sessions</div>
      </div>
    </div>
  );
}
