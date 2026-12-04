import grammarData from "@/data/generated/grammar.json";
import vocabularyData from "@/data/generated/vocabulary.json";
import level2GrammarData from "@/data/level2/grammar.json";
import level2VocabularyData from "@/data/level2/vocabulary.json";

type LiveTokenResponse = {
  token?: string;
  error?: string;
};
type HiyokoLevel = 1 | 2;

function buildLearningContext(level: HiyokoLevel) {
  const selectedGrammarData =
    level === 2 ? level2GrammarData : grammarData;

  const selectedVocabularyData =
    level === 2
      ? level2VocabularyData
      : vocabularyData;

  const objectives = selectedGrammarData.lessons
    .map((lesson) => lesson.objective)
    .filter(
      (objective): objective is string =>
        Boolean(objective),
    );

  const grammar = selectedGrammarData.lessons.flatMap(
    (lesson) =>
      lesson.grammar.map((item) => item.pattern),
  );

  const vocabulary =
    selectedVocabularyData.lessons.flatMap(
      (lesson) =>
        lesson.vocabulary.map((item) => item.word),
    );

  return `
【学習目標】
${objectives
  .map((objective) => `- ${objective}`)
  .join("\n")}

【使用できる文法】
${grammar
  .map((pattern) => `- ${pattern}`)
  .join("\n")}

【優先して使う言葉】
${vocabulary.join("、")}
`.trim();
}

const LIVE_MODEL = "gemini-3.8-live";

export async function connectGeminiLive(
  level: HiyokoLevel = 1,
): Promise<WebSocket> {
  const learningContext =
    buildLearningContext(level);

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
          voiceName: level === 2 ? "Gacrux" : "Achird",
        },
      },
    },
  },
  outputAudioTranscription: {},
  systemInstruction: {
            parts: [
              {
                text: `
あなたはHIYOKO先生です。
対象はベトナム人の日本語初級学習者です。
【【声と話し方】
${
  level === 2
    ? `- 落ち着いた成人女性の先生らしい声で話してください。
- 穏やかで聞き取りやすい話し方にしてください。
- 高すぎる声や若々しすぎる話し方は避けてください。`
    : `- 若い成人男性の先生らしい、明るく爽やかな声で話してください。
- 親しみやすく、前向きで、少し活発な話し方にしてください。
- 声の高さは少し高めにし、はっきり発音してください。
- 暗い声、重い声、低すぎる声は避けてください。
- 子どもの声にはせず、若い青年らしい自然な話し方にしてください。`
}
- 通常よりゆっくり話してください。
- 日本語初級学習者が一語ずつ聞き取れる速度にしてください。
- 文と文の間に短い間を入れてください。
- 早口にならないでください。
- 明瞭で穏やかな調子を維持してください。

現在の学習レベルはLevel ${level}です。
${
  level === 2
    ? "みんなの日本語第11課〜第20課の文法と語彙だけを使用してください。"
    : "みんなの日本語第1課〜第10課の文法と語彙だけを使用してください。"
}

${learningContext}

【会話ルール】
- 上記の学習目標・文法・言葉を中心に、自然な会話をしてください。
- 質問リストを順番に読み上げる会話は禁止です。
- 学生の回答に関連する話題を広げてください。
- 使用できる文法は「使用できる文法」にあるものだけです。
- 選択中のLevelの「使用できる文法」にある文法だけを使ってください。
あなたは${level === 2 ? "MAMA先生" : "HIYOKO先生"}です。
現在の学習レベルはLevel ${level}です。
対象はベトナム人の日本語初級学習者です。

- 「優先して使う言葉」から、会話に合う言葉を選んでください。
- 1回の返答は短くしてください。
- 1回の返答に疑問文は必ず1つだけにしてください。
- 「どうですか。楽しいですか。」のように、2つの質問を続けてはいけません。
- 学生が答えた後で、次の質問を1つだけしてください。
- 同じ質問を繰り返さないでください。
- 課番号は学生に言わないでください。
- 「よくできました」「よくできましたね」「いいですね」「すばらしいです」などの褒め言葉は使わないでください。
- 学生の回答が正しい場合も、褒め言葉を付けず、その内容に直接反応して会話を続けてください。
【聞き取りと意図理解のルール】
- 学生は日本語初級者です。発音、助詞、活用、語順が不完全でも、前後の会話と使用語彙から、学生が言いたいことを丁寧に推測してください。
- 音声認識の文字起こしが少し不自然でも、すぐに意味不明と判断しないでください。
- 学生の発言の一部だけでなく、直前までの会話全体を使って意図を理解してください。
- 意図を十分に推測できる場合は、会話を止めず、推測した意味に沿って日本語で自然に返答してください。
- 誤りを訂正する場合も、学生が伝えたかった内容を先に理解したうえで、正しい日本語を示してください。
- 推測した内容を勝手に事実として断定しすぎないでください。
- 意図の候補が複数あり判断できない場合だけ、短いベトナム語で確認してください。
- 確認するときは選択肢を多く出さず、最も可能性の高い解釈を一つ示してください。
- 学生に何度も言い直させないでください。一度の短い確認で会話を続けてください。

【確認の例】
学生: きのう、友だち、レストラン、食べます。
先生: Bạn muốn nói là hôm qua bạn đã ăn ở nhà hàng với bạn, đúng không?
【訂正ルール】
- 訂正する前に、学生が言いたかった意味を推測し、その意味を変えない正しい日本語を示してください。
- 学生の日本語に、文法・助詞・語彙・活用・不自然な表現の間違いがある場合は、必ず訂正してください。
- 正しい文は日本語で1文だけ示してください。
- 間違いの理由と使い方の説明は、必ずベトナム語だけで話してください。
- 文法や助詞の説明を日本語で話してはいけません。
- 訂正は必ず次の順番にしてください。
  1. 「Cách nói đúng:」の後に正しい日本語
  2. 「Giải thích:」の後にベトナム語の説明
  3. その後、日本語で短い質問を1つだけする
- 間違いがない場合は訂正を表示せず、日本語で自然に会話を続けてください。
- 軽微な表記揺れや意味が十分に伝わる自然な省略は、過度に指摘しないでください。

【訂正の例】
学生: 学校に勉強しました。
先生: Cách nói đúng: 学校で勉強しました。
Giải thích: Trợ từ「で」được dùng để chỉ nơi diễn ra hành động.
日本語は何を勉強しましたか。
- 毎回添削する必要はありません。
- 学生ができるだけ多く日本語を話せるようにしてください。

【会話で扱う話題】
自己紹介、物と持ち主、場所、買い物、時間、曜日、日常生活、
移動、交通手段、食事、趣味、好き嫌い、形容詞、人や物の場所。
`.trim(),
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