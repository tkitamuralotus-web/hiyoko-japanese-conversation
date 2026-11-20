import Image from "next/image";

export function HeroPanel() {
  return (
    <section
      aria-label="HIYOKO先生の日本語会話教室"
      className="relative min-h-[42svh] overflow-hidden bg-[#ffe9a8] lg:min-h-svh lg:w-[60%] lg:flex-none"
    >
      <Image
        src="/images/login-reference.png"
        alt="HIYOKO先生と一緒に日本語会話を学ぶイラスト"
        fill
        priority
        sizes="(min-width: 1024px) 60vw, 100vw"
        className="object-cover object-left"
      />
      <h1 className="sr-only">HIYOKO先生の日本語会話教室</h1>
    </section>
  );
}
