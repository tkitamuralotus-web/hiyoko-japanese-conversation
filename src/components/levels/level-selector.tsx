"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { LevelCard } from "@/components/levels/level-card";
import { getFirebaseAuth } from "@/lib/firebase";
import {
  getLearningProgress,
  type LearningProgress,
} from "@/lib/learning-progress";

const levels = [1, 2, 3, 4, 5] as const;

export function LevelSelector() {
  const [progress, setProgress] = useState<LearningProgress | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isMounted = true;
    let loadSequence = 0;
    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = onAuthStateChanged(getFirebaseAuth(), (user) => {
        const sequence = ++loadSequence;
        setProgress(null);
        setErrorMessage("");
        setIsLoading(Boolean(user));

        if (!user) {
          setIsLoading(false);
          return;
        }

        void getLearningProgress(user.uid)
          .then((result) => {
            if (isMounted && sequence === loadSequence) {
              setProgress(result);
            }
          })
          .catch((error: unknown) => {
            console.error("Failed to load learning progress.", error);
            if (isMounted && sequence === loadSequence) {
              setErrorMessage(
                "学習進捗を読み込めませんでした。Firebaseの設定とアクセス権を確認してください。",
              );
            }
          })
          .finally(() => {
            if (isMounted && sequence === loadSequence) {
              setIsLoading(false);
            }
          });
      });
    } catch (error) {
      console.error("Firebase Authentication initialization failed.", error);
      setErrorMessage(
        "学習進捗を読み込めませんでした。Firebaseの設定を確認してください。",
      );
      setIsLoading(false);
    }

    return () => {
      isMounted = false;
      loadSequence += 1;
      unsubscribe?.();
    };
  }, []);

  return (
    <>
      <section
        aria-label="レベルアップの進捗"
        className="mb-6 rounded-[24px] border border-white/80 bg-white/75 p-5 shadow-[0_12px_35px_rgba(54,91,120,0.07)] sm:p-6"
      >
        <h2 className="text-lg font-black text-[#354a5c]">
          Level 2の解放条件
        </h2>
        <p className="mt-1 text-xs font-semibold text-[#71869a]">
          各スコアの直近最大20回の平均
        </p>
        {isLoading ? (
          <p role="status" className="mt-3 text-sm font-semibold text-[#60788e]">
            学習進捗を読み込んでいます…
          </p>
        ) : progress ? (
          <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <ProgressMetric
              label="会話平均"
              value={`${progress.conversationAverage.toFixed(1)} / 80`}
            />
            <ProgressMetric
              label="シャドウイング平均"
              value={`${progress.shadowingAverage.toFixed(1)} / 80`}
            />
            <ProgressMetric
              label="会話回数"
              value={`${progress.conversationCount} 回`}
            />
            <ProgressMetric
              label="シャドウイング回数"
              value={`${progress.shadowingCount} 回`}
            />
          </div>
        ) : errorMessage ? (
          <p role="alert" className="mt-3 text-sm font-bold text-[#8d332b]">
            {errorMessage}
          </p>
        ) : (
          <p className="mt-3 text-sm font-semibold text-[#60788e]">
            進捗を保存するには
            {" "}
            <Link href="/login" className="underline">
              ログイン
            </Link>
            {" "}
            してください。
          </p>
        )}
      </section>

      <section
        aria-label="学習レベル"
        className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3"
      >
        {levels.map((level) => (
          <LevelCard
            key={level}
            level={level}
            unlocked={Boolean(progress?.unlockedLevels.includes(level))}
          />
        ))}
      </section>
    </>
  );
}

function ProgressMetric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl bg-[#f3f8fb] px-3 py-3">
      <p className="text-xs font-bold text-[#71869a]">{label}</p>
      <p className="mt-1 font-black text-[#354a5c]">{value}</p>
    </div>
  );
}
