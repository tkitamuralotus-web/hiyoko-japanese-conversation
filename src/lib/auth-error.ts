import { FirebaseError } from "firebase/app";
import { FIREBASE_SETUP_MESSAGE } from "@/lib/firebase";

export function getAuthErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message === FIREBASE_SETUP_MESSAGE) {
    return error.message;
  }

  if (!(error instanceof FirebaseError)) {
    return "ログインできませんでした。時間をおいて再度お試しください。";
  }

  switch (error.code) {
    case "auth/email-already-in-use":
      return "このメールアドレスはすでに登録されています。";
    case "auth/invalid-email":
      return "メールアドレスの形式を確認してください。";
    case "auth/weak-password":
      return "パスワードは6文字以上で入力してください。";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "メールアドレスまたはパスワードが正しくありません。";
    case "auth/user-disabled":
      return "このアカウントは現在ご利用いただけません。";
    case "auth/too-many-requests":
      return "試行回数が上限に達しました。しばらくしてからお試しください。";
    case "auth/popup-closed-by-user":
      return "ログイン画面が閉じられました。もう一度お試しください。";
    case "auth/popup-blocked":
      return "ポップアップがブロックされました。ブラウザーの設定をご確認ください。";
    case "auth/operation-not-allowed":
      return "このログイン方法はFirebase Consoleで有効になっていません。";
    case "auth/unauthorized-domain":
      return "このドメインはFirebase Authenticationの許可済みドメインに登録されていません。";
    default:
      return "ログインできませんでした。入力内容とFirebase Authenticationの設定をご確認ください。";
  }
}

export function getRegistrationErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message === FIREBASE_SETUP_MESSAGE) {
    return error.message;
  }

  if (error instanceof FirebaseError && error.code.startsWith("firestore/")) {
    if (error.code === "firestore/permission-denied") {
      return "アカウント情報を保存できませんでした。Firestoreのセキュリティルールをご確認ください。";
    }
    return "アカウント情報を保存できませんでした。接続状況を確認して再度お試しください。";
  }

  if (error instanceof FirebaseError && error.code.startsWith("auth/")) {
    return getAuthErrorMessage(error);
  }

  return "アカウントを作成できませんでした。入力内容とFirebaseの設定をご確認ください。";
}
