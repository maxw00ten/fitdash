import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

const GARMIN_DB_DIR = process.env.GARMIN_DB_PATH ?? "/garmin-data/DBs";
const METRIC = process.env.GARMIN_METRIC === "true";
const DIST_UNIT = METRIC ? "km" : "mi";
const WEIGHT_UNIT = METRIC ? "kg" : "lbs";

function timeToMinutes(s: unknown): number | null {
  if (!s || typeof s !== "string") return null;
  const clean = s.split(".")[0]; // strip microseconds
  const parts = clean.split(":").map(Number);
  if (parts.length < 2) return null;
  const total = parts[0] * 60 + parts[1] + (parts[2] ?? 0) / 60;
  return total > 0 ? total : null;
}

// Garmin stores avg_pace as "MM:SS" (pace) or "H:MM:SS" (elapsed).
// Pace is always < 30 min/unit; elapsed is stored via timeToMinutes separately.
function parsePaceToMin(s: unknown): number | null {
  if (!s || typeof s !== "string") return null;
  const clean = s.split(".")[0];
  const parts = clean.split(":").map(Number);
  if (parts.some(isNaN)) return null;
  if (parts.length === 2) {
    // "MM:SS" pace format
    const val = parts[0] + parts[1] / 60;
    return val > 0 && val < 30 ? val : null;
  }
  if (parts.length === 3) {
    // "H:MM:SS" — take the MM:SS part as pace
    const val = parts[1] + parts[2] / 60;
    return val > 0 && val < 30 ? val : null;
  }
  return null;
}

function parseDay(s: unknown): Date | null {
  if (!s) return null;
  const dateStr = String(s).slice(0, 10);
  const d = new Date(dateStr + "T12:00:00.000Z");
  return isNaN(d.getTime()) ? null : d;
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ");
}

function cutoffDate(latest: Date | null | undefined, overlapDays = 14): string {
  const d = latest ? new Date(latest) : new Date("2020-01-01");
  d.setDate(d.getDate() - overlapDays);
  return d.toISOString().slice(0, 10);
}

