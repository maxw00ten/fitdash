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

    const records = await prisma.sleep.findMany({
      where: { date: { gte: since } },
      orderBy: { date: "desc" },
    });
    const allRecords = await prisma.sleep.findMany({ orderBy: { date: "desc" } });

    const withData = records.filter((r) => r.totalMin && r.totalMin > 0);
    const avgTotal = withData.length ? withData.reduce((s, r) => s + (r.totalMin ?? 0), 0) / withData.length : null;
    const avgDeep  = withData.filter((r) => r.deepMin).length
      ? withData.reduce((s, r) => s + (r.deepMin ?? 0), 0) / withData.filter((r) => r.deepMin).length
      : null;
    const avgRem   = withData.filter((r) => r.remMin).length
      ? withData.reduce((s, r) => s + (r.remMin ?? 0), 0) / withData.filter((r) => r.remMin).length
      : null;
    const best = withData.reduce<number | null>((b, r) => r.totalMin && (!b || r.totalMin > b) ? r.totalMin : b, null);

    // Weekly avg trend for chart
    const weeklyMap: Record<string, { total: number; count: number }> = {};
    for (const r of records) {
      if (!r.totalMin) continue;
      const d = r.date;
      const day = d.getDay() === 0 ? 7 : d.getDay();
      const mon = new Date(d);
      mon.setDate(d.getDate() - day + 1);
      const key = mon.toISOString().slice(0, 10);
      if (!weeklyMap[key]) weeklyMap[key] = { total: 0, count: 0 };
      weeklyMap[key].total += r.totalMin;
      weeklyMap[key].count++;
    }
    const weeklyAvg = Object.entries(weeklyMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, { total, count }]) => ({
        label: shortDate(date),
        value: +(total / count / 60).toFixed(2),
      }));

    return NextResponse.json({
      totalNights: allRecords.filter((r) => r.totalMin && r.totalMin > 0).length,
      avgTotalHr: avgTotal ? +(avgTotal / 60).toFixed(2) : null,
      avgDeepHr: avgDeep ? +(avgDeep / 60).toFixed(2) : null,
      avgRemHr: avgRem ? +(avgRem / 60).toFixed(2) : null,
      bestNightHr: best ? +(best / 60).toFixed(2) : null,
      weeklyAvg,
      recent: records.slice(0, 30).map((r) => ({
        id: r.id,
        date: r.date.toISOString().slice(0, 10),
        totalHr: r.totalMin ? +(r.totalMin / 60).toFixed(2) : null,
        deepHr: r.deepMin ? +(r.deepMin / 60).toFixed(2) : null,
        lightHr: r.lightMin ? +(r.lightMin / 60).toFixed(2) : null,
        remHr: r.remMin ? +(r.remMin / 60).toFixed(2) : null,
      })),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

function shortDate(iso: string) {
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const m = parseInt(iso.split("-")[1]) - 1;
  return `${months[m]} ${parseInt(iso.split("-")[2])}`;
}
