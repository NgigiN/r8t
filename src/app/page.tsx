import { getConfig } from "@/server/config";
import { requireOwner } from "@/server/session";
import { signOut } from "./sign-out/actions";

export default async function Home() {
  await requireOwner();
  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: getConfig().timeZone,
  }).format(new Date());
  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pt-14 pb-10">
      <p className="text-soft">{today}</p>
      <h1 className="mb-6 text-[34px] leading-[1.05] font-bold tracking-[-0.02em]">How was today?</h1>
      <p className="mb-8 rounded-panel bg-surface px-5 py-4 text-soft">
        You&apos;re set up. Rating days arrives next.
      </p>
      <form action={signOut}>
        <button type="submit" className="rounded-card border-2 border-ink px-4 py-3 font-semibold">
          Sign out
        </button>
      </form>
    </main>
  );
}
