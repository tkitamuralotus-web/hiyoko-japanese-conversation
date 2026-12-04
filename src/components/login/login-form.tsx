"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { LoginMethod } from "./login-types";

type LoginFormProps = {
  email: string;
  onEmailChange: (email: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onPasswordReset: () => void;
  busy: LoginMethod;
  text: {
  email: string;
  emailPlaceholder: string;
  password: string;
  passwordPlaceholder: string;
  forgotPassword: string;
  login: string;
  loggingIn: string;
};
};

export function LoginForm({
  email,
  onEmailChange,
  onSubmit,
  onPasswordReset,
  busy,
  text,
}: LoginFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isBusy = busy !== null;

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <label
          htmlFor="email"
          className="mb-1.5 block text-sm font-bold text-[#344a62]"
        >
          {text.email}
        </label>
        <div className="relative">
          <Mail
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[#8193a5]"
          />
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            placeholder={text.emailPlaceholder}
            className="h-11 rounded-full border-white bg-white/65 pl-11 pr-4 text-[15px] text-[#293e55] shadow-[inset_0_1px_3px_rgba(37,71,104,0.09)] placeholder:text-[#97a5b3] focus-visible:border-sky-400 focus-visible:ring-sky-300/50"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-1.5 block text-sm font-bold text-[#344a62]"
        >
          {text.password}
        </label>
        <div className="relative">
          <LockKeyhole
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[#8193a5]"
          />
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder={text.passwordPlaceholder}
            className="h-11 rounded-full border-white bg-white/65 pl-11 pr-12 text-[15px] text-[#293e55] shadow-[inset_0_1px_3px_rgba(37,71,104,0.09)] placeholder:text-[#97a5b3] focus-visible:border-sky-400 focus-visible:ring-sky-300/50"
          />
          <button
            type="button"
            aria-label={showPassword ? "パスワードを隠す" : "パスワードを表示"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((visible) => !visible)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#8393a4] transition hover:text-[#3d638a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" className="size-[18px]" />
            ) : (
              <Eye aria-hidden="true" className="size-[18px]" />
            )}
          </button>
        </div>
      </div>

      <Button
        type="submit"
        disabled={isBusy}
        className="mt-1 h-12 w-full rounded-full bg-gradient-to-b from-[#ffdf5d] to-[#f6b92e] text-base font-extrabold tracking-wide text-[#493815] shadow-[0_5px_12px_rgba(187,133,26,0.28),inset_0_1px_0_rgba(255,255,255,0.75)] transition hover:brightness-105 hover:shadow-[0_7px_16px_rgba(187,133,26,0.34)] active:translate-y-px disabled:opacity-70"
      >
        {busy === "email" ? text.loggingIn : text.login}
      </Button>

      <div className="pt-0.5 text-center">
        <button
          type="button"
          onClick={onPasswordReset}
          disabled={isBusy}
          className="text-[13px] font-medium text-[#344a62] underline decoration-[#8a9bad] underline-offset-2 transition hover:text-sky-800 disabled:opacity-60"
        >
          {text.forgotPassword}
        </button>
      </div>
    </form>
  );
}
