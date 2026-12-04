import { adminAuth, adminDb } from "@/lib/firebase-admin";
import { requireAdmin } from "@/lib/require-admin";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    const result = await adminAuth.listUsers(1000);

    const studentUsers = result.users.filter(
  (user) => user.customClaims?.admin !== true
);

const students = await Promise.all(
  studentUsers.map(async (user) => {
    const userReference = adminDb
  .collection("users")
  .doc(user.uid);

const [userSnapshot, progressSnapshot, allowedEmailSnapshot] =
  await Promise.all([
    userReference.get(),

    userReference
      .collection("progress")
      .doc("summary")
      .get(),

    user.email
      ? adminDb
          .collection("allowedEmails")
          .doc(user.email.trim().toLowerCase())
          .get()
      : Promise.resolve(null),
  ]);

const userData = userSnapshot.data();
const progress = progressSnapshot.data();
const allowedEmailData = allowedEmailSnapshot?.data();

const className =
  typeof userData?.className === "string" &&
  userData.className.trim()
    ? userData.className.trim()
    : typeof allowedEmailData?.className === "string" &&
        allowedEmailData.className.trim()
      ? allowedEmailData.className.trim()
      : "クラス未設定";

    return {
      uid: user.uid,
      email: user.email ?? "",
      displayName: user.displayName ?? "",
      className,
      disabled: user.disabled,
      createdAt: user.metadata.creationTime,
      lastSignInAt: user.metadata.lastSignInTime ?? null,
      progress: {
        currentLevel:
          typeof progress?.currentLevel === "number"
            ? progress.currentLevel
            : 1,
        conversationCount:
          typeof progress?.conversationCount === "number"
            ? progress.conversationCount
            : 0,
        shadowingCount:
          typeof progress?.shadowingCount === "number"
            ? progress.shadowingCount
            : 0,
        conversationAverage:
          typeof progress?.conversationAverage === "number"
            ? progress.conversationAverage
            : 0,
        shadowingAverage:
          typeof progress?.shadowingAverage === "number"
            ? progress.shadowingAverage
            : 0,
        unlockedLevels: Array.isArray(progress?.unlockedLevels)
          ? progress.unlockedLevels
          : [1],
      },
    };
  })
);

    return Response.json({ students });
  } catch (error) {
    console.error("Student list error:", error);

    const message =
      error instanceof Error ? error.message : "";

    const status =
      message === "UNAUTHORIZED"
        ? 401
        : message === "FORBIDDEN"
          ? 403
          : 500;

    return Response.json(
      { error: "学生一覧を取得できませんでした。" },
      { status }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const administrator = await requireAdmin(request);
    const body = await request.json();

    const uid =
      typeof body.uid === "string"
        ? body.uid.trim()
        : "";

        const disabled = body.disabled === true;
            if (!uid) {
      return Response.json(
        { error: "学生のUIDを指定してください。" },
        { status: 400 }
      );
    }

    if (uid === administrator.uid) {
      return Response.json(
        { error: "自分自身の管理者アカウントは変更できません。" },
        { status: 400 }
      );
    }

    const targetUser = await adminAuth.getUser(uid);

    if (targetUser.customClaims?.admin === true) {
      return Response.json(
        { error: "管理者アカウントは変更できません。" },
        { status: 403 }
      );
    }

    const updatedUser = await adminAuth.updateUser(uid, {
      disabled,
    });

    if (disabled) {
      await adminAuth.revokeRefreshTokens(uid);
    }

    return Response.json({
      message: disabled
        ? "学生の利用を停止しました。"
        : "学生の利用を再開しました。",
      student: {
        uid: updatedUser.uid,
        email: updatedUser.email ?? "",
        disabled: updatedUser.disabled,
      },
    });
  } catch (error) {
    console.error("Student status update error:", error);

    const message =
      error instanceof Error ? error.message : "";

    const status =
      message === "UNAUTHORIZED"
        ? 401
        : message === "FORBIDDEN"
          ? 403
          : 500;

    return Response.json(
      { error: "学生の利用状態を変更できませんでした。" },
      { status }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const administrator = await requireAdmin(request);
    const body = await request.json();

    const uid =
      typeof body.uid === "string"
        ? body.uid.trim()
        : "";

    if (!uid) {
      return Response.json(
        { error: "学生のUIDを指定してください。" },
        { status: 400 }
      );
    }

    if (uid === administrator.uid) {
      return Response.json(
        { error: "自分自身の管理者アカウントは削除できません。" },
        { status: 400 }
      );
    }

    const targetUser = await adminAuth.getUser(uid);

    if (targetUser.customClaims?.admin === true) {
      return Response.json(
        { error: "管理者アカウントは削除できません。" },
        { status: 403 }
      );
    }

    await adminAuth.deleteUser(uid);

    return Response.json({
      message: "学生アカウントを削除しました。",
      uid,
    });
  } catch (error) {
    console.error("Student deletion error:", error);

    const message =
      error instanceof Error ? error.message : "";

    const status =
      message === "UNAUTHORIZED"
        ? 401
        : message === "FORBIDDEN"
          ? 403
          : 500;

    return Response.json(
      { error: "学生アカウントを削除できませんでした。" },
      { status }
    );
  }
}