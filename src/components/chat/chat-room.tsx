"use client";

import {
  connectGeminiLive,
  sendGeminiLiveText,
} from "@/lib/gemini-live";
import {
  playGeminiTts,
  stopGeminiTts,
} from "@/lib/play-gemini-tts";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  History,
  Mic,
  MicOff,
  Send,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { HiyokoTeacher } from "@/components/worlds/hiyoko-teacher";
import { MamaTeacher } from "@/components/worlds/mama-teacher";
import { Input } from "@/components/ui/input";
import shadowingData from "@/data/generated/shadowing.json";
import level2ShadowingData from "@/data/level2/shadowing.json";
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase";
import {
  recordConversationScore,
  recordShadowingScore,
} from "@/lib/learning-progress";
import { useLanguage } from "@/components/language-provider";
import { useSearchParams } from "next/navigation";

type ChatMode = "conversation" | "shadowing";
type ConversationState =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "praise";

type ChatMessage = {
  id: number;
  role: "assistant" | "user";
  text: string;
};

type ConversationScore = {
  totalScore: number;
  grammarScore: number;
  vocabularyScore: number;
  naturalScore: number;
  conversationScore: number;
};

type SpeechRecognitionAlternativeLike = { transcript: string };
type SpeechRecognitionResultLike = ArrayLike<SpeechRecognitionAlternativeLike>;
type SpeechRecognitionEventLike = {
  results: ArrayLike<SpeechRecognitionResultLike>;
};
type SpeechRecognitionErrorLike = { error: string };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
type WindowWithSpeechRecognition = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};
type ShadowingScore = {
  total: number | null;
  pronunciation: number | null;
  rhythm: number | null;
  fluency: number | null;
  reproduction: number | null;
  feedbackJa: string;
};
type ShadowingEvaluation = {
  pronunciationScore: number;
  rhythmScore: number;
  fluencyScore: number;
  reproductionScore: number;
  feedbackJa: string;
};

const initialChatHistory: ChatMessage[] = [
  {
    id: 0,
    role: "assistant",
    text: "こんにちは。きょうも日本語で話しましょう。きょうは何をしましたか。",
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getApiErrorMessage(value: unknown): string | null {
  if (isRecord(value) && typeof value.error === "string") {
    return value.error;
  }
  return null;
}

function isScoreValue(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 100
  );
}

function parseConversationScore(value: unknown): ConversationScore | null {
  if (!isRecord(value)) return null;
  const {
    totalScore,
    grammarScore,
    vocabularyScore,
    naturalScore,
    conversationScore,
  } = value;
  if (
    !isScoreValue(totalScore) ||
    !isScoreValue(grammarScore) ||
    !isScoreValue(vocabularyScore) ||
    !isScoreValue(naturalScore) ||
    !isScoreValue(conversationScore)
  ) {
    return null;
  }

  return {
    totalScore,
    grammarScore,
    vocabularyScore,
    naturalScore,
    conversationScore,
  };
}

function getSpeechRecognitionError(error: string): string {
  if (error === "not-allowed" || error === "service-not-allowed") {
    return "マイクの使用が許可されていません。ブラウザーの設定を確認してください。";
  }
  if (error === "no-speech") {
    return "音声が聞き取れませんでした。もう一度お試しください。";
  }
  if (error === "audio-capture") {
    return "マイクが見つかりませんでした。";
  }
  return "音声認識に失敗しました。もう一度お試しください。";
}

function parseStoredMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;

  const parsed: ChatMessage[] = [];
  for (const item of value as unknown[]) {
    if (
      typeof item !== "object" ||
      item === null ||
      !("id" in item) ||
      !("role" in item) ||
      !("text" in item) ||
      typeof item.id !== "number" ||
      !Number.isSafeInteger(item.id) ||
      (item.role !== "assistant" && item.role !== "user") ||
      typeof item.text !== "string"
    ) {
      return null;
    }
    parsed.push({
      id: item.id,
      role: item.role,
      text: item.text,
    });
  }
  return parsed;
}

