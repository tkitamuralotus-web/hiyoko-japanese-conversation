import type { Metadata } from "next";
import { RegisterCard } from "@/components/register/register-card";
import { HeroPanel } from "@/components/login/hero-panel";

export const metadata: Metadata = {
  title: "新規登録 | HIYOKO先生の日本語会話教室",
  description: "HIYOKO先生の日本語会話教室に新規登録します。",
};

export default function RegisterPage() {
return (
  <main className="relative min-h-svh overflow-hidden">
    <div className="absolute inset-0">
      <HeroPanel />
    </div>

    <div className="relative z-10 flex min-h-svh items-center justify-center px-4 py-8 lg:justify-end lg:px-16">
      <RegisterCard />
    </div>
  </main>
);
}
