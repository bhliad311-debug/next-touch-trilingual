/** Serialize account preference writes so a slow older request cannot win. */
export function preferenceQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return (write: () => PromiseLike<unknown>) => {
    const result = tail.catch(() => undefined).then(write);
    tail = result;
    return result;
  };
}