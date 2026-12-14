import type { WebContents } from 'electron'
import { senderIs } from '../../window/app-window-registry'
import { isFullTrustUIRenderer } from '../ui'

export function isTerminalPreviewRenderer(sender: WebContents): boolean {
  return senderIs(sender, 'dashboard') || isFullTrustUIRenderer(sender)
}
