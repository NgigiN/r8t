import { vi } from "vitest";

/**
 * Stands in for src/server/password.ts: while `busy.on` is set, every hash
 * and verify is refused as if all slots were taken. A test mocks the module
 * with `vi.mock("@/server/password", () => import("@/test/busy-password"))`.
 */
const real = await vi.importActual<typeof import("@/server/password")>("@/server/password");

export const busy = { on: false };

const unlessBusy =
  <A, R>(run: (input: A) => Promise<R>) =>
  (input: A): Promise<R> =>
    busy.on ? Promise.reject(new real.SlotsBusy()) : run(input);

export const { SlotsBusy, createSlots } = real;
export const hashPassword = unlessBusy(real.hashPassword);
export const verifyPassword = unlessBusy(real.verifyPassword);
