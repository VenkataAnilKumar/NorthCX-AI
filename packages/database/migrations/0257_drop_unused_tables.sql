-- Removes the tables of features the app no longer has: channels, goals, projects' folders and members,
-- acceptance checks, dashboards, benchmarks, code hosting links, custom emoji, old API keys, old bots,
-- old schedules and file links. Their rows are deleted for good, so back up first: docs/setup.md.
-- `projects` stays, because private projects still keep old conversations, tasks and memories private.
-- Links from tables that stay go first, then the bin entries whose content is deleted here.
ALTER TABLE "expertise_hits" DROP CONSTRAINT IF EXISTS "expertise_hits_evidence_id_verify_evidence_id_fk";--> statement-breakpoint
ALTER TABLE "expertise_hits" DROP CONSTRAINT IF EXISTS "expertise_hits_source_check_result_id_verify_check_results_id_fk";--> statement-breakpoint
ALTER TABLE "expertise_lessons" DROP CONSTRAINT IF EXISTS "expertise_lessons_compiled_criterion_id_verify_criteria_id_fk";--> statement-breakpoint
ALTER TABLE "briefs" DROP CONSTRAINT IF EXISTS "briefs_cron_job_id_agent_cron_jobs_id_fk";--> statement-breakpoint
ALTER TABLE "topics" DROP CONSTRAINT IF EXISTS "topics_project_working_directory_id_project_working_directories_id_fk";--> statement-breakpoint
DROP INDEX IF EXISTS "expertise_lessons_compiled_criterion_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "briefs_cron_job_id_idx";--> statement-breakpoint
DROP INDEX IF EXISTS "topics_project_working_directory_id_idx";--> statement-breakpoint
ALTER TABLE "expertise_hits" DROP COLUMN IF EXISTS "evidence_id";--> statement-breakpoint
ALTER TABLE "expertise_hits" DROP COLUMN IF EXISTS "source_check_result_id";--> statement-breakpoint
ALTER TABLE "expertise_lessons" DROP COLUMN IF EXISTS "compiled_criterion_id";--> statement-breakpoint
ALTER TABLE "briefs" DROP COLUMN IF EXISTS "cron_job_id";--> statement-breakpoint
ALTER TABLE "topics" DROP COLUMN IF EXISTS "project_working_directory_id";--> statement-breakpoint
DELETE FROM "trash_items" WHERE "resource_type" IN ('channel', 'channelThread');--> statement-breakpoint
DROP TABLE IF EXISTS "acceptance_comments" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "acceptance_flow_edges" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "acceptance_flow_nodes" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "acceptance_flows" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "acceptance_review_marks" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "acceptance_reviews" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "acceptances" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_bot_providers" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_cron_jobs" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_deliveries" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_delivery_works" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_eval_benchmarks" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_eval_datasets" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_eval_environments" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_eval_experiment_benchmarks" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_eval_experiments" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_eval_memories" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_eval_run_topics" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_eval_runs" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "agent_eval_test_cases" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "api_keys" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "artboard_boards" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "artboard_comments" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "artboard_edges" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "artboard_groups" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "artboard_pages" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "artboard_rounds" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "artboards" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_agent_grants" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_audit" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_credential_grants" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_jobs" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_member_grants" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_members" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_message_favorites" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_message_files" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_message_pins" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_message_reactions" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_messages" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_sections" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channel_threads" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "channels" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "custom_emojis" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "dashboard_items" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "dashboards" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "document_shares" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "emoji_packs" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "environment_instances" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "environments" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "file_shares" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "goal_edges" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "goal_events" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "goal_node_decisions" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "goal_node_work_versions" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "goal_nodes" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "goal_shares" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "goal_subscriptions" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "goal_traces" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "goals" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "linear_connections" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "linear_sync_rules" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "messenger_account_links" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "messenger_installations" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "metric_points" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "metrics" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "project_agents" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "project_chat_groups" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "project_completion_reviews" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "project_environments" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "project_knowledge_bases" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "project_members" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "project_sites" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "project_working_directories" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "project_works" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "rag_eval_dataset_records" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "rag_eval_datasets" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "rag_eval_evaluation_records" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "rag_eval_evaluations" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "scm_change_requests" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "scm_identities" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "scm_installations" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "scm_webhook_deliveries" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "system_bot_providers" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "task_external_links" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "user_contact_requests" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "user_contact_tag_assignments" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "user_contact_tags" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "user_contacts" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "user_emoji_packs" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "verify_check_results" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "verify_criteria" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "verify_evidence" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "verify_reports" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "verify_review_predictions" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "verify_rubric_criteria" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "verify_rubrics" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "verify_runs" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "widget_runs" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "widget_versions" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "widgets" CASCADE;--> statement-breakpoint
DROP FUNCTION IF EXISTS "channel_preserve_active_writer"();
