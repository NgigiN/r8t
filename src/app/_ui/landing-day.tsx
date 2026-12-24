"use client";

import { useState } from "react";

/** Today's place in the month: a rating given while it is in view drops into it. */
export function LandingDay({ stars, children }: { stars: number | null; children: React.ReactNode }) {
  const [opened] = useState(stars);
  return (
    // A new key plays the drop again for each new rating.
    <div key={stars} className={stars === opened ? "" : "square-pop"}>
      {children}
    </div>
  );
}
