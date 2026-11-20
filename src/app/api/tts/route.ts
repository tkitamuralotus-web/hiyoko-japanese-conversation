import { GoogleGenAI } from "@google/genai";

export const runtime = "nodejs";

type TtsRequest = {
  text?: string;
  voice?: string;
  style?: string;
};

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "GEMINI_API_KEYが設定されていません。" },
        { status: 500 },
      );
    }

    const body = (await request.json()) as TtsRequest;
    const text = body.text?.trim();

    if (!text) {
      return Response.json(
        { error: "読み上げる文章がありません。" },
        { status: 400 },
      );
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        apiVersion: "v1beta",
      },
    });

    const interaction = await ai.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "user_input",
          content: [
            {
              type: "text",
              text,
              annotations: [
                {
                  type: "speech_metadata",
                  style:
                    body.style ??
                    "Warm, friendly, clear, and easy to understand. Speak slowly for a beginner language learner.",
                },
              ],
            },
          ],
        },
      ],
      response_format: {
        type: "audio",
      },
      generation_config: {
        speech_config: [
          {
            voice: body.voice ?? "Leda",
          },
        ],
      },
    });

    const result = interaction as unknown as {
      output_audio?: {
        data?: string;
      };
    };

    const audioData = result.output_audio?.data;

    if (!audioData) {
      return Response.json(
        { error: "Gemini TTSから音声を取得できませんでした。" },
        { status: 502 },
      );
    }

    const audioBuffer = Buffer.from(audioData, "base64");

    return new Response(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Content-Length": String(audioBuffer.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Gemini TTS error:", error);

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "音声の生成に失敗しました。",
      },
      { status: 500 },
    );
  }
}