import type { Kind } from "./types";

export const movie: Kind = {
  key: "movie",
  label: "Movie",
  plural: "Movies",
  noun: "movie",
  article: "a",
  nameLabel: "Movie",
  againLabel: "Would watch again",
  moreLabel: "Where, who with, cost, tags",
  icon: "M2.2 6.1 16.6 2.2a1 1 0 0 1 1.2.7l.4 1.5a1 1 0 0 1-.7 1.2L3.1 9.5a1 1 0 0 1-1.2-.7l-.4-1.5a1 1 0 0 1 .7-1.2z M4.6 10.3h10.8a2.6 2.6 0 0 1 2.6 2.6v3a2.6 2.6 0 0 1-2.6 2.6h-10.8a2.6 2.6 0 0 1-2.6-2.6v-3a2.6 2.6 0 0 1 2.6-2.6z",
  fields: [
    { type: "list", key: "genres", label: "Genres", newLabel: "New genre", addLabel: "Add genre" },
    {
      type: "choice",
      key: "watched",
      label: "Where you watched it",
      shortLabel: "Seen at",
      options: [
        { value: "cinema", label: "Cinema" },
        { value: "home", label: "Home" },
        { value: "other", label: "Other" },
      ],
    },
    { type: "text", key: "with", label: "Watched with", shortLabel: "With" },
  ],
  scores: [],
};
