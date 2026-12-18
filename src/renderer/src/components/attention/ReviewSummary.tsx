import { useTranslate } from '@/i18n/use-translate'
import type { Entry } from '../../../../shared/attention/model'

export function ReviewSummary({
  entry: e,
  review: v
}: {
  entry: Entry
  review: NonNullable<Entry['review']>
}) {
  const t = useTranslate()
  const details: string[] = []
  if (e.dismissed) {
    return t('providerActivity.dismissed', 'Dismissed')
  }
  if (v.draft) {
    details.push(t('providerActivity.draft', 'Draft'))
  }
  if (v.state === 'requested') {
    if (e.approved) {
      details.push(t('providerActivity.prApproved', 'PR approved'))
    }
    details.push(
      e.requestedAccount
        ? t('providerActivity.requestedFrom', 'Review requested from @{{account}}', {
            account: e.requestedAccount
          })
        : e.reasons[0]
    )
  } else if (v.state === 'approved') {
    details.push(t('providerActivity.youApproved', 'You approved'))
  } else if (v.state === 'feedback') {
    details.push(t('providerActivity.youReviewed', 'You left feedback'))
  }
  if (e.followUp && e.followUp !== 'New commits') {
    details.push(e.followUp)
  }
  if (v.head && e.head && v.head !== e.head) {
    details.push(
      v.newCommits
        ? t('providerActivity.newCommits', 'New commits ({{total}})', { total: v.newCommits })
        : t('providerActivity.updatedCode', 'Code updated')
    )
  }
  if (v.resolved) {
    details.push(
      t('providerActivity.resolvedThreads', 'Resolved threads ({{total}})', { total: v.resolved })
    )
  }
  return details.join(' · ')
}
