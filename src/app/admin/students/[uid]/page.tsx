"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";

type StudentDetail = {
  uid: string;
  email: string;
  displayName: string;
  disabled: boolean;
  createdAt: string;
  lastSignInAt: string | null;
};

type Progress = {
  currentLevel: number;
  conversationCount: number;
  shadowingCount: number;
  conversationAverage: number;
  shadowingAverage: number;
  unlockedLevels: number[];
};

type ConversationScore = {
  id: string;
  totalScore?: number;
  grammarScore?: number;
  vocabularyScore?: number;
  naturalScore?: number;
  conversationScore?: number;
  createdAt: string | null;
  messages?: Array<{
    role: string;
    text: string;
  }>;
};

type ShadowingScore = {
  id: string;
  totalScore?: number;
  createdAt: string | null;
};

type StudentDetailResponse = {
  student: StudentDetail;
  progress: Progress;
  conversationScores: ConversationScore[];
  shadowingScores: ShadowingScore[];
};

export default function StudentDetailPage() {
  const params = useParams<{ uid: string }>();
  const uid = params.uid;

  const [data, setData] =
    useState<StudentDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [selectedConversation, setSelectedConversation] =
  useState<ConversationScore | null>(null);


  useEffect(() => {
    const auth = getFirebaseAuth();

    return onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        setMessage("管理者アカウントでログインしてください。");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setMessage("");

        const idToken = await currentUser.getIdToken(true);

        const response = await fetch(
          `/api/admin/students/${encodeURIComponent(uid)}`,
          {
            headers: {
              Authorization: `Bearer ${idToken}`,
            },
          }
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.error ||
              "学生の詳細情報を取得できませんでした。"
          );
        }

        setData(result);
      } catch (error) {
        setMessage(
          error instanceof Error
            ? error.message
            : "学生の詳細情報を取得できませんでした。"
        );
      } finally {
        setLoading(false);
      }
    });
  }, [uid]);

  if (loading) {
    return (
      <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
        <p>学生情報を読み込み中...</p>
      </main>
    );
  }

  if (message || !data) {
    return (
      <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
        <a
          href="/admin"
          className="text-sm font-medium text-blue-700"
        >
          ← 管理者画面へ戻る
        </a>

        <p className="mt-6 rounded-xl bg-red-50 p-4 text-red-700">
          {message || "学生情報が見つかりません。"}
        </p>
      </main>
    );
  }

  const { student, progress } = data;

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
      <a
        href="/admin"
        className="text-sm font-medium text-blue-700"
      >
        ← 管理者画面へ戻る
      </a>

      <div className="mt-6">
        <h1 className="text-3xl font-bold">
          {student.displayName || "名前未設定"}
        </h1>

        <p className="mt-2 text-gray-600">
          {student.email || "メールアドレスなし"}
        </p>

        <span
          className={
            student.disabled
              ? "mt-3 inline-block rounded-full bg-red-100 px-3 py-1 text-sm text-red-800"
              : "mt-3 inline-block rounded-full bg-green-100 px-3 py-1 text-sm text-green-800"
          }
        >
          {student.disabled ? "利用停止中" : "利用中"}
        </span>
      </div>

      <section className="mt-8">
        <h2 className="text-xl font-semibold">学習進捗</h2>

        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-5">
          <div className="rounded-2xl bg-blue-50 p-4">
            <p className="text-sm text-gray-600">現在レベル</p>
            <p className="mt-2 text-2xl font-bold text-blue-700">
              Lv. {progress.currentLevel}
            </p>
          </div>

          <div className="rounded-2xl bg-orange-50 p-4">
            <p className="text-sm text-gray-600">会話回数</p>
            <p className="mt-2 text-2xl font-bold text-orange-700">
              {progress.conversationCount}回
            </p>
          </div>

          <div className="rounded-2xl bg-purple-50 p-4">
            <p className="text-sm text-gray-600">
              シャドーイング回数
            </p>
            <p className="mt-2 text-2xl font-bold text-purple-700">
              {progress.shadowingCount}回
            </p>
          </div>

          <div className="rounded-2xl bg-green-50 p-4">
            <p className="text-sm text-gray-600">会話平均点</p>
            <p className="mt-2 text-2xl font-bold text-green-700">
              {progress.conversationAverage.toFixed(1)}点
            </p>
          </div>

          <div className="rounded-2xl bg-cyan-50 p-4">
            <p className="text-sm text-gray-600">
              シャドーイング平均点
            </p>
            <p className="mt-2 text-2xl font-bold text-cyan-700">
              {progress.shadowingAverage.toFixed(1)}点
            </p>
          </div>
        </div>
      </section>
            <details
  open
  className="mt-8 rounded-2xl border bg-white p-6 shadow-sm"
