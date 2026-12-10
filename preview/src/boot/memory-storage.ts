/**
 * The preview runs in a sandboxed iframe with an opaque origin (PLAN.md 5.1). There,
 * `localStorage` and `sessionStorage` throw a SecurityError. This file puts an in-memory
 * Storage in their place before the library loads. Values live until the page reloads.
 */
class MemoryStorage implements Storage {
  #items = new Map<string, string>();

  get length(): number {
    return this.#items.size;
  }

  clear(): void {
    this.#items.clear();
  }

  getItem(key: string): string | null {
    return this.#items.has(key) ? (this.#items.get(key) as string) : null;
  }

  key(index: number): string | null {
    return [...this.#items.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.#items.delete(key);
  }

  setItem(key: string, value: string): void {
    this.#items.set(key, String(value));
  }
}

function canUse(name: 'localStorage' | 'sessionStorage'): boolean {
  try {
    return !!window[name];
  } catch {
    return false;
  }
}

for (const name of ['localStorage', 'sessionStorage'] as const) {
  if (!canUse(name)) {
    Object.defineProperty(window, name, { value: new MemoryStorage(), configurable: true });
  }
}
