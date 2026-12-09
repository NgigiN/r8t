import { redirect } from "next/navigation";
import { Screen } from "@/app/_ui/screen";
import { requireOwner } from "@/server/session";
import { ownerExists } from "@/server/setup";
import { SetupForm } from "./setup-form";

export default async function SetupPage() {
  if (await ownerExists()) {
    // Sends a signed-in owner without two-factor back to enrolment, anyone else to sign-in.
    await requireOwner();
    redirect("/");
  }
  return (
    <Screen title="Set up r8t" lead="This copy is yours alone. Create the one account that can open it.">
      <p className="mb-5 rounded-card bg-surface px-4 py-3 text-soft">
        On your server, run{" "}
        <code className="font-semibold text-ink">docker compose exec app node r8t.mjs setup-code</code> and
        paste the code it prints.
      </p>
      <SetupForm />
    </Screen>
  );
}
