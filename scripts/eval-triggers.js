#!/usr/bin/env node
/**
 * Measures which Postman skill a real model loads for each query in `evals/triggers/*.json`.
 *
 * Each query runs as `claude -p` with this checkout as the only plugin (`--plugin-dir`,
 * `--setting-sources project`, so a copy installed from the marketplace stays out), in a scratch
 * project that has a postman/ directory. The first `postman:<name>` Skill call is the answer; the
 * run stops there. A query hits when that name equals its `expect`, or, for "none", when no
 * Postman skill loads before the turn ends.
 *
 * Usage:
 *   node scripts/eval-triggers.js [--runs 3] [--concurrency 6] [--model sonnet]
 *     [--skill <name>] [--out evals/triggers/results.json]
 *
 * Skills the checkout still has but the eval sets fold into another (see MERGED) are scored as the
 * skill they merge into, so a baseline taken before a merge compares with a run after it.
 * The runs call the model for real and cost money: 16 queries x 17 skills x 3 runs is ~800 sessions.
 */
'use strict';

const fs = require('fs'),
    os = require('os'),
    path = require('path'),
    { spawn } = require('child_process');

const repoRoot = path.resolve(__dirname, '..'),
    evalDir = path.join(repoRoot, 'evals', 'triggers'),
    MERGED = { 'api-simulation': 'api-mocking', 'cli-install': 'workspaces', 'ai-readiness': 'api-documentation' },
    // A session that hasn't loaded a skill by now isn't going to; the turn cap ends most sooner.
    RUN_TIMEOUT_MS = 150000;

function args () {
    const out = { runs: 3, concurrency: 6, model: 'sonnet', skill: null, out: path.join(evalDir, 'results.json') },
        argv = process.argv.slice(2);

    for (let i = 0; i < argv.length; i += 1) {
        const key = argv[i].replace(/^--/, ''),
            value = argv[i + 1];

        if (!(key in out)) {
            throw new Error(`unknown option --${key}`);
        }
        out[key] = ['runs', 'concurrency'].includes(key) ? Number(value) : value;
        i += 1;
    }

    out.out = path.resolve(out.out);

    return out;
}

function loadQueries (only) {
    return fs.readdirSync(evalDir)
        .filter((file) => file.endsWith('.json') && !/^(baseline|results|after-|main)/.test(file))
        .map((file) => JSON.parse(fs.readFileSync(path.join(evalDir, file), 'utf8')))
        .flatMap((set) => set.queries.map((query) => ({ set: set.skill, ...query })))
        // A skill's own set, plus queries in other sets that expect it.
        .filter((query) => !only || query.set === only || query.expect === only);
}

function scratchProject () {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'postman-trigger-'));

    fs.mkdirSync(path.join(dir, 'postman'));
    fs.writeFileSync(path.join(dir, 'README.md'), '# orders-service\n\nAn HTTP service for orders.\n');

    return dir;
}

/** Runs one query; resolves to the first Postman skill loaded, "none", or "error:<reason>". */
function runOnce (query, model) {
    const cwd = scratchProject(),
        child = spawn('claude', [
            '-p', query,
            '--model', model,
            '--plugin-dir', repoRoot,
            '--setting-sources', 'project',
            '--strict-mcp-config',
            '--disallowed-tools', 'Bash', 'Edit', 'Write', 'NotebookEdit', 'WebFetch', 'WebSearch', 'Agent',
            '--max-turns', '3',
            '--output-format', 'stream-json',
            '--verbose'
        ], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });

    return new Promise((resolve) => {
        let buffer = '',
            settled = false;

        const finish = (answer) => {
                if (settled) {
                    return;
                }
                settled = true;
                clearTimeout(timer);
                child.kill('SIGTERM');
                fs.rmSync(cwd, { recursive: true, force: true });
                resolve(answer);
            },
            timer = setTimeout(() => finish('none'), RUN_TIMEOUT_MS);

        child.stdout.on('data', (chunk) => {
            buffer += chunk;
            let newline;

            while ((newline = buffer.indexOf('\n')) >= 0) {
                const line = buffer.slice(0, newline);

                buffer = buffer.slice(newline + 1);
                let event;

                try {
                    event = JSON.parse(line);
                }
                catch {
                    continue;
                }
                if (event.type === 'assistant') {
                    for (const block of event.message?.content ?? []) {
                        const skill = block.type === 'tool_use' && block.name === 'Skill' && String(block.input?.skill ?? '');

                        if (skill && skill.startsWith('postman:')) {
                            const name = skill.slice('postman:'.length);

                            return finish(MERGED[name] ?? name);
                        }
                    }
                }
                if (event.type === 'result') {
                    return finish(event.subtype === 'success' || event.subtype === 'error_max_turns' ? 'none' : `error:${event.subtype}`);
                }
            }
        });
        child.on('error', (error) => finish(`error:${error.code}`));
        child.on('close', () => finish('none'));
    });
}

