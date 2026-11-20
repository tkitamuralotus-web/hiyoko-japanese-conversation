type PlayGeminiTtsOptions = {
  voice?: string;
  style?: string;
  onStart?: () => void;
  onEnd?: () => void;
};

let currentAudioContext: AudioContext | null = null;
let currentAbortController: AbortController | null = null;
let currentSources: AudioBufferSourceNode[] = [];

export async function playGeminiTts(
  text: string,
  options: PlayGeminiTtsOptions = {},
): Promise<void> {
  const trimmedText = text.trim();

  if (!trimmedText) return;

  stopGeminiTts();

  const abortController = new AbortController();
  currentAbortController = abortController;

  const response = await fetch("/api/tts/stream", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: trimmedText,
      voice: options.voice ?? "Leda",
      style:
        options.style ??
        "Warm, friendly, clear, and easy to understand. Speak slowly for a beginner language learner.",
    }),
    signal: abortController.signal,
  });

  if (!response.ok || !response.body) {
    const errorText = await response.text();
    throw new Error(
      errorText || "Gemini TTSのストリーミングに失敗しました。",
    );
  }

  const audioContext = new AudioContext({
    sampleRate: 24000,
  });

  currentAudioContext = audioContext;

  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }

  const reader = response.body.getReader();

  let nextStartTime = audioContext.currentTime;
  let hasStarted = false;
  let remainingByte: number | null = null;

  while (true) {
    const { done, value } = await reader.read();

    if (done) break;
    if (!value || value.length === 0) continue;

    let bytes = value;

    if (remainingByte !== null) {
      const combined = new Uint8Array(value.length + 1);
      combined[0] = remainingByte;
      combined.set(value, 1);
      bytes = combined;
      remainingByte = null;
    }

    if (bytes.length % 2 !== 0) {
      remainingByte = bytes[bytes.length - 1];
      bytes = bytes.slice(0, bytes.length - 1);
    }

    if (bytes.length === 0) continue;

    const sampleCount = bytes.length / 2;
    const floatSamples = new Float32Array(sampleCount);
    const dataView = new DataView(
      bytes.buffer,
      bytes.byteOffset,
      bytes.byteLength,
    );

    for (let index = 0; index < sampleCount; index += 1) {
      const sample = dataView.getInt16(index * 2, true);
      floatSamples[index] = sample / 32768;
    }

    const audioBuffer = audioContext.createBuffer(
      1,
      sampleCount,
      24000,
    );

    audioBuffer.copyToChannel(floatSamples, 0);

    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);

    currentSources.push(source);

    if (!hasStarted) {
      hasStarted = true;
      options.onStart?.();
      nextStartTime = audioContext.currentTime + 0.05;
    }

    source.start(nextStartTime);
    nextStartTime += audioBuffer.duration;
  }

  if (!hasStarted) {
    throw new Error("Gemini TTSから音声を取得できませんでした。");
  }

  const waitMilliseconds = Math.max(
    0,
    (nextStartTime - audioContext.currentTime) * 1000,
  );

  window.setTimeout(() => {
    if (currentAudioContext === audioContext) {
      stopGeminiTts();
      options.onEnd?.();
    }
  }, waitMilliseconds + 100);
}

export function stopGeminiTts(): void {
  currentAbortController?.abort();
  currentAbortController = null;

  for (const source of currentSources) {
    try {
      source.stop();
    } catch {
      // すでに停止している音声は無視します。
    }
  }

  currentSources = [];

  if (currentAudioContext) {
    void currentAudioContext.close();
    currentAudioContext = null;
  }
}