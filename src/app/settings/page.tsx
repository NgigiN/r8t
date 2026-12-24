import { AppPage } from "@/app/_ui/app-page";
import { signOut } from "@/app/sign-out/actions";
import { requireOwner } from "@/server/session";

/** What is done to the whole copy rather than to an entry. */
export default async function Settings() {
  await requireOwner();
  return (
    <AppPage tab="today" back="/">
      <h1 className="mb-6 type-xl">Settings</h1>
      <a href="/api/export" className="btn btn-quiet mb-4 w-full">
        Download everything
      </a>
      <form action={signOut}>
        <button type="submit" className="btn btn-quiet w-full">
          Sign out
        </button>
      </form>
    </AppPage>
  );
}
