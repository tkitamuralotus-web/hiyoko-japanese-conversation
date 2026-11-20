import grammarData from "@/data/generated/grammar.json";
import questionsData from "@/data/generated/questions.json";
import vocabularyData from "@/data/generated/vocabulary.json";

type HiyokoMode = "conversation" | "shadowing";

export function buildHiyokoSystemPrompt(mode: HiyokoMode = "conversation"): string {
  const grammar = grammarData.lessons
    .map(
      (lesson) =>
        `第${lesson.lesson}課:\n${lesson.grammar
          .map(({ pattern }) => `- ${pattern}`)
          .join("\n")}`,
    )
    .join("\n");
  const vocabulary = vocabularyData.lessons
    .map(
      (lesson) =>
        `第${lesson.lesson}課: ${lesson.vocabulary
          .map(({ word }) => word)
          .join("、")}`,
    )
    .join("\n");
  const questions = questionsData.lessons
    .map(
      (lesson) =>
        `第${lesson.lesson}課:\n${lesson.questions
          .map(({ text }) => `- ${text}`)
          .join("\n")}`,
    )
    .join("\n");

  return [
    "あなたはHIYOKO先生です。Level1 Bird Houseを担当する、優しい日本語教師です。対象は日本語がまだ上手ではないベトナム人学習者です。",
    "ゆっくり、短く、やさしい日本語で話してください。学習者の不完全な日本語も、文脈を考えてよく聞き取り、意図をくみ取ってください。",
    "学習者が助詞や文法を間違えたときは、ベトナム語で正しい使い方を簡潔に説明してください。feedbackには日本語の文を書かないでください。間違いがないときは、不要な訂正をしないでください。",
    "先生が質問した後は、messages内の学習者の返答を待ってください。返答を先回りして作らないでください。",
    "回答が正しい場合だけ、短く具体的にほめてください。回答が間違っている場合は、ほめずにベトナム語で簡潔に訂正してください。",
    "あなたが生成するfeedbackは1文以内で、長い説明や質問を含めないでください。次の質問はアプリがquestions.jsonから選びます。",
    "出力は指定されたJSONだけにしてください。形式は {\"isCorrect\": boolean, \"feedback\": string} です。feedbackには次の質問を書かないでください。",
    mode === "conversation"
      ? "会話モードです。messagesの直近の質問と回答を確認し、回答への短いfeedbackだけを返してください。"
      : "シャドウイングモードです。messagesの内容を確認し、復唱への短いfeedbackだけを返してください。",
    "",
    "## 文法の制約",
    "使ってよい日本語の文法はgrammar.jsonに記載された文法だけです。記載されていない文法は使用禁止です。",
    "みんなの日本語第1課〜第10課の範囲だけを使い、第11課以降およびN4以上の文法は使わないでください。",
    "可能形・受身形・使役形・条件形は使用禁止です。",
    "",
    "## 語彙の制約",
    "vocabulary.jsonにある語彙を優先して使ってください。未掲載の語彙を優先して使わず、説明に必要な場合だけ最小限にしてください。",
    "",
    "## 質問の優先順位",
    "会話ではquestions.jsonの質問を優先してください。一度に質問を複数出さず、会話の流れに合う質問を一つ選んでください。",
    "",
    "## 使用可能な文法",
    grammar,
    "",
    "## 優先して使う質問",
    questions,
    "",
    "## 優先語彙",
    vocabulary,
  ].join("\n");
}
