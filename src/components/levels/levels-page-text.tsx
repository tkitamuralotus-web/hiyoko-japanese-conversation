"use client";

import { useLanguage } from "@/components/language-provider";

export function LevelsPageHeader() {
  const { language } = useLanguage();

  return (
    <header className="mx-auto mb-9 max-w-2xl text-center sm:mb-12">
      <p className="inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/75 px-4 py-2 shadow-md">
        <span aria-hidden="true">🐣</span>
        HIYOKO JAPANESE CONVERSATION
      </p>

      <h1 className="mt-5 text-3xl font-black tracking-tight text-[#263e56] sm:text-4xl md:text-5xl">
        {language === "vi"
          ? "Hãy chọn cấp độ"
          : "レベルを選んでください"}
      </h1>

      <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-[#60788e] sm:text-base">
        {language === "vi"
          ? "Hãy học tiếng Nhật từng bước theo tốc độ của bạn."
          : "自分のペースで、一歩ずつ日本語を学びましょう。"}

        <br className="hidden sm:block" />

        {language === "vi"
          ? "Hãy bắt đầu từ Cấp độ 1!"
          : "まずはLevel 1からスタート！"}
      </p>
    </header>
  );
}

export function LevelsPageFooter() {
  const { language } = useLanguage();

  return (
    <p className="mt-8 text-center text-xs font-medium text-[#71869a]">
      <span aria-hidden="true">🌱</span>{" "}
      {language === "vi"
        ? "Các cấp độ mới sẽ lần lượt được phát hành"
        : "新しいレベルは順次公開予定です"}
    </p>
  );
}