>
  <summary className="cursor-pointer select-none text-xl font-semibold">
    最近の会話スコア
  </summary>

        {data.conversationScores.length === 0 ? (
          <p className="mt-4 text-gray-600">
            会話スコアの記録はありません。
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b text-sm text-gray-600">
                  <th className="px-3 py-3">日時</th>
                  <th className="px-3 py-3">総合点</th>
                  <th className="px-3 py-3">文法</th>
                  <th className="px-3 py-3">語彙</th>
                  <th className="px-3 py-3">自然さ</th>
                  <th className="px-3 py-3">会話</th>
                  <th className="px-3 py-3">会話履歴</th>
                </tr>
              </thead>

              <tbody>
                {data.conversationScores.map((score) => (
                  <tr
                    key={score.id}
                    className="border-b last:border-b-0"
                  >
                    <td className="px-3 py-3 text-sm text-gray-600">
                      {score.createdAt
                        ? new Date(
                            score.createdAt
                          ).toLocaleString("ja-JP")
                        : "日時不明"}
                    </td>

                    <td className="px-3 py-3 font-bold">
                      {score.totalScore ?? 0}点
                    </td>

                    <td className="px-3 py-3">
                      {score.grammarScore ?? 0}点
                    </td>

                    <td className="px-3 py-3">
                      {score.vocabularyScore ?? 0}点
                    </td>

                    <td className="px-3 py-3">
                      {score.naturalScore ?? 0}点
                    </td>

                    <td className="px-3 py-3">
                      {score.conversationScore ?? 0}点
                    </td>
                    <td className="px-3 py-3">
  {score.messages && score.messages.length > 0 ? (
    <button
      type="button"
      onClick={() => setSelectedConversation(score)}
      className="rounded-lg border border-blue-300 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"
    >
      会話履歴を見る
    </button>
  ) : (
    <span className="text-sm text-gray-400">
      履歴なし
    </span>
  )}
</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>

            <details
  open
  className="mt-8 rounded-2xl border bg-white p-6 shadow-sm"
>
  <summary className="cursor-pointer select-none text-xl font-semibold">
    最近のシャドーイングスコア
  </summary>

        {data.shadowingScores.length === 0 ? (
          <p className="mt-4 text-gray-600">
            シャドーイングスコアの記録はありません。
          </p>
        ) : (
          <ul className="mt-4 divide-y">
            {data.shadowingScores.map((score) => (
              <li
                key={score.id}
                className="flex items-center justify-between gap-4 py-4"
              >
                <div>
                  <p className="text-sm text-gray-600">
                    {score.createdAt
                      ? new Date(
                          score.createdAt
                        ).toLocaleString("ja-JP")
                      : "日時不明"}
                  </p>
                </div>

                <p className="text-xl font-bold text-purple-700">
                  {score.totalScore ?? 0}点
                </p>
              </li>
            ))}
          </ul>
        )}
      </details>
            {selectedConversation && (
        <section className="mt-8 rounded-2xl border bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">会話履歴</h2>

              <p className="mt-1 text-sm text-gray-500">
                {selectedConversation.createdAt
                  ? new Date(
                      selectedConversation.createdAt
                    ).toLocaleString("ja-JP")
                  : "日時不明"}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedConversation(null)}
              className="rounded-lg border px-3 py-2 text-sm font-medium hover:bg-gray-50"
            >
              閉じる
            </button>
          </div>

          <div className="mt-6 space-y-4">
            {selectedConversation.messages?.map(
              (conversationMessage, index) => {
                const isStudent =
                  conversationMessage.role === "user";

                return (
                  <div
                    key={`${conversationMessage.role}-${index}`}
                    className={
                      isStudent
                        ? "ml-auto max-w-[85%] rounded-2xl bg-blue-600 px-4 py-3 text-white"
                        : "mr-auto max-w-[85%] rounded-2xl bg-gray-100 px-4 py-3 text-gray-900"
                    }
                  >
                    <p
                      className={
                        isStudent
                          ? "mb-1 text-xs font-semibold text-blue-100"
                          : "mb-1 text-xs font-semibold text-gray-500"
                      }
                    >
                      {isStudent ? "学生" : "キャラクター"}
                    </p>

                    <p className="whitespace-pre-wrap">
                      {conversationMessage.text}
                    </p>
                  </div>
                );
              }
            )}
          </div>
        </section>
      )}
    </main>
  );
}