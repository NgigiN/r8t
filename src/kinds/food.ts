import type { Kind } from "./types";

export const food: Kind = {
  key: "food",
  label: "Food",
  plural: "Food",
  noun: "meal",
  article: "a",
  nameLabel: "Restaurant",
  againLabel: "Would go again",
  icon: "M7 3v18 M4 3v5a3 3 0 0 0 6 0V3 M17 3c-2.5 2-2.5 7 0 9v9",
  fields: [
    { type: "text", key: "place", label: "Town or city" },
    { type: "text", key: "area", label: "Area" },
    { type: "longText", key: "dishes", label: "Dishes" },
    { type: "longText", key: "drinks", label: "Drinks" },
  ],
  scores: [
    { key: "food", label: "Food" },
    { key: "drinks", label: "Drinks" },
    { key: "ambience", label: "Ambience" },
    { key: "service", label: "Service" },
    { key: "value", label: "Value" },
  ],
};
