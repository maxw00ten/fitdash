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

    const [allSets, recentWorkouts] = await Promise.all([
      prisma.strengthSet.findMany({
        include: { exercise: true, workout: true },
        orderBy: { workout: { date: "desc" } },
      }),
      prisma.workout.findMany({
        where: { date: { gte: since } },
        include: { strengthSets: { include: { exercise: true } } },
        orderBy: { date: "desc" },
        take: 10,
      }),
    ]);

    // PRs: max weight per exercise (all time)
    const prMap = new Map<string, { exercise: { name: string; muscleGroup: string | null }; maxWeightLb: number; maxReps: number; date: string; prLast: number }>();
    for (const set of allSets) {
      const key = set.exerciseId;
      const existing = prMap.get(key);
      if (!existing || set.weightLb > existing.maxWeightLb) {
        prMap.set(key, { exercise: { name: set.exercise.name, muscleGroup: set.exercise.muscleGroup }, maxWeightLb: set.weightLb, maxReps: set.reps, date: set.workout.date.toISOString().slice(0, 10), prLast: existing?.maxWeightLb ?? set.weightLb });
      }
    }
    const prs = [...prMap.values()].sort((a, b) => b.maxWeightLb - a.maxWeightLb);

    // Weekly volume (in range)
    const recentSets = allSets.filter((s) => s.workout.date >= since);
    const weeklyVol: Record<string, number> = {};
    for (const set of recentSets) {
      const date = set.workout.date;
      const day = date.getDay() === 0 ? 7 : date.getDay();
      const mon = new Date(date);
      mon.setDate(date.getDate() - day + 1);
      const key = mon.toISOString().slice(0, 10);
      weeklyVol[key] = (weeklyVol[key] ?? 0) + set.weightLb * set.reps;
    }
    const weeklyVolume = Object.entries(weeklyVol)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vol]) => ({ label: shortDate(date), value: Math.round(vol) }));

    // Volume by muscle group (in range)
    const muscleVol: Record<string, number> = {};
    for (const set of recentSets) {
      const mg = set.exercise.muscleGroup ?? "Other";
      muscleVol[mg] = (muscleVol[mg] ?? 0) + set.weightLb * set.reps;
    }
    const muscleVolume = Object.entries(muscleVol)
      .sort(([, a], [, b]) => b - a)
      .map(([muscle, vol]) => ({ muscle, vol: Math.round(vol) }));
    const maxMuscleVol = muscleVolume[0]?.vol ?? 1;

    const totalSessions = recentWorkouts.length;
    const totalVolume = recentSets.reduce((s, x) => s + x.weightLb * x.reps, 0);

    return NextResponse.json({ prs, weeklyVolume, muscleVolume: muscleVolume.map((m) => ({ ...m, pct: Math.round((m.vol / maxMuscleVol) * 100) })), totalSessions, totalVolume: Math.round(totalVolume), recentWorkouts: recentWorkouts.map((w) => ({
      id: w.id,
      date: w.date.toISOString().slice(0, 10),
      volume: Math.round(w.strengthSets.reduce((s, x) => s + x.weightLb * x.reps, 0)),
      exercises: [...new Set(w.strengthSets.map((s) => s.exercise.name))],
      sets: w.strengthSets.length,
      avg_hr: w.avgHr ?? null,
    })) });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

function shortDate(iso: string) {
  const [, , d] = iso.split("-");
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const m = parseInt(iso.split("-")[1]) - 1;
  return `${months[m]} ${parseInt(d)}`;
}
