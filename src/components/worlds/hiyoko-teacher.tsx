import { HiyokoSpline } from "@/components/worlds/hiyoko-spline";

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
     <HiyokoSpline className="size-full origin-bottom translate-y-[100px] scale-[2.4]" />
    </div>
  );
}
