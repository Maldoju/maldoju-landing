import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const root = await realpath(resolve(dirname(fileURLToPath(import.meta.url)), '..'));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

async function safePath(relative, prefix, allowMissing = false) {
  if (typeof relative !== 'string' || !relative.startsWith(prefix)
    || isAbsolute(relative) || relative.includes('\\') || relative.includes('\0')
    || relative.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Unsafe archive path: ${String(relative)}`);
  }
  const absolute = resolve(root, relative);
  if (!absolute.startsWith(root + sep)) throw new Error(`Path leaves the repository: ${relative}`);
  let current = root;
  for (const component of relative.split('/')) {
    current = resolve(current, component);
    try {
      const stat = await lstat(current);
      if (stat.isSymbolicLink()) throw new Error(`Symbolic links are not allowed in archive paths: ${relative}`);
    } catch (error) {
      if (error.code === 'ENOENT' && allowMissing) break;
      throw error;
    }
  }
  return absolute;
}

function verified(bytes, entry) {
  return bytes.length === entry.bytes && digest(bytes) === entry.sha256;
}

async function existingFile(absolute, entry) {
  try {
    const bytes = await readFile(absolute);
    if (!verified(bytes, entry)) {
      throw new Error(`Existing file differs from the published archive; left unchanged: ${entry.path}`);
    }
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function restore() {
  const manifestPath = await safePath('data-archive/manifest.json', 'data-archive/');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (manifest.schema !== 1 || !Array.isArray(manifest.files) || manifest.files.length === 0) {
    throw new Error('Unsupported or empty data-archive/manifest.json');
  }
  const seen = new Set(), plans = [];
  // Validate every entry and decoded payload before writing any missing file.
  for (const entry of manifest.files) {
    if (!entry || !Number.isSafeInteger(entry.bytes) || entry.bytes < 0
      || !/^[a-f0-9]{64}$/.test(entry.sha256) || !Array.isArray(entry.parts) || !entry.parts.length) {
      throw new Error('Invalid size, checksum or part list in the archive manifest');
    }
    if (seen.has(entry.path)) throw new Error(`Duplicate destination in the archive: ${entry.path}`);
    seen.add(entry.path);
    const destination = await safePath(entry.path, 'public/robustesse/data/', true);
    const parts = [];
    for (const part of entry.parts) parts.push(await safePath(part, 'data-archive/'));
    if (await existingFile(destination, entry)) {
      plans.push({ entry, destination, unchanged: true });
      continue;
    }
    const compressed = Buffer.concat(await Promise.all(parts.map(part => readFile(part))));
    const bytes = gunzipSync(compressed, { maxOutputLength: entry.bytes + 1 });
    if (!verified(bytes, entry)) throw new Error(`Decoded size or SHA-256 mismatch: ${entry.path}`);
    plans.push({ entry, destination, bytes, unchanged: false });
  }
  for (const plan of plans) {
    if (!plan.unchanged) {
      await mkdir(dirname(plan.destination), { recursive: true });
      await safePath(plan.entry.path, 'public/robustesse/data/', true);
      try {
        // Exclusive creation also protects a file created after the preflight.
        await writeFile(plan.destination, plan.bytes, { flag: 'wx' });
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
        await safePath(plan.entry.path, 'public/robustesse/data/');
        if (!await existingFile(plan.destination, plan.entry)) {
          throw new Error(`Destination changed during restoration; run the command again: ${plan.entry.path}`);
        }
        plan.unchanged = true;
      }
    }
    console.log(`${plan.unchanged ? 'Verified unchanged' : 'Restored'}: ${plan.entry.path} (${plan.entry.bytes} bytes)`);
  }
}

restore().catch(error => {
  console.error(`Data restoration failed: ${error.message}`);
  process.exitCode = 1;
});
