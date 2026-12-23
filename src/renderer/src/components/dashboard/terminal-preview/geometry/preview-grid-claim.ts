import type { Terminal } from '@xterm/xterm'
import { clampTerminalViewport } from '../../../../../../shared/terminal/viewport/terminal-viewport'
import { isRemoteRuntimePtyId } from '../../../../../../shared/remote-runtime/remote-runtime-pty-id'
import { readTerminalStableCellSize } from '@/lib/pane-manager/terminal-fit/read-terminal-stable-cell-size'
import { remotePreviewProtectsPhoneFit } from '../transport/remote-runtime-terminal-preview-api'

const FIT_REQUEST_DEBOUNCE_MS = 200
/** Claim the dialog-sized PTY grid once per target size; unchanged requests must not fight a host or phone reclaiming geometry. */
export function createPreviewGridClaim(args: {
  viewerId?: string
  ptyId: string
  container: HTMLElement
  getTerminal: () => Terminal | null
  fit: (cols: number, rows: number, intent: 'passive' | 'claim') => Promise<unknown>
}): { schedule: (intent?: 'passive' | 'claim') => void; reset: () => void; dispose: () => void } {
  let lastRequestedFit: string | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let disposed = false
  let pendingIntent: 'passive' | 'claim' = 'passive'

  const request = (): void => {
    const terminal = args.getTerminal()
    if (disposed || !terminal) {
      return
    }
    const screen = args.container.querySelector<HTMLElement>('.xterm-screen')
    const box = args.container.parentElement
    if (!screen || !box) {
      return
    }
    // On older hosts even a one-column rounding change can cause a new claim that ends phone fit.
    const cell =
      !isRemoteRuntimePtyId(args.ptyId) || remotePreviewProtectsPhoneFit(args.ptyId, args.viewerId)
        ? readTerminalStableCellSize(terminal)
        : null
    const cellWidth = cell?.width ?? screen.offsetWidth / Math.max(1, terminal.cols)
    const cellHeight = cell?.height ?? screen.offsetHeight / Math.max(1, terminal.rows)
    if (
      !Number.isFinite(cellWidth) ||
      !Number.isFinite(cellHeight) ||
      cellWidth <= 0 ||
      cellHeight <= 0 ||
      box.clientWidth <= 0 ||
      box.clientHeight <= 0
    ) {
      return
    }
    const { cols, rows } = clampTerminalViewport(
      Math.floor(box.clientWidth / cellWidth),
      Math.floor(box.clientHeight / cellHeight)
    )
    const fitKey = `${cols}x${rows}`
    if (fitKey === lastRequestedFit && pendingIntent === 'passive') {
      return
    }
    lastRequestedFit = fitKey
    // Successful claims trigger resync with the new grid; rejected claims keep the scaled fallback correct.
    const intent = pendingIntent
    pendingIntent = 'passive'
    void args.fit(cols, rows, intent).catch(() => undefined)
  }

  const schedule = (intent: 'passive' | 'claim' = 'passive'): void => {
    if (intent === 'claim') {
      pendingIntent = 'claim'
    }
    if (disposed) {
      return
    }
    if (timer) {
      clearTimeout(timer)
    }
    timer = setTimeout(() => {
      timer = null
      request()
    }, FIT_REQUEST_DEBOUNCE_MS)
  }

  return {
    schedule,
    reset: () => {
      lastRequestedFit = null
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
    },
    dispose: (): void => {
      disposed = true
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
    }
  }
}
