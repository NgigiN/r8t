import type { Kind } from "./types";

export const food: Kind = {
  key: "food",
  label: "Meal",
  plural: "Meals",
  noun: "meal",
  article: "a",
  nameLabel: "Place",
  againLabel: "Would go again",
  moreLabel: "What you ate, who with, cost, tags",
  icon: "M4 9.1a6 6 0 0 1 12 0 .4.4 0 0 1-.4.4H4.4a.4.4 0 0 1-.4-.4z M2 11h16a.8.8 0 0 1 .8.9A7 7 0 0 1 14 17.6V18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-.4a7 7 0 0 1-4.8-5.7A.8.8 0 0 1 2 11z",
  fields: [
    { type: "text", key: "place", label: "Town or city" },
    { type: "text", key: "area", label: "Area" },
    { type: "longText", key: "dishes", label: "Dishes" },
    { type: "longText", key: "drinks", label: "Drinks" },
    { type: "text", key: "with", label: "Who with", shortLabel: "With" },
  ],
  scores: [
    { key: "food", label: "Food" },
    { key: "drinks", label: "Drinks" },
    { key: "ambience", label: "Ambience" },
    { key: "service", label: "Service" },
    { key: "value", label: "Value" },
  ],
};
