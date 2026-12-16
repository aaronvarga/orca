import { useContext } from 'react'
import { ReportView } from '../../report-view'
import '../../motion/report.css'
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible'

/** Mount children only while open or closing; keep open-only work inside a child component. */
export function NativeChatExpandable({
  open,
  children
}: {
  open: boolean
  children: React.ReactNode
}): React.JSX.Element {
  const report = useContext(ReportView)
  return (
    <Collapsible open={open}>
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
