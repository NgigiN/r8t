import Link from "next/link";
import { BackLink } from "./back-link";
import { Sign } from "./sign";
import { Wordmark } from "./wordmark";

const TABS = [
  { key: "today", href: "/", label: "Today" },
  { key: "library", href: "/library", label: "Library" },
  { key: "reviews", href: "/reviews", label: "Reviews" },
] as const;

export type Tab = (typeof TABS)[number]["key"];

/** The three places in the app: along the bottom of a phone, in the header of a wider window. */
function Tabs({ current }: { current: Tab }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-line bg-mist sm:static sm:flex-1 sm:border-0"
    >
      <ul className="mx-auto flex max-w-md px-3 sm:mx-0 sm:max-w-none sm:gap-6 sm:px-0">
        {TABS.map((tab) => (
          <li key={tab.key} className="flex-1 sm:flex-none">
            <Link
              href={tab.href}
              aria-current={tab.key === current ? "page" : undefined}
              className={`flex min-h-17 flex-col items-center justify-center gap-1 text-s active:opacity-60 sm:min-h-11 sm:flex-row sm:gap-2 sm:text-base ${
                tab.key === current ? "font-extrabold text-ink" : "font-semibold text-soft"
              }`}
            >
              <Sign name={tab.key} className="h-6.5 w-6.5 sm:h-5 sm:w-5" />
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
 * earlier page in the app to return to. `wide` uses the width of a laptop; a
 * wide page without `back`, a tab's own, keeps the header on a phone.
 */
export function AppPage({
  tab,
  back,
  wide = false,
  children,
}: {
  tab: Tab;
  back?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  // A page with a Back link gives a phone that link in place of the header.
  const header = wide && back === undefined;
  const wideOnly = header ? "" : "max-sm:hidden";
  return (
    <div className="flex min-h-dvh flex-col">
      <header
        className={`mx-auto flex w-full items-center justify-between pr-2 pl-4 sm:h-20 sm:max-w-[1280px] sm:gap-10 sm:px-12 ${
          header ? "h-15 max-w-md" : ""
        }`}
      >
        <Wordmark className={`h-6 ${wideOnly}`} />
        <Tabs current={tab} />
        <Link href="/settings" aria-label="Settings" className={`chip w-11 px-0 ${wideOnly}`}>
          <Sign name="more" />
        </Link>
      </header>
      <main
        className={`mx-auto w-full flex-1 pb-28 sm:pb-12 ${
          wide ? "flex max-w-md flex-col px-4 lg:max-w-[1280px] lg:px-12" : "max-w-md px-4"
        } ${header ? "pt-2" : wide ? "pt-8 lg:pt-2" : "pt-8"}`}
      >
        {back !== undefined && <BackLink fallback={back} />}
        {children}
      </main>
    </div>
  );
}
