import { ExternalLink } from 'lucide-react'
import { GiteaIcon } from '../../icons/GiteaIcon'
import { Trans } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  IntegrationCardDetails,
  IntegrationCardShell
} from '../presentation/integration-card-shell'
import {
  usePreflightCardStatuses,
  type ReviewProviderCardProps
} from './source-control-preflight-card-status'
import { i18n } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import { tokenProviderStatusLabel } from './token-source-control-status'
import { GiteaServerUrlForm } from './GiteaServerUrlForm'
import { RecheckButton } from './cli-source-control-integration-cards'
import { openAppHttpLink } from '@/lib/browser/navigation/app-http-link-open'

// Why: placeholders keep env var names verbatim in every language; tags let translators move them.
const GITEA_ENV_NAMES = { tokenEnv: 'ORCA_GITEA_TOKEN', baseUrlEnv: 'ORCA_GITEA_API_BASE_URL' }
const GITEA_ENV_COMPONENTS = {
  tokenEnv: <span className="font-mono text-[11px]" />,
  baseUrlEnv: <span className="font-mono text-[11px]" />
}

export { AzureDevOpsIntegrationCard } from './azure-devops-integration-card'