export function ChatRoom() {
  const { language } = useLanguage();
  const searchParams = useSearchParams();

const level: 1 | 2 =
  searchParams.get("level") === "2" ? 2 : 1;
  const uiText =
  language === "vi"
    ? {
        conversation: "Hội thoại",
        shadowing: "Luyện nói đuổi",
        remaining: (count: number) =>
          `Còn ${count} lượt để chấm điểm`,
        finishAndScore: "Kết thúc và chấm điểm",
        evaluating: "Đang đánh giá và lưu...",
        loadingHistory: "Đang tải lịch sử...",
        savingHistory: "Đang lưu lịch sử...",
        thinking: "Đang suy nghĩ...",
        ended: "Cuộc hội thoại đã kết thúc",
        listening: "Đang nghe...",
        speak: "Hãy nói",
        inputPlaceholder: "Nhập bằng tiếng Nhật",
        send: "Gửi tin nhắn",
        stopListening: "Dừng nghe",
        startSpeaking: "Nói bằng giọng nói",
        viewScore: "Xem điểm",
        newConversation: "Bắt đầu hội thoại mới",
        saving: "Đang lưu...",
        retrySave: "Thử lưu lại",
        viewHistory: "Xem lịch sử hội thoại",
        backToLevels: "Quay lại màn hình cấp độ",
      }
    : {
        conversation: "かいわ",
        shadowing: "シャドウイング",
        remaining: (count: number) =>
          `採点まであと ${count} 回です`,
        finishAndScore: "会話を終了して採点",
        evaluating: "評価・保存中...",
        loadingHistory: "履歴を読み込んでいます…",
        savingHistory: "履歴を保存しています…",
        thinking: "かんがえています…",
        ended: "会話は終了しました",
        listening: "きいています…",
        speak: "はなしてください",
        inputPlaceholder: "日本語で入力してください",
        send: "メッセージを送信",
        stopListening: "会話を止める",
        startSpeaking: "話して会話する",
        viewScore: "スコアを見る",
        newConversation: "新しい会話を始める",
        saving: "保存中...",
        retrySave: "保存を再試行",
        viewHistory: "会話履歴を表示",
        backToLevels: "レベル選択画面へ戻る",
      };
  const [isEvaluatingShadowing, setIsEvaluatingShadowing] = useState(false);
  const [mode, setMode] = useState<ChatMode>("conversation");
  const [messages, setMessages] = useState(initialChatHistory);
  const [completedTurns, setCompletedTurns] = useState(0);
  const [draftMessage, setDraftMessage] = useState("");
  const selectedShadowingData =
  level === 2
    ? level2ShadowingData
    : shadowingData;

const [shadowSentenceIndex, setShadowSentenceIndex] =
  useState(0);

const shadowSentence =
  selectedShadowingData.sentences[
    shadowSentenceIndex %
      selectedShadowingData.sentences.length
  ].text;
  const [score, setScore] = useState<ShadowingScore>({
  total: null,
  pronunciation: null,
  rhythm: null,
  fluency: null,
  reproduction: null,
  feedbackJa: "",
});
  const [transcript, setTranscript] = useState("");
  const [speechError, setSpeechError] = useState("");
  const [state, setState] = useState<ConversationState>("idle");
  const [showHistory, setShowHistory] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [persistenceError, setPersistenceError] = useState("");
  const [conversationScore, setConversationScore] =
    useState<ConversationScore | null>(null);
  const [isConversationEnded, setIsConversationEnded] = useState(false);
  const [isEvaluatingConversation, setIsEvaluatingConversation] =
    useState(false);
  const [isSavingScore, setIsSavingScore] = useState(false);
  const [isScoreSaved, setIsScoreSaved] = useState(false);
  const [isSavingShadowScore, setIsSavingShadowScore] = useState(false);
  const [isShadowScoreSaved, setIsShadowScoreSaved] = useState(false);
  const [shadowScoreSaveError, setShadowScoreSaveError] = useState("");
  const [evaluationError, setEvaluationError] = useState("");
  const [scoreSaveError, setScoreSaveError] = useState("");
  const [showScoreCard, setShowScoreCard] = useState(false);
  const [showLevelUpModal, setShowLevelUpModal] = useState(false);
  const nextMessageId = useRef(1);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const currentUser = useRef<User | null>(null);
  const conversationId = useRef<string | null>(null);
  const scoreConversationId = useRef<string | null>(null);
  const shadowAttemptId = useRef<string | null>(null);
  const shadowScoreUserId = useRef<string | null>(null);
  const persistenceReady = useRef(false);
  const modeRef = useRef<ChatMode>("conversation");
  const writeQueue = useRef<Promise<void>>(Promise.resolve());
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const liveAudioContext = useRef<AudioContext | null>(null);
  const liveNextStartTime = useRef(0);
  const livePlaybackEndTimer =
    useRef<ReturnType<typeof setTimeout> | null>(null);
  const liveAssistantTranscript = useRef("");
  const transcriptRef = useRef("");
  const recognitionFailed = useRef(false);
  const liveSocket = useRef<WebSocket | null>(null);
  const shadowMediaRecorder = useRef<MediaRecorder | null>(null);
  const shadowAudioChunks = useRef<Blob[]>([]);
  const shadowAudioStream = useRef<MediaStream | null>(null);
  const shadowAudioBlob = useRef<Blob | null>(null);

  function clearConversationTimers() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }
  function finishLivePlaybackAfterQueue() {
  if (livePlaybackEndTimer.current) {
    clearTimeout(livePlaybackEndTimer.current);
  }

  const audioContext = liveAudioContext.current;

  if (!audioContext) {
    setIsSpeaking(false);
    setState("idle");
    return;
  }

  const remainingMilliseconds = Math.max(
    0,
    (liveNextStartTime.current -
      audioContext.currentTime) *
      1000,
  );

  livePlaybackEndTimer.current = setTimeout(() => {
    setIsSpeaking(false);
    setState("idle");
    livePlaybackEndTimer.current = null;
  }, remainingMilliseconds + 150);
}

  useEffect(() => clearConversationTimers, []);

  useEffect(() => {
  if (mode !== "conversation") {
    return;
  }

  messagesEndRef.current?.scrollIntoView({
    behavior: "smooth",
    block: "end",
  });
}, [messages, mode]);

  useEffect(() => {
  let cancelled = false;

  void connectGeminiLive(level)
    .then((socket) => {
      if (cancelled) {
        socket.close();
        return;
      }

      liveSocket.current = socket;

socket.onmessage = async (event) => {
  const messageText =
    event.data instanceof Blob
      ? await event.data.text()
      : String(event.data);

  const liveResponse = JSON.parse(messageText);
  const outputText =
  liveResponse.serverContent?.outputTranscription?.text;

if (typeof outputText === "string") {
  liveAssistantTranscript.current += outputText;
}
if (liveResponse.serverContent?.turnComplete === true) {
  const reply = liveAssistantTranscript.current.trim();
  liveAssistantTranscript.current = "";

if (reply) {
  const assistantMessage: ChatMessage = {
    id: nextMessageId.current++,
    role: "assistant",
    text: reply,
  };

  setMessages((currentMessages) => {
    const nextMessages = [
      ...currentMessages,
      assistantMessage,
    ];

    const user = currentUser.current;

    if (user && persistenceReady.current) {
      void enqueueFirestoreWrite(() =>
        saveConversationMessages(
          user,
          modeRef.current,
          nextMessages,
          false,
        ),
      ).catch((error) => {
        console.error(
          "Failed to save the Live API response.",
          error,
        );

        setPersistenceError(
          "AIの返答をFirestoreに保存できませんでした。",
        );
      });
    }

    return nextMessages;
  });
  setCompletedTurns((count) => count + 1);
}

  if (
  shadowMediaRecorder.current &&
  shadowMediaRecorder.current.state !== "inactive"
) {
  shadowMediaRecorder.current.stop();
}

finishLivePlaybackAfterQueue();
}

  const parts = liveResponse.serverContent?.modelTurn?.parts;

if (Array.isArray(parts)) {
  for (const part of parts) {
    const audioData = part.inlineData?.data;

    if (!audioData) continue;

    setIsSpeaking(true);
    setState("speaking");

    const binary = window.atob(audioData);
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    const sampleCount = Math.floor(bytes.length / 2);
    const samples = new Float32Array(sampleCount);
    const view = new DataView(
      bytes.buffer,
      bytes.byteOffset,
      bytes.byteLength,
    );

    for (let index = 0; index < sampleCount; index += 1) {
      samples[index] = view.getInt16(index * 2, true) / 32768;
    }

    let audioContext = liveAudioContext.current;

    if (!audioContext) {
      audioContext = new AudioContext({
        sampleRate: 24000,
      });

      liveAudioContext.current = audioContext;
      liveNextStartTime.current = audioContext.currentTime;
    }

    const audioBuffer = audioContext.createBuffer(
      1,
      sampleCount,
      24000,
    );

    audioBuffer.copyToChannel(samples, 0);

    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);

    const startTime = Math.max(
      audioContext.currentTime,
      liveNextStartTime.current,
    );

    source.start(startTime);
    liveNextStartTime.current = startTime + audioBuffer.duration;
  }
}

  if ("setupComplete" in liveResponse) {
    console.log("Gemini Live API setup complete.");
  }
};

console.log("Gemini Live API connected.");
})
    .catch((error) => {
      console.error("Gemini Live API connection failed.", error);
      setErrorMessage("Gemini Live APIに接続できませんでした。");
    });

  return () => {
  cancelled = true;

  if (livePlaybackEndTimer.current) {
    clearTimeout(livePlaybackEndTimer.current);
    livePlaybackEndTimer.current = null;
  }

  liveSocket.current?.close();
  liveSocket.current = null;
};
}, [level]);

  useEffect(
    () => () => {
      const activeRecognition = recognition.current;
      recognition.current = null;
      if (activeRecognition) {
        activeRecognition.onresult = null;
        activeRecognition.onerror = null;
        activeRecognition.onend = null;
        activeRecognition.abort();
      }
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    },
    [],
  );

  function enqueueFirestoreWrite(operation: () => Promise<void>): Promise<void> {
    const write = writeQueue.current.then(operation);
    writeQueue.current = write.catch(() => undefined);
    return write;
  }

  async function saveConversationMessages(
    user: User,
    selectedMode: ChatMode,
    nextMessages: ChatMessage[],
    saveMode: boolean,
  ) {
    const firestore = getFirebaseFirestore();
    if (!conversationId.current) {
      const saved = await addDoc(
        collection(firestore, "users", user.uid, "conversations"),
        {
          mode: selectedMode,
          level,
          messages: nextMessages,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      );
      conversationId.current = saved.id;
      return;
    }

    await updateDoc(
      doc(
        firestore,
        "users",
        user.uid,
        "conversations",
        conversationId.current,
      ),
      saveMode
        ? {
            mode: selectedMode,
            level,
            messages: nextMessages,
            updatedAt: serverTimestamp(),
          }
        : { messages: nextMessages, updatedAt: serverTimestamp() },
    );
  }

  useEffect(() => {
    let isMounted = true;
    let loadSequence = 0;
    let unsubscribeAuth: (() => void) | undefined;

    try {
      unsubscribeAuth = onAuthStateChanged(getFirebaseAuth(), (user) => {
        const sequence = ++loadSequence;
        currentUser.current = user;
        conversationId.current = null;
        scoreConversationId.current = null;
        persistenceReady.current = false;
        setConversationScore(null);
        setIsConversationEnded(false);
        setIsEvaluatingConversation(false);
        setIsSavingScore(false);
        setIsScoreSaved(false);
        setIsSavingShadowScore(false);
        setIsShadowScoreSaved(false);
        setShadowScoreSaveError("");
        setEvaluationError("");
        setScoreSaveError("");
        setShowScoreCard(false);
        setIsHistoryLoading(true);
        setErrorMessage("");
        setPersistenceError("");

        if (!user) {
          setMessages(initialChatHistory);
          setMode("conversation");
          modeRef.current = "conversation";
          nextMessageId.current = 1;
          setPersistenceError("会話履歴を保存するにはログインしてください。");
          setIsHistoryLoading(false);
          return;
        }

        void (async () => {
          try {
            const shouldStartNewConversation =
  sessionStorage.getItem("startNewConversation") === "true";

if (shouldStartNewConversation) {
  sessionStorage.removeItem("startNewConversation");
  setMessages(initialChatHistory);
  setMode("conversation");
  modeRef.current = "conversation";
  conversationId.current = null;
  nextMessageId.current = 1;
  persistenceReady.current = true;
  return;
}
            const firestore = getFirebaseFirestore();
            const conversations = collection(
              firestore,
              "users",
              user.uid,
              "conversations",
            );
            const recentConversation = await getDocs(
  query(
    conversations,
    where("level", "==", level),
    orderBy("updatedAt", "desc"),
    limit(1),
  ),
);
            if (!isMounted || sequence !== loadSequence) return;

            if (recentConversation.empty) {
              setMessages(initialChatHistory);
              setMode("conversation");
              modeRef.current = "conversation";
              nextMessageId.current = 1;
            } else {
              const savedConversation = recentConversation.docs[0];
              const data = savedConversation.data();
              if (data.level !== level) {
  throw new Error(
    `Level ${level}の会話履歴ではありません。`,
  );
}
              const restoredMessages = parseStoredMessages(data.messages);
              if (!restoredMessages) {
                throw new Error("Firestoreの会話履歴データが正しくありません。");
              }
              if (data.mode !== "conversation" && data.mode !== "shadowing") {
                throw new Error("Firestoreの会話モードが正しくありません。");
              }

              conversationId.current = savedConversation.id;
              setMessages(restoredMessages);
              setMode(data.mode);
              modeRef.current = data.mode;
              nextMessageId.current =
                Math.max(...restoredMessages.map((message) => message.id)) + 1;
            }

            persistenceReady.current = true;
          } catch (error) {
            if (!isMounted || sequence !== loadSequence) return;
            console.error("Failed to load Firestore conversation.", error);
            setPersistenceError(
              "会話履歴を読み込めませんでした。Firebaseの設定とアクセス権を確認してください。",
            );
          } finally {
            if (isMounted && sequence === loadSequence) {
              setIsHistoryLoading(false);
            }
          }
        })();
      });
    } catch (error) {
      console.error("Firebase Authentication initialization failed.", error);
      setPersistenceError(
        error instanceof Error
          ? error.message
          : "Firebase Authenticationを初期化できませんでした。",
      );
      setIsHistoryLoading(false);
    }

    return () => {
      isMounted = false;
      loadSequence += 1;
      unsubscribeAuth?.();
    };
  }, [level]);

  async function saveConversationScoreForUser(
  user: User,
  result: ConversationScore,
  id: string,
  conversationMessages: Array<{
    role: string;
    text: string;
  }>,
) {
  return recordConversationScore(
  user.uid,
  id,
  result,
  conversationMessages,
  level,
);

}

  async function saveShadowingScoreForUser(
    user: User,
    attemptId: string,
    totalScore: number,
  ) {
    setIsSavingShadowScore(true);
    setShadowScoreSaveError("");
    try {
      const update = await recordShadowingScore(
  user.uid,
  attemptId,
  totalScore,
  level,
);
      if (currentUser.current?.uid === user.uid) {
        setIsShadowScoreSaved(true);
        if (update.leveledUp) setShowLevelUpModal(true);
      }
    } catch (error) {
      console.error("Failed to save shadowing score to Firestore.", error);
      if (currentUser.current?.uid === user.uid) {
        setShadowScoreSaveError(
          "シャドウイングの記録をFirestoreに保存できませんでした。保存を再試行してください。",
        );
      }
    } finally {
      if (currentUser.current?.uid === user.uid) {
        setIsSavingShadowScore(false);
      }
    }
  }

  async function handleEndConversation() {
    if (completedTurns < 20) {

  return;
}
    if (
      isEvaluatingConversation ||
      isThinking ||
      isSaving ||
      isConversationEnded ||
      !messages.some((message) => message.role === "user")
    ) {
      return;
    }

    const user = currentUser.current;
    const conversationDocumentId = conversationId.current;
    if (!user || !persistenceReady.current) {
      setEvaluationError("採点結果を保存するにはログインしてください。");
      return;
    }
    if (!conversationDocumentId) {
      setEvaluationError("会話履歴が保存されていないため、採点できません。");
      return;
    }

    scoreConversationId.current = conversationDocumentId;
    setEvaluationError("");
    setScoreSaveError("");
    setIsEvaluatingConversation(true);

    try {
      let response: Response;
      try {
        response = await fetch("/api/chat/evaluate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: messages.map(({ role, text }) => ({ role, text })),
          }),
        });
      } catch (error) {
        console.error("Could not reach conversation evaluation API.", error);
        throw new Error(
          "Geminiに接続できませんでした。時間をおいてもう一度お試しください。",
        );
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new Error("Geminiから有効な評価結果を取得できませんでした。");
      }

      if (!response.ok) {
        throw new Error(
          getApiErrorMessage(payload) ??
            "会話の採点に失敗しました。もう一度お試しください。",
        );
      }

      const result = parseConversationScore(payload);
      if (!result) {
        throw new Error("Geminiから有効な評価結果を取得できませんでした。");
      }
      if (
        currentUser.current?.uid !== user.uid ||
        conversationId.current !== conversationDocumentId
      ) {
        return;
      }

      setConversationScore(result);
      setIsConversationEnded(true);
      setShowScoreCard(true);
      setIsScoreSaved(false);
      setIsSavingScore(true);

      try {
        const update = await saveConversationScoreForUser(
  user,
  result,
  conversationDocumentId,
  messages.map(({ role, text }) => ({ role, text })),
);
        if (currentUser.current?.uid === user.uid) {
          setIsScoreSaved(true);
          if (update.leveledUp) setShowLevelUpModal(true);
        }
      } catch (error) {
        console.error("Failed to save conversation score to Firestore.", error);
        if (currentUser.current?.uid === user.uid) {
          setScoreSaveError(
            "採点結果をFirestoreに保存できませんでした。保存を再試行してください。",
          );
        }
      } finally {
        if (currentUser.current?.uid === user.uid) setIsSavingScore(false);
      }
    } catch (error) {
      console.error("Conversation evaluation failed.", error);
      setEvaluationError(
        error instanceof Error
          ? error.message
          : "会話の採点に失敗しました。もう一度お試しください。",
      );
    } finally {
      setIsEvaluatingConversation(false);
    }
  }

  async function handleRetryScoreSave() {
    const user = currentUser.current;
    const id = scoreConversationId.current;
    if (!user || !conversationScore || !id || isSavingScore) return;

    setIsSavingScore(true);
    setScoreSaveError("");
    try {
      const update = await saveConversationScoreForUser(
  user,
  conversationScore,
  id,
  messages.map(({ role, text }) => ({ role, text })),
);
    } catch (error) {
      console.error("Failed to retry saving conversation score.", error);
      if (currentUser.current?.uid === user.uid) {
        setScoreSaveError(
          "採点結果をFirestoreに保存できませんでした。時間をおいて再試行してください。",
        );
      }
    } finally {
      if (currentUser.current?.uid === user.uid) setIsSavingScore(false);
    }
  }

  async function handleRetryShadowScoreSave() {
    const user = currentUser.current;
    const attemptId = shadowAttemptId.current;
    if (
      !user ||
      !attemptId ||
      score.total === null ||
      isSavingShadowScore
    ) {
      return;
    }
    if (shadowScoreUserId.current !== user.uid) {
      setShadowScoreSaveError(
        "この採点結果を保存するには、録音時と同じアカウントでログインしてください。",
      );
      return;
    }
    setIsShadowScoreSaved(false);
    await saveShadowingScoreForUser(
  user,
  attemptId,
  score.total,
);
  }

  function handleNewConversation() {
    if (!isScoreSaved || isSavingScore) return;

    clearConversationTimers();
    recognition.current?.stop();
    recognition.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    conversationId.current = null;
    scoreConversationId.current = null;
    setMessages(initialChatHistory);
    setCompletedTurns(0);
    setMode("conversation");
    modeRef.current = "conversation";
    nextMessageId.current = 1;
    setDraftMessage("");
    setConversationScore(null);
    setIsConversationEnded(false);
    setIsScoreSaved(false);
    setEvaluationError("");
    setScoreSaveError("");
    setShowScoreCard(false);
    setState("idle");
    setErrorMessage("");
    sessionStorage.setItem("startNewConversation", "true");
  }

  function handleModeChange(nextMode: ChatMode) {
    if (
      modeRef.current === nextMode ||
      isThinking ||
      isSaving ||
      isEvaluatingConversation
    ) {
      return;
    }
    if (modeRef.current === "shadowing" && nextMode !== "shadowing") {
      recognition.current?.stop();
    }
    modeRef.current = nextMode;
    setMode(nextMode);
    if (nextMode === "shadowing") {
  setShadowSentenceIndex((currentIndex) =>
    getRandomShadowingSentenceIndex(currentIndex),
  );

  setTranscript("");
  transcriptRef.current = "";
  setSpeechError("");
}

    const user = currentUser.current;
    const id = conversationId.current;
    if (!user || !id || !persistenceReady.current) return;

    void enqueueFirestoreWrite(() =>
      updateDoc(
        doc(getFirebaseFirestore(), "users", user.uid, "conversations", id),
        { mode: nextMode, updatedAt: serverTimestamp() },
      ),
    ).catch((error: unknown) => {
      console.error("Failed to save conversation mode.", error);
      setPersistenceError("会話モードをFirestoreに保存できませんでした。");
    });
  }

