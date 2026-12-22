import { readFileSync, readdirSync } from 'node:fs';

const report = JSON.parse(readFileSync('reports/mutation/mutation.json', 'utf8'));
const files = readdirSync('src/sim', { recursive: true }).filter((name) => name.endsWith('.ts'));
if (!files.length) throw new Error('Simulation source missing');
for (const file of files) {
  const mutants = report.files['src/sim/' + file]?.mutants;
  if (!mutants?.length || !mutants.some((m) => ['Killed', 'Survived'].includes(m.status))) {
    throw new Error('No tested mutations for ' + file);
  }
  if (mutants.some((m) => m.status === 'Ignored' || m.status === 'RuntimeError')) {
    throw new Error('Ignored or invalid mutation for ' + file);
  }
}
