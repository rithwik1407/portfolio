/** Address of the assistant API. Kept apart from the client in assistant.ts, so pages don't load that code for it. */
export const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const assistantConfigured = apiUrl !== "";

const AWAKE_FOR = 10 * 60_000; // the free server sleeps after 15 quiet minutes
let lastWake = 0;

/** Starts a sleeping server before anyone asks a question. Failures don't matter: asking will show them. */
export function wakeAssistant() {
  if (!assistantConfigured || Date.now() - lastWake < AWAKE_FOR) return;
  lastWake = Date.now();
  fetch(`${apiUrl}/health`, { cache: "no-store" }).catch(() => { lastWake = 0; });
}
