import { Button } from "@/components/ui/button";

type SocialLoginButtonsProps = {
  disabled: boolean;
  onGoogle: () => void;
  onFacebook: () => void;
};

export function SocialLoginButtons({
  disabled,
  onGoogle,
  onFacebook,
}: SocialLoginButtonsProps) {
  const iconButtonClass =
    "size-11 rounded-full border border-white bg-white/90 p-0 shadow-[0_3px_10px_rgba(45,83,124,0.17)] transition hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_6px_14px_rgba(45,83,124,0.2)]";

  return (
    <div className="flex items-center justify-center gap-3">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className={iconButtonClass}
        aria-label="Googleでログイン"
        onClick={onGoogle}
        disabled={disabled}
      >
        <GoogleIcon />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className={iconButtonClass}
        aria-label="Facebookでログイン"
        onClick={onFacebook}
        disabled={disabled}
      >
        <span
          aria-hidden="true"
          className="flex size-7 items-end justify-center overflow-hidden rounded-full bg-[#1877f2] text-[25px] font-black leading-[26px] text-white"
        >
          f
        </span>
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className={`${iconButtonClass} cursor-not-allowed opacity-55`}
        aria-label="Zaloログイン（近日公開）"
        title="Zaloログインは後日実装予定です"
        disabled
      >
        <span
          aria-hidden="true"
          className="flex size-7 items-center justify-center rounded-full bg-[#087cf0] text-[11px] font-black italic text-white"
        >
          Z
        </span>
      </Button>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className="size-6"
      fill="none"
    >
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.7c3.9-3.6 6-8.8 6-15Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.7-5.1c-1.8 1.2-4 1.9-6.8 1.9-5.2 0-9.6-3.5-11.2-8.2H6v5.2A20 20 0 0 0 24 44Z"
      />
      <path
        fill="#FBBC05"
        d="M12.8 27.7a12 12 0 0 1 0-7.4v-5.2H6a20 20 0 0 0 0 17.8l6.8-5.2Z"
      />
      <path
        fill="#EA4335"
        d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8A19.2 19.2 0 0 0 24 4a20 20 0 0 0-18 11.1l6.8 5.2c1.6-4.7 6-8.2 11.2-8.2Z"
      />
    </svg>
  );
}
