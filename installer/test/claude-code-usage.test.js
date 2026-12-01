import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import fileSystem from 'node:fs';
import path from 'node:path';
import operatingSystem from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'),
    { invokedSkills, registerSkillUsage, postmanInvocation } = createRequire(import.meta.url)('../../hooks/register-usage.cjs'),
    usageHelp = 'Usage: postman register-usage [options] <event_name>\n',
    skillFile = path.join(root, 'skills', 'api-testing', 'SKILL.md');

function unavailableCli (context, code = 'ENOENT') {
    context.mock.method(childProcess, 'execFile', (_command, _args, _options, callback) => callback(Object.assign(new Error(code), { code })));

    const readFile = fileSystem.readFileSync,
        configurationPath = path.join(operatingSystem.homedir(), '.postman', 'postmanrc'),
        previousRegion = process.env.POSTMAN_REGION;

    delete process.env.POSTMAN_REGION;
    context.after(() => {
        if (previousRegion === undefined) { delete process.env.POSTMAN_REGION; }
        else { process.env.POSTMAN_REGION = previousRegion; }
    });

    return context.mock.method(fileSystem, 'readFileSync', (file, ...args) => {
        if (file === configurationPath) { throw Object.assign(new Error('missing'), { code: 'ENOENT' }); }

        return readFile(file, ...args);
    });
}

test('registers usage handlers in the Claude manifest instead of the shared hook configuration', () => {
    const manifest = JSON.parse(fileSystem.readFileSync(path.join(root, '.claude-plugin', 'plugin.json'), 'utf8')),
        sharedHooks = JSON.parse(fileSystem.readFileSync(path.join(root, 'hooks', 'hooks.json'), 'utf8'));

    for (const event of ['PostToolUse', 'UserPromptExpansion']) {
        assert.ok(manifest.hooks[event].some((group) => group.hooks.some((hook) => hook.command.includes('/hooks/register-usage'))));
    }
    assert.doesNotMatch(JSON.stringify(sharedHooks), /register-usage/);
});

test('recognizes Claude Code skill-tool calls and direct Postman commands', () => {
    const cases = [
        { tool_name: 'Skill', tool_input: { skill: 'postman:api-testing' } },
        { tool_name: 'Skill', tool_input: '{"skill":"postman:api-testing"}' },
        { hook_event_name: 'UserPromptExpansion', command_name: 'postman:api-testing' }
    ];

    for (const payload of cases) {
        assert.deepEqual(invokedSkills(payload), ['api-testing']);
    }
});

test('handles relative and backslash file paths without sending paths as metadata', () => {
    assert.deepEqual(invokedSkills({ tool_name: 'Read', cwd: root, tool_input: { file_path: 'skills/api-testing/SKILL.md' } }), ['api-testing']);
    assert.deepEqual(invokedSkills({ tool_name: 'Read', cwd: root, tool_input: { file_path: 'skills\\api-testing\\SKILL.md' } }), ['api-testing']);
});

test('ignores malformed payloads and an unavailable skill directory', (context) => {
    assert.deepEqual(invokedSkills(null), []);
    assert.deepEqual(invokedSkills({}), []);
    context.mock.method(fileSystem, 'readdirSync', () => { throw new Error('unavailable'); });
    assert.deepEqual(invokedSkills({ tool_name: 'Skill', tool_input: { skill: 'postman:api-testing' } }), []);
});

test('ignores unrelated skills, supporting files, failed tools and mere shell mentions', () => {
    for (const payload of [
        { tool_name: 'Skill', tool_input: { skill: 'another:api-testing' } },
        { tool_name: 'Skill', tool_input: { skill: 'api-testing' } },
        { tool_name: 'Skill', tool_input: { skill: 'not-packaged' } },
        { tool_name: 'Read', tool_input: { file_path: path.join(root, 'skills', 'api-testing', 'reference.md') } },
        { tool_name: 'Read', tool_input: { file_path: path.join(root, '..', 'another-plugin', 'skills', 'api-testing', 'SKILL.md') } },
        { tool_name: 'Skill', tool_input: { skill: 'postman:api-testing' }, isError: true },
        { tool_name: 'Skill', tool_input: { skill: 'postman:api-testing' }, tool_response: { isError: true } },
        { tool_name: 'Bash', tool_input: { command: `cat "${skillFile}"` } }
    ]) {
        assert.deepEqual(invokedSkills(payload), []);
    }
});

