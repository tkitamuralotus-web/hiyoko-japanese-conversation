"use client";

import Spline from "@splinetool/react-spline";

type MamaTeacherProps = {
  className?: string;
};

export function MamaTeacher({
  className = "",
}: MamaTeacherProps) {
  return (
    <div
      className={`h-full w-full overflow-visible ${className}`}
    >
      <Spline
  scene="https://prod.spline.design/dj93thAnBJt03S1u/scene.splinecode"
  className="h-full w-full"
/>
    </div>
  );
}