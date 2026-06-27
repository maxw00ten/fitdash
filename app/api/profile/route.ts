import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const profile = await prisma.userProfile.findFirst();
    const recentBw = await prisma.bodyweight.findMany({ orderBy: { date: "desc" }, take: 12 });
    return NextResponse.json({ profile: profile ?? null, bodyweights: recentBw.reverse().map((b) => ({ date: b.date.toISOString().slice(0, 10), weightLb: b.weightLb })) });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const { displayName, heightIn, weightLb, vo2Max, restingHr, trainingGoals, preferredSplit, daysPerWeek } = body;

    const existing = await prisma.userProfile.findFirst();
    const data = {
      displayName: displayName ?? "",
      heightIn: heightIn ? parseFloat(heightIn) : null,
      weightLb: weightLb ? parseFloat(weightLb) : null,
      vo2Max: vo2Max ? parseFloat(vo2Max) : null,
      restingHr: restingHr ? parseInt(restingHr) : null,
      trainingGoals: JSON.stringify(trainingGoals ?? []),
      preferredSplit: preferredSplit ?? null,
      daysPerWeek: parseInt(daysPerWeek ?? "4"),
    };

    let profile;
    if (existing) {
      profile = await prisma.userProfile.update({ where: { id: existing.id }, data });
    } else {
      profile = await prisma.userProfile.create({ data });
    }

    // Log bodyweight if provided
    if (weightLb) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      await prisma.bodyweight.upsert({
        where: { date: today },
        update: { weightLb: parseFloat(weightLb) },
        create: { date: today, weightLb: parseFloat(weightLb) },
      });
    }

    return NextResponse.json(profile);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
