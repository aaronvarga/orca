import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { NativeChatMessage } from '../../../../../shared/native-chat/native-chat-types'
import { useNativeChatViewRef } from '../pane/ownership/native-chat-view-memory'

export const arrival = { duration: 240, easing: 'cubic-bezier(0.23,1,0.32,1)' }
export const labelEase = 'cubic-bezier(0.215,0.61,0.355,1)'
export const reveal = { duration: 190, easing: 'linear' }
export function canAnimate() {
  return !document.hidden && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function useReportArrivals(
  container: RefObject<HTMLDivElement | null>,
  messages: readonly NativeChatMessage[],
  key: string,
  enabled: boolean,
  visible: boolean
) {
  const previous = useRef<{ key: string; id?: string } | null>(null)
  const seen = useNativeChatViewRef(`report-arrivals:${key}`, new Set<string>())
  useLayoutEffect(() => {
    const last = previous.current
    previous.current = enabled && visible ? { key, id: messages.at(-1)?.id } : null
    if (
      !enabled ||
      !visible ||
      last?.key !== key ||
      last.id === previous.current?.id ||
      !container.current ||
      !canAnimate()
    ) {
      return
    }
    const at = last.id ? messages.findLastIndex((m) => m.id === last.id) : -1
    if (last.id && at === -1) {
      return
    }
    for (const message of messages.slice(Math.max(at + 1, messages.length - 4))) {
      if (seen.current.has(message.id)) {
        continue
      }
      seen.current.add(message.id)
      if (seen.current.size > 512) {
        seen.current.delete(seen.current.values().next().value!)
      }
      const el = container.current.querySelector<HTMLElement>(
        `[data-report-arrival="${CSS.escape(message.id)}"]`
      )
      if (!el) {
        continue
      }
      const from = message.role === 'user' ? 'calc(100% + 34px)' : '8px'
      el.animate(
        [
          { opacity: 0, transform: `translateY(${from})` },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        arrival
      )
    }
  }, [container, messages, enabled, visible, key, seen])
}

/** Existing words stay opaque when a reply first starts growing. */
export function useWordFadeArmed(fading: boolean): boolean {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!fading) {
      setArmed(false)
      return
    }
    const frame = requestAnimationFrame(() => setArmed(true))
    return () => cancelAnimationFrame(frame)
  }, [fading])
  return armed && fading
}
