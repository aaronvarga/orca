import { PencilRuler, X } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import type {
  SessionOptionDescriptor,
  SessionOptionsSurface
} from '../../../../../../shared/native-chat/input/native-chat-session-options'
import { runSessionOptionSurfaceCall } from '../../session/options/controls/native-chat-session-option-surface-call'
import { useNativeChatViewGuard } from '../../pane/ownership/native-chat-view-memory'
import { Button } from '@/components/ui/button'

export function useNativeChatPlanMode({
  surface,
  snapshot,
  focusComposer
}: {
  surface: SessionOptionsSurface | null
  snapshot: readonly SessionOptionDescriptor[]
  focusComposer?: () => void
}) {
  // Kept with the chat tab: a view released while plan mode is being left returns still pending.
  const [pending, setPending] = useNativeChatViewGuard<string | null>('plan-mode-exit', null)
  const descriptor = snapshot.find((entry) => entry.id === 'interactionMode')
  if (!surface || descriptor?.kind.type !== 'select') {
    return null
  }
  const active = descriptor.kind.currentValue === 'plan'
  return {
    active,
    queued: descriptor.activeValue !== undefined,
    runningPlan: descriptor.activeValue === 'plan',
    disabled: !descriptor.settable || pending !== null,
    toggle: (): void => {
      const next = active ? 'default' : 'plan'
      runSessionOptionSurfaceCall(next, setPending, () =>
        surface.setOption('interactionMode', next)
      )
      focusComposer?.()
    }
  }
}

export function NativeChatComposerPlanChip({
  control,
  onToggle
}: {
  control: ReturnType<typeof useNativeChatPlanMode>
  onToggle?: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  if (!control) {
    return null
  }
  const label = control.queued
    ? control.active
      ? t('components.native-chat.composer.planNextTurn', 'Plan · next turn')
      : t('components.native-chat.composer.planOffNextTurn', 'Plan · off next turn')
    : t('components.native-chat.composer.planMode', 'Plan')
  return (
    <Button
      type="button"
      variant="composer-chip"
      size="composer"
      data-composer-plan=""
      aria-label={
        control.queued
          ? label
          : control.active
            ? t('components.native-chat.composer.exitPlanMode', 'Exit plan mode')
            : t('components.native-chat.composer.planMode', 'Plan')
      }
      aria-pressed={control.queued ? 'mixed' : control.active}
      disabled={control.disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        control.toggle()
        onToggle?.()
      }}
    >
      <PencilRuler aria-hidden className="size-4" />
      <span data-composer-label>{label}</span>
      {control.active ? <X data-composer-caret className="size-3" aria-hidden /> : null}
    </Button>
  )
}

export function handleNativeChatPlanModeShortcut(
  event: React.KeyboardEvent<HTMLDivElement>,
  pickerOpen: boolean,
  control: ReturnType<typeof useNativeChatPlanMode>,
  composing: boolean
): boolean {
  if (
    event.key !== 'Tab' ||
    !event.shiftKey ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    pickerOpen ||
    !control ||
    control.disabled ||
    composing
  ) {
    return false
  }
  event.preventDefault()
  control.toggle()
  return true
}
