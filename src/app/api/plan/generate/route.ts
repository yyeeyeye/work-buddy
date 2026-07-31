import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { anthropic, DEFAULT_MODEL } from "@/lib/anthropic";
import { getPastPerformanceHints, formatPerformanceHints } from "@/lib/plan";

const generateSchema = z.object({
  date: z.string(), // "YYYY-MM-DD"
  availableFrom: z.string(), // "HH:MM"
  availableTo: z.string(),
  wants: z.string().optional(),
  courseCount: z.number().int().min(0).default(0),
  vocabCount: z.number().int().min(0).default(0),
  notes: z.string().optional(),
});

const createPlanTool = {
  name: "create_plan",
  description: "Record a day's schedule as an ordered list of tasks.",
  input_schema: {
    type: "object" as const,
    properties: {
      tasks: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string" },
            category: { type: "string", description: "e.g. '课程', '背单词', '自由活动', '休息'" },
            start_time: { type: "string", description: "HH:MM 24-hour" },
            end_time: { type: "string", description: "HH:MM 24-hour" },
            estimated_mins: { type: "integer" },
          },
          required: ["title", "category", "start_time", "end_time", "estimated_mins"],
        },
      },
    },
    required: ["tasks"],
  },
};

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const parsed = generateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const input = parsed.data;
  const userId = session.user.id;

  const hints = await getPastPerformanceHints(userId);

  const message = await anthropic.messages.create({
    model: DEFAULT_MODEL,
    max_tokens: 4000,
    tools: [createPlanTool],
    tool_choice: { type: "tool", name: "create_plan" },
    messages: [
      {
        role: "user",
        content: `帮我安排 ${input.date} 这一天的日程。

可用时间段：${input.availableFrom} - ${input.availableTo}
今天要完成的任务量：${input.courseCount} 节课，背 ${input.vocabCount} 个单词
用户想做的其他事情：${input.wants || "无特别安排"}
补充说明：${input.notes || "无"}

用户过去的任务耗时表现（用于校准预估时长）：
${formatPerformanceHints(hints)}

请给出一份合理、有先后顺序、时间不冲突的日程安排，把任务量和用户想做的事都安排进可用时间段内，参考历史表现调整每类任务的预估耗时。`,
      },
    ],
  });

  const toolUse = message.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    return NextResponse.json({ error: "生成失败" }, { status: 502 });
  }

  const result = toolUse.input as {
    tasks: { title: string; category: string; start_time: string; end_time: string; estimated_mins: number }[];
  };

  const planDate = new Date(`${input.date}T00:00:00`);

  const plan = await prisma.dailyPlan.upsert({
    where: { userId_date: { userId, date: planDate } },
    update: { constraints: JSON.stringify(input), tasks: { deleteMany: {} } },
    create: { userId, date: planDate, constraints: JSON.stringify(input) },
  });

  const toDateTime = (hhmm: string) => new Date(`${input.date}T${hhmm}:00`);

  await prisma.planTask.createMany({
    data: result.tasks.map((t, i) => ({
      planId: plan.id,
      title: t.title,
      category: t.category,
      startTime: toDateTime(t.start_time),
      endTime: toDateTime(t.end_time),
      estimatedMins: t.estimated_mins,
      sortOrder: i,
    })),
  });

  const fullPlan = await prisma.dailyPlan.findUnique({
    where: { id: plan.id },
    include: { tasks: { orderBy: { sortOrder: "asc" } } },
  });

  return NextResponse.json({ plan: fullPlan });
}
