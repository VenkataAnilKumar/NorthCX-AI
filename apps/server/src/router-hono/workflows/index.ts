import { Hono } from 'hono';

import { noStore } from '../middlewares/noStore';
import agentSignalApp from './agent-signal';
import expertiseHistoryApp from './expertise-history';
import { inboundWebhookWorkflowApp } from './inbound-webhook';
import memoryUserMemoryApp from './memory-user-memory';
import { workflowAuth } from './middlewares/qstashAuth';
import onboardingTaskRecommendationApp from './onboarding-task-recommendation';
import onboardingUnderstandingApp from './onboarding-understanding';
import taskApp from './task';
import topicAutoSummaryApp from './topic-auto-summary';
import trashApp from './trash';

const app = new Hono().basePath('/api/workflows');

app.use('*', noStore());
app.use('*', workflowAuth());

app.route('/agent-signal', agentSignalApp);
app.route('/expertise-history', expertiseHistoryApp);
app.route('/inbound-webhook', inboundWebhookWorkflowApp);
app.route('/memory-user-memory', memoryUserMemoryApp);
app.route('/onboarding/understanding', onboardingUnderstandingApp);
app.route('/onboarding/task-recommendations', onboardingTaskRecommendationApp);
app.route('/task', taskApp);
app.route('/topic-auto-summary', topicAutoSummaryApp);
app.route('/trash', trashApp);

export default app;
