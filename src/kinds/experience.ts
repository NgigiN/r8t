import type { Kind } from "./types";

export const experience: Kind = {
  key: "experience",
  label: "Experience",
  plural: "Experiences",
  noun: "experience",
  article: "an",
  nameLabel: "What it was",
  againLabel: "Would do again",
  moreLabel: "Where, who with, cost, tags",
  icon: "M3.6 4.5h8.1v11H3.6A2.6 2.6 0 0 1 1 12.9v-.7a2.3 2.3 0 0 0 0-4.4v-.7a2.6 2.6 0 0 1 2.6-2.6z M13.3 4.5h3.1A2.6 2.6 0 0 1 19 7.1v.7a2.3 2.3 0 0 0 0 4.4v.7a2.6 2.6 0 0 1-2.6 2.6h-3.1z",
  fields: [
    { type: "text", key: "where", label: "Where" },
    { type: "text", key: "with", label: "With whom", shortLabel: "With" },
  ],
  scores: [],
};
