"use client";

import { BackToLoginButton } from "@/components/back-to-login-button";
import Link from "next/link";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useState,
} from "react";
import {
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";

type AllowedEmail = {
  id: string;
  email: string;
  className: string;
  enabled: boolean;
  createdAt: string | null;
};

type Student = {
  uid: string;
  email: string;
  displayName: string;
  className: string;
  disabled: boolean;
  createdAt: string;
  lastSignInAt: string | null;
  progress: {
    currentLevel: number;
    conversationCount: number;
    shadowingCount: number;
    conversationAverage: number;
    shadowingAverage: number;
    unlockedLevels: number[];
  };
};

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [allowedEmails, setAllowedEmails] = useState<AllowedEmail[]>([]);
  const [newEmail, setNewEmail] = useState("");
  const [newClassName, setNewClassName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [revokingEmail, setRevokingEmail] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [updatingStudentUid, setUpdatingStudentUid] =
    useState<string | null>(null);
  const [deletingStudentUid, setDeletingStudentUid] =
    useState<string | null>(null);


  const loadAllowedEmails = useCallback(async (currentUser: User) => {
    setLoading(true);
    setMessage("");

    try {
      const idToken = await currentUser.getIdToken(true);

      const response = await fetch("/api/admin/allowed-emails", {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "許可メール一覧を取得できませんでした。"
        );
      }

      setAllowedEmails(result.allowedEmails ?? []);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "許可メール一覧を取得できませんでした。"
      );
    } finally {
      setLoading(false);
    }
  }, []);

    const loadStudents = useCallback(async (currentUser: User) => {
    setStudentsLoading(true);

    try {
      const idToken = await currentUser.getIdToken(true);

      const response = await fetch("/api/admin/students", {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "学生一覧を取得できませんでした。"
        );
      }

      setStudents(result.students ?? []);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "学生一覧を取得できませんでした。"
      );
    } finally {
      setStudentsLoading(false);
    }
  }, []);

  useEffect(() => {
    const auth = getFirebaseAuth();

    return onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (!currentUser) {
        setLoading(false);
        setMessage("管理者アカウントでログインしてください。");
        return;
      }

      await Promise.all([
  loadAllowedEmails(currentUser),
  loadStudents(currentUser),
]);
    });
  }, [loadAllowedEmails, loadStudents]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !newEmail.trim()) {
      return;
    }

    setAdding(true);
    setMessage("");

    try {
          const idToken = await user.getIdToken(true);

      const response = await fetch("/api/admin/allowed-emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
  email: newEmail,
  className: newClassName,
}),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "メールアドレスを許可できませんでした。"
        );
      }

      setNewEmail("");
      setNewClassName("");
      setMessage("メールアドレスを許可しました。");
      await loadAllowedEmails(user);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "メールアドレスを許可できませんでした。"
      );
    } finally {
      setAdding(false);
    }
  }

    async function handleRevoke(email: string) {
    if (!user) {
      return;
    }

    const confirmed = window.confirm(
      `${email} の新規登録許可を取り消しますか？`
    );

    if (!confirmed) {
      return;
    }

    setRevokingEmail(email);
    setMessage("");

    try {
      const idToken = await user.getIdToken(true);

      const response = await fetch("/api/admin/allowed-emails", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ email }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "許可を取り消せませんでした。"
        );
      }

      setMessage("メールアドレスの許可を取り消しました。");
      await loadAllowedEmails(user);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "許可を取り消せませんでした。"
      );
    } finally {
      setRevokingEmail(null);
    }
  }

    async function handleStudentStatus(student: Student) {
    if (!user) {
      return;
    }

    const nextDisabled = !student.disabled;

    const confirmed = window.confirm(
      nextDisabled
        ? `${student.email} の利用を停止しますか？`
        : `${student.email} の利用を再開しますか？`
    );

    if (!confirmed) {
      return;
    }

    setUpdatingStudentUid(student.uid);
    setMessage("");

    try {
      const idToken = await user.getIdToken(true);

      const response = await fetch("/api/admin/students", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          uid: student.uid,
          disabled: nextDisabled,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "学生の利用状態を変更できませんでした。"
        );
      }

      setMessage(
        nextDisabled
          ? "学生の利用を停止しました。"
          : "学生の利用を再開しました。"
      );

      await loadStudents(user);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "学生の利用状態を変更できませんでした。"
      );
    } finally {
      setUpdatingStudentUid(null);
    }
  }

    async function handleDeleteStudent(student: Student) {
    if (!user) {
      return;
    }

    const confirmed = window.confirm(
      `${student.email} の学生アカウントを完全に削除しますか？\nこの操作は元に戻せません。`
    );

    if (!confirmed) {
      return;
    }

    setDeletingStudentUid(student.uid);
    setMessage("");

    try {
      const idToken = await user.getIdToken(true);

      const response = await fetch("/api/admin/students", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          uid: student.uid,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "学生アカウントを削除できませんでした。"
        );
      }

      setMessage("学生アカウントを削除しました。");
      await loadStudents(user);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "学生アカウントを削除できませんでした。"
      );
    } finally {
      setDeletingStudentUid(null);
    }
  }

  const studentsByClass = students.reduce<
  Record<string, Student[]>
