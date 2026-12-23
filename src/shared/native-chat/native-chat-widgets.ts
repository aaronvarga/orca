import { z } from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import type { NativeChatMessage } from './native-chat-types'

export const NATIVE_CHAT_WIDGET_LANGUAGE = 'orca-widget'
const statusSchema = lazyZodSchema(() =>
  z.enum(['running', 'needs-you', 'failed', 'done', 'waiting'])
)
const kindSchema = lazyZodSchema(() =>
  z.enum([
    'goal',
    'verification',
    'task',
    'agents',
    'wait',
    'review',
    'audit-findings',
    'handoff',
    'decisions',
    'ready-review',
    'project-audits',
    'project-findings'
  ])
)
const text = lazyZodSchema(() => z.string().min(1).max(8_000))
const rowSchema = lazyZodSchema(() =>
  z.object({
    id: z.string().min(1).max(160),
    title: text,
    status: statusSchema,
    detail: text.optional(),
    evidence: text.optional(),
    meta: text.optional(),
    severity: z.enum(['high', 'medium', 'low']).optional(),
    triage: z
      .enum(['unverified', 'verified', 'deferred', 'resolved', 'in-progress', 'dismissed'])
      .optional()
  })
)
const count = lazyZodSchema(() => z.number().int().min(0).max(1_000_000))
const widgetSchema = lazyZodSchema(() =>
  z.object({
    id: z.string().min(1).max(160),
    kind: kindSchema,
    title: text.optional(),
    summary: text,
    status: statusSchema,
    detail: text.optional(),
    progress: z
      .object({ total: count, done: count, running: count.optional(), failed: count.optional() })
      .refine(
        (value) =>
          value.total > 0 && value.done + (value.running ?? 0) + (value.failed ?? 0) <= value.total
      )
      .optional(),
    rows: z.array(rowSchema).max(50).optional(),
    question: z.object({ title: text, options: z.array(text).min(2).max(8) }).optional(),
    output: z.string().max(24_000).optional(),
    preview: z
      .object({ url: text.optional(), before: text.optional(), after: text.optional() })
      .optional()
  })
)

export type NativeChatWidget = z.infer<typeof widgetSchema>
export type NativeChatWidgetStatus = z.infer<typeof statusSchema>
export type NativeChatWidgetRow = z.infer<typeof rowSchema>

export function parseNativeChatWidget(text: string): NativeChatWidget | null {
  if (text.length > 80_000) {
    return null
  }
  try {
    const parsed = widgetSchema.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/** Only complete, explicitly typed assistant-authored fences become widgets. */
export function collectNativeChatWidgets(
  messages: readonly NativeChatMessage[]
): NativeChatWidget[] {
  const widgets = new Map<string, NativeChatWidget>()
  for (const message of messages) {
    if (message.role !== 'assistant') {
      continue
    }
    for (const block of message.blocks) {
      if (block.type !== 'text' || !block.text.includes('```orca-widget')) {
        continue
      }
      for (const match of block.text.matchAll(
        /^\s*```orca-widget[ \t]*\r?\n([\s\S]*?)^\s*```[ \t]*(?:\r?\n|$)/gm
      )) {
        const widget = parseNativeChatWidget(match[1] ?? '')
        if (widget) {
          const key = `${widget.kind}:${widget.id}`
          widgets.delete(key)
          widgets.set(key, widget)
        }
      }
    }
  }
  return [...widgets.values()].slice(-30)
}

export function isProjectChatWidget(widget: NativeChatWidget): boolean {
  return (
    widget.kind === 'project-audits' ||
    widget.kind === 'project-findings' ||
    widget.kind === 'audit-findings'
  )
}
