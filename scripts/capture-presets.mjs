import fs from 'node:fs/promises';
import path from 'node:path';

const PRESETS = [
  'kl-empty-road.jpg',
  'shah-alam-lorry.jpg',
  'night-glare.jpg',
  'apu-campus-dry.jpg',
];

const API_URL = 'http://localhost:3000/api/analyze';
const DELAY_MS = 6000;
const RETRY_DELAY_MS = 45000;
const MAX_ATTEMPTS = 2;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function analyzeWithRetry(filename, imageBase64) {
  let lastEntry = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const timestamp = new Date().toISOString();
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType: 'image/jpeg',
        }),
      });

      const data = await res.json();
      if (res.ok) {
        console.log(
          `[OK] ${filename} (attempt ${attempt}): depth=${data.estimatedDepthCm}cm (${data.depthMinCm}-${data.depthMaxCm}cm), conf=${data.confidencePercent}%`
        );
        return { filename, timestamp, ok: true, analysis: data };
      }

      console.error(`[FAIL] ${filename} (attempt ${attempt}, ${res.status}):`, data);
      lastEntry = { filename, timestamp, ok: false, status: res.status, error: data };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[ERROR] ${filename} (attempt ${attempt}):`, message);
      lastEntry = { filename, timestamp, ok: false, error: message };
    }

    if (attempt < MAX_ATTEMPTS) {
      console.log(`Retrying ${filename} in ${RETRY_DELAY_MS / 1000}s...`);
      await sleep(RETRY_DELAY_MS);
    }
  }

  return lastEntry;
}

async function readExistingResults(outPath) {
  try {
    const raw = await fs.readFile(outPath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function main() {
  const onlyArg = process.argv.find((arg) => arg.startsWith('--only='));
  const onlyFilename = onlyArg ? onlyArg.slice('--only='.length) : null;
  const targets = onlyFilename
    ? PRESETS.filter((name) => name === onlyFilename)
    : PRESETS;

  if (onlyFilename && targets.length === 0) {
    console.error(`Unknown preset filename: ${onlyFilename}`);
    process.exit(1);
  }

  const presetsDir = path.resolve(process.cwd(), 'public', 'presets');
  const outPath = path.resolve(process.cwd(), 'scripts', 'captured-presets.json');
  const existing = await readExistingResults(outPath);
  const byFilename = new Map(existing.map((entry) => [entry.filename, entry]));

  for (let i = 0; i < targets.length; i++) {
    const filename = targets[i];
    const filePath = path.join(presetsDir, filename);
    let newEntry;

    try {
      const buffer = await fs.readFile(filePath);
      const imageBase64 = buffer.toString('base64');
      newEntry = await analyzeWithRetry(filename, imageBase64);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[READ ERROR] ${filename}:`, message);
      newEntry = {
        filename,
        timestamp: new Date().toISOString(),
        ok: false,
        error: message,
      };
    }

    const prevEntry = byFilename.get(filename);
    if (prevEntry?.ok && !newEntry?.ok) {
      console.log(`[KEEP] ${filename}: keeping earlier ok:true result.`);
    } else {
      byFilename.set(filename, newEntry);
    }

    if (i < targets.length - 1) {
      await sleep(DELAY_MS);
    }
  }

  const merged = Array.from(byFilename.values());
  await fs.writeFile(outPath, JSON.stringify(merged, null, 2), 'utf-8');
  console.log(`Saved ${merged.length} entries to ${outPath}`);
}

main();
