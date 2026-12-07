// Next runs this before the app's own code, so the policy is in place
// before any DOM sink is used.
import { installDefaultPolicy } from "./lib/trusted-types";

installDefaultPolicy();
