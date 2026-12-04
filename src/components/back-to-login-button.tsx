"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";

export function BackToLoginButton() {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleBackToLogin() {
    if (loggingOut) {
      return;
    }

    setLoggingOut(true);

    try {
      await signOut(getFirebaseAuth());
      router.replace("/");
      router.refresh();
    } catch (error) {
      console.error("Sign out failed:", error);
      setLoggingOut(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleBackToLogin}
      disabled={loggingOut}
      className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {loggingOut
        ? "ログアウト中..."
        : "ログイン画面に戻る"}
    </button>
  );
}