import {
  useWorkspacePanePresentation,
  workspacePanePresentationKey
} from '../panel/workspace-pane-presentation'
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { SYNC_FIT_PANES_EVENT } from '@/constants/terminal'
import { tabGroupBodyAnchorName } from './tab-group-body-anchor'
import { subscribeTabGroupBodyRect, type TabGroupBodyRect } from './tab-group-body-geometry'
import { useTabGroupOverlayFrame } from './use-tab-group-overlay-frame'

const HAS_CSS_ANCHOR_POSITIONING =
  typeof CSS !== 'undefined' &&
  CSS.supports('position-anchor', '--orca-terminal-overlay-probe') &&
  CSS.supports('top', 'anchor(--orca-terminal-overlay-probe top)') &&
  CSS.supports('width', 'anchor-size(--orca-terminal-overlay-probe width)')
const MIN_OVERLAY_FIT_WIDTH_PX = 48
const MIN_OVERLAY_FIT_HEIGHT_PX = 24

function shouldUseCssAnchorPositioning(): boolean {
  return (
    HAS_CSS_ANCHOR_POSITIONING &&
    (globalThis as { __ORCA_WEB_CLIENT__?: boolean }).__ORCA_WEB_CLIENT__ !== true
  )
}

type RetainedPaneHostProps = {
  worktreeId: string
  groupId: string | undefined
  anchorId?: string
  isVisible: boolean
  measureWhileHidden?: boolean
  fitTerminal?: boolean
  /** Outside its group's DOM, so it carries the group's unfocused state for its own styling. */
  unfocusedSplitGroup?: boolean
  onFocusOwningGroup?: (groupId: string) => void
  /** Called with the host each time it turns visible, including when it mounts visible. */
  onShown?: (host: HTMLElement) => void
  children: React.ReactNode
  'data-terminal-overlay-tab-id'?: string
  'data-structured-agent-session-overlay-tab-id'?: string
}

