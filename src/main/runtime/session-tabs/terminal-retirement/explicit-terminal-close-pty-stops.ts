import type { RuntimeTerminalClose } from '../../../../shared/terminal/runtime/runtime-terminal-contracts'
import { IMMEDIATE_KILL_REPLY_BUDGET_MS } from '../../../daemon/sessions/immediate-kill-reply-budget'
import { SSH_PROVIDER_UNREGISTERED_REASON } from '#shared/terminal/pty/lifecycle/pty-liveness-verdict'
import { errorMessage } from '#shared/errors/error-message'
import type { PtyIncarnationId } from '#shared/terminal/pty/lifecycle/pty-incarnation'
import type { RuntimeTerminalClose } from '#shared/terminal/runtime/runtime-terminal-contracts'

// Include immediate-kill and follow-up inventory budgets; agent exit hooks can delay verification.
const EXPLICIT_TERMINAL_CLOSE_STOP_TIMEOUT_MS = IMMEDIATE_KILL_REPLY_BUDGET_MS + 2_000

/** How an explicit close's stop of its addressed PTY ended. */
export type ExplicitCloseStop = { stopped: boolean }

/** Incarnation each PTY id named when the close was asked; undefined means it had no record yet. */
export type OwedPtyIncarnations = ReadonlyMap<string, PtyIncarnationId | null | undefined>

export const NO_STOP: ExplicitCloseStop = { stopped: false }

// Unknown to known is the same process registering its incarnation, as registration treats it.
export function isSuccessor(
  expected: PtyIncarnationId | null | undefined,
  current: PtyIncarnationId | null | undefined
): boolean {
  return expected != null && current != null && current !== expected
}

export type ExplicitClosePtyStopsHost = {
  getIncarnationId(ptyId: string): PtyIncarnationId | null | undefined
  getController(): RuntimePtyController | null
  getLivenessVerdict(ptyId: string): PtyLivenessVerdict | null | undefined
  markStopRequested(ptyId: string, source: 'operator'): void
  markUnverifiable(ptyId: string, reason: string): void
  isTabPinned(worktreeId: string, tabId: string): boolean
}

/** Stops the terminals of an explicitly closed tab, and reports what became of the one the caller named. */
export class ExplicitClosePtyStops {
  constructor(private readonly host: ExplicitClosePtyStopsHost) {}

  /** Whether another process took the PTY id since the close was asked. */
  isReplaced(ptyId: string, owed: OwedPtyIncarnations): boolean {
    return isSuccessor(owed.get(ptyId), this.host.getIncarnationId(ptyId))
  }

  /** Captured before asking the window, so a failed close never stops a successor reusing a PTY id. */
  captureOwed(ptyIds: Iterable<string>): OwedPtyIncarnations {
    return new Map([...ptyIds].map((ptyId) => [ptyId, this.host.getIncarnationId(ptyId)]))
  }

  describe(
    handle: string,
    tabId: string,
    ptyId: string | null,
    stop: ExplicitCloseStop
  ): RuntimeTerminalClose {
    const close: RuntimeTerminalClose = { handle, tabId, ptyKilled: stop.stopped }
    if (stop.stopped || !ptyId) {
      return close
    }
    const verdict = this.host.getLivenessVerdict(ptyId)
    if (verdict?.status === 'unverifiable') {
      return { ...close, ptyStopVerdict: 'unverifiable', ptyStopReason: verdict.reason }
    }
    if (verdict?.status === 'live') {
      return { ...close, ptyStopVerdict: 'live' }
    }
    return close
  }

  /** Main owns these PTYs once it asked the window to close their tab; only a pinned tab may keep them running. */
  async stopOwedThenRethrow(
    error: unknown,
    target: { worktreeId: string; tabId: string },
    owed: OwedPtyIncarnations,
    addressedPtyId: string
  ): Promise<never> {
    const refused = error instanceof Error && error.message === 'terminal_tab_pinned'
    if (!refused && !this.host.isTabPinned(target.worktreeId, target.tabId)) {
      await this.stop([...owed.keys()], addressedPtyId, owed)
    }
    throw error
  }

