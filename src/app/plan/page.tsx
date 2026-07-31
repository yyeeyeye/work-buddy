"use client";

import { useState } from "react";

interface PlanTask {
  id: string;
  title: string;
  category: string | null;
  startTime: string;
  endTime: string;
  estimatedMins: number | null;
  status: string;
}

interface Plan {
  id: string;
  tasks: PlanTask[];
}

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
}

export default function PlanPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [availableFrom, setAvailableFrom] = useState("09:00");
  const [availableTo, setAvailableTo] = useState("21:00");
  const [wants, setWants] = useState("");
  const [courseCount, setCourseCount] = useState(2);
  const [vocabCount, setVocabCount] = useState(30);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [taskStatus, setTaskStatus] = useState<Record<string, "done" | "partial" | "skipped">>({});
  const [reflectNote, setReflectNote] = useState("");
  const [reflectSaved, setReflectSaved] = useState(false);

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setReflectSaved(false);
    const res = await fetch("/api/plan/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: today,
        availableFrom,
        availableTo,
        wants,
        courseCount,
        vocabCount,
        notes,
      }),
    });
    setLoading(false);
    if (res.ok) {
      const data = await res.json();
      setPlan(data.plan);
    }
  }

  async function submitReflection() {
    if (!plan) return;
    const tasks = plan.tasks.map((t) => ({
      taskId: t.id,
      status: taskStatus[t.id] ?? "done",
    }));
    const res = await fetch("/api/plan/reflect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: plan.id, tasks, overallNote: reflectNote }),
    });
    if (res.ok) setReflectSaved(true);
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 px-6 py-10">
      <h1 className="text-2xl font-semibold">今日 AI 排程</h1>

      <form onSubmit={generate} className="flex flex-col gap-3 rounded border p-4">
        <div className="flex gap-3">
          <label className="flex-1 text-sm">
            开始时间
            <input type="time" value={availableFrom} onChange={(e) => setAvailableFrom(e.target.value)} className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="flex-1 text-sm">
            结束时间
            <input type="time" value={availableTo} onChange={(e) => setAvailableTo(e.target.value)} className="mt-1 w-full rounded border px-2 py-1" />
          </label>
        </div>
        <div className="flex gap-3">
          <label className="flex-1 text-sm">
            今天几节课
            <input type="number" min={0} value={courseCount} onChange={(e) => setCourseCount(Number(e.target.value))} className="mt-1 w-full rounded border px-2 py-1" />
          </label>
          <label className="flex-1 text-sm">
            背多少单词
            <input type="number" min={0} value={vocabCount} onChange={(e) => setVocabCount(Number(e.target.value))} className="mt-1 w-full rounded border px-2 py-1" />
          </label>
        </div>
        <label className="text-sm">
          想做的其他事情
          <input value={wants} onChange={(e) => setWants(e.target.value)} placeholder="比如：下午想出去玩一趟" className="mt-1 w-full rounded border px-2 py-1" />
        </label>
        <label className="text-sm">
          补充说明
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded border px-2 py-1" />
        </label>
        <button type="submit" disabled={loading} className="rounded bg-black px-3 py-2 text-white disabled:opacity-50">
          {loading ? "生成中…" : "生成今日日程"}
        </button>
      </form>

      {plan && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">日程安排</h2>
          <ul className="flex flex-col gap-2">
            {plan.tasks.map((t) => (
              <li key={t.id} className="rounded border p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{t.title}</p>
                    <p className="text-sm text-gray-500">
                      {timeLabel(t.startTime)} - {timeLabel(t.endTime)} · {t.category}
                    </p>
                  </div>
                  <select
                    value={taskStatus[t.id] ?? "done"}
                    onChange={(e) =>
                      setTaskStatus((s) => ({ ...s, [t.id]: e.target.value as "done" | "partial" | "skipped" }))
                    }
                    className="rounded border px-2 py-1 text-sm"
                  >
                    <option value="done">完成</option>
                    <option value="partial">部分完成</option>
                    <option value="skipped">跳过</option>
                  </select>
                </div>
              </li>
            ))}
          </ul>

          <div className="rounded border p-3">
            <label className="text-sm">
              今天整体复盘（有没有比预期费劲/费时？）
              <textarea
                value={reflectNote}
                onChange={(e) => setReflectNote(e.target.value)}
                className="mt-1 w-full rounded border px-2 py-1"
                rows={3}
              />
            </label>
            <button onClick={submitReflection} className="mt-2 rounded bg-black px-3 py-2 text-sm text-white">
              提交复盘
            </button>
            {reflectSaved && <p className="mt-2 text-sm text-green-700">已保存，会影响之后的排程。</p>}
          </div>
        </div>
      )}
    </div>
  );
}
