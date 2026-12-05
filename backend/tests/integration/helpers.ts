import { prisma } from '../../src/config/database.js';
import { createApp } from '../../src/app.js';

export const app = createApp();

export async function resetTestDatabase() {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      notifications,
      media_assets,
      project_invitations,
      project_members,
      build_rating_transactions,
      saved_builders,
      project_requests,
      activity_logs,
      feedback,
      messages,
      preview_versions,
      daily_update_reactions,
      daily_updates,
      milestones,
      brief_versions,
      brief_update_proposals,
      open_items,
      project_requirements,
      projects,
      portfolio_projects,
      builder_services,
      client_profiles,
      builder_profiles,
      login_attempts,
      refresh_sessions,
      users
    RESTART IDENTITY CASCADE
  `);
}
