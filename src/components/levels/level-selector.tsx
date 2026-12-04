"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signOut,
} from "firebase/auth";
import { LevelCard } from "@/components/levels/level-card";
import {
  getFirebaseAuth,
  getFirebaseFirestore,
} from "@/lib/firebase";
import { useLanguage } from "@/components/language-provider";
import {
  getLearningProgress,
  type LearningProgress,
} from "@/lib/learning-progress";
import { doc, getDoc } from "firebase/firestore";

const levels = [1, 2, 3, 4, 5] as const;

export function LevelSelector() {
  const { language } = useLanguage();
  const text =
  language === "vi"
    ? {
        loading: "Đang tải tiến độ học tập...",
        loginRequired:
          "Vui lòng đăng nhập để xem tiến độ học tập.",
        loadError:
          "Không thể tải tiến độ học tập.",
        selectLevel: "Vui lòng chọn cấp độ",
        level: "Cấp độ",
        unlocked: "Đã mở khóa",
        locked: "Chưa mở khóa",
        conversation: "Hội thoại",
        shadowing: "Luyện nói đuổi",
        averageScore: "Điểm trung bình",
        attempts: "Số lần luyện tập",
        start: "Bắt đầu học",
      }
    : {
        loading: "学習進捗を読み込んでいます…",
        loginRequired:
          "学習進捗を確認するにはログインしてください。",
        loadError:
          "学習進捗を読み込めませんでした。",
        selectLevel: "レベルを選んでください",
        level: "レベル",
        unlocked: "解放済み",
        locked: "未解放",
        conversation: "会話",
        shadowing: "シャドウイング",
        averageScore: "平均点",
        attempts: "学習回数",
        start: "学習を始める",
      };

  const [progress, setProgress] = useState<LearningProgress | null>(null);
  const [level2Progress, setLevel2Progress] =
  useState<LearningProgress | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [isResetting, setIsResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState("");
  const [resettingLevel, setResettingLevel] =
  useState<1 | 2 | null>(null);



  useEffect(() => {
    let isMounted = true;
    let loadSequence = 0;
    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = onAuthStateChanged(getFirebaseAuth(), (user) => {
        const sequence = ++loadSequence;
        setProgress(null);
        setLevel2Progress(null);
        setErrorMessage("");
        setIsLoading(Boolean(user));

        if (!user) {
          setIsLoading(false);
          return;
        }

void (async () => {
  try {
    const userSnapshot = await getDoc(
      doc(
        getFirebaseFirestore(),
        "users",
        user.uid,
      ),
    );

    const userData = userSnapshot.data();
    const expiresAt = userData?.expiresAt;

    const isExpired =
      expiresAt &&
      typeof expiresAt.toMillis === "function" &&
      expiresAt.toMillis() <= Date.now();

    if (isExpired) {
      await signOut(getFirebaseAuth());

      window.alert(
        language === "vi"
          ? "Thời hạn sử dụng tài khoản đã hết. Vui lòng liên hệ với quản trị viên."
          : "アカウントの利用期限が切れています。管理者へお問い合わせください。",
      );

      window.location.href = "/";
      return;
    }

    const [
  level1Result,
  level2Result,
  summarySnapshot,
] = await Promise.all([
  getLearningProgress(user.uid, 1),
  getLearningProgress(user.uid, 2),
  getDoc(
    doc(
      getFirebaseFirestore(),
      "users",
      user.uid,
      "progress",
      "summary",
    ),
  ),
]);

const summaryData = summarySnapshot.data();

const summaryUnlockedLevels =
  Array.isArray(summaryData?.unlockedLevels)
    ? summaryData.unlockedLevels.filter(
        (value): value is number =>
          typeof value === "number" &&
          Number.isInteger(value) &&
          value >= 1 &&
          value <= 5,
      )
    : [];

const unlockedLevels = Array.from(
  new Set([
    1,
    ...summaryUnlockedLevels,
    ...level1Result.unlockedLevels,
  ]),
).sort((a, b) => a - b);

const level1ProgressWithUnlocks = {
  ...level1Result,
  currentLevel: unlockedLevels.includes(2)
    ? Math.max(level1Result.currentLevel, 2)
    : level1Result.currentLevel,
  unlockedLevels,
};

if (
  isMounted &&
  sequence === loadSequence
) {
  setProgress(level1ProgressWithUnlocks);
  setLevel2Progress(level2Result);
}
  } catch (error) {
    console.error(
      "Failed to load learning progress.",
      error,
    );

    if (
      isMounted &&
      sequence === loadSequence
    ) {
      setErrorMessage(
        language === "vi"
          ? "Không thể tải tiến độ học tập. Vui lòng kiểm tra cấu hình Firebase và quyền truy cập."
          : "学習進捗を読み込めませんでした。Firebaseの設定とアクセス権を確認してください。",
      );
    }
  } finally {
    if (
      isMounted &&
      sequence === loadSequence
    ) {
      setIsLoading(false);
    }
  }
})();
      });
    } catch (error) {
      console.error("Firebase Authentication initialization failed.", error);
      setErrorMessage(
        language === "vi"
  ? "Không thể tải tiến độ học tập. Vui lòng kiểm tra cấu hình Firebase và quyền truy cập."
  : "学習進捗を読み込めませんでした。Firebaseの設定とアクセス権を確認してください。"
      );
      setIsLoading(false);
    }

    return () => {
      isMounted = false;
      loadSequence += 1;
      unsubscribe?.();
    };
  }, [language]);

  async function handleResetScores(
  levelToReset: 1 | 2,
) {
  const user = getFirebaseAuth().currentUser;

  if (!user || isResetting) {
    return;
  }

  const confirmed = window.confirm(
  language === "vi"
    ? `Bạn có chắc muốn đặt lại điểm và số lần học của Cấp độ ${levelToReset} không? Cấp độ đã mở khóa sẽ được giữ nguyên.`
    : `Level ${levelToReset}の点数と学習回数をリセットしますか？ 解放済みのレベルは維持されます。`,
);

  if (!confirmed) {
    return;
  }

  setIsResetting(true);
setResettingLevel(levelToReset);
setResetMessage("");
  try {
    const idToken = await user.getIdToken();

    const response = await fetch(
  "/api/progress/reset",
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      level: levelToReset,
    }),
  },
);

    const result = (await response.json()) as {
      success?: boolean;
      error?: string;
    };

    if (!response.ok || !result.success) {
      throw new Error(
        result.error ??
          "点数をリセットできませんでした。",
      );
    }

    const resetProgressValues = (
  currentProgress: LearningProgress | null,
) =>
  currentProgress
    ? {
        ...currentProgress,
        conversationCount: 0,
        shadowingCount: 0,
        conversationAverage: 0,
        shadowingAverage: 0,
      }
    : currentProgress;

