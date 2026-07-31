import { prisma } from "@/lib/prisma";

export interface PastPerformanceHint {
  category: string;
  avgRatio: number;
  sampleSize: number;
}

/**
 * 找出用户过去按类别的"预估耗时 vs 实际耗时"比例，喂给排程模型做校准。
 */
export async function getPastPerformanceHints(userId: string): Promise<PastPerformanceHint[]> {
  const tasks = await prisma.planTask.findMany({
    where: {
      plan: { userId },
      estimatedMins: { not: null },
      actualMins: { not: null },
      category: { not: null },
    },
    orderBy: { id: "desc" },
    take: 200,
  });

  const byCategory = new Map<string, { totalRatio: number; count: number }>();
  for (const task of tasks) {
    if (!task.category || !task.estimatedMins || !task.actualMins) continue;
    const ratio = task.actualMins / task.estimatedMins;
    const entry = byCategory.get(task.category) ?? { totalRatio: 0, count: 0 };
    entry.totalRatio += ratio;
    entry.count += 1;
    byCategory.set(task.category, entry);
  }

  return Array.from(byCategory.entries()).map(([category, { totalRatio, count }]) => ({
    category,
    avgRatio: totalRatio / count,
    sampleSize: count,
  }));
}

export function formatPerformanceHints(hints: PastPerformanceHint[]): string {
  if (hints.length === 0) return "暂无历史数据。";
  return hints
    .map((h) => {
      const pct = Math.round((h.avgRatio - 1) * 100);
      const direction = pct > 5 ? `平均多花 ${pct}%` : pct < -5 ? `平均少花 ${-pct}%` : "基本符合预估";
      return `- ${h.category}：${direction}时间（基于 ${h.sampleSize} 次记录）`;
    })
    .join("\n");
}
