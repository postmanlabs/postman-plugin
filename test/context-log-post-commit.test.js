#!/usr/bin/env node

/**
 * Guard tests for the context-log PostToolUse hook.
 *
 * The hook decides whether a Bash tool call was really a commit worth publishing. Run with
 * POSTMAN_CONTEXT_LOG_HOOK_DRY_RUN=1 it prints that decision instead of shelling out to the CLI,
 * so every guard can be exercised against a throwaway git repo with no Postman install and no
 * network. Each case builds a real repo and makes real commits: the HEAD-advanced guard is the
 * one that actually separates a commit from something that only looked like one, and mocking git
 * would test the mock instead.
 */

const { execFileSync, spawnSync } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),

  HOOK = path.join(__dirname, '..', 'hooks', 'context-log-post-commit.js');

let passed = 0,
  failed = 0;

/**
 * @param {String} name - case name
 * @param {String} actual - the hook's decision line
 * @param {String} expected - the decision expected, matched as a prefix
 * @returns {void}
 */
function check (name, actual, expected) {
  if (actual.startsWith(expected)) {
    passed += 1;
    process.stdout.write(`  ok   ${name}\n`);

    return;
  }

  failed += 1;
  process.stdout.write(`  FAIL ${name}\n       expected to start with ${JSON.stringify(expected)}\n` +
    `       got ${JSON.stringify(actual)}\n`);
}

/**
 * @param {Object} payload - the PostToolUse payload
 * @param {String} stateFileHome - HOME to use, so each case gets its own published-sha state
 * @returns {String} the hook's decision line
 */
function runHook (payload, stateFileHome) {
  const res = spawnSync('node', [HOOK], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    env: Object.assign({}, process.env, {
      POSTMAN_CONTEXT_LOG_HOOK_DRY_RUN: '1',
      HOME: stateFileHome
    })
  });

  if (res.status !== 0) {
    return `hook exited ${res.status}: ${res.stderr}`;
  }

  return res.stdout.trim();
}

/**
 * @returns {{repo: String, home: String}} a fresh repo with one commit, and a fresh fake HOME
 */
function makeRepo () {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ctxlog-hook-')),
    repo = path.join(base, 'repo'),
    home = path.join(base, 'home');

  fs.mkdirSync(repo);
  fs.mkdirSync(home);
  execFileSync('git', ['init', '-q'], { cwd: repo });
  execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: repo });
  execFileSync('git', ['config', 'user.name', 'Test'], { cwd: repo });
  fs.writeFileSync(path.join(repo, 'a.txt'), 'one');
  execFileSync('git', ['add', '.'], { cwd: repo });
  execFileSync('git', ['commit', '-q', '-m', 'first'], { cwd: repo });

  return { repo: repo, home: home };
}

/**
 * @param {String} repo - repo path
 * @param {String} message - commit message
 * @returns {void}
 */
function commit (repo, message) {
  fs.appendFileSync(path.join(repo, 'a.txt'), `\n${message}`);
  execFileSync('git', ['add', '.'], { cwd: repo });
  execFileSync('git', ['commit', '-q', '-m', message], { cwd: repo });
}

/**
 * @param {String} command - the command string
 * @param {String} cwd - the directory the call ran in
 * @param {Number} [exitCode] - the tool's exit code
 * @returns {Object} a PostToolUse payload
 */
function payload (command, cwd, exitCode = 0) {
  return {
    tool_name: 'Bash',
    tool_input: { command: command },
    tool_response: { exit_code: exitCode },
    cwd: cwd
  };
}

process.stdout.write('context-log PostToolUse hook guards\n');

{
  const { repo, home } = makeRepo();

  check('publishes a plain commit',
    runHook(payload('git commit -m "add orders"', repo), home), 'publish');
}

{
  const { repo, home } = makeRepo();

  check('skips a command that failed',
    runHook(payload('git commit -m "add orders"', repo, 1), home), 'skip: the command failed');
}

{
  const { repo, home } = makeRepo();

  check('skips a dry run, which exits 0 but creates nothing',
    runHook(payload('git commit --dry-run -m "add orders"', repo), home), 'skip: not a git commit');
}

{
  const { repo, home } = makeRepo();

  check('skips git log grepping for the phrase',
    runHook(payload('git log --grep "git commit"', repo), home), 'skip: not a git commit');
}

{
  const { repo, home } = makeRepo();

  check('skips a command that is not git at all',
    runHook(payload('ls -la', repo), home), 'skip: not a git commit');
}

{
  const { repo, home } = makeRepo();
  const heredoc = 'git add . && git commit -F- <<\'MSG\'\nfix the thing\n\nthis is how you git commit\nMSG';

  check('publishes once for a heredoc message containing the phrase',
    runHook(payload(heredoc, repo), home), 'publish');
}

{
  const { repo, home } = makeRepo();
  const first = runHook(payload('git commit -m "one"', repo), home);

  check('first commit publishes', first, 'publish');
  check('a second call on the same HEAD does not publish twice',
    runHook(payload('git commit -m "one"', repo), home),
    'skip: HEAD has not advanced since the last publish');

  commit(repo, 'two');
  check('the next real commit publishes again',
    runHook(payload('git commit -m "two"', repo), home), 'publish');
}

{
  const { repo, home } = makeRepo();
  const other = makeRepo();

  check('resolves the repo from -C rather than the calling directory',
    runHook(payload(`git -C ${other.repo} commit -m "elsewhere"`, repo), home),
    `publish: ${fs.realpathSync(other.repo)}`);
}

{
  const { repo, home } = makeRepo();

  check('skips outside a git repository',
    runHook(payload('git commit -m "x"', os.tmpdir()), home), 'skip: not inside a git repository');
}

{
  const { repo, home } = makeRepo();

  commit(repo, 'second');
  check('publishes again once HEAD has advanced',
    runHook(payload('git commit -m "second"', repo), home), 'publish');
}

process.stdout.write(`\n${passed} passing, ${failed} failing\n`);
process.exit(failed === 0 ? 0 : 1);
