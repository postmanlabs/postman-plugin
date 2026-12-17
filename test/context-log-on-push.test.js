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

  HOOK = path.join(__dirname, '..', 'hooks', 'context-log-on-push.js');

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
 * Run the hook for real (no dry run) against a fake `postman` on PATH that prints `cliStdout`.
 *
 * The reporting path is the whole point of these cases, so it has to run the branch that shells
 * out. A fake CLI keeps it off the network while still exercising the real parse.
 *
 * @param {Object} payload - the PostToolUse payload
 * @param {String} home - HOME for the published-sha state
 * @param {String} cliStdout - what the fake CLI prints on stdout
 * @returns {String} everything the hook wrote to stderr
 */
function runHookWithCli (payload, home, cliStdout) {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'ctxlog-bin-')),
    fake = path.join(bin, 'postman');

  fs.writeFileSync(fake, `#!/bin/sh\ncat <<'PAYLOAD'\n${cliStdout}\nPAYLOAD\n`);
  fs.chmodSync(fake, 0o755);

  const res = spawnSync('node', [HOOK], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    env: Object.assign({}, process.env, { HOME: home, PATH: `${bin}:${process.env.PATH}` })
  });

  // The result arrives as `systemMessage` on stdout, not on stderr: stderr from a hook that exits
  // 0 reaches nobody. An empty stdout is the hook deciding there was nothing worth saying.
  const out = (res.stdout || '').trim();

  if (!out) {
    return '';
  }

  try {
    return JSON.parse(out).systemMessage || '';
  }
  catch (err) {
    return `stdout was not the JSON the runtime reads: ${out}`;
  }
}

/**
 * The hook's raw stdout, for asserting the shape the runtime parses rather than the message.
 *
 * @param {Object} payload - the PostToolUse payload
 * @param {String} home - HOME for the published-sha state
 * @param {String} cliStdout - what the fake CLI prints
 * @returns {String} raw stdout
 */
function runHookStdout (payload, home, cliStdout) {
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'ctxlog-bin-')),
    fake = path.join(bin, 'postman');

  fs.writeFileSync(fake, `#!/bin/sh\ncat <<'PAYLOAD'\n${cliStdout}\nPAYLOAD\n`);
  fs.chmodSync(fake, 0o755);

  const res = spawnSync('node', [HOOK], {
    input: JSON.stringify(payload),
    encoding: 'utf8',
    env: Object.assign({}, process.env, { HOME: home, PATH: `${bin}:${process.env.PATH}` })
  });

  return (res.stdout || '').trim();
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

process.stdout.write('context-log push-trigger guards\n');

{
  const { repo, home } = makeRepo();

  check('publishes a plain push',
    runHook(payload('git push', repo), home), 'publish');
}

{
  const { repo, home } = makeRepo();

  check('skips a push that failed',
    runHook(payload('git push', repo, 1), home), 'skip: the command failed');
}

{
  const { repo, home } = makeRepo();

  check('skips a dry run, which exits 0 but pushes nothing',
    runHook(payload('git push --dry-run', repo), home), 'skip: not a git push');
}

{
  const { repo, home } = makeRepo();

  check('skips git log grepping for the phrase',
    runHook(payload('git log --grep "git push"', repo), home), 'skip: not a git push');
}

{
  const { repo, home } = makeRepo();

  check('skips a command that is not git at all',
    runHook(payload('ls -la', repo), home), 'skip: not a git push');
}

{
  const { repo, home } = makeRepo();
  const heredoc = 'git commit -F- <<\'MSG\'\nfix the thing\n\nremember to git push after this\nMSG';

  check('a commit whose message mentions pushing is not a push',
    runHook(payload(heredoc, repo), home), 'skip: not a git push');
}

{
  const { repo, home } = makeRepo();
  const first = runHook(payload('git push', repo), home);

  check('first push publishes', first, 'publish');
  check('pushing again with nothing new does not publish twice',
    runHook(payload('git push', repo), home),
    'skip: HEAD has not advanced since the last publish');

  commit(repo, 'two');
  check('a push after a new commit publishes again',
    runHook(payload('git push', repo), home), 'publish');
}

