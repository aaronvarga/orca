import { app, ipcMain } from 'electron'
import { isFullTrustUIRenderer } from '../../ipc/ui'
import { sendToAllFullWindows } from '../../window/app-window-routing'
import { createForkReleaseMonitor } from '../releases/fork-release-monitor'
import {
  requestReleaseHead,
  getPlatformManifestStatus
} from '../releases/updater-release-readiness'
import { normalizeTagToVersion } from '../releases/updater-prerelease-feed'
import { isValidVersion, isPrereleaseVersion } from '../releases/updater-fallback'

let started = false

export function registerForkReleaseHandlers(): void {
  if (started) {
    return
  }
  started = true
  const monitor = createForkReleaseMonitor(
    app.getVersion(),
    () => fetchLatestStableReleaseTag({ requirePlatformManifest: false }),
    (status) => sendToAllFullWindows('updater:forkReleaseStatus', status)
  )
  for (const channel of ['updater:getForkReleaseStatus', 'updater:checkForkRelease']) {
    ipcMain.handle(channel, (event) => {
      if (!isFullTrustUIRenderer(event.sender)) {
        throw new Error('Unauthorized fork update sender')
      }
      return channel === 'updater:getForkReleaseStatus' ? monitor.getStatus() : monitor.check()
    })
  }
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const poll = async (): Promise<void> => {
    await monitor.check()
    if (!stopped) {
      timer = setTimeout(() => void poll(), 60 * 60 * 1000)
      timer.unref()
    }
  }
  app.once('will-quit', () => {
    stopped = true
    clearTimeout(timer)
  })
  void poll()
}

async function fetchLatestStableReleaseTag(
  options: { requirePlatformManifest?: boolean } = {}
): Promise<string | null> {
  try {
    // Resolve only the release-page redirect; installer redirects continue on to signed storage URLs.
    const latestUrl = 'https://github.com/stablyai/orca/releases/latest'
    const response = await requestReleaseHead(latestUrl)
    if (!response?.redirectUrl || response.statusCode < 300 || response.statusCode >= 400) {
      return null
    }
    const target = new URL(response.redirectUrl, latestUrl)
    const match = target.pathname.match(/^\/stablyai\/orca\/releases\/tag\/([^/]+)$/)
    if (target.origin !== 'https://github.com' || !match) {
      return null
    }
    const tag = decodeURIComponent(match[1])
    const version = normalizeTagToVersion(tag)
    if (!isValidVersion(version) || isPrereleaseVersion(version)) {
      return null
    }
    return options.requirePlatformManifest === false ||
      (await getPlatformManifestStatus(tag)).readiness === 'ready'
      ? tag
      : null
  } catch {
    return null
  }
}
