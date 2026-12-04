import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/components/language-provider";

export const metadata: Metadata = {
  title: "HIYOKO先生の日本語会話教室 | ログイン",
  description: "HIYOKO先生と日本語会話を学びましょう。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="antialiased">
  <LanguageProvider>
    {children}
  </LanguageProvider>
</body>
    </html>
  );
}
