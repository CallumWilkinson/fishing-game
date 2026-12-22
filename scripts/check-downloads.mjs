import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const KiB = 1024;
const MiB = 1024 * KiB;
let startupJs = 0;
let firstLoad = 0;
let total = 0;

// The foundation scene loads the complete build. Measure each HTTP resource
// independently, with gzip for text and original bytes for binary assets.
for (const file of readdirSync('dist', { recursive: true, withFileTypes: true })) {
  if (file.isDirectory()) continue;
  if (!file.isFile()) throw new Error('Unexpected output type for ' + file.name);
  const data = readFileSync(file.parentPath + '/' + file.name);
  const size = /\.(m?js|html|css|json|svg)$/i.test(file.name) ? gzipSync(data).length : data.length;
  if (/\.m?js$/i.test(file.name)) startupJs += size;
  firstLoad += size;
  total += size;
}
console.log('Build sizes in bytes', { startupJs, firstLoad, total });
if (!startupJs || startupJs > 200 * KiB) throw new Error('Missing or oversized startup JavaScript');
if (total > 8 * MiB) throw new Error('Download exceeds 8 MiB');
if (firstLoad > MiB) throw new Error('First load exceeds 1 MiB');
