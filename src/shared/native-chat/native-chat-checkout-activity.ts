import type { NativeChatMessage } from './native-chat-types'
import type { Worktree } from '../worktree/types'
import { LOCAL_EXECUTION_HOST_ID, type ExecutionHostId } from '../execution-host/execution-host'
import {
  isPathInsideOrEqual,
  isRuntimePathAbsolute,
  resolveRuntimePath
} from '../file-access/cross-platform-path'
import { buildEditSummaries } from './tools/native-chat-edit-cards'
import { pairToolBlocks } from './tools/native-chat-tool-pairs'
import { nativeChatToolLocations, toolLocationInput } from './native-chat-tool-locations'

function isAgentTool(name: string): boolean {
  return ['agent', 'task', 'spawn_agent'].includes(name.split('.').at(-1)?.toLowerCase() ?? '')
}

function reportsWorktree(name: string): boolean {
  return name === 'EnterWorktree' || isAgentTool(name)
}

export type NativeChatCheckoutEvidence<T> = {
  path: string
  checkout?: T
  worktreeBranch?: string
  reportedWorktree?: boolean
  multiple?: boolean
  isolatedAgent?: boolean
}

export type NativeChatCheckoutLocation = {
  checkout: string
  path: string
  branch: string
  kind: 'main' | 'worktree' | 'unknown' | 'multiple' | 'isolated'
}

export function nativeChatCheckoutLocation(
  activity:
    | NativeChatCheckoutEvidence<Pick<Worktree, 'displayName' | 'branch' | 'isMainWorktree'>>
    | undefined
): NativeChatCheckoutLocation | undefined {
  return activity
    ? {
        checkout: activity.checkout?.displayName ?? activity.path,
        path: activity.path,
        kind: activity.isolatedAgent
          ? 'isolated'
          : activity.multiple
            ? 'multiple'
            : activity.reportedWorktree
              ? 'worktree'
              : activity.checkout
                ? activity.checkout.isMainWorktree
                  ? 'main'
                  : 'worktree'
                : 'unknown',
        branch: activity.worktreeBranch ?? activity.checkout?.branch ?? ''
      }
    : undefined
}

export function nativeChatCheckoutActivity<T extends Pick<Worktree, 'path' | 'hostId'>>(
  messages: readonly NativeChatMessage[],
  checkouts: readonly T[],
  host: ExecutionHostId
): NativeChatCheckoutEvidence<T> | undefined {
  const candidates = checkouts
    .filter((row) => (row.hostId ?? LOCAL_EXECUTION_HOST_ID) === host)
    .sort((a, b) => b.path.length - a.path.length)
  const blocks = messages.flatMap((message) => message.blocks)
  const edits = buildEditSummaries(blocks)
  const pairs = pairToolBlocks(blocks)
  const reported = pairs
    .flatMap(({ call, result }) => {
      if (
        !call ||
        !reportsWorktree(call.name) ||
        call.state === 'failed' ||
        !result ||
        result.isError
      ) {
        return []
      }
      try {
        const report: unknown = JSON.parse(result.output)
        if (!toolLocationInput(report)) {
          return []
        }
        const path = report.worktreePath ?? report.worktree_path
        const branch = report.worktreeBranch ?? report.worktree_branch
        if (typeof path === 'string' && isRuntimePathAbsolute(path)) {
          return [
            {
              call,
              path,
              branch: typeof branch === 'string' ? branch : undefined
            }
          ]
        }
      } catch {}
      return []
    })
    .sort((a, b) => b.path.length - a.path.length)
  const unreportedAgents = pairs.filter(
    ({ call, result }) => call && isAgentTool(call.name) && call.state === 'running' && !result
  )
  if (
    unreportedAgents.some(
      ({ call }) => call && toolLocationInput(call.input) && call.input.isolation === 'worktree'
    )
  ) {
    return { path: '', reportedWorktree: true, isolatedAgent: true }
  }
  if (unreportedAgents.length) {
    return { path: '' }
  }
  for (const { call, result } of pairs.toReversed()) {
    if (
      !call ||
      call.state === 'failed' ||
      result?.isError ||
      (!result && call.state !== 'completed' && call.state !== 'running')
    ) {
      continue
    }
    const editPaths =
      edits
        .get(call)
        ?.files.map((file) => file.path)
        .filter((path) => isRuntimePathAbsolute(path)) ?? []
    let returnedPath: string | undefined
    if (call.name === 'ExitWorktree' && result) {
      try {
        const report: unknown = JSON.parse(result.output)
        if (
          toolLocationInput(report) &&
          typeof report.originalCwd === 'string' &&
          isRuntimePathAbsolute(report.originalCwd)
        ) {
          returnedPath = report.originalCwd
        }
      } catch {}
    }
    const paths = returnedPath
      ? [returnedPath]
      : reportsWorktree(call.name)
        ? reported.filter((row) => row.call === call).map((row) => row.path)
        : editPaths.length
          ? editPaths
          : nativeChatToolLocations(call.name, call.input)
    if (!paths.length) {
      if (reportsWorktree(call.name)) {
        return call.name === 'EnterWorktree' ||
          (toolLocationInput(call.input) && call.input.isolation === 'worktree')
          ? { path: '', reportedWorktree: true, isolatedAgent: true }
          : { path: '' }
      }
      continue
    }
    const locations = paths.map((path) => {
      const worktree = reported.find((row) => isPathInsideOrEqual(row.path, path))
      const checkout = candidates.find(
        (row) =>
          (!worktree || isPathInsideOrEqual(worktree.path, row.path)) &&
          isPathInsideOrEqual(row.path, resolveRuntimePath(row.path, path))
      )
      return {
        path: worktree?.path ?? checkout?.path ?? path,
        checkout,
        root: worktree?.path ?? checkout?.path ?? path,
        reportedWorktree: Boolean(worktree),
        worktreeBranch: worktree?.branch
      }
    })
    const roots = new Set(locations.map((location) => location.root))
    return roots.size === 1 ? locations[0] : { path: paths.join('\n'), multiple: true }
  }
  return undefined
}
