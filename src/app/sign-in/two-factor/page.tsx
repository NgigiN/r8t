import { Screen } from "@/app/_ui/screen";
import { CodeForm } from "./code-form";

export default function SignInCodePage() {
  return (
    <Screen title="One more step" lead="Enter the 6-digit code your authenticator app shows for r8t.">
      <CodeForm />
    </Screen>
  );
}
