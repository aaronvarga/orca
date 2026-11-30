import type { WebContents } from 'electron'
import { isDashboardPopoutRenderer } from '../../window/dashboard-popout-window'
import { isTrustedUIRenderer } from '../ui'

export function isTerminalPreviewRenderer(sender: WebContents): boolean {
  return isDashboardPopoutRenderer(sender) || isTrustedUIRenderer(sender)
}
