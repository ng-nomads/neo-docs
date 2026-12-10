/**
 * A copy of an output payload that can go through postMessage (PLAN.md 5.5):
 * depth-limited, cycle-safe and size-limited. A class instance shows its class name and
 * a DOM event shows its type and target tag.
 */
const MAX_DEPTH = 4;
const MAX_TEXT = 10_000;

function copyValue(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) return value;
  if (value === undefined) return undefined;
  if (typeof value === 'function') return `[function ${value.name || 'anonymous'}]`;
  if (typeof value !== 'object') return String(value);
  if (value instanceof Event) {
    const target = value.target as Element | null;
    return { event: value.type, target: target?.localName ?? null };
  }
  if (value instanceof Node) return `[${value.nodeName.toLowerCase()} element]`;
  if (value instanceof Date) return value.toISOString();
  if (seen.has(value)) return '[cycle]';
  if (depth >= MAX_DEPTH) return '[…]';
  seen.add(value);
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => copyValue(item, depth + 1, seen));
  const result: Record<string, unknown> = {};
  const name = value.constructor?.name;
  if (name && name !== 'Object') result['__class'] = name;
  for (const key of Object.keys(value).slice(0, 50)) {
    result[key] = copyValue((value as Record<string, unknown>)[key], depth + 1, seen);
  }
  return result;
}

export function safeCopy(value: unknown): unknown {
  const copy = copyValue(value, 0, new WeakSet());
  const text = JSON.stringify(copy) ?? '';
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}… (cut)` : copy;
}
