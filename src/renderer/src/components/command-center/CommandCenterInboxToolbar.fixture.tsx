import { useState } from 'react'
import { defineFixture } from '../../component-fixtures/component-fixture'
import { CommandCenterInboxToolbar, type InboxFilter } from './CommandCenterInboxToolbar'
import type { CommandCenterPresentation } from '../../../../shared/ui-chrome/command-center-presentation'

const normalCounts = { all: 4, attention: 0, running: 2, waiting: 1, done: 1 }
const attentionCounts = { ...normalCounts, all: 6, attention: 2 }
const largeCounts = { all: 64, attention: 12, running: 24, waiting: 10, done: 18 }

function Preview({
  width,
  counts,
  initialFilter
}: {
  width: number
  counts: typeof normalCounts
  initialFilter: InboxFilter
}) {
  const [filter, setFilter] = useState(initialFilter)
  const [detail, setDetail] = useState<CommandCenterPresentation['triageInboxDetail']>('standard')
  const [grouped, setGrouped] = useState(true)
  return (
    <div className="@container/inbox bg-card" style={{ width }}>
      <CommandCenterInboxToolbar
        filter={filter}
        counts={counts}
        onFilterChange={setFilter}
        detail={detail}
        onDetailChange={setDetail}
        groupByProject={grouped}
        onGroupChange={setGrouped}
      />
    </div>
  )
}

function preview(width: number, counts = attentionCounts, initialFilter: InboxFilter = 'running') {
  return defineFixture({
    width: width + 32,
    render: () => <Preview width={width} counts={counts} initialFilter={initialFilter} />,
    interact: (frame) => {
      const toolbar = frame.querySelector('[aria-label^="All,"]')?.parentElement?.parentElement
      if (!toolbar || toolbar.scrollWidth > toolbar.clientWidth + 1) {
        throw new Error('Inbox toolbar must fit its pane')
      }
    }
  })
}

export const wide = preview(592, normalCounts, 'all')
export const attention = preview(592, attentionCounts, 'attention')
export const large = preview(580, largeCounts, 'all')
export const medium = preview(440, largeCounts)
export const narrow = preview(300)
export const minimum = preview(220)
export const narrowOptions = defineFixture({
  ...narrow,
  interact: async (frame) => {
    frame.querySelector<HTMLButtonElement>('[aria-label="View options"]')?.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    const group = document.querySelector<HTMLButtonElement>(
      '[role="dialog"] [aria-label="Group by project"]'
    )
    group?.click()
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    if (!group || group.getAttribute('aria-pressed') !== 'false' || !group.isConnected) {
      throw new Error('Changing grouping must keep options open')
    }
  }
})