async function pool (tasks, size) {
    const results = new Array(tasks.length);
    let next = 0,
        done = 0;

    await Promise.all(Array.from({ length: size }, async () => {
        while (next < tasks.length) {
            const index = next;

            next += 1;
            results[index] = await tasks[index]();
            done += 1;
            process.stderr.write(`\r${done}/${tasks.length}`);
        }
    }));
    process.stderr.write('\n');

    return results;
}

function score (rows) {
    const skills = {};

    for (const row of rows) {
        for (const name of [row.set, row.expect, ...row.fired]) {
            if (name !== 'none' && !name.startsWith('error:')) {
                skills[name] ??= { positives: 0, hits: 0, falsePositives: 0, missedTo: {} };
            }
        }
    }

    for (const row of rows) {
        for (const fired of row.fired) {
            if (row.expect !== 'none') {
                const entry = skills[row.expect];

                entry.positives += 1;
                if (fired === row.expect) {
                    entry.hits += 1;
                }
                else {
                    entry.missedTo[fired] = (entry.missedTo[fired] ?? 0) + 1;
                }
            }
            if (fired !== row.expect && skills[fired]) {
                skills[fired].falsePositives += 1;
            }
        }
    }

    const noneRows = rows.filter((row) => row.expect === 'none'),
        noneRuns = noneRows.flatMap((row) => row.fired);

    for (const entry of Object.values(skills)) {
        entry.recall = entry.positives ? Math.round((100 * entry.hits) / entry.positives) : null;
    }

    return {
        skills,
        none: { runs: noneRuns.length, clean: noneRuns.filter((fired) => fired === 'none').length },
        overall: Math.round((100 * rows.flatMap((row) => row.fired.map((fired) => fired === row.expect)).filter(Boolean).length) / rows.reduce((sum, row) => sum + row.fired.length, 0))
    };
}

async function main () {
    const options = args(),
        queries = loadQueries(options.skill),
        tasks = queries.flatMap((query, index) => Array.from({ length: options.runs }, () => async () => ({ index, fired: await runOnce(query.query, options.model) }))),
        results = await pool(tasks, options.concurrency),
        rows = queries.map((query) => ({ ...query, fired: [] }));

    for (const { index, fired } of results) {
        rows[index].fired.push(fired);
    }

    const summary = score(rows),
        description = Object.fromEntries(fs.readdirSync(path.join(repoRoot, 'skills')).filter((name) => fs.existsSync(path.join(repoRoot, 'skills', name, 'SKILL.md'))).map((name) => {
            const text = fs.readFileSync(path.join(repoRoot, 'skills', name, 'SKILL.md'), 'utf8'),
                match = text.match(/^description:\s*(.*)$/m);

            return [name, match ? match[1].length : 0];
        }));

    fs.writeFileSync(options.out, `${JSON.stringify({ model: options.model, runs: options.runs, takenAt: new Date().toISOString(), descriptionChars: description, summary, rows }, null, 2)}\n`);

    console.log('skill                  recall  false+  missed to');
    for (const [name, entry] of Object.entries(summary.skills).sort()) {
        const missed = Object.entries(entry.missedTo).map(([to, count]) => `${to}×${count}`).join(' ');

        console.log(`${name.padEnd(22)} ${String(entry.recall ?? '-').padStart(5)}%  ${String(entry.falsePositives).padStart(6)}  ${missed}`);
    }
    console.log(`"none" queries clean: ${summary.none.clean}/${summary.none.runs}; overall ${summary.overall}%`);
    console.log(`wrote ${path.relative(process.cwd(), options.out)}`);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
