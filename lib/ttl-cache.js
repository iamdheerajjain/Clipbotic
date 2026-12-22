/**
 * A small time-based cache with in-flight de-duplication. Two jobs: keep a
 * value that is expensive to derive, and stop the same request from going out
 * twice while the first one is still in the air.
 */
export function createTtlCache({ ttl = 60_000, max = 100 } = {}) {
  const store = new Map();
  const inflight = new Map();

  const read = (key) => {
    const hit = store.get(key);
    if (!hit) return undefined;
    if (hit.expires <= Date.now()) {
      store.delete(key);
      return undefined;
    }
    // Refresh recency so the eviction order tracks actual use.
    store.delete(key);
    store.set(key, hit);
    return hit.value;
  };

  const write = (key, value) => {
    store.set(key, { value, expires: Date.now() + ttl });
    if (store.size > max) store.delete(store.keys().next().value);
    return value;
  };

  const remove = (key) => {
    store.delete(key);
    inflight.delete(key);
  };

  const clear = () => {
    store.clear();
    inflight.clear();
  };

  /** Cache the result of `producer`, or join the call already running. */
  const wrap = (key, producer) => {
    const cached = read(key);
    if (cached !== undefined) return Promise.resolve(cached);

    const pending = inflight.get(key);
    if (pending) return pending;

    const promise = Promise.resolve()
      .then(producer)
      .then((value) => {
        inflight.delete(key);
        if (value !== undefined && value !== null) write(key, value);
        return value;
      })
      .catch((error) => {
        inflight.delete(key);
        throw error;
      });

    inflight.set(key, promise);
    return promise;
  };

  return {
    read,
    write,
    remove,
    wrap,
    clear,
    get size() {
      return store.size;
    },
  };
}

/**
 * Memoize a pure synchronous transform by object identity - used for the JSON
 * columns every card reads out of a video row. A WeakMap lets the entries go
 * away with the row, so there is nothing to evict by hand.
 */
export function memoizeByRef() {
  const store = new WeakMap();

  return (source, key, compute) => {
    if (!source || typeof source !== "object") return compute();

    const byKey = store.get(source) || new Map();
    if (byKey.has(key)) return byKey.get(key);

    const value = compute();
    if (!store.has(source)) store.set(source, byKey);
    byKey.set(key, value);
    return value;
  };
}
