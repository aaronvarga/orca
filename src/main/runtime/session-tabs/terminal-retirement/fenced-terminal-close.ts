import type { OrcaRuntimeService } from '../../orca-runtime'
import type { RuntimeTerminalClose } from '#shared/terminal/runtime/runtime-terminal-contracts'
import { isTerminalTabPinnedInSession } from './paired-host-terminal-close'

export async function closeFencedTerminalSession(
  parts: Pick<OrcaRuntimeService['parts'], 'records' | 'ptyHost' | 'sessions'>,
  handle: string,
  expectedIncarnationId: string,
  force = false
): Promise<RuntimeTerminalClose> {
  const pty = parts.records.getTerminalPtyForHandle(handle)
  if (pty.pty.incarnationId !== expectedIncarnationId) {
    throw new Error('terminal_incarnation_changed')
  }
  const assertCurrent = (): void => {
    const current = parts.records.getTerminalPtyForHandle(handle)
    if (current.pty.incarnationId !== expectedIncarnationId) {
      throw new Error('terminal_incarnation_changed')
    }
    const tabId = parts.records.paneOfPty(current.pty).tabId ?? `pty:${current.pty.ptyId}`
    if (
      !force &&
      isTerminalTabPinnedInSession(
        parts.sessions.getWorkspaceSessionForWorktree(current.pty.worktreeId),
        {
          worktreeId: current.pty.worktreeId,
          tabId
        }
      )
    ) {
      throw new Error('terminal_tab_pinned')
    }
  }
  assertCurrent()
  const stopped = await parts.ptyHost.ptyController?.killFenced?.(
    {
      id: pty.pty.ptyId,
      expectedIncarnationId,
      requireNoAgentOwner: false,
      requireUnattached: false
    },
    assertCurrent
  )
  if (!stopped || stopped.outcome === 'refused') {
    throw new Error(`terminal_close_${stopped?.reason ?? 'unsupported'}`)
  }
  return {
    handle,
    tabId: parts.records.paneOfPty(pty.pty).tabId ?? `pty:${pty.pty.ptyId}`,
    ptyKilled: true
  }
}
