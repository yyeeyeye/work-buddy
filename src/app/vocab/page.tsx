"use client";

import { useEffect, useState } from "react";

interface VocabCard {
  id: string;
  term: string;
  partOfSpeech: string | null;
  meaningCn: string;
  exampleSentence: string | null;
}

export default function VocabReviewPage() {
  const [cards, setCards] = useState<VocabCard[]>([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/vocab/due")
      .then((res) => res.json())
      .then((data) => setCards(data.cards ?? []))
      .finally(() => setLoading(false));
  }, []);

  const current = cards[index];

  async function rate(rating: "forgotten" | "vague" | "remembered") {
    if (!current) return;
    await fetch("/api/vocab/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId: current.id, rating }),
    });
    setRevealed(false);
    setIndex((i) => i + 1);
  }

  if (loading) return <div className="p-8">加载中…</div>;

  if (!current) {
    return (
      <div className="p-8">
        <h1 className="text-xl font-semibold">今天的抽查完成了 🎉</h1>
        <p className="mt-2 text-gray-500">没有更多到期的单词了。</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 px-6">
      <p className="text-sm text-gray-400">
        剩余 {cards.length - index} / {cards.length}
      </p>
      <div className="w-full rounded-lg border p-8 text-center">
        <p className="text-3xl font-semibold">{current.term}</p>
        {revealed && (
          <div className="mt-4 space-y-2 text-gray-600">
            {current.partOfSpeech && (
              <p className="text-sm italic">{current.partOfSpeech}</p>
            )}
            <p className="text-lg">{current.meaningCn}</p>
            {current.exampleSentence && (
              <p className="text-sm text-gray-400">{current.exampleSentence}</p>
            )}
          </div>
        )}
      </div>

      {!revealed ? (
        <button
          onClick={() => setRevealed(true)}
          className="w-full rounded bg-black px-4 py-3 text-white"
        >
          显示释义
        </button>
      ) : (
        <div className="grid w-full grid-cols-3 gap-2">
          <button
            onClick={() => rate("forgotten")}
            className="rounded bg-red-500 px-4 py-3 text-white"
          >
            没记住
          </button>
          <button
            onClick={() => rate("vague")}
            className="rounded bg-yellow-500 px-4 py-3 text-white"
          >
            模糊
          </button>
          <button
            onClick={() => rate("remembered")}
            className="rounded bg-green-600 px-4 py-3 text-white"
          >
            记住了
          </button>
        </div>
      )}
    </div>
  );
}
