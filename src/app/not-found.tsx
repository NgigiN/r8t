import Link from "next/link";
import { Screen } from "./_ui/screen";

/** Every 404: unmatched URLs and notFound() alike. It reads nothing, so it shows the same to everyone. */
export default function NotFound() {
  return (
    <Screen title="This page doesn't exist." lead="The link may be old, or the address mistyped.">
      <Link href="/" className="font-semibold underline">
        Home
      </Link>
    </Screen>
  );
}
