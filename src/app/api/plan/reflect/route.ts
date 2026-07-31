import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const reflectSchema = z.object({
  planId: z.string(),
  tasks: z.array(
    z.object({
      taskId: z.string(),
      status: z.enum(["done", "partial", "skipped"]),
      actualMins: z.number().int().min(0).optional(),
    })
  ),
  overallNote: z.string().optional(),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const parsed = reflectSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { planId, tasks, overallNote } = parsed.data;

  const plan = await prisma.dailyPlan.findUnique({ where: { id: planId } });
  if (!plan || plan.userId !== session.user.id) {
    return NextResponse.json({ error: "未找到日程" }, { status: 404 });
  }

  await prisma.$transaction([
    ...tasks.map((t) =>
      prisma.planTask.update({
        where: { id: t.taskId },
        data: { status: t.status, actualMins: t.actualMins },
      })
    ),
    prisma.dailyReflection.upsert({
      where: { planId },
      update: { overallNote },
      create: { planId, overallNote },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
