import { expect, test } from 'vitest'
import {
  moveCommandCenterSession,
  orderCommandCenterSessions,
  commandCenterColumns
} from './command-center-layout'
import { commandCenterPresentation } from '../../../../shared/ui-chrome/command-center-presentation'

test('reordering keeps every session and does not apply a retired incarnation order to its replacement', () => {
  const order = moveCommandCenterSession(
    ['host/a/1', 'host/b/1', 'host/c/1'],
    'host/c/1',
    'host/a/1'
  )
  expect(order).toEqual(['host/c/1', 'host/a/1', 'host/b/1'])
  expect(
    orderCommandCenterSessions(
      [{ id: 'host/a/2' }, { id: 'host/b/1' }, { id: 'host/c/1' }],
      order
    ).map((s) => s.id)
  ).toEqual(['host/c/1', 'host/b/1', 'host/a/2'])
})

test('automatic grids use one column on narrow screens and manual layouts keep requested columns', () => {
  expect(commandCenterColumns(commandCenterPresentation({ layout: 'auto-grid' }), 6, 300)).toBe(1)
  expect(
    commandCenterColumns(commandCenterPresentation({ layout: 'manual', columns: 4 }), 6, 300)
  ).toBe(4)
})

test('new command centers default to grouped columns and saved layouts survive', () => {
  expect(commandCenterPresentation({}).layout).toBe('auto-columns')
  expect(commandCenterPresentation({}).groupByProject).toBe(true)
  expect(commandCenterPresentation({ layout: 'auto-grid' }).layout).toBe('auto-grid')
  expect(commandCenterPresentation({ layout: 'triage-inbox' }).layout).toBe('triage-inbox')
})

test('triage inbox width, row detail and grouping survive saved presentation hydration', () => {
  const saved = commandCenterPresentation({
    layout: 'triage-inbox',
    triageInboxWidth: 615,
    triageInboxDetail: 'detailed',
    triageInboxGroupByProject: true
  })
  expect(commandCenterPresentation(JSON.parse(JSON.stringify(saved)))).toMatchObject({
    layout: 'triage-inbox',
    triageInboxWidth: 615,
    triageInboxDetail: 'detailed',
    triageInboxGroupByProject: true
  })
  expect(commandCenterPresentation({ layout: 'triage-inbox' })).toMatchObject({
    triageInboxWidth: 460,
    triageInboxDetail: 'standard',
    triageInboxGroupByProject: false
  })
})
