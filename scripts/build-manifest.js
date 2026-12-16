#!/usr/bin/env node
/**
 * Generates `manifest.json` — the index `postman init` fetches.
 *
 * The Claude Code plugin and the Postman CLI install the same skill files. The
 * plugin gets them by cloning this repository; the CLI has no clone, so it needs
 * an index telling it which files exist, where they land in a user's repo, and
 * what they should hash to. This script derives that index from the files
 * themselves so the two can never disagree.
 *
 * It also copies `hooks/session-start-context.md`, the session-start note a
 * project without postman/ gets, to where the routes that never run `hooks/`
 * read it: `.kimi-plugin/session-start-context.md` for Kimi, which shows the
 * model no hook output, and `rules/GEMINI.md` for Antigravity, which has no
 * session-start hook and loads that file as an always-on rule. Kimi's
 * keeps the `postman:` names and says to drop the prefix where Kimi lists skills
 * bare; Antigravity's names skills bare.
 *
 * And it copies the skills, the session-start scripts and Copilot's hook config
 * into `agent-plugin/`, the Agent Plugins (agent-plugins.org) route. The spec
 * skips a skill whose files resolve outside the plugin root, so a symlink to
 * `skills/` would not do, and a Windows checkout turns one into a text file.
 * Claude Code installs `agent-plugin/` too, but implements no part of the spec:
 * it gets its own manifest in `agent-plugin/.claude-plugin/`, derived from the
 * root one, naming its MCP config and hook config in `com.anthropic.claude-code/`.
 * The `plugins` CLI that installs Kimi follows the same marketplace there, so
 * `agent-plugin/.kimi-plugin/` copies Kimi's manifest and mandate. Codex reads
 * `.agents/plugins/marketplace.json` first, generated to keep it on the root.
 *
 * Run `node scripts/build-manifest.js` after changing any skill or the mandate.
 * CI re-runs it with `--check` and fails if any of these files is stale — a wrong sha256
 * makes the CLI reject a legitimate skill, which is a confusing way to find out.
 */
'use strict';

const fs = require('fs'),
    path = require('path'),
    crypto = require('crypto');

const ROOT = path.join(__dirname, '..'),
    SKILLS_DIR = path.join(ROOT, 'skills'),
    PLUGIN_MANIFEST = path.join(ROOT, '.claude-plugin', 'plugin.json'),
    MANIFEST = path.join(ROOT, 'manifest.json'),
    MANDATE = path.join(ROOT, 'hooks', 'session-start-context.md'),
    KIMI_MANDATE = path.join(ROOT, '.kimi-plugin', 'session-start-context.md'),
    ANTIGRAVITY_MANDATE = path.join(ROOT, 'rules', 'GEMINI.md'),
    AGENT_PLUGIN = path.join(ROOT, 'agent-plugin'),
    // What agent-plugin/ copies from the root, so a file is generated if, and only if, it is under one of these.
    AGENT_PLUGIN_SKILLS = path.join(AGENT_PLUGIN, 'skills'),
    AGENT_PLUGIN_HOOKS = path.join(AGENT_PLUGIN, 'hooks'),
    AGENT_PLUGIN_HOOK_SCRIPTS = ['session-start', 'session-start.cmd', 'session-start-context.md', 'session-start-postman-dir.md'],
    // Copilot CLI reads an Agent Plugins plugin's hooks only from its namespace directory.
    COPILOT_DIR = path.join(AGENT_PLUGIN, 'com.github.copilot'),
    COPILOT_HOOKS = path.join(COPILOT_DIR, 'hooks', 'hooks.json'),
    // Claude Code reads its manifest only from .claude-plugin/plugin.json, so that one file can't live in its namespace directory.
    CLAUDE_MANIFEST_DIR = path.join(AGENT_PLUGIN, '.claude-plugin'),
    CLAUDE_MANIFEST = path.join(CLAUDE_MANIFEST_DIR, 'plugin.json'),
    CLAUDE_DIR = path.join(AGENT_PLUGIN, 'com.anthropic.claude-code'),
    CLAUDE_COMPONENTS = { mcpServers: './com.anthropic.claude-code/mcp.json', hooks: './com.anthropic.claude-code/hooks/hooks.json' },
    // The `plugins` CLI reads Kimi's manifest only from .kimi-plugin/ in the plugin directory the marketplace names.
    AGENT_PLUGIN_KIMI_DIR = path.join(AGENT_PLUGIN, '.kimi-plugin'),
    CLAUDE_MARKETPLACE = path.join(ROOT, '.claude-plugin', 'marketplace.json'),
    CODEX_MARKETPLACE = path.join(ROOT, '.agents', 'plugins', 'marketplace.json'),
    SCHEMA_VERSION = 1,

    // `postman init` writes AGENTS.md naming the manifest's first skill as the entry point.
    ENTRY_SKILL = 'api-engineer';

/**
 * Lists every file under a directory, depth first, as POSIX-relative paths.
 *
 * @param {string} dir - Directory to walk.
 * @param {string} [prefix] - Accumulated relative prefix.
 * @returns {string[]} Sorted relative paths.
 */
