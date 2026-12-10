import { workspaceFixture } from './native-chat-composer-workspace.test-fixture'
import { defineFixture } from '../../../../component-fixtures/component-fixture'

export const narrow = workspaceFixture({ editedWorktree: true, width: 320 })
export const mobile = workspaceFixture({ editedWorktree: true, width: 390 })
export const wide = workspaceFixture({ editedWorktree: true, width: 720 })
export const tooltip = defineFixture({
  ...mobile,
  interact: async (frame) => {
    await mobile.interact?.(frame)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    frame.querySelector<HTMLButtonElement>('button[aria-label="Last edited elsewhere:"]')?.focus()
    await new Promise((resolve) => setTimeout(resolve, 800))
    const tooltip = document.querySelector('[role="tooltip"]')
    if (
      !tooltip?.textContent?.includes('Linked worktree') ||
      !tooltip.textContent.includes('/preview/orca-feature')
    ) {
      throw new Error('The edited checkout tooltip must retain its details and path')
    }
  }
})
