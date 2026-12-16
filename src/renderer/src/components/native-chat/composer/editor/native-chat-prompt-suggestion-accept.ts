import { useImperativeHandle, useContext, type KeyboardEvent, type RefObject } from 'react'
import { useLatestHandler } from '@/lib/use-latest-handler'
import { ReportDraftContext } from '../../report-view'
import type { NativeChatComposerInput } from './native-chat-composer-input'
import { isImeOwnedKeyboardEvent } from '@/lib/text-input/ime/ime-composition-keyboard-event'

/** Puts the shown suggestion in the empty draft, as typing it would; nothing is sent. */
export function insertNativeChatPromptSuggestion(
  suggestion: string | undefined,
  input: NativeChatComposerInput | null,
  isComposing?: () => boolean
): boolean {
  if (
    !suggestion ||
    !input?.insertText ||
    input.disabled ||
    input.value !== '' ||
    isComposing?.()
  ) {
    return false
  }
  input.focus()
  input.insertText(suggestion)
  return true
}

/** Tab or Right Arrow accepts the shown suggestion. */
export function acceptNativeChatPromptSuggestion(
  event: KeyboardEvent<HTMLElement>,
  suggestion: string | undefined,
  input: NativeChatComposerInput | null,
  isComposing: () => boolean
): boolean {
  const plain = !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey
  if (
    !plain ||
    (event.key !== 'Tab' && event.key !== 'ArrowRight') ||
    isImeOwnedKeyboardEvent(event) ||
    !insertNativeChatPromptSuggestion(suggestion, input, isComposing)
  ) {
    return false
  }
  event.preventDefault()
  return true
}

export function useReportDraft(
  textareaRef: RefObject<NativeChatComposerInput | null>,
  isComposing: () => boolean
) {
  const reportDraft = useContext(ReportDraftContext)
  const fillReport = useLatestHandler((text: string) =>
    insertNativeChatPromptSuggestion(text, textareaRef.current, isComposing)
  )
  useImperativeHandle(reportDraft, () => fillReport, [fillReport])
}
