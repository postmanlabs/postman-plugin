#!/usr/bin/env node

/**
 * PostToolUse fallback trigger for the workspace context log.
 *
 * A collection run parks an entry in a local buffer; a commit publishes the lot. The real trigger
 * is a post-commit git hook the CLI installs at bind time, because git runs that once, only when
 * the commit succeeded, in the repo that was committed to, with HEAD already advanced. This script
 * is the fallback for repos where that hook is absent or the user declined it, and nearly every
 * guard below exists only to make a Bash tool call behave like a commit event.
 *
 * The guards, in the order they run:
 *   1. The tool call must have succeeded. A commit rejected by a pre-commit hook must not publish
 *      the previous commit's work.
 *   2. The command must plausibly be a git commit. This is a cheap pre-filter so the hook does not
 *      shell out to git on every `ls`; it is NOT the real check, because a command string can lie
 *      (`git commit --dry-run`, `git log --grep "git commit"`, a heredoc message containing the
 *      phrase). Those are all caught by guard 4 instead, which is the honest one.
 *   3. The repo is resolved from the command's own `-C <dir>` when it has one, else from the
 *      directory the command ran in, so `git -C /other/repo commit` keys /other/repo's buffer.
 *   4. HEAD must have moved since the last publish for that repo. This is what actually
 *      distinguishes a commit from something that only looked like one.
 *
 * Failure is always one logged line and exit 0. A commit has already happened by the time this
 * runs, nothing here can undo it, and an agent must never be blocked by it.
 */

const { execFileSync } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),

  FLUSH_TIMEOUT_MS = 10000,
  STATE_DIR = path.join(os.homedir(), '.postman', 'context-log'),
  STATE_FILE = path.join(STATE_DIR, 'last-published.json'),

  // Printed instead of running the flush, so the guards can be tested without a git repo or a CLI.
  DRY_RUN = process.env.POSTMAN_CONTEXT_LOG_HOOK_DRY_RUN === '1';

/**
 * @param {String} message - one line, always
 * @returns {void}
 */
function log (message) {
  process.stderr.write(`postman context-log: ${message}\n`);
}

/**
 * @param {String} decision - "publish" or "skip"
 * @param {String} reason - why
 * @returns {void}
 */
function finish (decision, reason) {
  if (DRY_RUN) {
    process.stdout.write(`${decision}: ${reason}\n`);
  }

  process.exit(0);
}

/**
 * Read the hook payload from stdin. A payload that is not JSON is not an error worth shouting
 * about: the hook simply does nothing.
 *
 * @returns {Object} the parsed payload, or an empty object
 */
function readPayload () {
  try {
    return JSON.parse(fs.readFileSync(0, 'utf8'));
  }
  catch {
    return {};
  }
}

/**
 * Guard 2. A pre-filter only: it keeps the hook from shelling out to git on every tool call, and
 * deliberately does not try to decide whether a commit really happened.
 *
 * @param {String} command - the command the tool ran
 * @returns {Boolean} whether it is worth looking at the repo
 */
function looksLikeACommit (command) {
  if (typeof command !== 'string') {
    return false;
  }

  // Strip anything inside a heredoc body or a quoted string before matching, so a commit message
  // that contains the words "git commit" does not look like a second commit.
  const withoutHeredocs = command.replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?^\2$/gm, ' '),
    withoutQuoted = withoutHeredocs.replace(/'[^']*'/g, ' ').replace(/"[^"]*"/g, ' ');

  // A dry run exits 0 and creates nothing. HEAD would then still be the previous commit, so with
  // no publish recorded yet the HEAD-advanced guard would wave it through and publish early.
  if (/--dry-run\b/.test(withoutQuoted)) {
    return false;
  }

  return /(^|[\s;&|(])git\b/.test(withoutQuoted) && /\bcommit\b/.test(withoutQuoted);
}

/**
 * Guard 3. `git -C <dir>` moves git's working directory, so the repo the command touched is not
 * necessarily the directory the tool call ran in.
 *
 * @param {String} command - the command the tool ran
 * @param {String} cwd - the directory the tool call ran in
 * @returns {String} the directory to resolve the repo from
 */
function commandDirectory (command, cwd) {
  const match = /(?:^|\s)-C\s+("[^"]+"|'[^']+'|\S+)/.exec(command || '');

  if (!match) {
    return cwd;
  }

  const raw = match[1].replace(/^['"]|['"]$/g, '');

  return path.isAbsolute(raw) ? raw : path.resolve(cwd || process.cwd(), raw);
}

/**
 * @param {Array<String>} args - git arguments
 * @param {String} cwd - directory to run in
 * @returns {String|undefined} trimmed stdout, or undefined when git failed
 */
function git (args, cwd) {
  try {
    return execFileSync('git', args, { cwd: cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  }
  catch {
    return undefined;
  }
}

/**
 * @returns {Object} repo root to last published sha
 */
function readState () {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  }
  catch {
    return {};
  }
}

/**
 * @param {String} repoRoot - absolute repo root
 * @param {String} sha - the sha just published against
 * @returns {void}
 */
function writeState (repoRoot, sha) {
  try {
    const state = readState();

    state[repoRoot] = sha;
    fs.mkdirSync(STATE_DIR, { recursive: true, mode: 0o700 });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state), { mode: 0o600 });
  }
  catch (err) {
    log(`could not record the published commit: ${err.message}`);
  }
}

/**
 * @returns {void}
 */
function main () {
  const payload = readPayload(),
    command = payload?.tool_input?.command,
    exitCode = payload?.tool_response?.exit_code ?? payload?.tool_response?.exitCode ?? 0;

  if (exitCode !== 0) {
    return finish('skip', 'the command failed');
  }

  if (!looksLikeACommit(command)) {
    return finish('skip', 'not a git commit');
  }

  const cwd = commandDirectory(command, payload?.cwd || process.cwd()),
    repoRoot = git(['rev-parse', '--show-toplevel'], cwd);

  if (!repoRoot) {
    return finish('skip', 'not inside a git repository');
  }

  const head = git(['rev-parse', 'HEAD'], repoRoot);

  if (!head) {
    return finish('skip', 'no commit on HEAD');
  }

  if (readState()[repoRoot] === head) {
    return finish('skip', 'HEAD has not advanced since the last publish');
  }

  if (DRY_RUN) {
    // Recorded here too, so the HEAD-advanced guard is exercisable without a Postman install.
    writeState(repoRoot, head);

    return finish('publish', `${repoRoot} at ${head}`);
  }

  try {
    execFileSync('postman', ['workspace', 'record-runs'], {
      cwd: repoRoot,
      timeout: FLUSH_TIMEOUT_MS,
      stdio: ['ignore', 'ignore', 'ignore']
    });
    writeState(repoRoot, head);
  }
  catch (err) {
    // Includes the CLI not being installed at all, which is the expected state until it ships.
    log(`could not publish the context log: ${err.message}`);
  }

  return process.exit(0);
}

main();
