"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  signInWithEmailAndPassword,
  deleteUser,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { getRegistrationErrorMessage } from "@/lib/auth-error";
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase";
import { RegisterForm } from "./register-form";
import { useLanguage } from "@/components/language-provider";

export function RegisterCard() {
  const { language } = useLanguage();
  const text =
  language === "vi"
    ? {
        subtitle: "Cùng học với thầy HIYOKO",
        title: "Đăng ký tài khoản",
        name: "Họ và tên",
        namePlaceholder: "Nhập họ và tên",
        email: "Địa chỉ email",
        emailPlaceholder: "Nhập địa chỉ email",
        password: "Mật khẩu",
        passwordPlaceholder: "Tối thiểu 6 ký tự",
        passwordConfirm: "Xác nhận mật khẩu",
        passwordConfirmPlaceholder:
          "Nhập lại mật khẩu",
        createAccount: "Tạo tài khoản",
        creatingAccount: "Đang tạo tài khoản...",
        alreadyHaveAccount:
          "Bạn đã có tài khoản?",
        login: "Đăng nhập",
      }
    : {
        subtitle: "HIYOKO先生と一緒に",
        title: "新規登録",
        name: "名前",
        namePlaceholder: "名前を入力",
        email: "メールアドレス",
        emailPlaceholder: "メールアドレスを入力",
        password: "パスワード",
        passwordPlaceholder: "6文字以上",
        passwordConfirm: "パスワード確認",
        passwordConfirmPlaceholder:
          "パスワードをもう一度入力",
        createAccount: "アカウントを作成",
        creatingAccount: "作成中...",
        alreadyHaveAccount:
          "すでにアカウントをお持ちの方は",
        login: "ログイン",
      };
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const passwordConfirmation = String(
      formData.get("passwordConfirmation") ?? "",
    );

    if (password !== passwordConfirmation) {
      setErrorMessage("パスワードが一致しません。入力内容をご確認ください。");
      return;
    }
    if (!name) {
      setErrorMessage("名前を入力してください。");
      return;
    }

    setBusy(true);
    setErrorMessage("");
    let createdUser: User | null = null;
    let registrationComplete = false;

    try {
      const response = await fetch("/api/register", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    email,
    password,
  }),
});

const result = await response.json();

if (!response.ok) {
  throw new Error(
    result.error || "アカウントを作成できませんでした。"
  );
}

const credential = await signInWithEmailAndPassword(
  getFirebaseAuth(),
  email,
  password,
);

createdUser = credential.user;

      await updateProfile(credential.user, { displayName: name });
      const expiresAt = new Date();
expiresAt.setMonth(expiresAt.getMonth() + 18);
      await setDoc(doc(getFirebaseFirestore(), "users", credential.user.uid), {
        name,
        email,
        currentLevel: 1,
        goalJlpt: "N5",
        createdAt: serverTimestamp(),
        expiresAt,
      });
      registrationComplete = true;

    } catch (error) {
      if (createdUser) {
        try {
          await deleteUser(createdUser);
        } catch {
          setErrorMessage(
            "登録情報の保存に失敗し、作成したアカウントも削除できませんでした。Firebase Consoleでアカウントをご確認ください。",
          );
          return;
        }
      }
      setErrorMessage(getRegistrationErrorMessage(error));
    } finally {
      setBusy(false);
    }

    if (registrationComplete) {
      router.push("/levels");
    }
  }

  return (
    <section className="relative isolate flex min-h-svh w-full items-center justify-center overflow-visible bg-transparent px-5 py-8">

      <div className="relative w-full max-w-[390px] rounded-[30px] border border-white/80 bg-white/15 backdrop-blur-md/95 px-6 py-7 shadow-[0_24px_70px_rgba(27,76,124,0.28),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl sm:px-8 sm:py-8 lg:max-w-[420px] lg:px-12 lg:flex lg:min-h-[81svh] lg:flex-col lg:justify-center">
        <header className="mb-5 text-center">
          <p className="text-[17px] font-bold tracking-[0.12em] text-[#45617d]">
            {text.subtitle}
          </p>
          <h1 className="mt-0.5 text-[30px] font-black tracking-[0.1em] text-[#283c55] [text-shadow:0_2px_0_rgba(255,255,255,0.85)]">
            {text.title}
          </h1>
        </header>

        <RegisterForm
  onSubmit={handleRegister}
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

        <p className="mt-5 text-center text-sm text-[#62788f]">
  {text.alreadyHaveAccount}{" "}
  <Link
    href="/"
    className="font-bold text-sky-800 underline decoration-sky-400 underline-offset-2 transition hover:text-sky-950"
  >
    {text.login}
  </Link>
</p>
      </div>
    </section>
  );
}
