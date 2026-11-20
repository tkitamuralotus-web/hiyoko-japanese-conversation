type LiveTokenResponse = {
  token?: string;
  error?: string;
};

const LIVE_MODEL = "gemini-3.8-live";

export async function connectGeminiLive(): Promise<WebSocket> {
  const response = await fetch("/api/live-token", {
    method: "POST",
  });

  const result = (await response.json()) as LiveTokenResponse;

  if (!response.ok || !result.token) {
    throw new Error(
      result.error ?? "Live API用トークンを取得できませんでした。",
    );
  }

  const url =
    "wss://generativelanguage.googleapis.com/ws/" +
    "google.ai.generativelanguage.v1beta." +
    "GenerativeService.BidiGenerateContentConstrained" +
    `?access_token=${encodeURIComponent(result.token)}`;

  const socket = new WebSocket(url);

await new Promise<void>((resolve, reject) => {
  socket.onopen = () => {
    socket.send(
      JSON.stringify({
        setup: {
  model: `models/${LIVE_MODEL}`,
  generationConfig: {
    responseModalities: ["AUDIO"],
    speechConfig: {
      voiceConfig: {
        prebuiltVoiceConfig: {
          voiceName: "Leda",
        },
      },
    },
  },
  outputAudioTranscription: {},
  systemInstruction: {
            parts: [
              {
                text:
                  "あなたはHIYOKO先生です。" +
                  "初級学習者に、ゆっくり、短く、やさしい日本語で話してください。" +
                  "一度に質問は一つだけにしてください。" +
                  "良い回答のときだけ褒めてください。",
              },
            ],
          },
        },
      }),
    );
  };

  socket.onmessage = async (event) => {
  const messageText =
    event.data instanceof Blob
      ? await event.data.text()
      : String(event.data);

  const response = JSON.parse(messageText);
    console.log("Gemini Live setup response:", response);

    if ("setupComplete" in response) {
      console.log("Gemini Live API setup complete.");
      resolve();
    }
  };

  socket.onerror = () => {
    reject(new Error("Gemini Live APIへの接続に失敗しました。"));
  };
  socket.onclose = (event) => {
  console.log("Gemini Live API closed:", {
    code: event.code,
    reason: event.reason,
    wasClean: event.wasClean,
  });

  reject(
    new Error(
      `Gemini Live APIが終了しました。code=${event.code} reason=${event.reason}`,
    ),
  );
};
});

  return socket;
}

export function sendGeminiLiveText(
  socket: WebSocket,
  text: string,
): void {
  const trimmedText = text.trim();

  if (!trimmedText) return;

  if (socket.readyState !== WebSocket.OPEN) {
    throw new Error("Gemini Live APIに接続されていません。");
  }

  socket.send(
    JSON.stringify({
      realtimeInput: {
        text: trimmedText,
      },
    }),
  );
}