import { useRef, useState } from 'react'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { useImeEnterGestureOwnership } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import { nativeChatAppearanceStyle } from '../../appearance/native-chat-appearance-style'
import { NativeChatComposerField } from './NativeChatComposerField'
import type { NativeChatComposerInput } from './native-chat-composer-input'
import type {
  SessionOptionDescriptor,
  SessionOptionsSurface
} from '../../../../../../shared/native-chat/input/native-chat-session-options'

const options: SessionOptionDescriptor[] = [
  {
    id: 'model',
    label: 'Model',
    category: 'model',
    transport: 'agent-session',
    settable: true,
    valueSource: 'applied',
    kind: {
      type: 'select',
      currentValue: 'example',
      choices: [{ value: 'example', label: 'Example model with a long name' }]
    }
  }
]
const surface: SessionOptionsSurface = {
  getSnapshot: () => options,
  subscribe: () => () => {},
  setOption: async () => ({ snapshot: options }),
  invokeAction: async () => ({ snapshot: options })
}

function noop(): void {}

function Composer({ fontSize = 13, enhance = false }: { fontSize?: number; enhance?: boolean }) {
  const [draft, setDraft] = useState(enhance ? 'fix the slow startup and check the tests' : '')
  const input = useRef<NativeChatComposerInput | null>(null)
  const ime = useImeEnterGestureOwnership()
  return (
    <div
      className="native-chat-appearance bg-chat-canvas py-4"
      style={nativeChatAppearanceStyle({ nativeChatAppearance: { fontSize } })}
    >
      <NativeChatComposerField
        draftScopeKey={enhance ? 'agent-session:enhance-fixture' : 'beautiful-ui-input'}
        agent="codex"
        textareaRef={input}
        draft={draft}
        disabled={false}
        hasPty
        canSend
        autocomplete={{ mode: 'none' }}
        mentionFiles={{ files: [], loading: false, failed: false }}
        activeSuggestion={0}
        notices={[]}
        imageAttachments={[]}
        sendButtonDisabled={!draft}
        isWorking={false}
        hasDraft={draft.length > 0}
        attachDisabled={false}
        dictationDisabled
        isDictating={false}
        isDictationHoldMode={false}
        imeEnterGesture={ime}
        onDraftChange={setDraft}
        onTextareaSelect={noop}
        onKeyDown={noop}
        onImeSettled={noop}
        onPaste={noop}
        pickerListboxId="beautiful-ui-picker"
        onChoosePickerItem={noop}
        onRetrySkills={noop}
        onChooseMentionFile={noop}
        onRemoveImageAttachment={noop}
        onAttach={noop}
        onDictationToggle={noop}
        onDictationHoldStart={noop}
        onDictationHoldEnd={noop}
        onSend={() => setDraft('')}
        sessionOptionsSurface={surface}
        sessionOptionsSnapshot={options}
      />
    </div>
  )
}

export const desktop = defineFixture({ width: 768, render: () => <Composer /> })
export const narrow = defineFixture({ width: 320, render: () => <Composer /> })
export const enlarged = defineFixture({ width: 320, render: () => <Composer fontSize={20} /> })

export const enhanceIdle = defineFixture({
  width: 768,
  render: () => <Composer enhance />,
  interact: (frame) => {
    const control = frame.querySelector<HTMLElement>('.native-chat-composer-enhance')!
    const menu = frame.querySelector<HTMLElement>('.native-chat-composer-enhance-menu')!
    if (
      getComputedStyle(control).backgroundColor !== 'rgba(0, 0, 0, 0)' ||
      getComputedStyle(menu).opacity !== '0'
    ) {
      throw new Error('Idle enhancer must hide its background and dropdown')
    }
  }
})

export const enhanceFocused = defineFixture({
  width: 768,
  render: () => <Composer enhance />,
  interact: (frame) => {
    frame.querySelector<HTMLButtonElement>('[aria-label="Prompt enhancement settings"]')!.focus()
    const menu = frame.querySelector<HTMLElement>('.native-chat-composer-enhance-menu')!
    if (getComputedStyle(menu).opacity !== '1') {
      throw new Error('Keyboard focus must reveal the enhancer dropdown')
    }
  }
})

export const enhancePrompt = defineFixture({
  width: 768,
  setup: () => {
    const original = window.api.runtime
    Object.defineProperty(window.api, 'runtime', {
      configurable: true,
      value: {
        ...original,
        call: async (request: Parameters<typeof original.call>[0]) =>
          request.method === 'agentSession.enhancePrompt'
            ? {
                id: 'enhance',
                ok: true,
                result: {
                  text: 'Investigate the slow startup, identify its cause, and improve it. Run the relevant tests to verify the change.'
                },
                _meta: { runtimeId: 'fixture' }
              }
            : original.call(request)
      }
    })
  },
  render: () => <Composer enhance />,
  interact: async (frame) => {
    frame.querySelector<HTMLButtonElement>('[aria-label="Enhance prompt"]')?.click()
    for (let i = 0; i < 100 && !frame.querySelector('[aria-label="Undo enhancement"]'); i++) {
      await new Promise(requestAnimationFrame)
    }
    if (
      !frame
        .querySelector('[contenteditable]')
        ?.textContent?.includes('Investigate the slow startup')
    ) {
      throw new Error('Enhancing must replace the draft in place')
    }
    if (!frame.querySelector('[aria-label="Undo enhancement"]')) {
      throw new Error('An enhancement must offer Undo')
    }
    frame.querySelector<HTMLButtonElement>('[aria-label="Undo enhancement"]')!.click()
    await new Promise(requestAnimationFrame)
    if (
      frame.querySelector('[contenteditable]')?.textContent !==
      'fix the slow startup and check the tests'
    ) {
      throw new Error('Undo must restore the original draft')
    }
    frame.querySelector<HTMLButtonElement>('[aria-label="Enhance prompt"]')!.click()
    for (let i = 0; i < 100 && !frame.querySelector('[aria-label="Undo enhancement"]'); i++) {
      await new Promise(requestAnimationFrame)
    }
  }
})

export const enhanceSettings = defineFixture({
  width: 768,
  render: () => <Composer enhance />,
  interact: async (frame) => {
    frame.querySelector<HTMLButtonElement>('[aria-label="Prompt enhancement settings"]')?.click()
    await new Promise(requestAnimationFrame)
  }
})
