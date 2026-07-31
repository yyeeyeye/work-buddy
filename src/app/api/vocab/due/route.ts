import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const cards = await prisma.vocabCard.findMany({
    where: { userId: session.user.id, dueAt: { lte: new Date() } },
    orderBy: { dueAt: "asc" },
    take: 20,
  });

  return NextResponse.json({ cards });
}