export function RetainedPaneHost({
  worktreeId,
  groupId,
  anchorId = groupId,
  isVisible,
  measureWhileHidden = false,
  fitTerminal = false,
  unfocusedSplitGroup = false,
  onFocusOwningGroup,
  onShown,
  children,
  ...identity
}: RetainedPaneHostProps): React.JSX.Element {
  const presentation = useWorkspacePanePresentation((state) =>
    groupId ? state.panes[workspacePanePresentationKey(worktreeId, groupId)] : undefined
  )
  const splitPaneKey =
    anchorId && anchorId !== groupId ? workspacePanePresentationKey(worktreeId, anchorId) : null
  const paneMaximized = useWorkspacePanePresentation((state) =>
    splitPaneKey ? state.panes[splitPaneKey]?.maximized === true : false
  )
  useLayoutEffect(
    () => () => {
      if (splitPaneKey) {
        useWorkspacePanePresentation.getState().set(splitPaneKey, null)
      }
    },
    [splitPaneKey]
  )
  const floating = Boolean(presentation) || paneMaximized
  const position = floating ? 'fixed' : 'absolute'
  const anchorName = anchorId !== undefined ? tabGroupBodyAnchorName(anchorId) : undefined
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const [measuredFallbackRect, setMeasuredFallbackRect] = useState<TabGroupBodyRect | null>(null)
  // Why: a hidden host renders display:none, so it has no use for group geometry until shown.
  const measuresFallbackRect =
    anchorId !== undefined && !shouldUseCssAnchorPositioning() && (isVisible || measureWhileHidden)
  // Measure before mounting child xterms: child layout effects run first and would fit a placeholder rectangle.
  const [awaitsFirstFallbackRect, setAwaitsFirstFallbackRect] = useState(measuresFallbackRect)
  useLayoutEffect(() => {
    const container = floating ? document.documentElement : overlayRef.current?.parentElement
    if (!measuresFallbackRect || anchorId === undefined || !container) {
      setAwaitsFirstFallbackRect(false)
      return
    }
    return subscribeTabGroupBodyRect(anchorId, container, (rect) => {
      setMeasuredFallbackRect(rect)
      setAwaitsFirstFallbackRect(false)
    })
  }, [anchorId, measuresFallbackRect, floating, presentation])

  useLayoutEffect(() => {
    if (!fitTerminal || !isVisible || !anchorName) {
      return
    }
    const dispatchFitIfMeasurable = (): void => {
      const rect = overlayRef.current?.getBoundingClientRect()
      if (
        !rect ||
        rect.width < MIN_OVERLAY_FIT_WIDTH_PX ||
        rect.height < MIN_OVERLAY_FIT_HEIGHT_PX
      ) {
        return
      }
      window.dispatchEvent(new Event(SYNC_FIT_PANES_EVENT))
    }

    // Wait for real overlay dimensions after visibility changes so PTYs cannot remain fitted to a stale tiny width.
    const frameId = requestAnimationFrame(() => {
      dispatchFitIfMeasurable()
    })
    const retryId = window.setTimeout(() => {
      dispatchFitIfMeasurable()
    }, 50)
    const settledRetryId = window.setTimeout(() => {
      dispatchFitIfMeasurable()
    }, 150)
    return () => {
      cancelAnimationFrame(frameId)
      window.clearTimeout(retryId)
      window.clearTimeout(settledRetryId)
    }
  }, [anchorName, fitTerminal, isVisible, measuredFallbackRect])

  const style: React.CSSProperties = useMemo(
    () =>
      anchorName && shouldUseCssAnchorPositioning()
        ? {
            position,
            positionAnchor: anchorName,
            // An unresolved anchor must stay clipped instead of painting a content-sized pane.
            top: `anchor(${anchorName} top, 0px)`,
            left: `anchor(${anchorName} left, 0px)`,
            width: `anchor-size(${anchorName} width, 0px)`,
            height: `anchor-size(${anchorName} height, 0px)`,
            display: isVisible || measureWhileHidden ? 'flex' : 'none',
            opacity: isVisible ? 1 : 0,
            pointerEvents: isVisible ? 'auto' : 'none'
          }
        : anchorName
          ? {
              // Without CSS anchors, measure the group body so terminals fit real geometry without covering its tab strip.
              position,
              top: measuredFallbackRect?.top ?? 32,
              left: measuredFallbackRect?.left ?? 0,
              width: measuredFallbackRect?.width ?? '100%',
              height: measuredFallbackRect?.height ?? 'calc(100% - 32px)',
              display: isVisible || measureWhileHidden ? 'flex' : 'none',
              opacity: isVisible ? 1 : 0,
              pointerEvents: isVisible ? 'auto' : 'none'
            }
          : {
              position,
              top: 0,
              left: 0,
              width: 0,
              height: 0,
              display: 'none',
              pointerEvents: 'none'
            },
    [anchorName, isVisible, measuredFallbackRect, measureWhileHidden, position]
  )
  useLayoutEffect(() => {
    if (isVisible && overlayRef.current) {
      onShown?.(overlayRef.current)
    }
  }, [isVisible, onShown])
  const focusGroup = useCallback(() => {
    if (groupId !== undefined && onFocusOwningGroup) {
      onFocusOwningGroup(groupId)
    }
  }, [groupId, onFocusOwningGroup])

  const paneFrame = useTabGroupOverlayFrame(worktreeId, groupId)

  return (
    <>
      {paneMaximized && isVisible && (
        <div
          aria-hidden
          data-pane-maximize-backdrop=""
          className="fixed inset-0 z-[47] bg-black/55 backdrop-blur-md"
        />
      )}
      <div
        ref={overlayRef}
        style={
          paneMaximized
            ? {
                ...style,
                position: 'fixed',
                positionAnchor: undefined,
                left: 12,
                right: 12,
                top: 36,
                bottom: 36,
                width: 'auto',
                height: 'auto',
                zIndex: 48
              }
            : { ...style, zIndex: floating ? 46 : undefined }
        }
        data-pane-maximized={paneMaximized && isVisible ? '' : undefined}
        // Keep the retained session above its floating frame and below app dialogs.
        className="isolate z-10 min-h-0 min-w-0 overflow-hidden"
        data-retained-pane-host=""
        data-unfocused-split-group={unfocusedSplitGroup ? '' : undefined}
        {...paneFrame}
        {...identity}
        inert={!isVisible}
        aria-hidden={!isVisible}
        onPointerDown={focusGroup}
        onFocusCapture={focusGroup}
      >
        {awaitsFirstFallbackRect ? null : children}
      </div>
    </>
  )
}
