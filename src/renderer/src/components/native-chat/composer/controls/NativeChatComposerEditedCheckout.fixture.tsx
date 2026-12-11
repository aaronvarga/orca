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
    frame.querySelector<HTMLButtonElement>('button[aria-label="Worktree activity"]')?.focus()
    await new Promise((resolve) => setTimeout(resolve, 800))
    const tooltip = document.querySelector('[role="tooltip"]')
    if (
      !tooltip?.textContent?.includes('Last observed tool location') ||
      !tooltip.textContent.includes('/preview/orca-feature')
    ) {
      throw new Error('The edited checkout tooltip must retain its details and path')
    }
  }
})

export const command = workspaceFixture({ commandWorktree: true, width: 390 })
export const main = workspaceFixture({ mainActivity: true, width: 390 })
export const unknown = workspaceFixture({ unknownActivity: true, working: true, width: 390 })
export const unreported = workspaceFixture({ working: true, width: 390 })

export const isolatedAgent = workspaceFixture({ isolatedWorktree: true, working: true, width: 390 })

export const returnedToMain = workspaceFixture({
  editedWorktree: true,
  exitedWorktree: true,
  width: 390
})
