export type TurnReport = {
  body: string
  outcome: string
  summary?: string
  changed?: string
  verified?: string
  next: string[]
}

const label =
  /^\s*(?:[-*]\s+)?(?:\*\*)?(outcome|tl;dr|changed|verified|next)(?:\*\*)?:(?:\*\*)?\s*(.*)$/i
const empty = /^(?:none|nothing|n\/a)\.?$/i

function tailStart(lines: string[]) {
  let fence = '',
    start = -1
  for (const [i, line] of lines.entries()) {
    const mark = /^\s*(?:>\s*)?(\x60{3,}|~{3,})(.*)$/.exec(line)
    if (fence) {
      if (mark && mark[1]!.startsWith(fence) && !mark[2]!.trim()) {
        fence = ''
      }
      continue
    }
    if (mark) {
      fence = mark[1]!
      start = -1
      continue
    }
    const name = label.exec(line)?.[1]?.toLowerCase()
    if (name === 'outcome' && start === -1) {
      start = i
    }
    if (!name && line.trim() && !/^\s*[-*]\s+/.test(line)) {
      start = -1
    }
  }
  return fence ? -2 : start
}

function parse(text: string): TurnReport | null {
  const lines = text.trimEnd().split(/\r?\n/)
  const start = tailStart(lines)
  if (start < 0) {
    return null
  }
  const fields = new Map<string, string>()
  const bullets: string[] = []
  for (const line of lines.slice(start)) {
    if (!line.trim()) {
      continue
    }
    const match = label.exec(line)
    if (!match) {
      const bullet = /^\s*[-*]\s+(.+)$/.exec(line)
      if (!bullet || fields.get('next') !== '') {
        return null
      }
      bullets.push(bullet[1]!.trim())
      continue
    }
    const key = match[1]!.toLowerCase()
    const value = match[2]!.trim()
    if (fields.has(key) || fields.has('next') || (!value && key !== 'next')) {
      return null
    }
    fields.set(key, value)
  }
  const outcome = fields.get('outcome')
  if (!outcome) {
    return null
  }
  const field = (key: string) => {
    const value = fields.get(key)
    return value && !empty.test(value) ? value : undefined
  }
  const next =
    field('next')
      ?.split(';')
      .map((s) => s.trim()) ?? bullets
  if (next.length > 3 || next.some((s) => !s) || (fields.get('next') === '' && !bullets.length)) {
    return null
  }
  return {
    body: lines.slice(0, start).join('\n').trimEnd(),
    outcome,
    summary: field('tl;dr'),
    changed: field('changed'),
    verified: field('verified'),
    next
  }
}

const cache = new WeakMap<object, { text: string; report: TurnReport | null }>()
export function nativeChatTurnReport(message: object, text: string): TurnReport | null {
  const known = cache.get(message)
  if (known?.text === text) {
    return known.report
  }
  const report = parse(text)
  cache.set(message, { text, report })
  return report
}

export function streamingReportBody(text: string): string {
  const lines = text.split(/\r?\n/)
  const last = lines
    .at(-1)!
    .trim()
    .replace(/^[-*]\s+/, '')
    .replace(/\*/g, '')
    .toLowerCase()
  const partial =
    last.length > 0 &&
    ['outcome:', 'tl;dr:', 'changed:', 'verified:', 'next:'].some((key) => key.startsWith(last))
  if (partial) {
    lines.pop()
  }
  const start = tailStart(lines)
  if (start === -2) {
    return text
  }
  if (start < 0) {
    return partial && 'outcome:'.startsWith(last) ? lines.join('\n').trimEnd() : text
  }
  const chunk = lines.join('\n')
  if (!parse(chunk) && !label.test(lines.at(-1) ?? '')) {
    return text
  }
  return lines.slice(0, start).join('\n').trimEnd()
}
