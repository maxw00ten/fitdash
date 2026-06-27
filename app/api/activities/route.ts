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
    const weeks = parseInt(req.nextUrl.searchParams.get("weeks") ?? "1");
    const since = sinceDate(weeks);

    const sessions = await prisma.sportSession.findMany({
      where: { date: { gte: since } },
      orderBy: { date: "desc" },
    });

    const byType: Record<string, { count: number; totalMin: number }> = {};
    for (const s of sessions) {
      if (!byType[s.sport]) byType[s.sport] = { count: 0, totalMin: 0 };
      byType[s.sport].count++;
      byType[s.sport].totalMin += s.durationMin;
    }

    const SPORT_COLORS: Record<string, string> = {
      Pickleball:         "oklch(0.72 0.24 145)",
      Squash:             "oklch(0.65 0.26 30)",
      Basketball:         "oklch(0.72 0.22 55)",
      Golf:               "oklch(0.62 0.22 255)",
      Tennis:             "oklch(0.68 0.24 335)",
      Cycling:            "oklch(0.65 0.26 30)",
      "Indoor cycling":   "oklch(0.70 0.22 20)",
      Swimming:           "oklch(0.62 0.22 220)",
      "Open water":       "oklch(0.60 0.20 240)",
      Yoga:               "oklch(0.68 0.20 300)",
      Hiking:             "oklch(0.66 0.18 120)",
      Walking:            "oklch(0.76 0.16 100)",
      Rowing:             "oklch(0.62 0.20 200)",
      Elliptical:         "oklch(0.68 0.22 280)",
      Cardio:             "oklch(0.65 0.26 15)",
      Soccer:             "oklch(0.72 0.22 145)",
      Volleyball:         "oklch(0.68 0.20 60)",
    };
    const FALLBACK_PALETTE = [
      "oklch(0.67 0.22 195)",
      "oklch(0.62 0.22 290)",
      "oklch(0.72 0.20 80)",
      "oklch(0.64 0.22 340)",
      "oklch(0.70 0.20 160)",
      "oklch(0.60 0.24 260)",
    ];
    let fallbackIdx = 0;

    const breakdown = Object.entries(byType)
      .sort(([, a], [, b]) => b.count - a.count)
      .map(([sport, stats]) => ({
        sport, count: stats.count, totalMin: stats.totalMin,
        color: SPORT_COLORS[sport] ?? FALLBACK_PALETTE[fallbackIdx++ % FALLBACK_PALETTE.length],
      }));

    return NextResponse.json({
      totalSessions: sessions.length,
      totalMin: sessions.reduce((s, x) => s + x.durationMin, 0),
      breakdown,
      recentSessions: sessions.slice(0, 12).map((s) => ({
        id: s.id,
        date: s.date.toISOString().slice(0, 10),
        sport: s.sport,
        durationMin: s.durationMin,
        intensity: s.intensity,
        score: s.score,
        notes: s.notes,
      })),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
