import { experience } from "./experience";
import { food } from "./food";
import { hotel } from "./hotel";
import { movie } from "./movie";
import type { Kind } from "./types";

/**
 * Every kind of thing, in the order home shows them. To add a kind, write its
 * file next to these and list it here; nothing else names a kind.
 */
export const KINDS: readonly Kind[] = [movie, food, hotel, experience];

export const KIND_KEYS: string[] = KINDS.map((kind) => kind.key);

export function getKind(key: string): Kind | null {
  return KINDS.find((kind) => kind.key === key) ?? null;
}
