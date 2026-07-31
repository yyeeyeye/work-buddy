export type ReviewRating = "forgotten" | "vague" | "remembered";

export interface SrsState {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
}

export interface SrsResult extends SrsState {
  dueAt: Date;
  memoryStrength: number;
}

const RATING_QUALITY: Record<ReviewRating, number> = {
  forgotten: 2,
  vague: 3,
  remembered: 5,
};

/**
 * SM-2 风格的间隔重复调度（墨墨/Anki 同源算法）。
 * quality < 3 视为"没记住"，重置连续正确次数，明天重来。
 */
export function scheduleNextReview(state: SrsState, rating: ReviewRating): SrsResult {
  const quality = RATING_QUALITY[rating];

  let { easeFactor, intervalDays, repetitions } = state;

  easeFactor = Math.max(
    1.3,
    easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
  );

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 6;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
    }
    repetitions += 1;
  }

  const dueAt = new Date();
  dueAt.setDate(dueAt.getDate() + intervalDays);

  // 展示用的记忆值：区间越长、连续正确次数越多，记忆值越接近 1
  const memoryStrength = Math.min(1, intervalDays / 21) * 0.6 + Math.min(1, repetitions / 8) * 0.4;

  return { easeFactor, intervalDays, repetitions, dueAt, memoryStrength };
}

/**
 * 估算"此刻"的保持率（艾宾浩斯遗忘曲线近似），用于抽查队列排序/展示。
 * 距离上次复习越久、原定间隔越短，估算保持率下降越快。
 */
export function estimateCurrentRetention(
  lastReviewedAt: Date | null,
  intervalDays: number
): number {
  if (!lastReviewedAt) return 0;
  const daysSince = (Date.now() - lastReviewedAt.getTime()) / (1000 * 60 * 60 * 24);
  const stability = Math.max(1, intervalDays);
  return Math.exp(-daysSince / stability);
}
