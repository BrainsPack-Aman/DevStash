export const CHECK_INTERVAL_MS = 4000;
// Timed checks stop after ten minutes, so a forgotten tab does not query forever.
export const MAX_TIMED_CHECKS = 150;

type VisibleDocument = Pick<
  Document,
  "visibilityState" | "addEventListener" | "removeEventListener"
>;

/**
 * Calls `onVerified` once `check` answers true. It checks at the start, every few
 * seconds while the tab is visible, and each time the tab is returned to. Returns
 * a function that stops it.
 */
export function watchVerification(
  check: () => Promise<boolean>,
  onVerified: () => void,
  doc: VisibleDocument,
): () => void {
  let stopped = false;
  let checking = false;
  let timedChecks = 0;

  async function run() {
    if (stopped || checking || doc.visibilityState !== "visible") {
      return;
    }
    checking = true;
    // A failed check (offline, say) is tried again next time.
    const verified = await check().catch(() => false);
    checking = false;
    if (verified && !stopped) {
      stop();
      onVerified();
    }
  }

  const timer = setInterval(() => {
    if (++timedChecks >= MAX_TIMED_CHECKS) {
      clearInterval(timer);
    }
    void run();
  }, CHECK_INTERVAL_MS);
  doc.addEventListener("visibilitychange", run);

  function stop() {
    stopped = true;
    clearInterval(timer);
    doc.removeEventListener("visibilitychange", run);
  }

  void run();
  return stop;
}