async function sendChatMessage(message: string) {
  const trimmedMessage = message.trim();

  if (!trimmedMessage || isThinking || isConversationEnded) {
    return;
  }

  clearConversationTimers();
  setErrorMessage("");
  setPersistenceError("");

  const user = currentUser.current;
  const canPersist = Boolean(user && persistenceReady.current);

  if (!canPersist) {
    setPersistenceError(
      user
        ? "会話履歴を保存できませんが、会話は続けられます。"
        : "ログインしていないため履歴は保存されませんが、会話は続けられます。",
    );
  }

  setIsThinking(true);
  setState("thinking");

  const requestMode = modeRef.current;

  const userMessage: ChatMessage = {
    id: nextMessageId.current++,
    role: "user",
    text: trimmedMessage,
  };

  const messagesAfterUser = [...messages, userMessage];
setMessages(messagesAfterUser);

if (canPersist && user) {
setIsSaving(true);

void enqueueFirestoreWrite(() =>
  saveConversationMessages(
    user,
    requestMode,
    messagesAfterUser,
    true,
  ),
)
  .catch((error) => {
    console.error(
      "Failed to save the user message to Firestore.",
      error,
    );

    setPersistenceError(
      "会話履歴を保存できませんでしたが、会話は続けられます。",
    );
  })
  .finally(() => {
    setIsSaving(false);
  });
}
const socket = liveSocket.current;

if (socket?.readyState === WebSocket.OPEN) {
  sendGeminiLiveText(socket, trimmedMessage);
  setIsThinking(false);
  setState("speaking");
  return;
}
    let userFacingError =
      "Geminiから応答を取得できませんでした。もう一度お試しください。";
    try {
      const response = await fetch("/api/chat", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    message: trimmedMessage,
    mode: requestMode,
    level,
    messages: messagesAfterUser.map(
      ({ role, text }) => ({
        role,
        text,
      }),
    ),
  }),
});

