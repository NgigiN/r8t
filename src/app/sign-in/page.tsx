import { redirect } from "next/navigation";
import { Screen } from "@/app/_ui/screen";
import { ownerExists } from "@/server/setup";
import { SignInForm } from "./sign-in-form";

export default async function SignInPage() {
  if (!(await ownerExists())) redirect("/setup");
  return (
    <Screen title="Sign in">
      <SignInForm />
    </Screen>
  );
}
