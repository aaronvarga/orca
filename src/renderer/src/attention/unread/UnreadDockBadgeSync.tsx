import { useEffect, useRef, type ReactElement } from 'react'
import { useAgentBucketCounts } from '@/components/dashboard/bucket-counts/useAgentBucketCounts'
import { useAppStoreKey } from '@/store/use-app-store-keys'

function setUnreadDockBadgeCountBestEffort(count: number): void {
  const setBadge = window.api?.app?.setUnreadDockBadgeCount
  if (!setBadge) {
    return
  }
  void setBadge(count).catch(() => {
    // Dock sync is best-effort chrome; stale badge state should not affect app use.
  })
}

function ActiveUnreadDockBadgeSync(): null {
  const attentionCount = Math.min(100, useAgentBucketCounts().attention)

  useEffect(() => {
    setUnreadDockBadgeCountBestEffort(attentionCount)
  }, [attentionCount])

  return null
}

/** Renders nothing; its own subscription keeps count changes from rerendering the App root, and when off it mounts no badge selector. */
export function UnreadDockBadgeSync(): ReactElement | null {
  const enabled = useAppStoreKey(
    'settings',
    (settings) => settings?.notifications?.dockUnreadBadge === true
  )
  const wasEnabledRef = useRef(false)

  // Clear only when the user turns the setting off; window teardown hands off in main via UnreadDockBadgeCoordinator.
  useEffect(() => {
    if (enabled) {
      wasEnabledRef.current = true
    } else if (wasEnabledRef.current) {
      wasEnabledRef.current = false
      setUnreadDockBadgeCountBestEffort(0)
    }
  }, [enabled])

  if (!enabled) {
    return null
  }
  return <ActiveUnreadDockBadgeSync />
}
