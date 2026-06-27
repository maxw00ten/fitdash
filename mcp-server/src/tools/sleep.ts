import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const BASE = process.env.APP_BASE_URL ?? "http://localhost:3000";

function json(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

export function register(server: McpServer) {
  server.registerTool(
    "fitness_sleep",
    {
      title: "Sleep data",
      description:
        "Return sleep data (total, deep, REM, light hours per night) over a given number of weeks. Use this to assess recovery quality, spot sleep debt, or correlate sleep with training performance.",
      inputSchema: {
        weeks: z.number().int().min(1).max(52).default(4).describe("How many weeks of data to return"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ weeks }) => {
      const res = await fetch(`${BASE}/api/sleep?weeks=${weeks}`);
      const data = await res.json();

      const nights: {
        date: string;
        total_hr: number | null;
        deep_hr: number | null;
        rem_hr: number | null;
        light_hr: number | null;
        score: string | null;
      }[] = (data.recent ?? []).map((r: Record<string, unknown>) => {
        const totalHr = r.totalHr as number | null;
        const score = totalHr == null ? null
          : totalHr >= 8 ? "great"
          : totalHr >= 7 ? "good"
          : totalHr >= 6 ? "fair"
          : "poor";
        return {
          date: r.date,
          total_hr: totalHr,
          deep_hr: r.deepHr ?? null,
          rem_hr: r.remHr ?? null,
          light_hr: r.lightHr ?? null,
          score,
        };
      });

      return json({
        period_weeks: weeks,
        summary: {
          total_nights: data.totalNights ?? nights.length,
          avg_total_hr: data.avgTotalHr ?? null,
          avg_deep_hr: data.avgDeepHr ?? null,
          avg_rem_hr: data.avgRemHr ?? null,
          best_night_hr: data.bestNightHr ?? null,
        },
        weekly_avg: data.weeklyAvg ?? [],
        nights,
      });
    }
  );
}
