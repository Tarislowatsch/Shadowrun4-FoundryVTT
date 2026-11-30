import { describe, expect, it } from 'vitest';
import {
  evaluateCoverage,
  formatReport,
  isGatedFile,
  parseArgs,
  parseChangedLines,
  parseLcov,
} from '../../utility/coverage-gate.mjs';

const DIFF = `diff --git a/src/a.js b/src/a.js
index 1111111..2222222 100644
--- a/src/a.js
+++ b/src/a.js
@@ -3,0 +4,2 @@ export function a() {
+  const x = 1;
+  return x;
@@ -10 +12 @@ export function b() {
-  return 1;
+  return 2;
@@ -20,2 +22,0 @@ export function c() {
-  gone();
-  gone();
diff --git a/src/new.js b/src/new.js
new file mode 100644
--- /dev/null
+++ b/src/new.js
@@ -0,0 +1,3 @@
+export const y = 1;
+
+export const z = 2;
diff --git a/src/old.js b/src/old.js
deleted file mode 100644
--- a/src/old.js
+++ /dev/null
@@ -1,2 +0,0 @@
-export const old = 1;
-export const older = 2;
`;

const LCOV = `TN:
SF:src\\a.js
DA:4,3
DA:5,0
DA:12,1
LF:3
LH:2
BRDA:4,0,0,2
BRDA:4,0,1,-
BRDA:30,1,0,0
end_of_record
TN:
SF:src/new.js
DA:1,1
DA:3,0
end_of_record
`;

describe('parseChangedLines', () => {
  it('collects added lines per file and skips deleted files', () => {
    expect(parseChangedLines(DIFF)).toEqual(
      new Map([
        ['src/a.js', new Set([4, 5, 12])],
        ['src/new.js', new Set([1, 2, 3])],
      ])
    );
  });

  it('returns an empty map for an empty diff', () => {
    expect(parseChangedLines('')).toEqual(new Map());
  });

  it('reads paths with spaces', () => {
    const diff = `--- a/src/my file.js\n+++ b/src/my file.js\n@@ -1 +1 @@\n-a\n+b\n`;
    expect(parseChangedLines(diff)).toEqual(
      new Map([['src/my file.js', new Set([1])]])
    );
  });

  it('reads paths that git puts in quotes', () => {
    const diff = `--- "a/src/tab\\tfile.js"\n+++ "b/src/tab\\tfile.js"\n@@ -1 +1 @@\n-a\n+b\n`;
    expect(parseChangedLines(diff)).toEqual(
      new Map([['src/tab\tfile.js', new Set([1])]])
    );
  });

  it('does not gate a pure rename', () => {
    const diff = `diff --git a/src/old/a.js b/src/new/a.js
similarity index 100%
rename from src/old/a.js
rename to src/new/a.js
`;
    expect(parseChangedLines(diff)).toEqual(new Map());
  });

  it('gates only the edited lines of a renamed file under its new path', () => {
    const diff = `diff --git a/src/old/a.js b/src/new/a.js
similarity index 90%
rename from src/old/a.js
rename to src/new/a.js
index 1111111..2222222 100644
--- a/src/old/a.js
+++ b/src/new/a.js
@@ -7 +7 @@ export function a() {
-  return 1;
+  return 2;
`;
    expect(parseChangedLines(diff)).toEqual(
      new Map([['src/new/a.js', new Set([7])]])
    );
  });
});

describe('parseArgs', () => {
  it('uses 90 % lines and 80 % branches against origin/main by default', () => {
    expect(parseArgs([])).toEqual({
      base: 'origin/main',
      lcov: 'coverage/lcov.info',
      lines: 90,
      branches: 80,
    });
  });

  it('reads the options', () => {
    expect(
      parseArgs(['--base', 'origin/dev', '--lines', '95', '--branches', '70'])
    ).toMatchObject({ base: 'origin/dev', lines: 95, branches: 70 });
  });

  it.each([
    [['--color', 'x'], 'Unknown option --color'],
    [['--lines'], 'Option --lines needs a value'],
    [['--base', '--lines'], 'Option --base needs a value'],
    [['--lines', 'viel'], 'Option --lines needs a number, got "viel"'],
  ])('rejects %j', (argv, message) => {
    expect(() => parseArgs(argv)).toThrow(message);
  });
});