>((groups, student) => {
  const className =
    student.className?.trim() || "クラス未設定";

  if (!groups[className]) {
    groups[className] = [];
  }

  groups[className].push(student);

  return groups;
}, {});

const classEntries = Object.entries(studentsByClass).sort(
  ([classNameA], [classNameB]) =>
    classNameA.localeCompare(classNameB, "ja")
);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-10">
        <div className="mb-6 flex justify-end">
  <BackToLoginButton />
</div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold">管理者画面</h1>
        <p className="mt-2 text-sm text-gray-600">
          学生の新規登録を許可するメールアドレスを管理します。
        </p>
      </div>

      <section className="rounded-2xl border bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold">
          学生メールアドレスの新規許可
        </h2>

        <form
          onSubmit={handleSubmit}
          className="mt-4 flex flex-col gap-3 sm:flex-row"
        >
          <label htmlFor="student-email" className="sr-only">
            学生メールアドレス
          </label>

          <label htmlFor="class-name" className="sr-only">
  クラス名
</label>

<input
  id="class-name"
  type="text"
  value={newClassName}
  onChange={(event) => setNewClassName(event.target.value)}
  placeholder="クラス名（例：1年A組）"
  required
  className="min-w-0 flex-1 rounded-xl border px-4 py-3"
/>

          <input
            id="student-email"
            type="email"
            value={newEmail}
            onChange={(event) => setNewEmail(event.target.value)}
            placeholder="student@example.com"
            required
            className="min-w-0 flex-1 rounded-xl border px-4 py-3"
          />

          <button
            type="submit"
            disabled={adding || !user}
            className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {adding ? "追加中..." : "許可する"}
          </button>
        </form>

        {message && (
          <p
            role="status"
            className="mt-4 rounded-xl bg-gray-100 px-4 py-3 text-sm"
          >
            {message}
          </p>
        )}
      </section>

      <details
  open
  className="mt-8 rounded-2xl border bg-white p-6 shadow-sm"