const result: unknown = await response.json();
      if (!response.ok) {
        userFacingError = getApiErrorMessage(result) ?? userFacingError;
        throw new Error(`Chat API returned ${response.status}.`);
      }

      if (
        typeof result !== "object" ||
        result === null ||
        !("reply" in result) ||
        typeof result.reply !== "string"
      ) {
        throw new Error("Chat API returned an invalid response.");
      }

      const reply = result.reply;
      const assistantMessage: ChatMessage = {
        id: nextMessageId.current++,
        role: "assistant",
        text: reply,
      };
      const messagesAfterAssistant = [...messagesAfterUser, assistantMessage];

      
      void playGeminiTts(reply, {
voice: level === 2 ? "Gacrux" : "Achird",
style:
  level === 2
    ? "Speak Japanese in a calm, mature adult female teacher-like voice. Avoid a youthful or high-pitched delivery. Speak very slowly and clearly for a beginner learner. Add a short pause between sentences."
    : "Speak Japanese in a bright, fresh, friendly young adult male teacher-like voice. Use a slightly higher pitch and an upbeat, approachable delivery, but do not sound like a child. Speak very slowly and clearly for a beginner learner. Add a short pause between sentences.",
  onStart: () => {
  setMessages(messagesAfterAssistant);
  setIsSpeaking(true);
  setState("speaking");
},
  onEnd: () => {
    setIsSpeaking(false);
    setState("idle");
  },
}).catch((error) => {
  console.error("Gemini TTS playback failed.", error);
  setIsSpeaking(false);
  setState("idle");
  setErrorMessage("音声を再生できませんでした。");
});

if (canPersist && user) {
  setIsSaving(true);

  try {
    await enqueueFirestoreWrite(() =>
      saveConversationMessages(
        user,
        requestMode,
        messagesAfterAssistant,
        false,
      ),
    );
  } catch (error) {
    console.error(
      "Failed to save the assistant message to Firestore.",
      error,
    );

    setPersistenceError(
      "Geminiの応答は表示しましたが、会話履歴を保存できませんでした。",
    );
  } finally {
    setIsSaving(false);
  }
}      setState("idle");
    } catch (error) {
      console.error("Chat API request failed.", error);
      setErrorMessage(userFacingError);
      setState("idle");
    } finally {
      setIsThinking(false);
    }
  }

  function handleMessageSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = draftMessage.trim();
    if (!message || isThinking || isConversationEnded) return;

    setDraftMessage("");
    void sendChatMessage(message);
  }

function handleMicrophone() {
  if (isConversationEnded || isThinking) return;

  clearConversationTimers();

  if (recognition.current) {
    recognition.current.stop();
    return;
  }

  const speechWindow = window as WindowWithSpeechRecognition;
  const Recognition =
    speechWindow.SpeechRecognition ??
    speechWindow.webkitSpeechRecognition;

  if (!Recognition) {
    setErrorMessage(
      "このブラウザーは音声認識に対応していません。キーボードで入力してください。",
    );
    setState("idle");
    return;
  }

  const instance = new Recognition();

  instance.lang = "ja-JP";
  instance.continuous = false;
  instance.interimResults = true;

  let recognizedMessage = "";
  let recognitionError = false;

  instance.onresult = (event) => {
    let recognizedText = "";

    for (let index = 0; index < event.results.length; index += 1) {
      recognizedText += event.results[index][0]?.transcript ?? "";
    }

    recognizedMessage = recognizedText.trim();
    setDraftMessage(recognizedMessage);
  };

  instance.onerror = (event) => {
    recognitionError = true;
    setErrorMessage(getSpeechRecognitionError(event.error));
    recognition.current = null;
    setState("idle");
  };

instance.onend = () => {
  recognition.current = null;
  setState("idle");

  if (recognitionError) {
    return;
  }

  const message = recognizedMessage.trim();

  if (!message) {
    setErrorMessage(
      "音声を認識できませんでした。もう一度話してください。",
    );
    return;
  }

  setDraftMessage("");
  void sendChatMessage(message);
};

  recognition.current = instance;
  setErrorMessage("");
  setState("listening");

  try {
    instance.start();
  } catch (error) {
    console.error("Conversation speech recognition could not start.", error);
    recognition.current = null;
    setState("idle");
    setErrorMessage(
      "音声認識を開始できませんでした。マイクの設定を確認してください。",
    );
  }
}

function getRandomShadowingSentenceIndex(
  currentIndex: number,
) {
  const sentenceCount =
  selectedShadowingData.sentences.length;

  if (sentenceCount <= 1) {
    return 0;
  }

  let nextIndex = currentIndex;

  while (nextIndex === currentIndex) {
    nextIndex = Math.floor(
      Math.random() * sentenceCount
    );
  }

  return nextIndex;
}

function handleNextShadowingSentence() {
  stopGeminiTts();
  recognition.current?.stop();

  setShadowSentenceIndex((currentIndex) =>
  getRandomShadowingSentenceIndex(currentIndex),
);

  setTranscript("");
  transcriptRef.current = "";
  shadowAudioBlob.current = null;
  shadowAudioChunks.current = [];
  shadowAttemptId.current = null;
  shadowScoreUserId.current = null;

  setScore({
    total: null,
    pronunciation: null,
    rhythm: null,
    fluency: null,
    reproduction: null,
    feedbackJa: "",
  });

  setSpeechError("");
  setShadowScoreSaveError("");
  setIsShadowScoreSaved(false);
  setIsRecording(false);
  setIsSpeaking(false);
}

function handlePlaySentence() {
  setIsSpeaking(true);

  void playGeminiTts(shadowSentence, {
voice: level === 2 ? "Gacrux" : "Achird",
style:
  level === 2
    ? "Read the Japanese sentence exactly as written. Use a calm, mature adult female teacher-like voice. Speak very slowly, clearly, and naturally for a beginner Japanese learner."
    : "Read the Japanese sentence exactly as written. Use a bright, fresh, friendly young adult male teacher-like voice. Use a slightly higher pitch, but do not sound like a child. Speak very slowly, clearly, and naturally for a beginner Japanese learner.",
      onStart: () => {
      setIsSpeaking(true);
    },
    onEnd: () => {
      setIsSpeaking(false);
    },
  }).catch((error) => {
    console.error("Shadowing audio playback failed.", error);
    setIsSpeaking(false);
    setSpeechError("例文の音声を再生できませんでした。");
  });
}

