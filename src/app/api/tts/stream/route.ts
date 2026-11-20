import { GoogleGenAI } from "@google/genai";

export const runtime = "nodejs";

type TtsStreamRequest = {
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

    const body = (await request.json()) as TtsStreamRequest;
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
    const ttsStartTime = Date.now();

    const geminiStream = await ai.interactions.create({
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
        mime_type: "audio/l16",
        sample_rate: 24000,
      },
      generation_config: {
        speech_config: [
          {
            voice: body.voice ?? "Leda",
          },
        ],
      },
      stream: true,
    });

    console.log(
  "Gemini TTS stream connected in",
  Date.now() - ttsStartTime,
  "ms",
);

let firstAudioChunkReceived = false;
    const audioStream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const event of geminiStream) {
            if (
              event.event_type === "step.delta" &&
              event.delta?.type === "audio" &&
              event.delta.data
            ) {
                if (!firstAudioChunkReceived) {
  firstAudioChunkReceived = true;
  console.log(
    "First audio chunk received in",
    Date.now() - ttsStartTime,
    "ms",
  );
}
              const chunk = Buffer.from(event.delta.data, "base64");
              controller.enqueue(new Uint8Array(chunk));
            }
          }

          controller.close();
        } catch (error) {
          console.error("Gemini TTS stream error:", error);
          controller.error(error);
        }
      },
    });

    return new Response(audioStream, {
      status: 200,
      headers: {
        "Content-Type": "audio/l16;rate=24000;channels=1",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Gemini streaming TTS error:", error);

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "ストリーミング音声の生成に失敗しました。",
      },
      { status: 500 },
    );
  }
}