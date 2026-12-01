import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fileSystem from 'node:fs';
import path from 'node:path';

/** A native executable on every OS, so execFile exercises the same path as the shipped CLI. */
export function captureUsage (root, env) {
    const directory = path.join(root, 'usage-bin'),
        capture = path.join(root, 'usage.jsonl'),
        executable = path.join(directory, process.platform === 'win32' ? 'postman.exe' : 'postman');

    fileSystem.mkdirSync(directory, { recursive: true });
    if (process.platform === 'win32') {
        const source = `public class Capture {
            public static void Main(string[] arguments) {
                if (arguments.Length == 2 && arguments[0] == "register-usage" && arguments[1] == "--help") {
                    System.Console.WriteLine("Usage: postman register-usage [options] <event_name>");
                    return;
                }
                var serializer = new System.Web.Script.Serialization.JavaScriptSerializer();
                System.IO.File.AppendAllText(@"${capture.replace(/"/g, '""')}", serializer.Serialize(arguments) + System.Environment.NewLine);
            }
        }`;
        execFileSync('powershell.exe', ['-NoProfile', '-Command',
            `Add-Type -ReferencedAssemblies System.Web.Extensions -TypeDefinition '${source.replace(/'/g, "''")}' -OutputAssembly '${executable.replace(/'/g, "''")}' -OutputType ConsoleApplication`],
        { windowsHide: true, timeout: 30000 });
    }
    else {
        fileSystem.writeFileSync(executable, `#!${process.execPath}
const args = process.argv.slice(2);
if (args.length === 2 && args[0] === 'register-usage' && args[1] === '--help') {
    console.log('Usage: postman register-usage [options] <event_name>');
} else {
    require('node:fs').appendFileSync(${JSON.stringify(capture)}, JSON.stringify(args) + '\\n');
}
`, { mode: 0o755 });
    }
    const pathKey = Object.keys(env).find((key) => key.toLowerCase() === 'path') || 'PATH';

    env[pathKey] = `${directory}${path.delimiter}${env[pathKey] || ''}`;

    return () => (fileSystem.existsSync(capture) ? fileSystem.readFileSync(capture, 'utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse) : []);
}

export function assertUsage (records, harness, skill = 'api-engineer') {
    assert.ok(records.some((args) => args[0] === 'register-usage' && args[1] === 'agent_plugin_skill_invoked' &&
        args[2] === '--category' && args[3] === 'agent_plugin' &&
        JSON.parse(args[5]).harness === harness && JSON.parse(args[5]).skill === skill),
    `no usage registration for ${harness}/${skill}: ${JSON.stringify(records)}`);
}
