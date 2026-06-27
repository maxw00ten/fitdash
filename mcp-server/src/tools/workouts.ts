import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const BASE = process.env.APP_BASE_URL ?? "http://localhost:3000";

function json(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

export function register(server: McpServer) {
  server.registerTool(
    "fitness_recent_workouts",
    {
      title: "Recent workouts",
      description:
        "Return a summary of the last N workouts (date, modality, total volume or distance, avg HR). Use this before recommending a workout to check what was recently trained.",
      inputSchema: {
        limit: z.number().int().min(1).max(50).default(10),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ limit }) => {
      const [liftRes, runRes, sportRes] = await Promise.all([
        fetch(`${BASE}/api/lifting`).then((r) => r.json()),
        fetch(`${BASE}/api/running`).then((r) => r.json()),
        fetch(`${BASE}/api/activities`).then((r) => r.json()),
      ]);

      const workouts: {
        id: string; date: string; modality: "strength" | "cardio" | "sport";
        notes: string | null; perceived_exertion: number | null;
        total_volume_lb: number | null; total_distance_mi: number | null;
        distance_unit: string | null; avg_hr: number | null; label: string;
      }[] = [];

      for (const w of liftRes.recentWorkouts ?? []) {
        workouts.push({
          id: w.id,
          date: w.date,
          modality: "strength",
          notes: null,
          perceived_exertion: null,
          total_volume_lb: w.volume,
          total_distance_mi: null,
          distance_unit: null,
          avg_hr: w.avg_hr ?? null,
          label: w.exercises?.slice(0, 3).join(", ") ?? "Lifting",
        });
      }
      for (const r of runRes.recentRuns ?? []) {
        workouts.push({
          id: r.id,
          date: r.date,
          modality: "cardio",
          notes: null,
          perceived_exertion: null,
          total_volume_lb: null,
          total_distance_mi: r.distance,
          distance_unit: r.distanceUnit ?? "mi",
          avg_hr: r.avgHr ?? null,
          label: `${r.distance} ${r.distanceUnit ?? "mi"} run`,
        });
      }
      for (const s of sportRes.recentSessions ?? []) {
        workouts.push({
          id: s.id,
          date: s.date,
          modality: "sport",
          notes: null,
          perceived_exertion: null,
          total_volume_lb: null,
          total_distance_mi: null,
          distance_unit: null,
          avg_hr: null,
          label: `${s.sport} · ${s.durationMin} min`,
        });
      }

      workouts.sort((a, b) => b.date.localeCompare(a.date));
      const trimmed = workouts.slice(0, limit);
      return json({ workouts: trimmed, count: trimmed.length });
    }
  );

  server.registerTool(
    "fitness_exercise_history",
    {
      title: "Exercise history",
      description:
        "Return the history of a named exercise (weight/reps over time) for trend analysis and PR detection.",
      inputSchema: {
        exercise_name: z.string().describe("Exact or partial exercise name, e.g. 'Bench Press'"),
        limit: z.number().int().min(1).max(100).default(20),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ exercise_name, limit }) => {
      const res = await fetch(
        `${BASE}/api/workouts/exercise?name=${encodeURIComponent(exercise_name)}&limit=${limit}`
      );
      const data = await res.json();
      return json(data);
    }
  );

  server.registerTool(
    "fitness_heart_rate",
    {
      title: "Heart rate data",
      description:
        "Return heart rate data for runs and/or lifting workouts over a given period. Useful for analyzing cardiovascular effort, training zones, and recovery trends. Runs include HR vs pace/distance; lifting includes HR vs volume.",
      inputSchema: {
        weeks: z.number().int().min(1).max(52).default(4).describe("How many weeks to look back"),
        type: z.enum(["runs", "workouts", "both"]).default("both").describe("Which modality to return HR data for"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ weeks, type }) => {
      const [runRes, liftRes] = await Promise.all([
        type !== "workouts" ? fetch(`${BASE}/api/running?weeks=${weeks}`).then((r) => r.json()) : Promise.resolve(null),
        type !== "runs" ? fetch(`${BASE}/api/lifting?weeks=${weeks}`).then((r) => r.json()) : Promise.resolve(null),
      ]);

      const runs = ((runRes?.recentRuns ?? []) as Record<string, unknown>[])
        .filter((r) => r.avgHr)
        .map((r) => ({
          date: r.date,
          distance_mi: r.distance,
          distance_unit: r.distanceUnit ?? "mi",
          duration_min: r.durationMin,
          pace: r.pace,
          avg_hr: r.avgHr,
          calories: r.calories ?? null,
          vo2_max_estimate: r.vo2MaxEstimate ?? null,
        }));

      const workouts = ((liftRes?.recentWorkouts ?? []) as Record<string, unknown>[])
        .filter((w) => w.avg_hr)
        .map((w) => ({
          date: w.date,
          exercises: w.exercises,
          sets: w.sets,
          volume_lb: w.volume,
          avg_hr: w.avg_hr,
        }));

      const avgRunHr = runs.length
        ? Math.round(runs.reduce((s, r) => s + (r.avg_hr as number), 0) / runs.length)
        : null;
      const avgWorkoutHr = workouts.length
        ? Math.round(workouts.reduce((s, w) => s + (w.avg_hr as number), 0) / workouts.length)
        : null;

      return json({
        period_weeks: weeks,
        summary: {
          runs_with_hr: runs.length,
          workouts_with_hr: workouts.length,
          avg_run_hr: avgRunHr,
          avg_workout_hr: avgWorkoutHr,
        },
        runs,
        workouts,
      });
    }
  );
}
