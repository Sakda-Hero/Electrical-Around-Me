// Start a pipeline command on Linux, macOS and Windows alike.
// On Windows `claude` and `npm` are .cmd files, which need a shell, and the shell splits unquoted
// arguments at spaces. So arguments are quoted there, and long prompts go over stdin instead of argv.
import {spawn, type SpawnOptions, type ChildProcess} from 'node:child_process';

export type Cmd = string[] & {stdin?: string};

export const withStdin = (cmd: string[], stdin: string): Cmd => Object.assign(cmd, {stdin});

const WIN = process.platform === 'win32';
// cmd.exe + the C runtime's argv rules: wrap in quotes, escape quotes and the backslashes before them.
const winQuote = (a: string) => (/^[\w\-.:\\/=@,+]+$/.test(a) ? a : `"${a.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1')}"`);

export function runCmd(cmd: Cmd, opts: SpawnOptions = {}): ChildProcess {
  const [bin, ...args] = cmd;
  const stdio = (opts.stdio as any[] | undefined) ?? ['ignore', 'pipe', 'pipe'];
  const child = WIN
    ? spawn([bin, ...args].map(winQuote).join(' '), [], {...opts, shell: true, stdio: [cmd.stdin !== undefined ? 'pipe' : stdio[0], stdio[1], stdio[2]]})
    : spawn(bin, args, {...opts, shell: false, stdio: [cmd.stdin !== undefined ? 'pipe' : stdio[0], stdio[1], stdio[2]]});
  if (cmd.stdin !== undefined) {
    child.stdin?.on('error', () => {});
    child.stdin?.end(cmd.stdin);
  }
  return child;
}
