"use client";

import { useActionState } from "react";
import { Field, FormError, Submit } from "@/app/_ui/form";
import { verifyCode, type FormState } from "./actions";

export function CodeForm() {
  const [state, action] = useActionState<FormState, FormData>(verifyCode, {});
  return (
    <form action={action}>
      <FormError message={state.error} />
      <Field
        label="Code from your authenticator app"
        name="code"
        autoComplete="one-time-code"
        inputMode="numeric"
      />
      <Submit>Sign in</Submit>
    </form>
  );
}
