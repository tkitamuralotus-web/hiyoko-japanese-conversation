"use client";

import Image from "next/image";
import { useState } from "react";

type Character = "hiyoko" | "mother-hen";

const characterAssets: Record<
  Character,
  { src: string; placeholder: string; placeholderClassName: string }
> = {
  hiyoko: {
    src: "/characters/hiyoko.png",
    placeholder: "🐣",
    placeholderClassName: "bg-gradient-to-br from-[#fff29a] to-[#f8c537]",
  },
  "mother-hen": {
    src: "/characters/mother-hen.png",
    placeholder: "🐔",
    placeholderClassName: "bg-gradient-to-br from-[#ffe5cf] to-[#e9a47d]",
  },
};

export function CharacterImage({
  character,
  alt,
  className = "",
  placeholderClassName = "text-8xl",
}: {
  character: Character;
  alt: string;
  className?: string;
  placeholderClassName?: string;
}) {
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const asset = characterAssets[character];

  if (imageUnavailable) {
    return (
      <div
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={`flex items-center justify-center rounded-full ${asset.placeholderClassName} ${className}`}
      >
        <span
          aria-hidden="true"
          className={`select-none leading-none ${placeholderClassName}`}
        >
          {asset.placeholder}
        </span>
      </div>
    );
  }

  return (
    <Image
      src={asset.src}
      alt={alt}
      width={220}
      height={220}
      className={className}
      onError={() => setImageUnavailable(true)}
    />
  );
}
