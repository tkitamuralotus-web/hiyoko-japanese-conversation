import { NextResponse } from "next/server";
import questionsData from "@/data/generated/questions.json";
import { buildHiyokoSystemPrompt } from "@/lib/prompts/hiyoko";

type ChatMode = "conversation" | "shadowing";
type MessageRole = "assistant" | "user";

type ChatMessage = {
  role: MessageRole;
  text: string;
};

type ChatRequest = {
  message: string;
  mode: ChatMode;
  messages?: ChatMessage[];
};

const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_CHARACTERS = 100000;
const MAX_CONTEXT_MESSAGES = 20;
const MAX_CONTEXT_CHARACTERS = 12000;
const questionPool = questionsData.lessons.flatMap((lesson) => lesson.questions);
const MAX_CONVERSATION_MESSAGES = questionPool.length * 2 + 2;
const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";
  
  function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isChatMessage(value: unknown): value is ChatMessage {
  if (!isRecord(value)) return false;

  return (
    (value.role === "assistant" || value.role === "user") &&
    typeof value.text === "string" &&
    value.text.trim().length > 0 &&
    value.text.length <= MAX_MESSAGE_LENGTH
  );
}

function isChatMessages(value: unknown): value is ChatMessage[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > MAX_CONVERSATION_MESSAGES
  ) {
    return false;
  }

  let characterCount = 0;
  for (const message of value as unknown[]) {
    if (!isChatMessage(message)) return false;
    characterCount += message.text.length;
    if (characterCount > MAX_HISTORY_CHARACTERS) return false;
  }
  return true;
}

function parseChatRequest(value: unknown): ChatRequest | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const request = value as Record<string, unknown>;
  if (
    typeof request.message !== "string" ||
    request.message.trim().length === 0 ||
    request.message.length > MAX_MESSAGE_LENGTH ||
    (request.mode !== "conversation" && request.mode !== "shadowing")
  ) {
    return null;
  }

  let messages: ChatMessage[] | undefined;
  if (request.messages !== undefined) {
    if (!isChatMessages(request.messages)) return null;
    messages = request.messages;
    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role !== "user" || lastMessage.text !== request.message) {
      return null;
    }
  }

  return {
    message: request.message,
    mode: request.mode,
    messages,
  };
}

function getContextMessages(request: ChatRequest): ChatMessage[] {
  const history = request.messages ?? [{ role: "user", text: request.message }];
  const context: ChatMessage[] = [];
  let characterCount = 0;

  for (let index = history.length - 1; index >= 0; index -= 1) {
    const message = history[index];
    if (
      context.length >= MAX_CONTEXT_MESSAGES ||
      characterCount + message.text.length > MAX_CONTEXT_CHARACTERS
    ) {
      break;
    }
    context.unshift(message);
    characterCount += message.text.length;
  }

  return context;
}

function firstQuestionSentence(text: string): string {
  const end = text.search(/[?？。]/u);
  return end < 0 ? text.trim() : text.slice(0, end + 1).trim();
}

function normalizeText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\s?？。!！、,，.．]/gu, "")
    .toLowerCase();
}

function normalizeQuestion(text: string): string {
  return normalizeText(firstQuestionSentence(text));
}

function selectNextQuestion(messages: ChatMessage[]): string | null {
  const assistantMessages = messages
    .filter((message) => message.role === "assistant")
    .map((message) => normalizeText(message.text));

  const nextQuestion = questionPool.find((question) => {
    const key = normalizeQuestion(question.text);
    return (
      key.length > 0 &&
      !assistantMessages.some((message) => message.includes(key))
    );
  });

  return nextQuestion ? firstQuestionSentence(nextQuestion.text) : null;
}

type GeminiFeedback = {
  isCorrect: boolean;
  feedback: string;
};

