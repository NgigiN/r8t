"use client";

import Image from "next/image";
import { useActionState } from "react";
import { Field, FormError, Submit } from "@/app/_ui/form";
import { beginTwoFactor, confirmTwoFactor, type EnrolState } from "./actions";

export function Enrol() {
  const [started, begin] = useActionState<EnrolState, FormData>(beginTwoFactor, {});
  const [confirmed, confirm] = useActionState<EnrolState, FormData>(confirmTwoFactor, {});
  const qr = confirmed.qr || started.qr;
  const secret = confirmed.secret || started.secret;

  if (!qr || !secret) {
    return (
      <form action={begin}>
        <FormError message={started.error} />
        <Field label="Your password" name="password" type="password" autoComplete="current-password" />
        <Submit>Continue</Submit>
      </form>
    );
  }
  return (
    <form action={confirm}>
      <FormError message={confirmed.error} />
      <ol className="mb-5 list-decimal space-y-2 pl-5">
        <li>Open your authenticator app and add an account.</li>
        <li>Scan this code, or type the key below.</li>
        <li>Enter the 6-digit code the app shows.</li>
      </ol>
      <Image
        src={qr}
        alt="QR code for your authenticator app"
        width={240}
        height={240}
        unoptimized
        className="mx-auto mb-3 rounded-card bg-white p-2"
      />
      <p className="mb-5 text-center text-sm text-soft">
        Key:{" "}
        <span data-testid="totp-secret" className="font-semibold tracking-wider text-ink break-all">
          {secret}
        </span>
      </p>
      <input type="hidden" name="qr" value={qr} />
      <input type="hidden" name="secret" value={secret} />
      <Field label="Code from the app" name="code" autoComplete="one-time-code" inputMode="numeric" />
      <Submit>Turn on two-factor</Submit>
    </form>
  );
}