  /** Each tab close leaves PTY teardown to main: a close that fails midway still owes the attempted tabs' stops. */
  protected async closeWorktreeTabsOwingPtyStops(
    worktreeId: string,
    parentTabIds: readonly string[]
  ): Promise<number> {
    if (parentTabIds.length === 0) {
      return 0
    }
    const owed = new Map<string, PtyIncarnationId | null | undefined>()
    const ptyIdsByTab = this.getPtyIdsByTabForExplicitClose(worktreeId)
    for (const parentTabId of parentTabIds) {
      for (const [ptyId, incarnationId] of this.captureOwedPtyStops(
        ptyIdsByTab.get(parentTabId) ?? []
      )) {
        owed.set(ptyId, incarnationId)
      }
      try {
        const result = await this.closeHostTerminalTab(`id:${worktreeId}`, parentTabId, {
          reason: 'user',
          force: true,
          localPtyTeardownOwnedExternally: true
        })
        if (result.refused) {
          throw new Error(describeMobileSessionTabCloseRefusal(result.refusalReason))
        }
      } catch (error) {
        // Graph-free: the window that held the tabs may be the thing that went away.
        await this.stopExplicitlyClosedTabPtys([...owed.keys()], '', owed)
        throw error
      }
    }
    return parentTabIds.length
  }

  protected async closeFencedTerminalSession(
    handle: string,
    expectedIncarnationId: string,
    force = false
  ): Promise<RuntimeTerminalClose> {
    const pty = this.getLivePtyForHandle(handle)
    if (!pty || pty.pty.incarnationId !== expectedIncarnationId) {
      throw new Error('terminal_incarnation_changed')
    }
    const assertCurrent = (): void => {
      const current = this.getLivePtyForHandle(handle)
      if (!current || current.pty.incarnationId !== expectedIncarnationId) {
        throw new Error('terminal_incarnation_changed')
      }
      const tabId = this.paneOfPty(current.pty).tabId ?? current.record.tabId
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
    return { handle, tabId: this.paneOfPty(pty.pty).tabId ?? pty.record.tabId, ptyKilled: true }
  }

  protected async stopExplicitlyClosedTabPtys(
    ptyIds: readonly string[],
    addressedPtyId: string,
    owedIncarnations?: OwedPtyIncarnations
  ): Promise<ExplicitCloseStop> {
    let addressedPtyStop = NO_STOP
    const deadlineMs = Date.now() + EXPLICIT_TERMINAL_CLOSE_STOP_TIMEOUT_MS
    for (const ptyId of ptyIds) {
      const expectedIncarnationId = owedIncarnations?.has(ptyId)
        ? owedIncarnations.get(ptyId)
        : this.host.getIncarnationId(ptyId)
      // A successor reusing this id is not what the close asked to stop.
      if (isSuccessor(expectedIncarnationId, this.host.getIncarnationId(ptyId))) {
        continue
      }
      this.host.markStopRequested(ptyId, 'operator')
      let stopped = false
      const controller = this.host.getController()
      if (controller?.stopAndWait) {
        try {
          stopped = await controller.stopAndWait(ptyId, { deadlineMs })
        } catch (error) {
          this.host.markUnverifiable(ptyId, errorMessage(error))
        }
        // Preserve an observed exit when a broader inventory check could not finish.
        if (
          !stopped &&
          expectedIncarnationId &&
          this.host.getIncarnationId(ptyId) === expectedIncarnationId &&
          this.host.getLivenessVerdict(ptyId)?.status === 'exited'
        ) {
          stopped = true
        }
        if (!stopped) {
          const verdict = this.host.getLivenessVerdict(ptyId)
          const providerAlreadyRetiredPty =
            verdict?.status === 'unverifiable' &&
            verdict.reason === SSH_PROVIDER_UNREGISTERED_REASON
          const replaced = isSuccessor(expectedIncarnationId, this.host.getIncarnationId(ptyId))
          if (!providerAlreadyRetiredPty && !replaced) {
            this.host.getController()?.kill(ptyId)
            if (!verdict || verdict.status === 'live') {
              this.host.markUnverifiable(
                ptyId,
                'a follow-up stop was issued but its outcome could not be verified'
              )
            }
          }
        }
      } else {
        stopped = controller?.kill(ptyId) ?? false
      }
      if (ptyId === addressedPtyId) {
        addressedPtyStop = { stopped }
      }
    }
    return addressedPtyStop
  }
}
