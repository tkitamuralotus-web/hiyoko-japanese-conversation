import { CharacterImage } from "@/components/worlds/character-image";

type HiyokoMood = "idle" | "speaking" | "praise" | "thinking";

export function HiyokoTeacher({
  mood = "idle",
  className = "",
}: {
  mood?: HiyokoMood;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label="黄色いひよこのHIYOKO先生"
      className={`hiyoko-float hiyoko-teacher hiyoko-teacher--${mood} relative flex size-[190px] shrink-0 items-center justify-center sm:size-[220px] ${className}`}
    >
      <CharacterImage
        character="hiyoko"
        alt=""
        className="size-full object-contain drop-shadow-[0_16px_16px_rgba(83,51,21,0.24)]"
      />
    </div>
  );
}
