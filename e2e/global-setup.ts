import { resetInstall } from "./owner";

/** Every run starts from a fresh install. */
export default async function globalSetup(): Promise<void> {
  await resetInstall();
}
