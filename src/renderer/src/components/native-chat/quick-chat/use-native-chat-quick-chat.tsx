import type { RpcResultByMethod } from '#shared/rpc-contract/rpc-result-by-method'
import { errorMessage } from '#shared/errors/error-message'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { runWithFinally } from '@/lib/run-with-finally'
import { createNonSecureContextUuid } from '#shared/identifiers/non-secure-context-uuid'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { useCallback, useMemo, useRef } from 'react'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import {
  useNativeChatViewGuard,
  useNativeChatViewState
} from '../pane/ownership/native-chat-view-memory'
import { useNativeChatQuickChatImages } from './use-native-chat-quick-chat-images'
import { NativeChatQuickChat } from './NativeChatQuickChat'
import type { NativeChatSideChat } from '../messages/actions/use-native-chat-side-chat'
import type { RuntimeClientTarget } from '#shared/remote-runtime/host-catalog/runtime-client-target'
import {
  boundQuickChatHistory,
  type QuickChatExchange
} from '#shared/native-chat/input/composer/quick-chat'

const EMPTY: QuickChatExchange[] = []

export function useNativeChatQuickChat(input: {
  sessionId: string
  target: RuntimeClientTarget
  scope: string
  agent: string
  isVisible: boolean
}) {
  const t = useTranslate()
  const dock =
    useAppStoreKey('settings', (settings) => settings?.nativeChatQuickChatDock) ?? 'floating'
  const key = `quick-chat:${input.sessionId}:${input.scope}`
  const [exchanges, setExchanges] = useNativeChatViewState<QuickChatExchange[]>(key, EMPTY)
  const [draft, setDraft] = useNativeChatViewState(`${key}:draft`, '')
  const [error, setError] = useNativeChatViewState<string | null>(`${key}:error`, null)
  const [pendingQuestion, setPendingQuestion] = useNativeChatViewState<string | null>(
    `${key}:question`,
    null
  )
  const [busy, setBusy, readBusy] = useNativeChatViewGuard(`${key}:busy`, false)
  const [open, setOpen] = useNativeChatViewGuard('quick-chat-open', false)
  const flight = useRef(0)
  const attachments = useNativeChatQuickChatImages({
    key: `${key}:images`,
    sessionId: input.sessionId,
    target: input.target,
    disabled: busy,
    setError
  })
  const supported = input.agent === 'claude' || input.agent === 'codex'
  const ask = useCallback(
    async (question: string) => {
      if (
        !supported ||
        readBusy() ||
        attachments.isSaving() ||
        (!question.trim() && !attachments.images.length)
      ) {
        return false
      }
      question = question.trim() || 'What do you see in these images?'
      const images = attachments.images.map((image) => image.path)
      const id = ++flight.current
      setBusy(true)
      setPendingQuestion(question)
      setDraft('')
      setError(null)
      await runWithFinally(
        async () => {
          try {
            const result = await callRuntimeRpc<RpcResultByMethod['agentSession.quickChat']>(
              input.target,
              'agentSession.quickChat',
              {
                sessionId: input.sessionId,
                question,
                images,
                exchanges: boundQuickChatHistory(exchanges)
              },
              { timeoutMs: 120000 }
            )
            if (flight.current === id) {
              attachments.clear()
              setExchanges((previous) =>
                boundQuickChatHistory([
                  ...previous,
                  { id: createNonSecureContextUuid(), question, images, answer: result.text }
                ])
              )
            }
          } catch (failure) {
            if (flight.current === id) {
              setDraft(question)
              setError(errorMessage(failure))
            }
          }
        },
        () => {
          if (flight.current === id) {
            setBusy(false)
            setPendingQuestion(null)
          }
        }
      )
      return true
    },
    [
      supported,
      attachments,
      readBusy,
      setBusy,
      setPendingQuestion,
      setDraft,
      setError,
      input.target,
      input.sessionId,
      exchanges,
      setExchanges
    ]
  )
  const sideChat = useMemo<NativeChatSideChat | undefined>(
    () =>
      supported
        ? {
            mode: 'quick',
            opening: false,
            notReadyReason: null,
            finishedForkItemId: null,
            reportForkPoint: () => {},
            open: async (question) => {
              setOpen(true)
              if (question) {
                if (readBusy()) {
                  return {
                    refused: t(
                      'components.native-chat.quickChat.busy',
                      'Quick Chat is still answering. Try again when it finishes.'
                    )
                  }
                }
                void ask(question)
              }
              return { started: true }
            }
          }
        : undefined,
    [supported, readBusy, ask, t, setOpen]
  )
  const panel = supported ? (
    <NativeChatQuickChat
      key={key}
      dock={dock}
      onDockChange={(next) =>
        void useAppStore
          .getState()
          .updateSettingsOrThrow({ nativeChatQuickChatDock: next })
          .catch((error: unknown) => setError(errorMessage(error)))
      }
      open={open && input.isVisible}
      onOpenChange={setOpen}
      exchanges={exchanges}
      images={attachments.images}
      onRemoveImage={attachments.remove}
      onPaste={attachments.onPaste}
      environmentId={input.target.kind === 'environment' ? input.target.environmentId : undefined}
      draft={draft}
      onDraftChange={setDraft}
      pendingQuestion={pendingQuestion}
      busy={busy}
      error={error}
      onSend={(question) => void ask(question)}
      onClear={() => {
        attachments.clear()
        setExchanges(EMPTY)
        setError(null)
        setDraft('')
      }}
    />
  ) : null
  return {
    sideChat,
    dock,
    panel: dock !== 'floating' && open && input.isVisible ? panel : null,
    dialog: dock === 'floating' ? panel : null
  }
}
