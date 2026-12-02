import { afterEach, describe, expect, it, vi } from "vitest";
import { boundQuery } from "@/lib/local-db/query-bound";

describe("boundQuery", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns the query result", async () => {
    await expect(boundQuery(Promise.resolve(7), () => undefined, 1_000)).resolves.toBe(7);
  });

  it("passes through a query error without dropping the connection", async () => {
    const dropped = vi.fn();
    await expect(boundQuery(Promise.reject(new Error("no")), dropped, 1_000)).rejects.toThrow("no");
    expect(dropped).not.toHaveBeenCalled();
  });

  it("drops the connection when the query does not answer", async () => {
    vi.useFakeTimers();
    const dropped = vi.fn();
    const pending = boundQuery(new Promise(() => undefined), dropped, 12_000);
    const assertion = expect(pending).rejects.toThrow("The case store was busy. Try again.");
    await vi.advanceTimersByTimeAsync(12_000);
    await assertion;
    expect(dropped).toHaveBeenCalledOnce();
  });
});
