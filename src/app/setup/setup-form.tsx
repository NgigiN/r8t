"use client";

import { useActionState } from "react";
import { Field, FormError, Submit } from "@/app/_ui/form";
import { startSetup, type FormState } from "./actions";

export function SetupForm() {
  const [state, action] = useActionState<FormState, FormData>(startSetup, {});
  return (
    <form action={action}>
      <FormError message={state.error} />
      <Field label="Setup code" name="code" autoComplete="off" />
      <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters. Longer is better."
      />
      <Field label="Password again" name="confirm" type="password" autoComplete="new-password" />
      <Submit>Create my account</Submit>
    </form>
  );
}
