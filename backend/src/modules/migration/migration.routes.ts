import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { UnauthorizedError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import { mapMilestoneStatusToDb } from '../../services/projectService.js';
import { syncBuilderProfileMetricsTx } from '../../services/ratingEngine.js';
import { upsertMyBuilderProfile } from '../builders/builders.service.js';
import { upsertMyClientProfile } from '../clients/clients.service.js';

export const migrationRouter = Router();

const ImportLocalDataSchema = z.object({
  bundles: z.array(z.any()).optional().default([]),
  builderProfile: z.any().optional(),
  clientProfile: z.any().optional(),
  savedBuilders: z.array(z.any()).optional().default([]),
  projectRequests: z.array(z.any()).optional().default([]),
  scoreTransactions: z.array(z.any()).optional().default([]),
});

/**
 * Explicit non-destructive import utility for migrating local browser IndexedDB data
 * into PostgreSQL without silently overwriting existing server records.
 */
migrationRouter.post(
  '/import-local',
  authenticate,
  validate({ body: ImportLocalDataSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const userId = req.user.id;
      const body = req.body;

      let importedProjects = 0;
      let skippedProjects = 0;
      let importedTransactions = 0;

      for (const b of body.bundles) {
        if (!b?.project?.id || !b?.project?.title) continue;
        const exists = await prisma.project.findUnique({ where: { id: b.project.id } });
        if (exists) {
          skippedProjects += 1;
          continue;
        }

        await prisma.$transaction(async (tx) => {
          const p = b.project;
          await tx.project.create({
            data: {
              id: p.id,
              builderId: userId,
              title: String(p.title),
              description: String(p.description || p.raw_message || ''),
              clientName: String(p.client_name || 'Client'),
              projectType: p.project_type || 'custom',
              status: p.status || 'active',
              rawMessage: String(p.raw_message || ''),
              clarityScore: Number(p.clarity_score || 0),
              redFlags: p.red_flags || [],
              definitionOfDone: p.definition_of_done || [],
              frozenVersion: Number(p.frozen_version || 0),
              clientTokenHash: String(p.client_token_hash || `migrated-${p.id}`),
              clientTokenPlain: p.client_token_plain || null,
              offDays: p.off_days || [],
              deadline: new Date(`${String(p.deadline_iso).slice(0, 10)}T23:59:59.000Z`),
              deadlineIso: String(p.deadline_iso).slice(0, 10),
              approvedExtensionDays: Number(p.approved_extension_days || 0),
              projectWeight: p.project_weight || 'Medium',
              workingDays: p.working_days || [1, 2, 3, 4, 5],
              updateDeadlineHour: Number(p.update_deadline_hour ?? 20),
              reminderTime: String(p.reminder_time || '19:00'),
              previewUrl: p.preview_url || null,
              paused: Boolean(p.paused),
              cancelled: Boolean(p.cancelled),
              completedAt: p.completed_at ? new Date(p.completed_at) : null,
            },
          });

          await tx.projectMember.create({
            data: { projectId: p.id, userId, role: 'BUILDER', status: 'JOINED' },
          });

          if (Array.isArray(b.requirements) && b.requirements.length > 0) {
            await tx.projectRequirement.createMany({
              data: b.requirements.map((r: any, idx: number) => ({
                projectId: p.id,
                checklistKey: String(r.checklist_key || `req-${idx}`),
                category: String(r.category || 'Scope'),
                title: String(r.title || 'Requirement'),
                description: String(r.text || ''),
                tag: r.tag || 'missing',
                priority: r.priority || 'important',
                evidenceQuote: r.evidence_quote ?? null,
                source: r.source || 'engine',
                orderIndex: idx,
              })),
            });
          }

          if (Array.isArray(b.milestones) && b.milestones.length > 0) {
            await tx.milestone.createMany({
              data: b.milestones.map((m: any, idx: number) => ({
                projectId: p.id,
                title: String(m.title || 'Milestone'),
                category: String(m.category || 'Custom'),
                status: mapMilestoneStatusToDb(String(m.status || 'todo')),
                order: m.order ?? idx,
                notes: Array.isArray(m.notes) ? m.notes : [],
                approvedAt: m.approved_at ? new Date(m.approved_at) : null,
              })),
            });
          }

          if (Array.isArray(b.daily_updates)) {
            for (const u of b.daily_updates) {
              await tx.dailyUpdate
                .create({
                  data: {
                    projectId: p.id,
                    builderId: userId,
                    date: String(u.date),
                    note: String(u.note || ''),
                    clientSummary: String(u.client_summary || u.note || ''),
                    pendingTasks: u.pending_tasks || null,
                    blockers: u.blockers || null,
                    nextActions: u.next_actions || null,
                    progressPercent: u.progress_percent ?? null,
                    createdAt: u.created_at ? new Date(u.created_at) : new Date(),
                  },
                })
                .catch(() => undefined);
            }
          }

          if (Array.isArray(b.messages) && b.messages.length > 0) {
            await tx.message.createMany({
              data: b.messages.map((m: any) => ({
                projectId: p.id,
                senderRole:
                  m.sender === 'builder' ? 'BUILDER' : m.sender === 'client' ? 'CLIENT' : 'SYSTEM',
                message: String(m.text || ''),
                isAuto: Boolean(m.is_auto),
                retracted: Boolean(m.retracted),
                createdAt: m.created_at ? new Date(m.created_at) : new Date(),
              })),
            });
          }
        });
        importedProjects += 1;
      }

      if (body.builderProfile) {
        await upsertMyBuilderProfile(userId, body.builderProfile).catch(() => undefined);
      }
      if (body.clientProfile) {
        await upsertMyClientProfile(userId, body.clientProfile).catch(() => undefined);
      }

      for (const txItem of body.scoreTransactions) {
        if (!txItem?.event_key || !txItem?.project_id) continue;
        const existingTx = await prisma.buildRatingTransaction.findUnique({
          where: { eventKey: txItem.event_key },
        });
        if (existingTx) continue;
        const proj = await prisma.project.findUnique({ where: { id: txItem.project_id } });
        if (!proj) continue;
        await prisma.buildRatingTransaction.create({
          data: {
            userId,
            projectId: proj.id,
            projectTitle: String(txItem.project_title || proj.title),
            eventKey: String(txItem.event_key),
            previousRating: Number(txItem.previous_score || 1000),
            currentRating: Number(txItem.current_score || 1000),
            ratingDelta: Number(txItem.delta || 0),
            projectWeight: txItem.project_weight || 'Medium',
            deadlinePerformance: Number(txItem.deadline_performance ?? 100),
            updateConsistency: Number(txItem.update_consistency ?? 100),
            calculationBreakdown: txItem.calculation_breakdown || {},
            reason: String(txItem.reason || 'Migrated from local storage'),
            createdAt: txItem.created_at ? new Date(txItem.created_at) : new Date(),
          },
        });
        importedTransactions += 1;
      }

      await prisma.$transaction((tx) => syncBuilderProfileMetricsTx(tx, userId));

      sendSuccess(res, {
        importedProjects,
        skippedProjects,
        importedTransactions,
      });
    } catch (err) {
      next(err);
    }
  }
);
