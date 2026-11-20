import { GoogleGenAI } from "@google/genai";

export const runtime = "nodejs";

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

    const interaction = await client.interactions.create({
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
feedbackJaは初級学習者向けの短い日本語にしてください。
          `.trim(),
        },
        {
          type: "audio",
          uri: uploadedFile.uri,
          mime_type: uploadedFile.mimeType,
        },
      ],
    });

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