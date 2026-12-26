export default {
  'share.entry': 'Share this assistant',
  'share.settings.autoGrant.desc':
    'Visitors get every tool and skill turned on in this assistant, including ones you turn on later. Anything you untick below stays closed.',
  'share.settings.autoGrant.title': 'Open new assistant tools and skills automatically',
  'share.settings.device.desc':
    'Choose who may run this assistant on your execution environment, for example to read files or run commands. Local CLI agents such as Claude Code and Codex run only there, so other visitors can’t use them. Chatting with the assistant doesn’t include device access.',
  'share.settings.device.title': 'Device access',
  'share.settings.device.who': 'Who can use your device',
  'share.settings.limits.desc':
    'Every visitor run is billed to your account, so these caps are what keep a shared link from running up your bill. They always apply — you can change the numbers, but not turn them off.',
  'share.settings.limits.maxFileStorageHint':
    'Files visitors attach are stored on your account. Uploads stop once they reach this total; set 0 to turn attachments off.',
  // Renamed from `maxFileStorage` when the MB unit moved into an input suffix: a new key lets
  // auto-i18n translate it, which it never does for a changed value under an existing key.
  'share.settings.limits.maxFileStorageLabel': 'File storage limit',
  'share.settings.limits.maxFileStorageWorkspaceHint':
    'Files visitors attach are stored in the workspace. Uploads stop once they reach this total; set 0 to turn attachments off.',
  'share.settings.limits.maxMessagesPerVisitor': 'Messages per visitor',
  'share.settings.limits.maxMessagesPerVisitorHint':
    'How many messages each signed-in visitor can send to this assistant in total. The assistant’s replies don’t count.',
  'share.settings.limits.maxMessagesPerVisitorUnit': 'messages',
  'share.settings.limits.monthlySpendLimit': 'Monthly spend cap',
  'share.settings.limits.monthlySpendLimitHint':
    'Visitor runs stop once this month’s spend on this assistant reaches the cap. Resets on the 1st of each month (UTC).',
  'share.settings.limits.monthlySpendLimitTipsHint':
    'Caps what you pay for visitor runs each month. Visitors’ tips are spent first and don’t count toward it; set 0 to run on tips only. Resets on the 1st of each month (UTC).',
  'share.settings.limits.monthlySpendLimitUnit': 'USD',
  'share.settings.limits.saved': 'Limits saved',
  'share.settings.limits.title': 'Limits',
  'share.settings.limits.workspaceDesc':
    'Every visitor run is billed to the workspace budget, not to the visitor or any member quota. These per-assistant caps always apply — you can change the numbers, but not turn them off.',
  'share.settings.link.copied': 'Link copied',
  'share.settings.link.copy': 'Copy link',
  'share.settings.link.desc':
    'Anyone signed in who has the link can chat with this assistant. Runs execute on your account.',
  'share.settings.link.disableConfirmContent':
    'Visitors lose access to the link right away. The link itself is kept, so turning sharing back on later republishes the exact same URL.',
  'share.settings.link.disableConfirmOk': 'Turn off sharing',
  'share.settings.link.disableConfirmTitle': 'Turn off sharing?',
  'share.settings.link.offHint':
    'Sharing is off. Turn it on to get a link you can hand out — turning it off again only pauses it, and the same link resumes whenever you turn it back on.',
  'share.settings.link.publishDisabled':
    'Sharing is not available on your account yet. You can still turn off a share you already published.',
  'share.settings.link.modelDisabledTitle': 'Switch model providers to enable sharing',
  'share.settings.link.changeModel': 'Change model',
  'share.settings.modelRestriction.title':
    'Sharing is on: models are limited to the NorthCX provider',
  'share.settings.modelRestriction.description':
    'To choose a model from another provider, turn off sharing first.',
  'share.settings.link.modelDisabled':
    'Your current model uses another provider. Choose a model provided by NorthCX, then turn on sharing.',
  'share.settings.link.slugError.invalid':
    'Use lowercase letters, numbers and hyphens only, and don’t start or end with a hyphen.',
  'share.settings.link.slugError.reserved': 'This word is reserved. Please pick another one.',
  'share.settings.link.slugError.taken': 'This custom link is already taken.',
  'share.settings.link.slugError.tooLong': 'Custom links can be at most 64 characters.',
  'share.settings.link.slugError.tooShort': 'Custom links need at least 3 characters.',
  'share.settings.link.slugHint':
    '3–64 characters: lowercase letters, numbers and hyphens. Leave it empty to use the generated link.',
  'share.settings.link.slugLabel': 'Custom link suffix',
  'share.settings.link.slugSaved': 'Custom link updated',
  'share.settings.link.title': 'Share link',
  'share.settings.link.workspaceDesc':
    'Anyone signed in who has the link can chat with this assistant. Runs execute in the workspace and are charged to its budget.',
  'share.settings.notice.desc':
    'Visitors can use the tools and data you allow below. Review permissions and the monthly spend cap before sharing.',
  'share.settings.notice.title': 'You pay for visitor usage.',
  'share.settings.notice.workspaceDesc':
    'Visitors don’t just read this assistant — they run it. Every reply is generated in the workspace and charged to its shared budget, without consuming the creator’s or another member’s quota. The assistant only acts with the visitor access you grant below.',
  'share.settings.notice.workspaceTitle': 'Visitors run this assistant on the workspace budget',
  'share.settings.pendingGrants.decline': 'Don’t open',
  'share.settings.pendingGrants.desc':
    'Includes {{names}}. If you choose not to open them, you won’t be asked about them again.',
  'share.settings.pendingGrants.grantAll': 'Open to visitors',
  'share.settings.pendingGrants.title':
    '{{count}} tools or skills turned on in this assistant aren’t open to visitors yet',
  'share.settings.permissions.allowCreatorViewSessions': 'Let me read visitor conversations',
  'share.settings.permissions.allowCreatorViewSessionsHint':
    "You can read visitors' conversations with the assistant.",
  'share.settings.permissions.allowCreatorViewSessionsOffHint':
    'Visitor conversations stay private to each visitor. Turn this on to read them.',
  'share.settings.permissions.allowReadMemory': 'Allow reading my memory',
  'share.settings.permissions.allowReadMemoryHint':
    'The assistant may draw on your long-term memory while answering a visitor.',
  'share.settings.permissions.deviceAccessConfirm.messageLimit':
    'The monthly spend cap does not limit that usage. Only the message limit per visitor does.',
  'share.settings.permissions.deviceAccessOption.allowlist': 'Allowlist',
  'share.settings.permissions.deviceAccessConfirm.okContacts': 'Allow all friends',
  'share.settings.permissions.deviceAccessOption.contacts': 'Friends only',
  'share.settings.permissions.deviceAccessOption.none': 'No visitors',
  'share.settings.permissions.deviceAccessOption.noneDesc':
    'Visitors can chat with this assistant but never run it on your execution environment.',
  'share.settings.permissions.deviceAccessOption.contactsDesc':
    'All your friends can use it, including friends you add later. Removing a friend also removes their access.',
  'share.settings.permissions.deviceAccessOption.allowlistDesc':
    'Only the friends you add to the allowlist below can use it.',
  'share.settings.permissions.deviceAccessConfirm.commands':
    'They can run any command and read or write any file on the machine this assistant runs on, including through a local CLI agent such as Claude Code or Codex.',
  'share.settings.permissions.deviceAccessConfirm.contactsScope':
    'Friends you add later get this access too, not only your friends now.',
  'share.settings.permissions.deviceAccessConfirm.intro':
    'People you grant access will run this assistant on your execution environment:',
  'share.settings.permissions.deviceAccessConfirm.ok': 'Allow people on the allowlist',
  'share.settings.permissions.deviceAccessConfirm.subscription':
    'Local CLI agents such as Claude Code and Codex use the model subscription or key signed in on that machine.',
  'share.settings.permissions.deviceAccessConfirm.title':
    'Let people use your execution environment?',
  'share.settings.permissions.deviceAllowContactsUnavailable':
    'Device access works through friends, and friends aren’t available for your account yet.',
  'share.settings.permissions.deviceAllowHint':
    'Only your friends can be added. Removing a friend also removes their access.',
  'share.settings.permissions.deviceAllowLimitReached': 'You can add up to {{limit}} people.',
  'share.settings.permissions.deviceAllowLoadFailed':
    'Couldn’t load your friends. Refresh to try again.',
  'share.settings.permissions.deviceAllowNoContacts':
    'You haven’t added any friends yet. Add a friend first.',
  'share.settings.permissions.deviceAllowPlaceholder': 'Choose from your friends',
  'share.settings.permissions.deviceAllowUnlisted':
    'No longer your friends, so they can’t use it: {{names}}. They’re removed the next time you edit the allowlist.',
  'share.settings.permissions.deviceAccessOption.contactsWorkspace':
    'Workspace members and contacts',
  'share.settings.permissions.deviceAccessOption.contactsWorkspaceDesc':
    'Every member and contact of this workspace can use it, including people who join later. Anyone who leaves the workspace or is removed from its contacts loses access too.',
  'share.settings.permissions.deviceAccessOption.allowlistWorkspaceDesc':
    'Only the members or contacts you add to the allowlist below can use it.',
  'share.settings.permissions.deviceAccessOption.everyone': 'Anyone with the link',
  'share.settings.permissions.deviceAccessOption.everyoneDesc':
    'Anyone who signs in with the share link can use it, friend or not. Choose this only for an assistant you mean to open to the public.',
  'share.settings.permissions.deviceAccessConfirm.contactsScopeWorkspace':
    'People who join this workspace or its contacts later get this access too.',
  'share.settings.permissions.deviceAccessConfirm.everyoneScope':
    'Anyone who gets the link gets this access, including people you don’t know. A forwarded link can’t be taken back: to stop it, change this setting or turn off sharing.',
  'share.settings.permissions.deviceAccessConfirm.okContactsWorkspace':
    'Allow all members and contacts',
  'share.settings.permissions.deviceAccessConfirm.okEveryone': 'Allow anyone with the link',
  'share.settings.permissions.deviceAllowContactsUnavailableWorkspace':
    'Device access works through contacts, and contacts aren’t available for this workspace yet.',
  'share.settings.permissions.deviceAllowHintWorkspace':
    'Only members and contacts of this workspace can be added. Anyone who leaves the workspace or is removed from its contacts loses access too.',
  'share.settings.permissions.deviceAllowLoadFailedWorkspace':
    'Couldn’t load members and contacts. Refresh to try again.',
  'share.settings.permissions.deviceAllowNoContactsWorkspace':
    'This workspace has no other members or contacts yet.',
  'share.settings.permissions.deviceAllowPlaceholderWorkspace': 'Choose from members and contacts',
  'share.settings.permissions.deviceAllowUnlistedWorkspace':
    'No longer a member or contact of this workspace, so they can’t use it: {{names}}. They’re removed the next time you edit the allowlist.',
  'share.settings.permissions.desc':
    'What a visitor’s run may read, and whether you can read visitor conversations.',
  'share.settings.permissions.title': 'Permissions',
  'share.settings.permissions.visitorConversations.topics_one': '{{count}} conversation',
  'share.settings.permissions.visitorConversations.topics_other': '{{count}} conversations',
  'share.settings.permissions.visitorConversations.view': 'View conversations',
  'share.settings.permissions.visitorConversations.visitors_one': '{{count}} visitor',
  'share.settings.permissions.visitorConversations.visitors_other': '{{count}} visitors',
  'share.settings.profile.demoCases.item': 'Example {{number}}',
  'share.settings.profile.featuredWorks.select': 'Feature',
  'share.settings.profile.featuredWorks.selected': 'Selected: {{count}} / 100',
  'share.settings.skills.autoGranted': 'Open automatically because this assistant can use it',
  'share.settings.tabs.access': 'Access',
  'share.settings.tabs.profile': 'Public profile',
  'share.settings.tabs.stats': 'Stats',
  'share.settings.tips.desc':
    'Visitors can tip this assistant. Tips pay for visitor runs before your own credits. They can’t be withdrawn, expire 6 months after they’re given, and are lost if you permanently delete the assistant.',
  'share.settings.tips.emptyForfeit':
    'The assistants being deleted still hold {{amount}} in visitor tips. Emptying the trash forfeits them, and they can’t be refunded.',
  'share.settings.tips.enabled': 'Show the tip button',
  'share.settings.tips.enabledHint':
    'Turning it off only hides the button. Tips already given keep paying for visitor runs.',
  'share.settings.tips.purgeForfeit':
    'This assistant still holds {{amount}} in visitor tips. Deleting it permanently forfeits them, and they can’t be refunded.',
  'share.settings.tips.style': 'Tip style',
  'share.settings.tips.style.formal': 'Formal',
  'share.settings.tips.style.playful': 'Playful',
  'share.settings.tips.styleHint':
    'Playful lets visitors treat the assistant to a coffee or a cake. Formal shows the amounts alone, for an assistant used for work.',
  'share.settings.tips.title': 'Visitor tips',
  'share.settings.title': 'Share assistant',
  'share.settings.tools.autoGranted': 'Open automatically because it’s turned on in this assistant',
  'share.settings.usage.conversations': 'Topics',
  'share.settings.usage.conversationsHint': 'Topics created by visitors through this share.',
  'share.settings.usage.desc': 'What this share has attracted, and what it has cost you.',
  'share.settings.usage.detail.desc':
    'Every model call made by visitors of this share, billed to your account.',
  'share.settings.usage.detail.title': 'Details',
  'share.settings.usage.detail.workspaceDesc':
    'Every model call made by visitors of this share, billed to the workspace.',
  'share.settings.usage.fileStorage': 'File storage',
  'share.settings.usage.fileStorageOfLimit': '{{used}} of {{limit}}',
  'share.settings.usage.fileStorageOff': '{{used}} · attachments off',
  'share.settings.usage.loadFailed': 'Usage could not be loaded',
  'share.settings.usage.monthlySpend': 'This month’s spend',
  'share.settings.usage.spendOfLimit': '${{spend}} of ${{limit}}',
  'share.settings.usage.spendOfLimitCredits': '{{spend}} of {{limit}}',
  'share.settings.usage.title': 'Usage',
  'share.settings.usage.tips.balance': 'Tips left',
  'share.settings.usage.tips.balanceHint': 'Spent on visitor runs before your own credits.',
  'share.settings.usage.tips.desc':
    'What visitors have tipped this assistant. You never see who tipped.',
  'share.settings.usage.tips.lifetime': 'Tipped in total',
  'share.settings.usage.tips.lifetimeHint': 'Refunded and disputed tips excluded.',
  'share.settings.usage.tips.loadFailed': 'Tips could not be loaded',
  'share.settings.usage.tips.monthSpend': 'Paid by tips this month',
  'share.settings.usage.tips.monthSpendHint': 'Not counted toward your monthly spend cap.',
  'share.settings.usage.tips.title': 'Tips',
  'share.settings.usage.views': 'Page views',
  'share.settings.usage.viewsHint': 'Repeat views included. Your own previews are excluded.',
  'share.settings.usage.visitors': 'Users',
  'share.settings.usage.visitorsHint': 'Distinct signed-in users who created a topic.',
  'share.settings.skills.availableGroup': 'Not granted · {{count}}',
  'share.settings.skills.desc':
    'Only the skills you tick here can be loaded during a visitor run. A skill you grant runs on your account, with whatever its instructions say.',
  'share.settings.skills.empty': 'This assistant has no skills that can be granted to visitors.',
  'share.settings.skills.grantedEmpty':
    'No skills granted yet — visitors cannot load any. Pick from the list below to grant one.',
  'share.settings.skills.grantedGroup': 'Granted to visitors · {{count}}',
  'share.settings.skills.loadFailed':
    'Could not load this assistant’s skills. Close and reopen the share settings to try again.',
  'share.settings.skills.loading': 'Loading skills…',
  'share.settings.skills.title': 'Skills visitors can use',
  'share.settings.tools.agentOffDesc':
    'This tool is not turned on in the assistant’s tools and connectors.',
  'share.settings.tools.agentOffLegend':
    'Tools not turned on in the assistant’s tools and connectors',
  'share.settings.tools.apiWritesOwnerDocuments':
    'Visitors can never delete or copy your documents or change their load rules — this action stays off in shared runs.',
  'share.settings.tools.desc':
    'Only the tools you tick here can be called during a visitor run. Tools that could reach your device or local files are never offered.',
  'share.settings.tools.apiNotAvailableToVisitors':
    'This action is never available to visitors in a shared run.',
  'share.settings.tools.apiWritesOwnerData':
    'Visitors can never write to your memory — this action stays off in shared runs.',
  'share.settings.tools.availableGroup': 'Not granted · {{count}}',
  'share.settings.tools.apiGrantedCount': '{{granted}} of {{total}} APIs granted',
  'share.settings.tools.configureApis': 'Choose which APIs visitors can call',
  'share.settings.tools.empty': 'This assistant has no tools that can be granted to visitors.',
  'share.settings.tools.grantedEmpty':
    'No tools granted yet — visitors get a plain chat. Pick from the list below to grant one.',
  'share.settings.tools.grantedGroup': 'Granted to visitors · {{count}}',
  'share.settings.tools.loadFailed':
    'Could not load this assistant’s tools. Close and reopen the share settings to try again.',
  'share.settings.tools.loading': 'Loading tools…',
  'share.settings.tools.needsMemoryPermission':
    'Also turn on “Allow reading my memory” above, or this tool stays inert for visitors.',
  'share.settings.tools.notAvailableToVisitors':
    'This tool can never be used in a shared run — visitor runs are blocked from your knowledge base and assistant files.',
  /** @deprecated Unused since the on-demand filter was removed; delete after the Cloud picker stops reading it. */
  'share.settings.tools.onDemandDesc':
    'Not enabled on this assistant. Once granted, the model turns it on in a visitor run only when needed.',
  'share.settings.tools.ownerCredentials':
    'Visitors use MCP servers, connections and plugins with your accounts and credentials.',
  /** @deprecated See `share.settings.tools.onDemandDesc`. */
  'share.settings.tools.showOnDemand': 'Show on-demand tools',
  'share.settings.tools.title': 'Tools visitors can use',
  'share.settings.updateError': 'Could not save the change. Please try again.',
  'share.visitor.access.backHome': 'Back to home',
  'share.visitor.access.forbidden': "You don't have access to this shared assistant.",
  'share.visitor.access.notFound': 'This share link is no longer available.',
  'share.visitor.access.signInCta': 'Sign in',
  'share.visitor.access.signInDesc':
    'Sign in to start chatting with this shared assistant. Your topics stay tied to your account.',
  'share.visitor.access.signInTitle': 'Sign in to continue',
  'share.visitor.chat.channelsDisabled':
    "Chatting with shared assistants isn't available for your account yet.",
  'share.visitor.errors.fileUnavailable':
    'One of the attachments is no longer available. Remove it and try again.',
  'share.visitor.errors.generic': 'Failed to send the message. Please try again.',
  'share.visitor.errors.heteroDeviceUnavailable':
    "The creator's device is offline. Try again later.",
  'share.visitor.errors.heterogeneousUnsupported':
    "This assistant can run for you only with its creator's permission. Ask its creator for access.",
  'share.visitor.errors.insufficientBudget':
    'This shared assistant has run out of budget. Please contact its owner.',
  'share.visitor.errors.promptTooLong':
    'Your message is too long. Please shorten it to {{max}} characters or fewer and try again.',
  'share.visitor.errors.providerNotSupported':
    'This shared assistant is not available right now. Please contact its owner.',
  'share.visitor.errors.sharingPaused':
    'The owner has paused sharing, so new messages are turned off.',
  'share.visitor.errors.spendLimit':
    'This shared assistant has reached its monthly usage limit set by its creator. It will be available again next month.',
  'share.visitor.errors.stopFailed': "Couldn't stop the run. Please try again.",
  'share.visitor.errors.unavailable':
    'This topic is no longer available. Try switching to another topic or starting a new one.',
  'share.visitor.input.placeholder': 'Message this shared assistant…',
  'share.visitor.input.send': 'Send',
  'share.visitor.input.stop': 'Stop',
  'share.visitor.privacyNotice':
    'This topic runs on the creator’s account. Only you can see its messages.',
  'share.visitor.privacyNoticeCreatorVisible':
    'This topic runs on the creator’s account. The creator has turned on topic access and may read its messages, so avoid sharing sensitive information.',
  'share.visitor.privacyNoticeWorkspace':
    'This topic runs in the owner workspace. Only you can see its messages.',
  'share.visitor.privacyNoticeWorkspaceCreatorVisible':
    'This topic runs in the owner workspace. The assistant creator has turned on topic access and may read its messages, so avoid sharing sensitive information.',
  'share.visitor.profile.about': 'About',
  'share.visitor.profile.createdBy': 'Created by {{creator}}',
  'share.visitor.profile.cta': 'Start a conversation',
  'share.visitor.profile.ctaSignIn': 'Sign in to start',
  'share.visitor.profile.free': 'Free',
  'share.visitor.profile.freeNote': 'Free · paid for by the creator',
  'share.visitor.profile.freeNoteWorkspace': 'Free · paid for by the workspace',
  'share.visitor.profile.lobotFallback.description':
    'If Lobot is not installed yet, download it to chat with this assistant from your desktop, or keep chatting in the browser.',
  'share.visitor.profile.lobotFallback.download': 'Download Lobot',
  'share.visitor.profile.lobotFallback.title': 'Lobot didn’t open',
  'share.visitor.profile.openInLobot': 'Open in Lobot',
  'share.visitor.profile.metrics.conversations': 'Topics',
  'share.visitor.profile.metrics.conversationsCaption': 'started so far',
  'share.visitor.profile.metrics.tools': 'Open tools',
  'share.visitor.profile.metrics.toolsCaption': 'available to you',
  'share.visitor.profile.metrics.views': 'Views',
  'share.visitor.profile.metrics.viewsCaption': 'on this page',
  'share.visitor.profile.metrics.visitors': 'People who used it',
  'share.visitor.profile.metrics.visitorsCaption': 'visitors',
  'share.visitor.profile.starters.desc': 'Pick one and it goes straight into the composer.',
  'share.visitor.profile.starters.title': 'Try these',
  'share.visitor.profile.terms.account':
    'It runs on the creator’s account, and every reply is paid for by them.',
  'share.visitor.profile.terms.accountWorkspace':
    'It runs in the owner workspace, and every reply is paid from the workspace budget.',
  'share.visitor.profile.terms.desc':
    'Today these rules only show up as errors once you hit them. Here they are up front.',
  'share.visitor.profile.terms.free': 'Free to use — doesn’t use your credits.',
  'share.visitor.profile.terms.messages_one': 'You can send up to {{count}} message.',
  'share.visitor.profile.terms.messages_other': 'You can send up to {{count}} messages.',
  'share.visitor.profile.terms.title': 'Before you start',
  'share.visitor.profile.terms.tools_one': '{{count}} tool is open to visitors.',
  'share.visitor.profile.terms.tools_other': '{{count}} tools are open to visitors.',
  'share.visitor.profile.terms.uploads':
    'You can attach files; this assistant has {{size}} of file storage for visitors.',
  'share.visitor.profile.terms.uploadsOff': 'Attachments are turned off.',
  'share.visitor.profile.terms.visibilityCreator':
    'The creator has turned on topic access and may read the messages in your topics.',
  'share.visitor.profile.terms.visibilityPrivate': 'Only you can see your topics.',
  'share.visitor.tip.action': 'Tip',
  'share.visitor.tip.amountRangeCents':
    'Enter an amount from {{min}} to {{max}}, with up to two decimals.',
  'share.visitor.tip.bindCard.action': 'Add a card to tip',
  'share.visitor.tip.bindCard.desc':
    'Add a card to tip this assistant. Tips are charged to your card right away, with no extra checkout.',
  'share.visitor.tip.bindCard.descRefused':
    'This assistant has used up its funds for visitor replies. Add a card to tip it, and your message runs again once the tip arrives.',
  'share.visitor.tip.bindCard.failed': 'Couldn’t open the card page. Please try again.',
  'share.visitor.tip.charge.error': 'Couldn’t complete your tip. Please try again.',
  'share.visitor.tip.charge.failed': 'Your card was declined. Update your card and try again.',
  'share.visitor.tip.charge.preview': '{{amount}} will be charged to {{method}}',
  'share.visitor.tip.charge.requiresAction':
    'Your bank wants to verify this payment, which can’t be done here. Update your card or add another one.',
  'share.visitor.tip.charge.updateCard': 'Update card',
  'share.visitor.tip.checkoutFailed': 'Couldn’t open the payment page. Please try again.',
  'share.visitor.tip.confirmFailed':
    'We couldn’t confirm your tip yet. If it doesn’t show up soon, contact support.',
  'share.visitor.tip.continue': 'Leave a tip',
  'share.visitor.tip.customAmount': 'Other amount',
  'share.visitor.tip.desc':
    'Your tip pays for the conversations visitors have with this assistant, yours included. Tips expire 6 months after payment.',
  'share.visitor.tip.processing': 'Your payment is processing. The tip is added once it clears.',
  'share.visitor.tip.refunded':
    'This assistant was deleted before your payment went through, so it has been refunded.',
  'share.visitor.tip.retryFailed':
    'Your tip arrived, but your last message didn’t run again. Please send it again.',
  'share.visitor.tip.thanks': 'Thanks for your tip! The assistant can keep replying to visitors.',
  'share.visitor.tip.tipped': 'You’ve tipped {{amount}} so far',
  'share.visitor.tip.title': 'Tip this assistant',
  'share.visitor.tip.treat.cake': '🍰 Cake',
  'share.visitor.tip.treat.coffee': '☕ Coffee',
  'share.visitor.tip.treat.gift': '🎁 Gift',
  'share.visitor.tip.unavailable': 'This assistant isn’t accepting tips right now.',
  'share.visitor.topBar.home': 'Go to my NorthCX',
  'share.visitor.upload.creatorStorageBlocked':
    "This assistant's upload space is full. Ask its creator to free up room or raise the cap.",
  'share.visitor.upload.fileTooLarge': 'Files must be under {{max}}.',
  'share.visitor.upload.tooManyFiles': 'You can attach up to {{max}} files per message.',

  'transfer.title': 'Move',
  'transfer.copyTo': 'Copy to…',
  'transfer.desc': 'Move this assistant to another workspace or your personal account.',
  'transfer.button': 'Move',
  'transfer.selectTarget': 'Move assistant to',
  'transfer.searchWorkspace': 'Search workspaces...',
  'transfer.personalAccount': 'Personal account',
  'transfer.confirm.title': 'Move assistant',
  'transfer.confirm.desc':
    'This will move the assistant and all associated data (topics, messages, files, etc.) to the target workspace.',
  'transfer.confirm.warning': "Some links won't move:",
  'transfer.confirm.plugins': 'Custom connectors may not be available in the target workspace',
  'transfer.confirm.chatGroups': 'Multi-agent group associations will be removed',
  'transfer.confirm.botChannels': 'Bot connections may need to be refreshed after moving',
  'transfer.success': 'Assistant moved successfully',
  'transfer.transferTo': 'Move to…',
  'transfer.transferToMember': 'Transfer to member...',
  'transfer.error': 'Failed to move assistant',
  'transferRequest.accept': 'Accept',
  'transferRequest.acceptedToast': 'Transfer complete',
  'transferRequest.acceptedToastDesc': 'Transfer accepted — you are now the owner of “{{name}}”.',
  'transferRequest.acceptedToastAction': 'Open',
  'transferRequest.actionFailed':
    'The request could not be updated. It may have already been resolved.',
  'transferRequest.decline': 'Decline',
  'transferRequest.declinedToast': 'Transfer declined',
  'transferRequest.declinedToastDesc': '“{{name}}” stays with its current owner.',
  'transferRequest.incomingDesc':
    'Accepting makes you the owner of this assistant. Its settings and everyone’s conversations stay untouched.',
  'transferRequest.incomingTitle': '{{name}} wants to transfer this assistant to you',
  'transferRequest.itemIncoming': '{{name}} wants to transfer this to you',
  'transferRequest.itemOutgoing': 'Waiting for {{name}} to accept',
  'transferRequest.manifest.cronJobs':
    '{{count}} scheduled job(s) transfer with it, disabled until you re-enable them',
  'transferRequest.manifest.deviceReset':
    'Device bindings you cannot access will be reset on transfer',
  'transferRequest.manifest.expertiseAdjust':
    '{{count}} private expertise domain(s) adjust — assistant-exclusive ones transfer to you, shared ones unbind',
  'transferRequest.manifest.connectorsReset':
    '{{count}} connector(s) will be disconnected — reauthorize them with your own account',
  'transferRequest.manifest.knowledgeDetach':
    '{{count}} knowledge base / file attachment(s) you cannot access will be detached',
  'transferRequest.manifest.hiddenMember':
    'This group references a private assistant you cannot access — its owner must share it before you can accept',
  'transferRequest.manifestInitiator.cronJobs':
    '{{count}} scheduled job(s) transfer with it, disabled until the new owner re-enables them',
  'transferRequest.manifestInitiator.groupsLeave':
    'This private assistant will leave {{count}} group(s) not owned by the recipient',
  'transferRequest.manifestInitiator.projectsLeave':
    'This private assistant will leave {{count}} project(s) not owned by the recipient',
  'transferRequest.manifestInitiator.deviceReset':
    'Device bindings the new owner cannot access will be reset',
  'transferRequest.manifestInitiator.expertiseAdjust':
    '{{count}} private expertise domain(s) adjust — ones exclusive to this assistant transfer with it, shared ones unbind',
  'transferRequest.manifestInitiator.connectorsReset':
    '{{count}} connector(s) will be disconnected — your credentials never transfer; the new owner reauthorizes with their own account',
  'transferRequest.manifestInitiator.knowledgeDetach':
    '{{count}} knowledge base / file attachment(s) the new owner cannot access will be detached',
  'transferRequest.manifestInitiator.hiddenMember':
    'This group references a private assistant the recipient cannot access — they cannot accept until its owner shares it',
  'transferRequest.manifestInitiator.tasksDetach':
    '{{count}} task assignment(s) on this private assistant (yours or other members’) will be detached',
  'transferRequest.manifest.unavailable':
    'The transfer summary could not be loaded. Retry to review it before accepting.',
  'transferRequest.manifestInitiator.unavailable':
    'The transfer summary could not be loaded. Retry to review it before sending the request.',
  'transferRequest.manifestLoading': 'Checking what this transfer includes…',
  'transferRequest.manifestRetry': 'Retry',
  'transferRequest.manifestTitle': 'This transfer will include',
  'transferRequest.outgoingDesc':
    'Nothing changes until they respond. You can withdraw the request at any time.',
  'transferRequest.outgoingTitle': 'Waiting for {{name}} to accept this transfer',
  'transferRequest.modalTitle': 'Transfer to member',
  'transferRequest.outcomeOwnership': 'They become the owner once they accept',
  'transferRequest.outcomeUntouched': 'Settings and everyone’s conversations stay untouched',
  'transferRequest.outcomeWithdraw': 'You can withdraw the request anytime before they respond',
  'transferRequest.recipientLabel': 'Transfer to',
  'transferRequest.recipientPlaceholder': 'Select a workspace member...',
  'transferRequest.resourceType.agent': 'Assistant',
  'transferRequest.resourceType.agentGroup': 'Group',
  'transferRequest.someone': 'A workspace member',
  'transferRequest.untitledResource': 'Untitled',
  'transferRequest.withdraw': 'Withdraw',
  'transferRequest.withdrawnToast': 'Transfer request withdrawn.',
  'share.visitor.profile.metrics.unknown': 'No data yet',
  'share.visitor.profile.metrics.lastDelivered': 'Latest delivery',
  'share.visitor.profile.metrics.lastDeliveredCaption': 'most recent update',
  'share.visitor.profile.metrics.works': 'Total works',
  'share.visitor.profile.metrics.worksCaption': 'creator deliveries',
  'share.visitor.profile.metrics.duration': 'Average duration',
  'share.visitor.profile.metrics.durationCaption': 'per operation',
  'share.visitor.profile.metrics.cost': 'Average cost',
  'share.visitor.profile.metrics.costCaption': 'per work · paid by the creator',
  'share.visitor.profile.metrics.costPerWorkCaption': 'per work',
  'share.visitor.profile.works.title': 'Featured works',
  'share.visitor.profile.works.desc':
    'Selected by the creator. See what this assistant can deliver.',
  'share.visitor.profile.works.untitled': 'Untitled work',
  'share.visitor.profile.works.open': 'Open work',
  'share.visitor.profile.works.type.canvas': 'Canvas',
  'share.visitor.profile.works.type.document': 'Document',
  'share.visitor.profile.works.type.task': 'Task',
  'share.visitor.profile.works.type.file': 'File',
  'share.visitor.profile.works.images_one': '{{count}} image',
  'share.visitor.profile.works.images_other': '{{count}} images',
  'share.visitor.profile.works.type.collection': 'Gallery',
  'share.visitor.profile.works.viewImages': 'View images',
  'share.visitor.profile.works.type.external': 'Linked work',
  'share.visitor.profile.works.type.live_report': 'Live report',
  'share.settings.profile.title': 'Public profile',
  'share.settings.profile.desc':
    'Choose what visitors see before starting a topic. Changes are published when you save.',
  'share.settings.profile.save': 'Save profile',
  'share.settings.profile.saved': 'Profile saved',
  'share.settings.profile.saveError': 'Could not save. Your draft is preserved. Try again.',
  'share.settings.profile.invalid':
    'Each example needs a task prompt. Keep at most 20 examples and 100 featured works.',
  'share.settings.profile.demoCases.promptLabel': 'Task prompt (required)',
  'share.settings.profile.demoCases.promptHint':
    'Shown as the example title. Clicking it fills the visitor’s chat input without sending.',
  'share.settings.profile.demoCases.descriptionLabel': 'Description (optional)',
  'share.settings.profile.demoCases.descriptionHint':
    'Shown below the task prompt to explain what this assistant can help with. This text is not added to the chat.',
  'share.settings.profile.demoCases.title': 'Example tasks',
  'share.settings.profile.demoCases.desc':
    'Write examples for visitors to try. These are separate from the assistant’s opening questions.',
  'share.settings.profile.demoCases.add': 'Add example',
  'share.settings.profile.demoCases.empty': 'No examples published yet.',
  'share.settings.profile.demoCases.prompt': 'Task prompt',
  'share.settings.profile.demoCases.promptPlaceholder': 'What would you ask this assistant to do?',
  'share.settings.profile.demoCases.description': 'Description',
  'share.settings.profile.demoCases.descriptionPlaceholder':
    'Explain the expected result (optional)',
  'share.settings.profile.demoCases.remove': 'Remove example',
  'share.settings.profile.featuredWorks.title': 'Featured works',
  'share.settings.profile.featuredWorks.desc':
    'Choose this assistant’s works to showcase. Visitor works are never included.',
  'share.settings.profile.featuredWorks.withdraw': 'Remove',
  'share.settings.profile.featuredWorks.empty':
    'No eligible works yet. Create a work with this assistant first.',
  'share.settings.profile.featuredWorks.loadFailed': 'Could not load works. Try again.',
  'share.settings.profile.featuredWorks.reload': 'Retry',
  'share.settings.profile.featuredWorks.loadMore': 'Load more works',
  'share.workFeatured.feature': 'Show on share page',
  'share.workFeatured.unfeature': 'Remove from share page',
  'share.workFeatured.featured': 'Now shown on the share page',
  'share.workFeatured.onPage': 'On share page',
  'share.workFeatured.unfeatured': 'Removed from the share page',
  'share.workFeatured.limit': 'Up to 100 Works on the share page',
  'share.workFeatured.failed': 'Couldn’t update the share page. Try again.',
  'share.settings.profile.featuredWorks.unavailable': 'Unavailable work',
  'share.settings.profile.unsaved':
    'You have unsaved changes. Visitors will only see them after you save.',
  'share.settings.profile.upToDate': 'Visitors see the saved content.',
  'share.settings.profile.demoCases.untitled': 'No task prompt yet',
  'share.settings.profile.discard': 'Discard changes',
  'share.settings.profile.featuredWorks.pick': 'Choose works',
  'share.settings.profile.featuredWorks.pickConfirm': 'Done',
  'share.settings.profile.featuredWorks.pickTitle': 'Choose featured works',
  'share.settings.profile.preview.desktop': 'Desktop',
  'share.settings.profile.preview.draft': 'Draft',
  'share.settings.profile.preview.loadFailed': 'Could not load the preview.',
  'share.settings.profile.preview.mobile': 'Mobile',
  'share.settings.profile.preview.open': 'Open the published page',
  'share.settings.profile.preview.published': 'Published',
  'share.settings.profile.preview.retry': 'Retry',
  'share.settings.profile.preview.show': 'Preview',
  'share.settings.profile.preview.title': 'Visitor preview',
  'share.settings.profile.preview.unsaved': 'Unsaved changes',
  'webhook.actions.delete': 'Delete',
  'webhook.actions.details': 'Details',
  'webhook.columns.creator': 'Creator',
  'webhook.columns.delivery': 'Delivery',
  'webhook.columns.lastCall': 'Last call',
  'webhook.columns.name': 'Webhook',
  'webhook.columns.status': 'Status',
  'webhook.columns.target': 'Assistant & delivery',
  'webhook.details.instructions': 'Task',
  'webhook.details.routes': 'Delivery routes',
  'webhook.endpoint.copied': 'URL copied',
  'webhook.actions.deliveries': 'Recent calls',
  'webhook.actions.edit': 'Edit',
  'webhook.actions.more': 'More',
  'webhook.actions.pause': 'Pause webhook',
  'webhook.actions.resume': 'Resume webhook',
  'webhook.actions.rotate': 'Generate new key',
  'webhook.actions.test': 'Send test',
  'webhook.actions.usage': 'How to call',
  'webhook.autoApproveTag': 'Auto-approve',
  'webhook.untitledAgent': 'Untitled assistant',
  'webhook.identifier': 'Identifier {{identifier}}',
  'webhook.renamed': 'Renamed',
  'webhook.actions.rename': 'Rename',
  'webhook.cancel': 'Cancel',
  'webhook.delivery.label': 'Result destination',
  'webhook.delivery.direct': 'Direct channel (default)',
  'webhook.delivery.keep': 'Keep current channel',
  'webhook.delivery.topic': 'Topic only',
  'webhook.delivery.thread': 'Thread',
  'webhook.delivery.timeline': 'Channel timeline',
  'webhook.delivery.untitledThread': 'Untitled thread',
  'webhook.delivery.routesTakeOver':
    'Active routes handle delivery. This destination is used when all routes are disabled or removed.',
  'webhook.delivery.autoApproveOn':
    'Required tools run automatically. Tools that always need approval are skipped.',
  'webhook.delivery.autoApproveOff':
    'Runs follow your tool approval settings and skip calls that still need approval.',
  'webhook.routes.active': 'Active route',
  'webhook.routes.inactive': 'Disabled route',
  'webhook.routes.remove': 'Remove route',
  'webhook.routes.removeContent':
    'If no active routes remain, the webhook uses any configured fallback destination without route filtering.',
  'webhook.routes.removeTitle': 'Remove this delivery route?',
  'webhook.create': 'Create webhook',
  'webhook.created.done': 'Done',
  'webhook.created.title': 'Webhook created',
  'webhook.created.tryIt': 'Try it now',
  'webhook.creator.me': 'Me',
  'webhook.defaultName': 'Webhook',
  'webhook.delete.content':
    'The URL of "{{name}}" stops working at once, and its calls no longer wake this assistant. This cannot be undone.',
  'webhook.delete.done': 'Webhook deleted',
  'webhook.delete.failed': "Couldn't delete the webhook. Try again",
  'webhook.delete.ok': 'Delete',
  'webhook.delete.title': 'Delete this webhook?',
  'webhook.deliveries.columns.receivedAt': 'Received',
  'webhook.deliveries.columns.request': 'Request',
  'webhook.deliveries.columns.status': 'Result',
  'webhook.deliveries.columns.topic': 'Topic',
  'webhook.deliveries.empty': 'No calls yet. Send a test to see one here.',
  'webhook.deliveries.loadMore': 'Load more',
  'webhook.deliveries.purged': 'Content expired',
  'webhook.deliveries.reason.agent_start_failed':
    "The assistant couldn't start. It will be retried",
  'webhook.deliveries.reason.feature_disabled': 'Webhooks are turned off for this account',
  'webhook.deliveries.reason.insufficient_budget': 'Not enough credits to run the assistant',
  'webhook.deliveries.reason.target_removed': 'The assistant was removed',
  'webhook.deliveries.reason.topic_busy': 'Waiting for the topic to finish its current run',
  'webhook.deliveries.reason.unknown': 'Not run',
  'webhook.deliveries.reason.wake_cap': 'Skipped: over 30 runs in 10 minutes',
  'webhook.deliveries.reason.webhook_paused': 'Skipped: the webhook was paused',
  'webhook.deliveries.reason.webhook_removed': 'The webhook was deleted',
  'webhook.deliveries.refresh': 'Refresh',
  'webhook.deliveries.status.failed': 'Failed',
  'webhook.deliveries.status.ignored': 'Skipped',
  'webhook.deliveries.status.pending': 'Waiting',
  'webhook.deliveries.status.processed': 'Ran',
  'webhook.deliveries.test': 'Test',
  'webhook.deliveries.thread': 'Thread: {{thread}}',
  'webhook.deliveries.title': 'Recent calls',
  'webhook.deliveries.untitledTopic': 'Untitled topic',
  'webhook.desc':
    'Give this assistant a URL. When any system sends a request to it, the assistant runs with what was sent: alerts, CI results, form submissions, anything.',
  'webhook.empty.desc':
    'Create a webhook, give its URL and key to the system that should notify this assistant, and each call starts a run. No signing or special format needed.',
  'webhook.empty.title': 'Let other systems wake this assistant',
  'webhook.endpoint.copy': 'Copy URL',
  'webhook.endpoint.label': 'Webhook URL',
  'webhook.form.autoApprove.label': 'Auto-approve tool calls',
  'webhook.form.autoApprove.offHint':
    'Runs follow your tool approval settings; a call that needs approval waits in the topic until you answer it.',
  'webhook.form.autoApprove.onHint':
    'Runs from this webhook use tools without waiting for approval, so anyone with the URL can make the assistant act. Tools marked to always ask still wait.',
  'webhook.form.create': 'Create webhook',
  'webhook.form.createFailed': "Couldn't create the webhook. Try again",
  'webhook.form.createTitle': 'Create webhook',
  'webhook.form.editTitle': 'Edit webhook',
  'webhook.form.instructions.hint':
    "Sent with every call. The assistant treats the request's content as data, never as instructions.",
  'webhook.form.instructions.label': 'What should the assistant do?',
  'webhook.form.instructions.placeholder':
    'For example: Summarize the failure and open an issue if it is new.',
  'webhook.form.name.label': 'Name',
  'webhook.form.name.placeholder': 'For example: CI alerts',
  'webhook.form.save': 'Save',
  'webhook.form.saveFailed': "Couldn't save the webhook. Try again",
  'webhook.form.saved': 'Webhook saved',
  'webhook.form.topicMode.label': 'Topic',
  'webhook.form.topicMode.newHint':
    'Each run starts a new topic. Calls that arrive while others are waiting are handled together in one run. A caller can add ?thread=<key> to keep related calls in one topic.',
  'webhook.form.topicMode.reuseHint':
    'Every call continues one shared topic, so the assistant sees the earlier calls.',
  'webhook.instructionsPreview': 'Task: {{instructions}}',
  'webhook.noCalls': 'No calls yet',
  'webhook.paused': 'Webhook paused. Calls are refused until you resume it',
  'webhook.resumed': 'Webhook resumed',
  'webhook.rotate.content':
    'The current key stops working right away. Give every system that calls the webhook the new key. The URL stays the same, but a caller that has the key in it (?key=) needs the new key there.',
  'webhook.rotate.ok': 'Generate new key',
  'webhook.rotate.title': 'Generate a new key?',
  'webhook.route.actions.pause': 'Pause route',
  'webhook.route.actions.resume': 'Resume route',
  'webhook.route.add': 'Add Channel route',
  'webhook.route.delete.content':
    "Calls to this webhook will no longer be posted to {{target}}. The route's instructions are deleted with it.",
  'webhook.route.delete.done': 'Route deleted',
  'webhook.route.delete.failed': "Couldn't delete the route. Try again",
  'webhook.route.delete.ok': 'Delete route',
  'webhook.route.delete.title': 'Delete this route?',
  'webhook.route.emptyHint':
    'Route matching calls to different Channels, each with its own instructions. Enabled routes take over delivery above.',
  'webhook.route.form.add': 'Add route',
  'webhook.route.form.addTitle': 'Add Channel route',
  'webhook.route.form.added': 'Route added',
  'webhook.route.form.channel.allTaken':
    'This webhook already posts to every Channel this assistant is in. Add the assistant to another Channel to route there.',
  'webhook.route.form.channel.hint': 'Only Channels this assistant is a member of are listed.',
  'webhook.route.form.channel.label': 'Channel',
  'webhook.route.form.channel.loadFailed': "Couldn't load your Channels",
  'webhook.route.form.channel.noMatch': 'No Channels match',
  'webhook.route.form.channel.none':
    "This assistant isn't in any Channel yet. Add it to a Channel, then come back to add a route.",
  'webhook.route.form.channel.placeholder': 'Choose a Channel',
  'webhook.route.form.channel.required': 'Choose a Channel',
  'webhook.route.form.channel.retry': 'Retry',
  'webhook.route.form.channel.search': 'Search Channels',
  'webhook.route.form.editTitle': 'Edit Channel route',
  'webhook.route.form.instructions.hint':
    'On each call the assistant reads every route and posts only where the call matches. Say what belongs here and how to write it.',
  'webhook.route.form.instructions.label': 'What should be posted here?',
  'webhook.route.form.instructions.placeholder':
    'e.g. Post only failed production deploys. Start with the service name and link the run.',
  'webhook.route.form.instructions.required': 'Say what should be posted here',
  'webhook.route.form.saveFailed': "Couldn't save the route. Try again",
  'webhook.route.form.saved': 'Route saved',
  'webhook.route.form.taken.route': 'Already has a route',
  'webhook.route.form.thread.hint':
    'This route posts to the thread "{{thread}}". If you choose another Channel, it posts to that Channel itself.',
  'webhook.route.limit': 'Limit of {{count}} routes reached',
  'webhook.route.paused': 'Route paused',
  'webhook.route.pausedTag': 'Paused',
  'webhook.route.resumed': 'Route resumed',
  'webhook.route.showAll': 'Show all {{count}}',
  'webhook.route.showLess': 'Show fewer',
  'webhook.route.target.hidden': "A Channel you're not in",
  'webhook.route.target.thread': '{{channel}} › {{thread}}',
  'webhook.route.target.untitledChannel': 'Untitled Channel',
  'webhook.route.target.untitledThread': 'Untitled thread',
  'webhook.route.title': 'Posts to Channels',
  'webhook.route.updateFailed': "Couldn't update the route",
  'webhook.test.failed': "Couldn't send the test. Try again",
  'webhook.test.paused': 'Resume the webhook before sending a test',
  'webhook.test.sent': 'Test sent. The assistant will run shortly',
  'webhook.topicMode.new': 'New topic',
  'webhook.topicMode.reuse': 'One shared topic',
  'webhook.updateFailed': "Couldn't update the webhook. Try again",
  'webhook.usage.json': 'Send JSON',
  'webhook.usage.notes':
    'Send the key as "Authorization: Bearer <key>". A sender that can only take a URL can add ?key=<key> to it instead; use the header when you can, since URLs end up in logs. When both are sent, only the header counts. The key is shown once, when the webhook is created or given a new key. Any body works: JSON, a form or plain text, up to 256 KB. Retries with the same Idempotency-Key run once. Calls are limited per workspace, or per personal space: 120 a minute for each member, across all its webhooks and event subscriptions.',
  'webhook.usage.simple': 'The simplest call',
  'webhook.usage.thread': 'Keep a thread in one topic, safe to retry',
  'webhook.usage.urlOnly': 'Sender only takes a URL (such as Zoho Mail): put the key in it',
  'webhook.endpoint.hint': 'Calls go to this URL. It never changes.',
  'webhook.key.label': 'Key',
  'webhook.key.newTitle': 'New key',
  'webhook.key.onceHint':
    'Copy this key now: it won\'t be shown again. Callers send it as "Authorization: Bearer <key>", or add ?key=<key> to the URL if they can only take a URL. Anyone with it can wake the assistant; if it leaks, generate a new one.',
  'webhook.topic.continues': 'Continues "{{title}}"',
  'webhook.topic.pickedGone': "The picked topic was deleted · calls use the webhook's own topic",
  'webhook.topic.empty': 'No matching topics',
  'webhook.topic.hint':
    'Pick one of your topics with this assistant, or let the webhook keep a topic of its own.',
  'webhook.topic.label': 'Continue in',
  'webhook.topic.loadFailed': "Couldn't load topics",
  'webhook.topic.own': "The webhook's own topic",
  'webhook.topic.ownHint': 'Started on the first call',
  'webhook.topic.searchPlaceholder': 'Search your topics with this assistant',
  'webhook.topic.untitled': 'Untitled topic',
} as const;
