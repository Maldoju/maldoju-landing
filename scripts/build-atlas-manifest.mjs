#!/usr/bin/env node
// Prépare la table des fichiers de l’atlas pour le Worker principal du domaine.
// Aucun appel réseau, aucune modification de l’état publié.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const routes = [
  ['/', 'public/index.html', 'text/html; charset=utf-8'],
  ['/robustesse/home.html', 'public/robustesse/home.html', 'text/html; charset=utf-8'],
  ['/sitemap.xml', 'public/sitemap.xml', 'application/xml; charset=utf-8'],
  ['/robustesse/atlas', 'public/robustesse/atlas.html', 'text/html; charset=utf-8'],
  ['/robustesse/atlas.html', 'public/robustesse/atlas.html', 'text/html; charset=utf-8'],
  ...['atlas.css'].map(name => ['/robustesse/' + name, 'public/robustesse/' + name, 'text/css; charset=utf-8']),
  ...['atlas.mjs', 'engine.mjs', 'factorial-model.mjs'].map(name => ['/robustesse/' + name, 'public/robustesse/' + name, 'application/javascript; charset=utf-8']),
  ...['factorial-results.json', 'factorial-manifest.json'].map(name => ['/robustesse/data/' + name, 'public/robustesse/data/' + name, 'application/json; charset=utf-8']),
  ['/robustesse/data/factorial-raw.csv', 'public/robustesse/data/factorial-raw.csv', 'text/csv; charset=utf-8'],
  ['/robustesse/data/original-engine.mjs', 'public/robustesse/data/original-engine.mjs', 'application/javascript; charset=utf-8'],
];
const resources = [];
for (const [path, file, mime] of routes) {
  const bytes = await readFile(resolve(root, file));
  const digest = createHash('sha256').update(bytes).digest('hex');
  resources.push({ path, file, mime, bytes: bytes.length, digest, key: 'edition/' + digest });
}
const manifest = { date: '2026-12-13', canonicalPaths: ['/robustesse/atlas'], resources };
await writeFile(resolve(root, 'edge/atlas-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ resources: resources.length, bytes: resources.reduce((s, r) => s + r.bytes, 0) }));
