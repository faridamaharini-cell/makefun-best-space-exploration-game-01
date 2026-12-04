// STARFALL PROSPECTOR — entry program for make.fun.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with the kit library.
// Runs on Node 22 with the standard library only; every path is resolved
// from this file's own location, never from the working directory.
import { buildDossier } from "./vendor/makefun-game.ts";
import {
  cpSync,
  existsSync,
  mkdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const src = join(repoRoot, name);
  const dst = join(outputDir, name);
  if (!existsSync(src)) throw new Error(`missing ${name}/ in repository`);
  rmSync(dst, { recursive: true, force: true });
  cpSync(src, dst, { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTree("game");
copyTree("screenshots");

const dossier = buildDossier(outputDir, dossierCaps);
writeFileSync(join(outputDir, "dossier.json"), dossier);
console.log(`wrote ${join(outputDir, "dossier.json")} (${dossier.length} bytes)`);
