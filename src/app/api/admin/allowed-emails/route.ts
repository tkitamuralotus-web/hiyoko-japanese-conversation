import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase-admin";
import { requireAdmin } from "@/lib/require-admin";

export async function GET(request: Request) {
  try {
    await requireAdmin(request);

    const snapshot = await adminDb
      .collection("allowedEmails")
      .orderBy("createdAt", "desc")
      .get();

    const allowedEmails = snapshot.docs.map((document) => {
      const data = document.data();

      return {
  id: document.id,
  email: data.email,
  className:
    typeof data.className === "string"
      ? data.className
      : "クラス未設定",
  enabled: data.enabled === true,
  createdAt: data.createdAt?.toDate?.()?.toISOString() ?? null,
};
    });

    return Response.json({ allowedEmails });
  } catch (error) {
    console.error("Allowed email list error:", error);

    const message =
      error instanceof Error ? error.message : "";

    const status =
      message === "UNAUTHORIZED"
        ? 401
        : message === "FORBIDDEN"
          ? 403
          : 500;

    return Response.json(
      { error: "許可メール一覧を取得できませんでした。" },
      { status }
    );
  }
}

export async function POST(request: Request) {
  try {
    const administrator = await requireAdmin(request);
    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";
    const className =
  typeof body.className === "string"
    ? body.className.trim()
    : "";

    if (!email || !email.includes("@")) {
  return Response.json(
    { error: "正しいメールアドレスを入力してください。" },
    { status: 400 }
  );
}

if (!className) {
  return Response.json(
    { error: "クラス名を入力してください。" },
    { status: 400 }
  );
}

    await adminDb
      .collection("allowedEmails")
      .doc(email)
      .set(
        {
          email,
            className,
          enabled: true,
          createdAt: FieldValue.serverTimestamp(),
          createdBy: administrator.uid,
        },
        { merge: true }
      );

    return Response.json(
      {
        message: "メールアドレスを許可しました。",
        email,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Allowed email creation error:", error);

    const message =
      error instanceof Error ? error.message : "";

    const status =
      message === "UNAUTHORIZED"
        ? 401
        : message === "FORBIDDEN"
          ? 403
          : 500;

    return Response.json(
      { error: "メールアドレスを許可できませんでした。" },
      { status }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await requireAdmin(request);

    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    if (!email) {
      return Response.json(
        { error: "メールアドレスを指定してください。" },
        { status: 400 }
      );
    }

    const documentReference = adminDb
      .collection("allowedEmails")
      .doc(email);

    const documentSnapshot = await documentReference.get();

    if (!documentSnapshot.exists) {
      return Response.json(
        { error: "対象のメールアドレスが見つかりません。" },
        { status: 404 }
      );
    }

    await documentReference.update({
      enabled: false,
      revokedAt: FieldValue.serverTimestamp(),
    });

    return Response.json({
      message: "メールアドレスの許可を取り消しました。",
      email,
    });
  } catch (error) {
    console.error("Allowed email revocation error:", error);

    const message =
      error instanceof Error ? error.message : "";

    const status =
      message === "UNAUTHORIZED"
        ? 401
        : message === "FORBIDDEN"
          ? 403
          : 500;

    return Response.json(
      { error: "メールアドレスの許可を取り消せませんでした。" },
      { status }
    );
  }
}