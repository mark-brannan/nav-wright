// The holding-branch previews: which branches the Pages site carries, and that
// the pieces that must agree on the hold/ prefix do.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PREFIX, selectPreviews, slugOf } from '../.github/scripts/preview-branches.mjs';

const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const branch = (name, sha, date = '2026-01-01T00:00:00Z', mergedHeads = []) => ({
  name,
  sha,
  date,
  mergedHeads,
});

describe('selectPreviews', () => {
  it('takes holding branches only, freshest first', () => {
    const got = selectPreviews([
      branch('main', 'm'),
      branch('hold/old', 'a', '2026-01-01T00:00:00Z'),
      branch('claude/x', 'c'),
      branch('hold/new', 'b', '2026-02-01T00:00:00Z'),
    ]);
    expect(got.map((p) => p.slug)).toEqual(['new', 'old']);
  });

  it('drops a merged head, and brings the branch back once it moves on', () => {
    expect(selectPreviews([branch('hold/x', 'old', undefined, ['old'])])).toEqual([]);
    expect(selectPreviews([branch('hold/x', 'new', undefined, ['old'])])).toHaveLength(1);
  });

  it('keeps slugs one safe, distinct path segment', () => {
    expect(slugOf('hold/Night_Mode/../x')).toBe('night_mode-..-x');
    expect(slugOf('hold/..')).toBe('');
    const got = selectPreviews([
      branch('hold/a/b', '1111111aaa'),
      branch('hold/a-b', '2222222bbb'),
    ]);
    expect(new Set(got.map((p) => p.slug)).size).toBe(2);
  });
});

describe('the workflows', () => {
  it('spell the same prefix as the script', () => {
    expect(readFileSync(file('.github/workflows/preview-relay.yml'), 'utf8')).toContain(
      `branches: ['${PREFIX}**']`,
    );
    const pages = readFileSync(file('.github/workflows/pages.yml'), 'utf8');
    expect(pages).toContain(`branches: ['${PREFIX}**']`);
    expect(pages.split(`head_branch, '${PREFIX}')`)).toHaveLength(3);
  });
});

describe('place-previews.sh', () => {
  it('places what built under preview/<slug>/ and skips what did not', () => {
    const dir = mkdtempSync(join(tmpdir(), 'previews-'));
    try {
      mkdirSync(join(dir, 'playground-dist'));
      mkdirSync(join(dir, 'in', 'built'), { recursive: true });
      writeFileSync(join(dir, 'in', 'built', 'index.html'), 'preview');
      const summary = join(dir, 'summary.md');
      execFileSync('bash', [file('.github/scripts/place-previews.sh')], {
        cwd: dir,
        stdio: 'pipe',
        env: {
          ...process.env,
          PREVIEWS: JSON.stringify([
            { slug: 'built', branch: 'hold/built', sha: 'abcdef123' },
            { slug: 'broken', branch: 'hold/broken', sha: '1234567ff' },
          ]),
          PREVIEW_DIR: join(dir, 'in'),
          SITE_URL: 'https://example.test/site',
          GITHUB_STEP_SUMMARY: summary,
        },
      });
      expect(readFileSync(join(dir, 'playground-dist/preview/built/index.html'), 'utf8')).toBe(
        'preview',
      );
      expect(existsSync(join(dir, 'playground-dist/preview/broken'))).toBe(false);
      expect(readFileSync(summary, 'utf8')).toBe(
        '### Previews\n- [hold/built](https://example.test/site/preview/built/) at `abcdef1`\n',
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