function handleStopShadowing() {
  stopGeminiTts();
  setIsSpeaking(false);

  if (recognition.current) {
    recognition.current.stop();
  } else {
    setIsRecording(false);
  }
}
async function evaluateShadowingAudio(
  audioBlob: Blob,
  recognizedText: string,
) {
  setIsEvaluatingShadowing(true);
  setSpeechError("");

  try {
    const formData = new FormData();

    formData.append(
      "audio",
      audioBlob,
      "shadowing.webm",
    );
    formData.append("targetSentence", shadowSentence);
    formData.append("transcript", recognizedText);
    formData.append("language", language);

    const response = await fetch(
      "/api/shadowing/evaluate",
      {
        method: "POST",
        body: formData,
      },
    );

    const result = (await response.json()) as
      | ShadowingEvaluation
      | { error?: string };

    if (!response.ok || !("pronunciationScore" in result)) {
  const apiError =
    "error" in result && result.error
      ? result.error
      : "";

  const isTemporaryGeminiError =
    response.status === 503 ||
    apiError.includes("503") ||
    apiError.toLowerCase().includes("high demand");

  setSpeechError(
    isTemporaryGeminiError
      ? language === "vi"
        ? "Dịch vụ AI hiện đang quá tải. Vui lòng thử lại sau."
        : "AIサービスが混み合っています。時間をおいてもう一度お試しください。"
      : language === "vi"
        ? "Không thể chấm điểm phần luyện nói đuổi. Vui lòng thử lại."
        : "シャドウイングの採点に失敗しました。もう一度お試しください。",
  );

  return;
}

    const total = Math.round(
    result.pronunciationScore * 0.35 +
    result.rhythmScore * 0.2 +
    result.fluencyScore * 0.2 +
    result.reproductionScore * 0.25,
    );

    setScore({
      total,
      pronunciation: result.pronunciationScore,
      rhythm: result.rhythmScore,
      fluency: result.fluencyScore,
      reproduction: result.reproductionScore,
      feedbackJa: result.feedbackJa,
    });
    const user = currentUser.current;
const attemptId =
  shadowAttemptId.current ?? window.crypto.randomUUID();

shadowAttemptId.current = attemptId;
shadowScoreUserId.current = user?.uid ?? null;
setIsShadowScoreSaved(false);
setShadowScoreSaveError("");

if (user) {
  void saveShadowingScoreForUser(
    user,
    attemptId,
    total,
  );
} else {
  setShadowScoreSaveError(
    "採点結果を保存するにはログインしてください。",
  );
}
  } catch (error) {
    console.error(
      "Shadowing audio evaluation failed.",
      error,
    );

    const errorText =
  error instanceof Error ? error.message : "";

const isTemporaryGeminiError =
  errorText.includes("503") ||
  errorText.toLowerCase().includes("high demand");

setSpeechError(
  isTemporaryGeminiError
    ? language === "vi"
      ? "Dịch vụ AI hiện đang quá tải. Vui lòng thử lại sau."
      : "AIサービスが混み合っています。時間をおいてもう一度お試しください。"
    : language === "vi"
      ? "Không thể chấm điểm phần luyện nói đuổi. Vui lòng thử lại."
      : "シャドウイングの採点に失敗しました。もう一度お試しください。",
);
  } finally {
    setIsEvaluatingShadowing(false);
  }
}
function handleRetryShadowingEvaluation() {
  const audioBlob = shadowAudioBlob.current;
  const recognizedText = transcriptRef.current.trim();

  if (
    !audioBlob ||
    audioBlob.size === 0 ||
    !recognizedText ||
    isEvaluatingShadowing
  ) {
    return;
  }

  setSpeechError("");

  void evaluateShadowingAudio(
    audioBlob,
    recognizedText,
  );
}

  async function handleRecordShadowing() {
    if (recognition.current) {
      recognition.current?.stop();
      return;
    }

    const speechWindow = window as WindowWithSpeechRecognition;
    const Recognition =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setSpeechError("このブラウザーはWeb Speech APIの音声認識に対応していません。");
      return;
    }
    let mediaStream: MediaStream;

try {
  mediaStream = await navigator.mediaDevices.getUserMedia({
    audio: true,
  });
} catch (error) {
  console.error("Microphone access failed.", error);
  setSpeechError(
    "マイクを使用できません。ブラウザーの許可を確認してください。",
  );
  return;
}

shadowAudioStream.current = mediaStream;
shadowAudioChunks.current = [];

const mediaRecorder = new MediaRecorder(mediaStream);

mediaRecorder.ondataavailable = (event) => {
  if (event.data.size > 0) {
    shadowAudioChunks.current.push(event.data);
  }
};

mediaRecorder.onstop = () => {
  const recordedAudio = new Blob(
  shadowAudioChunks.current,
  {
    type: mediaRecorder.mimeType || "audio/webm",
  },
);

shadowAudioBlob.current = recordedAudio;

const recognizedText = transcriptRef.current.trim();

if (recognizedText && recordedAudio.size > 0) {


  void evaluateShadowingAudio(
    recordedAudio,
    recognizedText,
  );
}

  shadowAudioStream.current?.getTracks().forEach((track) => {
    track.stop();
  });

  shadowAudioStream.current = null;
  shadowMediaRecorder.current = null;
};

shadowMediaRecorder.current = mediaRecorder;
mediaRecorder.start();

    const instance = new Recognition();
    instance.lang = "ja-JP";
    instance.continuous = false;
    instance.interimResults = true;
    instance.onresult = (event) => {
      let recognizedText = "";
      for (let index = 0; index < event.results.length; index += 1) {
        recognizedText += event.results[index][0]?.transcript ?? "";
      }
      transcriptRef.current = recognizedText.trim();
      setTranscript(transcriptRef.current);
    };
    instance.onerror = (event) => {
      recognitionFailed.current = true;
      setSpeechError(getSpeechRecognitionError(event.error));
      setIsRecording(false);
    };
    instance.onend = () => {
      recognition.current = null;
      setIsRecording(false);
      if (
  shadowMediaRecorder.current &&
  shadowMediaRecorder.current.state !== "inactive"
) {
  shadowMediaRecorder.current.stop();
}
      if (recognitionFailed.current) return;

      const recognizedText = transcriptRef.current.trim();
      if (!recognizedText) {
        setSpeechError("音声を認識できませんでした。もう一度録音してください。");
        return;
      }
      
      shadowAttemptId.current = window.crypto.randomUUID();
      const user = currentUser.current;
      shadowScoreUserId.current = user?.uid ?? null;
      setIsShadowScoreSaved(false);
      setShadowScoreSaveError("");
    };

    recognition.current = instance;
    recognitionFailed.current = false;
    transcriptRef.current = "";
    setTranscript("");
    setSpeechError("");
    setScore({
  total: null,
  pronunciation: null,
  rhythm: null,
  fluency: null,
  reproduction: null,
  feedbackJa: "",
});
    setIsRecording(true);
    try {
      instance.start();
    } catch (error) {
      console.error("Web Speech API could not start.", error);
      recognition.current = null;
      setIsRecording(false);
      setSpeechError("録音を開始できませんでした。マイクの設定を確認してください。");
    }
  }

  const hiyokoMood =
    state === "praise"
      ? "praise"
      : state === "thinking"
        ? "thinking"
        : state === "speaking"
          ? "speaking"
          : "idle";

  return (
    <main
  style={{
    backgroundImage:
      level === 2
        ? "url('/images/blue-sky-classroom.webp')"
        : "url('/images/bird-house-classroom.png')",
  }}
  className={`relative isolate min-h-svh overflow-y-auto bg-cover bg-center bg-no-repeat px-3 pb-5 pt-4 sm:px-6 sm:pb-7 sm:pt-5 lg:h-svh lg:min-h-0 ${
    level === 2
      ? "bg-[#8bcbea]"
      : "bg-[#4d3324]"
  }`}
>

      <div className="relative mx-auto flex min-h-[calc(100svh-2.25rem)] max-w-[1440px] flex-col lg:min-h-0">
        <header className="relative z-20 grid grid-cols-[auto_1fr_auto] items-center gap-2 sm:gap-4">
          <a
            href="/levels"
            onClick={() => {
  sessionStorage.setItem("startNewConversation", "true");
}}

            className="inline-flex size-10 items-center justify-center rounded-full border border-white/60 bg-[#fff9ef]/90 text-[#5b3b28] shadow-md transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39] sm:size-11"
            aria-label={uiText.backToLevels}
          >
            <ArrowLeft aria-hidden="true" className="size-5" />
          </a>

          <div className="rounded-2xl border border-[#f2dfc5]/80 bg-[#fffaf4]/90 px-2 py-2 text-center shadow-[0_4px_12px_rgba(51,26,13,0.25)] backdrop-blur-sm sm:rounded-full sm:px-6 sm:py-2.5">
            <h1 className="text-sm font-black text-[#34251c] sm:text-lg md:text-xl">
              {level === 2
  ? language === "vi"
    ? "🐔 Lớp hội thoại tiếng Nhật của cô MAMA"
    : "🐔 MAMA先生の日本語会話教室"
  : language === "vi"
    ? "🐣 Lớp hội thoại tiếng Nhật của thầy HIYOKO"
    : "🐣 HIYOKO先生の日本語会話教室"}
            </h1>
            <p className="mt-0.5 text-[11px] font-bold tracking-wide text-[#765b47] sm:text-sm">
              {level === 2
  ? "Level 2 Blue Sky"
  : "Level 1 Bird House"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className="inline-flex size-10 items-center justify-center rounded-full border border-white/60 bg-[#fff9ef]/90 text-[#5b3b28] shadow-md transition hover:-translate-y-0.5 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39] sm:size-11"
            aria-label={uiText.viewHistory}
          >
            <History aria-hidden="true" className="size-5" />
          </button>
        </header>

<div className="relative z-20 mt-3 flex flex-wrap items-center justify-center gap-3">
        <nav
          aria-label={
  language === "vi"
    ? "Chế độ học"
    : "レッスンモード"
}
          role="tablist"
          className="relative z-20 flex w-fit rounded-full border border-white/40 bg-black/20 p-1 shadow-lg backdrop-blur-md"
        >
          <ModeTab
            selected={mode === "conversation"}
            disabled={
              isHistoryLoading ||
              isThinking ||
              isSaving ||
              isEvaluatingConversation
            }
            onClick={() => handleModeChange("conversation")}
          >
            {uiText.conversation}
          </ModeTab>
          <ModeTab
            selected={mode === "shadowing"}
            disabled={
              isHistoryLoading ||
              isThinking ||
              isSaving ||
              isEvaluatingConversation
            }
            onClick={() => handleModeChange("shadowing")}
          >
            {uiText.shadowing}
          </ModeTab>
        </nav>
        {completedTurns < 20 && (
  <p className="whitespace-nowrap rounded-full bg-white/90 px-4 py-2 text-sm font-bold text-[#3b2a1f] shadow-md">
    {uiText.remaining(20 - completedTurns)}
  </p>
)}
              <button
                type="button"
                onClick={() => void handleEndConversation()}
                disabled={
                  completedTurns < 20 ||
                  isThinking ||
                  isSaving ||
                  isHistoryLoading ||
                  isEvaluatingConversation ||
                  !messages.some((message) => message.role === "user") ||
                  !persistenceReady.current
                }
                className="inline-flex min-h-10 items-center justify-center rounded-full bg-[#fff7e8] px-5 text-sm font-bold text-[#573d2c] shadow transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isEvaluatingConversation
  ? uiText.evaluating
  : uiText.finishAndScore}
              </button>
        </div>

        {isHistoryLoading ? (
          <p
            role="status"
            className="relative z-20 mx-auto mt-2 rounded-full bg-[#fffaf2]/90 px-4 py-2 text-sm font-bold text-[#493a2e]"
          >
            {uiText.loadingHistory}
          </p>
        ) : null}
        {persistenceError ? (
          <p
            role="alert"
            className="relative z-20 mx-auto mt-2 rounded-2xl bg-[#fffaf2]/95 px-4 py-2 text-center text-sm font-bold text-[#8d332b]"
          >
            {persistenceError}
            {!currentUser.current && !isHistoryLoading ? (
              <>
                {" "}
                <Link href="/login" className="underline">
                  ログイン
                </Link>
              </>
            ) : null}
          </p>
        ) : null}

        <section
          aria-label={mode === "conversation" ? "会話レッスン" : "シャドウイング"}
          className="relative flex flex-1 flex-col"
        >
          <div
  className={`relative z-10 mx-auto grid w-full flex-1 grid-cols-1 items-center gap-5 py-5 sm:gap-7 md:max-w-[1180px] md:grid-cols-[minmax(220px,0.8fr)_minmax(0,1.2fr)] md:gap-10 md:py-8 ${
    level === 2
      ? "-translate-y-[30px] sm:-translate-y-[45px] md:-translate-y-[70px]"
      : ""
  }`}
>
            <div
  className={`relative z-10 flex items-end justify-center ${
    level === 2
      ? "h-[340px] sm:h-[430px] md:h-[520px]"
      : "h-[155px] sm:h-[210px] md:h-[300px]"
  }`}
>
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2 text-3xl transition-opacity ${state === "praise" ? "sparkle-burst opacity-100" : "opacity-0"}`}
              >
                ✨
              </span>
              <div
  className={`flex shrink-0 items-end justify-center overflow-visible ${
    level === 2
      ? "h-[340px] w-[280px] sm:h-[430px] sm:w-[350px] md:h-[520px] md:w-[420px]"
      : "h-[220px] w-[220px] sm:h-[280px] sm:w-[280px] md:h-[360px] md:w-[360px]"
  }`}
>
  {level === 2 ? (
  <MamaTeacher className="h-full w-full origin-bottom -translate-y-[20px] scale-75 sm:-translate-y-[30px] md:-translate-y-[40px]" />
) : (
    <HiyokoTeacher
      mood={hiyokoMood}
      className="origin-bottom scale-[0.68] sm:scale-[0.9] md:scale-100"
    />
  )}
</div>

              <p
  className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#fffaf0]/85 px-3 py-1 text-[10px] font-bold text-[#5b412f] shadow-sm sm:text-xs ${
    level === 2 ? "bottom-[40px]" : "-bottom-1"
  }`}
