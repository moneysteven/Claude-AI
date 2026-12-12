// GET /v1/health — no sign-in, no version, host or dependency details.
export async function health() {
  return { status: 200, body: { status: "ok" } };
}
