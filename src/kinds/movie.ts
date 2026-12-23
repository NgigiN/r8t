import type { Kind } from "./types";

export const movie: Kind = {
  key: "movie",
  label: "Movie",
  plural: "Movies",
  noun: "movie",
  article: "a",
  nameLabel: "Title",
  againLabel: "Would watch again",
  icon: "M4 5h16v14H4z M8 5v14 M16 5v14 M4 9h4 M4 15h4 M16 9h4 M16 15h4",
  fields: [
    { type: "list", key: "genres", label: "Genres", newLabel: "New genre", addLabel: "Add genre" },
    {
      type: "choice",
      key: "watched",
      label: "Where you watched it",
      options: [
        { value: "cinema", label: "Cinema" },
        { value: "home", label: "Home" },
        { value: "other", label: "Other" },
      ],
    },
    { type: "text", key: "with", label: "Watched with" },
  ],
  scores: [],
};
