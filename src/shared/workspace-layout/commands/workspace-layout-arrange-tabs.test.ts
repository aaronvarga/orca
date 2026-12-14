import { applyLayoutCommand } from '../workspace-layout-commands'
import { describe, expect, it } from 'vitest'
import { build, testContext, WS } from './workspace-layout-command.test-fixture'

describe('arrangeTabs', () => {
  it('tiles open tabs without replacing their sessions, and keeps overflow tabs', () => {
    const context = testContext()
    const { model } = build(
      context,
      ['a', 'b', 'c', 'd', 'e'].map((tabId) => ({
        type: 'createTerminalTab',
        workspace: WS,
        tabId
      }))
    )
    const { model: arranged } = build(
      context,
      [{ type: 'arrangeTabs', workspace: WS, columns: 2, rows: 2 }],
      model
    )
    const workspace = arranged.workspaces[WS]!
    expect(workspace.tabs).toEqual(model.workspaces[WS]!.tabs)
    expect(workspace.leaves).toEqual(model.workspaces[WS]!.leaves)
    expect(workspace.groups.map((group) => group.tabOrder)).toEqual([
      ['a', 'e'],
      ['b'],
      ['c'],
      ['d']
    ])
    expect(workspace.groupLayout).toMatchObject({
      type: 'split',
      direction: 'vertical',
      ratio: 0.5,
      first: { type: 'split', direction: 'horizontal', ratio: 0.5 },
      second: { type: 'split', direction: 'horizontal', ratio: 0.5 }
    })
    const { model: stacked } = build(
      context,
      [{ type: 'arrangeTabs', workspace: WS, columns: 1, rows: 1 }],
      arranged
    )
    expect(stacked.workspaces[WS]!.groups.map((group) => group.tabOrder)).toEqual([
      ['a', 'e', 'b', 'c', 'd']
    ])
  })

  it('keeps tabs excluded by the client visibility projection', () => {
    const context = testContext()
    const { model } = build(context, [
      { type: 'createTerminalTab', workspace: WS, tabId: 'terminal' },
      {
        type: 'openEditorTab',
        workspace: WS,
        tabId: 'editor',
        fileId: '/w/a.ts',
        contentType: 'editor'
      }
    ])
    const { model: arranged } = build(
      { ...context, visibility: { tab: (tab) => tab.kind === 'terminal' } },
      [{ type: 'arrangeTabs', workspace: WS, columns: 2, rows: 1 }],
      model
    )
    expect(arranged.workspaces[WS]!.groups.map((group) => group.tabOrder)).toEqual([
      ['terminal'],
      ['editor']
    ])
    expect(arranged.workspaces[WS]!.tabs).toEqual(model.workspaces[WS]!.tabs)
  })
})

it('arranges a project without breaking chat bundles or replacing terminal leaves', () => {
  const context = testContext()
  const { model } = build(context, [
    ...['chat-a', 'chat-b', 'terminal'].map((tabId) => ({
      type: 'createTerminalTab' as const,
      workspace: WS,
      tabId
    })),
    {
      type: 'splitPane',
      workspace: WS,
      tabId: 'terminal',
      leafId: '00000000-0000-4000-8000-000000000003',
      direction: 'horizontal',
      newLeafId: '00000000-0000-4000-8000-000000000004'
    },
    {
      type: 'splitPane',
      workspace: WS,
      tabId: 'terminal',
      leafId: '00000000-0000-4000-8000-000000000004',
      direction: 'horizontal',
      newLeafId: '00000000-0000-4000-8000-000000000005'
    }
  ])
  const { model: next } = build(
    context,
    [
      {
        type: 'arrangeProject',
        workspace: WS,
        columns: 2,
        rows: 1,
        mode: 'auto-columns',
        tabSets: [['chat-a', 'chat-b']]
      }
    ],
    model
  )
  const workspace = next.workspaces[WS]!
  expect(workspace.groups.map((group) => group.tabOrder)).toEqual([
    ['chat-a', 'chat-b'],
    ['terminal']
  ])
  expect(workspace.leaves).toEqual(model.workspaces[WS]!.leaves)
  expect(workspace.tabs.map((tab) => [tab.id, tab.entityId])).toEqual([
    ['chat-a', 'chat-a'],
    ['chat-b', 'chat-b'],
    ['terminal', 'terminal']
  ])
  expect(workspace.tabs.find((tab) => tab.id === 'terminal')).toMatchObject({
    panes: {
      root: {
        type: 'split',
        direction: 'vertical',
        ratio: 1 / 3,
        first: { type: 'leaf', leafId: '00000000-0000-4000-8000-000000000003' },
        second: {
          type: 'split',
          direction: 'vertical',
          ratio: 0.5,
          first: { type: 'leaf', leafId: '00000000-0000-4000-8000-000000000004' },
          second: { type: 'leaf', leafId: '00000000-0000-4000-8000-000000000005' }
        }
      }
    }
  })
})

it('refuses overlapping session bundles before changing a project layout', () => {
  const context = testContext()
  const { model } = build(
    context,
    ['a', 'b'].map((tabId) => ({ type: 'createTerminalTab' as const, workspace: WS, tabId }))
  )
  const before = JSON.stringify(model)
  expect(
    applyLayoutCommand(
      model,
      {
        type: 'arrangeProject',
        workspace: WS,
        columns: 2,
        rows: 1,
        mode: 'auto-grid',
        tabSets: [['a', 'b'], ['b']]
      },
      context
    )
  ).toEqual({ ok: false, code: 'invalid_params' })
  expect(JSON.stringify(model)).toBe(before)
})

it('refuses to rearrange groups owned by another window without mutating the model', () => {
  const context = testContext()
  const { model } = build(context, [
    { type: 'createTerminalTab', workspace: WS, tabId: 'a' },
    { type: 'createTerminalTab', workspace: WS, tabId: 'b' },
    { type: 'arrangeTabs', workspace: WS, columns: 2, rows: 1 }
  ])
  const hiddenGroup = model.workspaces[WS]!.groups[1].id
  const before = JSON.stringify(model)
  expect(
    applyLayoutCommand(
      model,
      {
        type: 'arrangeProject',
        workspace: WS,
        columns: 1,
        rows: 1,
        mode: 'auto-grid',
        tabSets: []
      },
      {
        ...context,
        visibility: { tab: (tab) => tab.id !== 'b', group: (id) => id !== hiddenGroup }
      }
    )
  ).toEqual({ ok: false, code: 'invalid_params' })
  expect(JSON.stringify(model)).toBe(before)
})
