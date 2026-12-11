import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const inventory = readFileSync('.github/workflows/daily-authorial-inventory.yml', 'utf8');
const fn = inventory.match(/^ {10}register_pending_review\(\) \{\n[\s\S]*?^ {10}\}/m)?.[0];
assert.ok(fn, 'função de rastreio presente no workflow');
const watchdog = readFileSync('.github/workflows/daily-authorial-watchdog.yml', 'utf8');
const title = '[revisão] Inventário autoral diário — 2026-12-11';

function track(candidates) {
  const stub = `
set -euo pipefail
NEUROPED_GENERATION_DATE=2026-12-11
GITHUB_REPOSITORY="test/neuroped"
GITHUB_SERVER_URL="https://example.test"
GITHUB_RUN_ID=42
branch=automation/daily-authorial-2026-12-11
review_title="$TITLE"
review_url="https://example.test/compare"
gh() {
  case "$1 $2" in
    'api --method') [[ "$*" == *--paginate* && "$*" == *--slurp* ]]; printf '%s\\n' "$PAGES" ;;
    'issue list') printf '1316\\n' ;;
    'issue create') printf 'https://example.test/issues/2000\\n' ;;
    'issue view') printf '2000\\n' ;;
    'issue comment') printf 'comment on %s\\n' "$3" >&2 ;;
    *) return 7 ;;
  esac
}
${fn.split('\n').map(line => line.slice(10)).join('\n')}
register_pending_review abc123 "motivo sintético"
`;
  return spawnSync('bash', ['-c', stub], {
    encoding: 'utf8', env: { ...process.env, TITLE: title, PAGES: JSON.stringify(candidates) },
  });
}
const older = { number: 1316, title: '[revisão] Inventário autoral diário — 2026-11-12', body: '- Branch de revisão: automation/daily-authorial-2026-11-12' };
const target = { number: 2001, title, body: '- Branch de revisão: automation/daily-authorial-2026-12-11\n- Commit preservado: abc123' };

test('uma issue de outro dia nunca é reaproveitada', () => {
  const r = track([[older]]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), '2000');
  assert.doesNotMatch(r.stderr, /1316/);
});
test('reutiliza a issue do dia mesmo em outra página, sem escolher PR', () => {
  const r = track([[older, { ...target, number: 2002, pull_request: {} }], [target]]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), '2001');
});
test('duplicatas ou SHA divergente exigem revisão, sem anexar comentário', () => {
  for (const pages of [[[target], [{ ...target, number: 2002 }]], [[{ ...target, body: target.body.replace('abc123', 'def456') }]]]) {
    const r = track(pages);
    assert.notEqual(r.status, 0);
    assert.doesNotMatch(r.stderr, /comment on/);
  }
});
test('watchdog lista todas as páginas de issues por GET', () => {
  assert.match(watchdog, /gh api --method GET --paginate --slurp "repos\/\$\{GITHUB_REPOSITORY\}\/issues"/);
  assert.match(watchdog, /\[\.\[\]\[\] \| select\(/);
});

test('watchdog só confirma a issue cujo título, branch e SHA correspondem', () => {
  const selector = watchdog.match(/issue_matches="\$\(jq -c[\s\S]*?'\s*([\s\S]*?)' <<<"\$issues_json"\)"/)?.[1];
  assert.ok(selector, 'filtro de revisão do watchdog presente');
  const falseMatch = { ...target, number: 2003, body: target.body + 'x' };
  const result = spawnSync('jq', ['-c', '--arg', 'title', title, '--arg', 'branch', 'automation/daily-authorial-2026-12-11', '--arg', 'commit', 'abc123', selector], {
    input: JSON.stringify([[older, falseMatch], [target, { ...target, number: 2002, pull_request: {} }]]), encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).map(row => row.number), [2001]);
});
