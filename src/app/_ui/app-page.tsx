import Link from "next/link";
import { BackLink } from "./back-link";
import { Sign } from "./sign";

const TABS = [
  { key: "today", href: "/", label: "Today" },
  { key: "library", href: "/library", label: "Library" },
  { key: "reviews", href: "/reviews", label: "Reviews" },
] as const;

export type Tab = (typeof TABS)[number]["key"];

/** The three places in the app: along the bottom of a phone, above the page on a wider window. */
function Tabs({ current }: { current: Tab }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-line bg-mist sm:static sm:border-0 sm:pt-6"
    >
      <ul className="mx-auto flex max-w-md px-3">
        {TABS.map((tab) => (
          <li key={tab.key} className="flex-1 sm:flex-none">
            <Link
              href={tab.href}
              aria-current={tab.key === current ? "page" : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-1 text-s active:opacity-60 sm:min-h-11 sm:flex-row sm:gap-2 sm:px-3 sm:text-base sm:${
                tab.key === current ? "font-extrabold text-ink" : "font-semibold text-soft"
              }`}
            >
              <Sign name={tab.key} className="h-6 w-6 sm:h-5 sm:w-5" />
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The frame of every signed-in page. The three tabs are the top level; a page
 * below them gives `back`, where its one Back link goes when there is no
 * earlier page in the app to return to.
 */
export function AppPage({ tab, back, children }: { tab: Tab; back?: string; children: React.ReactNode }) {
  return (
    <>
      <Tabs current={tab} />
      <main className="mx-auto min-h-dvh max-w-md px-5 pt-8 pb-28 sm:pb-12">
        {back !== undefined && <BackLink fallback={back} />}
        {children}
      </main>
    </>
  );
}
