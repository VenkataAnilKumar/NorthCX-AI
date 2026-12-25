export default {
  'github.automation.description': 'What NorthCX does on its own when GitHub reports activity.',
  'github.automation.title': 'Automation',
  'github.automation.wakeOnCiFailure.description':
    'When a check fails, notify the assistant that opened the pull request with the failing job log. At most three times per pull request.',
  'github.automation.wakeOnCiFailure.title': 'Notify assistants on CI failure',
  'github.automation.wakeOnReview.description':
    'When a reviewer requests changes or comments, deliver the feedback to the assistant that opened the pull request.',
  'github.automation.wakeOnReview.title': 'Notify assistants on review feedback',
  'github.comments.commentOnPrivateRepositories.description':
    'Post one comment linking the conversation behind the pull request.',
  'github.comments.commentOnPrivateRepositories.title': 'Private repositories',
  'github.comments.commentOnPublicRepositories.description':
    'Off by default: a public thread is not the place for links into your workspace.',
  'github.comments.commentOnPublicRepositories.title': 'Public repositories',
  'github.comments.description':
    'Leave a comment on pull requests with a link back to the NorthCX conversation.',
  'github.comments.title': 'Comments in GitHub',
  'github.installResult.error.authorization_required':
    'Connecting needs your GitHub authorization, so we can check that you can access this installation. Please try Connect account again.',
  'github.installResult.error.exchange_failed':
    'GitHub did not accept the authorization code. Please try connecting again.',
  'github.installResult.error.identity_taken':
    'This GitHub account is already linked to another NorthCX user.',
  'github.installResult.error.installation_fetch_failed':
    'Could not read the installation from GitHub. Please try again.',
  'github.installResult.error.installation_not_yours':
    'The GitHub account you authorized cannot access this installation.',
  'github.installResult.error.installation_taken':
    'This installation is already connected to another NorthCX account or workspace.',
  'github.installResult.error.missing_installation': 'GitHub did not report an installation.',
  'github.installResult.error.session_mismatch':
    'This connection was started by a different NorthCX account. Sign in with that account, or start again from Connect account.',
  'github.installResult.error.workspace_forbidden':
    'Only workspace members can connect GitHub here.',
  'github.connectorPage.description':
    'Connect your account to give assistants GitHub tools. Install the app to sync pull requests, CI results and reviews.',
  'linear.connectorPage.description':
    'Connect your account to give assistants Linear tools. Connect a workspace to import its issues into projects.',
  'linear.installResult.error.access_denied': 'Authorization was cancelled on Linear.',
  'linear.installResult.error.exchange_failed':
    'Linear did not accept the authorization. Please try connecting again.',
  'linear.installResult.error.invalid_state':
    'The connection request expired. Please start again from Connect workspace.',
  'linear.installResult.error.missing_code': 'Linear did not return an authorization code.',
  'linear.installResult.error.save_failed':
    'Linear authorized the connection, but NorthCX could not save it. Please try connecting again.',
  'linear.installResult.error.workspace_forbidden':
    'Only workspace members can connect Linear here.',
  'linear.sync.job.skipReason.closed': 'Closed in Linear and never imported',
  'linear.sync.job.skipReason.commentsFailed':
    'Task synced, but its comments could not be; the next sync retries them',
  'linear.sync.job.skipReason.failed': 'Could not be written; the next sync retries it',
  'linear.sync.job.skipReason.labelsFailed':
    'Task synced, but its labels could not be; the next sync retries them',
  'linear.sync.job.skipReason.live':
    'Archived in Linear, but the task has a live schedule or an open goal; a later sync archives it',
  'linear.sync.job.skipReason.missing': 'No longer in Linear, or not visible to this connection',
  'linear.sync.job.skipReason.running': 'Task is running, so it was not closed',
  'linear.sync.job.skipReason.unavailable': 'Task is in the trash or not visible to you',
  'linear.sync.state.backlog': 'Backlog',
  'linear.sync.state.canceled': 'Canceled',
  'linear.sync.state.completed': 'Completed',
  'linear.sync.state.started': 'In progress',
  'linear.sync.state.triage': 'Triage',
  'linear.sync.state.unstarted': 'Todo',
  'scmEvent.details': 'Details',
  'scmEvent.failedChecks': '{{count}} checks failed',
  'scmEvent.hideLog': 'Hide log',
  'scmEvent.kind.ci_failed': 'CI failed',
  'scmEvent.kind.review_changes_requested': 'Changes requested',
  'scmEvent.kind.review_commented': 'Review comment',
  'scmEvent.showLog': 'Show log',
  'mcpEvent.eventCount_one': '{{count}} event',
  'mcpEvent.eventCount_other': '{{count}} events',
  'mcpEvent.omitted': '{{count}} not listed',
  'mcpEvent.showData': 'Show data',
  'mcpEvent.hideData': 'Hide data',
  'mcpEvent.truncated': 'Possible gap',
  'mcpEvent.truncatedDesc': 'Some events before these may not have arrived.',
  'mcpEvent.notice.subscription_terminated': 'Subscription ended',
  'mcpEvent.noticeReason.reconnectToResubscribe':
    'The connector revoked access. Reconnect it, then ask the assistant to subscribe again.',
  'mcpEvent.noticeReason.event_unavailable': 'The connector no longer offers this event',
  'mcpEvent.noticeReason.unknown': 'The connector ended the subscription',
  'mcpEvent.senderCaption': 'Event subscription',
  'webhookEvent.callCount_one': '{{count}} call',
  'webhookEvent.callCount_other': '{{count}} calls',
  'webhookEvent.defaultName': 'Webhook',
  'webhookEvent.senderCaption': 'Webhook',
  'webhookEvent.test': 'Test',
};
