import {
  arrangeWorkspacePaneLayouts,
  workspaceChatTabSets,
  flattenWorkspaceTerminalPanes
} from './arrange-workspace-pane-layouts'
import { Button } from '@/components/ui/button'
import { expectMovedTabSelection } from '@/runtime/workspace-layout/intents/layout-owner-pane-intents'
import { tabSelectionKey } from '@/store/slices/tabs/moved-tab-selection'
import { layoutFramesFlowing } from '@/runtime/workspace-layout/frames/layout-frame-position'
import { arrangeWorkspaceTabsLocally } from './arrange-workspace-tabs-locally'
import { useRef, useState } from 'react'
import { ChevronDown, Grid2X2 } from 'lucide-react'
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
import { ORCA_LAYOUT_OWNER_IS_MAIN } from '../../../../../shared/workspace-layout/layout-owner-switch'
import { sendLayoutCommandToOwner } from '@/runtime/workspace-layout/commands/layout-owner-command'
import { runtimeEnvironmentIdUnlessTwin } from '@/lib/workspace/ownership/resolve-owner'

const DEFAULT_LAYOUT: TabLayout = { layout: 'auto-grid', columns: 2, rows: 2 }

export function WorkspaceTabLayoutMenu({ worktreeId }: { worktreeId: string }) {
  const trigger = useRef<HTMLButtonElement>(null)
  const t = useTranslate()
  const saved = useAppStore((state) => state.settings?.workspaceTabLayouts?.[worktreeId])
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
  const count = useAppStore((state) => state.unifiedTabsByWorktree[worktreeId]?.length ?? 0)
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
            <Button
              ref={trigger}
              variant="outline"
              size="sm"
              type="button"
              aria-label={label}
              disabled={count === 0 || pending}
            >
              <Grid2X2 className="size-4" />
              {layoutLabel}
              <ChevronDown className="size-3.5" />
            </Button>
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
              const applyLocally = () => {
                if (!arrangeWorkspaceTabsLocally(worktreeId, columns, rows, tabSets)) {
                  failed()
                  return
                }
                arrangeWorkspacePaneLayouts(worktreeId, next.layout, columns, true, keepGrouped)
                setPending(false)
                setValue(next)
              }
              if (
                !ORCA_LAYOUT_OWNER_IS_MAIN &&
                !runtimeEnvironmentIdUnlessTwin(state, worktreeId)
              ) {
                applyLocally()
                return
              }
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
  const worktreeId = useAppStore((state) => state.activeWorktreeId)
  const activeView = useAppStore((state) => state.activeView)
  const creating = useAppStore(selectWorktreeCreationSurfaceShown)
  return worktreeId && activeView === 'terminal' && !creating ? (
    <WorkspaceTabLayoutMenu key={worktreeId} worktreeId={worktreeId} />
  ) : null
}
