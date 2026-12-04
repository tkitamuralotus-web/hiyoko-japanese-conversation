import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { requireAdmin } from "@/lib/require-admin";

type RouteContext = {
  params: Promise<{
    uid: string;
  }>;
};

function serializeDocument(
  document: FirebaseFirestore.QueryDocumentSnapshot
) {
  const data = document.data();

  return {
    id: document.id,
    ...data,
    createdAt:
      data.createdAt?.toDate?.()?.toISOString() ?? null,
  };
}

export async function GET(
  request: Request,
  context: RouteContext
) {
  try {
    await requireAdmin(request);

    const { uid } = await context.params;

    if (!uid) {
      return Response.json(
        { error: "学生のUIDが指定されていません。" },
        { status: 400 }
      );
    }

    const user = await adminAuth.getUser(uid);

    if (user.customClaims?.admin === true) {
      return Response.json(
        { error: "管理者アカウントは表示できません。" },
        { status: 403 }
      );
    }

    const userReference = adminDb
      .collection("users")
      .doc(uid);

    const [
      progressSnapshot,
      conversationScoresSnapshot,
      shadowingScoresSnapshot,
    ] = await Promise.all([
      userReference
        .collection("progress")
        .doc("summary")
        .get(),

      userReference
        .collection("conversationScores")
        .orderBy("createdAt", "desc")
        .limit(20)
        .get(),

      userReference
        .collection("shadowingScores")
        .orderBy("createdAt", "desc")
        .limit(20)
        .get(),
    ]);

    const progressData = progressSnapshot.data();

    const progress = {
      currentLevel:
        typeof progressData?.currentLevel === "number"
          ? progressData.currentLevel
          : 1,

      conversationCount:
        typeof progressData?.conversationCount === "number"
          ? progressData.conversationCount
          : 0,

      shadowingCount:
        typeof progressData?.shadowingCount === "number"
          ? progressData.shadowingCount
          : 0,

      conversationAverage:
        typeof progressData?.conversationAverage === "number"
          ? progressData.conversationAverage
          : 0,

      shadowingAverage:
        typeof progressData?.shadowingAverage === "number"
          ? progressData.shadowingAverage
          : 0,

      unlockedLevels: Array.isArray(
        progressData?.unlockedLevels
      )
        ? progressData.unlockedLevels
        : [1],
    };

    return Response.json({
      student: {
        uid: user.uid,
        email: user.email ?? "",
        displayName: user.displayName ?? "",
        disabled: user.disabled,
        createdAt: user.metadata.creationTime,
        lastSignInAt:
          user.metadata.lastSignInTime ?? null,
      },

      progress,

      conversationScores:
        conversationScoresSnapshot.docs.map(
          serializeDocument
        ),

      shadowingScores:
        shadowingScoresSnapshot.docs.map(
          serializeDocument
        ),
    });
  } catch (error) {
    console.error("Student detail error:", error);

    const message =
      error instanceof Error ? error.message : "";

    const status =
      message === "UNAUTHORIZED"
        ? 401
        : message === "FORBIDDEN"
          ? 403
          : message.includes("user-not-found")
            ? 404
            : 500;

    return Response.json(
      { error: "学生の詳細情報を取得できませんでした。" },
      { status }
    );
  }
}