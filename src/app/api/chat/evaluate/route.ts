import { NextResponse } from "next/server";

type ConversationMessage = {
  role: "assistant" | "user";
  text: string;
};

type ConversationScores = {
  grammarScore: number;
  vocabularyScore: number;
  naturalScore: number;
  conversationScore: number;
};

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";
const MAX_MESSAGES = 400;
const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_CHARACTERS = 100000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseMessages(value: unknown): ConversationMessage[] | null {
  if (!Array.isArray(value) || value.length < 2 || value.length > MAX_MESSAGES) {
    return null;
  }

  const messages: ConversationMessage[] = [];
  let totalCharacters = 0;
  let hasUserMessage = false;
  let hasAssistantMessage = false;

  for (const item of value) {
    if (
      !isRecord(item) ||
      (item.role !== "assistant" && item.role !== "user") ||
      typeof item.text !== "string" ||
      item.text.trim().length === 0 ||
      item.text.length > MAX_MESSAGE_LENGTH
    ) {
      return null;
    }

    totalCharacters += item.text.length;
    if (totalCharacters > MAX_HISTORY_CHARACTERS) return null;
    hasUserMessage ||= item.role === "user";
    hasAssistantMessage ||= item.role === "assistant";
    messages.push({ role: item.role, text: item.text });
  }

  return hasUserMessage && hasAssistantMessage ? messages : null;
}

function isScore(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 100
  );
}

function extractScores(value: unknown): ConversationScores | null {
  if (!isRecord(value) || !Array.isArray(value.candidates)) return null;

  const candidate = value.candidates[0];
  if (!isRecord(candidate) || !isRecord(candidate.content)) return null;
  if (!Array.isArray(candidate.content.parts)) return null;

  const responseText = candidate.content.parts
    .map((part: unknown) =>
      isRecord(part) && typeof part.text === "string" ? part.text : "",
    )
    .join("")
    .trim();

  if (!responseText) return null;

  try {
    const parsed: unknown = JSON.parse(responseText);
    if (
      !isRecord(parsed) ||
      !isScore(parsed.grammarScore) ||
      !isScore(parsed.vocabularyScore) ||
      !isScore(parsed.naturalScore) ||
      !isScore(parsed.conversationScore)
    ) {
      return null;
    }

    return {
      grammarScore: parsed.grammarScore,
      vocabularyScore: parsed.vocabularyScore,
      naturalScore: parsed.naturalScore,
      conversationScore: parsed.conversationScore,
    };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "JSON形式のリクエストが必要です。" },
      { status: 400 },
    );
  }

  const messages =
    isRecord(payload) ? parseMessages(payload.messages) : null;
  if (!messages) {
    return NextResponse.json(
      {
        error:
          "採点する会話履歴を指定してください。各メッセージは2,000文字以内にしてください。",
      },
      { status: 400 },
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "サーバーの環境変数GEMINI_API_KEYを設定してください。" },
      { status: 503 },
    );
  }

  const transcript = messages
    .map(
      (message) =>
        `${message.role === "assistant" ? "先生" : "学習者"}: ${message.text}`,
    )
    .join("\n");
  const evaluationPrompt = `あなたは日本語会話の採点者です。会話の学習者（user）の発話を評価し、grammarScore, vocabularyScore, naturalScore, conversationScoreをそれぞれ0〜100の整数で返してください。正しい短い日本語の回答を0点にしないでください。会話: ${transcript} JSONのみ。`;

  let geminiResponse: Response;
  try {
    geminiResponse = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: evaluationPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      }),
      signal: AbortSignal.timeout(60000),
    });
  } catch (error) {
    console.error("Gemini conversation evaluation request failed.", error);
    return NextResponse.json(
      { error: "Geminiに接続できませんでした。時間をおいてもう一度お試しください。" },
      { status: 502 },
    );
  }

  if (!geminiResponse.ok) {
    console.error(
      "Gemini conversation evaluation returned a non-success status.",
      geminiResponse.status,
    );
    return NextResponse.json(
      { error: "Geminiから評価結果を取得できませんでした。設定を確認してください。" },
      { status: 502 },
    );
  }

  let geminiResult: unknown;
  try {
    geminiResult = await geminiResponse.json();
  } catch (error) {
    console.error("Gemini evaluation returned invalid JSON.", error);
    return NextResponse.json(
      { error: "Geminiから有効な評価結果を取得できませんでした。" },
      { status: 502 },
    );
  }

  const scores = extractScores(geminiResult);
  if (!scores) {
    console.error("Gemini evaluation response did not contain valid score JSON.");
    return NextResponse.json(
      { error: "Geminiから有効な評価結果を取得できませんでした。" },
      { status: 502 },
    );
  }

  const totalScore = Math.round(
    (scores.grammarScore +
      scores.vocabularyScore +
      scores.naturalScore +
      scores.conversationScore) /
      4,
  );

  return NextResponse.json({ totalScore, ...scores });
}
