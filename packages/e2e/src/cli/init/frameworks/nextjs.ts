import type { Detection, Framework, FrameworkManifest, ProductionScripts } from '../frameworks.ts';
import { commandsOf, declares, DEV_SCRIPT, fixedPort, launchesQuotedText } from './scripts.ts';

const NAME = 'Next.js';
const DOCS = '/frameworks/nextjs';
const DEFAULT_PORT = 3000;
const BUILD_SCRIPT = 'build';
const START_SCRIPT = 'start';
const PORT_FLAGS = new Set(['--port', '-p']);
const HTTPS_FLAG = '--experimental-https';
const NPX_YES = new Set(['--yes', '-y']);
const NEXT_BINARY = /(?:^|\/)next(?:@.+|\.cmd)?$/u;
const PART = /"([^"]*)"|'([^']*)'|[^"']+/gu;
const COMMAND = /(?:"[^"]*"|'[^']*'|[^"'&|;])+/gu;

export const nextjs: Framework = {
  claims: (manifest) => declares(manifest, 'next'),

  detect({ manifest }): Detection {
    const scripts = manifest.scripts ?? {};
    const dev = scripts[DEV_SCRIPT];
    if (dev === undefined) {
      return { kind: 'unsupported', framework: NAME, docs: DOCS, reason: `package.json has no ${DEV_SCRIPT} script` };
    }
    const https = httpsCommand(dev);
    const manualDevUrl = https === undefined ? undefined : `https://localhost:${fixedPort(portSetting(https) ?? '') ?? DEFAULT_PORT}`;
    const port = scriptPort(dev);
    const start = scripts[START_SCRIPT];
    const production = port !== undefined && scripts[BUILD_SCRIPT] !== undefined && start !== undefined && scriptPort(start) === port;
    if (manualDevUrl !== undefined && !production) {
      return {
        kind: 'unsupported',
        framework: NAME,
        docs: DOCS,
        reason: `the ${DEV_SCRIPT} script serves the app over HTTPS`,
        url: manualDevUrl,
      };
    }
    if (port === undefined) {
      return { kind: 'unsupported', framework: NAME, docs: DOCS, reason: `init cannot read a fixed port from the ${DEV_SCRIPT} script` };
    }
    return {
      kind: 'app',
      framework: NAME,
      docs: DOCS,
      url: `http://localhost:${port}`,
      dev: DEV_SCRIPT,
      ...(manualDevUrl === undefined ? {} : { manualDevUrl }),
      ...(production ? { production: { build: BUILD_SCRIPT, start: START_SCRIPT } } : {}),
    };
  },

  productionScripts(manifest: FrameworkManifest): ProductionScripts | undefined {
    const scripts = manifest.scripts ?? {};
    return scripts[BUILD_SCRIPT] === undefined || scripts[START_SCRIPT] === undefined ? undefined : { build: BUILD_SCRIPT, start: START_SCRIPT };
  },
};

function httpsCommand(script: string): string[] | undefined {
  return nestedCommands(script).find((command) => command.includes(HTTPS_FLAG) && command.some((word) => NEXT_BINARY.test(word)));
}

function nestedCommands(script: string): string[][] {
  return (script.match(COMMAND) ?? []).flatMap((command) => {
    const nested: string[] = [];
    let outer = '';
    for (const [part, double, single] of command.matchAll(PART)) {
      const quoted = double ?? single;
      const spaced = quoted !== undefined && /\s/u.test(quoted);
      if (spaced && launchesQuotedText(words(outer).filter((word) => !NPX_YES.has(word)))) nested.push(quoted);
      outer += spaced ? ' ' : quoted ?? part;
    }
    const own = words(outer);
    if (own[0] === 'echo' || own[0] === 'printf') return [];
    const port = own.filter((word) => word.startsWith('PORT='));
    return [...nested.flatMap(nestedCommands).map((inner) => [...inner, ...port]), own];
  });
}

function words(command: string): string[] {
  return command.match(/[^()\s]+/gu) ?? [];
}

function portSetting(tokens: readonly string[]): string | undefined {
  let variable: string | undefined;
  for (const [index, token] of tokens.entries()) {
    const flag = PORT_FLAGS.has(token)
      ? tokens[index + 1] ?? ''
      : /^--port=(.*)$/u.exec(token)?.[1] ?? /^-p(\d.*)$/u.exec(token)?.[1];
    if (flag !== undefined) return flag;
    variable ??= /^PORT=(.*)$/u.exec(token)?.[1];
  }
  return variable;
}

function scriptPort(script: string): number | undefined {
  const commands = commandsOf(script);
  const server = commands.findIndex((command) => command.includes('next'));
  if (server !== -1 && commands.some((command, index) => index !== server && portSetting(command) !== undefined)) return undefined;
  const value = portSetting(server === -1 ? commands.flat() : commands[server] ?? []);
  return value === undefined ? DEFAULT_PORT : fixedPort(value);
}
