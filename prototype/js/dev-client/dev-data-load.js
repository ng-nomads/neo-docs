// @ts-check
/*
 * neo-docs dev only. Small helpers that load a data script again and swap held objects in place.
 */

/** Loads a data script again (a new address each time, so the browser does not use its cache). */
export function loadDataScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${src}?v=${Date.now()}`;
    script.onload = () => { script.remove(); resolve(); };
    script.onerror = () => { script.remove(); reject(new Error(`${src} did not load`)); };
    document.head.append(script);
  });
}

/** Replaces the content of a shell object (the shell holds it in a const) with the next value. */
export function replaceContent(target, next) {
  Object.keys(target).forEach((key) => delete target[key]);
  Object.assign(target, next);
}

export function resetMap(map, list) {
  map.clear();
  (list || []).forEach((item) => map.set(item.id, item));
}