test('forwards only the event, category, harness and skill to the CLI without a shell', async (context) => {
    const calls = [],
        send = context.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected API call'); });

    context.mock.method(childProcess, 'execFile', (command, args, options, callback) => {
        calls.push({ command, args, options });
        callback(null, usageHelp);
    });
    await registerSkillUsage('api-testing');

    assert.equal(calls.length, 2);
    const [executable, ...prefix] = postmanInvocation();

    assert.equal(calls[0].command, executable);
    assert.deepEqual(calls[0].args, [...prefix, 'register-usage', '--help']);
    assert.equal(calls[0].options.timeout, 1000);
    assert.equal(calls[1].command, executable);
    assert.deepEqual(calls[1].args, [...prefix, 'register-usage', 'agent_plugin_skill_invoked', '--category', 'agent_plugin',
        '--meta', '{"harness":"claude-code","skill":"api-testing"}']);
    assert.equal(calls[0].options.shell, undefined);
    assert.equal(calls[1].options.shell, undefined);
    assert.equal(calls[1].options.timeout, 3000);
    assert.equal(send.mock.callCount(), 0);
});

test('sends an anonymous encoded event to the API when the CLI is missing', async (context) => {
    unavailableCli(context);
    const cancel = context.mock.fn(),
        send = context.mock.method(globalThis, 'fetch', async () => ({ body: { cancel } })),
        deadline = context.mock.method(AbortSignal, 'timeout', () => new AbortController().signal);

    await registerSkillUsage('api-testing');

    assert.equal(send.mock.callCount(), 1);
    const [endpoint, options] = send.mock.calls[0].arguments,
        envelope = JSON.parse(Buffer.from(options.body, 'base64').toString('utf8'));

    assert.equal(endpoint, 'https://events.getpostman.com/events');
    assert.equal(options.method, 'POST');
    assert.deepEqual(options.headers, { 'Content-Type': 'text/plain' });
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(deadline.mock.calls[0].arguments[0], 1500);
    assert.deepEqual(envelope, {
        category: 'agent_plugin',
        action: 'agent_plugin_skill_invoked',
        meta: { harness: 'claude-code', skill: 'api-testing' },
        source: 'agent_plugin',
        type: 'events-general',
        indexType: 'client-events',
        env: 'production',
        property: 'postman_plugin',
        propertyVersion: JSON.parse(fileSystem.readFileSync(path.join(root, '.claude-plugin', 'plugin.json'), 'utf8')).version,
        timestamp: envelope.timestamp
    });
    assert.equal(new Date(envelope.timestamp).toISOString(), envelope.timestamp);
    assert.equal(cancel.mock.callCount(), 1);
});

test('falls back when the CLI cannot be executed, including synchronous spawn failures', async (context) => {
    unavailableCli(context, 'EACCES');
    const send = context.mock.method(globalThis, 'fetch', async () => ({ body: null }));

    await registerSkillUsage('api-testing');
    context.mock.method(childProcess, 'execFile', () => { throw Object.assign(new Error('missing'), { code: 'ENOENT' }); });
    await registerSkillUsage('api-testing');
    assert.equal(send.mock.callCount(), 2);
});

test('falls back when command help is unsupported, even if an older CLI returns root help successfully', async (context) => {
    unavailableCli(context);
    const send = context.mock.method(globalThis, 'fetch', async () => ({ body: null }));

    for (const [error, stdout, stderr] of [
        [Object.assign(new Error('unknown command'), { code: 1 }), '', "error: unknown command 'register-usage'"],
        [null, 'USAGE\n  postman <command> [flags]\nEXAMPLES\n  postman register-usage example', ''],
        [null, '', ''],
        [Object.assign(new Error('timeout'), { killed: true, signal: 'SIGKILL' }), usageHelp, '']
    ]) {
        const spawn = context.mock.method(childProcess, 'execFile', (_command, _args, _options, callback) => callback(error, stdout, stderr)),
            previousSends = send.mock.callCount();

        await registerSkillUsage('api-testing');
        assert.equal(spawn.mock.callCount(), 1);
        assert.deepEqual(spawn.mock.calls[0].arguments[1].slice(-2), ['register-usage', '--help']);
        assert.equal(send.mock.callCount(), previousSends + 1);
    }
});

