import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HUNK_HEADER = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/;
const WINDOWS_DRIVE = /^[a-z]:\//i;

/**
 * @param {string} file
 * @returns {string}
 */
function normalisePath(file) {
  return file.replaceAll('\\', '/');
}

/**
 * @param {string} file
 * @returns {boolean}
 */
export function isGatedFile(file) {
  return (
    file.startsWith('src/') &&
    !file.startsWith('src/lang/') &&
    file.endsWith('.js')
  );
}

/**
 * @param {string} diff
 * @returns {Map<string, Set<number>>}
 */
export function parseChangedLines(diff) {
  /** @type {Map<string, Set<number>>} */
  const changed = new Map();
  /** @type {Set<number> | null} */
  let current = null;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) {
      const raw = line.slice(4).trim();
      const target = raw.startsWith('"') ? JSON.parse(raw) : raw;
      current = target === '/dev/null' ? null : new Set();
      if (current) changed.set(target.replace(/^b\//, ''), current);
      continue;
    }
    const hunk = HUNK_HEADER.exec(line);
    if (hunk && current) {
      const start = Number(hunk[1]);
      const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
      for (let n = start; n < start + count; n++) current.add(n);
    }
  }
  return changed;
}

/**
 * @typedef {object} FileCoverage
 * @property {Map<number, number>} lines
 * @property {Array<{ line: number, taken: number }>} branches
 */

/**
 * @param {string} lcov
 * @param {string} [root]
 * @returns {Map<string, FileCoverage>}
 */
export function parseLcov(lcov, root = '') {
  /** @type {Map<string, FileCoverage>} */
  const coverage = new Map();
  /** @type {FileCoverage | null} */
  let current = null;
  const rootPrefix = root ? `${normalisePath(root).replace(/\/$/, '')}/` : '';
  const ignoreCase = WINDOWS_DRIVE.test(rootPrefix);
  const comparable = (value) => (ignoreCase ? value.toLowerCase() : value);
  for (const raw of lcov.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('SF:')) {
      let file = normalisePath(line.slice(3));
      if (rootPrefix && comparable(file).startsWith(comparable(rootPrefix))) {
        file = file.slice(rootPrefix.length);
      }
      current = { lines: new Map(), branches: [] };
      coverage.set(file, current);
    } else if (line.startsWith('DA:') && current) {
      const [lineNo, hits] = line.slice(3).split(',');
      current.lines.set(Number(lineNo), Number(hits));
    } else if (line.startsWith('BRDA:') && current) {
      const [lineNo, , , taken] = line.slice(5).split(',');
      current.branches.push({
        line: Number(lineNo),
        taken: taken === '-' ? 0 : Number(taken),
      });
    } else if (line === 'end_of_record') {
      current = null;
    }
  }
  return coverage;
}

/**
 * @typedef {object} GateResult
 * @property {{ covered: number, total: number }} lines
 * @property {{ covered: number, total: number }} branches
 * @property {Array<{ file: string, uncoveredLines: number[], uncoveredBranchLines: number[] }>} files
 */

/**
 * @param {Map<string, Set<number>>} changed
 * @param {Map<string, FileCoverage>} coverage
 * @returns {GateResult}
 */
export function evaluateCoverage(changed, coverage) {
  /** @type {GateResult} */
  const result = {
    lines: { covered: 0, total: 0 },
    branches: { covered: 0, total: 0 },
    files: [],
  };
  for (const [file, changedLines] of changed) {
    if (!isGatedFile(file)) continue;
    const fileCoverage = coverage.get(file);
    const sorted = [...changedLines].sort((a, b) => a - b);
    const uncoveredLines = [];
    const uncoveredBranchLines = new Set();
    for (const lineNo of sorted) {
      const hits = fileCoverage ? fileCoverage.lines.get(lineNo) : 0;
      if (hits === undefined) continue;
      result.lines.total++;
      if (hits > 0) result.lines.covered++;
      else uncoveredLines.push(lineNo);
    }
    for (const branch of fileCoverage?.branches ?? []) {
      if (!changedLines.has(branch.line)) continue;
      result.branches.total++;
      if (branch.taken > 0) result.branches.covered++;
      else uncoveredBranchLines.add(branch.line);
    }
    if (uncoveredLines.length || uncoveredBranchLines.size) {
      result.files.push({
        file,
        uncoveredLines,
        uncoveredBranchLines: [...uncoveredBranchLines].sort((a, b) => a - b),
      });
    }
  }
  return result;
}

