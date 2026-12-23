import { HOST_STATE_PERSON } from '../../../bots/team-share/teammate-rules'
import type {
  MobileSessionTabCloseOptions,
  MobileSessionTabCloseOutcome
} from '../../session-lifecycle/close/mobile-session-tab-close-outcome'
import { OrcaRuntimeWithFocusTerminal } from '../../terminal/focus/focus-terminal'
import type { RuntimeTerminalClose } from '../../../../shared/terminal/runtime/runtime-terminal-contracts'
import { isTerminalTabPinnedInSession } from './paired-host-terminal-close'

export abstract class OrcaRuntimeWithFencedTerminalClose extends OrcaRuntimeWithFocusTerminal {
  /** The host closing its own terminal's tab (its PTY exited or was stopped): the host's write. */
  protected closeHostTerminalTab(
    worktreeSelector: string,
    tabId: string,
    options: Omit<MobileSessionTabCloseOptions, 'person'>
  ): Promise<MobileSessionTabCloseOutcome> {
    return this.closeMobileSessionTab(worktreeSelector, tabId, {
      person: HOST_STATE_PERSON,
      ...options
    })
  }

  protected async closeFencedTerminalSession(
    handle: string,
    expectedIncarnationId: string,
    force = false
  ): Promise<RuntimeTerminalClose> {
    const pty = this.getTerminalPtyForHandle(handle)
    if (pty.pty.incarnationId !== expectedIncarnationId) {
      throw new Error('terminal_incarnation_changed')
    }
    const assertCurrent = (): void => {
      const current = this.getTerminalPtyForHandle(handle)
      if (current.pty.incarnationId !== expectedIncarnationId) {
        throw new Error('terminal_incarnation_changed')
      }
      const tabId = this.paneOfPty(current.pty).tabId ?? `pty:${current.pty.ptyId}`
      if (
        !force &&
        isTerminalTabPinnedInSession(this.getWorkspaceSessionForWorktree(current.pty.worktreeId), {
          worktreeId: current.pty.worktreeId,
          tabId
        })
      ) {
        throw new Error('terminal_tab_pinned')
      }
    }
    assertCurrent()
    const stopped = await this.ptyController?.killFenced?.(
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
      tabId: this.paneOfPty(pty.pty).tabId ?? `pty:${pty.pty.ptyId}`,
      ptyKilled: true
    }
  }
}
