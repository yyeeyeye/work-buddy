import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { anthropic, DEFAULT_MODEL } from "@/lib/anthropic";
import { PDFParse } from "pdf-parse";

const extractVocabTool = {
  name: "extract_vocab",
  description: "Record structured vocabulary entries extracted from a word-list document.",
  input_schema: {
    type: "object" as const,
    properties: {
      deck_name: { type: "string", description: "A short name for this word list, e.g. 'Day1 课堂单词笔记'" },
      day_tag: { type: "string", description: "Course day label if present, e.g. 'Day1'. Empty string if none." },
      source_tag: { type: "string", description: "Where the words come from if noted, e.g. '语法+完形+阅读'. Empty string if none." },
      entries: {
        type: "array",
        items: {
          type: "object",
          properties: {
            term: { type: "string", description: "The English word or phrase" },
            part_of_speech: { type: "string", description: "e.g. 'n.', 'v.', 'adj.'. Empty string for phrases with no POS marker." },
            meaning_cn: { type: "string", description: "The Chinese meaning" },
            example_sentence: { type: "string", description: "An example sentence if present in the source, otherwise a short natural one you generate" },
          },
          required: ["term", "meaning_cn"],
        },
      },
    },
    required: ["entries"],
  },
};

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "缺少文件" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const parser = new PDFParse({ data: buffer });
  const { text } = await parser.getText();

  const message = await anthropic.messages.create({
    model: DEFAULT_MODEL,
    max_tokens: 8000,
    tools: [extractVocabTool],
    tool_choice: { type: "tool", name: "extract_vocab" },
    messages: [
      {
        role: "user",
        content: `从下面的单词表文本中提取结构化词汇条目。文本是从 PDF 提取的，原始版式可能是多栏，行序可能被打乱，请依靠内容本身（编号、词性缩写、中英文配对）重新组织，而不是照抄行顺序。\n\n${text}`,
      },
    ],
  });

  const toolUse = message.content.find((b) => b.type === "tool_use");
  if (!toolUse || toolUse.type !== "tool_use") {
    return NextResponse.json({ error: "解析失败" }, { status: 502 });
  }

  const parsed = toolUse.input as {
    deck_name?: string;
    day_tag?: string;
    source_tag?: string;
    entries: { term: string; part_of_speech?: string; meaning_cn: string; example_sentence?: string }[];
  };

  const deck = await prisma.vocabDeck.create({
    data: {
      userId: session.user.id,
      name: parsed.deck_name || file.name,
      dayTag: parsed.day_tag || null,
      sourceTag: parsed.source_tag || null,
    },
  });

  let created = 0;
  for (const entry of parsed.entries) {
    await prisma.vocabCard.upsert({
      where: { userId_term: { userId: session.user.id, term: entry.term } },
      update: { deckId: deck.id },
      create: {
        userId: session.user.id,
        deckId: deck.id,
        term: entry.term,
        partOfSpeech: entry.part_of_speech || null,
        meaningCn: entry.meaning_cn,
        exampleSentence: entry.example_sentence || null,
      },
    });
    created += 1;
  }

  return NextResponse.json({ deckId: deck.id, count: created });
}
