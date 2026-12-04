"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

type Language = "ja" | "vi";

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
};

const LanguageContext =
  createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [language, setLanguageState] =
    useState<Language>("ja");

  useEffect(() => {
    const savedLanguage =
      window.localStorage.getItem("app-language");

    if (savedLanguage === "ja" || savedLanguage === "vi") {
      setLanguageState(savedLanguage);
    }
  }, []);

  useEffect(() => {
  document.documentElement.lang = language;
}, [language]);

  function setLanguage(nextLanguage: Language) {
    setLanguageState(nextLanguage);
    window.localStorage.setItem(
      "app-language",
      nextLanguage
    );
  }

  function toggleLanguage() {
    setLanguage(language === "ja" ? "vi" : "ja");
  }

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error(
      "useLanguage must be used inside LanguageProvider"
    );
  }

  return context;
}