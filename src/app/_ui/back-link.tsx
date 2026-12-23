"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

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
      className="-ml-2 mb-3 inline-flex min-h-11 items-center gap-1 pr-3 text-soft active:opacity-60"
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-6 w-6"
      >
        <path d="M14.5 6l-6 6 6 6" />
      </svg>
      Back
    </Link>
  );
}
