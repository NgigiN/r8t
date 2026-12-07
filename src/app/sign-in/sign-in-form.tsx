"use client";

import { useActionState } from "react";
import { Field, FormError, Submit } from "@/app/_ui/form";
import { signIn, type FormState } from "./actions";

export function SignInForm() {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});
  return (
    <form action={action}>
      <FormError message={state.error} />
      <Field label="Email" name="email" type="email" autoComplete="username" inputMode="email" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
      <Submit>Sign in</Submit>
    </form>
  );
}
