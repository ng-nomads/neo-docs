/**
 * Loads the self-hosted fonts of the config (preview.fonts) BEFORE the app starts, so the first
 * paint of a component already uses its fonts: no fallback font, no icon ligature name ("save").
 *
 * The page head has the font manifest (`#neo-fonts`, written by tools/generate/write-hooks.cjs).
 * In the sandboxed iframe (opaque origin) the preview cannot fetch the font files from a host that
 * sends no CORS header. So it asks the shell (same origin as the files) with `need-fonts`, and the
 * shell answers `fonts` with the bytes of every file (ArrayBuffer), fetched once for all frames.
 * Opened by itself (no parent), or when no shell answers, the preview fetches the files itself.
 */
interface FontManifest {
  files: { file: string; bytes: number }[];
  faces: { family: string; file: string; descriptors: Record<string, string> }[];
}

type FontSource = (file: string) => ArrayBuffer | undefined;

const SHELL_WAIT_MS = 2000;
const DESCRIPTOR_NAMES = ['style', 'weight', 'stretch', 'unicodeRange', 'featureSettings', 'display'];

function readManifest(): FontManifest | null {
  try {
    const manifest = JSON.parse(document.getElementById('neo-fonts')?.textContent ?? 'null') as FontManifest | null;
    return manifest?.faces?.length ? manifest : null;
  } catch {
    return null;
  }
}

/** Only known descriptor names with string values: the answer comes from another window. */
function safeDescriptors(descriptors: Record<string, string>): FontFaceDescriptors {
  const safe: Record<string, string> = {};
  for (const name of DESCRIPTOR_NAMES) if (typeof descriptors?.[name] === 'string') safe[name] = descriptors[name];
  return safe as FontFaceDescriptors;
}

/** The shell's answer as a font source, or null when no shell answers in time. */
function askShell(): Promise<FontSource | null> {
  if (window.parent === window) return Promise.resolve(null);
  return new Promise((resolve) => {
    const timer = setTimeout(() => finish(null), SHELL_WAIT_MS);
    const onMessage = (event: MessageEvent) => {
      const answer = event.data as { type?: string; files?: Record<string, unknown> } | null;
      if (event.source !== window.parent || !answer || answer.type !== 'fonts') return;
      const files = answer.files && typeof answer.files === 'object' ? answer.files : {};
      finish((file) => (files[file] instanceof ArrayBuffer ? (files[file] as ArrayBuffer) : undefined));
    };
    const finish = (source: FontSource | null) => {
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      resolve(source);
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'need-fonts' }, '*');
  });
}

/** Fetches the files from the preview folder. This works when the page has a real origin. */
async function fetchFiles(manifest: FontManifest): Promise<FontSource> {
  const pairs = await Promise.all(manifest.files.map(async ({ file }) => [file, await (await fetch(`fonts/${file}`)).arrayBuffer()] as const));
  const files = new Map(pairs);
  return (file) => files.get(file);
}

/** Adds every face and waits until all are loaded. */
async function addFaces(manifest: FontManifest, source: FontSource): Promise<void> {
  const faces = manifest.faces.flatMap((face) => {
    const bytes = source(face.file);
    return bytes ? [new FontFace(face.family, bytes, safeDescriptors(face.descriptors))] : [];
  });
  faces.forEach((face) => document.fonts.add(face));
  await Promise.all(faces.map((face) => face.load()));
}

/** Resolves when the faces are loaded, or when they cannot be loaded (the app then starts anyway). */
export async function loadFonts(): Promise<void> {
  const manifest = readManifest();
  if (!manifest) return;
  try {
    await addFaces(manifest, (await askShell()) ?? (await fetchFiles(manifest)));
  } catch (error) {
    console.warn(`neo-docs preview: the fonts did not load (${error instanceof Error ? error.message : error}).`);
  }
}
