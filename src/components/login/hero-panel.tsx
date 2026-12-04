import Image from "next/image";

export function HeroPanel() {
  return (
    <section
      aria-label="HIYOKO先生の日本語会話教室"
      className="relative h-full min-h-svh w-full overflow-hidden bg-[#ffe9a8]"
    >
      <Image
        src="/images/login-classroom.gif"
        alt="HIYOKO先生と一緒に日本語会話を学ぶイラスト"
        fill
        priority
        unoptimized
        sizes="(min-width: 1024px) 60vw, 100vw"
        className="object-cover object-center"
      />

      <h1 className="sr-only">
        HIYOKO先生の日本語会話教室
      </h1>
    </section>
  );
}