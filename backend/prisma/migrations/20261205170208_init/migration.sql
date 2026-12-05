-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('BUILDER', 'CLIENT');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "ExperienceLevel" AS ENUM ('Beginner', 'Intermediate', 'Advanced', 'Expert');

-- CreateEnum
CREATE TYPE "AvailabilityStatus" AS ENUM ('Available', 'Limited_Availability', 'Unavailable');

-- CreateEnum
CREATE TYPE "ClientType" AS ENUM ('Individual', 'Startup', 'Agency', 'Enterprise');

-- CreateEnum
CREATE TYPE "ProjectType" AS ENUM ('website', 'ecommerce', 'app', 'logo', 'video', 'custom');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('draft', 'active', 'closed');

-- CreateEnum
CREATE TYPE "ProjectWeight" AS ENUM ('Light', 'Medium', 'Heavy', 'Critical');

-- CreateEnum
CREATE TYPE "MilestoneStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE', 'APPROVED');

-- CreateEnum
CREATE TYPE "RequirementTag" AS ENUM ('confirmed', 'assumed', 'missing');

-- CreateEnum
CREATE TYPE "PriorityLevel" AS ENUM ('critical', 'important', 'nice');

-- CreateEnum
CREATE TYPE "RequirementSource" AS ENUM ('engine', 'chat', 'manual', 'change_request', 'llm');

-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('pending', 'accepted', 'rejected');

-- CreateEnum
CREATE TYPE "SenderRole" AS ENUM ('BUILDER', 'CLIENT', 'SYSTEM');

-- CreateEnum
CREATE TYPE "FeedbackTargetType" AS ENUM ('update', 'milestone', 'preview', 'brief');

-- CreateEnum
CREATE TYPE "FeedbackClassification" AS ENUM ('TWEAK', 'CHANGE_REQUEST', 'NEEDS_DECISION');

-- CreateEnum
CREATE TYPE "FeedbackDecision" AS ENUM ('ACCEPTED', 'PRICED', 'DECLINED');

