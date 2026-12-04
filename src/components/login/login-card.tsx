"use client";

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
import { useLanguage } from "@/components/language-provider";


export function LoginCard() {
  const { language } = useLanguage();
  const text =
  language === "vi"
    ? {
        title: "Đăng nhập",
        subtitle: "Chào mừng bạn quay trở lại",
        email: "Địa chỉ email",
        emailPlaceholder: "Nhập địa chỉ email",
        password: "Mật khẩu",
        passwordPlaceholder: "Nhập mật khẩu",
        forgotPassword: "Quên mật khẩu?",
        login: "Đăng nhập",
        loggingIn: "Đang đăng nhập...",
        firstTime: "Lần đầu sử dụng?",
        register: "Đăng ký tài khoản",
      }
    : {
        title: "ログイン",
        subtitle: "おかえりなさい",
        email: "メールアドレス",
        emailPlaceholder: "メールアドレスを入力",
        password: "パスワード",
        passwordPlaceholder: "パスワードを入力",
        forgotPassword: "パスワードを忘れた方はこちら",
        login: "ログイン",
        loggingIn: "ログイン中...",
        firstTime: "初めてご利用の方は",
        register: "新規登録",
      };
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
      const credential = await signInWithEmailAndPassword(
  getFirebaseAuth(),
  email.trim(),
  password,
);

const tokenResult =
  await credential.user.getIdTokenResult(true);

if (tokenResult.claims.admin === true) {
  router.replace("/admin");
} else {
  router.replace("/levels");
}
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
    <section className="relative isolate flex min-h-[58svh] flex-1 items-center justify-center overflow-visible bg-transparent px-5 py-8 lg:min-h-svh lg:w-[40%] lg:flex-none">

      <div className="relative w-full max-w-[390px] rounded-[30px] border border-white/80 bg-white/10 backdrop-blur-md/95 px-6 py-7 shadow-[0_24px_70px_rgba(27,76,124,0.28),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl sm:px-8 sm:py-8 lg:max-w-[420px] lg:px-12 lg:flex lg:min-h-[81svh] lg:flex-col lg:justify-center">
        <header className="mb-5 text-center">
          <p className="text-[17px] font-bold tracking-[0.12em] text-[#45617d]">
            ようこそ！
          </p>
          <h2 className="mt-0.5 text-[30px] font-black tracking-[0.1em] text-[#283c55] [text-shadow:0_2px_0_rgba(255,255,255,0.85)]">
            {text.title}

          </h2>
        </header>

        <LoginForm
          email={email}
          onEmailChange={setEmail}
          onSubmit={handleEmailLogin}
          onPasswordReset={handlePasswordReset}
          busy={busy}
          text={text}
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

        <p className="mt-5 text-center text-sm text-[#62788f]">
          {text.subtitle}{" "}
          <Link
            href="/register"
            className="font-bold text-sky-800 underline decoration-sky-400 underline-offset-2 transition hover:text-sky-950"
          >
            {text.register}
          </Link>
        </p>
      </div>
    </section>
  );
}