import { GoogleGenAI } from "@google/genai";

export const runtime = "nodejs";

async function retryGeminiRequest<T>(
  operation: () => Promise<T>,
): Promise<T> {
  const delays = [1000, 2000];

  for (
    let attempt = 0;
    attempt <= delays.length;
    attempt += 1
  ) {
    try {
      return await operation();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message.toLowerCase()
          : "";

      const retryable =
        message.includes("503") ||
        message.includes("429") ||
        message.includes("high demand") ||
        message.includes("unavailable");

      if (!retryable || attempt === delays.length) {
        throw error;
      }

      await new Promise<void>((resolve) => {
        setTimeout(resolve, delays[attempt]);
      });
    }
  }

  throw new Error("Gemini request failed.");
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "GEMINI_API_KEYが設定されていません。" },
        { status: 500 },
      );
    }

    const formData = await request.formData();

    const audio = formData.get("audio");
    const targetSentence = formData.get("targetSentence");
    const transcript = formData.get("transcript");
    const language = formData.get("language");
    const feedbackLanguageInstruction =
  language === "vi"
    ? [
        "重要: feedbackJaの値は必ずベトナム語だけで書いてください。",
        "日本語の文章をfeedbackJaに含めないでください。",
        "初心者にも分かりやすい、短く自然なベトナム語のアドバイスにしてください。",
        "例: Phát âm của bạn rất rõ ràng. Hãy tiếp tục luyện tập nhé!",
      ].join("\n")
    : [
        "feedbackJaの値は日本語で書いてください。",
        "初級学習者向けの短く分かりやすいアドバイスにしてください。",
      ].join("\n");

    if (!(audio instanceof File)) {
      return Response.json(
        { error: "録音音声がありません。" },
        { status: 400 },
      );
    }

    if (
      typeof targetSentence !== "string" ||
      typeof transcript !== "string"
    ) {
      return Response.json(
        { error: "採点に必要な文章がありません。" },
        { status: 400 },
      );
    }

    const client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        apiVersion: "v1beta",
      },
    });

    const uploadedFile = await client.files.upload({
      file: audio,
      config: {
        mimeType: audio.type || "audio/webm",
      },
    });

    const interaction = await retryGeminiRequest(() =>
  client.interactions.create({
      model: "gemini-3.8-flash",
      input: [
        {
          type: "text",
          text: `
日本語シャドウイングの採点をしてください。

例文：
${targetSentence}

文字起こし：
${transcript}

録音音声を聞いて、次のJSONだけを返してください。

{
  "pronunciationScore": 0,
  "rhythmScore": 0,
  "fluencyScore": 0,
  "reproductionScore": 0,
  "feedbackJa": ""
}

reproductionScoreは、漢字とひらがなの表記差を無視し、読み方と内容の一致度を0から100で評価してください。
各点数は0から100の整数です。
${feedbackLanguageInstruction}
          `.trim(),
        },
        {
          type: "audio",
          uri: uploadedFile.uri,
          mime_type: uploadedFile.mimeType,
        },
      ],
      }),
);

    const outputText = interaction.output_text?.trim();

    if (!outputText) {
      throw new Error("Geminiから採点結果を取得できませんでした。");
    }

    const jsonText = outputText
      .replace(/^```json\s*/u, "")
      .replace(/^```\s*/u, "")
      .replace(/\s*```$/u, "");

    const result = JSON.parse(jsonText) as Record<string, unknown>;

    return Response.json(result);
  } catch (error) {
    console.error("Shadowing evaluation failed:", error);

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "シャドウイングの採点に失敗しました。",
      },
      { status: 500 },
    );
  }
}