>
  <summary className="cursor-pointer select-none text-xl font-semibold">
    許可済みメールアドレス
  </summary>

        {loading ? (
          <p className="mt-4 text-gray-600">読み込み中...</p>
        ) : allowedEmails.length === 0 ? (
          <p className="mt-4 text-gray-600">
            許可済みメールアドレスはありません。
          </p>
        ) : (
          <ul className="mt-4 divide-y">
            {allowedEmails.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-4 py-4"
              >
                <div>
                  <p className="font-medium">{item.email}</p>
                  <p className="mt-1 text-sm font-medium text-blue-700">
  クラス：{item.className}
</p>
                  <p className="text-sm text-gray-500">
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString("ja-JP")
                      : "登録日時を取得中"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
  <span
    className={
      item.enabled
        ? "rounded-full bg-green-100 px-3 py-1 text-sm text-green-800"
        : "rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-600"
    }
  >
    {item.enabled ? "許可中" : "無効"}
  </span>

  {item.enabled && (
    <button
      type="button"
      onClick={() => handleRevoke(item.email)}
      disabled={revokingEmail === item.email}
      className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {revokingEmail === item.email
        ? "取り消し中..."
        : "取り消す"}
    </button>
  )}
</div>
              </li>
            ))}
          </ul>
        )}
      </details>
            <section className="mt-8 rounded-2xl border bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold">登録済み学生</h2>

        {studentsLoading ? (
          <p className="mt-4 text-gray-600">
            学生一覧を読み込み中...
          </p>
        ) : students.length === 0 ? (
          <p className="mt-4 text-gray-600">
            登録済みの学生はいません。
          </p>
        ) : (
          <div className="mt-4 space-y-4">
  {classEntries.map(([className, classStudents]) => (
    <details
      key={className}
      open
      className="rounded-2xl border bg-gray-50"
    >
      <summary className="flex cursor-pointer select-none items-center justify-between gap-4 px-5 py-4 font-semibold">
        <span>{className}</span>

        <span className="rounded-full bg-blue-100 px-3 py-1 text-sm text-blue-800">
          {classStudents.length}人
        </span>
      </summary>

      <ul className="divide-y border-t bg-white px-5">
        {classStudents.map((student) => (
              <li
                key={student.uid}
                className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-medium">
                    {student.displayName || "名前未設定"}
                  </p>

                  <p className="text-sm text-gray-600">
                    {student.email || "メールアドレスなし"}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    登録日時：
                    {new Date(student.createdAt).toLocaleString("ja-JP")}
                  </p>

                  <p className="text-xs text-gray-500">
                    最終ログイン：
                    {student.lastSignInAt
                      ? new Date(
                          student.lastSignInAt
                        ).toLocaleString("ja-JP")
                      : "記録なし"}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
  <div className="rounded-lg bg-blue-50 p-3">
    <p className="text-xs text-gray-500">現在レベル</p>
    <p className="mt-1 font-bold text-blue-700">
      Lv. {student.progress.currentLevel}
    </p>
  </div>

  <div className="rounded-lg bg-orange-50 p-3">
    <p className="text-xs text-gray-500">会話回数</p>
    <p className="mt-1 font-bold text-orange-700">
      {student.progress.conversationCount}回
    </p>
  </div>

  <div className="rounded-lg bg-purple-50 p-3">
    <p className="text-xs text-gray-500">
      シャドーイング回数
    </p>
    <p className="mt-1 font-bold text-purple-700">
      {student.progress.shadowingCount}回
    </p>
  </div>

  <div className="rounded-lg bg-green-50 p-3">
    <p className="text-xs text-gray-500">会話平均点</p>
    <p className="mt-1 font-bold text-green-700">
      {student.progress.conversationAverage.toFixed(1)}点
    </p>
  </div>

  <div className="rounded-lg bg-cyan-50 p-3">
    <p className="text-xs text-gray-500">
      シャドーイング平均点
    </p>
    <p className="mt-1 font-bold text-cyan-700">
      {student.progress.shadowingAverage.toFixed(1)}点
    </p>
  </div>
</div>
                </div>

                <div className="flex items-center gap-3">
                    
  <Link
    href={`/admin/students/${encodeURIComponent(student.uid)}`}
    className="rounded-lg border border-blue-300 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"
  >
    詳細を見る
  </Link>

  <span
    className={
      student.disabled
        ? "rounded-full bg-red-100 px-3 py-1 text-sm text-red-800"
        : "rounded-full bg-green-100 px-3 py-1 text-sm text-green-800"
    }
  >
    {student.disabled ? "利用停止中" : "利用中"}
  </span>
                  <span
                    className={
                      student.disabled
                        ? "rounded-full bg-red-100 px-3 py-1 text-sm text-red-800"
                        : "rounded-full bg-green-100 px-3 py-1 text-sm text-green-800"
                    }
                  >
                    {student.disabled ? "利用停止中" : "利用中"}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleStudentStatus(student)}
                    disabled={updatingStudentUid === student.uid}
                    className={
                      student.disabled
                        ? "rounded-lg border border-green-300 px-3 py-2 text-sm font-medium text-green-700 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
                        : "rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    }
                  >
                    {updatingStudentUid === student.uid
                      ? "変更中..."
                      : student.disabled
                        ? "利用を再開"
                        : "利用を停止"}
                  </button>
                  <button
  type="button"
  onClick={() => handleDeleteStudent(student)}
  disabled={
    deletingStudentUid === student.uid ||
    updatingStudentUid === student.uid
  }
  className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
>
  {deletingStudentUid === student.uid
    ? "削除中..."
    : "削除"}
</button>
                </div>
              </li>
                    ))}
      </ul>
    </details>
  ))}
</div>
        )}
      </section>
    </main>
  );
}