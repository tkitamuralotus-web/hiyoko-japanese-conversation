import type { Metadata } from "next";
import { LevelSelector } from "@/components/levels/level-selector";

export const metadata: Metadata = {
  title: "レベルを選んでください | HIYOKO先生の日本語会話教室",
  description: "あなたに合った日本語学習レベルを選びましょう。",
};

export default function LevelsPage() {
  return (
    <main className="relative min-h-svh overflow-hidden bg-[radial-gradient(ellipse_at_12%_12%,#fff5ce_0%,transparent_32%),radial-gradient(ellipse_at_90%_88%,#d4f1ff_0%,transparent_38%),linear-gradient(145deg,#fffdf5_0%,#f2faff_100%)] px-4 py-10 sm:px-7 sm:py-14">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 top-72 size-64 rounded-full bg-[#ffdf72]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 top-12 size-72 rounded-full bg-[#64c6f4]/20 blur-3xl"
      />

      <div className="relative mx-auto max-w-6xl">
        <header className="mx-auto mb-9 max-w-2xl text-center sm:mb-12">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/75 px-4 py-2 text-xs font-extrabold tracking-[0.16em] text-[#49718d] shadow-sm sm:text-sm">
            <span aria-hidden="true">🐥</span>
            HIYOKO JAPANESE CONVERSATION
          </p>
          <h1 className="mt-5 text-3xl font-black tracking-tight text-[#263e56] sm:text-4xl md:text-5xl">
            レベルを選んでください
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-[#60788e] sm:text-base">
            自分のペースで、一歩ずつ日本語を学びましょう。
            <br className="hidden sm:block" />
            まずはLevel 1からスタート！
          </p>
        </header>

        <LevelSelector />

        <p className="mt-8 text-center text-xs font-medium text-[#71869a] sm:mt-10 sm:text-sm">
          <span aria-hidden="true">🌱</span> 新しいレベルは順次公開予定です
        </p>
      </div>
    </main>
  );
}