{
  const { repo, home } = makeRepo();
  const other = makeRepo();

  check('resolves the repo from -C rather than the calling directory',
    runHook(payload(`git -C ${other.repo} push`, repo), home),
    `publish: ${fs.realpathSync(other.repo)}`);
}

{
  const { repo, home } = makeRepo();

  check('skips outside a git repository',
    runHook(payload('git push', os.tmpdir()), home), 'skip: not inside a git repository');
}

{
  const { repo, home } = makeRepo();

  commit(repo, 'second');
  check('publishes for an explicit refspec push',
    runHook(payload('git push origin HEAD', repo), home), 'publish');
}

// What the developer is told. A publish is a side effect of a push, so silence is the defect;
// chatter on every push is the other defect, because then nobody reads it.
{
  const { repo, home } = makeRepo();

  commit(repo, 'second');
  check('says nothing when the buffer was empty',
    runHookWithCli(payload('git push', repo), home,
      '{"bufferDepth":0,"recorded":0,"duplicate":0,"skipped":"empty-buffer"}'),
    '');
}

{
  const { repo, home } = makeRepo();

  commit(repo, 'second');
  check('names the count and the branch when it published',
    runHookWithCli(payload('git push', repo), home,
      '{"branch":"fix/orders","bufferDepth":2,"recorded":2,"duplicate":0,"rejected":0}'),
    'postman context-log: published 2 collection run(s) from fix/orders to the workspace context log');
}

{
  const { repo, home } = makeRepo();

  commit(repo, 'second');
  check('counts a replayed entry as published rather than as nothing',
    runHookWithCli(payload('git push', repo), home,
      '{"branch":"fix/orders","recorded":0,"duplicate":1}'),
    'postman context-log: published 1 collection run(s) from fix/orders');
}

{
  const { repo, home } = makeRepo();

  commit(repo, 'second');
  check('reports dropped entries, which are the ones that are gone for good',
    runHookWithCli(payload('git push', repo), home,
      '{"branch":"fix/orders","recorded":1,"duplicate":0,"rejected":2}'),
    'postman context-log: published 1 collection run(s) from fix/orders to the workspace context log\n' +
    'postman context-log: 2 collection run(s) were refused and dropped');
}

{
  const { repo, home } = makeRepo();

  commit(repo, 'second');
  check('reports a deliberate hold-back rather than claiming a publish',
    runHookWithCli(payload('git push', repo), home,
      '{"bufferDepth":3,"skipped":"unbound-workspace"}'),
    'postman context-log: held back 3 collection run(s): unbound-workspace');
}

// The CLI prints an upgrade notice of its own from time to time. A banner on stdout must not turn
// a successful publish into a parse error, and must not be repeated at the developer either.
{
  const { repo, home } = makeRepo();

  commit(repo, 'second');
  check('ignores an upgrade banner printed around the report',
    runHookWithCli(payload('git push', repo), home,
      'A new version of Postman CLI is available (v9.9.9).\nTo update, run: postman update\n' +
      '{"branch":"fix/orders","recorded":1,"duplicate":0}'),
    'postman context-log: published 1 collection run(s) from fix/orders to the workspace context log');
}

{
  const { repo, home } = makeRepo();

  commit(repo, 'second');
  check('says nothing when the CLI printed nothing parseable',
    runHookWithCli(payload('git push', repo), home, 'something went sideways'), '');
}

// stderr from a hook that exits 0 reaches nobody, so the message has to be a `systemMessage` on
// stdout, and that only reaches the user while the hook is registered synchronously.
{
  const { repo, home } = makeRepo();

  commit(repo, 'second');

  const hooks = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'hooks', 'hooks.json'), 'utf8')),
    entry = hooks.hooks.PostToolUse
      .flatMap(function (group) { return group.hooks; })
      .find(function (h) { return (h.command || '').includes('context-log-on-push'); });

  check('is registered synchronously, or the user never sees the message',
    String(Boolean(entry && entry.async)), 'false');

  check('writes the result as JSON on stdout, which is the channel the runtime reads',
    runHookStdout(payload('git push', repo), home,
      '{"branch":"fix/orders","recorded":1,"duplicate":0}'),
    '{"systemMessage":');
}

process.stdout.write(`\n${passed} passing, ${failed} failing\n`);
process.exit(failed === 0 ? 0 : 1);
