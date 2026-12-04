import { HeroPanel } from "@/components/login/hero-panel";
import { LoginCard } from "@/components/login/login-card";
import { LanguageToggleButton } from "@/components/language-toggle-button";

export default function Home() {
  return (
    <main className="relative min-h-svh overflow-hidden">
      <div className="absolute right-4 top-4 z-30">
  <LanguageToggleButton />
</div>
      <div className="absolute inset-0">
        <HeroPanel />
      </div>

      <div className="relative z-10 flex min-h-svh items-center justify-center px-4 py-8 lg:justify-end lg:px-16">
        <LoginCard />
      </div>
    </main>
    
  );
}