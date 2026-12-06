let tail: Promise<void> = Promise.resolve();

/**
 * Runs async operations one at a time on this device.
 * A rejected task returns its error to its caller without blocking later tasks.
 */
export function runExclusive<T>(work: () => Promise<T>): Promise<T> {
  const run = tail.then(work, work);
  tail = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}
