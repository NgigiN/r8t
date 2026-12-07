/** A single-column screen: phone-first, centred on wider windows. */
export function Screen({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pt-14 pb-10">
      <h1 className="mb-2 text-[34px] leading-[1.05] font-bold tracking-[-0.02em]">{title}</h1>
      {lead && <p className="mb-6 text-soft">{lead}</p>}
      {children}
    </main>
  );
}
