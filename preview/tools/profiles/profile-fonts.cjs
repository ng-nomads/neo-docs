/**
 * The fonts of a preview of more than one library. Each library has its own font manifest (its faces),
 * written into its profile, so a frame loads only the fonts of its library. The font files of every
 * library go into one `fonts/` folder with one `fonts.json`: the shell reads that file and gives the
 * bytes of every file to each frame (prototype/js/stage/live/preview-fonts.js). Every preview group
 * gets all the files, because the shell reads only `preview/fonts/fonts.json`.
 */
const { collectFonts, manifestOf } = require('../fonts/self-host-fonts.cjs');
const { writeFolder } = require('../generate/write-if-changed.cjs');

/**
 * @param profiles  every library profile of the site (library-profiles.cjs), in site order
 * @param options   { cacheDir, outDir } (outDir: the `fonts` folder of the generated folder)
 * @returns slug -> { manifest, rules } (rules: the non-font rules of its font stylesheets)
 */
async function writeProfileFonts(profiles, { cacheDir, outDir }) {
  const files = {};
  const faces = [];
  const byLibrary = {};
  for (const profile of profiles) {
    const fonts = await collectFonts(profile.fonts, cacheDir);
    Object.assign(files, fonts.files);
    faces.push(...fonts.faces.filter((face) => !faces.some((known) => JSON.stringify(known) === JSON.stringify(face))));
    byLibrary[profile.slug] = { manifest: fonts.faces.length ? manifestOf(fonts.files, fonts.faces) : null, rules: fonts.rules };
  }
  writeFolder(outDir, { ...files, 'fonts.json': JSON.stringify(manifestOf(files, faces), null, 1) });
  return byLibrary;
}

module.exports = { writeProfileFonts };