function extractFeedback(value: unknown): GeminiFeedback | null {
  if (!isRecord(value) || !Array.isArray(value.candidates)) return null;

  const candidate = value.candidates[0];
  if (!isRecord(candidate) || !isRecord(candidate.content)) return null;
  const parts = candidate.content.parts;
  if (!Array.isArray(parts)) return null;

  const responseText = parts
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
      typeof parsed.isCorrect !== "boolean" ||
      typeof parsed.feedback !== "string"
    ) {
      return null;
    }
    return { isCorrect: parsed.isCorrect, feedback: parsed.feedback };
  } catch {
    return null;
  }
}

function limitFeedback(feedback: GeminiFeedback): string {
  let text = feedback.feedback.trim().split(/\r?\n/u, 1)[0].trim();
  const questionEnd = text.search(/[?？]/u);
  if (questionEnd >= 0) text = text.slice(0, questionEnd).trim();

  const sentenceEnd = text.search(/[。.!！]/u);
  if (sentenceEnd >= 0) text = text.slice(0, sentenceEnd + 1).trim();
  text = Array.from(text).slice(0, 160).join("");

  const praisePattern =
    /いいですね|すばらしい|素晴らしい|よくできました|正解です|đúng rồi|giỏi|rất tốt|tốt lắm|xuất sắc|\b(?:good job|great job|well done|excellent|nice work)\b/iu;
  if (/[\u3040-\u30ff\u3400-\u9fff]/u.test(text)) return "";
  if (!feedback.isCorrect && praisePattern.test(text)) return "";

  return text;
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON形式のリクエストが必要です。" }, { status: 400 });
  }

  const chatRequest = parseChatRequest(payload);
  if (!chatRequest) {
    return NextResponse.json(
      {
        error:
          'message（1〜2000文字）とmode（"conversation"または"shadowing"）を指定してください。messagesを送る場合は、最新のuserメッセージを含む会話履歴を指定してください。',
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

  const allMessages = chatRequest.messages ?? [
    { role: "user" as const, text: chatRequest.message },
  ];
  const history = getContextMessages(chatRequest);
  const nextQuestion =
    chatRequest.mode === "conversation"
      ? selectNextQuestion(allMessages)
      : null;
  let geminiResponse: Response;
  try {
    geminiResponse = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildHiyokoSystemPrompt(chatRequest.mode) }],
        },
        contents: history.map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.text }],
        })),
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 256,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              isCorrect: { type: "BOOLEAN" },
              feedback: { type: "STRING" },
            },
            required: ["isCorrect", "feedback"],
            propertyOrdering: ["isCorrect", "feedback"],
          },
        },
      }),
      signal: AbortSignal.timeout(30000),
    });
  } catch (error) {
    console.error("Gemini API request failed.", error);
    return NextResponse.json(
      { error: "Geminiに接続できませんでした。時間をおいてもう一度お試しください。" },
      { status: 502 },
    );
  }

  if (!geminiResponse.ok) {
    console.error("Gemini API returned a non-success status.", geminiResponse.status);
    return NextResponse.json(
      { error: "Geminiから応答を取得できませんでした。設定を確認してください。" },
      { status: 502 },
    );
  }

  let geminiResult: unknown;
  try {
    geminiResult = await geminiResponse.json();
  } catch (error) {
    console.error("Gemini API returned invalid JSON.", error);
    return NextResponse.json(
      { error: "Geminiから有効な応答を取得できませんでした。" },
      { status: 502 },
    );
  }

  const feedback = extractFeedback(geminiResult);
  if (!feedback) {
    console.error("Gemini API response did not contain valid feedback JSON.");
    return NextResponse.json(
      { error: "Geminiから有効な会話応答を取得できませんでした。" },
      { status: 502 },
    );
  }

  const safeFeedback = limitFeedback(feedback);
  const reply = [safeFeedback, nextQuestion].filter(Boolean).join("\n");
  if (!reply) {
    return NextResponse.json(
      { error: "出題できる未使用の質問がなく、応答を生成できませんでした。" },
      { status: 502 },
    );
  }

  return NextResponse.json({ reply });
}
