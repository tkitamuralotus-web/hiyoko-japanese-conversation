import type { Metadata } from "next";
import { RegisterCard } from "@/components/register/register-card";
import { HeroPanel } from "@/components/login/hero-panel";

export const metadata: Metadata = {
  title: "新規登録 | HIYOKO先生の日本語会話教室",
  description: "HIYOKO先生の日本語会話教室に新規登録します。",
};

export default function RegisterPage() {
  return (
    <main className="flex min-h-svh flex-col lg:flex-row">
      <HeroPanel />
      <RegisterCard />
    </main>
  );
}
