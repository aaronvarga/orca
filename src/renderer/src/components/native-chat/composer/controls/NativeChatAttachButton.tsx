import { useState, type ReactNode } from 'react'
import { AtSign, Paperclip, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { useNativeChatPickerFocusReturn } from '../focus/native-chat-picker-focus-return'
import { useNativeChatComposerQuickCommands } from './use-native-chat-composer-quick-commands'
import { useNativeChatComposerMenuLayout } from './use-native-chat-composer-menu-layout'

export function NativeChatAttachButton({
  disabled,
  onAttach,
  tools,
  onMention,
  focusComposer,
  tabId,
  onInsertQuickCommand
}: {
  disabled?: boolean
  tabId?: string
  onInsertQuickCommand?: (text: string) => void
  onAttach: () => void
  tools?: ReactNode
  onMention?: () => void
  focusComposer?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const { triggerRef, notePick, onInteractOutside, onCloseAutoFocus } =
    useNativeChatPickerFocusReturn(focusComposer)
  const [open, setOpen] = useState(false)
  const layout = useNativeChatComposerMenuLayout(triggerRef, open)
  const commands = useNativeChatComposerQuickCommands(
    tabId,
    () => setOpen(false),
    onInsertQuickCommand
      ? (text) => {
          notePick()
          onInsertQuickCommand(text)
        }
      : undefined,
    (event) => {
      if (focusComposer) {
        event.preventDefault()
        focusComposer()
      }
    }
  )
  const label =
    tools === undefined
      ? t('components.native-chat.composer.attach', 'Attach file')
      : t('components.native-chat.composer.addTools', 'Add to prompt and tools')
  const button = (
    <Button
      ref={triggerRef}
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      disabled={disabled && tools === undefined}
      onClick={tools === undefined ? onAttach : undefined}
    >
      <Plus className="size-4" />
    </Button>
  )
  const trigger = (
    <Tooltip open={open ? false : undefined}>
      <TooltipTrigger asChild>
        {tools === undefined ? button : <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>}
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={4}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
  if (tools === undefined) {
    return trigger
  }
  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
        {trigger}
        <DropdownMenuContent
          side="top"
          align="start"
          {...layout}
          className="w-72"
          onInteractOutside={onInteractOutside}
          onCloseAutoFocus={onCloseAutoFocus}
        >
          <DropdownMenuLabel>
            {t('components.native-chat.composer.addToPrompt', 'Add to prompt')}
          </DropdownMenuLabel>
          <DropdownMenuItem
            disabled={disabled}
            onSelect={() => {
              notePick()
              onAttach()
            }}
          >
            <Paperclip className="size-4" />
            {t('components.native-chat.composer.attachFilesImages', 'Attach files or images…')}
          </DropdownMenuItem>
          {onMention ? (
            <DropdownMenuItem
              onSelect={() => {
                notePick()
                onMention()
              }}
            >
              <AtSign className="size-4" />
              {t('components.native-chat.composer.mention', 'Mention a file or agent…')}
            </DropdownMenuItem>
          ) : null}
          {tools || (!disabled && commands.menu) ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>
                {t('components.native-chat.composer.tools', 'Tools')}
              </DropdownMenuLabel>
              {tools}
              {!disabled ? commands.menu : null}
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {commands.dialog}
    </>
  )
}
