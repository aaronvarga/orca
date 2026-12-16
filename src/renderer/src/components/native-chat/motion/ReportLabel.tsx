import { useLayoutEffect, useRef, useState } from 'react'
import { arrival, canAnimate, labelEase, reveal } from './native-chat-motion'
import './report.css'

export function ReportLabel({ text, ticker = false }: { text: string; ticker?: boolean }) {
  const [{ shown, group }, setShown] = useState({ shown: text, group: 0 })
  const ref = useRef<HTMLSpanElement>(null)
  const last = useRef(-Infinity)
  useLayoutEffect(() => {
    if (shown === text) {
      return
    }
    const update = () =>
      setShown({
        shown: text,
        group: !canAnimate() ? 0 : ticker && text.startsWith(shown) ? group : group + 1
      })
    // Let a swap finish, then show only the newest update.
    const wait = last.current + 260 - performance.now()
    if (wait > 0 && canAnimate()) {
      const timer = window.setTimeout(update, wait)
      return () => window.clearTimeout(timer)
    }
    update()
    return undefined
  }, [text, shown, group, ticker])

  const previous = useRef(shown)
  useLayoutEffect(() => {
    const el = ref.current
    const old = previous.current
    previous.current = shown
    if (!el || old === shown || !canAnimate() || (ticker && shown.startsWith(old))) {
      return
    }
    last.current = performance.now()
    const fades = Array.from(
      el.closest('button')?.querySelectorAll('[data-report-detail]') ?? [],
      (detail) => detail.animate([{ opacity: 0 }, { opacity: 1 }], reveal)
    )
    const ghost = document.createElement('span')
    ghost.className = el.className
    ghost.textContent = old
    ghost.setAttribute('aria-hidden', 'true')
    ghost.style.position = 'absolute'
    ghost.style.pointerEvents = 'none'
    el.before(ghost)
    const from = ghost.offsetWidth
    ghost.style.maxWidth = '100%'
    const to = el.offsetWidth
    const leave = ghost.animate(
      [
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 0, transform: 'translateY(-10px)' }
      ],
      { duration: 200, easing: labelEase }
    )
    leave.onfinish = () => ghost.remove()
    const enter = el.animate(
      [
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ],
      { duration: 260, easing: labelEase }
    )
    const glide = el.animate([{ width: `${from}px` }, { width: `${to}px` }], arrival)
    return () => {
      for (const fade of fades) {
        fade.cancel()
      }
      leave.cancel()
      enter.cancel()
      glide.cancel()
      ghost.remove()
    }
  }, [shown, ticker])
  const words = group > 0 && shown.length <= 320 ? Array.from(shown.matchAll(/\s*\S+/g)) : null
  return (
    <span className="relative inline-flex max-w-full overflow-hidden align-bottom">
      <span ref={ref} className="inline-block truncate">
        {words
          ? words.map((word, index) => (
              <span
                key={`${group}-${word.index}`}
                data-report-word
                style={{ animationDelay: `${index * Math.min(28, 600 / words.length)}ms` }}
              >
                {word[0]}
              </span>
            ))
          : shown}
      </span>
    </span>
  )
}
