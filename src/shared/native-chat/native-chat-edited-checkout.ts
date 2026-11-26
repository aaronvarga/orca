import type { NativeChatMessage } from './native-chat-types'
import { buildEditSummaries } from './tools/native-chat-edit-cards'
import {
  isPathInsideOrEqual,
  isRuntimePathAbsolute,
  resolveRuntimePath
} from '../file-access/cross-platform-path'
import { LOCAL_EXECUTION_HOST_ID, type ExecutionHostId } from '../execution-host/execution-host'
import type { Worktree } from '../worktree/types'

/** Confirmed edits identify a checkout, not the provider process's working directory. */
export function nativeChatEditedCheckout<T extends Pick<Worktree, 'path' | 'hostId'>>(
  messages: readonly NativeChatMessage[],
  checkouts: readonly T[],
  host: ExecutionHostId
): T | undefined {
  const candidates = checkouts
    .filter((row) => (row.hostId ?? LOCAL_EXECUTION_HOST_ID) === host)
    .sort((a, b) => b.path.length - a.path.length)
  const edits = [...buildEditSummaries(messages.flatMap((message) => message.blocks)).values()]
  for (const edit of edits.toReversed()) {
    const matched = new Set<T>()
    for (const file of edit.files) {
      if (!isRuntimePathAbsolute(file.path)) {
        continue
      }
      const row = candidates.find((candidate) =>
        isPathInsideOrEqual(candidate.path, resolveRuntimePath(candidate.path, file.path))
      )
      if (row) {
        matched.add(row)
      }
    }
    if (matched.size > 1) {
      return undefined
    }
    if (matched.size === 1) {
      return matched.values().next().value
    }
  }
  return undefined
}
