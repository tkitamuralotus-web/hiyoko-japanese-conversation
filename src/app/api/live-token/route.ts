import { GoogleGenAI } from "@google/genai";

export const runtime = "nodejs";

export async function POST() {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "GEMINI_API_KEYが設定されていません。" },
        { status: 500 },
      );
    }

    const client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        apiVersion: "v1beta",
      },
    });

    const expireTime = new Date(
      Date.now() + 30 * 60 * 1000,
    ).toISOString();

    const newSessionExpireTime = new Date(
      Date.now() + 60 * 1000,
    ).toISOString();

    const token = await client.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        newSessionExpireTime,
      },
    });

    return Response.json({
      token: token.name,
    });
  } catch (error) {
    console.error("Live token creation failed:", error);

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Live API用トークンを作成できませんでした。",
      },
      { status: 500 },
    );
  }
}