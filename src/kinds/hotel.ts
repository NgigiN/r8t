import type { Kind } from "./types";

export const hotel: Kind = {
  key: "hotel",
  label: "Hotel",
  plural: "Hotels",
  noun: "hotel stay",
  article: "a",
  nameLabel: "Hotel",
  againLabel: "Would stay again",
  icon: "M3 6v13 M3 15h18v4 M21 15v-3a2 2 0 0 0-2-2h-8v5 M7 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  fields: [
    { type: "text", key: "place", label: "Town or city" },
    { type: "text", key: "area", label: "Area" },
    { type: "number", key: "nights", label: "Nights", min: 1, max: 365 },
  ],
  scores: [
    { key: "room", label: "Room" },
    { key: "cleanliness", label: "Cleanliness" },
    { key: "sleep", label: "Sleep quality" },
    { key: "service", label: "Service" },
    { key: "location", label: "Location" },
    { key: "value", label: "Value" },
  ],
};
