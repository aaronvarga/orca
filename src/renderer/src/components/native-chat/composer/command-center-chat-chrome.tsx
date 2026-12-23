import { createContext, useContext, useState } from 'react'

export const CommandCenterChatChrome = createContext<{
  statusSlot: HTMLElement | null
  setStatusSlot: (element: HTMLElement | null) => void
  detailsOpen: boolean
  fullComposer?: boolean
} | null>(null)

export function useCommandCenterComposer(idle: boolean, steerAvailable: boolean) {
  const chrome = useContext(CommandCenterChatChrome)
  const [focused, setFocused] = useState(false)
  const [heldExpanded, setHeldExpanded] = useState(false)
  const holdExpanded =
    !!chrome && !chrome.fullComposer && steerAvailable && (heldExpanded || focused || !idle)
  if (heldExpanded !== holdExpanded) {
    setHeldExpanded(holdExpanded)
  }
  return {
    chrome,
    compact: !!chrome && !chrome.fullComposer && idle && !focused && !holdExpanded,
    focusHandlers:
      chrome && !chrome.fullComposer
        ? {
            onFocusCapture: () => setFocused(true),
            onBlurCapture: (event: React.FocusEvent<HTMLDivElement>) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setFocused(false)
              }
            }
          }
        : {}
  }
}
