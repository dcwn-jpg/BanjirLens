import fs from 'node:fs/promises';
import path from 'node:path';

async function main() {
  const inPath = path.resolve(process.cwd(), 'scripts', 'captured-presets.json');
  const outPath = path.resolve(process.cwd(), 'src', 'lib', 'captured-presets.json');

  let entries = [];
  try {
    const raw = await fs.readFile(inPath, 'utf-8');
    const parsed = JSON.parse(raw);
    entries = Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Failed to read ${inPath}: ${message}`);
    process.exit(1);
  }

  const output = {};
  for (const entry of entries) {
    if (!entry?.ok || !entry.filename || !entry.analysis) continue;
    const existing = output[entry.filename];
    if (!existing || (entry.timestamp && entry.timestamp > existing.timestamp)) {
      output[entry.filename] = {
        analysis: entry.analysis,
        timestamp: entry.timestamp ?? new Date().toISOString(),
      };
    }
  }

  await fs.writeFile(outPath, JSON.stringify(output, null, 2), 'utf-8');
  console.log(`Applied ${Object.keys(output).length} captured presets to ${outPath}`);
}

main();
