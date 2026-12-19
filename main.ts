// Skyward Post hand-in (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output
// directory (MAKEFUN_OUTPUT_DIR locally, /output in the grader) and
// writes dossier.json with the kit's vendored buildDossier library,
// byte for byte as the gate rebuilds it. The output directory itself
// is never deleted — only its previous contents are cleared, so a
// second run writes exactly the same bytes as the first.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Pre-flight: fail loudly here rather than hand in a broken entry —
// the game page must exist and the maker must have left 3–4 screenshots.
if (!existsSync(join(here, 'game', 'index.html'))) {
  throw new Error('Skyward Post: game/index.html is missing');
}
const shots = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter((n) => /\.(png|jpe?g)$/i.test(n))
  : [];
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`Skyward Post: expected 3-4 screenshots, found ${shots.length}`);
}

mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('Skyward Post: game, screenshots and dossier.json written to', out);
