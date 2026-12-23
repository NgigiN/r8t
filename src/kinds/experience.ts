import type { Kind } from "./types";

export const experience: Kind = {
  key: "experience",
  label: "Experience",
  plural: "Experiences",
  noun: "experience",
  article: "an",
  nameLabel: "What it was",
  againLabel: "Would do again",
  icon: "M3 19l6-11 4 6 2.5-3.5L21 19z",
  fields: [
    { type: "text", key: "where", label: "Where" },
    { type: "text", key: "with", label: "With whom" },
  ],
  scores: [],
};
