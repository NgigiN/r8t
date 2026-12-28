"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sign } from "./sign";

/** Not yet in TypeScript's DOM types; browsers without it follow the link. */
type WithNavigation = Window & { navigation?: { canGoBack: boolean } };

/**
 * Back, the same on every page below the tabs. It returns to the page the
 * owner came from, filters and scroll included. Opened from outside the app,
 * it goes to `fallback` instead: canGoBack counts only this site's pages.
 */
export function BackLink({ fallback }: { fallback: string }) {
  const router = useRouter();
  return (
    <Link
      href={fallback}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        if (!(window as WithNavigation).navigation?.canGoBack) return;
        event.preventDefault();
        router.back();
      }}
      className="link mb-3 self-start no-underline"
    >
      <Sign name="back" />
      Back
    </Link>
  );
}
