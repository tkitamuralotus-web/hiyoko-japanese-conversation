"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { getRegistrationErrorMessage } from "@/lib/auth-error";
import { getFirebaseAuth, getFirebaseFirestore } from "@/lib/firebase";
import { RegisterForm } from "./register-form";

export function RegisterCard() {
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
      const credential = await createUserWithEmailAndPassword(
        getFirebaseAuth(),
        email,
        password,
      );
      createdUser = credential.user;
      await updateProfile(credential.user, { displayName: name });
      await setDoc(doc(getFirebaseFirestore(), "users", credential.user.uid), {
        name,
        email,
        currentLevel: 1,
        goalJlpt: "N5",
        createdAt: serverTimestamp(),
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
    <section className="relative isolate flex min-h-[58svh] flex-1 items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_85%_90%,#ffe8a0_0%,transparent_38%),linear-gradient(145deg,#55b5f0_0%,#8dd3f7_52%,#d1efff_100%)] px-5 py-8 lg:min-h-svh lg:w-[40%] lg:flex-none lg:bg-[#55b6f1]">
      <div className="login-speckles pointer-events-none absolute inset-0 opacity-80" />
      <div className="pointer-events-none absolute -bottom-28 -right-20 size-72 rounded-full bg-[#ffdc7e]/65 blur-3xl" />
      <div className="pointer-events-none absolute -left-24 top-16 size-64 rounded-full bg-white/35 blur-3xl" />
      <div className="absolute inset-0 -z-10 hidden lg:block">
        <Image
          src="/images/login-reference.png"
          alt=""
          fill
          sizes="40vw"
          className="object-cover object-right"
        />
      </div>

      <div className="relative w-full max-w-[390px] rounded-[30px] border border-white/80 bg-[#f7fbff]/95 px-6 py-7 shadow-[0_24px_70px_rgba(27,76,124,0.28),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl sm:px-8 sm:py-8 lg:max-w-[420px] lg:px-12 lg:flex lg:min-h-[81svh] lg:flex-col lg:justify-center">
        <header className="mb-5 text-center">
          <p className="text-[17px] font-bold tracking-[0.12em] text-[#45617d]">
            HIYOKO先生と一緒に
          </p>
          <h1 className="mt-0.5 text-[30px] font-black tracking-[0.1em] text-[#283c55] [text-shadow:0_2px_0_rgba(255,255,255,0.85)]">
            新規登録
          </h1>
        </header>

        <RegisterForm onSubmit={handleRegister} busy={busy} />

        {errorMessage ? (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm leading-6 text-red-700"
          >
            {errorMessage}
          </p>
        ) : null}

        <p className="mt-5 text-center text-sm text-[#62788f]">
          すでにアカウントをお持ちの方は{" "}
          <Link
            href="/"
            className="font-bold text-sky-800 underline decoration-sky-400 underline-offset-2 transition hover:text-sky-950"
          >
            ログイン
          </Link>
        </p>
      </div>
    </section>
  );
}
