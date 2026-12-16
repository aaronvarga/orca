import type { TerminalPaneHeaderOverlayProps } from './terminal-pane-header-overlay-props'
import type { SessionRestoredBannerPaneReasons } from '../session-restore/session-restored-banner-pane-state'
import { TerminalPaneRecentImages } from './TerminalRecentImages'
import { WorkspacePaneToolbar } from '@/components/tab-group/panel/WorkspacePaneToolbar'
import { useAppStoreEntry, useAppStoreKey } from '@/store/use-app-store-keys'
import { ImeInput } from '@/lib/text-input/ime/ime-text-field'
import { MessageSquarePlus, SquareSplitVertical, SquareTerminal, X } from 'lucide-react'
import type { ManagedPane } from '@/lib/pane-manager/pane-manager-types'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import {
  canCloseTerminalPane,
  terminalPaneCloseLabel
} from '../layout/close/terminal-pane-close-affordance'
import { isImeCompositionKeyDown } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import { TerminalPaneHeaderDropSurface } from '../input/file-drop/TerminalPaneHeaderDropSurface'
import { TerminalPaneResumeInChatButton } from '../chat/TerminalPaneResumeInChatButton'
import { makePaneKey } from '../../../../../shared/workspace-layout/stable-pane-id'
import { NativeChatSettingsButton } from '../../native-chat/appearance/NativeChatSettingsButton'
import { PaneHeaderTitle } from './PaneHeaderTitle'
import { usePaneHeaderTabSources } from './use-pane-header-title'
import {
  SESSION_RESTORED_BANNER_TEXT,
  SESSION_RESUME_UNAVAILABLE_BANNER_TEXT
} from '../session-restore/SessionRestoredBanner'

function restoredNotice(reasons: SessionRestoredBannerPaneReasons, paneId: number): string | null {
  const reason = reasons.get(paneId)
  if (!reason) {
    return null
  }
  return reason === 'resume-unavailable'
    ? SESSION_RESUME_UNAVAILABLE_BANNER_TEXT
    : SESSION_RESTORED_BANNER_TEXT
}

