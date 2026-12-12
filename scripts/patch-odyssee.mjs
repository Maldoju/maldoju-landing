import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Prépare un Worker local. Ce script n'effectue aucune requête ni publication.
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [input, output, manifestFile = 'edge/numero-01-manifest.json'] = process.argv.slice(2);
if (!input || !output || resolve(input) === resolve(output)) {
  throw new Error('Usage : node scripts/patch-odyssee.mjs worker-actuel.mjs worker-prepare.mjs [manifeste.json]');
}
const source = await readFile(input, 'utf8');
const manifest = JSON.parse(await readFile(resolve(root, manifestFile), 'utf8'));
const mapPattern = /^const pages = (\{.*\});$/m;
const match = source.match(mapPattern);
if (!match) throw new Error('Table pages inconnue : examiner le Worker avant modification.');
const pages = JSON.parse(match[1]);
for (const item of manifest.resources) {
  const buffer = await readFile(resolve(root, item.file));
  const digest = createHash('sha256').update(buffer).digest('hex');
  if (digest !== item.digest || buffer.length !== item.bytes) {
    throw new Error(`Manifeste périmé pour ${item.file}. Recalculer les empreintes avant publication.`);
  }
  pages[item.path] = { key: item.key, digest, bytes: buffer.length, mime: item.mime };
}
let patched = source.replace(mapPattern, () => `const pages = ${JSON.stringify(pages)};`);
const aliasPattern = /^const pageAliases = new Set\(\[([^\]]*)\]\);$/m;
if (!aliasPattern.test(patched)) throw new Error('Liste des redirections inconnue.');
for (const canonical of manifest.canonicalPaths || [manifest.canonicalPath]) {
  if (!canonical || canonical === '/') continue;
  patched = patched.replace(aliasPattern, (line, values) => {
    if (values.includes(canonical)) return line;
    return `const pageAliases = new Set([${values},${JSON.stringify(canonical)}]);`;
  });
}
await writeFile(output, patched);
console.log(JSON.stringify({ output, resources: manifest.resources.length, canonicalPath: manifest.canonicalPath }));
