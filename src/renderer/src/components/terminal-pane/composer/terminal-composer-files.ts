import { useAppStore } from '@/store'
import { captureTerminalDropTransportOwner } from '../input/file-drop/terminal-drop-transport-owner'
import {
  resolveAgentStagingWorktreePath,
  stageClientFilesForAgent
} from '@/runtime/files/imports/agent-file-staging'
import { resolveTerminalDropTargetShell } from '../input/file-drop/terminal-drop-shell'
import { resolveWorktreeOperationRouteResultForHost } from '@/lib/workspace/ownership/worktree-operation-route'
import { shellEscapePath } from '#shared/shell/launch/shell-path-quoting'
import { formatImageDropPasteText, isImageDropPath } from '#shared/terminal/input/image-path-paste'
import type { ExecutionHostId } from '#shared/execution-host/execution-host'

import type { PtyTransport } from '../pty-transport/pty-transport-types'
export type TerminalComposerTarget = {
  worktreeId: string
  executionHostId: ExecutionHostId
  tabId?: string
  leafId?: string
  getTransport?: () => Pick<PtyTransport, 'getLocalSessionMetadata'> | undefined
}
export type TerminalComposerAttachment = { path: string; text: string }

export async function prepareTerminalComposerFiles(
  target: TerminalComposerTarget,
  paths: string[]
): Promise<TerminalComposerAttachment[]> {
  if (!paths.length) {
    return []
  }
  const route = resolveWorktreeOperationRouteResultForHost(
    useAppStore.getState(),
    target.worktreeId,
    target.executionHostId
  )
  if (route.kind !== 'resolved') {
    throw new Error('Workspace host is unavailable.')
  }
  const owner = captureTerminalDropTransportOwner({
    getExecutionHostId: () => target.executionHostId,
    getRuntimeEnvironmentId: () => route.route.runtimeEnvironmentId
  })
  if (!owner) {
    throw new Error('Workspace host is unavailable.')
  }
  const { assertCurrent: assertOwnerCurrent, ...destination } = owner
  const assertCurrent = () => {
    assertOwnerCurrent()
    const current = resolveWorktreeOperationRouteResultForHost(
      useAppStore.getState(),
      target.worktreeId,
      target.executionHostId
    )
    if (
      current.kind !== 'resolved' ||
      current.route.runtimeEnvironmentId !== owner.runtimeEnvironmentId
    ) {
      throw new Error('Workspace host changed. Attach the files again.')
    }
  }
  const worktreePath = resolveAgentStagingWorktreePath(
    target.worktreeId,
    undefined,
    owner.executionHostId,
    owner.runtimeEnvironmentId
  )
  if (!worktreePath) {
    throw new Error('Workspace directory is unavailable.')
  }
  let resolvedPaths: string[]
  if (owner.runtimeEnvironmentId) {
    const result = await stageClientFilesForAgent(
      {
        worktreeId: target.worktreeId,
        worktreePath,
        ...destination,
        runtimeEnvironmentId: owner.runtimeEnvironmentId
      },
      paths,
      assertCurrent
    )
    if (result.failed.length || result.skipped.length) {
      throw new Error('Some attachments could not be uploaded. Attach those files again.')
    }
    resolvedPaths = result.staged.map((entry) => entry.hostPath)
  } else {
    const result = await window.api.fs.resolveDroppedPathsForAgent({
      paths,
      worktreePath,
      ...destination,
      connectionId: owner.connectionId ?? undefined
    })
    if (result.failed.length || result.skipped.length) {
      throw new Error('Some attachments could not be prepared. Attach those files again.')
    }
    resolvedPaths = result.resolvedPaths
  }
  assertCurrent()
  const shell = resolveTerminalDropTargetShell({
    runtimeEnvironmentId: owner.runtimeEnvironmentId,
    worktreeId: target.worktreeId,
    tabId: target.tabId ?? '',
    leafId: target.leafId ?? '',
    transport: target.getTransport?.() ?? {},
    worktreePath,
    connectionId: owner.connectionId
  })
  return resolvedPaths.map((path) => ({
    path,
    text: isImageDropPath(path)
      ? (formatImageDropPasteText(path, shell) ?? shellEscapePath(path, shell))
      : shellEscapePath(path, shell)
  }))
}
