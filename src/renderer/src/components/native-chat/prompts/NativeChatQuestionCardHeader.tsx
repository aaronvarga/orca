import type { RefObject } from 'react'
import { X } from 'lucide-react'
import { AgentQuestionIcon } from '@/components/agent/status/AgentQuestionIcon'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import type { AskPrompt } from '../../../../../shared/native-chat/input/questions/native-chat-ask-types'
import { NativeChatPromptCollapseToggle } from './NativeChatPromptCollapse'

/** The card's accessible name: on a multi-step card, which step it is before the question. */
export function nativeChatQuestionCardLabel(
  t: Translate,
  question: AskPrompt['questions'][number],
  index: number,
  total: number
): string {
  if (total <= 1) {
    return question.question
  }
  return t(
    'components.native-chat.question.questionStepLabel',
    '{{value0}}, {{value1}} of {{value2}}',
    {
      value0: question.question,
      value1: index + 1,
      value2: total
    }
  )
}

const HEADER_FOCUS_CLASSES =
  '[&_button:focus-visible]:border-transparent [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-ring [&_button:focus-visible]:ring-inset'

/** The card's header: who it waits on, the step count and fold/cancel, then the question on its own line. */
export function NativeChatQuestionCardHeader({
  index,
  icon,
  multiSelect,
  question,
  disabled,
  cancelDisabled,
  onCollapse,
  onCancel,
  headerRef
}: {
  index: number
  icon: boolean
  multiSelect?: boolean
  question: React.ReactNode
  disabled: boolean
  cancelDisabled: boolean
  onCollapse?: () => void
  /** Without it (nothing to dismiss) there is no ×. */
  onCancel?: () => void
  headerRef?: RefObject<HTMLDivElement | null>
}): React.JSX.Element {
  const t = useTranslate()
  const total = steps.length
  const current = steps[index]!
  return (
    <div
      // Its icon buttons take the options' focus outline, not the shared ring.
      className="flex min-h-9 shrink-0 flex-wrap items-start gap-1.5 bg-primary/9 py-2 pr-1.5 pl-3.5 text-xs text-foreground [&_button:focus-visible]:ring-0 [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-foreground/45 [&_button:focus-visible]:outline-solid"
    >
      {icon ? (
        <MessageCircleQuestionMark aria-hidden className="mt-0.75 size-3.5 shrink-0 text-primary" />
      ) : null}
      {/* The question gets the room it needs: capping it (and fading the overflow) hid the reason it was asked. */}
      <div className="native-chat-question-card-question min-h-[1lh] min-w-[min(24ch,calc(100%-var(--spacing)*5))] flex-1 text-sm font-medium text-foreground">
        <div data-native-chat-dock-content data-testid="native-chat-question-card-title">
          {question}
        </div>
        {multiSelect !== undefined && (
          <p className="mt-0.5 text-xs font-medium text-muted-foreground">
            {multiSelect
              ? t('components.native-chat.question.selectMultiple', 'Select one or more answers')
              : t('components.native-chat.question.selectOne', 'Select one answer')}
          </p>
        )}
      </div>
      <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1">
        {total > 1 && current.answered ? (
          <Check
            aria-label={t('components.native-chat.question.answered', 'Answered')}
            className="size-3 shrink-0 text-status-success"
            strokeWidth={3}
          />
        ) : null}
        {total > 1 ? (
          <span className="shrink-0 font-medium whitespace-nowrap text-muted-foreground">
            {t('components.native-chat.question.stepOf', '{{value0}} of {{value1}}', {
              value0: index + 1,
              value1: total
            })}
          </span>
        ) : null}
        {total > 1 ? (
          <>
            <StepButton
              label={t('components.native-chat.question.previous', 'Previous question')}
              disabled={disabled || index === 0}
              onClick={() => onGoTo(index - 1)}
            >
              <ChevronLeft />
            </StepButton>
            <StepButton
              label={t('components.native-chat.question.nextQuestion', 'Next question')}
              disabled={disabled || index === total - 1}
              onClick={() => onGoTo(index + 1)}
            >
              <ChevronRight />
            </StepButton>
          </>
        ) : null}
        {onCollapse ? (
          <NativeChatPromptCollapseToggle expanded disabled={disabled} onToggle={onCollapse} />
        ) : null}
        {onCancel ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onCancel}
            disabled={cancelDisabled}
            aria-label={t('components.native-chat.question.cancel', 'Cancel')}
          >
            <X className="size-4" />
          </Button>
        ) : null}
      </div>
    ) : null

  return (
    <div
      ref={headerRef}
      data-native-chat-dock-pinned
      className={cn('@container shrink-0', HEADER_FOCUS_CLASSES)}
    >
      <div className="native-chat-question-card-label flex min-h-6 items-center gap-2 pt-4 pr-3.5 pl-5 text-xs">
        <span className="flex min-w-4 items-center gap-1.5 font-medium text-muted-foreground">
          <AgentQuestionIcon
            className="size-4 shrink-0 text-(--needs-you-text)"
            strokeWidth={1.75}
          />
          <span className="truncate @max-[15rem]:sr-only">
            {t('bots.hover.asksQuestion', 'Waiting for your answer')}
          </span>
        </span>
        {total > 1 ? (
          <span
            dir="ltr"
            data-native-chat-question-count
            className="whitespace-nowrap text-muted-foreground tabular-nums"
          >
            <span aria-hidden="true">{`${index + 1} / ${total}`}</span>
            <span className="sr-only">
              {t('components.native-chat.question.stepOf', '{{value0}} of {{value1}}', {
                value0: index + 1,
                value1: total
              })}
            </span>
          </span>
        ) : null}
        {actions ? <div className="ml-auto">{actions}</div> : null}
      </div>
      <div
        data-native-chat-dock-floor-lines={2}
        className="native-chat-question-card-question min-h-[1lh] min-w-0 px-5 pt-3 pb-3 text-sm text-foreground"
      >
        <div data-native-chat-dock-content data-testid="native-chat-question-card-title">
          {question}
        </div>
      </div>
    </div>
  )
}
