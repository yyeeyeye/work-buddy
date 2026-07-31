import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [plan, dueCount] = await Promise.all([
    prisma.dailyPlan.findUnique({
      where: { userId_date: { userId: session.user.id, date: today } },
      include: { tasks: { orderBy: { sortOrder: "asc" } } },
    }),
    prisma.vocabCard.count({
      where: { userId: session.user.id, dueAt: { lte: new Date() } },
    }),
  ]);

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 px-6 py-10">
      <h1 className="text-2xl font-semibold">今日概览</h1>

      <div className="rounded border p-4">
        <div className="flex items-center justify-between">
          <p>今天待复习单词</p>
          <p className="text-xl font-semibold">{dueCount}</p>
        </div>
        <Link href="/vocab" className="mt-2 inline-block text-sm underline">
          去抽查 →
        </Link>
      </div>

      <div className="rounded border p-4">
        <p className="mb-2 font-medium">今日日程</p>
        {plan ? (
          <ul className="flex flex-col gap-1 text-sm">
            {plan.tasks.map((t) => (
              <li key={t.id} className="flex justify-between">
                <span>{t.title}</span>
                <span className="text-gray-500">{t.status}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-gray-500">今天还没有生成日程。</p>
        )}
        <Link href="/plan" className="mt-2 inline-block text-sm underline">
          {plan ? "查看/复盘 →" : "生成今日日程 →"}
        </Link>
      </div>
    </div>
  );
}