describe('parseLcov', () => {
  it('reads line hits and branch hits per file with normalised paths', () => {
    const coverage = parseLcov(LCOV);
    expect([...coverage.keys()]).toEqual(['src/a.js', 'src/new.js']);
    expect(coverage.get('src/a.js')).toEqual({
      lines: new Map([
        [4, 3],
        [5, 0],
        [12, 1],
      ]),
      branches: [
        { line: 4, taken: 2 },
        { line: 4, taken: 0 },
        { line: 30, taken: 0 },
      ],
    });
  });

  it('makes absolute paths relative to the root', () => {
    const coverage = parseLcov(
      'SF:/repo/src/b.js\nDA:1,1\nend_of_record\n',
      '/repo'
    );
    expect([...coverage.keys()]).toEqual(['src/b.js']);
  });

  it('makes absolute Windows paths relative to the root', () => {
    const coverage = parseLcov(
      'SF:C:\\repo\\src\\b.js\nDA:1,1\nend_of_record\n',
      'C:\\repo'
    );
    expect([...coverage.keys()]).toEqual(['src/b.js']);
  });

  it('ignores the case of the drive letter', () => {
    const coverage = parseLcov(
      'SF:c:\\Repo\\src\\b.js\nDA:1,1\nend_of_record\n',
      'C:/Repo'
    );
    expect([...coverage.keys()]).toEqual(['src/b.js']);
  });

  it('keeps the case of POSIX roots', () => {
    const coverage = parseLcov(
      'SF:/Repo/src/b.js\nDA:1,1\nend_of_record\n',
      '/repo'
    );
    expect([...coverage.keys()]).toEqual(['/Repo/src/b.js']);
  });
});

describe('isGatedFile', () => {
  it.each([
    ['src/a.js', true],
    ['src/domains/x/y.js', true],
    ['src/lang/en.json', false],
    ['src/templates/a.hbs', false],
    ['src/styles/a.scss', false],
    ['tests/a.test.js', false],
    ['utility/build-db.js', false],
  ])('%s -> %s', (file, expected) => {
    expect(isGatedFile(file)).toBe(expected);
  });
});

describe('evaluateCoverage', () => {
  it('counts only changed lines and branches on changed lines', () => {
    const result = evaluateCoverage(parseChangedLines(DIFF), parseLcov(LCOV));
    expect(result.lines).toEqual({ covered: 3, total: 5 });
    expect(result.branches).toEqual({ covered: 1, total: 2 });
    expect(result.files).toEqual([
      { file: 'src/a.js', uncoveredLines: [5], uncoveredBranchLines: [4] },
      { file: 'src/new.js', uncoveredLines: [3], uncoveredBranchLines: [] },
    ]);
  });

  it('ignores files outside the gate', () => {
    const changed = new Map([['src/lang/en.json', new Set([1])]]);
    const coverage = parseLcov('SF:src/lang/en.json\nDA:1,0\nend_of_record\n');
    expect(evaluateCoverage(changed, coverage)).toEqual({
      lines: { covered: 0, total: 0 },
      branches: { covered: 0, total: 0 },
      files: [],
    });
  });

  it('treats a changed source file missing from the report as uncovered', () => {
    const changed = new Map([['src/untested.js', new Set([1, 2])]]);
    const result = evaluateCoverage(changed, new Map());
    expect(result.lines).toEqual({ covered: 0, total: 2 });
    expect(result.files).toEqual([
      {
        file: 'src/untested.js',
        uncoveredLines: [1, 2],
        uncoveredBranchLines: [],
      },
    ]);
  });

  it('leaves out files whose changed lines are all covered', () => {
    const changed = new Map([['src/a.js', new Set([12])]]);
    expect(evaluateCoverage(changed, parseLcov(LCOV)).files).toEqual([]);
  });
});

describe('formatReport', () => {
  const result = {
    lines: { covered: 9, total: 10 },
    branches: { covered: 3, total: 4 },
    files: [
      { file: 'src/a.js', uncoveredLines: [5], uncoveredBranchLines: [4] },
    ],
  };

  it('fails when a value is below the threshold and lists the gaps', () => {
    const { passed, text } = formatReport(result, { lines: 90, branches: 90 });
    expect(passed).toBe(false);
    expect(text).toContain('Changed lines: 90.0 % (9/10), threshold 90 %');
    expect(text).toContain('Changed branches: 75.0 % (3/4), threshold 90 %');
    expect(text).toContain('src/a.js');
    expect(text).toContain('uncovered lines: 5');
    expect(text).toContain('uncovered branches on lines: 4');
  });

  it('passes when both values reach the threshold', () => {
    expect(formatReport(result, { lines: 90, branches: 75 }).passed).toBe(true);
  });

  it('passes when nothing gated has changed', () => {
    const { passed, text } = formatReport(
      {
        lines: { covered: 0, total: 0 },
        branches: { covered: 0, total: 0 },
        files: [],
      },
      { lines: 90, branches: 90 }
    );
    expect(passed).toBe(true);
    expect(text).toContain('Changed lines: no gated lines');
  });
});
