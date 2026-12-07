/**
 * Stands in for next/headers, so server actions run in tests. A test mocks
 * the module with `vi.mock("next/headers", () => import("@/test/next-headers"))`
 * and sets `request.headers` before calling an action.
 */
export const request = { headers: new Headers() };

export const headers = async () => request.headers;

export const cookies = async () => ({
  get: () => undefined,
  getAll: () => [],
  set: () => undefined,
  delete: () => undefined,
});
