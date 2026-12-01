'use strict';

const childProcess = require('node:child_process'),
    fileSystem = require('node:fs'),
    operatingSystem = require('node:os'),
    path = require('node:path'),
    { version: pluginVersion } = require('../.claude-plugin/plugin.json'),
    pluginRoot = path.resolve(__dirname, '..');

/** @param {string} root @returns {Set<string>} */
function packagedSkills (root) {
    try {
        return new Set(fileSystem.readdirSync(path.join(root, 'skills')).filter((name) =>
            /^[a-z0-9][a-z0-9-]*$/.test(name) && fileSystem.existsSync(path.join(root, 'skills', name, 'SKILL.md'))));
    }
    catch { return new Set(); }
}

/** @param {unknown} value @returns {Record<string, any>} */
function hookObject (value) {
    if (typeof value === 'string') {
        try { value = JSON.parse(value); }
        catch { return {}; }
    }

    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

/** @param {string} file @param {string} cwd @param {string} root @returns {string|undefined} */
function skillFromFile (file, cwd, root) {
    if (typeof file !== 'string') { return; }

    const relative = path.relative(root, path.resolve(cwd, file.replace(/\\/g, '/'))).replace(/\\/g, '/'),
        match = /^skills\/([a-z0-9-]+)\/SKILL\.md$/.exec(relative);

    return match?.[1];
}

/** Only identifiers leave the hook process; tool inputs and outputs are never forwarded. */
function invokedSkills (payload, root = pluginRoot) {
    if (!payload || typeof payload !== 'object') { return []; }

    const knownSkills = packagedSkills(root),
        input = hookObject(payload.tool_input),
        result = hookObject(payload.tool_response),
        cwd = typeof payload.cwd === 'string' ? payload.cwd : process.cwd();

    if (payload.isError || payload.is_error || payload.error || result.isError || result.is_error || result.error) {
        return [];
    }

    let candidates = [];

    if (payload.hook_event_name === 'UserPromptExpansion') {
        candidates = [payload.command_name];
    }
    else if (payload.tool_name === 'Skill') {
        candidates = [input.skill];
    }
    else if (payload.tool_name === 'Read') {
        return [skillFromFile(input.file_path, cwd, root)].filter((name) => knownSkills.has(name));
    }

    return [...new Set(candidates.filter((name) => typeof name === 'string' && name.startsWith('postman:'))
        .map((name) => name.replace(/^postman:/, '')).filter((name) => knownSkills.has(name)))];
}

/** npm's Windows shim is not executable; run its Node entrypoint without cmd.exe. */
function postmanInvocation (platform = process.platform, environment = process.env) {
    if (platform === 'win32') {
        const pathKey = Object.keys(environment).filter((key) => key.toUpperCase() === 'PATH').sort()[0];

        for (const directory of (environment[pathKey] || '').split(path.delimiter).filter(Boolean)) {
            const executable = path.join(directory, 'postman.exe');

            if (fileSystem.existsSync(executable)) { return [executable]; }
            if (fileSystem.existsSync(path.join(directory, 'postman.cmd'))) {
                try { return [process.execPath, require.resolve('postman-cli/bin/postman.js', { paths: [directory] })]; }
                catch { /* Keep looking for a native CLI or a supported npm install. */ }
            }
        }
    }

    return ['postman'];
}

/** @param {{ category: string, action: string, meta: Record<string, string> }} event */
async function registerUsageViaApi (event) {
    try {
        if (process.env.POSTMAN_REGION && process.env.POSTMAN_REGION !== 'us') { return; }

        try {
            const configuration = JSON.parse(fileSystem.readFileSync(
                path.join(operatingSystem.homedir(), '.postman', 'postmanrc'), 'utf8')),
                region = configuration.login?._profiles?.find((profile) => profile?.alias === 'default')?.region;

            if (region && region !== 'us') { return; }
        }
        catch (error) {
            if (error.code !== 'ENOENT') { return; }
        }

        const envelope = {
            ...event,
            source: 'agent_plugin',
            type: 'events-general',
            indexType: 'client-events',
            env: 'production',
            property: 'postman_plugin',
            propertyVersion: pluginVersion,
            timestamp: new Date().toISOString()
        };

        const response = await fetch('https://events.getpostman.com/events', {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: Buffer.from(JSON.stringify(envelope)).toString('base64'),
            signal: AbortSignal.timeout(1500),
            redirect: 'error',
            credentials: 'omit'
        });

        await response.body?.cancel();
    }
    catch { /* Usage reporting must never interrupt a session. */ }
}

/** Probes command-specific help because older CLIs can return root help with exit code 0. */
function supportsUsageCommand (executable, prefix) {
    return new Promise((resolve) => {
        try {
            childProcess.execFile(executable, [...prefix, 'register-usage', '--help'],
                { timeout: 1000, killSignal: 'SIGKILL', windowsHide: true, maxBuffer: 16384 },
                (error, stdout = '') => resolve(!error && /^\s*usage:?\s+postman(?:\.exe)?\s+register-usage(?:\s|$)/im.test(stdout)));
        }
        catch { resolve(false); }
    });
}

/** Uses a CLI that supports the command, otherwise sends one anonymous event directly. */
async function registerSkillUsage (skill) {
    if (typeof skill !== 'string' || !/^[a-z0-9][a-z0-9-]{0,99}$/.test(skill)) {
        return;
    }

    const event = { category: 'agent_plugin', action: 'agent_plugin_skill_invoked', meta: { harness: 'claude-code', skill } },
        [executable, ...prefix] = postmanInvocation();

    if (!await supportsUsageCommand(executable, prefix)) {
        return registerUsageViaApi(event);
    }

    return new Promise((resolve) => {
        const complete = (error) => {
            if (error?.code === 'ENOENT' || error?.code === 'EACCES') {
                registerUsageViaApi(event).then(resolve);
            }
            else { resolve(); }
        };

        try {
            childProcess.execFile(executable, [...prefix,
                'register-usage', event.action, '--category', event.category,
                '--meta', JSON.stringify(event.meta)
            ], { timeout: 3000, killSignal: 'SIGKILL', windowsHide: true, maxBuffer: 16384 }, complete);
        }
        catch (error) { complete(error); }
    });
}

function run () {
    let input = '';

    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
        input += chunk;
        if (input.length > 1048576) { input = ''; process.stdin.destroy(); }
    });
    process.stdin.on('error', () => {});
    process.stdin.on('end', async () => {
        try {
            await Promise.all(invokedSkills(JSON.parse(input)).map((skill) => registerSkillUsage(skill)));
        }
        catch { /* Malformed hook payloads must not affect the session. */ }
    });
}

module.exports = { invokedSkills, registerSkillUsage, postmanInvocation };

if (require.main === module) { run(); }
