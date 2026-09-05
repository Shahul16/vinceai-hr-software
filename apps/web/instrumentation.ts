/**
 * Runs once when the server starts, before it accepts a request.
 *
 * This is where configuration is validated. Doing it here rather than at
 * module import means `next build` never needs production secrets, while a
 * genuinely misconfigured deploy still fails immediately and loudly — with
 * the error at the point where it is actually true.
 */
export async function register() {
  if (process.env["NEXT_RUNTIME"] === "nodejs") {
    const { assertEnv } = await import("./lib/env");
    assertEnv();
  }
}
