/**
 * Build guard: no folder of the build machine in the site output. The home folder, the workspace
 * root and the tmp folder name the user or the CI runner, so a published site must not hold them.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { listFiles } = require('../../../../preview/tools/generate/write-if-changed.cjs');
const { TEXT_FILE } = require('../../../../preview/tools/strip-paths.cjs');

const MIN_LENGTH = 4;

/** The folders a site must not name, each as written on this machine and with forward slashes. */
function machineFolderList(workspaceRoots) {
  const folders = [...workspaceRoots, os.homedir(), os.tmpdir()].filter(Boolean).flatMap((folder) => {
    const real = fs.existsSync(folder) ? fs.realpathSync(folder) : folder;
    return [folder, real];
  });
  const spellings = folders.map((folder) => folder.replace(/[\\/]+$/, '')).flatMap((folder) => [folder, folder.split('\\').join('/')]);
  return [...new Set(spellings)].filter((folder) => folder.length >= MIN_LENGTH);
}

/**
 * @param outDir the site output
 * @param workspaceRoots the workspace root and library root folders of this build
 * @returns one line per file and folder, e.g. `preview/index.html: /Users/me`
 */
function findMachineFolders(outDir, workspaceRoots) {
  const folders = machineFolderList(workspaceRoots);
  return listFiles(outDir).filter((file) => TEXT_FILE.test(file)).flatMap((file) => {
    const text = fs.readFileSync(path.join(outDir, file), 'utf8');
    return folders.filter((folder) => text.includes(folder)).map((folder) => `${file.split(path.sep).join('/')}: ${folder}`);
  });
}

module.exports = { findMachineFolders, machineFolderList };
