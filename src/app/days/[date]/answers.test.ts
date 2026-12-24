import { describe, expect, it } from "vitest";
import { energyOptions, isChosen, toggleWorkout, workoutChips } from "./answers";

describe("energyOptions", () => {
  it("stores the middle of each group", () => {
    expect(energyOptions(null).map((option) => option.value)).toEqual(["2", "3", "4"]);
    expect(energyOptions(4)).toEqual(energyOptions(null));
  });

  it("keeps a 1 or a 5 saved before under its word", () => {
    expect(energyOptions(1)[0]).toEqual({ value: "1", label: "Tired" });
    expect(energyOptions(5)[2]).toEqual({ value: "5", label: "Lively" });
  });
});

describe("workoutChips", () => {
  it("offers common kinds to someone new", () => {
    expect(workoutChips([], [])).toEqual(["Walk", "Run", "Gym", "Swim"]);
  });

  it("puts the most used first, each kind once whatever its case", () => {
    expect(workoutChips([], ["run", "Yoga"])).toEqual(["run", "Yoga", "Walk", "Gym", "Swim"]);
  });

  it("always offers the kinds this day has, but not one still being typed", () => {
    const used = ["A", "B", "C", "D", "E", "F", "G"];
    const workouts = [
      { kind: "Climb", minutes: "60" },
      { kind: "Sai", minutes: "", typed: true },
    ];
    expect(workoutChips(workouts, used)).toEqual(["Climb", "A", "B", "C", "D", "E"]);
  });
});

describe("toggleWorkout", () => {
  it("adds a kind, and takes it off again", () => {
    const added = toggleWorkout([{ kind: "Walk", minutes: "20" }], "Run");
    expect(added).toEqual([
      { kind: "Walk", minutes: "20" },
      { kind: "Run", minutes: "" },
    ]);
    expect(isChosen(added, "run")).toBe(true);
    expect(toggleWorkout(added, "run")).toEqual([{ kind: "Walk", minutes: "20" }]);
  });

  it("leaves a typed kind alone", () => {
    const typed = [{ kind: "Run", minutes: "5", typed: true }];
    expect(isChosen(typed, "Run")).toBe(false);
    expect(toggleWorkout(toggleWorkout(typed, "Run"), "Run")).toEqual(typed);
  });
});
