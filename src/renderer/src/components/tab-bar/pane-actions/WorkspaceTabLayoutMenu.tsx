import { useAppStoreFields, useAppStoreKey, useAppStoreEntry } from '@/store/use-app-store-keys'
import {
  arrangeWorkspacePaneLayouts,
  workspaceChatTabSets,
  flattenWorkspaceTerminalPanes
} from './arrange-workspace-pane-layouts'
import { expectMovedTabSelection } from '@/runtime/workspace-layout/intents/layout-owner-pane-intents'
import { tabSelectionKey } from '@/store/slices/tabs/moved-tab-selection'
import { layoutFramesFlowing } from '@/runtime/workspace-layout/frames/layout-frame-position'
import { useRef, useState } from 'react'
import { Grid2X2 } from 'lucide-react'
import { toast } from 'sonner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { selectWorktreeCreationSurfaceShown } from '@/lib/workspace/creation/worktree-creation-surface'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu'
import { TabLayoutMenuItems, type TabLayout } from '@/components/command-center/TabLayoutMenuItems'
import { commandCenterColumns } from '@/components/command-center/command-center-layout'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store'
import { sendLayoutCommandToOwner } from '@/runtime/workspace-layout/commands/layout-owner-command'

const DEFAULT_LAYOUT: TabLayout = { layout: 'auto-grid', columns: 2, rows: 2 }

export function WorkspaceTabLayoutMenu({ worktreeId }: { worktreeId: string }) {
  const trigger = useRef<HTMLButtonElement>(null)
  const t = useTranslate()
  const saved = useAppStoreKey(
    'settings',
    (settings) => settings?.workspaceTabLayouts?.[worktreeId]
  )
  const value = saved ?? DEFAULT_LAYOUT
  const [groupingChoice, setGroupingChoice] = useState<boolean | undefined>(undefined)
  const keepGrouped = groupingChoice ?? saved?.keepGrouped !== false
  const setValue = (next: TabLayout, keep = keepGrouped) => {
    void useAppStore
      .getState()
      .updateSettingsOrThrow({
        workspaceTabLayouts: {
          ...useAppStore.getState().settings?.workspaceTabLayouts,
          [worktreeId]: { ...next, keepGrouped: keep }
        }
      })
      .catch(failed)
  }
  const [pending, setPending] = useState(false)
  const count = useAppStoreEntry('unifiedTabsByWorktree', worktreeId)?.length ?? 0
  const label = t('workspaceTabs.arrange', 'Arrange open tabs')
  const failed = () => {
    setPending(false)
    toast.error(t('workspaceTabs.arrangeFailed', 'Could not arrange open tabs on this host.'))
  }
  const layoutLabel =
    value.layout === 'auto-grid'
      ? t('commandCenter.autoGrid', 'Auto Grid')
      : value.layout === 'auto-columns'
        ? t('commandCenter.autoColumns', 'Auto Columns')
        : `${value.columns} × ${value.rows}`
  return (
    <DropdownMenu modal={false}>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <button
              ref={trigger}
              className="sidebar-toggle"
              type="button"
              aria-label={label}
              disabled={count === 0 || pending}
            >
              <Grid2X2 size={16} />
            </button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6}>
          {label}: {layoutLabel}
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          {t('workspaceTabs.arrangeScope', 'Sessions within tabs')}
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={keepGrouped ? 'grouped' : 'individual'}
          onValueChange={(mode) => {
            const keep = mode === 'grouped'
            setGroupingChoice(keep)
            setValue(value, keep)
          }}
        >
          <DropdownMenuRadioItem value="grouped" onSelect={(event) => event.preventDefault()}>
            {t('workspaceTabs.keepGrouped', 'Keep splits within their tabs')}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="individual" onSelect={(event) => event.preventDefault()}>
            {t('workspaceTabs.tileIndividually', 'Tile every session separately')}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <TabLayoutMenuItems
          value={value}
          onChange={(next) => {
            void (async () => {
              if (pending) {
                return
              }
              setPending(true)
              if (!keepGrouped && !(await flattenWorkspaceTerminalPanes(worktreeId))) {
                failed()
                return
              }
              const state = useAppStore.getState()
              const tabs = state.unifiedTabsByWorktree[worktreeId] ?? []
              const width =
                (
                  document.querySelector(
                    `[data-workspace-tab-layout="${CSS.escape(worktreeId)}"]`
                  ) ?? trigger.current?.closest('[data-workspace-tab-layout]')
                )?.getBoundingClientRect().width ?? window.innerWidth
              const tabSets = keepGrouped ? workspaceChatTabSets(worktreeId) : []
              const tileCount =
                tabs.length - tabSets.reduce((hidden, ids) => hidden + ids.length - 1, 0)
              const columns = commandCenterColumns(next, tileCount, width)
              const rows = next.layout === 'manual' ? next.rows : Math.ceil(tileCount / columns)
              const activeGroup = state.groupsByWorktree[worktreeId]?.find(
                (group) => group.id === state.activeGroupIdByWorktree[worktreeId]
              )
              const forget = activeGroup?.activeTabId
                ? expectMovedTabSelection({
                    worktreeId,
                    tabId: activeGroup.activeTabId,
                    fromGroupId: activeGroup.id,
                    selection: tabSelectionKey(state, worktreeId)
                  })
                : () => {}
              const refused = () => {
                forget()
                failed()
              }
              setPending(true)
              if (
                !sendLayoutCommandToOwner(
                  worktreeId,
                  { type: 'arrangeProject', columns, rows, mode: next.layout, tabSets },
                  {
                    apply: (_result, origin) => {
                      if (layoutFramesFlowing(origin.framesKey)) {
                        forget()
                      }
                      arrangeWorkspacePaneLayouts(
                        worktreeId,
                        next.layout,
                        columns,
                        false,
                        keepGrouped
                      )
                      setPending(false)
                      setValue(next)
                    },
                    asToday: refused,
                    refused
                  }
                )
              ) {
                refused()
              }
            })().catch(failed)
          }}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ActiveWorkspaceTabLayoutMenu() {
  const worktreeId = useAppStoreKey('activeWorktreeId')
  const activeView = useAppStoreKey('activeView')
  const creating = useAppStoreFields(
    ['activeView', 'activePendingCreationId', 'pendingWorktreeCreations', 'startPages'],
    selectWorktreeCreationSurfaceShown
  )
  return worktreeId && activeView === 'terminal' && !creating ? (
    <WorkspaceTabLayoutMenu key={worktreeId} worktreeId={worktreeId} />
  ) : null
}
