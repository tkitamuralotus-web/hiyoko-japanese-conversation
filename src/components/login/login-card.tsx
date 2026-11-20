"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  FacebookAuthProvider,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { useRouter } from "next/navigation";
import { getAuthErrorMessage } from "@/lib/auth-error";
import { getFirebaseAuth } from "@/lib/firebase";
import { LoginForm } from "./login-form";
import { SocialLoginButtons } from "./social-login-buttons";
import type { LoginMethod } from "./login-types";

export function LoginCard() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<LoginMethod>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  async function handleEmailLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    if (typeof password !== "string" || password.length === 0) {
      setErrorMessage("パスワードを入力してください。");
      return;
    }

    setBusy("email");
    setErrorMessage("");
    setStatusMessage("");

    try {
      await signInWithEmailAndPassword(
        getFirebaseAuth(),
        email.trim(),
        password,
      );
      router.push("/levels");
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  async function handleSocialLogin(provider: "google" | "facebook") {
    setBusy(provider);
    setErrorMessage("");
    setStatusMessage("");

    try {
      const authProvider =
        provider === "google"
          ? new GoogleAuthProvider()
          : new FacebookAuthProvider();
      await signInWithPopup(getFirebaseAuth(), authProvider);
      router.push("/levels");
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  async function handlePasswordReset() {
    setErrorMessage("");
    setStatusMessage("");
    if (!email.trim()) {
      setStatusMessage("先にメールアドレスを入力してください。");
      return;
    }

    setBusy("reset");
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
      setStatusMessage("パスワード再設定用のメールを送信しました。");
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="relative isolate flex min-h-[58svh] flex-1 items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_85%_90%,#ffe8a0_0%,transparent_38%),linear-gradient(145deg,#55b5f0_0%,#8dd3f7_52%,#d1efff_100%)] px-5 py-8 lg:min-h-svh lg:w-[40%] lg:flex-none lg:bg-[#55b6f1]">
      <div className="login-speckles pointer-events-none absolute inset-0 opacity-80" />
      <div className="pointer-events-none absolute -bottom-28 -right-20 size-72 rounded-full bg-[#ffdc7e]/65 blur-3xl" />
      <div className="pointer-events-none absolute -left-24 top-16 size-64 rounded-full bg-white/35 blur-3xl" />
      <div className="absolute inset-0 -z-10 hidden lg:block">
        <ImageBackground />
      </div>

      <div className="relative w-full max-w-[390px] rounded-[30px] border border-white/80 bg-[#f7fbff]/95 px-6 py-7 shadow-[0_24px_70px_rgba(27,76,124,0.28),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl sm:px-8 sm:py-8 lg:max-w-[420px] lg:px-12 lg:flex lg:min-h-[81svh] lg:flex-col lg:justify-center">
        <header className="mb-5 text-center">
          <p className="text-[17px] font-bold tracking-[0.12em] text-[#45617d]">
            ようこそ！
          </p>
          <h2 className="mt-0.5 text-[30px] font-black tracking-[0.1em] text-[#283c55] [text-shadow:0_2px_0_rgba(255,255,255,0.85)]">
            ログイン
          </h2>
        </header>

        <LoginForm
          email={email}
          onEmailChange={setEmail}
          onSubmit={handleEmailLogin}
          onPasswordReset={handlePasswordReset}
          busy={busy}
        />

        {errorMessage ? (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm leading-6 text-red-700"
          >
            {errorMessage}
          </p>
        ) : null}
        {statusMessage ? (
          <p
            role="status"
            className="mt-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm leading-6 text-sky-800"
          >
            {statusMessage}
          </p>
        ) : null}

        <div className="mt-5">
          <p className="mb-3 text-center text-xs font-medium tracking-wide text-[#62788f]">
            またはSNSアカウントでログイン
          </p>
          <SocialLoginButtons
            disabled={busy !== null}
            onGoogle={() => void handleSocialLogin("google")}
            onFacebook={() => void handleSocialLogin("facebook")}
          />
        </div>
        <p className="mt-5 text-center text-sm text-[#62788f]">
          初めてご利用の方は{" "}
          <Link
            href="/register"
            className="font-bold text-sky-800 underline decoration-sky-400 underline-offset-2 transition hover:text-sky-950"
          >
            新規登録
          </Link>
        </p>
      </div>
    </section>
  );
}

function ImageBackground() {
  return (
    <Image
      src="/images/login-reference.png"
      alt=""
      fill
      sizes="40vw"
      className="object-cover object-right"
    />
  );
}
