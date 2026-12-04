"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type RegisterFormProps = {
  text: {
  name: string;
  namePlaceholder: string;
  email: string;
  emailPlaceholder: string;
  password: string;
  passwordPlaceholder: string;
  passwordConfirm: string;
  passwordConfirmPlaceholder: string;
  createAccount: string;
  creatingAccount: string;
};
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
};

export function RegisterForm({
  onSubmit,
  busy,
  text,
}: RegisterFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] =
    useState(false);

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <FormField id="name" label="{text.name}">
        <UserRound
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[#8193a5]"
        />
        <Input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          maxLength={100}
          required
          placeholder={text.namePlaceholder}
          className={inputClassName}
        />
      </FormField>

      <FormField id="email" label="{text.email}">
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
          placeholder={text.emailPlaceholder}
          className={inputClassName}
        />
      </FormField>

      <FormField id="password" label="{text.password}">
        <LockKeyhole
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[#8193a5]"
        />
        <Input
          id="password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          minLength={6}
          required
          placeholder={text.passwordPlaceholder}
          className={passwordInputClassName}
        />
        <PasswordVisibilityButton
          visible={showPassword}
          onToggle={() => setShowPassword((visible) => !visible)}
        />
      </FormField>

      <FormField id="passwordConfirmation" label="{text.passwordConfirm}">
        <LockKeyhole
          aria-hidden="true"
          className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-[#8193a5]"
        />
        <Input
          id="passwordConfirmation"
          name="passwordConfirmation"
          type={showPasswordConfirmation ? "text" : "password"}
          autoComplete="new-password"
          minLength={6}
          required
          placeholder={text.passwordConfirmPlaceholder}
          className={passwordInputClassName}
        />
        <PasswordVisibilityButton
          visible={showPasswordConfirmation}
          onToggle={() =>
            setShowPasswordConfirmation((visible) => !visible)
          }
        />
      </FormField>

      <Button
        type="submit"
        disabled={busy}
        className="mt-1 h-12 w-full rounded-full bg-gradient-to-b from-[#ffdf5d] to-[#f6b92e] text-base font-extrabold tracking-wide text-[#493815] shadow-[0_5px_12px_rgba(187,133,26,0.28),inset_0_1px_0_rgba(255,255,255,0.75)] transition hover:brightness-105 hover:shadow-[0_7px_16px_rgba(187,133,26,0.34)] active:translate-y-px disabled:opacity-70"
      >
        {busy ? text.creatingAccount : text.createAccount}
      </Button>
    </form>
  );
}

const inputClassName =
  "h-11 rounded-full border-white bg-white/65 pl-11 pr-4 text-[15px] text-[#293e55] shadow-[inset_0_1px_3px_rgba(37,71,104,0.09)] placeholder:text-[#97a5b3] focus-visible:border-sky-400 focus-visible:ring-sky-300/50";

const passwordInputClassName = `${inputClassName} pr-12`;

function FormField({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-bold text-[#344a62]"
      >
        {label}
      </label>
      <div className="relative">{children}</div>
    </div>
  );
}

function PasswordVisibilityButton({
  visible,
  onToggle,
}: {
  visible: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={visible ? "パスワードを隠す" : "パスワードを表示"}
      aria-pressed={visible}
      onClick={onToggle}
      className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#8393a4] transition hover:text-[#3d638a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
    >
      {visible ? (
        <EyeOff aria-hidden="true" className="size-[18px]" />
      ) : (
        <Eye aria-hidden="true" className="size-[18px]" />
      )}
    </button>
  );
}
