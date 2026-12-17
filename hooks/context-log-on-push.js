#!/usr/bin/env node

/**
 * Publishes the workspace context log when work is pushed to a git remote.
 *
 * A collection run parks an entry in a local buffer and this publishes the lot, so a run on a
 * branch that is never pushed costs the workspace nothing. Push rather than commit is deliberate:
 * a push is the point where work leaves the machine and becomes something a teammate or the next
 * session can see, and it survives the rebases and amends that rewrite commit shas underneath a
 * commit-time trigger.
 *
 * Git has no post-push hook - only pre-push, which runs before the push is known to have
 * succeeded - so a PostToolUse hook on the agent's own `git push` is the honest trigger: it fires
 * after the command, with its exit code in hand.
 *
 * The guards, in the order they run:
 *   1. The tool call must have succeeded, so a rejected push publishes nothing.
 *   2. The command must plausibly be a git push. This is a cheap pre-filter so the hook does not
 *      shell out to git on every `ls`; it is NOT the real check, because a command string can lie
 *      (`git push --dry-run`, `git log --grep "git push"`, a heredoc message containing the
 *      phrase). Those are caught by guards 2 and 4 instead.
 *   3. The repo is resolved from the command's own `-C <dir>` when it has one, else from the
 *      directory the command ran in, so `git -C /other/repo push` keys /other/repo's buffer.
 *   4. HEAD must have moved since the last publish for that repo, so pushing twice with nothing
 *      new in between does not republish.
 *
 * Failure is always one logged line and exit 0. The push has already happened by the time this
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
 * Tell the developer something, through the one channel they actually see.
 *
 * stderr from a hook that exits 0 reaches nobody: not the user, not Claude, only the debug log.
 * `systemMessage` on stdout is shown to the user, but only for a synchronous hook - for an async
 * one it is delivered to Claude on the next turn and the user never sees it. That is why this hook
 * is registered with `async: false`: publishing to a server as a side effect of a push has to be
 * visible at the moment it happens, and the flush is normally about a second.
 *
 * @param {String[]} messages - lines to show, already prefixed
 * @returns {void}
 */
function tell (messages) {
  if (!messages.length) {
    return;
  }

  process.stdout.write(`${JSON.stringify({ systemMessage: messages.join('\n') })}\n`);
}

/**
 * The flush report out of the CLI's `--json` stdout, or null when there is none to read.
 *
 * Sliced from the first brace to the last rather than parsed whole: the CLI prints an upgrade
 * notice of its own from time to time, and a banner landing on stdout must not turn a successful
 * publish into a parse error.
 *
 * @param {String} output - the CLI's stdout
 * @returns {Object|null}
 */
function parseReport (output) {
  const text = String(output || ''),
    start = text.indexOf('{'),
    end = text.lastIndexOf('}');

  if (start === -1 || end <= start) {
    return null;
  }

  try {
    return JSON.parse(text.slice(start, end + 1));
  }
  catch (err) {
    return null;
  }
}

/**
 * Say what the flush did, and say nothing when it did nothing.
 *
 * Publishing to a server is a side effect of a command whose intent was to push code, so the one
 * thing it must not be is silent. It must also not be chatty, or it becomes noise on every push
 * and stops being read: a push with nothing parked says nothing at all.
 *
 * @param {String} output - the CLI's stdout
 * @returns {void}
 */
function reportFlush (output) {
  const report = parseReport(output);

  if (!report) {
    return [];
  }

  // An empty buffer is the common case on a push, and it is not news.
  if (report.skipped && report.skipped !== 'empty-buffer') {
    return [`postman context-log: held back ${report.bufferDepth || 0} collection run(s): ${report.skipped}`];
  }

  const published = (report.recorded || 0) + (report.duplicate || 0),
    dropped = (report.rejected || 0) + (report.clientErrors || 0),
    messages = [];

  if (published) {
    const where = report.branch ? ` from ${report.branch}` : '';

    messages.push(`postman context-log: published ${published} collection run(s)${where} ` +
      'to the workspace context log');
  }

  // Dropped entries are gone for good, so this is the one thing worth saying loudly.
  if (dropped) {
    messages.push(`postman context-log: ${dropped} collection run(s) were refused and dropped`);
  }

  return messages;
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
function looksLikeAPush (command) {
  if (typeof command !== 'string') {
    return false;
  }

  // Strip anything inside a heredoc body or a quoted string before matching, so a commit message
  // that contains the words "git push" does not look like a push.
  const withoutHeredocs = command.replace(/<<-?\s*(['"]?)(\w+)\1[\s\S]*?^\2$/gm, ' '),
    withoutQuoted = withoutHeredocs.replace(/'[^']*'/g, ' ').replace(/"[^"]*"/g, ' ');

  // A dry run exits 0 and pushes nothing, so without this the HEAD-advanced guard would wave it
  // through and publish work that is still only local.
  if (/--dry-run\b/.test(withoutQuoted)) {
    return false;
  }

  return /(^|[\s;&|(])git\b/.test(withoutQuoted) && /\bpush\b/.test(withoutQuoted);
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
    log(`could not record the published push: ${err.message}`);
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

  if (!looksLikeAPush(command)) {
    return finish('skip', 'not a git push');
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
    // `--json` rather than the human line: the counts are what the message is built from, and a
    // structured answer cannot be confused by an upgrade notice the CLI decides to print.
    const output = execFileSync('postman', ['workspace', 'record-runs', '--json'], {
      cwd: repoRoot,
      timeout: FLUSH_TIMEOUT_MS,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],

      // The CLI's own update check allows itself 30s and runs once an hour, which is longer than
      // this hook's whole budget: a cold run blew through FLUSH_TIMEOUT_MS and reported a failure
      // for a publish that was merely waiting on a version lookup. A push is the wrong moment to
      // find out about a new release, so the check is off for this child.
      env: Object.assign({}, process.env, { POSTMAN_CLI_SKIP_UPDATE_CHECK: '1' })
    });

    writeState(repoRoot, head);
    tell(reportFlush(output));
  }
  catch (err) {
    // Includes the CLI not being installed at all, which is the expected state until it ships.
    // stderr is piped now, so say what the CLI said rather than only that something failed.
    const detail = String(err && err.stderr || '').trim();

    tell([`postman context-log: could not publish the context log: ${detail || (err && err.message)}`]);
  }

  return process.exit(0);
}

main();
