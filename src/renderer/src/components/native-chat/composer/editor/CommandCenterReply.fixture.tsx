import { useState } from 'react'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { CommandCenterChatChrome } from '../command-center-chat-chrome'
import { Composer } from './native-chat-composer-layout.test-fixture'

export const focused = defineFixture({
  width: 420,
  render: () => (
    <CommandCenterChatChrome.Provider value={compactChrome}>
      <div data-command-center-tile="">
        <Composer empty agent="claude" plan={false} border />
      </div>
    </CommandCenterChatChrome.Provider>
  ),
  interact: (frame) => frame.querySelector<HTMLElement>('[data-native-chat-prompt-editor]')?.focus()
})

const compactChrome = { statusSlot: null, setStatusSlot: () => {}, detailsOpen: false }
const fullChrome = { ...compactChrome, fullComposer: true }
export const wide = defineFixture({
  width: 980,
  render: () => (
    <CommandCenterChatChrome.Provider value={compactChrome}>
      <div data-command-center-tile="">
        <Composer empty agent="codex" plan={false} border running />
      </div>
    </CommandCenterChatChrome.Provider>
  ),
  interact: (frame) => {
    const editor = frame.querySelector<HTMLElement>('[data-native-chat-prompt-editor]')
    const paragraph = editor?.querySelector('p')
    const primary = frame.querySelector('[data-composer-primary]')
    if (!editor || !paragraph || !primary || editor.scrollHeight > editor.clientHeight + 1) {
      throw new Error('The compact reply must not have vertical overflow')
    }
    const text = paragraph.getBoundingClientRect()
    const button = primary.getBoundingClientRect()
    if (Math.abs(text.top + text.height / 2 - (button.top + button.height / 2)) > 1) {
      throw new Error('The compact reply text and primary action must align vertically')
    }
  }
})
export const inboxFull = defineFixture({
  width: 680,
  render: () => (
    <CommandCenterChatChrome.Provider value={fullChrome}>
      <div data-command-center-tile="" data-command-center-full-composer="">
        <Composer empty agent="codex" plan={false} border />
      </div>
    </CommandCenterChatChrome.Provider>
  ),
  interact: (frame) => {
    if (
      frame.querySelector('[data-command-center-reply-rest]') ||
      !frame.querySelector('.native-chat-composer-card[data-expanded="true"]')
    ) {
      throw new Error('The inbox composer must use its expanded layout without focus')
    }
  }
})

export const compactGoal = defineFixture({
  width: 420,
  render: () => (
    <CommandCenterChatChrome.Provider value={compactChrome}>
      <div data-command-center-tile="">
        <Composer empty agent="claude" plan={false} border dashboard />
      </div>
    </CommandCenterChatChrome.Provider>
  ),
  interact: async (frame) => {
    const goal = frame.querySelector<HTMLButtonElement>('[aria-label="Show full goal"]')
    if (!goal || !frame.querySelector('[data-command-center-reply-rest]')) {
      throw new Error('The compact reply must retain the goal card')
    }
    goal.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (!frame.querySelector('[aria-label="Hide full goal"]')) {
      throw new Error('The goal card must expand in compact mode')
    }
  }
})

function SteerFixture() {
  const [queued, setQueued] = useState(true)
  return (
    <CommandCenterChatChrome.Provider value={compactChrome}>
      <div data-command-center-tile="">
        <button onClick={() => setQueued(false)}>{queued ? 'Steer' : 'Steered'}</button>
        <Composer empty agent="claude" plan={false} border running steerAvailable={queued} />
      </div>
    </CommandCenterChatChrome.Provider>
  )
}

export const steerKeepsExpanded = defineFixture({
  width: 420,
  render: () => <SteerFixture />,
  interact: async (frame) => {
    const editor = frame.querySelector<HTMLElement>('[data-native-chat-prompt-editor]')
    const steer = frame.querySelector<HTMLButtonElement>('button')
    const isCompact = () => !!frame.querySelector('[data-command-center-reply-rest]')
    if (!editor || !steer || !isCompact()) {
      throw new Error('Queued steer must allow the initially compact composer')
    }
    editor.focus()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    steer.focus()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (isCompact()) {
      throw new Error('The composer must remain expanded when focus moves to Steer')
    }
    steer.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (!isCompact() || steer.textContent !== 'Steered') {
      throw new Error('Steering must complete and release the expanded state when focus is outside')
    }
  }
})
