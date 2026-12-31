import type { RpcResultByMethod } from '#shared/rpc-contract/rpc-result-by-method'
import { errorMessage } from '#shared/errors/error-message'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { runWithFinally } from '@/lib/run-with-finally'
import { useEffect, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, Undo2, WandSparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { NativeChatPromptEnhancerSettings } from './NativeChatPromptEnhancerSettings'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import {
  applyPromptEnhancement,
  PROMPT_ENHANCEMENT_MAX_LENGTH
} from '#shared/native-chat/input/composer/prompt-enhancement'
import type { NativeChatComposerInput } from '../editor/native-chat-composer-input'

export function NativeChatPromptEnhancer({
  sessionId,
  environmentId,
  inputRef,
  disabled,
  draft,
  onChange,
  notesTarget
}: {
  notesTarget?: HTMLElement | null
  sessionId: string
  environmentId?: string
  inputRef: RefObject<NativeChatComposerInput | null>
  disabled: boolean
  draft: string
  onChange: (input: NativeChatComposerInput) => void
}): React.JSX.Element {
  const t = useTranslate()
  const request = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const settings = useAppStoreKey('settings', (settings) => settings?.nativeChatPromptEnhancement)
  const [original, setOriginal] = useState<string | null>(null)
  if (!draft && original !== null) {
    setOriginal(null)
  }
  useEffect(() => {
    if (!draft) {
      request.current?.abort()
    }
  }, [draft])
  useEffect(() => () => request.current?.abort(), [])
  const enhance = async () => {
    const original = inputRef.current?.value ?? ''
    if (request.current || disabled || !original.trim()) {
      return
    }
    if (original.length > PROMPT_ENHANCEMENT_MAX_LENGTH) {
      toast.error(
        t(
          'components.native-chat.enhance.tooLong',
          'Shorten the draft before enhancing it (maximum 32,000 characters).'
        )
      )
      return
    }
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    await runWithFinally(
      async () => {
        try {
          const result = await callRuntimeRpc<RpcResultByMethod['agentSession.enhancePrompt']>(
            environmentId ? { kind: 'environment', environmentId } : { kind: 'local' },
            'agentSession.enhancePrompt',
            { sessionId, draft: original, ...settings },
            { signal: controller.signal, timeoutMs: 120_000 }
          )
          if (!controller.signal.aborted) {
            const input = inputRef.current
            if (!input || input.disabled) {
              return
            }
            const next = applyPromptEnhancement(original, input.value, result.text)
            if (next === null) {
              toast.info(
                t(
                  'components.native-chat.enhance.draftChanged',
                  'Your draft changed. It has been left as you wrote it.'
                )
              )
              return
            }
            input.value = next
            onChange(input)
            setOriginal(original)
            input.focus()
          }
        } catch (error) {
          if (!controller.signal.aborted) {
            toast.error(errorMessage(error))
          }
        }
      },
      () => {
        if (request.current === controller) {
          request.current = null
        }
        setBusy(false)
      }
    )
  }
  const undo = () => {
    const input = inputRef.current
    if (!input || input.disabled || original === null) {
      return
    }
    input.value = original
    onChange(input)
    setOriginal(null)
    input.focus()
  }
  const label = busy
    ? t('components.native-chat.enhance.working', 'Enhancing prompt…')
    : !draft.trim()
      ? t('components.native-chat.enhance.empty', 'Type a prompt to enhance')
      : t('components.native-chat.enhance.action', 'Enhance prompt')
  const enhanced = original !== null && !!draft && !busy
  const undoPill = enhanced ? (
    <Button
      type="button"
      variant="composer-chip"
      size="pill"
      disabled={disabled}
      onClick={undo}
      aria-label={t('components.native-chat.enhance.undo', 'Undo enhancement')}
      className="h-6"
    >
      <Undo2 className="size-3" />
      {t('components.native-chat.enhance.enhancedUndo', 'Prompt enhanced · Undo')}
    </Button>
  ) : null
  return (
    <>
      <span
        className="native-chat-composer-enhance inline-flex h-8 shrink-0 items-center overflow-hidden rounded-lg"
        data-enhanced={enhanced}
      >
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-flex">
              <Button
                type="button"
                variant="composer-split"
                size="icon-sm"
                disabled={disabled || busy || !draft.trim()}
                aria-label={t('components.native-chat.enhance.action', 'Enhance prompt')}
                aria-busy={busy}
                onClick={() => void enhance()}
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <WandSparkles className="size-4" />
                )}
              </Button>
            </span>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={4}>
            {label}
          </TooltipContent>
        </Tooltip>
        <span className="native-chat-composer-enhance-menu inline-flex items-center">
          <span className="my-2 h-4 w-px bg-border" aria-hidden />
          <NativeChatPromptEnhancerSettings
            onEnhance={() => void enhance()}
            onUndo={undo}
            canEnhance={!disabled && !busy && !!draft.trim()}
            canUndo={enhanced && !disabled}
          />
        </span>
      </span>
      {notesTarget ? createPortal(undoPill, notesTarget) : undoPill}
    </>
  )
}
