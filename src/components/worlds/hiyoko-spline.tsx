"use client";

import Spline from "@splinetool/react-spline";

type HiyokoSplineProps = {
  className?: string;
};

export function HiyokoSpline({
  className = "",
}: HiyokoSplineProps) {
  return (
    <div
      className={`relative h-full w-full overflow-hidden ${className}`}
      aria-label="HIYOKO先生"
    >
      <Spline
  scene="https://prod.spline.design/6dnvcMUYbnaSlDV0/scene.splinecode"
  className="h-full w-full pointer-events-none"
/>
    </div>
  );
}