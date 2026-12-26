// Only affects the current result. The marker must never be serialized into public data.
const transient = new WeakSet<object>();

export function uncached<T extends object>(value: T): T {
  transient.add(value);
  return value;
}

export function isUncached(value: unknown): boolean {
  return typeof value === 'object' && value !== null && transient.has(value);
}
