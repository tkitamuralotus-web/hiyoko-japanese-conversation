import { HeroPanel } from "@/components/login/hero-panel";
import { LoginCard } from "@/components/login/login-card";

export default function Home() {
  return (
    <main className="flex min-h-svh flex-col lg:flex-row">
      <HeroPanel />
      <LoginCard />
    </main>
  );
}
