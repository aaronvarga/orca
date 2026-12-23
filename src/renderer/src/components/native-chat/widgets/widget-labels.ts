import type { Translate } from '@/i18n/use-translate'
import type { NativeChatWidget } from '../../../../../shared/native-chat/native-chat-widgets'

export function titleFor(kind: NativeChatWidget['kind'], t: Translate) {
  switch (kind) {
    case 'goal':
      return t('chat.widgets.goal', 'Goal')
    case 'verification':
      return t('chat.widgets.verification', 'Verification checklist')
    case 'task':
      return t('chat.widgets.task', 'Background task')
    case 'agents':
      return t('chat.widgets.agents', 'Agent activity')
    case 'wait':
      return t('chat.widgets.wait', 'Scheduled wait')
    case 'review':
      return t('chat.widgets.review', 'Review gate')
    case 'audit-findings':
      return t('chat.widgets.auditFindings', 'Audit findings')
    case 'handoff':
      return t('chat.widgets.handoff', 'Session continuation')
    case 'decisions':
      return t('chat.widgets.decisions', 'Decision history')
    case 'ready-review':
      return t('chat.widgets.readyReview', 'Ready for your review')
    case 'project-audits':
      return t('chat.widgets.projectAudits', 'Project audits')
    case 'project-findings':
      return t('chat.widgets.projectFindings', 'Project findings')
  }
}

export function actionFor(widget: NativeChatWidget, t: Translate): string | null {
  if (widget.status !== 'failed' && widget.status !== 'needs-you') {
    return null
  }
  switch (widget.kind) {
    case 'wait':
      return t('chat.widgets.fixAccess', 'Fix access')
    case 'handoff':
      return t('chat.widgets.retryHandoff', 'Retry handoff')
    case 'review':
      return t('chat.widgets.decideFinding', 'Decide on disputed finding')
    case 'task':
      return widget.status === 'failed'
        ? widget.progress?.failed
          ? t('chat.widgets.rerunFailedCount', 'Rerun the {{count}} failed', {
              count: widget.progress.failed
            })
          : t('chat.widgets.rerunFailed', 'Rerun the failed work')
        : t('chat.widgets.checkOnTask', 'Check on it')
    case 'audit-findings':
      return t('chat.widgets.investigate', 'Investigate')
    case 'ready-review':
      return t('chat.widgets.requestChanges', 'Request changes')
    case 'agents':
      return t('chat.widgets.checkAgent', 'Check on worker')
    case 'project-audits':
      return t('chat.widgets.checkAudit', 'Check audit')
    case 'goal':
      return t('chat.widgets.reviewGoal', 'Review the goal')
    case 'decisions':
    case 'project-findings':
    case 'verification':
      return null
  }
}
