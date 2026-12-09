import { describe, expect, it } from "vitest";
import { form } from "@/test/actions";
import { NOTES_CHANGED, parseNotesForm } from "./notes";

describe("parseNotesForm", () => {
  it("reads notes trimmed, with one kind of line break", () => {
    expect(parseNotesForm(form({ notes: "  A slow month.\r\nBetter at the end.  ", version: "" }))).toEqual({
      ok: true,
      notes: "A slow month.\nBetter at the end.",
      version: null,
    });
  });

  it("reads blank notes as none", () => {
    expect(parseNotesForm(form({ notes: "   ", version: "3" }))).toEqual({
      ok: true,
      notes: null,
      version: 3,
    });
  });

  it("refuses notes over 10000 characters", () => {
    expect(parseNotesForm(form({ notes: "x".repeat(10001) }))).toEqual({
      ok: false,
      errors: { notes: "Keep this under 10000 characters." },
    });
    expect(parseNotesForm(form({ notes: "x".repeat(10000) }))).toMatchObject({ ok: true });
  });

  it("drops NUL characters", () => {
    expect(parseNotesForm(form({ notes: "Lake\u0000 day" }))).toMatchObject({ ok: true, notes: "Lake day" });
  });

  it("reads the version, refusing a malformed one with NOTES_CHANGED", () => {
    expect(parseNotesForm(form({ notes: "Fine", version: "2" }))).toMatchObject({ ok: true, version: 2 });
    for (const version of ["0", "-1", "1.5", "abc", "2147483648"]) {
      expect(parseNotesForm(form({ notes: "Fine", version }))).toEqual({
        ok: false,
        errors: { version: NOTES_CHANGED },
      });
    }
  });

  it("reads a file as empty, never throwing", () => {
    const data = new FormData();
    data.set("notes", new File(["x"], "notes.txt"));
    data.set("version", new File(["1"], "version.txt"));
    expect(parseNotesForm(data)).toEqual({ ok: true, notes: null, version: null });
  });
});
