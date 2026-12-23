import '../../../dashboard/board/agent-inline-session-density.css'
import { NativeChatWidgetShell } from '../../widgets/NativeChatWidgetShell'
import { NativeChatThreadGoalBanner } from '../../session/goals/NativeChatThreadGoalBanner'
import { useNativeChatQuickChat } from '../../quick-chat/use-native-chat-quick-chat'
import { useRef, useState } from 'react'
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

export function Composer({
  border = false,
  running = false,
  empty = false,
  agent = 'codex',
  plan = true,
  dashboard = false,
  steerAvailable = false
}: {
  border?: boolean
  running?: boolean
  empty?: boolean
  agent?: string
  plan?: boolean
  dashboard?: boolean
  steerAvailable?: boolean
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
        className={`native-chat-appearance bg-chat-canvas ${dashboard ? 'flex h-full min-h-0 flex-col' : ''}`}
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
        {dashboard ? (
          <>
            <div
              className="native-chat-transcript-inset min-h-0 flex-1 overflow-auto scrollbar-sleek"
              data-fixture-transcript=""
            >
              <p className="text-sm">
                The verification run is complete. The build and smoke tests passed. I’m checking the
                remaining logs before finishing the review.
              </p>
            </div>
            <div data-native-chat-widget-dock="" className="shrink-0 px-2 py-1">
              <NativeChatWidgetShell
                id="sample-activity"
                title="Session activity"
                summary="1 update"
                status="running"
                defaultOpen={false}
              >
                <p>Checking the remaining logs.</p>
              </NativeChatWidgetShell>
            </div>
            <NativeChatThreadGoalBanner
              goal={{
                objective: 'Complete all phases of the verification plan',
                status: 'active',
                tokenBudget: null,
                tokensUsed: 0,
                timeUsedSeconds: 120,
                createdAt: 0,
                updatedAt: 0
              }}
              pending={false}
              hostChanges={false}
              sendUnavailable={false}
              isVisible={false}
              runningTurn={{ startedAt: 0 }}
              onChange={() => {}}
            />
          </>
        ) : null}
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
          steerAvailable={steerAvailable}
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
