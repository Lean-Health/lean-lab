export const STORE_BUSY = "The case store was busy. Try again.";
export const QUERY_MS = 12_000;

// A query that never reaches Postgres leaves the only pooled connection busy.
// Drop that connection so the next sign-in or photograph can open a new one.
export function boundQuery<T>(query: Promise<T>, onTimeout: () => void, ms = QUERY_MS): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      onTimeout();
      reject(new Error(STORE_BUSY));
    }, ms);
    query.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
