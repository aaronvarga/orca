import { Pencil } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

export function CommandCenterRenameButton({
  title,
  draftTitle,
  setDraftTitle,
  renameOpen,
  setRenameOpen,
  onRename
}: {
  title: string
  draftTitle: string
  setDraftTitle: (value: string) => void
  renameOpen: boolean
  setRenameOpen: (value: boolean) => void
  onRename: (title: string) => void
}) {
  const t = useTranslate()
  const renameLabel = t('commandCenter.renameSession', 'Rename session')
  return (
    <Popover
      open={renameOpen}
      onOpenChange={(open) => {
        if (open) {
          setDraftTitle(title)
        }
        setRenameOpen(open)
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon-xs" aria-label={renameLabel}>
              <Pencil />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={4}>
          {renameLabel}
        </TooltipContent>
      </Tooltip>
      <PopoverContent
        side="bottom"
        align="end"
        sideOffset={4}
        aria-label={renameLabel}
        className="max-w-(--radix-popover-content-available-width)"
      >
        <form
          className="grid w-64 max-w-full gap-2 p-3"
          onSubmit={(event) => {
            event.preventDefault()
            const nextTitle = draftTitle.trim()
            if (nextTitle && nextTitle !== title.trim()) {
              setRenameOpen(false)
              onRename(nextTitle)
            }
          }}
        >
          <label className="grid gap-1 text-xs">
            {t('commandCenter.sessionName', 'Session name')}
            <Input
              density="compact"
              value={draftTitle}
              onChange={(event) => setDraftTitle(event.target.value)}
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="xs" type="button" onClick={() => setRenameOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              size="xs"
              type="submit"
              disabled={!draftTitle.trim() || draftTitle.trim() === title.trim()}
            >
              {t('commandCenter.rename', 'Rename')}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
