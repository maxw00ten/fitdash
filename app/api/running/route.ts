import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

function sinceDate(weeks: number): Date {
  const today = new Date();
  if (weeks === 1) {
    const dow = today.getDay();
    const daysSinceMon = dow === 0 ? 6 : dow - 1;
    const mon = new Date(today);
    mon.setDate(today.getDate() - daysSinceMon);
    mon.setHours(0, 0, 0, 0);
    return mon;
  }
  const d = new Date(today);
  d.setDate(today.getDate() - weeks * 7);
  return d;
}

export async function GET(req: NextRequest) {
  try {
    const weeks = parseInt(req.nextUrl.searchParams.get("weeks") ?? "8");
    const since = sinceDate(weeks);

    const runs = await prisma.run.findMany({ where: { date: { gte: since } }, orderBy: { date: "desc" } });
    const allRuns = await prisma.run.findMany({ orderBy: { date: "desc" } });

    const unitCounts = allRuns.reduce((acc, r) => {
      acc[r.distanceUnit] = (acc[r.distanceUnit] ?? 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    const distanceUnit = Object.entries(unitCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "km";

    // Weekly distance
    const weeklyMap: Record<string, number> = {};
    for (const r of runs) {
      const date = r.date;
      const day = date.getDay() === 0 ? 7 : date.getDay();
      const mon = new Date(date);
      mon.setDate(date.getDate() - day + 1);
      const key = mon.toISOString().slice(0, 10);
      weeklyMap[key] = (weeklyMap[key] ?? 0) + r.distance;
    }
    const weeklyMileage = Object.entries(weeklyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, dist]) => ({ label: shortDate(date), value: +dist.toFixed(1) }));

    // Pace trend — stored Garmin pace where available, otherwise computed
    const paceTrend = runs
      .filter((r) => r.distance > 0)
      .slice()
      .reverse()
      .map((r) => ({
        label: r.date.toISOString().slice(5, 10),
        value: +(r.avgPace ?? r.durationMin / r.distance).toFixed(2),
        fromGarmin: r.avgPace != null,
      }));

    // VO2 trend (chronological, only where present)
    const vo2Trend = runs
      .filter((r) => r.vo2MaxEstimate != null)
      .slice()
      .reverse()
      .map((r) => ({ label: r.date.toISOString().slice(5, 10), value: r.vo2MaxEstimate as number }));

    // Stats (period) — prefer stored Garmin pace; fall back to elapsed/distance
    const runsWithDist = runs.filter((r) => r.distance > 0);
    const paces = runsWithDist.map((r) => r.avgPace ?? r.durationMin / r.distance);
    const bestPace = paces.length ? Math.min(...paces) : null;
    const avgPace = paces.length ? paces.reduce((s, p) => s + p, 0) / paces.length : null;
    const totalDistance = runs.reduce((s, r) => s + r.distance, 0);
    const longestRun = runs.reduce<number>((m, r) => Math.max(m, r.distance), 0);
    const hrRuns = runs.filter((r) => r.avgHr);
    const avgHr = hrRuns.length ? Math.round(hrRuns.reduce((s, r) => s + (r.avgHr ?? 0), 0) / hrRuns.length) : null;
    const latestVo2 = runs.find((r) => r.vo2MaxEstimate != null)?.vo2MaxEstimate ?? null;

    return NextResponse.json({
      totalRuns: runs.length,
      totalDistance: +totalDistance.toFixed(1),
      distanceUnit,
      longestRun: +longestRun.toFixed(1),
      bestPace: bestPace ? formatPace(bestPace, distanceUnit) : null,
      avgPace: avgPace ? formatPace(avgPace, distanceUnit) : null,
      avgHr,
      latestVo2,
      weeklyMileage,
      paceTrend,
      vo2Trend,
      recentRuns: runs.slice(0, 25).map((r) => ({
        id: r.id,
        date: r.date.toISOString().slice(0, 10),
        distance: r.distance,
        distanceUnit: r.distanceUnit,
        durationMin: r.durationMin,
        pace: r.distance > 0 ? formatPace(r.avgPace ?? r.durationMin / r.distance, r.distanceUnit) : null,
        paceSource: r.avgPace != null ? "garmin" : "computed",
        avgHr: r.avgHr,
        calories: r.calories,
        vo2MaxEstimate: r.vo2MaxEstimate,
        trainingEffect: r.trainingEffect,
        avgCadence: r.avgCadence,
        notes: r.notes,
      })),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

function formatPace(minPerUnit: number, unit: string) {
  const min = Math.floor(minPerUnit);
  const sec = Math.round((minPerUnit - min) * 60);
  return `${min}:${String(sec).padStart(2, "0")}/${unit}`;
}

function shortDate(iso: string) {
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const m = parseInt(iso.split("-")[1]) - 1;
  return `${months[m]} ${parseInt(iso.split("-")[2])}`;
}