/**
 * @param {'lines' | 'branches'} kind
 * @param {{ covered: number, total: number }} counts
 * @param {number} threshold
 * @returns {{ passed: boolean, text: string }}
 */
function summaryLine(kind, { covered, total }, threshold) {
  const label = `Changed ${kind}`;
  if (total === 0) return { passed: true, text: `${label}: no gated ${kind}` };
  const percent = (covered / total) * 100;
  return {
    passed: percent >= threshold,
    text: `${label}: ${percent.toFixed(1)} % (${covered}/${total}), threshold ${threshold} %`,
  };
}

/**
 * @param {GateResult} result
 * @param {{ lines: number, branches: number }} thresholds
 * @returns {{ passed: boolean, text: string }}
 */
export function formatReport(result, thresholds) {
  const lines = summaryLine('lines', result.lines, thresholds.lines);
  const branches = summaryLine(
    'branches',
    result.branches,
    thresholds.branches
  );
  const details = result.files.flatMap(
    ({ file, uncoveredLines, uncoveredBranchLines }) => [
      `  ${file}`,
      ...(uncoveredLines.length
        ? [`    uncovered lines: ${uncoveredLines.join(', ')}`]
        : []),
      ...(uncoveredBranchLines.length
        ? [
            `    uncovered branches on lines: ${uncoveredBranchLines.join(', ')}`,
          ]
        : []),
    ]
  );
  return {
    passed: lines.passed && branches.passed,
    text: [lines.text, branches.text, ...details].join('\n'),
  };
}

/**
 * @param {string[]} argv
 * @returns {{ base: string, lcov: string, lines: number, branches: number }}
 */
export function parseArgs(argv) {
  const options = {
    base: 'origin/main',
    lcov: 'coverage/lcov.info',
    lines: 90,
    branches: 80,
  };
  for (let i = 0; i < argv.length; i += 2) {
    const flag = argv[i];
    const key = flag.replace(/^--/, '');
    if (!Object.hasOwn(options, key)) throw new Error(`Unknown option ${flag}`);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new Error(`Option ${flag} needs a value`);
    }
    if (typeof options[key] === 'number') {
      const number = Number(value);
      if (!Number.isFinite(number)) {
        throw new Error(`Option ${flag} needs a number, got "${value}"`);
      }
      options[key] = number;
    } else {
      options[key] = value;
    }
  }
  return options;
}

/**
 * @param {string[]} argv
 * @returns {number}
 */
export function main(argv) {
  const options = parseArgs(argv);
  const git = (...args) =>
    execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
      encoding: 'utf8',
    });
  const mergeBase = git('merge-base', options.base, 'HEAD').trim();
  const diff = git(
    'diff',
    '--unified=0',
    '--no-color',
    '--find-renames',
    mergeBase,
    '--',
    'src'
  );
  const root = git('rev-parse', '--show-toplevel').trim();
  const coverage = parseLcov(readFileSync(options.lcov, 'utf8'), root);
  const { passed, text } = formatReport(
    evaluateCoverage(parseChangedLines(diff), coverage),
    options
  );
  console.log(
    `Coverage gate against ${options.base} (${mergeBase.slice(0, 8)})`
  );
  console.log(text);
  if (!passed)
    console.log('Coverage gate failed: add tests for the lines above.');
  return passed ? 0 : 1;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = main(process.argv.slice(2));
}
