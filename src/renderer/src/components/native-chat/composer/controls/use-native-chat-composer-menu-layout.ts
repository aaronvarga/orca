import { useLayoutEffect, useState, type RefObject, type CSSProperties } from 'react'

/** Portaled menus still fit their owning split, even when the app window is wide. */
export function useNativeChatComposerMenuLayout(
  trigger: RefObject<HTMLButtonElement | null>,
  open?: boolean
) {
  const [layout, setLayout] = useState<{ style?: CSSProperties; alignOffset?: number }>({})
  useLayoutEffect(() => {
    const button = trigger.current
    const composer = button?.closest<HTMLElement>('.native-chat-composer-layout')
    if (!button || !composer) {
      return
    }
    const measure = () => {
      const box = composer.getBoundingClientRect()
      const next =
        box.width <= 560
          ? {
              style: { width: Math.max(0, box.width - 12) },
              alignOffset: box.left + 6 - button.getBoundingClientRect().left
            }
          : {}
      setLayout(next)
    }
    const resize = new ResizeObserver(measure)
    resize.observe(composer)
    measure()
    return () => resize.disconnect()
  }, [trigger, open])
  return layout
}
