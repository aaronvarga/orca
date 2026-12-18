import { expect, it } from 'vitest'
import { automaticReviewPermissionMode } from './review-permissions'
import type { Recipe } from './model'

it('allows unattended full access only for the explicitly configured project and agent', () => {
  const action: Recipe = {
    id: 'review',
    label: 'Review',
    agent: 'claude',
    reason: 'Review requested',
    prompt: '/review',
    disabled: false,
    permissionMode: 'full-access'
  }
  const data = {
    recipes: [
      { project: '', action },
      { project: 'project-a', action }
    ]
  }
  expect(automaticReviewPermissionMode(data, 'project-a', 'claude')).toBe('full-access')
  expect(automaticReviewPermissionMode(data, 'project-b', 'claude')).toBe('auto')
  expect(automaticReviewPermissionMode(data, '', 'claude')).toBe('auto')
  expect(automaticReviewPermissionMode(data, 'project-a', 'codex')).toBe('auto')
  expect(automaticReviewPermissionMode(data, 'project-a', 'gemini')).toBe('ask')
})
