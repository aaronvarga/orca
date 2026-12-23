import { CommandCenterChatChrome } from '../command-center-chat-chrome'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { Composer } from './native-chat-composer-layout.test-fixture'

function layout(width: number, border = false) {
  return defineFixture({ width: width + 32, render: () => <Composer border={border} /> })
}
export const narrow = layout(360)
export const medium = layout(600)
export const wide = layout(1200)
export const narrowBorder = layout(360, true)
export const mediumBorder = layout(600, true)
export const wideBorder = layout(1200, true)
export const claude = defineFixture({
  width: 632,
  render: () => <Composer agent="claude" border />
})
export const claudeNarrow = defineFixture({
  width: 352,
  render: () => <Composer agent="claude" border plan={false} />
})
export const claudeVeryNarrow = defineFixture({
  width: 264,
  render: () => <Composer agent="claude" border plan={false} />
})
export const running = defineFixture({ width: 392, render: () => <Composer running /> })
export const empty = defineFixture({ width: 392, render: () => <Composer empty /> })

function menu(width: number, selector: string) {
  return defineFixture({
    width: width + 32,
    render: () => <Composer border />,
    interact: async (frame) => {
      const button = frame.querySelector<HTMLButtonElement>(selector)
      if (!button) {
        throw new Error(`Missing menu trigger: ${selector}`)
      }
      if (button.getAttribute('aria-haspopup') === 'menu') {
        button.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
        )
      } else {
        button.click()
      }
      await new Promise(requestAnimationFrame)
      if (button.getAttribute('aria-expanded') !== 'true') {
        throw new Error(`Menu did not open: ${selector}`)
      }
    }
  })
}
export const addMenu = menu(360, '[aria-label="Add to prompt and tools"]')
export const enhanceMenu = menu(360, '[aria-label="Prompt enhancement settings"]')
export const permissionMenu = menu(360, '[data-composer-permission]')
export const modelMenu = menu(360, '[data-composer-model-trigger]')

export const planToggle = defineFixture({
  width: 392,
  render: () => <Composer />,
  interact: async (frame) => {
    frame.querySelector('[contenteditable]')?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Tab',
        shiftKey: true,
        bubbles: true,
        cancelable: true
      })
    )
    await new Promise(requestAnimationFrame)
    if (frame.querySelector('[data-composer-plan]')) {
      throw new Error('Shift+Tab must leave Plan mode')
    }
    frame
      .querySelector<HTMLButtonElement>('[data-composer-permission]')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
      )
    await new Promise(requestAnimationFrame)
    const plan = document.querySelector<HTMLElement>('[role="menuitemcheckbox"]')
    if (!plan || plan.getAttribute('aria-checked') !== 'false') {
      throw new Error('Permission menu must reflect Plan mode')
    }
    plan.click()
    await new Promise(requestAnimationFrame)
    if (!frame.querySelector('[data-composer-plan]')) {
      throw new Error('Permission switch must enable Plan mode')
    }
  }
})

export const sendStop = defineFixture({
  width: 392,
  render: () => <Composer />,
  interact: async (frame) => {
    frame.querySelector<HTMLButtonElement>('[aria-label="Send"]')!.click()
    await new Promise(requestAnimationFrame)
    const stop = frame.querySelector<HTMLButtonElement>('[data-native-chat-critical-action="stop"]')
    if (!stop) {
      throw new Error('A sent prompt must leave Stop available')
    }
    stop.click()
    await new Promise(requestAnimationFrame)
    const send = frame.querySelector<HTMLButtonElement>('[aria-label="Send"]')
    if (!send?.disabled) {
      throw new Error('Empty settled composer must disable Send')
    }
  }
})

export const quickChatOpen = defineFixture({
  width: 632,
  render: () => <Composer />,
  interact: async (frame) => {
    frame
      .querySelector<HTMLButtonElement>('[aria-label="Add to prompt and tools"]')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
      )
    await new Promise(requestAnimationFrame)
    const quickChat = Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
      (item) => item.textContent === 'Quick Chat'
    )
    if (!quickChat) {
      throw new Error('Quick Chat must be available without tab view context')
    }
    quickChat.click()
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    if (!document.querySelector('[aria-label="Quick Chat conversation"]')) {
      throw new Error('Quick Chat must open its existing side conversation')
    }
  }
})

export const dashboardCompact = defineFixture({
  width: 392,
  render: () => (
    <div
      data-dashboard-inline-session=""
      className="h-96 overflow-hidden rounded-md border border-border"
    >
      <Composer agent="claude" running border dashboard plan={false} />
    </div>
  ),
  interact: async (frame) => {
    await new Promise(requestAnimationFrame)
    const transcript = frame.querySelector('[data-fixture-transcript]')
    const editor = frame.querySelector('[data-native-chat-prompt-editor]')
    if (
      !transcript ||
      transcript.getBoundingClientRect().height < 180 ||
      !editor ||
      editor.getBoundingClientRect().height > 40
    ) {
      throw new Error('The mini-session must leave room for the transcript and compact input')
    }
  }
})

export const dashboardCompactGoalExpanded = defineFixture({
  ...dashboardCompact,
  interact: async (frame) => {
    await dashboardCompact.interact?.(frame)
    frame.querySelector<HTMLButtonElement>('button[aria-label="Show full goal"]')?.click()
    await new Promise(requestAnimationFrame)
    const goal = frame.querySelector(
      '[data-native-chat-thread-goal] [data-native-chat-widget-body]'
    )
    if (!goal || goal.getBoundingClientRect().height > 98) {
      throw new Error('Expanded goal must fit in the mini-session')
    }
  }
})

const fixtureChrome = { statusSlot: null, setStatusSlot: () => {}, detailsOpen: false }
export const commandCenterReply = defineFixture({
  width: 420,
  render: () => (
    <CommandCenterChatChrome.Provider value={fixtureChrome}>
      <div data-command-center-tile="">
        <Composer empty agent="claude" plan={false} border />
      </div>
    </CommandCenterChatChrome.Provider>
  )
})
