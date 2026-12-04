import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type DocumentData,
  type QuerySnapshot,
} from "firebase/firestore";
import { getFirebaseFirestore } from "@/lib/firebase";

const SCORE_WINDOW_SIZE = 20;
export type HiyokoLevel = 1 | 2;

export type LearningProgress = {
  currentLevel: number;
  conversationCount: number;
  shadowingCount: number;
  conversationAverage: number;
  shadowingAverage: number;
  unlockedLevels: number[];
};

export type ProgressUpdate = {
  progress: LearningProgress;
  leveledUp: boolean;
};

export type ConversationScoreRecord = {
  totalScore: number;
  grammarScore: number;
  vocabularyScore: number;
  naturalScore: number;
  conversationScore: number;
};

type ScoreWindowEntry = {
  id: string;
  totalScore: number;
};

type StoredLearningProgress = LearningProgress & {
  _conversationScoreWindow: ScoreWindowEntry[];
  _shadowingScoreWindow: ScoreWindowEntry[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isScore(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
  );
}

function hasLeveledUpConditions(progress: LearningProgress): boolean {
  return (
    progress.conversationAverage >= 80 &&
    progress.shadowingAverage >= 80
  );
}

function withUnlockedLevels(progress: LearningProgress): LearningProgress {
  const unlockedLevels = new Set(progress.unlockedLevels);
  unlockedLevels.add(1);
  const eligibleForLevelTwo = hasLeveledUpConditions(progress);
  if (eligibleForLevelTwo) unlockedLevels.add(2);

  return {
    ...progress,
    currentLevel: eligibleForLevelTwo
      ? Math.max(progress.currentLevel, 2)
      : progress.currentLevel,
    unlockedLevels: [...unlockedLevels].sort((a, b) => a - b),
  };
}

function parseLearningProgress(value: unknown): LearningProgress {
  if (!isRecord(value)) {
    throw new Error("Firestoreの学習進捗データが正しくありません。");
  }

  const {
    currentLevel,
    conversationCount,
    shadowingCount,
    conversationAverage,
    shadowingAverage,
    unlockedLevels,
  } = value;
  if (
    typeof currentLevel !== "number" ||
    !Number.isInteger(currentLevel) ||
    currentLevel < 1 ||
    typeof conversationCount !== "number" ||
    !Number.isInteger(conversationCount) ||
    conversationCount < 0 ||
    typeof shadowingCount !== "number" ||
    !Number.isInteger(shadowingCount) ||
    shadowingCount < 0 ||
    !isScore(conversationAverage) ||
    !isScore(shadowingAverage) ||
    !Array.isArray(unlockedLevels) ||
    !unlockedLevels.every(
      (level) =>
        typeof level === "number" &&
        Number.isInteger(level) &&
        level >= 1 &&
        level <= 5,
    )
  ) {
    throw new Error("Firestoreの学習進捗データが正しくありません。");
  }

  return withUnlockedLevels({
    currentLevel,
    conversationCount,
    shadowingCount,
    conversationAverage,
    shadowingAverage,
    unlockedLevels,
  });
}

function parseScoreWindow(value: unknown): ScoreWindowEntry[] | null {
  if (!Array.isArray(value) || value.length > SCORE_WINDOW_SIZE) return null;
  const entries: ScoreWindowEntry[] = [];
  for (const entry of value) {
    if (
      !isRecord(entry) ||
      typeof entry.id !== "string" ||
      !isScore(entry.totalScore)
    ) {
      return null;
    }
    entries.push({ id: entry.id, totalScore: entry.totalScore });
  }
  return entries;
}

function parseStoredProgress(
  value: unknown,
): StoredLearningProgress | null {
  const progress = parseLearningProgress(value);
  if (!isRecord(value)) return null;
  const conversationWindow = parseScoreWindow(value._conversationScoreWindow);
  const shadowingWindow = parseScoreWindow(value._shadowingScoreWindow);
  if (!conversationWindow || !shadowingWindow) return null;

  return {
    ...progress,
    _conversationScoreWindow: conversationWindow,
    _shadowingScoreWindow: shadowingWindow,
  };
}

function average(scores: number[]): number {
  return scores.length === 0
    ? 0
    : scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

function getScoreWindow(
  snapshot: QuerySnapshot<DocumentData>,
): ScoreWindowEntry[] {
  return snapshot.docs.flatMap((score) => {
    const totalScore = score.data().totalScore;
    return isScore(totalScore) ? [{ id: score.id, totalScore }] : [];
  });
}

function toPublicProgress(
  progress: StoredLearningProgress,
): LearningProgress {
  return {
    currentLevel: progress.currentLevel,
    conversationCount: progress.conversationCount,
    shadowingCount: progress.shadowingCount,
    conversationAverage: progress.conversationAverage,
    shadowingAverage: progress.shadowingAverage,
    unlockedLevels: progress.unlockedLevels,
  };
}

async function getInitialProgress(
  uid: string,
  level: HiyokoLevel,
): Promise<StoredLearningProgress> {
  const firestore = getFirebaseFirestore();
  const conversationScores = collection(
    firestore,
    "users",
    uid,
    "conversationScores",
  );
  const shadowingScores = collection(
    firestore,
    "users",
    uid,
    "shadowingScores",
  );
  const conversationScoresForLevel = query(
  conversationScores,
  where("level", "==", level),
);

const shadowingScoresForLevel = query(
  shadowingScores,
  where("level", "==", level),
);
  const [
    conversationCount,
    shadowingCount,
    recentConversationScores,
    recentShadowingScores,
  ] = await Promise.all([
    getCountFromServer(conversationScoresForLevel),
getCountFromServer(shadowingScoresForLevel),
    getDocs(
  query(
    conversationScores,
    where("level", "==", level),
    orderBy("createdAt", "desc"),
    limit(SCORE_WINDOW_SIZE),
  ),
),
    getDocs(
  query(
    shadowingScores,
    where("level", "==", level),
    orderBy("createdAt", "desc"),
    limit(SCORE_WINDOW_SIZE),
  ),
),
  ]);
  const conversationWindow = getScoreWindow(recentConversationScores);
  const shadowingWindow = getScoreWindow(recentShadowingScores);
  const progress = withUnlockedLevels({
    currentLevel: 1,
    conversationCount: conversationCount.data().count,
    shadowingCount: shadowingCount.data().count,
    conversationAverage: average(
      conversationWindow.map((score) => score.totalScore),
    ),
    shadowingAverage: average(
      shadowingWindow.map((score) => score.totalScore),
    ),
    unlockedLevels: [1],
  });

  return {
    ...progress,
    _conversationScoreWindow: conversationWindow,
    _shadowingScoreWindow: shadowingWindow,
  };
}

function getProgressReference(
  uid: string,
  level: HiyokoLevel,
) {
  return doc(
    getFirebaseFirestore(),
    "users",
    uid,
    "progress",
    `level-${level}`,
  );
}

function migrateProgress(
  existingProgress: LearningProgress,
  initial: StoredLearningProgress,
): StoredLearningProgress {
  const progress = withUnlockedLevels({
    ...existingProgress,
    conversationAverage: initial.conversationAverage,
    shadowingAverage: initial.shadowingAverage,
  });
  return {
    ...progress,
    _conversationScoreWindow: initial._conversationScoreWindow,
    _shadowingScoreWindow: initial._shadowingScoreWindow,
  };
}

export async function getLearningProgress(
  uid: string,
  level: HiyokoLevel = 1,
): Promise<LearningProgress> {
  const progressReference =
  getProgressReference(uid, level);
  const currentSnapshot = await getDoc(progressReference);
  const currentProgress = currentSnapshot.exists()
    ? parseStoredProgress(currentSnapshot.data())
    : null;
  if (currentProgress) return toPublicProgress(currentProgress);

  const initial = await getInitialProgress(
  uid,
  level,
);
  return runTransaction(getFirebaseFirestore(), async (transaction) => {
    const snapshot = await transaction.get(progressReference);
    if (!snapshot.exists()) {
      transaction.set(progressReference, initial);
      return toPublicProgress(initial);
    }

    const latestProgress = parseStoredProgress(snapshot.data());
    if (latestProgress) return toPublicProgress(latestProgress);

    const migrated = migrateProgress(
      parseLearningProgress(snapshot.data()),
      initial,
    );
    transaction.set(progressReference, migrated);
    return toPublicProgress(migrated);
  });
}

function addScoreToProgress(
  progress: StoredLearningProgress,
  category: "conversation" | "shadowing",
  scoreId: string,
  newScore: number,
  isNewScore: boolean,
  shouldEnterWindow: boolean,
): { progress: StoredLearningProgress; leveledUp: boolean } {
  const countKey =
    category === "conversation" ? "conversationCount" : "shadowingCount";
  const averageKey =
    category === "conversation" ? "conversationAverage" : "shadowingAverage";
  const windowKey =
    category === "conversation"
      ? "_conversationScoreWindow"
      : "_shadowingScoreWindow";
  const currentWindow = progress[windowKey];
  const existingIndex = currentWindow.findIndex(
    (score) => score.id === scoreId,
  );
  const nextWindow = shouldEnterWindow && existingIndex < 0
    ? [{ id: scoreId, totalScore: newScore }, ...currentWindow].slice(
        0,
        SCORE_WINDOW_SIZE,
      )
    : existingIndex >= 0
      ? currentWindow.map((score) =>
          score.id === scoreId ? { ...score, totalScore: newScore } : score,
        )
      : currentWindow;
  const nextProgress = withUnlockedLevels({
    ...progress,
    [countKey]: progress[countKey] + Number(isNewScore),
    [averageKey]: average(nextWindow.map((score) => score.totalScore)),
  });
  const storedProgress: StoredLearningProgress = {
    ...nextProgress,
    _conversationScoreWindow:
      category === "conversation"
        ? nextWindow
        : progress._conversationScoreWindow,
    _shadowingScoreWindow:
      category === "shadowing"
        ? nextWindow
        : progress._shadowingScoreWindow,
  };

  return {
    progress: storedProgress,
    leveledUp:
      !progress.unlockedLevels.includes(2) &&
      storedProgress.unlockedLevels.includes(2),
  };
}

async function saveScoreAndUpdateProgress(
  uid: string,
  scoreCollection:
    | "conversationScores"
    | "shadowingScores",
  scoreId: string,
  category:
    | "conversation"
    | "shadowing",
  level: HiyokoLevel,
  scoreFields: {
    totalScore: number;
    [key: string]: unknown;
  },
): Promise<ProgressUpdate> {
  await getLearningProgress(uid, level);

  const firestore = getFirebaseFirestore();
  const scoreReference = doc(
    firestore,
    "users",
    uid,
    scoreCollection,
    scoreId,
  );
  const progressReference =
  getProgressReference(uid, level);

  return runTransaction(firestore, async (transaction) => {
    const [scoreSnapshot, progressSnapshot] = await Promise.all([
      transaction.get(scoreReference),
      transaction.get(progressReference),
    ]);
    if (!progressSnapshot.exists()) {
      throw new Error("Firestoreの学習進捗データが見つかりません。");
    }
    const progress = parseStoredProgress(progressSnapshot.data());
    if (!progress) {
      throw new Error("Firestoreの学習進捗データが初期化されていません。");
    }
    const existingCreatedAt = scoreSnapshot.exists()
      ? scoreSnapshot.data().createdAt
      : null;
    const isNewScore = !scoreSnapshot.exists();
    const update = addScoreToProgress(
      progress,
      category,
      scoreId,
      scoreFields.totalScore,
      isNewScore,
      isNewScore || existingCreatedAt == null,
    );

    transaction.set(scoreReference, {
      ...scoreFields,
      createdAt: existingCreatedAt ?? serverTimestamp(),
    });
    transaction.set(progressReference, update.progress);
    return {
      progress: toPublicProgress(update.progress),
      leveledUp: update.leveledUp,
    };
  });
}

export function recordConversationScore(
  uid: string,
  conversationId: string,
  score: ConversationScoreRecord,
  messages: Array<{
    role: string;
    text: string;
  }>,
  level: HiyokoLevel,
): Promise<ProgressUpdate> {
  return saveScoreAndUpdateProgress(
    uid,
    "conversationScores",
    conversationId,
    "conversation",
    level,
    {
      ...score,
      messages,
      level,
    },
  );
}

export function recordShadowingScore(
  uid: string,
  attemptId: string,
  totalScore: number,
  level: HiyokoLevel,
): Promise<ProgressUpdate> {
  return saveScoreAndUpdateProgress(
    uid,
    "shadowingScores",
    attemptId,
    "shadowing",
    level,
    {
      totalScore,
      level,
    },
  );
}