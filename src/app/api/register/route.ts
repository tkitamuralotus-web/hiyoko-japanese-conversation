import { getApps, initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { adminDb } from "@/lib/firebase-admin";

if (!getApps().length) {
  initializeApp({
    credential: applicationDefault(),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const password =
      typeof body.password === "string"
        ? body.password
        : "";

    if (!email || !password) {
      return Response.json(
        { error: "メールアドレスとパスワードを入力してください。" },
        { status: 400 }
      );
    }

    const allowedEmailDocument = await adminDb
  .collection("allowedEmails")
  .doc(email)
  .get();

const allowedEmailData = allowedEmailDocument.data();

if (
  !allowedEmailDocument.exists ||
  allowedEmailData?.enabled !== true
) {
  return Response.json(
    { error: "許可されていないメールアドレスです" },
    { status: 403 }
  );
}

    const user = await getAuth().createUser({
      email,
      password,
    });
    const className =
  typeof allowedEmailData?.className === "string"
    ? allowedEmailData.className
    : "クラス未設定";

await adminDb
  .collection("users")
  .doc(user.uid)
  .set(
    {
      email,
      className,
      createdAt: new Date(),
    },
    { merge: true }
  );

    return Response.json(
      {
        message: "アカウントを作成しました。",
        uid: user.uid,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Account creation failed:", error);

    return Response.json(
      { error: "アカウントを作成できませんでした。" },
      { status: 500 }
    );
  }
}