import { errorMessage } from '../../../../../../shared/errors/error-message'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useId, useRef, useState } from 'react'
import { ChevronDown, Undo2, WandSparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { useNativeChatComposerMenuLayout } from './use-native-chat-composer-menu-layout'

export function NativeChatPromptEnhancerSettings({
  onEnhance,
  onUndo,
  canEnhance,
  canUndo
}: {
  onEnhance: () => void
  onUndo: () => void
  canEnhance: boolean
  canUndo: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const saved = useAppStoreKey('settings', (settings) => settings?.nativeChatPromptEnhancement)
  const [instructions, setInstructions] = useState('')
  const [useSession, setUseSession] = useState(false)
  const [open, setOpen] = useState(false)
  const layout = useNativeChatComposerMenuLayout(trigger, open)
  const save = async () => {
    try {
      await useAppStore.getState().updateSettingsOrThrow({
        nativeChatPromptEnhancement: { instructions: instructions.trim(), useSession }
      })
      setOpen(false)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }
  const label = t('components.native-chat.enhance.settings', 'Prompt enhancement settings')
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setInstructions(saved?.instructions ?? '')
          setUseSession(saved?.useSession === true)
        }
        setOpen(next)
      }}
    >
      <Tooltip open={open ? false : undefined}>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              ref={trigger}
              type="button"
              variant="composer-split"
              size="composer-caret"
              aria-label={label}
            >
              <ChevronDown className="size-3" />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="top" sideOffset={4}>
          {label}
        </TooltipContent>
      </Tooltip>
      <PopoverContent
        side="top"
        align="start"
        {...layout}
        className="w-72 max-w-(--radix-popover-content-available-width)"
      >
        <div className="space-y-3 p-4">
          <div className="flex flex-col gap-1 border-b border-border pb-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="justify-start"
              disabled={!canEnhance}
              onClick={() => {
                setOpen(false)
                onEnhance()
              }}
            >
              <WandSparkles className="size-4" />
              {t('components.native-chat.enhance.action', 'Enhance prompt')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="justify-start"
              disabled={!canUndo}
              onClick={() => {
                setOpen(false)
                onUndo()
              }}
            >
              <Undo2 className="size-4" />
              {t('components.native-chat.enhance.undo', 'Undo enhancement')}
            </Button>
          </div>
          <div className="text-sm font-semibold">{label}</div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor={`${id}-context`}>
              {t('components.native-chat.enhance.useSession', 'Use conversation context')}
            </Label>
            <Switch id={`${id}-context`} checked={useSession} onCheckedChange={setUseSession} />
          </div>
          <p className="text-xs text-muted-foreground">
            {t(
              'components.native-chat.enhance.contextHint',
              'Off: rewrite only the draft at low effort (Sonnet for Claude). On: use recent conversation history and the session model; may cost more. Older history may be omitted.'
            )}
          </p>
          <div className="space-y-2">
            <Label htmlFor={`${id}-instructions`}>
              {t('components.native-chat.enhance.instructions', 'Extra rewrite instructions')}
            </Label>
            <Textarea
              id={`${id}-instructions`}
              value={instructions}
              maxLength={4000}
              onChange={(event) => setInstructions(event.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button size="sm" onClick={() => void save()}>
              {t('common.save', 'Save')}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
