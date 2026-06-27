import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const BASE = process.env.APP_BASE_URL ?? "http://localhost:3000";

function json(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

export function register(server: McpServer) {
  server.registerTool(
    "fitness_bodyweight_trend",
    {
      title: "Bodyweight trend",
      description:
        "Return bodyweight readings over a date range to determine whether the trend is up, down, or flat.",
      inputSchema: {
        start: z.string().describe("ISO date inclusive, e.g. 2025-01-01"),
        end: z.string().describe("ISO date inclusive, e.g. 2025-03-31"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ start, end }) => {
      const profileRes = await fetch(`${BASE}/api/profile`);
      const profileData = await profileRes.json();

      const allReadings: { date: string; weight_lb: number }[] = (
        profileData.bodyweightHistory ?? []
      ).map((r: { date: string; weightLb: number }) => ({
        date: r.date,
        weight_lb: r.weightLb,
      }));

      const filtered = allReadings
        .filter((r) => r.date >= start && r.date <= end)
        .sort((a, b) => a.date.localeCompare(b.date));

      if (filtered.length === 0) {
        return json({ readings: [], trend: null, start_weight_lb: null, end_weight_lb: null, delta_lb: null });
      }

      const startW = filtered[0].weight_lb;
      const endW = filtered[filtered.length - 1].weight_lb;
      const delta = +(endW - startW).toFixed(1);
      const trend = Math.abs(delta) < 0.5 ? "flat" : delta > 0 ? "up" : "down";

      return json({ readings: filtered, trend, start_weight_lb: startW, end_weight_lb: endW, delta_lb: delta });
    }
  );
}
