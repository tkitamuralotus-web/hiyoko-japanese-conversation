import { adminAuth, adminDb } from "@/lib/firebase-admin";

export const runtime = "nodejs";

type HiyokoLevel = 1 | 2;

function isHiyokoLevel(
  value: unknown,
): value is HiyokoLevel {
  return value === 1 || value === 2;
}

async function deleteScoresForLevel(
  uid: string,
  collectionName:
    | "conversationScores"
    | "shadowingScores",
  level: HiyokoLevel,
) {
  while (true) {
    const snapshot = await adminDb
      .collection("users")
      .doc(uid)
      .collection(collectionName)
      .where("level", "==", level)
      .limit(400)
      .get();

    if (snapshot.empty) {
      return;
    }

    const batch = adminDb.batch();

    snapshot.docs.forEach((document) => {
      batch.delete(document.ref);
    });

    await batch.commit();
  }
}

export async function POST(request: Request) {
  try {
    const authorization =
      request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return Response.json(
        { error: "ログインが必要です。" },
        { status: 401 },
      );
    }

    const body = (await request.json()) as {
      level?: unknown;
    };

    if (!isHiyokoLevel(body.level)) {
      return Response.json(
        {
          error:
            "Level 1またはLevel 2を指定してください。",
        },
        { status: 400 },
      );
    }

    const level = body.level;

    const idToken = authorization.slice(
      "Bearer ".length,
    );

    const decodedToken =
      await adminAuth.verifyIdToken(idToken);

    const uid = decodedToken.uid;

    const progressReference = adminDb
      .collection("users")
      .doc(uid)
      .collection("progress")
      .doc(`level-${level}`);

    const progressSnapshot =
      await progressReference.get();

    const currentProgress =
      progressSnapshot.data();

    /*
     * 解放済みLevelと現在Levelはそのまま残します。
     * 点数・回数・直近20件の計算用データだけを
     * 初期化します。
     */
    const currentLevel =
      typeof currentProgress?.currentLevel === "number"
        ? currentProgress.currentLevel
        : level;

    const unlockedLevels =
      Array.isArray(currentProgress?.unlockedLevels)
        ? currentProgress.unlockedLevels
        : level === 2
          ? [1, 2]
          : [1];

    await Promise.all([
      deleteScoresForLevel(
        uid,
        "conversationScores",
        level,
      ),
      deleteScoresForLevel(
        uid,
        "shadowingScores",
        level,
      ),
    ]);

    await progressReference.set(
      {
        currentLevel,
        unlockedLevels,
        conversationCount: 0,
        shadowingCount: 0,
        conversationAverage: 0,
        shadowingAverage: 0,
        _conversationScoreWindow: [],
        _shadowingScoreWindow: [],
      },
      { merge: true },
    );

    return Response.json({
      success: true,
      level,
      currentLevel,
      unlockedLevels,
    });
  } catch (error) {
    console.error(
      "Failed to reset student scores.",
      error,
    );

    return Response.json(
      {
        error:
          "点数をリセットできませんでした。",
      },
      { status: 500 },
    );
  }
}