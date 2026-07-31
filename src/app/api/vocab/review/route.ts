import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { scheduleNextReview, type ReviewRating } from "@/lib/srs";

const reviewSchema = z.object({
  cardId: z.string(),
  rating: z.enum(["forgotten", "vague", "remembered"]),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const parsed = reviewSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { cardId, rating } = parsed.data;

  const card = await prisma.vocabCard.findUnique({ where: { id: cardId } });
  if (!card || card.userId !== session.user.id) {
    return NextResponse.json({ error: "未找到这张卡片" }, { status: 404 });
  }

  const result = scheduleNextReview(
    {
      easeFactor: card.easeFactor,
      intervalDays: card.intervalDays,
      repetitions: card.repetitions,
    },
    rating as ReviewRating
  );

  const [updated] = await prisma.$transaction([
    prisma.vocabCard.update({
      where: { id: cardId },
      data: {
        easeFactor: result.easeFactor,
        intervalDays: result.intervalDays,
        repetitions: result.repetitions,
        dueAt: result.dueAt,
        memoryStrength: result.memoryStrength,
        lastReviewedAt: new Date(),
      },
    }),
    prisma.reviewLog.create({
      data: { cardId, rating },
    }),
  ]);

  return NextResponse.json({ card: updated });
}
