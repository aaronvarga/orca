import {
  parseNativeChatWidget,
  type NativeChatWidget
} from '../../../../../shared/native-chat/native-chat-widgets'

type ProjectWidget = { sessionId: string; workspaceId?: string; widget: NativeChatWidget }
const eventName = 'orca:project-chat-widgets'
const key = (projectId: string) => `orca:project-chat-widgets:v1:${projectId}`

export function readProjectWidgets(projectId: string): ProjectWidget[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key(projectId)) ?? '[]')
    if (!Array.isArray(stored)) {
      return []
    }
    return stored.flatMap((entry) => {
      if (!entry || typeof entry.sessionId !== 'string') {
        return []
      }
      const widget = parseNativeChatWidget(JSON.stringify(entry.widget))
      return widget
        ? [
            {
              sessionId: entry.sessionId,
              workspaceId: typeof entry.workspaceId === 'string' ? entry.workspaceId : undefined,
              widget
            }
          ]
        : []
    })
  } catch {
    return []
  }
}

export function rememberProjectWidgets(
  projectId: string,
  sessionId: string,
  widgets: NativeChatWidget[],
  workspaceId?: string
) {
  if (!widgets.length) {
    return
  }
  try {
    const rows = new Map(
      readProjectWidgets(projectId).map((row) => [
        `${row.sessionId}:${row.widget.kind}:${row.widget.id}`,
        row
      ])
    )
    for (const widget of widgets) {
      rows.set(`${sessionId}:${widget.kind}:${widget.id}`, { sessionId, workspaceId, widget })
    }
    const storageKey = key(projectId)
    const serialized = JSON.stringify([...rows.values()].slice(-60))
    if (localStorage.getItem(storageKey) === serialized) {
      return
    }
    localStorage.setItem(storageKey, serialized)
    window.dispatchEvent(new Event(eventName))
  } catch {
    // The transcript remains the source of truth if local cache storage is unavailable.
  }
}

export function subscribeProjectWidgets(listener: () => void) {
  window.addEventListener(eventName, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(eventName, listener)
    window.removeEventListener('storage', listener)
  }
}
