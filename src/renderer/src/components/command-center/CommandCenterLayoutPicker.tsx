import { useState } from 'react'
import { Columns3, Grid2X2, PanelLeft, PanelsLeftBottom } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { CommandCenterPresentation } from '../../../../shared/ui-chrome/command-center-presentation'

export function CommandCenterLayoutPicker({
  presentation,
  onChange
}: {
  presentation: CommandCenterPresentation
  onChange: (patch: Partial<CommandCenterPresentation>) => void
}) {
  const t = useTranslate()
  const [customOpen, setCustomOpen] = useState(false)
  const [preview, setPreview] = useState<[number, number]>([
    presentation.columns,
    presentation.rows
  ])
  const options = [
    {
      layout: 'auto-columns',
      label: t('commandCenter.autoColumns', 'Auto Columns'),
      icon: Columns3
    },
    { layout: 'auto-grid', label: t('commandCenter.autoGrid', 'Auto Grid'), icon: Grid2X2 },
    {
      layout: 'triage-inbox',
      label: t('commandCenter.triageInbox', 'Triage Inbox'),
      icon: PanelLeft
    },
    { layout: 'manual', label: t('commandCenter.customShort', 'Custom…'), icon: PanelsLeftBottom }
  ] as const
  return (
    <>
      <div
        className="grid grid-cols-2 gap-1.5"
        role="group"
        aria-label={t('commandCenter.layout', 'Layout')}
      >
        {options.map(({ layout, label, icon: Icon }) => (
          <Button
            key={layout}
            type="button"
            variant={presentation.layout === layout ? 'secondary' : 'outline'}
            size="xs"
            aria-pressed={presentation.layout === layout}
            aria-expanded={layout === 'manual' ? customOpen : undefined}
            className="h-16 min-w-0 flex-col"
            onClick={() => {
              if (layout === 'manual') {
                setCustomOpen(!customOpen)
              } else {
                setCustomOpen(false)
                onChange({ layout })
              }
            }}
          >
            <Icon className="size-4.5" aria-hidden />
            {label}
          </Button>
        ))}
      </div>
      {customOpen && (
        <div className="mt-2 rounded-md border border-border p-2">
          <div
            className="grid grid-cols-10 gap-1"
            aria-label={t('commandCenter.customLayout', 'Custom layout…')}
          >
            {Array.from({ length: 80 }, (_, index) => {
              const columns = (index % 10) + 1
              const rows = Math.floor(index / 10) + 1
              const selected = columns <= preview[0] && rows <= preview[1]
              return (
                <button
                  type="button"
                  key={index}
                  aria-label={`${columns} × ${rows}`}
                  className={cn(
                    'aspect-square rounded-sm border border-border focus-visible:ring-1 focus-visible:ring-ring',
                    selected && 'border-theme-accent bg-theme-accent/20'
                  )}
                  onPointerEnter={() => setPreview([columns, rows])}
                  onFocus={() => setPreview([columns, rows])}
                  onClick={() => {
                    onChange({ layout: 'manual', columns, rows })
                    setCustomOpen(false)
                  }}
                />
              )
            })}
          </div>
          <div className="pt-1 text-center text-xs text-muted-foreground">
            {preview[0]} × {preview[1]}
          </div>
        </div>
      )}
    </>
  )
}
