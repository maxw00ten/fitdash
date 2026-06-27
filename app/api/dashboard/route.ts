import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";


export async function GET() {
  try {
    const today = new Date();
    // Current Mon–Sun calendar week
    const dow = today.getDay(); // 0=Sun,1=Mon,...,6=Sat
    const daysSinceMon = dow === 0 ? 6 : dow - 1;
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - daysSinceMon);
    weekStart.setHours(0, 0, 0, 0);

    // 8-week lookback for streak + heatmap
    const eightWeeksAgo = new Date(today);
    eightWeeksAgo.setDate(eightWeeksAgo.getDate() - 56);

    const [profile, workouts, runs, sports, bodyweights, goals,
           thisWeekWorkouts, thisWeekRuns, thisWeekSports] = await Promise.all([
      prisma.userProfile.findFirst(),
      prisma.workout.findMany({
        where: { date: { gte: eightWeeksAgo } },
        include: { strengthSets: { include: { exercise: true } } },
        orderBy: { date: "desc" },
      }),
      prisma.run.findMany({
        where: { date: { gte: eightWeeksAgo } },
        orderBy: { date: "desc" },
      }),
      prisma.sportSession.findMany({
        where: { date: { gte: eightWeeksAgo } },
        orderBy: { date: "desc" },
      }),
      prisma.bodyweight.findMany({ orderBy: { date: "desc" }, take: 10 }),
      prisma.goal.findMany({ where: { status: "active" } }),
      prisma.workout.findMany({
        where: { date: { gte: weekStart } },
        include: { strengthSets: { include: { exercise: true } } },
      }),
      prisma.run.findMany({ where: { date: { gte: weekStart } } }),
      prisma.sportSession.findMany({ where: { date: { gte: weekStart } } }),
    ]);

    const weeklyVolumeLb = thisWeekWorkouts.reduce(
      (sum, w) => sum + w.strengthSets.reduce((s, set) => s + set.weightLb * set.reps, 0),
      0
    );
    const weeklyDistanceKm = thisWeekRuns.reduce((sum, r) => sum + r.distance, 0);
    const distanceUnit = runs[0]?.distanceUnit ?? "km";
    const weeklySessionCount = thisWeekWorkouts.length + thisWeekRuns.length + thisWeekSports.length;
    const activedays = new Set([
      ...thisWeekWorkouts.map((w) => w.date.toISOString().slice(0, 10)),
      ...thisWeekRuns.map((r) => r.date.toISOString().slice(0, 10)),
      ...thisWeekSports.map((s) => s.date.toISOString().slice(0, 10)),
    ]).size;

    // Heatmap: last 56 days
    const heatmap: Record<string, string> = {};
    for (let i = 0; i < 56; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const hasLift = workouts.some((w) => w.date.toISOString().slice(0, 10) === key);
      const hasRun = runs.some((r) => r.date.toISOString().slice(0, 10) === key);
      const hasSport = sports.some((s) => s.date.toISOString().slice(0, 10) === key);
      const count = (hasLift ? 1 : 0) + (hasRun ? 1 : 0) + (hasSport ? 1 : 0);
      if (count > 1) heatmap[key] = "mixed";
      else if (hasLift) heatmap[key] = "lift";
      else if (hasRun) heatmap[key] = "run";
      else if (hasSport) heatmap[key] = "sport";
      else heatmap[key] = "rest";
    }

    // Streak
    let streak = 0;
    for (let i = 0; i < 56; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      if (heatmap[key] !== "rest") streak++;
      else if (i > 0) break;
    }

    // Recent activity (last 5, mixed)
    const recent = [
      ...workouts.slice(0, 6).map((w) => ({
        type: "lift" as const,
        date: w.date.toISOString().slice(0, 10),
        label: muscleGroups(w.strengthSets.map((s) => s.exercise.muscleGroup ?? "").filter(Boolean)),
        meta: `${w.strengthSets.length} sets · ${Math.round(w.strengthSets.reduce((s, x) => s + x.weightLb * x.reps, 0)).toLocaleString()} lb`,
      })),
      ...runs.slice(0, 4).map((r) => ({
        type: "run" as const,
        date: r.date.toISOString().slice(0, 10),
        label: `${r.distance.toFixed(1)} ${r.distanceUnit} run`,
        meta: formatDuration(r.durationMin),
      })),
      ...sports.slice(0, 4).map((s) => ({
        type: "sport" as const,
        date: s.date.toISOString().slice(0, 10),
        label: s.sport,
        meta: `${s.durationMin} min`,
      })),
    ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);

    return NextResponse.json({
      profile,
      weeklyStats: { sessions: weeklySessionCount, volumeLb: Math.round(weeklyVolumeLb), distanceKm: +weeklyDistanceKm.toFixed(1), distanceUnit, activeDays: activedays },
      heatmap,
      streak,
      recent,
      latestBodyweight: bodyweights[0] ?? null,
      goals,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

function muscleGroups(groups: string[]) {
  const unique = [...new Set(groups)].slice(0, 2);
  return unique.length ? unique.join(" + ") + " day" : "Lifting session";
}

function formatDuration(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
