import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import { useState } from 'react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { NativeChatQuickChatLayout, type QuickChatDock } from './NativeChatQuickChatLayout'
import { useNativeChatQuickChatImages } from './use-native-chat-quick-chat-images'
import { NativeChatQuickChat } from './NativeChatQuickChat'
import type { QuickChatExchange } from '../../../../../shared/native-chat/input/composer/quick-chat'

function Example({
  busy = false,
  error = false,
  empty = false,
  initialDock = 'floating'
}: {
  busy?: boolean
  error?: boolean
  empty?: boolean
  initialDock?: QuickChatDock
}) {
  const [dock, setDock] = useState<QuickChatDock>(initialDock)
  const [draft, setDraft] = useState('')
  const [pasteError, setPasteError] = useState<string | null>(null)
  const attachments = useNativeChatQuickChatImages({
    key: 'fixture-images',
    sessionId: 'quick-test-session',
    target: { kind: 'local' },
    disabled: busy,
    setError: setPasteError
  })
  const [exchanges, setExchanges] = useState<QuickChatExchange[]>(
    empty
      ? []
      : [
          {
            id: 'first',
            question: 'Why did we choose a background worker for this?',
            answer:
              'It keeps the main chat responsive. The worker handles the long operation independently, so the UI can continue accepting input.\n\nThe current plan uses **one worker per task** and reports progress back to the main session.'
          }
        ]
  )
  const panel = (
    <NativeChatQuickChat
      dock={dock}
      onDockChange={setDock}
      open
      onOpenChange={() => {}}
      exchanges={exchanges}
      images={attachments.images}
      onPaste={attachments.onPaste}
      onRemoveImage={attachments.remove}
      draft={draft}
      onDraftChange={setDraft}
      busy={busy}
      pendingQuestion={busy ? 'Does that also work on a remote host?' : null}
      error={
        pasteError ??
        (error
          ? 'The host is unavailable. Your question is still here; try again after reconnecting.'
          : null)
      }
      onClear={() => setExchanges([])}
      onSend={(question) => {
        setExchanges([
          ...exchanges,
          {
            id: createNonSecureContextUuid(),
            question: question || 'What do you see in these images?',
            images: attachments.images.map((image) => image.path),
            answer: 'Yes. This runs on the session’s owning host.'
          }
        ])
        attachments.clear()
        setDraft('')
      }}
    />
  )
  return (
    <div className="flex h-[800px] flex-col bg-background">
      <NativeChatQuickChatLayout dock={dock} panel={dock === 'floating' ? null : panel}>
        <div className="flex min-h-0 flex-1 flex-col p-4 text-sm text-chat-foreground">
          <h2 className="font-semibold">Main conversation</h2>
          <p>The main agent continues working while Quick Chat stays separate.</p>
          <div className="mt-auto rounded-xl border border-border p-4">Main composer</div>
        </div>
      </NativeChatQuickChatLayout>
      {dock === 'floating' ? panel : null}
    </div>
  )
}

export const conversation = defineFixture({ width: 780, render: () => <Example /> })
export const thinking = defineFixture({ width: 780, render: () => <Example busy /> })
export const failed = defineFixture({ width: 780, render: () => <Example error /> })
export const empty = defineFixture({ width: 780, render: () => <Example empty /> })

export const dockRight = defineFixture({
  width: 1280,
  render: () => <Example initialDock="right" />
})
export const dockBottom = defineFixture({
  width: 780,
  render: () => <Example initialDock="bottom" />
})
export const dockNarrow = defineFixture({
  width: 390,
  render: () => <Example initialDock="right" />
})
