import Link from "next/link";
import { ArrowRight, LockKeyhole } from "lucide-react";

type LevelCardProps = {
  level: 1 | 2 | 3 | 4 | 5;
  unlocked: boolean;
  language: "ja" | "vi";
};

export function LevelCard({
  level,
  unlocked,
  language,
}: LevelCardProps) {

  const isAvailable = level === 1 || unlocked;

  if (!isAvailable) {
    return (
      <article
        aria-labelledby={`level-${level}-title`}
        className="relative flex min-h-64 flex-col items-center justify-center overflow-hidden rounded-[28px] border border-white/90 bg-white/65 p-6 text-center shadow-[0_12px_35px_rgba(54,91,120,0.07)] sm:min-h-72 sm:p-8"
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-8 top-0 h-1 rounded-full bg-gradient-to-r from-transparent via-[#c6d9e7] to-transparent"
        />
        <div className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-[#edf3f7] text-[#8ba0b0]">
          <LockKeyhole aria-hidden="true" className="size-7" />
        </div>
        <p className="text-sm font-extrabold tracking-[0.12em] text-[#8094a5]">
          LEVEL {level}
        </p>
        <h2
          id={`level-${level}-title`}
          className="mt-2 text-xl font-black text-[#657b8e]"
        >
          Level {level}
        </h2>
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#f0f4f7] px-3 py-1.5 text-xs font-bold text-[#8295a5]">
          <LockKeyhole aria-hidden="true" className="size-3.5" />
          {language === "vi" ? "Đang khóa" : "ロック中"}
        </p>
      </article>
    );
  }

  if (level > 2) {
    return (
      <article
        aria-labelledby={`level-${level}-title`}
        className="relative flex min-h-64 flex-col overflow-hidden rounded-[28px] border border-[#c7e5cd] bg-gradient-to-br from-white via-[#f5fff4] to-[#e6f4df] p-6 text-center shadow-[0_18px_42px_rgba(74,132,81,0.12)] sm:min-h-72 sm:p-8"
      >
        <div className="flex items-start justify-between">
          <span className="rounded-full bg-[#dff0dc] px-3 py-1.5 text-xs font-black tracking-[0.1em] text-[#426b43]">
            LEVEL {level}
          </span>
          <span className="rounded-full bg-[#e8f7e9] px-3 py-1.5 text-xs font-bold text-[#508553]">
            OPEN
          </span>
        </div>
        <div className="mt-7">
          <h2
            id={`level-${level}-title`}
            className="text-2xl font-black tracking-tight text-[#354a5c]"
          >
            Level {level}
          </h2>
          <p className="mt-3 text-sm font-bold text-[#508553]">
            {language === "vi"
  ? "Đã đạt điều kiện mở khóa cấp độ!"
  : "レベルアップ条件を達成しました！"}
          </p>
        </div>
        <p className="mt-auto pt-6 text-sm font-semibold text-[#71869a]">
          {language === "vi"
  ? `Nội dung Cấp độ ${level} đang được chuẩn bị.`
  : `Level ${level}の教材は準備中です。`}
        </p>
      </article>
    );
  }

  if (level === 2) {
  return (
    <article
      aria-labelledby="level-2-title"
      className="group relative flex min-h-64 flex-col overflow-hidden rounded-[28px] border border-[#b8d9ef] bg-gradient-to-br from-white via-[#f2fbff] to-[#dceffc] p-6 shadow-[0_18px_42px_rgba(54,118,163,0.14)] transition duration-300 hover:-translate-y-1.5 hover:border-[#79b9df] hover:shadow-[0_24px_50px_rgba(54,118,163,0.2)] sm:min-h-72 sm:p-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-12 size-36 rounded-full bg-[#9ed9f5]/30 transition duration-300 group-hover:scale-125"
      />

      <div className="relative flex items-start justify-between">
        <span className="rounded-full bg-[#dceffc] px-3 py-1.5 text-xs font-black tracking-[0.1em] text-[#315f7d]">
          LEVEL 2
        </span>

        <span className="rounded-full bg-[#e8f7e9] px-3 py-1.5 text-xs font-bold text-[#508553]">
          OPEN
        </span>
      </div>

      <div className="relative mt-7 flex items-center gap-4">
  <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#dff4ff] to-[#84c8ed] shadow-md">
    <span
  aria-hidden="true"
  className="text-4xl"
>
  🐔
</span>
  </span>

  <div>
    <h2
      id="level-2-title"
      className="text-2xl font-black tracking-tight text-[#354a5c]"
    >
      Blue Sky
    </h2>

    <p className="mt-1 text-sm font-bold text-[#758697]">
      Level 2
    </p>
  </div>
</div>

      <div className="relative mt-5 space-y-2 border-t border-[#cfe3ef] pt-4 text-sm">
        <p className="flex items-center gap-2 font-semibold text-[#556d7f]">
          <span aria-hidden="true" className="text-[#4d9ac8]">
            ✦
          </span>

          {language === "vi"
            ? "Minna no Nihongo, bài 11–20"
            : "みんなの日本語 11〜20課"}
        </p>

        <p className="flex items-center gap-2 font-semibold text-[#556d7f]">
          <span aria-hidden="true" className="text-[#4d9ac8]">
            ✦
          </span>

          JLPT N5
        </p>
      </div>

      <Link
        href="/chat?level=2"
        className="relative mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#72c5ed] to-[#3a9ed1] px-5 text-sm font-extrabold tracking-wide text-white shadow-[0_5px_12px_rgba(44,125,170,0.28)] transition hover:brightness-105 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-sky-800"
      >
        {language === "vi"
          ? "Bắt đầu"
          : "はじめる"}

        <ArrowRight
          aria-hidden="true"
          className="size-4 transition-transform group-hover:translate-x-1"
        />
      </Link>
    </article>
  );
}

  return (
    <article
      aria-labelledby="level-1-title"
      className="group relative flex min-h-64 flex-col overflow-hidden rounded-[28px] border border-[#ffe28a] bg-gradient-to-br from-white via-[#fffdf2] to-[#fff3cb] p-6 shadow-[0_18px_42px_rgba(187,143,45,0.14)] transition duration-300 hover:-translate-y-1.5 hover:border-[#f6c94b] hover:shadow-[0_24px_50px_rgba(187,143,45,0.22)] sm:min-h-72 sm:p-8"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-12 size-36 rounded-full bg-[#ffdb68]/30 transition duration-300 group-hover:scale-125"
      />
      <div className="relative flex items-start justify-between">
        <span className="rounded-full bg-[#ffedaa] px-3 py-1.5 text-xs font-black tracking-[0.1em] text-[#79591c]">
          LEVEL 1
        </span>
        <span
          aria-label={
  language === "vi"
    ? "Có thể chọn"
    : "選択可能"
}
          className="rounded-full bg-[#e8f7e9] px-3 py-1.5 text-xs font-bold text-[#508553]"
        >
          OPEN
        </span>
      </div>

      <div className="relative mt-5 flex items-center gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#fff0a7] to-[#ffd955] shadow-[0_6px_14px_rgba(203,157,48,0.22)]">
          <span
  aria-hidden="true"
  className="text-4xl"
>
  🐣
</span>
        </span>
        <div>
          <h2
            id="level-1-title"
            className="text-2xl font-black tracking-tight text-[#354a5c]"
          >
            Bird House
          </h2>
          <p className="mt-1 text-sm font-bold text-[#758697]">Level 1</p>
        </div>
      </div>

      <div className="relative mt-5 space-y-2 border-t border-[#f1e4bd] pt-4 text-sm">
        <p className="flex items-center gap-2 font-semibold text-[#556d7f]">
          <span aria-hidden="true" className="text-[#e7aa3c]">
            ✦
          </span>
          {language === "vi"
  ? "Minna no Nihongo, bài 1–10"
  : "みんなの日本語 1〜10課"}
        </p>
        <p className="flex items-center gap-2 font-semibold text-[#556d7f]">
          <span aria-hidden="true" className="text-[#e7aa3c]">
            ✦
          </span>
          JLPT N5
        </p>
      </div>

      <Link
        href="/chat?level=1"
        className="relative mt-6 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#ffdf5d] to-[#f6b92e] px-5 text-sm font-extrabold tracking-wide text-[#493815] shadow-[0_5px_12px_rgba(187,133,26,0.24),inset_0_1px_0_rgba(255,255,255,0.75)] transition hover:brightness-105 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-sky-700"
      >
        {language === "vi" ? "Bắt đầu" : "はじめる"}
        <ArrowRight
          aria-hidden="true"
          className="size-4 transition-transform group-hover:translate-x-1"
        />
      </Link>
    </article>
  );
}
