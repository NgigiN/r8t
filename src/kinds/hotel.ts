import type { Kind } from "./types";

export const hotel: Kind = {
  key: "hotel",
  label: "Hotel",
  plural: "Hotels",
  noun: "hotel stay",
  article: "a",
  nameLabel: "Hotel",
  againLabel: "Would stay again",
  moreLabel: "Where, nights, scores, cost, tags",
  icon: "M5.3 4h3.4a1.9 1.9 0 0 1 1.9 1.9v1.2a1.9 1.9 0 0 1-1.9 1.9h-3.4a1.9 1.9 0 0 1-1.9-1.9v-1.2a1.9 1.9 0 0 1 1.9-1.9z M3.8 10.5h12.4a2.8 2.8 0 0 1 2.8 2.8v3.5a1.2 1.2 0 0 1-2.4 0v-.6H3.4v.6a1.2 1.2 0 0 1-2.4 0v-3.5a2.8 2.8 0 0 1 2.8-2.8z",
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