-- CreateEnum
CREATE TYPE "ProjectRequestStatus" AS ENUM ('PENDING', 'CLARIFICATION_REQUESTED', 'ACCEPTED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MemberStatus" AS ENUM ('INVITED', 'JOINED');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'USED', 'EXPIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "ReactionKind" AS ENUM ('looks_good', 'suggest_change');

-- CreateEnum
CREATE TYPE "MediaScope" AS ENUM ('PROFILE_AVATAR', 'PORTFOLIO', 'PROJECT_ATTACHMENT', 'DAILY_UPDATE');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('PROJECT_REQUEST_NEW', 'PROJECT_REQUEST_ACCEPTED', 'PROJECT_REQUEST_REJECTED', 'PROJECT_REQUEST_CLARIFICATION', 'PROJECT_REQUEST_CANCELLED', 'NEW_MESSAGE', 'DAILY_UPDATE', 'MILESTONE_APPROVED', 'DEADLINE_REMINDER', 'PROJECT_COMPLETED', 'RATING_CHANGED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "roles" "UserRole"[] DEFAULT ARRAY['BUILDER']::"UserRole"[],
    "account_status" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "family_id" TEXT NOT NULL,
    "active_role" "UserRole" NOT NULL DEFAULT 'BUILDER',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "device_information" TEXT,

    CONSTRAINT "refresh_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_attempts" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "fail_count" INTEGER NOT NULL DEFAULT 0,
    "window_start" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "blocked_until" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "builder_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "avatar_url" TEXT,
    "professional_title" TEXT NOT NULL DEFAULT 'Independent Builder',
    "bio" TEXT NOT NULL DEFAULT '',
    "location" TEXT,
    "experience_level" "ExperienceLevel" NOT NULL DEFAULT 'Intermediate',
    "availability" "AvailabilityStatus" NOT NULL DEFAULT 'Available',
    "published" BOOLEAN NOT NULL DEFAULT false,
    "member_since" TEXT NOT NULL,
    "primary_skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "secondary_skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "frameworks" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tools" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "specializations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferred_categories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferred_workload" TEXT DEFAULT 'Medium',
    "build_rating" INTEGER NOT NULL DEFAULT 1000,
    "completed_projects" INTEGER NOT NULL DEFAULT 0,
    "on_time_rate" INTEGER NOT NULL DEFAULT 100,
    "update_consistency" INTEGER NOT NULL DEFAULT 100,
    "weight_experience" JSONB NOT NULL DEFAULT '{"Light":0,"Medium":0,"Heavy":0,"Critical":0}',
    "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "builder_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "client_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "avatar_url" TEXT,
    "company_name" TEXT,
    "client_type" "ClientType" NOT NULL DEFAULT 'Individual',
    "bio" TEXT NOT NULL DEFAULT '',
    "location" TEXT,
    "website_url" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "show_history_publicly" BOOLEAN NOT NULL DEFAULT true,
    "interested_categories" TEXT[] DEFAULT ARRAY['Web Development']::TEXT[],
    "preferred_technologies" TEXT[] DEFAULT ARRAY['React', 'Node.js']::TEXT[],
    "budget_range" TEXT NOT NULL DEFAULT '₹15,000 – ₹50,000',
    "preferred_duration" TEXT NOT NULL DEFAULT '2–4 weeks',
    "preferred_experience" TEXT NOT NULL DEFAULT 'Any',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "client_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "builder_services" (
    "id" TEXT NOT NULL,
    "builder_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL,
    "price_min" INTEGER,
    "price_max" INTEGER,
    "price_label" TEXT,
    "delivery_days" INTEGER NOT NULL DEFAULT 14,
    "technologies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "builder_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "portfolio_projects" (
    "id" TEXT NOT NULL,
    "builder_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "cover_image" TEXT,
    "tech_stack" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "category" TEXT NOT NULL,
    "live_url" TEXT,
    "github_url" TEXT,
    "completion_date" TEXT NOT NULL,
    "screenshots" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_verified_client_work" BOOLEAN NOT NULL DEFAULT false,
    "verified_project_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "portfolio_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects" (
    "id" TEXT NOT NULL,
    "builder_id" TEXT NOT NULL,
    "client_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "client_name" TEXT NOT NULL,
    "project_type" "ProjectType" NOT NULL,
    "status" "ProjectStatus" NOT NULL DEFAULT 'active',
    "raw_message" TEXT NOT NULL,
    "clarity_score" INTEGER NOT NULL DEFAULT 0,
    "red_flags" JSONB NOT NULL DEFAULT '[]',
    "definition_of_done" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "frozen_version" INTEGER NOT NULL DEFAULT 0,
    "client_token_hash" TEXT NOT NULL,
    "client_token_plain" TEXT,
    "off_days" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "deadline" TIMESTAMP(3) NOT NULL,
    "deadline_iso" TEXT NOT NULL,
    "approved_extension_days" INTEGER NOT NULL DEFAULT 0,
    "project_weight" "ProjectWeight" NOT NULL DEFAULT 'Medium',
    "budget" TEXT,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "working_days" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5]::INTEGER[],
    "update_deadline_hour" INTEGER NOT NULL DEFAULT 20,
    "reminder_time" TEXT NOT NULL DEFAULT '19:00',
    "preview_url" TEXT,
    "paused" BOOLEAN NOT NULL DEFAULT false,
    "cancelled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "completed_at" TIMESTAMP(3),
    "paused_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_requirements" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "checklist_key" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "tag" "RequirementTag" NOT NULL,
    "priority" "PriorityLevel" NOT NULL,
    "evidence_quote" TEXT,
    "source" "RequirementSource" NOT NULL DEFAULT 'engine',
    "requirement_status" TEXT NOT NULL DEFAULT 'active',
    "order_index" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "open_items" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "checklist_key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "priority" "PriorityLevel" NOT NULL,
    "question" TEXT NOT NULL,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "answer_quote" TEXT,
    "order_index" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "open_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brief_update_proposals" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "checklist_key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "quote" TEXT NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "brief_update_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brief_versions" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "frozen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "override_reason" TEXT,
    "clarity_score" INTEGER NOT NULL,
    "requirements" JSONB NOT NULL,
    "definition_of_done" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "brief_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "milestones" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Custom',
    "status" "MilestoneStatus" NOT NULL DEFAULT 'TODO',
    "order" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "approved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_updates" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "builder_id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "client_summary" TEXT NOT NULL,
    "pending_tasks" TEXT,
    "blockers" TEXT,
    "next_actions" TEXT,
    "progress_percent" INTEGER,
    "suggested_milestone_id" TEXT,
    "suggested_status" TEXT,
    "media_id" TEXT,
    "media_type" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_updates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_update_reactions" (
    "id" TEXT NOT NULL,
    "update_id" TEXT NOT NULL,
    "user_id" TEXT,
    "kind" "ReactionKind" NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_update_reactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preview_versions" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "preview_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "sender_id" TEXT,
    "sender_role" "SenderRole" NOT NULL,
    "message" TEXT NOT NULL,
    "is_auto" BOOLEAN NOT NULL DEFAULT false,
    "retracted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "author_id" TEXT,
    "target_type" "FeedbackTargetType" NOT NULL,
    "target_id" TEXT NOT NULL,
    "target_label" TEXT NOT NULL,
    "preview_version_id" TEXT,
    "text" TEXT NOT NULL,
    "classification" "FeedbackClassification" NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "decision" "FeedbackDecision",
    "price_amount" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_logs" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "actor" "SenderRole" NOT NULL,
    "action" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_requests" (
    "id" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "builder_id" TEXT NOT NULL,
    "client_name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT,
    "budget" TEXT NOT NULL,
    "expected_deadline" TEXT NOT NULL,
    "features" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "project_weight" "ProjectWeight" NOT NULL DEFAULT 'Medium',
    "deliverables" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "attachments" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "additional_notes" TEXT,
    "builder_response_note" TEXT,
    "project_id" TEXT,
    "status" "ProjectRequestStatus" NOT NULL DEFAULT 'PENDING',
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_builders" (
    "id" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "builder_id" TEXT NOT NULL,
    "folder" TEXT NOT NULL DEFAULT 'Shortlist',
    "note" TEXT,
    "saved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_builders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "build_rating_transactions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "project_title" TEXT NOT NULL,
    "event_key" TEXT NOT NULL,
    "previous_rating" INTEGER NOT NULL,
    "current_rating" INTEGER NOT NULL,
    "rating_delta" INTEGER NOT NULL,
    "project_weight" "ProjectWeight" NOT NULL,
    "deadline_performance" INTEGER NOT NULL,
    "update_consistency" INTEGER NOT NULL,
    "calculation_breakdown" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "build_rating_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_members" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "status" "MemberStatus" NOT NULL DEFAULT 'JOINED',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_invitations" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "project_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" TEXT NOT NULL,
    "project_id" TEXT,
    "uploader_id" TEXT NOT NULL,
    "scope" "MediaScope" NOT NULL,
    "storage_key" TEXT NOT NULL,
    "original_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "media_type" TEXT NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "recipient_id" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "related_entity_type" TEXT,
    "related_entity_id" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_sessions_token_hash_key" ON "refresh_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_sessions_user_id_idx" ON "refresh_sessions"("user_id");

-- CreateIndex
CREATE INDEX "refresh_sessions_family_id_idx" ON "refresh_sessions"("family_id");

-- CreateIndex
CREATE UNIQUE INDEX "login_attempts_email_key" ON "login_attempts"("email");

-- CreateIndex
CREATE UNIQUE INDEX "builder_profiles_user_id_key" ON "builder_profiles"("user_id");

-- CreateIndex
CREATE INDEX "builder_profiles_published_availability_experience_level_idx" ON "builder_profiles"("published", "availability", "experience_level");

-- CreateIndex
CREATE INDEX "builder_profiles_published_build_rating_idx" ON "builder_profiles"("published", "build_rating");

-- CreateIndex
CREATE INDEX "builder_profiles_published_last_active_at_idx" ON "builder_profiles"("published", "last_active_at");

-- CreateIndex
CREATE UNIQUE INDEX "client_profiles_user_id_key" ON "client_profiles"("user_id");

-- CreateIndex
CREATE INDEX "client_profiles_published_idx" ON "client_profiles"("published");

-- CreateIndex
CREATE INDEX "builder_services_builder_id_idx" ON "builder_services"("builder_id");

-- CreateIndex
CREATE INDEX "builder_services_category_idx" ON "builder_services"("category");

-- CreateIndex
CREATE UNIQUE INDEX "portfolio_projects_verified_project_id_key" ON "portfolio_projects"("verified_project_id");

-- CreateIndex
CREATE INDEX "portfolio_projects_builder_id_idx" ON "portfolio_projects"("builder_id");

-- CreateIndex
CREATE INDEX "projects_builder_id_status_idx" ON "projects"("builder_id", "status");

-- CreateIndex
CREATE INDEX "projects_client_id_status_idx" ON "projects"("client_id", "status");

-- CreateIndex
CREATE INDEX "projects_client_token_hash_idx" ON "projects"("client_token_hash");

-- CreateIndex
CREATE INDEX "projects_status_paused_cancelled_deadline_idx" ON "projects"("status", "paused", "cancelled", "deadline");

-- CreateIndex
CREATE INDEX "project_requirements_project_id_idx" ON "project_requirements"("project_id");

-- CreateIndex
CREATE INDEX "open_items_project_id_idx" ON "open_items"("project_id");

-- CreateIndex
CREATE INDEX "brief_update_proposals_project_id_status_idx" ON "brief_update_proposals"("project_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "brief_versions_project_id_version_key" ON "brief_versions"("project_id", "version");

-- CreateIndex
CREATE INDEX "milestones_project_id_order_idx" ON "milestones"("project_id", "order");

-- CreateIndex
CREATE INDEX "daily_updates_project_id_created_at_idx" ON "daily_updates"("project_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "daily_updates_project_id_date_key" ON "daily_updates"("project_id", "date");

-- CreateIndex
CREATE INDEX "daily_update_reactions_update_id_idx" ON "daily_update_reactions"("update_id");

-- CreateIndex
CREATE UNIQUE INDEX "preview_versions_project_id_version_key" ON "preview_versions"("project_id", "version");

-- CreateIndex
CREATE INDEX "messages_project_id_created_at_idx" ON "messages"("project_id", "created_at");

-- CreateIndex
CREATE INDEX "feedback_project_id_created_at_idx" ON "feedback"("project_id", "created_at");

-- CreateIndex
CREATE INDEX "activity_logs_project_id_created_at_idx" ON "activity_logs"("project_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "project_requests_project_id_key" ON "project_requests"("project_id");

-- CreateIndex
CREATE INDEX "project_requests_builder_id_status_received_at_idx" ON "project_requests"("builder_id", "status", "received_at");

-- CreateIndex
CREATE INDEX "project_requests_client_id_status_received_at_idx" ON "project_requests"("client_id", "status", "received_at");

-- CreateIndex
CREATE INDEX "saved_builders_client_id_saved_at_idx" ON "saved_builders"("client_id", "saved_at");

-- CreateIndex
CREATE UNIQUE INDEX "saved_builders_client_id_builder_id_key" ON "saved_builders"("client_id", "builder_id");

-- CreateIndex
CREATE UNIQUE INDEX "build_rating_transactions_event_key_key" ON "build_rating_transactions"("event_key");

-- CreateIndex
CREATE INDEX "build_rating_transactions_user_id_created_at_idx" ON "build_rating_transactions"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "build_rating_transactions_project_id_idx" ON "build_rating_transactions"("project_id");

-- CreateIndex
CREATE INDEX "project_members_user_id_status_idx" ON "project_members"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "project_members_project_id_user_id_key" ON "project_members"("project_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "project_invitations_token_hash_key" ON "project_invitations"("token_hash");

-- CreateIndex
CREATE INDEX "project_invitations_project_id_email_idx" ON "project_invitations"("project_id", "email");

-- CreateIndex
CREATE INDEX "project_invitations_status_expires_at_idx" ON "project_invitations"("status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_storage_key_key" ON "media_assets"("storage_key");

-- CreateIndex
CREATE INDEX "media_assets_project_id_idx" ON "media_assets"("project_id");

-- CreateIndex
CREATE INDEX "media_assets_uploader_id_idx" ON "media_assets"("uploader_id");

-- CreateIndex
CREATE INDEX "notifications_recipient_id_is_read_created_at_idx" ON "notifications"("recipient_id", "is_read", "created_at");

-- AddForeignKey
ALTER TABLE "refresh_sessions" ADD CONSTRAINT "refresh_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "builder_profiles" ADD CONSTRAINT "builder_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "client_profiles" ADD CONSTRAINT "client_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "builder_services" ADD CONSTRAINT "builder_services_builder_id_fkey" FOREIGN KEY ("builder_id") REFERENCES "builder_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_projects" ADD CONSTRAINT "portfolio_projects_builder_id_fkey" FOREIGN KEY ("builder_id") REFERENCES "builder_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "portfolio_projects" ADD CONSTRAINT "portfolio_projects_verified_project_id_fkey" FOREIGN KEY ("verified_project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_builder_id_fkey" FOREIGN KEY ("builder_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_requirements" ADD CONSTRAINT "project_requirements_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "open_items" ADD CONSTRAINT "open_items_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brief_update_proposals" ADD CONSTRAINT "brief_update_proposals_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brief_versions" ADD CONSTRAINT "brief_versions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_updates" ADD CONSTRAINT "daily_updates_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_updates" ADD CONSTRAINT "daily_updates_builder_id_fkey" FOREIGN KEY ("builder_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_updates" ADD CONSTRAINT "daily_updates_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media_assets"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_update_reactions" ADD CONSTRAINT "daily_update_reactions_update_id_fkey" FOREIGN KEY ("update_id") REFERENCES "daily_updates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preview_versions" ADD CONSTRAINT "preview_versions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_requests" ADD CONSTRAINT "project_requests_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_requests" ADD CONSTRAINT "project_requests_builder_id_fkey" FOREIGN KEY ("builder_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_requests" ADD CONSTRAINT "project_requests_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_builders" ADD CONSTRAINT "saved_builders_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_builders" ADD CONSTRAINT "saved_builders_builder_id_fkey" FOREIGN KEY ("builder_id") REFERENCES "builder_profiles"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "build_rating_transactions" ADD CONSTRAINT "build_rating_transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "build_rating_transactions" ADD CONSTRAINT "build_rating_transactions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_invitations" ADD CONSTRAINT "project_invitations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_invitations" ADD CONSTRAINT "project_invitations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploader_id_fkey" FOREIGN KEY ("uploader_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
