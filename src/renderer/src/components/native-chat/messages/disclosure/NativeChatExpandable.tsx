import { useContext, useState } from 'react'
import { ReportView } from '../../report-view'
import '../../motion/report.css'
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible'

/** Mount children only while open or closing; keep open-only work inside a child component. */
export function NativeChatExpandable({
  open,
  children,
  deferMount = false
}: {
  deferMount?: boolean
  open: boolean
  children: React.ReactNode
}): React.JSX.Element | null {
  const report = useContext(ReportView)
  const [mounted, setMounted] = useState(open || !deferMount)
  if (!open && !mounted) {
    return null
  }

  // Radix skips the opening animation on mount. Mount closed once, then open before paint.
  function onMount(panel: HTMLDivElement | null): void {
    if (panel) {
      setMounted(true)
    }
  }

  return (
    <Collapsible ref={mounted ? undefined : onMount} open={open && mounted}>
      <CollapsibleContent animation="height" data-report-disclosure={report || undefined}>
        {report ? (
          <div data-report-indent className="ml-3 min-w-0 border-l border-border pl-3">
            {children}
          </div>
        ) : (
          children
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
