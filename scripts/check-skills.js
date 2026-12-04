#!/usr/bin/env node
/**
 * Checks every skill against the house rules in CONTRIBUTING.md's "Writing a skill".
 *
 * The descriptions of every skill sit in every session on every route, and Codex gives the whole
 * list a budget (8,000 characters by default), so their length is a shared cost. The rest keeps
 * each skill in the shape agents read reliably: a short body, references one level deep that
 * resolve, a contents list in a long reference, and no CLI version that will go stale.
 *
 * Exits 1 and lists every violation. CI's `skills` job runs it.
 */
'use strict';

const fs = require('fs'),
    path = require('path');

const repoRoot = path.resolve(__dirname, '..'),
    skillsDir = path.join(repoRoot, 'skills'),
    DESCRIPTION_MAX = 350,
    // The merged mock skill carries two distinct triggers (a stand-in for someone else, and running
    // your own code against the services it calls), so it gets more room than a one-trigger leaf.
    DESCRIPTION_MAX_FOR = { 'api-mocking': 450, 'api-engineer': 450 },
    DESCRIPTION_TOTAL_MAX = 6000,
    BODY_MAX_LINES = 150,
    TOC_AFTER_LINES = 100,
    // A reference may link these from another reference: shared prerequisites every task file needs.
    SHARED_REFERENCES = new Set(['postman-mcp-server/reference/setup.md']),
    // `CLI x.y` where an older CLI really behaves differently and the skill owns that note.
    VERSION_ALLOWED = new Set([]);

const problems = [],
    report = (file, message) => problems.push(`${path.relative(repoRoot, file)}: ${message}`);

function frontmatter (text) {
    const match = text.match(/^---\n([\s\S]*?)\n---\n/);

    if (!match) {
        return null;
    }

    return Object.fromEntries(match[1].split('\n').map((line) => line.match(/^([a-z-]+):\s*(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]));
}

function markdownFiles (dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);

        if (entry.isDirectory()) {
            return markdownFiles(full);
        }

        return entry.name.endsWith('.md') ? [full] : [];
    });
}

/** Relative link targets in a markdown file, without anchors; code spans and fences are skipped. */
function links (text) {
    const prose = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');

    return [...prose.matchAll(/\]\(([^)\s]+)\)/g)]
        .map((m) => m[1])
        .filter((target) => !/^(https?:|mailto:|#)/.test(target))
        .map((target) => target.split('#')[0]);
}

function hasContents (lines) {
    const head = lines.slice(0, 25).join('\n');

    return /^#+\s*(contents|table of contents|on this page)/im.test(head) || (head.match(/\]\(#/g) ?? []).length >= 3;
}

let total = 0;

for (const name of fs.readdirSync(skillsDir).filter((entry) => fs.statSync(path.join(skillsDir, entry)).isDirectory()).sort()) {
    const dir = path.join(skillsDir, name),
        skillFile = path.join(dir, 'SKILL.md'),
        text = fs.readFileSync(skillFile, 'utf8'),
        meta = frontmatter(text) ?? {},
        description = meta.description ?? '',
        limit = DESCRIPTION_MAX_FOR[name] ?? DESCRIPTION_MAX,
        body = text.replace(/^---\n[\s\S]*?\n---\n/, '');

    total += description.length;

    if (meta.name !== name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) {
        report(skillFile, `name "${meta.name}" must equal the directory name and be lowercase words joined by single hyphens`);
    }
    if (description.length > limit) {
        report(skillFile, `description is ${description.length} characters; the limit is ${limit}`);
    }
    if (/\byou(r|rs|rself)?\b/i.test(description)) {
        report(skillFile, 'description speaks to "you"; descriptions are third person');
    }
    if (!/^Use when\b/.test(description)) {
        report(skillFile, 'description starts with something other than "Use when"');
    }
    if (body.split('\n').length > BODY_MAX_LINES) {
        report(skillFile, `body is ${body.split('\n').length} lines; the limit is ${BODY_MAX_LINES}`);
    }
    if (!/^## Verification\b/m.test(body)) {
        report(skillFile, 'has no "## Verification" section');
    }

    for (const file of markdownFiles(dir)) {
        const content = fs.readFileSync(file, 'utf8'),
            lines = content.split('\n'),
            isReference = file !== skillFile,
            relative = path.relative(skillsDir, file);

        for (const target of links(content)) {
            const resolved = path.resolve(path.dirname(file), target);

            if (!fs.existsSync(resolved)) {
                report(file, `link ${target} does not resolve`);
            }
            else if (isReference && resolved.startsWith(dir + path.sep) && resolved.endsWith('.md') && resolved !== skillFile
                && !SHARED_REFERENCES.has(path.relative(skillsDir, resolved))) {
                report(file, `links another reference (${target}); references stay one level deep from SKILL.md`);
            }
        }
        if (isReference && lines.length > TOC_AFTER_LINES && !hasContents(lines)) {
            report(file, `is ${lines.length} lines with no contents list at the top`);
        }
        if (isReference && /^---\n[\s\S]*?^description:/m.test(content.slice(0, 400))) {
            report(file, 'carries description frontmatter; only SKILL.md has one');
        }
        if (!VERSION_ALLOWED.has(relative)) {
            for (const match of content.matchAll(/\bCLI (?:v)?\d+\.\d+(?:\.\d+)?|\b\d+\.\d+\.\d+ or later\b/g)) {
                report(file, `names a CLI version ("${match[0]}"); state the behavior and point at --version or -h`);
            }
        }
    }
}

if (total > DESCRIPTION_TOTAL_MAX) {
    problems.push(`skills/: descriptions total ${total} characters; the budget is ${DESCRIPTION_TOTAL_MAX}`);
}

if (problems.length) {
    console.error(problems.join('\n'));
    console.error(`\n${problems.length} problem(s). The rules are in CONTRIBUTING.md's "Writing a skill".`);
    process.exit(1);
}

console.log(`skills pass the house rules (descriptions total ${total} characters)`);