function walk (dir, prefix = '') {
    const out = [];

    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name;

        if (entry.isDirectory()) {
            out.push(...walk(path.join(dir, entry.name), rel));
        }
        else if (entry.isFile()) {
            out.push(rel);
        }
    }

    // Sorted so the manifest is stable across filesystems.
    return out.sort();
}

/**
 * @param {string} file - Absolute path.
 * @returns {string} Lowercase hex sha256 of the file's bytes.
 */
function sha256 (file) {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

/**
 * Reads `name` and `description` out of a SKILL.md YAML frontmatter block.
 *
 * Deliberately not a YAML parse: the frontmatter is two scalar fields written by
 * hand, and adding a dependency to this repository to read them would be the
 * only dependency it has.
 *
 * @param {string} file - Path to SKILL.md.
 * @returns {{name: string|null, description: string|null}} Parsed fields.
 */
function frontmatter (file) {
    const text = fs.readFileSync(file, 'utf8'),
        match = /^---\n([\s\S]*?)\n---/.exec(text);

    if (!match) {
        return { name: null, description: null };
    }

    const read = (key) => {
        const found = new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(match[1]);

        return found ? found[1].trim() : null;
    };

    return { name: read('name'), description: read('description') };
}

/**
 * Builds the manifest object from the files on disk.
 *
 * @returns {object} Manifest.
 */
function build () {
    const plugin = JSON.parse(fs.readFileSync(PLUGIN_MANIFEST, 'utf8')).name,
        skills = [];

    for (const skill of fs.readdirSync(SKILLS_DIR).sort()) {
        const dir = path.join(SKILLS_DIR, skill),
            entry = path.join(dir, 'SKILL.md');

        if (!fs.statSync(dir).isDirectory()) {
            continue;
        }

        // Dot-directories (e.g. skills/.quarantine/) are gitignored holding
        // pens, not skills - they have no SKILL.md of their own and must
        // never ship.
        if (skill.startsWith('.')) {
            continue;
        }

        if (!fs.existsSync(entry)) {
            throw new Error(`${skill}: no SKILL.md`);
        }

        const meta = frontmatter(entry);

        if (meta.name && meta.name !== skill) {
            throw new Error(`${skill}: frontmatter name "${meta.name}" does not match its directory`);
        }

        skills.push({
            name: skill,
            plugin,
            description: meta.description,

            // Files are listed with both ends of the copy: `source` is where
            // to fetch from (relative to this manifest, which is also the
            // Pages root), `target` is where it lands under the consuming
            // repo's `postman/skills/<name>/`.
            files: walk(dir).map((rel) => {
                const abs = path.join(dir, rel);

                return {
                    target: rel,
                    source: `skills/${skill}/${rel}`,
                    bytes: fs.statSync(abs).size,
                    sha256: sha256(abs)
                };
            })
        });
    }

    const entry = skills.findIndex((skill) => skill.name === ENTRY_SKILL);

    if (entry === -1) {
        throw new Error(`${ENTRY_SKILL}: no such skill, so \`postman init\` would route API work to ${skills[0]?.name}. If it was renamed, update ENTRY_SKILL in scripts/build-manifest.js`);
    }

    skills.unshift(...skills.splice(entry, 1));

    return { schemaVersion: SCHEMA_VERSION, skills };
}

/**
 * @returns {string} The shared mandate with `postman:<skill>` rewritten to `<skill>`.
 */
function bareMandate () {
    return fs.readFileSync(MANDATE, 'utf8').replace(/`postman:([a-z0-9-]+)`/g, '`$1`');
}

/**
 * @returns {string} The shared mandate, for Kimi Code 2.3.0 on, which lists plugin skills as `postman:<skill>`, and for
 * the releases before it, which list them bare.
 */
function kimiMandate () {
    const mandate = fs.readFileSync(MANDATE, 'utf8'),
        // A Windows checkout with core.autocrlf gives the mandate CRLF, and `--check` compares bytes.
        eol = mandate.includes('\r\n') ? '\r\n' : '\n';

    return `${mandate}If your skill listing names these skills without the \`postman:\` prefix, drop the prefix when you load one.${eol}`;
}

/**
 * @param {object} manifest - What build() returned.
 * @returns {Array<[string, Buffer, number]>} Each agent-plugin/ copy, its source's bytes and its source's mode.
 */
function agentPluginCopies (manifest) {
    const copy = (from, to) => [to, fs.readFileSync(from), fs.statSync(from).mode & 0o777];

    return [
        ...manifest.skills.flatMap((skill) => skill.files.map((file) => copy(path.join(ROOT, file.source), path.join(AGENT_PLUGIN_SKILLS, skill.name, file.target)))),
        ...AGENT_PLUGIN_HOOK_SCRIPTS.map((name) => copy(path.join(ROOT, 'hooks', name), path.join(AGENT_PLUGIN_HOOKS, name))),
        copy(path.join(ROOT, 'hooks', 'copilot-hooks.json'), COPILOT_HOOKS),
        copy(path.join(ROOT, 'mcp.claude-code.json'), path.join(AGENT_PLUGIN, CLAUDE_COMPONENTS.mcpServers)),
        copy(path.join(ROOT, 'hooks', 'hooks.json'), path.join(AGENT_PLUGIN, CLAUDE_COMPONENTS.hooks)),
        copy(path.join(ROOT, '.kimi-plugin', 'plugin.json'), path.join(AGENT_PLUGIN_KIMI_DIR, 'plugin.json'))
    ];
}

/**
 * @returns {Buffer} The repo root as Codex's only plugin, under the name Codex's plugin ID takes from the Claude marketplace.
 */
function codexMarketplace () {
    const { name, owner, plugins: [plugin] } = JSON.parse(fs.readFileSync(CLAUDE_MARKETPLACE, 'utf8'));

    return Buffer.from(JSON.stringify({ name, owner, plugins: [{ name: plugin.name, source: './', description: plugin.description }] }, null, 2) + '\n');
}

/**
 * @returns {Buffer} The root Claude Code manifest with its component paths pointed into agent-plugin/.
 */
function claudeManifest () {
    const manifest = fs.readFileSync(PLUGIN_MANIFEST, 'utf8'),
        eol = manifest.includes('\r\n') ? '\r\n' : '\n',
        json = JSON.stringify({ ...JSON.parse(manifest), ...CLAUDE_COMPONENTS }, null, 2);

    return Buffer.from(json.replace(/\n/g, eol) + eol);
}

/**
 * Removes the directories under `dir` that removing leftovers emptied, such as a removed skill's.
 *
 * @param {string} dir - Directory to prune below, never itself.
 */
function pruneEmptyDirs (dir) {
    if (!fs.existsSync(dir)) {
        return;
    }

    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const sub = path.join(dir, entry.name);

        if (entry.isDirectory()) {
            pruneEmptyDirs(sub);

            if (!fs.readdirSync(sub).length) {
                fs.rmdirSync(sub);
            }
        }
    }
}