if (levelToReset === 1) {
  setProgress(resetProgressValues);
} else {
  setLevel2Progress(resetProgressValues);
}

    setResetMessage(
  language === "vi"
    ? `Đã đặt lại điểm Cấp độ ${levelToReset}. Cấp độ đã mở khóa được giữ nguyên.`
    : `Level ${levelToReset}の点数をリセットしました。解放済みのレベルは維持されています。`,
);
  } catch (error) {
    console.error("Failed to reset scores.", error);

    setResetMessage(
  language === "vi"
    ? `Không thể đặt lại điểm Cấp độ ${levelToReset}. Vui lòng thử lại.`
    : `Level ${levelToReset}の点数をリセットできませんでした。もう一度お試しください。`,
);
  } finally {
    setIsResetting(false);
  }
}

  return (
    <>
      <details
  open
  className="group mb-6 overflow-hidden rounded-[24px] border border-[#ecd991] bg-white/80 shadow-[0_12px_35px_rgba(54,91,120,0.08)]"
>
  <summary className="relative cursor-pointer list-none px-5 py-5 text-center sm:px-6 [&::-webkit-details-marker]:hidden">
    <div>
      <h2 className="text-xl font-black text-[#354a5c]">
        {language === "vi"
          ? "Tiến độ học tập Cấp độ 1"
          : "Level 1の学習進捗"}
      </h2>

      <p className="mt-1 text-xs font-semibold text-[#71869a]">
        {language === "vi"
          ? "Minna no Nihongo, bài 1–10"
          : "みんなの日本語 第1～10課"}
      </p>
    </div>

    <span
      aria-hidden="true"
      className="absolute right-5 top-1/2 -translate-y-1/2 text-xl font-black text-[#71869a] transition-transform group-open:rotate-180"
    >
      ▾
    </span>
  </summary>

  <div className="border-t border-[#eee2b8] px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
    <div className="text-left">
      <h3 className="text-sm font-black text-[#53697d]">
        {language === "vi"
          ? "Điều kiện mở khóa Cấp độ 2"
          : "Level 2の解放条件"}
      </h3>

      <p className="mt-1 text-xs font-semibold text-[#71869a]">
        {language === "vi"
          ? "Điểm trung bình của tối đa 20 lần gần nhất phải từ 80 điểm trở lên"
          : "各スコアの直近最大20回の平均80点以上"}
      </p>
    </div>

    {isLoading ? (
      <p
        role="status"
        className="mt-4 text-sm font-semibold text-[#60788e]"
      >
        {text.loading}
      </p>
    ) : progress ? (
      <>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <ProgressMetric
            label={
              language === "vi"
                ? "Điểm hội thoại TB"
                : "会話平均"
            }
            value={`${progress.conversationAverage.toFixed(
              1,
            )} / 80`}
          />

          <ProgressMetric
            label={
              language === "vi"
                ? "Điểm luyện nói đuổi TB"
                : "シャドーイング平均"
            }
            value={`${progress.shadowingAverage.toFixed(
              1,
            )} / 80`}
          />

          <ProgressMetric
            label={
              language === "vi"
                ? "Số lần hội thoại"
                : "会話回数"
            }
            value={
              language === "vi"
                ? `${progress.conversationCount} lần`
                : `${progress.conversationCount} 回`
            }
          />

          <ProgressMetric
            label={
              language === "vi"
                ? "Số lần luyện nói đuổi"
                : "シャドーイング回数"
            }
            value={
              language === "vi"
                ? `${progress.shadowingCount} lần`
                : `${progress.shadowingCount} 回`
            }
          />
        </div>

        <div className="mt-5 flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={() =>
              void handleResetScores(1)
            }
            disabled={isResetting || !progress}
            className="rounded-full border border-red-300 bg-white/80 px-5 py-2.5 text-sm font-bold text-red-700 shadow-sm transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isResetting && resettingLevel === 1
              ? language === "vi"
                ? "Đang đặt lại..."
                : "リセット中..."
              : language === "vi"
                ? "Đặt lại điểm Cấp độ 1"
                : "Level 1の点数をリセット"}
          </button>

          {resetMessage &&
          resettingLevel === 1 ? (
            <p
              role="status"
              className="text-right text-sm font-semibold text-[#60788e]"
            >
              {resetMessage}
            </p>
          ) : null}
        </div>
      </>
    ) : errorMessage ? (
      <p
        role="alert"
        className="mt-4 text-sm font-bold text-[#8d332b]"
      >
        {errorMessage}
      </p>
    ) : (
      <p className="mt-4 text-sm font-semibold text-[#60788e]">
        {language === "vi" ? (
          <>
            Vui lòng{" "}
            <Link href="/" className="underline">
              đăng nhập
            </Link>{" "}
            để lưu tiến độ.
          </>
        ) : (
          <>
            進捗を保存するには{" "}
            <Link href="/" className="underline">
              ログイン
            </Link>{" "}
            してください。
          </>
        )}
      </p>
    )}
  </div>