>
  {level === 2 ? "MAMA先生" : "HIYOKO先生"}
</p>
            </div>

            {mode === "conversation" ? (
              <div
                role="tabpanel"
                aria-live="polite"
                className="relative mx-auto flex max-h-[312px] min-h-[190px] w-full max-w-[680px] items-center rounded-[26px] border border-white/30 bg-[#fffaf2]/35 px-5 py-5 text-center shadow-[0_12px_30px_rgba(45,24,14,0.2)] backdrop-blur-md sm:px-7 sm:py-7 md:h-[312px] md:w-[calc(100%+50px)] md:max-w-[730px] md:-translate-x-[50px] md:-translate-y-[10px] md:py-9"
              >
                <div className="max-h-full w-full space-y-3 overflow-y-auto text-left sm:space-y-4">
                  {messages.slice(-4).map((message) => (
                    <p
                      key={message.id}
                      className={`w-fit max-w-[94%] whitespace-pre-line rounded-2xl border border-white/35 px-4 py-3 text-sm font-bold leading-relaxed text-[#30251e] shadow-sm sm:text-base ${
                        message.role === "user"
                          ? "ml-auto rounded-br-sm bg-white/45"
                          : "mr-auto rounded-bl-sm bg-[#fffaf2]/60"
                      }`}
                    >
                      {message.text}
                    </p>
                  ))}
                  <div
  ref={messagesEndRef}
  aria-hidden="true"
/>
                </div>
              </div>
            ) : (
              <div
                role="tabpanel"
                aria-label="シャドウイング練習"
                className="relative mx-auto max-h-[420px] min-h-[280px] w-full max-w-[680px] overflow-y-auto rounded-[26px] border border-white/30 bg-[#fffaf2]/35 px-5 py-4 shadow-[0_12px_30px_rgba(45,24,14,0.2)] backdrop-blur-md sm:px-7 md:h-[390px] md:w-[calc(100%+50px)] md:max-w-[730px] md:-translate-x-[50px] md:-translate-y-[10px] md:py-5"
              >
                <ShadowingPanel
                  language={language}
                  sentence={shadowSentence}
                  score={score}
                  transcript={transcript}
                  speechError={speechError}
                  isSpeaking={isSpeaking}
                  isRecording={isRecording}
                  isEvaluating={isEvaluatingShadowing}
                  isSavingScore={isSavingShadowScore}
                  isScoreSaved={isShadowScoreSaved}
                  scoreSaveError={shadowScoreSaveError}
                  onPlay={handlePlaySentence}
                  onRecord={handleRecordShadowing}
                  onStop={handleStopShadowing}
                  onNext={handleNextShadowingSentence}
                  onRetryEvaluation={handleRetryShadowingEvaluation}
                  onRetrySave={() => void handleRetryShadowScoreSave()}
                />
              </div>
            )}
          </div>
        </section>

        {mode === "conversation" ? (
          <section
            aria-label={
  language === "vi"
    ? "Thực hành hội thoại"
    : "会話する"
}
            className={`relative z-[9999] flex w-full max-w-[950px] flex-col items-center gap-3 sm:gap-4 ${
  level === 2
  ? "-translate-y-[100px] sm:-translate-y-[130px] md:-translate-y-[160px]"
  : "sm:mt-5"
}`}
          >
          
          <form
  onSubmit={handleMessageSubmit}
  className="flex w-full items-end gap-2 sm:gap-3"
>
  <Input
    id="chat-message"
    aria-label={
  language === "vi"
    ? "Tin nhắn"
    : "メッセージ"
}
    value={draftMessage}
    onChange={(event) =>
      setDraftMessage(event.target.value)
    }
    maxLength={2000}
    disabled={
      isThinking ||
      isSaving ||
      isHistoryLoading ||
      isConversationEnded ||
      !persistenceReady.current
    }
    placeholder={uiText.inputPlaceholder}
    className="h-12 min-w-0 flex-1 -translate-y-15 rounded-full border-[#e9d8c5] bg-[#fffaf1]/95 px-5 text-sm font-bold text-[#392b20] placeholder:text-[#8a7867] sm:text-base"
  />

  <button
    type="submit"
    aria-label={uiText.send}
    disabled={
      isThinking ||
      isSaving ||
      isHistoryLoading ||
      isConversationEnded ||
      !persistenceReady.current ||
      draftMessage.trim().length === 0
    }
    className="inline-flex size-12 shrink-0 -translate-y-15 items-center justify-center rounded-full bg-[#416d54] text-white shadow-md transition hover:bg-[#315a43] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39]"
  >
    <Send aria-hidden="true" className="size-5" />
  </button>

  <div className="relative shrink-0 -translate-y-12">
    {(state === "listening" || errorMessage) && (
      <p
        role={errorMessage ? "alert" : "status"}
        aria-live="polite"
        className="absolute bottom-full right-0 mb-3 w-max max-w-[320px] rounded-xl bg-black/70 px-4 py-2 text-center text-sm font-bold text-white shadow-lg"
      >
        {errorMessage
  ? errorMessage
  : uiText.speak}
      </p>
    )}

    <button
      type="button"
      aria-label={
  state === "listening"
    ? uiText.stopListening
    : uiText.startSpeaking
}
      aria-pressed={state === "listening"}
      onClick={handleMicrophone}
      disabled={
        isThinking ||
        isConversationEnded ||
        isHistoryLoading
      }
      className={`group flex size-[110px] cursor-pointer items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 sm:size-[126px] ${
        state === "listening"
          ? "bg-[#ed9b52]/20"
          : "bg-transparent"
      }`}
    >
      <span
        className={`pointer-events-none flex size-[76px] items-center justify-center rounded-full border-[5px] border-[#f5e8d7] shadow-[0_8px_20px_rgba(42,24,15,0.35),inset_0_2px_0_rgba(255,255,255,0.8)] transition duration-200 group-hover:-translate-y-1 group-hover:scale-105 sm:size-[94px] ${
          state === "listening"
            ? "bg-[#ed9b52] text-white listening-pulse"
            : "bg-gradient-to-b from-white to-[#e6edf2] text-[#344b69]"
        }`}
      >
        {state === "listening" ? (
          <MicOff
            aria-hidden="true"
            className="size-8 sm:size-10"
          />
        ) : (
          <Mic
            aria-hidden="true"
            className="size-8 sm:size-10"
          />
        )}
      </span>
    </button>
  </div>
</form>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {isConversationEnded ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowScoreCard(true)}
                  className="inline-flex min-h-10 items-center justify-center rounded-full bg-[#fff7e8] px-5 text-sm font-bold text-[#573d2c] shadow transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39]"
                >
                  {uiText.viewScore}
                </button>
                {isScoreSaved ? (
                  <button
                    type="button"
                    onClick={handleNewConversation}
                    className="inline-flex min-h-10 items-center justify-center rounded-full bg-[#416d54] px-5 text-sm font-bold text-white shadow transition hover:bg-[#315a43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39]"
                  >
                    {uiText.newConversation}
                  </button>
                ) : null}
              </>
) : null}
          </div>
          {evaluationError ? (
            <p role="alert" className="text-sm font-bold text-[#fff0e8]">
              {evaluationError}
            </p>
          ) : null}
          {scoreSaveError && !showScoreCard ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <p role="alert" className="text-sm font-bold text-[#fff0e8]">
                {scoreSaveError}
              </p>
              <button
                type="button"
                onClick={() => void handleRetryScoreSave()}
                disabled={isSavingScore}
                className="rounded-full bg-[#fff7e8] px-4 py-2 text-sm font-bold text-[#573d2c] disabled:opacity-50"
              >
                {isSavingScore ? uiText.saving : uiText.retrySave}
              </button>
            </div>
          ) : null}
          {errorMessage ? (
            <p role="alert" className="text-sm font-bold text-[#fff0e8]">
              {errorMessage}
            </p>
          ) : null}
          </section>
        ) : null}
      </div>

      {showHistory ? (
        <HistoryDialog
          messages={messages}
          onClose={() => setShowHistory(false)}
        />
      ) : null}
      {showScoreCard && conversationScore ? (
        <ConversationScoreDialog
          language={language}
          score={conversationScore}
          isSaved={isScoreSaved}
          isSaving={isSavingScore}
          saveError={scoreSaveError}
          onRetrySave={() => void handleRetryScoreSave()}
          onClose={() => setShowScoreCard(false)}
        />
      ) : null}
      {showLevelUpModal ? (
        <LevelUpDialog
  onClose={() => setShowLevelUpModal(false)}
  onGoToLevels={handleNewConversation}
/>
      ) : null}
    </main>
  );
}