/**
 * @param {string} file - Absolute path of a copy.
 * @param {number} mode - Its source's mode.
 * @returns {boolean} Whether the copy's executable bits differ from the source's. A Windows checkout, or one with
 * core.fileMode off, reports no bits at all, so there it cannot tell and says no.
 */
function modeDiffers (file, mode) {
    return process.platform !== 'win32' && (fs.statSync(file).mode & 0o111) !== (mode & 0o111);
}

/**
 * @param {string[]} generated - Absolute paths this run writes.
 * @returns {string[]} Files under agent-plugin/'s copied directories that nothing copies any more, such as a removed skill's.
 */
function leftovers (generated) {
    const keep = new Set(generated);

    return [AGENT_PLUGIN_SKILLS, AGENT_PLUGIN_HOOKS, COPILOT_DIR, CLAUDE_MANIFEST_DIR, CLAUDE_DIR, AGENT_PLUGIN_KIMI_DIR]
        .filter((dir) => fs.existsSync(dir))
        .flatMap((dir) => walk(dir).map((rel) => path.join(dir, rel)))
        .filter((file) => !keep.has(file));
}

const manifest = build(),
    copies = agentPluginCopies(manifest),
    outputs = [
        [MANIFEST, Buffer.from(JSON.stringify(manifest, null, 2) + '\n')],
        [KIMI_MANDATE, Buffer.from(kimiMandate())],
        [ANTIGRAVITY_MANDATE, Buffer.from(bareMandate())],
        [CLAUDE_MANIFEST, claudeManifest()],
        [path.join(AGENT_PLUGIN_KIMI_DIR, 'session-start-context.md'), Buffer.from(kimiMandate())],
        [CODEX_MARKETPLACE, codexMarketplace()],
        ...copies
    ],
    extra = leftovers(outputs.map(([file]) => file));

if (process.argv.includes('--check')) {
    const stale = outputs
        .filter(([file, content, mode]) => !fs.existsSync(file) || !fs.readFileSync(file).equals(content) || (mode !== undefined && modeDiffers(file, mode)))
        .map(([file]) => path.relative(ROOT, file))
        .concat(extra.map((file) => `${path.relative(ROOT, file)} (no longer generated)`));

    if (stale.length) {
        console.error(`Stale: ${stale.join(', ')}. Run \`node scripts/build-manifest.js\` and commit the result.`);
        process.exit(1);
    }

    console.log(`manifest.json, the mandate's copies and ${copies.length} agent-plugin/ copies are up to date.`);
}
else {
    for (const [file, content, mode] of outputs) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, content);

        // The hook runs session-start directly, so the copy keeps the source's executable bit.
        if (mode !== undefined) {
            fs.chmodSync(file, mode);
        }
    }

    for (const file of extra) {
        fs.rmSync(file);
    }

    pruneEmptyDirs(AGENT_PLUGIN);

    console.log(`Wrote manifest.json, the mandate's copies and ${copies.length} agent-plugin/ copies${extra.length ? `, and removed ${extra.length} stale ones` : ''}`);
}