</details>

{level2Progress &&
progress?.unlockedLevels.includes(2) ? (
  <details
    open
    className="group mb-6 overflow-hidden rounded-[24px] border border-[#b9dced] bg-[#f3fbff]/85 shadow-[0_12px_35px_rgba(54,118,163,0.09)]"
  >
    <summary className="relative cursor-pointer list-none px-5 py-5 text-center sm:px-6 [&::-webkit-details-marker]:hidden">
      <div>
        <h2 className="text-xl font-black text-[#354a5c]">
          {language === "vi"
            ? "Tiến độ học tập Cấp độ 2"
            : "Level 2の学習進捗"}
        </h2>

        <p className="mt-1 text-xs font-semibold text-[#71869a]">
          {language === "vi"
            ? "Minna no Nihongo, bài 11–20"
            : "みんなの日本語 第11～20課"}
        </p>
      </div>

      <span
        aria-hidden="true"
        className="absolute right-5 top-1/2 -translate-y-1/2 text-xl font-black text-[#71869a] transition-transform group-open:rotate-180"
      >
        ▾
      </span>
    </summary>

    <div className="border-t border-[#cfe6f2] px-5 pb-5 pt-4 sm:px-6 sm:pb-6">
      <div className="text-left">
        <h3 className="text-sm font-black text-[#53697d]">
          {language === "vi"
            ? "Điều kiện mở khóa Cấp độ 3"
            : "Level 3の解放条件"}
        </h3>

        <p className="mt-1 text-xs font-semibold text-[#71869a]">
          {language === "vi"
            ? "Điểm trung bình của tối đa 20 lần gần nhất phải từ 80 điểm trở lên"
            : "各スコアの直近最大20回の平均80点以上"}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <ProgressMetric
          label={
            language === "vi"
              ? "Điểm hội thoại TB"
              : "会話平均"
          }
          value={`${level2Progress.conversationAverage.toFixed(
            1,
          )} / 80`}
        />

        <ProgressMetric
          label={
            language === "vi"
              ? "Điểm luyện nói đuổi TB"
              : "シャドーイング平均"
          }
          value={`${level2Progress.shadowingAverage.toFixed(
            1,
          )} / 80`}
        />

        <ProgressMetric
          label={
            language === "vi"
              ? "Số lần hội thoại"
              : "会話回数"
          }
          value={
            language === "vi"
              ? `${level2Progress.conversationCount} lần`
              : `${level2Progress.conversationCount} 回`
          }
        />

        <ProgressMetric
          label={
            language === "vi"
              ? "Số lần luyện nói đuổi"
              : "シャドーイング回数"
          }
          value={
            language === "vi"
              ? `${level2Progress.shadowingCount} lần`
              : `${level2Progress.shadowingCount} 回`
          }
        />
      </div>

      <div className="mt-5 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={() =>
            void handleResetScores(2)
          }
          disabled={
            isResetting || !level2Progress
          }
          className="rounded-full border border-red-300 bg-white/80 px-5 py-2.5 text-sm font-bold text-red-700 shadow-sm transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isResetting && resettingLevel === 2
            ? language === "vi"
              ? "Đang đặt lại..."
              : "リセット中..."
            : language === "vi"
              ? "Đặt lại điểm Cấp độ 2"
              : "Level 2の点数をリセット"}
        </button>

        {resetMessage &&
        resettingLevel === 2 ? (
          <p
            role="status"
            className="text-right text-sm font-semibold text-[#60788e]"
          >
            {resetMessage}
          </p>
        ) : null}
      </div>
    </div>
  </details>
) : null}
      <section
  aria-label={
    language === "vi"
      ? "Cấp độ học tập"
      : "学習レベル"
  }
  className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3"
>
  {levels.map((level) => (
    <LevelCard
      key={level}
      level={level}
      unlocked={Boolean(
        progress?.unlockedLevels.includes(level)
      )}
      language={language}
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