function ModeTab({
  selected,
  disabled,
  onClick,
  children,
}: {
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-10 rounded-full px-5 text-sm font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50 sm:px-7 ${
        selected
          ? "bg-[#fff8ea] text-[#513a27] shadow-md"
          : "text-white/90 hover:bg-white/15"
      }`}
    >
      {children}
    </button>
  );
}

function ShadowingPanel({
  language,
  sentence,
  score,
  transcript,
  speechError,
  isSpeaking,
  isRecording,
  isEvaluating,
  isSavingScore,
  isScoreSaved,
  scoreSaveError,
  onPlay,
  onRecord,
  onStop,
  onNext,
  onRetryEvaluation,
  onRetrySave,
}: {
  language: "ja" | "vi";
  sentence: string;
  score: ShadowingScore;
  transcript: string;
  speechError: string;
  isSpeaking: boolean;
  isRecording: boolean;
  isEvaluating: boolean;
  isSavingScore: boolean;
  isScoreSaved: boolean;
  scoreSaveError: string;
  onPlay: () => void;
  onRecord: () => void;
  onStop: () => void;
  onNext: () => void;
  onRetryEvaluation: () => void;
  onRetrySave: () => void;
}) {
  const scoreItems = [
  [
    language === "vi" ? "Phát âm" : "発音",
    score.pronunciation,
  ],
  [
    language === "vi" ? "Nhịp điệu" : "リズム",
    score.rhythm,
  ],
  [
    language === "vi" ? "Độ trôi chảy" : "流暢さ",
    score.fluency,
  ],
  [
    language === "vi" ? "Độ chính xác" : "再現率",
    score.reproduction,
  ],
] as const;

  return (
    <div className="space-y-3 sm:space-y-4">
      <label
        htmlFor="shadow-sentence"
        className="block text-xs font-extrabold tracking-wide text-[#604a38] sm:text-sm"
      >
        {language === "vi" ? "Câu mẫu" : "例文"}
      </label>
      <textarea
        id="shadow-sentence"
        value={sentence}
        readOnly
        rows={2}
        className="w-full resize-none rounded-2xl border border-white/50 bg-white/45 px-4 py-3 text-base font-bold leading-relaxed text-[#30251e] outline-none focus-visible:ring-2 focus-visible:ring-[#9a6d3e] sm:text-lg"
      />

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onPlay}
          disabled={isRecording}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#416d54] px-4 text-sm font-bold text-white shadow transition hover:bg-[#315a43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Volume2 aria-hidden="true" className="size-4" />
          {isSpeaking
  ? language === "vi"
    ? "Đang phát..."
    : "再生中..."
  : language === "vi"
    ? "Phát"
    : "再生"}
        </button>
        <button
          type="button"
          onClick={onRecord}
          disabled={
  isSpeaking ||
  isSavingScore ||
  (score.reproduction !== null && !isScoreSaved)
}
          aria-pressed={isRecording}
          className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-bold shadow transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39] ${
            isRecording
              ? "bg-[#bb4d3e] text-white hover:bg-[#9f3d32]"
              : "bg-[#fff7e8] text-[#573d2c] hover:bg-white"
          } disabled:cursor-not-allowed disabled:opacity-50`}
        >
          <Mic aria-hidden="true" className="size-4" />
          {isRecording
  ? language === "vi"
    ? "Đang ghi âm..."
    : "録音中..."
  : language === "vi"
    ? "Ghi âm"
    : "録音"}
        </button>
        <button
          type="button"
          onClick={onStop}
          disabled={isEvaluating}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-black/10 px-4 text-sm font-bold text-[#493a2e] transition hover:bg-black/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39]"
        >
          <Square aria-hidden="true" className="size-3.5" />
          {language === "vi" ? "Dừng" : "停止"}
        </button>
      </div>

      <div className="rounded-2xl border border-white/40 bg-white/35 p-3 sm:p-4">
        <p className="text-xs font-extrabold tracking-wide text-[#604a38] sm:text-sm">
          {language === "vi" ? "Văn bản nhận dạng" : "文字起こし"}
        </p>
        <p
          aria-live="polite"
          className="mt-2 min-h-7 text-sm font-bold leading-relaxed text-[#30251e] sm:text-base"
        >
          {transcript ||
  (language === "vi"
    ? "Sau khi ghi âm, văn bản nhận dạng sẽ hiển thị tại đây."
    : "録音すると、ここに文字起こしが表示されます。")}
        </p>
        {speechError ? (
  <div className="mt-3">
    <p
      role="alert"
      className="text-sm font-bold text-[#8d332b]"
    >
      {speechError}
    </p>

    {transcript ? (
      <button
        type="button"
        onClick={onRetryEvaluation}
        disabled={isEvaluating}
        className="mt-3 rounded-full bg-[#416d54] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#315a43] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isEvaluating
          ? language === "vi"
            ? "Đang chấm lại..."
            : "再採点中..."
          : language === "vi"
            ? "Chấm điểm lại"
            : "もう一度採点する"}
      </button>
    ) : null}
  </div>
) : null}
      </div>

      <div className="rounded-2xl border border-white/40 bg-white/35 p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-extrabold text-[#493a2e]">{language === "vi" ? "Điểm" : "スコア"}</h3>
          {isEvaluating ? (
  <p
    role="status"
    className="text-sm font-bold text-[#315a43]"
  >
    {language === "vi"
  ? "Đang chấm điểm..."
  : "採点しています…"}
  </p>
) : null}
          <p className="text-sm font-black text-[#315a43]">
            {language === "vi" ? "Tổng điểm" : "総合点"} <span className="text-xl">{score.total ?? "—"}</span>
            <span className="text-xs"> / 100</span>
          </p>
        </div>
        <p className="mb-3 text-xs font-semibold text-[#604a38]">
          {language === "vi"
  ? "Tổng điểm được tính từ phát âm, nhịp điệu, độ trôi chảy và độ chính xác."
  : "総合点は、発音・リズム・流暢さ・再現率から計算しています。"}
        </p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          {scoreItems.map(([label, value]) => (
            <div key={label}>
              <div className="mb-1 flex justify-between text-xs font-bold text-[#5d4c3e]">
                <span>{label}</span>
                <span>{value === null
  ? language === "vi"
    ? "Chưa có"
    : "未実装"
  : value}</span>
              </div>
              {value !== null ? (
                <div
                  role="progressbar"
                  aria-label={label}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={value}
                  className="h-2 overflow-hidden rounded-full bg-white/55"
                >
                  <div
                    className="h-full rounded-full bg-[#5b936d] transition-[width]"
                    style={{ width: `${value}%` }}
                  />
                </div>
              ) : null}
            </div>
          ))}
        </div>
        {score.feedbackJa ? (
  <div className="mt-4 rounded-2xl bg-[#eef4ec] p-3">
    <p className="text-xs font-extrabold text-[#315a43]">
      {language === "vi"
  ? "Lời khuyên của thầy HIYOKO"
  : "HIYOKO先生のアドバイス"}
    </p>
    <p className="mt-2 text-sm font-bold leading-relaxed text-[#493a2e]">
      {score.feedbackJa}
    </p>
  </div>
) : null}
        {score.reproduction !== null ? (
          <div className="mt-4 border-t border-white/50 pt-3">
            <div className="mb-3 flex justify-end">
  <button
    type="button"
    onClick={onNext}
    disabled={isEvaluating || isSavingScore}
    className="rounded-full bg-[#416d54] px-5 py-2 text-sm font-bold text-white transition hover:bg-[#315a43] disabled:cursor-not-allowed disabled:opacity-50"
  >
    {language === "vi" ? "Câu mẫu tiếp theo" : "つぎの例文"}
  </button>
</div>
            {isSavingScore ? (
              <p role="status" className="text-sm font-bold text-[#604a38]">
                {language === "vi"
  ? "Đang lưu tiến độ học tập..."
  : "学習進捗を保存しています…"}
              </p>
            ) : isScoreSaved ? (
              <p role="status" className="text-sm font-bold text-[#315a43]">
                {language === "vi"
  ? "Đã lưu tiến độ học tập."
  : "学習進捗を保存しました。"}
              </p>
            ) : null}
            {scoreSaveError ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <p role="alert" className="text-sm font-bold text-[#8d332b]">
                  {scoreSaveError}
                </p>
                <button
                  type="button"
                  onClick={onRetrySave}
                  disabled={isSavingScore}
                  className="rounded-full bg-[#416d54] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  保存を再試行
                </button>
                <Link
                  href="/login"
                  className="text-xs font-bold text-[#315a43] underline"
                >
                  ログイン
                </Link>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ConversationScoreDialog({
  language,
  score,
  isSaved,
  isSaving,
  saveError,
  onRetrySave,
  onClose,
}: {
  language: "ja" | "vi";
  score: ConversationScore;
  isSaved: boolean;
  isSaving: boolean;
  saveError: string;
  onRetrySave: () => void;
  onClose: () => void;
}) {
  const scoreItems = [
  [
    language === "vi" ? "Ngữ pháp" : "文法",
    score.grammarScore,
  ],
  [
    language === "vi" ? "Từ vựng" : "語彙",
    score.vocabularyScore,
  ],
  [
    language === "vi" ? "Độ tự nhiên" : "自然さ",
    score.naturalScore,
  ],
  [
    language === "vi" ? "Khả năng hội thoại" : "会話力",
    score.conversationScore,
  ],
] as const;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="conversation-score-title"
        className="w-full max-w-lg rounded-[28px] border border-white/70 bg-[#fffaf2]/95 p-5 shadow-2xl backdrop-blur-xl sm:p-7"
      >
        <header className="flex items-center justify-between gap-3">
          <h2
            id="conversation-score-title"
            className="text-xl font-black text-[#34251c]"
          >
            {language === "vi"
  ? "Điểm hội thoại"
  : "会話スコア"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={
  language === "vi"
    ? "Đóng bảng điểm"
    : "スコアを閉じる"
}
            className="inline-flex size-9 items-center justify-center rounded-full text-[#5b3b28] transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[#244d39]"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <div className="mt-4 rounded-2xl bg-[#e8f1df] px-4 py-4 text-center">
          <p className="text-sm font-bold text-[#4c6542]">{language === "vi"
  ? "Đánh giá tổng thể"
  : "総合評価"}</p>
          <p className="mt-1 text-4xl font-black text-[#315a43]">
            {score.totalScore}
            <span className="ml-1 text-base">/ 100</span>
          </p>
          <p className="mt-1 text-xs font-semibold text-[#5c7153]">
            {language === "vi"
  ? "Điểm trung bình của 4 mục"
  : "4項目の平均点です"}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {scoreItems.map(([label, value]) => (
            <div key={label}>
              <div className="mb-1.5 flex items-center justify-between text-sm font-bold text-[#493a2e]">
                <span>{label}</span>
                <span>{value} / 100</span>
              </div>
              <div
                role="progressbar"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={value}
                className="h-2.5 overflow-hidden rounded-full bg-[#e8dfd3]"
              >
                <div
                  className="h-full rounded-full bg-[#5b936d] transition-[width]"
                  style={{ width: `${value}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          {isSaving ? (
            <p role="status" className="text-sm font-semibold text-[#604a38]">
              {language === "vi"
  ? "Đang lưu kết quả..."
  : "Firestoreに保存しています…"}
            </p>
          ) : saveError ? (
            <div>
              <p role="alert" className="text-sm font-bold text-[#8d332b]">
                {saveError}
              </p>
              <button
                type="button"
                onClick={onRetrySave}
                className="mt-2 text-sm font-bold text-[#315a43] underline"
              >
                {language === "vi"
  ? "Thử lưu lại"
  : "保存を再試行"}
              </button>
            </div>
          ) : isSaved ? (
            <p role="status" className="text-sm font-semibold text-[#315a43]">
              {language === "vi"
  ? "Đã lưu kết quả."
  : "Firestoreに保存しました。"}
            </p>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto min-h-10 rounded-full bg-[#416d54] px-5 text-sm font-bold text-white transition hover:bg-[#315a43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39]"
          >
        {language === "vi" ? "Đóng" : "閉じる"}
          </button>
        </div>
      </section>
    </div>
  );
}

function LevelUpDialog({
  onClose,
  onGoToLevels,
}: {
  onClose: () => void;
  onGoToLevels: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="level-up-title"
        className="w-full max-w-md rounded-[28px] border border-white/80 bg-[#fffaf2] p-6 text-center shadow-2xl sm:p-8"
      >
        <p aria-hidden="true" className="text-5xl">
          🎉
        </p>
        <h2
          id="level-up-title"
          className="mt-4 text-2xl font-black text-[#315a43]"
        >
          Level2 解放
        </h2>
        <p className="mt-3 text-sm font-semibold leading-7 text-[#60766a]">
          会話とシャドウイングの目標を達成しました。レベル選択画面で進捗を確認できます。
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-full bg-[#eef4ec] px-5 text-sm font-bold text-[#46624b] transition hover:bg-[#e3eddf] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39]"
          >
            閉じる
          </button>
          <Link
            href="/levels"
            onClick={() => {
  onGoToLevels();
  onClose();
}}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#416d54] px-5 text-sm font-bold text-white transition hover:bg-[#315a43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39]"
          >
            レベルを見る
            <ArrowLeft aria-hidden="true" className="size-4 rotate-180" />
          </Link>
        </div>
      </section>
    </div>
  );
}

function HistoryDialog({
  messages,
  onClose,
}: {
  messages: ChatMessage[];
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="conversation-history-title"
        className="w-full max-w-lg rounded-[28px] border border-white/70 bg-[#fffaf2]/95 p-5 shadow-2xl backdrop-blur-xl sm:p-7"
      >
        <header className="flex items-center justify-between gap-3">
          <h2
            id="conversation-history-title"
            className="text-xl font-black text-[#34251c]"
          >
            会話履歴
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="履歴を閉じる"
            className="inline-flex size-9 items-center justify-center rounded-full text-[#5b3b28] transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[#244d39]"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>
        <div className="mt-4 max-h-[55svh] space-y-3 overflow-y-auto pr-1">
          {messages.map((message) => (
            <p
              key={message.id}
              className={`w-fit max-w-[90%] rounded-2xl px-4 py-3 text-sm font-semibold leading-relaxed text-[#30251e] ${
                message.role === "user"
                  ? "ml-auto bg-[#e6f0df]"
                  : "mr-auto bg-white/80"
              }`}
            >
              {message.text}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}

function VoiceWave({ active }: { active: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`voice-wave hidden h-12 items-center gap-1 sm:flex ${active ? "voice-wave--active" : ""}`}
    >
      {Array.from({ length: 13 }, (_, index) => (
        <span
          key={index}
          style={{
            height: `${14 + ((index * 17) % 30)}px`,
            animationDelay: `${index * 45}ms`,
          }}
        />
      ))}
    </div>
  );
}
