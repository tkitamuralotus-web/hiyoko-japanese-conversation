import type { Metadata } from "next";
import { LevelSelector } from "@/components/levels/level-selector";
import {
  LevelsPageFooter,
  LevelsPageHeader,
} from "@/components/levels/levels-page-text";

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
        <LevelsPageHeader />

        <LevelSelector />

        <LevelsPageFooter />

      </div>
    </main>
  );
}
