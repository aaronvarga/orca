import { chatPaneKey } from '../../../../../shared/agent-session/view/chat-pane-address'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { AgentKanbanBoard } from './AgentKanbanBoard'
import { dashboardRowBucketProjection } from '../rows/dashboard-row-bucket'
import type { AgentStatusEntry } from '../../../../../shared/agent-status/contracts/agent-status-types'

const entry: AgentStatusEntry = {
  paneKey: chatPaneKey('review'),
  state: 'done',
  prompt: 'Review changes',
  updatedAt: 100,
  stateStartedAt: 100,
  stateHistory: []
}
const projection = dashboardRowBucketProjection(
  { paneKey: entry.paneKey, entry, state: 'done', startedAt: 50 },
  {
    liveTurns: new Map([[entry.paneKey, entry]]),
    acknowledgedTurnStartedAt: { [entry.paneKey]: 100 }
  }
)
export const acknowledgedCompletion = defineFixture({
  width: 1000,
  render: () => (
    <div className="h-[480px]">
      <AgentKanbanBoard
        containerClassName="h-full w-full"
        onRevealAgent={(args) => {
          document.dispatchEvent(new CustomEvent('fixture:agent-revealed', { detail: args }))
        }}
        snapshot={{
          generatedAt: 200,
          showIdle: false,
          repoIconsByRepoId: { project: { type: 'letters', text: 'PP' } },
          cards: [
            {
              ...projection,
              paneKey: entry.paneKey,
              ptyId: null,
              agentType: 'claude',
              task: 'Review changes',
              lastAgentMessage: 'Review completed.',
              repoId: 'project',
              worktreeId: 'project::/preview',
              tabId: 'review',
              leafId: 'leaf',
              repoName: 'Preview project',
              projectColor: '#8b5cf6',
              conversationName: 'Review startup performance',
              worktreeName: 'develop',
              startedAt: 50,
              finishedAt: 100,
              stateChangedAt: 100
            }
          ]
        }}
      />
    </div>
  ),
  interact: async (frame) => {
    for (
      let i = 0;
      i < 100 &&
      !frame
        .querySelector('section[aria-label="Done"]')
        ?.textContent?.includes('Review completed.');
      i++
    ) {
      await new Promise(requestAnimationFrame)
    }
    const done = frame.querySelector('section[aria-label="Done"]')
    if (
      !done?.textContent?.includes('Review completed.') ||
      frame.querySelector('section[aria-label="Idle"]')
    ) {
      {
        throw new Error('A read completed session must remain in Done with idle sessions hidden')
      }
    }
  }
})

export const searchExpanded = defineFixture({
  ...acknowledgedCompletion,
  interact: async (frame) => {
    await acknowledgedCompletion.interact?.(frame)
    const toggle = frame.querySelector<HTMLButtonElement>('button[aria-label="Search agents"]')
    if (!toggle || frame.querySelector('input[aria-label="Search agents"]')) {
      throw new Error('Search must start collapsed')
    }
    toggle.click()
    for (let i = 0; i < 100 && !frame.querySelector('input[aria-label="Search agents"]'); i++) {
      await new Promise(requestAnimationFrame)
    }
    const input = frame.querySelector<HTMLInputElement>('input[aria-label="Search agents"]')
    if (
      !input ||
      document.activeElement !== input ||
      toggle.getAttribute('aria-expanded') !== 'true'
    ) {
      throw new Error('Search must expand and receive focus')
    }
  }
})

export const searchDismissed = defineFixture({
  ...searchExpanded,
  interact: async (frame) => {
    await searchExpanded.interact?.(frame)
    const input = frame.querySelector<HTMLInputElement>('input[aria-label="Search agents"]')
    input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    for (
      let i = 0;
      i < 100 &&
      frame.querySelector('button[aria-label="Search agents"]')?.getAttribute('aria-expanded') !==
        'false';
      i++
    ) {
      await new Promise(requestAnimationFrame)
    }
    const toggle = frame.querySelector('button[aria-label="Search agents"]')
    if (toggle?.getAttribute('aria-expanded') !== 'false' || document.activeElement !== toggle) {
      throw new Error('Escape must collapse search and return focus')
    }
  }
})

export const inlineSessionExpanded = defineFixture({
  ...acknowledgedCompletion,
  interact: async (frame) => {
    await acknowledgedCompletion.interact?.(frame)
    const done = frame.querySelector('section[aria-label="Done"]')
    const header = done?.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')
    const title = [
      ...(done?.querySelectorAll<HTMLButtonElement>('button[aria-expanded="false"]') ?? [])
    ].find((button) => button.textContent?.includes('Review startup performance'))
    const open = done?.querySelector<HTMLButtonElement>('button[aria-label="Open session"]')
    if (!header || !title || header === title || !open) {
      throw new Error('Missing dashboard card controls')
    }
    const reveals: unknown[] = []
    const onReveal = (event: Event) => {
      reveals.push(event)
    }
    document.addEventListener('fixture:agent-revealed', onReveal)
    header.click()
    for (
      let i = 0;
      i < 180 &&
      !frame
        .querySelector('[data-dashboard-inline-session]')
        ?.textContent?.includes('No preview available');
      i++
    ) {
      await new Promise(requestAnimationFrame)
    }
    if (
      header.getAttribute('aria-expanded') !== 'true' ||
      !frame
        .querySelector('[data-dashboard-inline-session]')
        ?.textContent?.includes('No preview available')
    ) {
      throw new Error(
        `Session preview did not expand: ${header.textContent}, ${header.getAttribute('aria-expanded')}, ${frame.querySelector('[data-dashboard-inline-session]')?.textContent}`
      )
    }
    title.click()
    await new Promise(requestAnimationFrame)
    if (header.getAttribute('aria-expanded') !== 'false' || reveals.length !== 0) {
      throw new Error('The title must collapse the preview without navigating')
    }
    title.click()
    await new Promise(requestAnimationFrame)
    open.click()
    document.removeEventListener('fixture:agent-revealed', onReveal)
    if (header.getAttribute('aria-expanded') !== 'true' || Number(reveals.length) !== 1) {
      throw new Error('The open-session icon must navigate without toggling the preview')
    }
  }
})
