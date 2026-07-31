import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const plan = await prisma.dailyPlan.findUnique({
    where: { userId_date: { userId: session.user.id, date: today } },
    include: { tasks: { orderBy: { sortOrder: "asc" } }, reflection: true },
  });

  return NextResponse.json({ plan });
}
