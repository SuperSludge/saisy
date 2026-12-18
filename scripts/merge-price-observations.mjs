import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const input = process.argv[2] ?? 'data/prices/observations.json';
const output = process.argv[3] ?? 'data/prices/daily-prices.json';

const observations = JSON.parse(await readFile(input, 'utf8'));
if (!Array.isArray(observations)) throw new Error('Input must be a JSON array.');

const byKey = new Map();
for (const item of observations) {
  const { areaId, date, ticketKind, price, currency = 'EUR', sourceUrl = null, fetchedAt = null } = item;
  if (!areaId || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !ticketKind || !Number.isFinite(price) || price < 0) {
    throw new Error('Invalid observation: ' + JSON.stringify(item));
  }
  const key = [areaId, date, ticketKind, currency].join('|');
  const current = byKey.get(key);
  if (!current || price > current.price ||
      (price === current.price && String(fetchedAt ?? '') > String(current.fetchedAt ?? ''))) {
    byKey.set(key, { areaId, date, ticketKind, price, currency, sourceUrl, fetchedAt });
  }
}
const rows = [...byKey.values()].sort((a, b) =>
  a.date.localeCompare(b.date) || a.areaId.localeCompare(b.areaId) || a.ticketKind.localeCompare(b.ticketKind));
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(rows, null, 2) + '\n');
console.log(\`Wrote \${rows.length} maximum-price snapshots to \${output}\`);