export default function TerminalPaneHeaderOverlay({
  tabId,
  worktreeId,
  cwd,
  showAlwaysOnHeaders,
  showSplitButton = true,
  isTabPinned,
  paneCount,
  hasPaneHeader,
  activePaneId,
  chatPaneHeader = null,
  panes,
  paneTitles,
  sessionRestoredBannerPaneIds,
  paneTitleOverlayRects,
  renamingPaneId,
  renameValue,
  renameInputRef,
  titleUsesLightSurface,
  paneTitleBackground,
  terminalContentVisible,
  hiddenStartupStyle,
  managerRef,
  paneTransportsRef,
  canShowTerminal,
  onShowTerminal,
  canResumeInNewNativeChat,
  canContinueAgentSessionInNewSession,
  onContinueAgentSessionInNewSession,
  onSplitPane,
  onBeginPaneDrag,
  onActivatePaneTitleInteraction,
  onPaneTitleContextMenu,
  onStartRename,
  onRemoveTitle,
  onClosePane,
  onRenameValueChange,
  onRenameSubmit,
  onRenameCancel,
  onRenameBlur
}: TerminalPaneHeaderOverlayProps): React.JSX.Element {
  const t = useTranslate()
  const recentImagesEnabled =
    useAppStoreKey('settings', (s) => s?.terminalDroppedImagesPreview) !== false
  const tabSources = usePaneHeaderTabSources(tabId, worktreeId)
  const groupId = useAppStoreEntry(
    'unifiedTabsByWorktree',
    worktreeId,
    (tabs) => tabs?.find((tab) => tab.contentType === 'terminal' && tab.entityId === tabId)?.groupId
  )
  const splitRightLabel = t(
    'auto.components.terminal.pane.TerminalContextMenu.20e565d865',
    'Split Terminal Right'
  )

  const renderPaneHeader = (
    pane: ManagedPane,
    chips: React.JSX.Element | null
  ): React.JSX.Element | null => {
    const title = paneTitles[pane.id]
    const isEditing = renamingPaneId === pane.id
    const overlayRect = paneTitleOverlayRects[pane.id]
    const isActivePane = activePaneId === pane.id
    const chatHeader = chatPaneHeader?.paneId === pane.id ? chatPaneHeader : null
    const isChromeless = showAlwaysOnHeaders && !title && !isEditing && !hasPaneHeader
    const showHeader =
      overlayRect && (showAlwaysOnHeaders || hasPaneHeader || Boolean(title) || isEditing)
    const closeLabel = terminalPaneCloseLabel(paneCount, t)
    // Titled split panes use X to clear titles; titled single panes still need a close control.
    const showCloseButton =
      showAlwaysOnHeaders &&
      (paneCount > 1 ? !title : canCloseTerminalPane({ paneCount, showSplitButton, isTabPinned }))
    if (!showHeader || !overlayRect) {
      return null
    }

    return (
      <TerminalPaneHeaderDropSurface
        destination={{ pane, tabId, worktreeId, cwd, managerRef, paneTransportsRef }}
        className="pane-title-bar"
        data-terminal-tab-id={tabId}
        data-pane-title-leaf-id={pane.leafId}
        data-pane-prevent-terminal-focus=""
        data-pane-title-surface={chatHeader?.surface}
        {...(isActivePane ? { 'data-active-pane': '' } : {})}
        {...(isChromeless ? { 'data-chromeless': '' } : {})}
        {...(isEditing ? { 'data-editing': '' } : {})}
        {...(hasPaneHeader ? { 'data-pane-header': '' } : {})}
        onPointerDownCapture={
          title || isEditing || hasPaneHeader
            ? (event) => {
                if (event.target instanceof Node && event.currentTarget.contains(event.target)) {
                  onActivatePaneTitleInteraction(pane.id)
                }
              }
            : undefined
        }
        onContextMenuCapture={(event) => onPaneTitleContextMenu(event, pane.id)}
        style={{
          left: overlayRect.left,
          top: overlayRect.top,
          width: overlayRect.width,
          ['--orca-pane-title-bg' as string]: chatHeader?.titleBg
        }}
      >
        {isEditing ? (
          <ImeInput
            ref={renameInputRef}
            className="pane-title-input"
            aria-label={t('auto.components.terminal.pane.TerminalPane.7dbbfcbecc', 'Pane title')}
            placeholder={t('auto.components.terminal.pane.TerminalPane.7dbbfcbecc', 'Pane title')}
            value={renameValue}
            onChange={(event) => onRenameValueChange(event.target.value)}
            onKeyDown={(event) => {
              // Wait for non-composition Enter so accepting a CJK IME candidate cannot commit the rename.
              if (isImeCompositionKeyDown(event)) {
                return
              }
              if (event.key === 'Enter') {
                onRenameSubmit()
              } else if (event.key === 'Tab') {
                // Commit Tab explicitly because headless/SSH focus may not blur; submitting closes the editor and makes later blur inert.
                onRenameSubmit()
              } else if (event.key === 'Escape') {
                onRenameCancel()
              }
            }}
            onBlur={onRenameBlur}
          />
        ) : (
          <>
            <div className="pane-title-main flex min-w-0 flex-1 self-stretch">
              {hasPaneHeader ? (
                <PaneHeaderTitle
                  tabId={tabId}
                  leafId={pane.leafId}
                  paneId={pane.id}
                  isActivePane={isActivePane}
                  userTitle={title}
                  folderPath={cwd}
                  tabSources={tabSources}
                  notice={restoredNotice(sessionRestoredBannerPaneIds, pane.id)}
                  onStartRename={onStartRename}
                />
              ) : title ? (
                <button
                  type="button"
                  className="pane-title-text"
                  onClick={() => onStartRename(pane.id)}
                  aria-label={t(
                    'auto.components.terminal.pane.TerminalPane.cc5a2dc706',
                    'Edit pane title: {{value0}}',
                    { value0: title }
                  )}
                >
                  {title}
                </button>
              ) : null}
              {paneCount > 1 && !isChromeless && (
                <div
                  className="pane-title-drag-handle"
                  aria-hidden="true"
                  onPointerDown={(event) => {
                    onBeginPaneDrag(pane.id, event.currentTarget, event.nativeEvent)
                  }}
                />
              )}
              {showAlwaysOnHeaders && !(isActivePane && canShowTerminal) && chips}
            </div>
            {/* Actions belong to the active tab; visible inactive groups show titles only. */}
            {showAlwaysOnHeaders ? (
              <div className="pane-title-actions flex shrink-0 items-center">
                {canContinueAgentSessionInNewSession && isActivePane ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="pane-title"
                        size="icon-xs"
                        aria-label={t(
                          'components.agentSessionContinuation.handOffToAnotherAgent',
                          'Hand off to agent'
                        )}
                        onClick={(event) => {
                          event.stopPropagation()
                          onContinueAgentSessionInNewSession?.(pane)
                        }}
                      >
                        <MessageSquarePlus className="size-3" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" sideOffset={4}>
                      {t(
                        'components.agentSessionContinuation.handOffToAnotherAgent',
                        'Hand off to agent'
                      )}
                    </TooltipContent>
                  </Tooltip>
                ) : null}
                {canShowTerminal && isActivePane ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="pane-title"
                        size="icon-xs"
                        aria-label={t(
                          'components.native-chat.toggle.showTerminal',
                          'Show terminal'
                        )}
                        onClick={(event) => {
                          event.stopPropagation()
                          onShowTerminal?.()
                        }}
                      >
                        <SquareTerminal className="size-3" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" sideOffset={4}>
                      {t('components.native-chat.toggle.showTerminal', 'Show terminal')}
                    </TooltipContent>
                  </Tooltip>
                ) : canResumeInNewNativeChat && isActivePane ? (
                  <TerminalPaneResumeInChatButton
                    tabId={tabId}
                    worktreeId={worktreeId}
                    paneKey={makePaneKey(tabId, pane.leafId)}
                  />
                ) : null}
                {showAlwaysOnHeaders && showSplitButton && groupId ? (
                  <WorkspacePaneToolbar
                    worktreeId={worktreeId}
                    groupId={groupId}
                    onClose={() => onClosePane(pane.id)}
                    canClose={showCloseButton}
                    onSplit={(direction) =>
                      onSplitPane(
                        pane,
                        direction === 'down' ? 'horizontal' : 'vertical',
                        direction === 'left'
                      )
                    }
                    onEqualize={
                      paneCount > 1 ? () => managerRef.current?.equalizePaneSizes() : undefined
                    }
                  />
                ) : showAlwaysOnHeaders && showSplitButton ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="pane-title"
                        size="icon-xs"
                        data-contextual-tour-target={
                          isActivePane ? 'terminal-pane-split-target' : undefined
                        }
                        aria-label={splitRightLabel}
                        onClick={(event) => {
                          event.stopPropagation()
                          onSplitPane(pane, 'vertical')
                        }}
                      >
                        <SquareSplitVertical className="size-3" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" sideOffset={4}>
                      {splitRightLabel}
                    </TooltipContent>
                  </Tooltip>
                ) : null}
                {title ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="pane-title-close"
                        size="icon-xs"
                        onClick={(event) => {
                          event.stopPropagation()
                          onRemoveTitle(pane.id)
                        }}
                        aria-label={t(
                          'auto.components.terminal.pane.TerminalPane.f984ab2a30',
                          'Remove pane title: {{value0}}',
                          { value0: title }
                        )}
                      >
                        <X className="size-3" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" sideOffset={4}>
                      {t('auto.components.terminal.pane.TerminalPane.ac112e9036', 'Remove title')}
                    </TooltipContent>
                  </Tooltip>
                ) : null}
                {showCloseButton && !(showAlwaysOnHeaders && showSplitButton && groupId) ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="pane-title-close"
                        size="icon-xs"
                        onClick={(event) => {
                          event.stopPropagation()
                          onClosePane(pane.id)
                        }}
                        aria-label={closeLabel}
                      >
                        <X className="size-3" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" sideOffset={4}>
                      {closeLabel}
                    </TooltipContent>
                  </Tooltip>
                ) : null}
                {canShowTerminal && isActivePane ? <NativeChatSettingsButton /> : null}
              </div>
            ) : null}
          </>
        )}
      </TerminalPaneHeaderDropSurface>
    )
  }

  return (
    <div
      className="pane-title-overlay-layer"
      data-pane-title-surface={titleUsesLightSurface ? 'light' : 'dark'}
      style={{
        display: terminalContentVisible ? undefined : 'none',
        ['--orca-pane-title-bg' as string]: paneTitleBackground,
        ...hiddenStartupStyle
      }}
    >
      {panes.map((pane) => (
        <TerminalPaneRecentImages
          key={makePaneKey(tabId, pane.leafId)}
          pane={pane}
          worktreeId={worktreeId}
          worktreePath={cwd}
          sourceTabId={tabId}
          enabled={recentImagesEnabled && terminalContentVisible}
          renderHeader={(chips) => renderPaneHeader(pane, chips)}
        />
      ))}
    </div>
  )
}
