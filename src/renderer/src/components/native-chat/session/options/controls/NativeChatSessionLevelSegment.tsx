import { useId } from 'react'
import { cn } from '@/lib/class-names'
import { ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { translateClaudeBuiltinModelDescription } from '../../../../../../../shared/agent-session/options/catalog-providers/agent-session-option-catalog-claude-codex'
import { translateGrokBuiltinModelDescription } from '../../../../../../../shared/agent-session/options/catalog-providers/agent-session-option-catalog-grok'
import type { SessionOptionSelectChoice } from '../../../../../../../shared/native-chat/input/native-chat-session-options'
import * as Labels from '../../../../../../../shared/native-chat/input/session-options/native-chat-session-option-labels'
import { sayNativeChatSessionOptionTranslated as say } from './native-chat-session-option-labels-text'

export function LevelSegment(props: {
  optionId: string
  isModel: boolean
  choice: SessionOptionSelectChoice
  effort?: boolean
}): React.JSX.Element {
  const { optionId, isModel, choice, effort } = props
  const t = useTranslate()
  const detailId = useId()
  const label = Labels.nativeChatSessionChoiceLabel(choice, say, optionId)
  const shortLabel = Labels.nativeChatSessionChoiceShortLabel(choice, say, optionId)
  const description = isModel
    ? translateGrokBuiltinModelDescription(
        choice.value,
        translateClaudeBuiltinModelDescription(choice.value, choice.description, t),
        t
      )
    : choice.description
  const heights: Readonly<Record<string, string>> = {
    none: 'h-0.5',
    off: 'h-0.5',
    minimal: 'h-1',
    low: 'h-1.5',
    medium: 'h-2',
    high: 'h-2.5',
    xhigh: 'h-3',
    max: 'h-3.5',
    ultra: 'h-4'
  }
  const height = effort ? heights[choice.value.toLowerCase()] : undefined
  // What the segment's text leaves out: the full name behind an abbreviation, and the description.
  const detail = [label === shortLabel ? null : label, description].filter(Boolean).join(' ')
  // A choice with its own short text keeps its full label as the name, not only as a description.
  const name = choice.shortLabel ? label : undefined
  const content = (
    <span className="inline-flex items-center gap-1.5">
      {height ? (
        <span aria-hidden="true" className="flex h-4 items-end">
          <span className={cn('w-1.5 rounded-xs bg-current', height)} />
        </span>
      ) : null}
      {shortLabel}
    </span>
  )
  if (!detail) {
    return <ToggleGroupItem value={choice.value}>{content}</ToggleGroupItem>
  }
  return (
    <Tooltip>
      {/* Wrap the tooltip trigger so its data-state cannot replace the segment’s on/off state. */}
      <TooltipTrigger asChild>
        <span className="inline-flex">
          {/* Link the full description directly; the tooltip links only its wrapper while open. */}
          <ToggleGroupItem value={choice.value} aria-label={name} aria-describedby={detailId}>
            {content}
          </ToggleGroupItem>
          <span id={detailId} className="sr-only">
            {detail}
          </span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        <div>{label}</div>
        {description ? <div>{description}</div> : null}
      </TooltipContent>
    </Tooltip>
  )
}
