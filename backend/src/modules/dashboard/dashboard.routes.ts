import { Router, type NextFunction, type Request, type Response } from 'express';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { prisma } from '../../config/database.js';
import { authenticate } from '../../middleware/authenticate.js';
import { requireBuilder, requireClient } from '../../middleware/authorize.js';
import { UnauthorizedError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import { getBuildScoreSummaryForBuilder } from '../../services/ratingEngine.js';
import { computeProgressFromMilestones } from '../../services/projectService.js';
import { getOrCreateBuilderProfile } from '../builders/builders.service.js';
import {
  getOrCreateClientProfile,
  listSavedBuildersForClient,
} from '../clients/clients.service.js';
import { discoverBuildersService } from '../../services/discoveryService.js';
import { serializeProjectRequest } from '../requests/requests.service.js';

export const dashboardRouter = Router();

dashboardRouter.get(
  '/builder/dashboard',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const userId = req.user.id;

      const [buildScore, projects, incomingRequests, builderProfile, unreadNotifications] =
        await Promise.all([
          getBuildScoreSummaryForBuilder(userId),
          prisma.project.findMany({
            where: { builderId: userId },
            include: {
              milestones: { select: { id: true, title: true, status: true } },
              dailyUpdates: { select: { date: true }, orderBy: { date: 'desc' } },
            },
            orderBy: { updatedAt: 'desc' },
          }),
          prisma.projectRequest.findMany({
            where: {
              builderId: userId,
              status: { in: ['PENDING', 'CLARIFICATION_REQUESTED'] },
            },
            orderBy: { receivedAt: 'desc' },
            take: 25,
          }),
          getOrCreateBuilderProfile(userId),
          prisma.notification.count({ where: { recipientId: userId, isRead: false } }),
        ]);

      const todayStr = new Date().toISOString().slice(0, 10);
      const summarizeProject = (p: (typeof projects)[number]) => ({
        id: p.id,
        title: p.title,
        client_name: p.clientName,
        project_type: p.projectType,
        status: p.status,
        clarity_score: p.clarityScore,
        deadline_iso: p.deadlineIso,
        project_weight: p.projectWeight,
        paused: p.paused,
        cancelled: p.cancelled,
        progress: computeProgressFromMilestones(p.status, p.milestones),
        pending_approvals: p.milestones.filter((m) => m.status === 'DONE').length,
        has_today_update: p.dailyUpdates.some((u) => u.date === todayStr),
        completed_at: p.completedAt?.toISOString(),
        updated_at: p.updatedAt.toISOString(),
      });

      const activeProjects = projects
        .filter((p) => p.status !== 'closed' && !p.cancelled)
        .map(summarizeProject);
      const pastProjects = projects
        .filter((p) => p.status === 'closed' || p.cancelled)
        .map(summarizeProject);

      const now = new Date();
      const upcomingDeadlines = activeProjects
        .filter((p) => !p.paused)
        .map((p) => ({
          project_id: p.id,
          title: p.title,
          deadline_iso: p.deadline_iso,
          days_left: differenceInCalendarDays(parseISO(p.deadline_iso), now),
        }))
        .sort((a, b) => a.days_left - b.days_left);

      const pendingApprovals = activeProjects.reduce((acc, p) => acc + p.pending_approvals, 0);
      const dailyUpdateStatus = activeProjects.map((p) => ({
        project_id: p.id,
        title: p.title,
        updated_today: p.has_today_update,
      }));

      sendSuccess(res, {
        buildRating: buildScore.score,
        level: buildScore.level,
        ratingTrend: buildScore.trend,
        buildScore,
        activeProjects,
        pastProjects,
        incomingRequests: incomingRequests.map(serializeProjectRequest),
        upcomingDeadlines,
        pendingApprovals,
        dailyUpdateStatus,
        builderProfile,
        unreadNotifications,
        stats: {
          totalProjects: projects.length,
          activeCount: activeProjects.length,
          completedCount: pastProjects.length,
          incomingRequestsCount: incomingRequests.length,
        },
        analytics: {
          averageDeadlinePerformance: buildScore.averageDeadlinePerformance,
          averageUpdateConsistency: buildScore.averageUpdateConsistency,
          weightDistribution: buildScore.weightDistribution,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

dashboardRouter.get(
  '/client/dashboard',
  authenticate,
  requireClient,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const userId = req.user.id;

      const [clientProfile, memberships, sentRequests, savedBuilders, discovery, unreadNotifications] =
        await Promise.all([
          getOrCreateClientProfile(userId),
          prisma.projectMember.findMany({
            where: { userId, role: 'CLIENT', status: 'JOINED' },
            include: {
              project: {
                include: {
                  milestones: { select: { status: true } },
                  activityLogs: { orderBy: { createdAt: 'desc' }, take: 5 },
                },
              },
            },
          }),
          prisma.projectRequest.findMany({
            where: { clientId: userId },
            orderBy: { receivedAt: 'desc' },
          }),
          listSavedBuildersForClient(userId),
          discoverBuildersService({ sortBy: 'recommended', limit: 6 }, userId),
          prisma.notification.count({ where: { recipientId: userId, isRead: false } }),
        ]);

      const projectSummaries = memberships.map((m) => ({
        id: m.project.id,
        title: m.project.title,
        client_name: m.project.clientName,
        project_type: m.project.projectType,
        status: m.project.status,
        clarity_score: m.project.clarityScore,
        deadline_iso: m.project.deadlineIso,
        project_weight: m.project.projectWeight,
        progress: computeProgressFromMilestones(m.project.status, m.project.milestones),
        updated_at: m.project.updatedAt.toISOString(),
      }));

      const activeProjects = projectSummaries.filter((p) => p.status !== 'closed');
      const completedProjects = projectSummaries.filter((p) => p.status === 'closed');
      const serializedRequests = sentRequests.map(serializeProjectRequest);
      const pendingRequests = serializedRequests.filter(
        (r) => r.status === 'pending' || r.status === 'clarification_requested'
      );

      const recentActivity = memberships
        .flatMap((m) =>
          m.project.activityLogs.map((a) => ({
            id: a.id,
            project_id: a.projectId,
            project_title: m.project.title,
            action: a.action,
            detail: a.detail,
            created_at: a.createdAt.toISOString(),
          }))
        )
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 15);

      sendSuccess(res, {
        clientProfile,
        activeProjects,
        completedProjects,
        sentRequests: serializedRequests,
        pendingRequests,
        savedBuilders,
        recentActivity,
        recommendations: discovery.recommended,
        unreadNotifications,
      });
    } catch (err) {
      next(err);
    }
  }
);
