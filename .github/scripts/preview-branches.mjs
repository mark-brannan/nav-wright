#!/usr/bin/env node
// preview-branches: the holding branches the Pages site carries a preview of,
// freshest commit first, at most MAX_PREVIEWS of them: one per line as
// slug<TAB>branch<TAB>sha, or with --json one array of { slug, branch, sha },
// the matrix pages.yml builds each preview from.
//
//   GH_TOKEN=... node .github/scripts/preview-branches.mjs [--json] [owner/repo]
//
// A holding branch is one named hold/<name>. A branch whose head is the head of
// a pull request already merged into main is left out, which is what tears its
// preview down: the merge pushes main, main's deploy rebuilds the site, and the
// branch is no longer listed. A later push to the branch brings it back.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Also in preview-relay.yml's push filter and pages.yml's filter and gate.
export const PREFIX = 'hold/';
// Each preview is a build job of its own and a copy of the site (about 44 MB)
// in the one Pages artifact.
export const MAX_PREVIEWS = 4;

// The path segment a branch is served under: its name past the prefix,
// lower-cased, anything but letters, digits, dot, dash and underscore run
// together into one dash.
export const slugOf = (branch, prefix = PREFIX) =>
  branch
    .slice(prefix.length)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');

// branches: [{ name, sha, date (ISO 8601), mergedHeads: [sha of each merged PR
// from it] }]. Returns [{ slug, branch, sha }], freshest first. Two branches
// that slug alike, or a name that slugs to nothing, take the short sha as well.
export function selectPreviews(branches, prefix = PREFIX) {
  const live = branches
    .filter((b) => b.name.startsWith(prefix) && !b.mergedHeads.includes(b.sha))
    .toSorted((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  const taken = new Set();
  return live.map((b) => {
    let slug = slugOf(b.name, prefix);
    if (!slug || taken.has(slug)) slug = [slug, b.sha.slice(0, 7)].filter(Boolean).join('-');
    taken.add(slug);
    return { slug, branch: b.name, sha: b.sha };
  });
}

const gh = (...args) =>
  JSON.parse(execFileSync('gh', ['api', ...args], { encoding: 'utf8' }) || 'null');

function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const repo = args.find((a) => a !== '--json') || process.env.GITHUB_REPOSITORY;
  if (!/^[^/\s]+\/[^/\s]+$/.test(repo || '')) {
    console.error('usage: preview-branches.mjs [--json] <owner/repo> (or GITHUB_REPOSITORY)');
    return 2;
  }
  const owner = repo.split('/')[0];
  const refs = gh(
    '--paginate',
    '--slurp',
    `repos/${repo}/git/matching-refs/heads/${PREFIX}`,
  ).flat();
  const branches = refs.map(({ ref, object: { sha } }) => {
    const name = ref.replace(/^refs\/heads\//, '');
    const head = encodeURIComponent(`${owner}:${name}`);
    const pulls = gh(`repos/${repo}/pulls?state=closed&base=main&head=${head}&per_page=100`);
    const mergedHeads = pulls.filter((p) => p.merged_at).map((p) => p.head.sha);
    const date = gh(`repos/${repo}/commits/${sha}`).commit.committer.date;
    return { name, sha, date, mergedHeads };
  });
  const previews = selectPreviews(branches).slice(0, MAX_PREVIEWS);
  if (json) console.log(JSON.stringify(previews));
  else for (const p of previews) console.log([p.slug, p.branch, p.sha].join('\t'));
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main());