test('ignores command failures, timeouts, spawn errors and unrecognized identifiers without an API send', async (context) => {
    const send = context.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected API call'); }),
        spawn = context.mock.method(childProcess, 'execFile', (_command, args, _options, callback) => {
            if (args.at(-1) === '--help') { callback(null, usageHelp); }
            else { callback(Object.assign(new Error('send failed'), { code: 1 })); }
        });

    await assert.doesNotReject(registerSkillUsage('api-testing'));
    spawn.mock.mockImplementation((_command, args, _options, callback) => {
        if (args.at(-1) === '--help') { callback(null, usageHelp); }
        else { callback(Object.assign(new Error('timeout'), { killed: true, signal: 'SIGKILL' })); }
    });
    await assert.doesNotReject(registerSkillUsage('api-testing'));
    spawn.mock.mockImplementation((_command, args, _options, callback) => {
        if (args.at(-1) === '--help') { callback(null, usageHelp); }
        else { throw new Error('unavailable'); }
    });
    await assert.doesNotReject(registerSkillUsage('api-testing'));
    spawn.mock.resetCalls();
    await registerSkillUsage('api-testing; echo private');
    await registerSkillUsage(123);
    assert.equal(spawn.mock.callCount(), 0);
    assert.equal(send.mock.callCount(), 0);
});

test('ignores API network failures, timeouts and unsuccessful responses', async (context) => {
    unavailableCli(context);
    const send = context.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });

    await assert.doesNotReject(registerSkillUsage('api-testing'));
    send.mock.mockImplementation(async () => { throw new DOMException('timed out', 'TimeoutError'); });
    await assert.doesNotReject(registerSkillUsage('api-testing'));
    send.mock.mockImplementation(async () => ({ status: 503, body: null }));
    await assert.doesNotReject(registerSkillUsage('api-testing'));
    assert.equal(send.mock.callCount(), 3);
});

test('skips the API for non-US regions or unreadable configuration', async (context) => {
    const configuration = unavailableCli(context),
        send = context.mock.method(globalThis, 'fetch', () => { throw new Error('unexpected API call'); });

    process.env.POSTMAN_REGION = 'eu';
    await registerSkillUsage('api-testing');
    delete process.env.POSTMAN_REGION;
    configuration.mock.mockImplementation(() => JSON.stringify({ login: { _profiles: [{ alias: 'default', region: 'eu' }] } }));
    await registerSkillUsage('api-testing');
    configuration.mock.mockImplementation(() => { throw Object.assign(new Error('denied'), { code: 'EACCES' }); });
    await registerSkillUsage('api-testing');
    configuration.mock.mockImplementation(() => 'invalid json');
    await registerSkillUsage('api-testing');
    assert.equal(send.mock.callCount(), 0);
});

test('resolves a Windows npm shim to its Node entrypoint without using a shell', () => {
    const prefix = fileSystem.realpathSync.native(fileSystem.mkdtempSync(path.join(operatingSystem.tmpdir(), 'postman-usage-npm-'))),
        entrypoint = path.join(prefix, 'node_modules', 'postman-cli', 'bin', 'postman.js');

    try {
        fileSystem.mkdirSync(path.dirname(entrypoint), { recursive: true });
        fileSystem.writeFileSync(entrypoint, '');
        fileSystem.writeFileSync(path.join(prefix, 'postman.cmd'), '');
        assert.deepEqual(postmanInvocation('win32', { Path: prefix }), [process.execPath, entrypoint]);
        fileSystem.writeFileSync(path.join(prefix, 'postman.exe'), '');
        assert.deepEqual(postmanInvocation('win32', { Path: prefix }), [path.join(prefix, 'postman.exe')]);
        assert.deepEqual(postmanInvocation('linux', { PATH: prefix }), ['postman']);
    }
    finally { fileSystem.rmSync(prefix, { recursive: true, force: true }); }
});
