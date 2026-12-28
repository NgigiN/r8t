import "server-only";
import { getAuth } from "./auth";
import { createSlots } from "./password";

// One at a time, so each check sees the failure count the last one left and
// the account's 10-failure lock holds.
const inTurn = createSlots(1, 10);

/** Checks a two-factor code: throws an APIError if it is refused, SlotsBusy if too many wait. */
export async function checkCode(code: string, headers: Headers): Promise<void> {
  await inTurn(() => getAuth().api.verifyTOTP({ body: { code }, headers }));
}
