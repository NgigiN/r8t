"use client";

import Form from "next/form";
import { useEffect, useRef } from "react";
import { Sign } from "@/app/_ui/sign";

/** Searches the library, inside the filter shown. The words go in the address, so Back returns to them. */
export function SearchBox({ q, show }: { q: string; show: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  // Back, a filter or Clear search changes the words without remounting the box.
  useEffect(() => {
    if (input.current) input.current.value = q;
  }, [q]);
  return (
    <Form action="/library" role="search" className="relative mb-4">
      {show && <input type="hidden" name="show" value={show} />}
      <button
        type="submit"
        aria-label="Search"
        className="absolute inset-y-0 left-0 flex w-12 cursor-pointer items-center justify-center rounded-key active:opacity-60"
      >
        <Sign name="search" />
      </button>
      <input
        ref={input}
        type="search"
        name="q"
        defaultValue={q}
        maxLength={100}
        enterKeyHint="search"
        autoComplete="off"
        aria-label="Search names and words"
        placeholder="Search names and words"
        className="field w-full pl-12 text-ellipsis"
      />
    </Form>
  );
}