export async function POST() {
  const results = { runs: 0, workouts: 0, sports: 0, sleep: 0, dailyStats: 0, errors: [] as string[] };

  // Step 1: download latest from Garmin Connect into SQLite
  try {
    await execAsync(
      "garmindb_cli.py --activities --monitoring --sleep --download --import --analyze --latest",
      { timeout: 120000 }
    );
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    results.errors.push(`Download: ${msg.slice(0, 200)}`);
  }

  const garminDbPath = path.join(GARMIN_DB_DIR, "garmin.db");
  const activitiesDbPath = path.join(GARMIN_DB_DIR, "garmin_activities.db");
  const summaryDbPath = path.join(GARMIN_DB_DIR, "garmin_summary.db");

  if (!fs.existsSync(garminDbPath)) {
    return NextResponse.json({
      error: "GarminDB files not found at " + GARMIN_DB_DIR + ". garmindb download may have failed — check errors field.",
    }, { status: 404 });
  }

  // Find latest already-imported dates to limit SQLite reads (14-day overlap for late-arriving data)
  const [latestRun, latestSport, latestSleep, latestDailyStat, latestWorkout] = await Promise.all([
    prisma.run.findFirst({ orderBy: { date: "desc" }, select: { date: true } }),
    prisma.sportSession.findFirst({ orderBy: { date: "desc" }, select: { date: true } }),
    prisma.sleep.findFirst({ orderBy: { date: "desc" }, select: { date: true } }),
    prisma.dailyStat.findFirst({ orderBy: { date: "desc" }, select: { date: true } }),
    prisma.workout.findFirst({ where: { garminId: { not: null } }, orderBy: { date: "desc" }, select: { date: true } }),
  ]);

  const runCutoff = cutoffDate(latestRun?.date);
  const sportCutoff = cutoffDate(latestSport?.date);
  const sleepCutoff = cutoffDate(latestSleep?.date);
  const dailyStatCutoff = cutoffDate(latestDailyStat?.date);
  const workoutCutoff = cutoffDate(latestWorkout?.date);

  // ── garmin.db: sleep ────────────────────────────────────────────────────
  try {
    const db = new Database(garminDbPath, { readonly: true });
    const rows = db.prepare(
      "SELECT day, total_sleep, deep_sleep, light_sleep, rem_sleep FROM sleep WHERE day >= ? ORDER BY day DESC"
    ).all(sleepCutoff) as Record<string, unknown>[];
    db.close();

    for (const s of rows) {
      const date = parseDay(s.day);
      if (!date) continue;
      const totalMin = Math.round(timeToMinutes(s.total_sleep) ?? 0);
      if (!totalMin) continue;
      await prisma.sleep.upsert({
        where: { date },
        create: {
          date,
          totalMin,
          deepMin: Math.round(timeToMinutes(s.deep_sleep) ?? 0) || null,
          lightMin: Math.round(timeToMinutes(s.light_sleep) ?? 0) || null,
          remMin: Math.round(timeToMinutes(s.rem_sleep) ?? 0) || null,
        },
        update: {
          totalMin,
          deepMin: Math.round(timeToMinutes(s.deep_sleep) ?? 0) || null,
          lightMin: Math.round(timeToMinutes(s.light_sleep) ?? 0) || null,
          remMin: Math.round(timeToMinutes(s.rem_sleep) ?? 0) || null,
        },
      });
      results.sleep++;
    }
  } catch (e: unknown) {
    results.errors.push(`Sleep: ${e instanceof Error ? e.message : String(e)}`);
  }

  // ── garmin_activities.db ────────────────────────────────────────────────
  if (fs.existsSync(activitiesDbPath)) {
    const adb = new Database(activitiesDbPath, { readonly: true });

    // Runs
    try {
      const rows = adb.prepare(`
        SELECT a.activity_id, a.name, a.start_time, a.elapsed_time, a.avg_hr, a.calories,
               a.training_effect, a.anaerobic_training_effect, a.distance, a.avg_cadence,
               s.avg_pace, s.vo2_max, s.steps, s.avg_steps_per_min AS step_cadence
        FROM activities a
        LEFT JOIN steps_activities s ON a.activity_id = s.activity_id
        WHERE a.sport = 'running' AND date(a.start_time) >= ?
        ORDER BY a.start_time DESC
      `).all(runCutoff) as Record<string, unknown>[];

      for (const r of rows) {
        const date = parseDay(r.start_time);
        if (!date) continue;
        const durationMin = timeToMinutes(r.elapsed_time as string) ?? 0;
        const avgPace = parsePaceToMin(r.avg_pace);
        const garminId = String(r.activity_id);
        await prisma.run.upsert({
          where: { garminId },
          create: {
            garminId,
            date,
            distance: (r.distance as number) ?? 0,
            distanceUnit: DIST_UNIT,
            durationMin,
            avgPace,
            avgHr: r.avg_hr as number | null,
            calories: r.calories as number | null,
            vo2MaxEstimate: r.vo2_max as number | null,
            steps: r.steps ? Math.round(r.steps as number) : null,
            avgCadence: r.step_cadence ? Math.round(r.step_cadence as number) : (r.avg_cadence ? Math.round(r.avg_cadence as number) : null),
            trainingEffect: r.training_effect as number | null,
            notes: (r.name as string) ?? null,
          },
          update: {
            distance: (r.distance as number) ?? 0,
            distanceUnit: DIST_UNIT,
            durationMin,
            avgPace,
            avgHr: r.avg_hr as number | null,
            calories: r.calories as number | null,
            vo2MaxEstimate: r.vo2_max as number | null,
            trainingEffect: r.training_effect as number | null,
          },
        });
        results.runs++;
      }
    } catch (e: unknown) {
      results.errors.push(`Runs: ${e instanceof Error ? e.message : String(e)}`);
    }

    // Strength workouts — only create stubs for new ones, never overwrite user-enriched data
    try {
      const rows = adb.prepare(`
        SELECT activity_id, name, start_time, elapsed_time, avg_hr, calories, training_effect
        FROM activities
        WHERE sport = 'strength_training' AND date(start_time) >= ?
        ORDER BY start_time DESC
      `).all(workoutCutoff) as Record<string, unknown>[];

      for (const w of rows) {
        const date = parseDay(w.start_time);
        if (!date) continue;
        const garminId = String(w.activity_id);
        const exists = await prisma.workout.findFirst({ where: { garminId } });
        if (!exists) {
          await prisma.workout.create({
            data: {
              garminId,
              date,
              avgHr: w.avg_hr as number | null,
              calories: w.calories as number | null,
              garminSport: "strength_training",
              notes: (w.name as string) ?? null,
            },
          });
          results.workouts++;
        }
      }
    } catch (e: unknown) {
      results.errors.push(`Workouts: ${e instanceof Error ? e.message : String(e)}`);
    }

    // Other sports
    try {
      const rows = adb.prepare(`
        SELECT activity_id, name, sport, sub_sport, start_time, elapsed_time, avg_hr, calories
        FROM activities
        WHERE sport NOT IN ('running', 'strength_training', 'walking', 'hiking')
          AND start_time IS NOT NULL AND date(start_time) >= ?
        ORDER BY start_time DESC
      `).all(sportCutoff) as Record<string, unknown>[];

      for (const s of rows) {
        const date = parseDay(s.start_time);
        if (!date) continue;
        const durationMin = Math.round(timeToMinutes(s.elapsed_time as string) ?? 0);
        const sportName = s.sub_sport && s.sub_sport !== "generic"
          ? capitalize(s.sub_sport as string)
          : capitalize((s.sport as string) ?? "other");
        const garminId = String(s.activity_id);
        await prisma.sportSession.upsert({
          where: { garminId },
          create: {
            garminId,
            date,
            sport: sportName,
            durationMin,
            avgHr: s.avg_hr as number | null,
            calories: s.calories as number | null,
            notes: (s.name as string) ?? null,
          },
          update: {
            avgHr: s.avg_hr as number | null,
            calories: s.calories as number | null,
          },
        });
        results.sports++;
      }
    } catch (e: unknown) {
      results.errors.push(`Sports: ${e instanceof Error ? e.message : String(e)}`);
    }

    adb.close();
  }

  // ── garmin_summary.db: daily stats ─────────────────────────────────────
  if (fs.existsSync(summaryDbPath)) {
    try {
      const sdb = new Database(summaryDbPath, { readonly: true });
      const rows = sdb.prepare(`
        SELECT day, steps, steps_goal, floors, rhr_avg, weight_avg,
               moderate_activity_time, vigorous_activity_time
        FROM days_summary
        WHERE day IS NOT NULL AND day >= ?
      `).all(dailyStatCutoff) as Record<string, unknown>[];
      sdb.close();

      for (const d of rows) {
        const date = parseDay(d.day);
        if (!date) continue;
        const modMin = Math.round(timeToMinutes(d.moderate_activity_time as string) ?? 0) || null;
        const vigMin = Math.round(timeToMinutes(d.vigorous_activity_time as string) ?? 0) || null;
        const weightVal = d.weight_avg as number | null;
        await prisma.dailyStat.upsert({
          where: { date },
          create: {
            date,
            steps: d.steps as number | null,
            stepsGoal: d.steps_goal as number | null,
            floorsClimbed: d.floors as number | null,
            restingHr: d.rhr_avg as number | null,
            intensityMinMod: modMin,
            intensityMinVig: vigMin,
            weight: weightVal,
            weightUnit: weightVal ? WEIGHT_UNIT : null,
          },
          update: {
            steps: d.steps as number | null,
            stepsGoal: d.steps_goal as number | null,
            floorsClimbed: d.floors as number | null,
            restingHr: d.rhr_avg as number | null,
            intensityMinMod: modMin,
            intensityMinVig: vigMin,
            weight: weightVal,
            weightUnit: weightVal ? WEIGHT_UNIT : null,
          },
        });
        results.dailyStats++;
      }
    } catch (e: unknown) {
      results.errors.push(`Daily stats: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return NextResponse.json({ success: true, imported: results });
}
