"use client";

import { useLanguage } from "@/components/language-provider";

export function LanguageToggleButton() {
  const { language, toggleLanguage } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label={
        language === "ja"
          ? "ベトナム語に切り替える"
          : "Chuyển sang tiếng Nhật"
      }
      className="rounded-full border border-white/70 bg-white/70 px-4 py-2 text-sm font-bold text-[#3d5166] shadow-md backdrop-blur-sm transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244d39]"
    >
      {language === "ja"
        ? "Tiếng Việt"
        : "日本語"}
    </button>
  );
}