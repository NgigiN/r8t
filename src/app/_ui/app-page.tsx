import Link from "next/link";
import { BackLink } from "./back-link";

const TABS = [
  {
    key: "today",
    href: "/",
    label: "Today",
    icon: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z",
  },
  { key: "library", href: "/library", label: "Library", icon: "M5 4v16 M10 4v16 M14.5 4.6l4.5 15" },
  { key: "reviews", href: "/reviews", label: "Reviews", icon: "M4 20h16 M6.5 16v-4 M12 16V5 M17.5 16V9" },
] as const;

export type Tab = (typeof TABS)[number]["key"];

/** The three places in the app: along the bottom of a phone, above the page on a wider window. */
function Tabs({ current }: { current: Tab }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-mist sm:static sm:border-0 sm:pt-6"
    >
      <ul className="mx-auto flex max-w-md px-3">
        {TABS.map((tab) => (
          <li key={tab.key} className="flex-1 sm:flex-none">
            <Link
              href={tab.href}
              aria-current={tab.key === current ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[13px] active:opacity-60 sm:min-h-11 sm:flex-row sm:gap-2 sm:px-3 sm:text-[15px] ${
                tab.key === current ? "font-bold text-ink" : "text-soft"
              }`}
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={tab.key === current ? 2.25 : 1.75}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-6 w-6 sm:h-5 sm:w-5"
              >
                <path d={tab.icon} />
              </svg>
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
