import { redirect } from "next/navigation";
import { Screen } from "@/app/_ui/screen";
import { getDb } from "@/server/db";
import { requireOwner } from "@/server/session";
import { Enrol } from "./enrol";

export default async function TwoFactorSetupPage() {
  const owner = await requireOwner({ allowTwoFactorOff: true });
  const user = await getDb()
    .selectFrom("user")
    .select("twoFactorEnabled")
    .where("id", "=", owner.id)
    .executeTakeFirst();
  if (user?.twoFactorEnabled) redirect("/");
  return (
    <Screen
      title="Add your authenticator"
      lead="Signing in will ask for your password and a code from an app on your phone. Confirm your password to start."
    >
      <Enrol />
    </Screen>
  );
}
