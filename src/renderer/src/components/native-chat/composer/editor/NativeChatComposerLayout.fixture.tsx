import { useNativeChatQuickChat } from '../../quick-chat/use-native-chat-quick-chat'
import { useRef, useState } from 'react'
import { defineFixture } from '../../../../component-fixtures/component-fixture'
import { NativeChatComposerField } from './NativeChatComposerField'
import type { NativeChatComposerInput } from './native-chat-composer-input'
import { nativeChatAppearanceStyle } from '../../appearance/native-chat-appearance-style'
import {
  NativeChatMilestoneVisibilityProvider,
  NativeChatMilestoneToggle
} from '../../tools/tasks/NativeChatMilestoneVisibility'
import { useImeEnterGestureOwnership } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import type {
  SessionOptionDescriptor,
  SessionOptionsSurface
} from '../../../../../../shared/native-chat/input/native-chat-session-options'

function Composer({
  border = false,
  running = false,
  empty = false,
  agent = 'codex',
  plan = true
}: {
  border?: boolean
  running?: boolean
  empty?: boolean
  agent?: string
  plan?: boolean
}) {
  const [draft, setDraft] = useState(
    empty || running ? '' : 'Investigate the slow startup and verify the fix.'
  )
  const [working, setWorking] = useState(running)
  const [dictating, setDictating] = useState(false)
  const [values, setValues] = useState<Record<string, string>>({
    model: 'example',
    effort: agent === 'claude' ? 'medium' : 'high',
    permissionMode: 'full-access',
    interactionMode: plan ? 'plan' : 'default'
  })
  const input = useRef<NativeChatComposerInput | null>(null)
  const ime = useImeEnterGestureOwnership()
  const quickChat = useNativeChatQuickChat({
    sessionId: 'layout-fixture',
    target: { kind: 'local' },
    scope: 'fixture',
    agent,
    isVisible: true
  })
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
        currentValue: values.model,
        choices: [
          { value: 'example', label: agent === 'claude' ? 'Claude Opus 5.5' : 'GPT-6.2-Sol' }
        ]
      }
    },
    ...['effort', 'permissionMode', 'interactionMode'].map((id): SessionOptionDescriptor => ({
      id,
      label: id,
      transport: 'agent-session',
      settable: true,
      valueSource: 'applied',
      kind: {
        type: 'select',
        currentValue: values[id],
        choices: (id === 'effort'
          ? ['low', 'medium', 'high', 'xhigh', 'max', 'ultra']
          : id === 'permissionMode'
            ? ['ask', 'accept-edits', 'full-access']
            : ['default', 'plan']
        ).map((value) => ({ value, label: value }))
      }
    }))
  ]
  const surface: SessionOptionsSurface = {
    getSnapshot: () => options,
    subscribe: () => () => {},
    setOption: async (id, value) => {
      setValues((previous) => ({ ...previous, [id]: String(value) }))
      return { snapshot: options }
    },
    invokeAction: async () => ({ snapshot: options })
  }
  const noop = () => {}
  return (
    <NativeChatMilestoneVisibilityProvider>
      <div
        className="native-chat-appearance bg-chat-canvas"
        data-composer-layout-fixture=""
        data-native-chat-provider={agent}
        style={nativeChatAppearanceStyle({
          nativeChatAppearance: { providerComposerBorder: border }
        })}
      >
        <style>
          {
            '[data-composer-layout-fixture] .native-chat-composer-gutter { padding-inline: 0; } [data-composer-layout-fixture] .native-chat-composer-layout { max-width: none; }'
          }
        </style>
        <NativeChatComposerField
          draftScopeKey="agent-session:layout-fixture"
          onQuickChat={() => void quickChat.sideChat?.open('')}
          agent={agent}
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
          sendButtonDisabled={!working && !draft.trim()}
          isWorking={working}
          hasDraft={!!draft.trim()}
          attachDisabled={false}
          dictationDisabled={false}
          isDictating={dictating}
          isDictationHoldMode={false}
          imeEnterGesture={ime}
          onDraftChange={setDraft}
          onTextareaSelect={noop}
          onKeyDown={noop}
          onImeSettled={noop}
          onPaste={noop}
          pickerListboxId="layout-picker"
          onChoosePickerItem={noop}
          onRetrySkills={noop}
          onChooseMentionFile={noop}
          onRemoveImageAttachment={noop}
          onInsertQuickCommand={(text) => setDraft((previous) => previous + text)}
          onAttach={noop}
          onDictationToggle={() => setDictating((previous) => !previous)}
          onDictationHoldStart={noop}
          onDictationHoldEnd={noop}
          onSend={() => {
            setDraft('')
            setWorking(true)
          }}
          onStop={() => setWorking(false)}
          sessionOptionsSurface={surface}
          sessionOptionsSnapshot={options}
          contextUsage={{
            usedTokens: 42000,
            windowTokens: 200000,
            percentage: 21,
            rows: [],
            estimated: false
          }}
          workspaceFooter={
            <div className="mt-1 flex items-center gap-2 px-2 text-xs text-chat-foreground-faint">
              <span>
                main <span className="native-chat-composer-checkout-kind">· Main checkout</span>
              </span>
              <span className="font-mono">main</span>
              <span className="ml-auto">
                <NativeChatMilestoneToggle />
              </span>
            </div>
          }
        />
        {quickChat.dialog}
        {quickChat.panel}
      </div>
    </NativeChatMilestoneVisibilityProvider>
  )
}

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
