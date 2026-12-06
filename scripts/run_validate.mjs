import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const candidates = [
  process.env.PYTHON,
  'python3',
  'python',
  'C:\\laragon\\bin\\python\\python-3.13\\python.exe',
].filter(Boolean);

function findPython() {
  for (const bin of candidates) {
    if (bin.includes('\\') || bin.includes('/')) {
      if (!existsSync(bin)) continue;
    }
    const probe = spawnSync(bin, ['--version'], { encoding: 'utf8' });
    if (probe.status === 0 && (probe.stdout + probe.stderr).toLowerCase().includes('python 3')) {
      return bin;
    }
  }
  return null;
}

const py = findPython();
if (!py) {
  console.error('[validate] Python 3 tidak ditemukan. Set variabel lingkungan PYTHON atau tambahkan python ke PATH.');
  process.exit(1);
}

const res = spawnSync(py, ['scripts/validate_contract.py', ...process.argv.slice(2)], {
  stdio: 'inherit',
});
process.exit(res.status ?? 1);
