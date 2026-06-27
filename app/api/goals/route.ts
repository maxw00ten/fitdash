import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const status = req.nextUrl.searchParams.get("status") ?? "active";
    const where = status === "all" ? {} : { status: status as "active" | "completed" | "abandoned" };
    const goals = await prisma.goal.findMany({ where, orderBy: { createdAt: "desc" } });
    return NextResponse.json({
      goals: goals.map((g) => ({
        id: g.id,
        description: g.description,
        target_metric: g.targetMetric,
        target_value: g.targetValue,
        target_date: g.targetDate?.toISOString().slice(0, 10) ?? null,
        status: g.status,
      })),
      count: goals.length,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { description, targetMetric, targetValue, targetDate } = await req.json();
    if (!description) return NextResponse.json({ error: "description required" }, { status: 400 });
    const goal = await prisma.goal.create({
      data: {
        description,
        targetMetric: targetMetric ?? null,
        targetValue: targetValue ?? null,
        targetDate: targetDate ? new Date(targetDate) : null,
        status: "active",
      },
    });
    return NextResponse.json({ id: goal.id });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
