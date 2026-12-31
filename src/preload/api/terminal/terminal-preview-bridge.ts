import { ORCA_DESKTOP_CORE_OWNER_IS_BACKEND as direct } from '#shared/backend/desktop-core-owner-switch'
import {
  backendUsageTransport,
  onPortOpen,
  sendStream,
  unsubscribePreview
} from '../../usage/backend-port-client'
import { invokePty, subscribeToPty } from './pty-direct-port-bridge'
import type {
  TerminalPreviewConnection,
  TerminalPreviewConnectOptions,
  TerminalPreviewConnectResult,
  TerminalPreviewDataPayload
} from '#shared/terminal/replay/terminal-preview'
import type { PreloadApi } from '../../api-types'

// MessagePort clones synchronously, so successive ACKs can reuse both objects.
const ackFrame = { t: 'tp' as const, c: 'terminalPreview:ack', p: { ptyId: '', bytes: 0 } }

export const terminalPreviewApi = {
  connect: (
    ptyId: string,
    opts?: TerminalPreviewConnectOptions
  ): Promise<TerminalPreviewConnectResult> => invokePty('terminalPreview:connect', { ptyId, opts }),
  input: (ptyId: string, data: string, connection?: TerminalPreviewConnection): Promise<boolean> =>
    invokePty('terminalPreview:input', { ptyId, data, connection }),
  fit: (
    ptyId: string,
    cols: number,
    rows: number,
    connection?: TerminalPreviewConnection,
    intent?: 'passive' | 'claim'
  ): Promise<{ cols: number; rows: number } | null> =>
    invokePty('terminalPreview:fit', { ptyId, cols, rows, connection, intent }),
  ack: (
    ptyId: string,
    bytes: number,
    connection?: TerminalPreviewConnection
  ): void | Promise<void> => {
    if (!direct || connection) {
      return invokePty<void>('terminalPreview:ack', { ptyId, bytes, connection })
    }
    ackFrame.p.ptyId = ptyId
    ackFrame.p.bytes = bytes
    sendStream(ackFrame)
  },
  unsubscribe: (ptyId: string, connection?: TerminalPreviewConnection): Promise<void> =>
    direct && !connection
      ? unsubscribePreview(ptyId)
      : invokePty('terminalPreview:unsubscribe', { ptyId, connection }),
  onData: (callback: (payload: TerminalPreviewDataPayload) => void): (() => void) =>
    subscribeToPty('terminalPreview:data', callback),
  ...(direct ? { onDeliveryChanged } : {})
} satisfies PreloadApi['terminalPreview']

function onDeliveryChanged(listener: (available: boolean) => void): () => void {
  let interrupted = false
  const offConnection = backendUsageTransport.onConnectionChanged((connected, detail) => {
    if (!connected && !detail?.initial && !interrupted) {
      interrupted = true
      listener(false)
    }
  })
  const offOpen = onPortOpen(() => {
    if (interrupted) {
      interrupted = false
      listener(true)
    }
  })
  return () => {
    offConnection()
    offOpen()
  }
}
