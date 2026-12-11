import { findGitSubcommandIndex } from '../git/commands/git-command-classification'
import { tokenizeStartupCommand } from '../agent-launch/startup/tui-agent-startup-shell'
import {
  getRuntimePathBasename,
  isRuntimePathAbsolute,
  resolveRuntimePath
} from '../file-access/cross-platform-path'

const COMMAND_TOOLS = new Set([
  'bash',
  'exec',
  'exec_command',
  'shell',
  'local_shell',
  'run_command',
  'run_shell_command'
])

export function toolLocationInput(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function nativeChatToolLocations(name: string, input: unknown): string[] {
  if (!toolLocationInput(input)) {
    return []
  }
  const cwd = input.workdir ?? input.cwd ?? input.working_directory
  const explicit = typeof cwd === 'string' && isRuntimePathAbsolute(cwd) ? [cwd] : []
  if (!COMMAND_TOOLS.has(name.toLowerCase().replace(/^functions\./, ''))) {
    return explicit
  }
  const command = input.command ?? input.cmd
  if (typeof command !== 'string' || /[\r\n]|<<|\$\(|`/.test(command)) {
    return explicit
  }
  const shell = typeof input.shell === 'string' ? input.shell : ''
  const parsed = tokenizeStartupCommand(
    command,
    /powershell|pwsh/i.test(shell)
      ? 'powershell'
      : /cmd/i.test(shell) || /[A-Za-z]:[\\/]/.test(command)
        ? 'cmd'
        : 'posix'
  )
  if (!parsed.ok) {
    return []
  }
  const paths: string[] = []
  let directory = explicit[0]
  const literalPath = (index: number, base = directory, token = parsed.tokens[index]) => {
    if (token && !parsed.spans[index]?.divergesFromShell && !/[$`%]/.test(token)) {
      const path = isRuntimePathAbsolute(token)
        ? token
        : base
          ? resolveRuntimePath(base, token)
          : undefined
      if (path) {
        paths.push(path)
      }
      return path
    }
    return undefined
  }
  for (let index = 0; index < parsed.tokens.length; index++) {
    if (index !== 0 && !['&&', ';', '||', '|'].includes(parsed.tokens[index - 1])) {
      continue
    }
    let head = index
    if (getRuntimePathBasename(parsed.tokens[head]).replace(/\.exe$/i, '') === 'rtk') {
      head += parsed.tokens[head + 1] === 'proxy' ? 2 : 1
    }
    const executable = getRuntimePathBasename(parsed.tokens[head] ?? '')
      .replace(/\.exe$/i, '')
      .toLowerCase()
    if (executable === 'cd' || executable === 'set-location') {
      directory =
        literalPath(
          head +
            (['/d', '-path', '-literalpath'].includes(parsed.tokens[head + 1]?.toLowerCase())
              ? 2
              : 1)
        ) ?? directory
    }
    if (executable !== 'git') {
      continue
    }
    let gitDirectory = directory
    const remaining = parsed.tokens.slice(head + 1)
    const separator = remaining.findIndex((token) => ['&&', ';', '||', '|'].includes(token))
    const args = separator === -1 ? remaining : remaining.slice(0, separator)
    const subcommand = findGitSubcommandIndex(args)
    const limit = head + 1 + (subcommand === -1 ? args.length : subcommand)
    for (let arg = head + 1; arg < limit; arg++) {
      const token = parsed.tokens[arg]
      if (token === '-C') {
        gitDirectory = literalPath(++arg, gitDirectory) ?? gitDirectory
      } else if (token.startsWith('-C')) {
        gitDirectory = literalPath(arg, gitDirectory, token.slice(2)) ?? gitDirectory
      }
    }
  }
  return paths.length ? [...new Set(paths)] : explicit
}
