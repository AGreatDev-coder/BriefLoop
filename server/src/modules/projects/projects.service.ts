import {
  FeedbackClassification,
  FeedbackDecision,
  FeedbackTargetType,
  NotificationType,
  Prisma,
  ProjectType,
} from '@prisma/client';
import {
  buildDefinitionOfDone,
  CHECKLISTS,
  classifyFeedback,
  computeClarityScore,
  matchChecklistItemInMessage,
  normalizeForMatch,
  validateEvidenceQuote,
} from '../../engine/index.js';
import { prisma } from '../../config/database.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/ApiError.js';
import { generateOpaqueToken, hashTokenSha256 } from '../../utils/crypto.js';
import { createNotification } from '../../services/notificationService.js';
import { realtimeHub } from '../../services/realtimeHub.js';
import {
  applyProjectCompletionRatingTx,
  syncBuilderProfileMetricsTx,
} from '../../services/ratingEngine.js';
import {
  computeProgressFromMilestones,
  createProjectInTx,
  getAuthorizedProject,
  loadFullProjectBundle,
  mapMilestoneStatusToDb,
} from '../../services/projectService.js';
import { storeMediaFile } from '../../services/uploadService.js';

async function recomputeBriefMetricsTx(tx: Prisma.TransactionClient, projectId: string) {
  const reqs = await tx.projectRequirement.findMany({
    where: { projectId },
    orderBy: { orderIndex: 'asc' },
  });
  const mapped = reqs.map((r) => ({
    id: r.id,
    checklist_key: r.checklistKey,
    category: r.category,
    title: r.title,
    text: r.description,
    tag: r.tag,
    priority: r.priority,
    evidence_quote: r.evidenceQuote,
    source: r.source,
  }));
  const { clarityScore } = computeClarityScore(mapped);
  const definitionOfDone = buildDefinitionOfDone(mapped);
  await tx.project.update({
    where: { id: projectId },
    data: { clarityScore, definitionOfDone },
  });
}

async function emitBundleUpdate(projectId: string, actorUserId?: string) {
  realtimeHub.emitToProject(projectId, 'project_updated', { projectId }, actorUserId);
}

export async function listProjectsForUser(userId: string, activeRole: 'BUILDER' | 'CLIENT') {
  if (activeRole === 'BUILDER') {
    const rows = await prisma.project.findMany({
      where: { builderId: userId },
      include: { milestones: { select: { status: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      client_name: p.clientName,
      project_type: p.projectType,
      status: p.status,
      raw_message: p.rawMessage,
      clarity_score: p.clarityScore,
      red_flags: p.redFlags,
      definition_of_done: p.definitionOfDone,
      frozen_version: p.frozenVersion,
      client_token_hash: p.clientTokenHash,
      client_token_plain: p.clientTokenPlain || '',
      off_days: p.offDays,
      deadline_iso: p.deadlineIso,
      reminder_time: p.reminderTime,
      preview_url: p.previewUrl,
      builder_id: p.builderId,
      client_id: p.clientId || undefined,
      budget: p.budget || undefined,
      progress: computeProgressFromMilestones(p.status, p.milestones),
      paused: p.paused,
      cancelled: p.cancelled,
      completed_at: p.completedAt?.toISOString(),
      paused_at: p.pausedAt?.toISOString(),
      cancelled_at: p.cancelledAt?.toISOString(),
      project_weight: p.projectWeight,
      approved_extension_days: p.approvedExtensionDays,
      working_days: p.workingDays,
      update_deadline_hour: p.updateDeadlineHour,
      created_at: p.createdAt.toISOString(),
      updated_at: p.updatedAt.toISOString(),
    }));
  }

  const memberships = await prisma.projectMember.findMany({
    where: { userId, role: 'CLIENT', status: 'JOINED' },
    select: { projectId: true },
  });
  const memberIds = memberships.map((m) => m.projectId);

  const rows = await prisma.project.findMany({
    where: {
      OR: [{ clientId: userId }, { id: { in: memberIds } }],
    },
    include: { milestones: { select: { status: true } } },
    orderBy: { updatedAt: 'desc' },
  });

  return rows.map((p) => ({
    id: p.id,
    title: p.title,
    description: p.description,
    client_name: p.clientName,
    project_type: p.projectType,
    status: p.status,
    raw_message: p.rawMessage,
    clarity_score: p.clarityScore,
    red_flags: p.redFlags,
    definition_of_done: p.definitionOfDone,
    frozen_version: p.frozenVersion,
    client_token_hash: p.clientTokenHash,
    client_token_plain: '',
    off_days: p.offDays,
    deadline_iso: p.deadlineIso,
    reminder_time: p.reminderTime,
    preview_url: p.previewUrl,
    builder_id: p.builderId,
    client_id: p.clientId || undefined,
    budget: p.budget || undefined,
    progress: computeProgressFromMilestones(p.status, p.milestones),
    paused: p.paused,
    cancelled: p.cancelled,
    completed_at: p.completedAt?.toISOString(),
    paused_at: p.pausedAt?.toISOString(),
    cancelled_at: p.cancelledAt?.toISOString(),
    project_weight: p.projectWeight,
    approved_extension_days: p.approvedExtensionDays,
    working_days: p.workingDays,
    update_deadline_hour: p.updateDeadlineHour,
    created_at: p.createdAt.toISOString(),
    updated_at: p.updatedAt.toISOString(),
  }));
}

export async function listProjectBundlesForUser(userId: string, activeRole: 'BUILDER' | 'CLIENT') {
  const summaries = await listProjectsForUser(userId, activeRole);
  const bundles = await Promise.all(summaries.map((s) => loadFullProjectBundle(s.id)));
  return bundles.filter((b): b is NonNullable<typeof b> => b !== null);
}

export async function createProjectService(
  builderId: string,
  input: {
    title: string;
    client_name: string;
    raw_message: string;
    override_type?: ProjectType;
    deadline_iso?: string;
    budget?: string;
  }
) {
  const project = await prisma.$transaction((tx) =>
    createProjectInTx(tx, {
      builderId,
      title: input.title,
      clientName: input.client_name,
      rawMessage: input.raw_message,
      overrideType: input.override_type,
      deadlineIso: input.deadline_iso,
      budget: input.budget,
    })
  );
  realtimeHub.updateClientProjects(builderId, project.id);
  return loadFullProjectBundle(project.id);
}

export async function getProjectBundleForUser(projectId: string, userId: string) {
  await getAuthorizedProject(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function getProjectBundleByToken(token: string) {
  const tokenHash = hashTokenSha256(token.trim());
  const project = await prisma.project.findFirst({
    where: { OR: [{ clientTokenHash: tokenHash }, { clientTokenPlain: token.trim() }] },
    select: { id: true },
  });
  if (!project) return null;
  return loadFullProjectBundle(project.id);
}

export async function updateProjectSettingsService(
  projectId: string,
  userId: string,
  patch: {
    title?: string;
    description?: string;
    deadline_iso?: string;
    reminder_time?: string;
    budget?: string | null;
    approved_extension_days?: number;
    working_days?: number[];
    update_deadline_hour?: number;
    off_days?: string[];
  }
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });

  await prisma.project.update({
    where: { id: projectId },
    data: {
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
      ...(patch.deadline_iso !== undefined
        ? {
            deadlineIso: patch.deadline_iso,
            deadline: new Date(`${patch.deadline_iso.slice(0, 10)}T23:59:59.000Z`),
          }
        : {}),
      ...(patch.reminder_time !== undefined ? { reminderTime: patch.reminder_time } : {}),
      ...(patch.budget !== undefined ? { budget: patch.budget } : {}),
      ...(patch.approved_extension_days !== undefined
        ? { approvedExtensionDays: patch.approved_extension_days }
        : {}),
      ...(patch.working_days !== undefined ? { workingDays: patch.working_days } : {}),
      ...(patch.update_deadline_hour !== undefined
        ? { updateDeadlineHour: patch.update_deadline_hour }
        : {}),
      ...(patch.off_days !== undefined ? { offDays: patch.off_days } : {}),
    },
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function deleteProjectService(projectId: string, userId: string) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  await prisma.project.delete({ where: { id: projectId } });
}

export async function setProjectPauseService(
  projectId: string,
  userId: string,
  paused?: boolean
) {
  const { project } = await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  const nextPaused = paused !== undefined ? paused : !project.paused;

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: projectId },
      data: {
        paused: nextPaused,
        pausedAt: nextPaused ? new Date() : null,
      },
    });
    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: nextPaused ? 'Project paused' : 'Project resumed',
        detail: nextPaused
          ? 'Paused project — Build Score penalties suspended.'
          : 'Resumed active tracking.',
      },
    });
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function completeProjectService(projectId: string, userId: string) {
  const { project } = await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  const completedAt = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: projectId },
      data: {
        status: 'closed',
        completedAt,
        progress: 100,
      },
    });

    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: 'Project closed',
        detail: 'All steps approved and project closed.',
      },
    });

    await applyProjectCompletionRatingTx(tx, projectId, completedAt);
    await syncBuilderProfileMetricsTx(tx, project.builderId);

    // Notify joined clients
    const members = await tx.projectMember.findMany({
      where: { projectId, role: 'CLIENT', status: 'JOINED' },
    });
    for (const m of members) {
      await createNotification(
        {
          recipientId: m.userId,
          type: NotificationType.PROJECT_COMPLETED,
          title: 'Project completed',
          message: `"${project.title}" has been marked complete.`,
          relatedEntityType: 'project',
          relatedEntityId: projectId,
        },
        tx
      );
    }
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function rotateClientTokenService(projectId: string, userId: string) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  const token = generateOpaqueToken('bl', 12);
  const tokenHash = hashTokenSha256(token);

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: projectId },
      data: { clientTokenHash: tokenHash, clientTokenPlain: token },
    });
    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: 'Client link rotated',
        detail: 'Previous client link revoked and replaced.',
      },
    });
  });

  await emitBundleUpdate(projectId, userId);
  return token;
}

export async function toggleOffDayService(projectId: string, userId: string, date: string) {
  const { project } = await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  const exists = project.offDays.includes(date);
  const nextOffDays = exists
    ? project.offDays.filter((d) => d !== date)
    : [...project.offDays, date];

  await prisma.project.update({
    where: { id: projectId },
    data: { offDays: nextOffDays },
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function addRequirementService(
  projectId: string,
  userId: string,
  input: {
    checklist_key?: string;
    category: string;
    title: string;
    text: string;
    tag: 'confirmed' | 'assumed' | 'missing';
    priority: 'critical' | 'important' | 'nice';
    evidence_quote?: string | null;
  }
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  const count = await prisma.projectRequirement.count({ where: { projectId } });

  await prisma.$transaction(async (tx) => {
    await tx.projectRequirement.create({
      data: {
        projectId,
        checklistKey: input.checklist_key || `manual-${Date.now()}`,
        category: input.category,
        title: input.title.trim(),
        description: input.text.trim(),
        tag: input.tag,
        priority: input.priority,
        evidenceQuote: input.evidence_quote ?? null,
        source: 'manual',
        orderIndex: count,
      },
    });
    await recomputeBriefMetricsTx(tx, projectId);
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function updateRequirementService(
  projectId: string,
  requirementId: string,
  userId: string,
  patch: Partial<{
    title: string;
    text: string;
    category: string;
    tag: 'confirmed' | 'assumed' | 'missing';
    priority: 'critical' | 'important' | 'nice';
    evidence_quote: string | null;
    requirement_status: string;
  }>
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  const existing = await prisma.projectRequirement.findUnique({ where: { id: requirementId } });
  if (!existing || existing.projectId !== projectId) {
    throw new NotFoundError('Requirement not found.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.projectRequirement.update({
      where: { id: requirementId },
      data: {
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.text !== undefined ? { description: patch.text.trim() } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.tag !== undefined ? { tag: patch.tag } : {}),
        ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
        ...(patch.evidence_quote !== undefined ? { evidenceQuote: patch.evidence_quote } : {}),
        ...(patch.requirement_status !== undefined
          ? { requirementStatus: patch.requirement_status }
          : {}),
      },
    });
    await recomputeBriefMetricsTx(tx, projectId);
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function freezeBriefService(
  projectId: string,
  userId: string,
  overrideReason?: string
) {
  const { project } = await getAuthorizedProject(projectId, userId, { requireBuilder: true });

  await prisma.$transaction(async (tx) => {
    const nextVer = project.frozenVersion + 1;
    const reqs = await tx.projectRequirement.findMany({
      where: { projectId },
      orderBy: { orderIndex: 'asc' },
    });

    const reqSnapshots = reqs.map((r) => ({
      id: r.id,
      project_id: r.projectId,
      checklist_key: r.checklistKey,
      category: r.category,
      title: r.title,
      text: r.description,
      tag: r.tag,
      priority: r.priority,
      evidence_quote: r.evidenceQuote,
      source: r.source,
    }));

    await tx.briefVersion.create({
      data: {
        projectId,
        version: nextVer,
        overrideReason: overrideReason?.trim() || null,
        clarityScore: project.clarityScore,
        requirements: reqSnapshots as unknown as Prisma.InputJsonValue,
        definitionOfDone: project.definitionOfDone,
      },
    });

    await tx.project.update({
      where: { id: projectId },
      data: { frozenVersion: nextVer },
    });

    const milestoneCount = await tx.milestone.count({ where: { projectId } });
    if (nextVer === 1 && milestoneCount === 0) {
      const confirmed = reqs.filter((r) => r.tag === 'confirmed');
      const list = confirmed.length ? confirmed : reqs.slice(0, 3);
      if (list.length > 0) {
        await tx.milestone.createMany({
          data: list.map((r, idx) => ({
            projectId,
            title: r.title,
            category: r.category,
            status: 'TODO',
            order: idx,
            notes: [],
          })),
        });
      }
    }

    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: `Brief frozen v${nextVer}`,
        detail: overrideReason?.trim()
          ? `Frozen with override: ${overrideReason.trim()}`
          : `Frozen at ${project.clarityScore}% clarity.`,
      },
    });
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function listBriefVersionsService(projectId: string, userId: string) {
  await getAuthorizedProject(projectId, userId);
  const versions = await prisma.briefVersion.findMany({
    where: { projectId },
    orderBy: { version: 'asc' },
  });
  return versions.map((v) => ({
    version: v.version,
    frozen_at: v.frozenAt.toISOString(),
    override_reason: v.overrideReason || undefined,
    clarity_score: v.clarityScore,
    requirements: v.requirements,
    definition_of_done: v.definitionOfDone,
  }));
}

export async function acceptBriefUpdateService(
  projectId: string,
  proposalId: string,
  userId: string
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });

  await prisma.$transaction(async (tx) => {
    const prop = await tx.briefUpdateProposal.findUnique({ where: { id: proposalId } });
    if (!prop || prop.projectId !== projectId) {
      throw new NotFoundError('Brief update proposal not found.');
    }
    if (prop.status !== 'pending') return;

    await tx.briefUpdateProposal.update({
      where: { id: proposalId },
      data: { status: 'accepted' },
    });

    await tx.projectRequirement.updateMany({
      where: { projectId, checklistKey: prop.checklistKey },
      data: {
        tag: 'confirmed',
        description: prop.title,
        evidenceQuote: prop.quote,
        source: 'chat',
      },
    });

    await tx.openItem.updateMany({
      where: { projectId, checklistKey: prop.checklistKey },
      data: { resolved: true, answerQuote: prop.quote },
    });

    await recomputeBriefMetricsTx(tx, projectId);

    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: 'Confirmed from chat',
        detail: `"${prop.title}" confirmed with quote: "${prop.quote}"`,
      },
    });
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function rejectBriefUpdateService(
  projectId: string,
  proposalId: string,
  userId: string
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });

  await prisma.$transaction(async (tx) => {
    const prop = await tx.briefUpdateProposal.findUnique({ where: { id: proposalId } });
    if (!prop || prop.projectId !== projectId) {
      throw new NotFoundError('Brief update proposal not found.');
    }
    await tx.briefUpdateProposal.update({
      where: { id: proposalId },
      data: { status: 'rejected' },
    });
    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: 'Proposal rejected',
        detail: `Rejected brief update for "${prop.title}".`,
      },
    });
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function addMilestoneService(
  projectId: string,
  userId: string,
  title: string,
  category = 'Custom'
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });

  await prisma.$transaction(async (tx) => {
    const count = await tx.milestone.count({ where: { projectId } });
    await tx.milestone.create({
      data: {
        projectId,
        title: title.trim(),
        category: category.trim() || 'Custom',
        status: 'TODO',
        order: count,
        notes: [],
      },
    });
    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: 'Milestone added',
        detail: `Added "${title.trim()}".`,
      },
    });
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function updateMilestoneService(
  projectId: string,
  milestoneId: string,
  userId: string,
  patch: { title?: string; category?: string; status?: string }
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  const existing = await prisma.milestone.findUnique({ where: { id: milestoneId } });
  if (!existing || existing.projectId !== projectId) {
    throw new NotFoundError('Milestone not found.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.milestone.update({
      where: { id: milestoneId },
      data: {
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.category !== undefined ? { category: patch.category } : {}),
        ...(patch.status !== undefined ? { status: mapMilestoneStatusToDb(patch.status) } : {}),
      },
    });

    if (patch.status !== undefined) {
      await tx.activityLog.create({
        data: {
          projectId,
          actor: 'BUILDER',
          action: 'Milestone status',
          detail: `Marked milestone as ${patch.status}.`,
        },
      });
    }
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function deleteMilestoneService(
  projectId: string,
  milestoneId: string,
  userId: string
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  const existing = await prisma.milestone.findUnique({ where: { id: milestoneId } });
  if (!existing || existing.projectId !== projectId) {
    throw new NotFoundError('Milestone not found.');
  }
  await prisma.milestone.delete({ where: { id: milestoneId } });
  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function reorderMilestonesService(
  projectId: string,
  userId: string,
  orderedIds: string[]
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });

  await prisma.$transaction(async (tx) => {
    for (let idx = 0; idx < orderedIds.length; idx++) {
      await tx.milestone.updateMany({
        where: { id: orderedIds[idx], projectId },
        data: { order: idx },
      });
    }
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function approveMilestoneService(
  projectId: string,
  milestoneId: string,
  userId: string
) {
  const { project } = await getAuthorizedProject(projectId, userId);
  const existing = await prisma.milestone.findUnique({ where: { id: milestoneId } });
  if (!existing || existing.projectId !== projectId) {
    throw new NotFoundError('Milestone not found.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.milestone.update({
      where: { id: milestoneId },
      data: { status: 'APPROVED', approvedAt: new Date() },
    });
    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'CLIENT',
        action: 'Step approved',
        detail: `Approved step "${existing.title}".`,
      },
    });
    if (project.builderId !== userId) {
      await createNotification(
        {
          recipientId: project.builderId,
          type: NotificationType.MILESTONE_APPROVED,
          title: 'Milestone approved',
          message: `Client approved "${existing.title}" on ${project.title}.`,
          relatedEntityType: 'project',
          relatedEntityId: projectId,
        },
        tx
      );
    }
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function postDailyUpdateService(
  projectId: string,
  userId: string,
  input: {
    date: string;
    note: string;
    client_summary: string;
    pending_tasks?: string;
    blockers?: string;
    next_actions?: string;
    progress_percent?: number;
    suggested_milestone_id?: string;
    suggested_status?: 'in_progress' | 'done';
  },
  file?: Express.Multer.File
) {
  const { project } = await getAuthorizedProject(projectId, userId, { requireBuilder: true });

  const existingSameDay = await prisma.dailyUpdate.findUnique({
    where: { projectId_date: { projectId, date: input.date } },
  });
  if (existingSameDay) {
    throw new ConflictError(
      `An update already exists for ${input.date}. Only one proof per day is allowed.`
    );
  }

  let mediaId: string | undefined;
  let mediaType: 'image' | 'video' | undefined;
  if (file) {
    const asset = await storeMediaFile({
      file,
      uploaderId: userId,
      scope: 'DAILY_UPDATE',
      projectId,
      isPublic: false,
    });
    mediaId = asset.id;
    mediaType = asset.mediaType as 'image' | 'video';
  }

  await prisma.$transaction(async (tx) => {
    await tx.dailyUpdate.create({
      data: {
        projectId,
        builderId: userId,
        date: input.date,
        note: input.note.trim(),
        clientSummary: (input.client_summary || input.note).trim(),
        pendingTasks: input.pending_tasks?.trim() || null,
        blockers: input.blockers?.trim() || null,
        nextActions: input.next_actions?.trim() || null,
        progressPercent: input.progress_percent ?? null,
        suggestedMilestoneId: input.suggested_milestone_id || null,
        suggestedStatus: input.suggested_status || null,
        mediaId: mediaId || null,
        mediaType: mediaType || null,
      },
    });

    if (input.suggested_milestone_id && input.suggested_status) {
      await tx.milestone.updateMany({
        where: { id: input.suggested_milestone_id, projectId },
        data: { status: mapMilestoneStatusToDb(input.suggested_status) },
      });
    }

    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: 'Daily proof posted',
        detail: `Posted update for ${input.date}.`,
      },
    });

    const clients = await tx.projectMember.findMany({
      where: { projectId, role: 'CLIENT', status: 'JOINED' },
    });
    for (const c of clients) {
      await createNotification(
        {
          recipientId: c.userId,
          type: NotificationType.DAILY_UPDATE,
          title: `Daily update on ${project.title}`,
          message: (input.client_summary || input.note).trim().slice(0, 140),
          relatedEntityType: 'project',
          relatedEntityId: projectId,
        },
        tx
      );
    }
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function listDailyUpdatesService(projectId: string, userId: string) {
  await getAuthorizedProject(projectId, userId);
  const bundle = await loadFullProjectBundle(projectId);
  return bundle?.daily_updates || [];
}

export async function reactToDailyUpdateService(
  projectId: string,
  updateId: string,
  userId: string,
  kind: 'looks_good' | 'suggest_change',
  comment?: string
) {
  const { project } = await getAuthorizedProject(projectId, userId);
  const update = await prisma.dailyUpdate.findUnique({ where: { id: updateId } });
  if (!update || update.projectId !== projectId) {
    throw new NotFoundError('Daily update not found.');
  }

  await prisma.$transaction(async (tx) => {
    await tx.dailyUpdateReaction.create({
      data: {
        updateId,
        userId,
        kind,
        comment: comment?.trim() || null,
      },
    });
    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'CLIENT',
        action: kind === 'looks_good' ? 'Update liked' : 'Change suggested',
        detail:
          comment?.trim() || (kind === 'looks_good' ? 'Looks good!' : 'Suggested a change.'),
      },
    });

    if (project.builderId !== userId) {
      await createNotification(
        {
          recipientId: project.builderId,
          type: NotificationType.DAILY_UPDATE,
          title: kind === 'looks_good' ? 'Client liked your daily update' : 'Client suggested a change',
          message: comment?.trim() || `${project.title} (${update.date})`,
          relatedEntityType: 'project',
          relatedEntityId: projectId,
        },
        tx
      );
    }
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function listMessagesService(projectId: string, userId: string) {
  await getAuthorizedProject(projectId, userId);
  const bundle = await loadFullProjectBundle(projectId);
  return bundle?.messages || [];
}

export async function sendMessageService(
  projectId: string,
  userId: string,
  text: string,
  questionKey?: string
) {
  // Server derives sender role strictly from authenticated membership — never trusts client!
  const { project, memberRole } = await getAuthorizedProject(projectId, userId);
  const cleanText = text.trim();
  if (!cleanText) throw new BadRequestError('Message cannot be empty.');

  const senderRole = memberRole === 'builder' ? 'BUILDER' : 'CLIENT';

  await prisma.$transaction(async (tx) => {
    const msg = await tx.message.create({
      data: {
        projectId,
        senderId: userId,
        senderRole,
        message: cleanText,
        isAuto: false,
      },
    });

    if (memberRole === 'client') {
      const [requirements, openItems] = await Promise.all([
        tx.projectRequirement.findMany({ where: { projectId } }),
        tx.openItem.findMany({ where: { projectId } }),
      ]);

      const isQuestion =
        cleanText.includes('?') || /^(what|when|how|kitna|kab|kya|kaun)/i.test(cleanText);
      if (isQuestion && !questionKey) {
        const normMsg = normalizeForMatch(cleanText);
        const matchedConfirmed = requirements.find(
          (r) =>
            r.tag === 'confirmed' &&
            r.evidenceQuote &&
            r.title
              .toLowerCase()
              .split(/\s+/)
              .some((w) => w.length > 3 && normMsg.includes(w))
        );
        if (matchedConfirmed) {
          await tx.message.create({
            data: {
              projectId,
              senderRole: 'SYSTEM',
              message: `From confirmed brief (${matchedConfirmed.title}): "${matchedConfirmed.evidenceQuote}"`,
              isAuto: true,
            },
          });
        }
      }

      const checklist = CHECKLISTS[project.projectType] || CHECKLISTS.custom;
      const openKeys = new Set(openItems.filter((o) => !o.resolved).map((o) => o.checklistKey));
      const explicitDef = questionKey
        ? checklist.find((c) => c.key === questionKey) ||
          ({
            key: questionKey,
            label: openItems.find((o) => o.checklistKey === questionKey)?.title || questionKey,
          } as { key: string; label: string })
        : null;
      const candidateChecklist = checklist.filter((c) => openKeys.has(c.key));
      const matchedDef = explicitDef || matchChecklistItemInMessage(cleanText, candidateChecklist);

      if (matchedDef && validateEvidenceQuote(cleanText, cleanText)) {
        await tx.briefUpdateProposal.create({
          data: {
            projectId,
            messageId: msg.id,
            checklistKey: matchedDef.key,
            title: matchedDef.label,
            quote: cleanText,
            status: 'pending',
          },
        });
        await tx.activityLog.create({
          data: {
            projectId,
            actor: 'SYSTEM',
            action: 'Brief update proposed',
            detail: `Client reply matched "${matchedDef.label}". Awaiting builder confirmation.`,
          },
        });
      }

      await createNotification(
        {
          recipientId: project.builderId,
          type: NotificationType.NEW_MESSAGE,
          title: `New message on ${project.title}`,
          message: cleanText.slice(0, 140),
          relatedEntityType: 'project',
          relatedEntityId: projectId,
        },
        tx
      );
    } else {
      const clients = await tx.projectMember.findMany({
        where: { projectId, role: 'CLIENT', status: 'JOINED' },
      });
      for (const c of clients) {
        if (c.userId !== userId) {
          await createNotification(
            {
              recipientId: c.userId,
              type: NotificationType.NEW_MESSAGE,
              title: `New message from builder on ${project.title}`,
              message: cleanText.slice(0, 140),
              relatedEntityType: 'project',
              relatedEntityId: projectId,
            },
            tx
          );
        }
      }
    }
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function editAutoMessageService(
  projectId: string,
  messageId: string,
  userId: string,
  text: string
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  const msg = await prisma.message.findUnique({ where: { id: messageId } });
  if (!msg || msg.projectId !== projectId) throw new NotFoundError('Message not found.');
  if (!msg.isAuto) throw new ForbiddenError('Only AUTO messages can be edited.');

  await prisma.message.update({
    where: { id: messageId },
    data: { message: text.trim() },
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function retractAutoMessageService(
  projectId: string,
  messageId: string,
  userId: string
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  const msg = await prisma.message.findUnique({ where: { id: messageId } });
  if (!msg || msg.projectId !== projectId) throw new NotFoundError('Message not found.');

  await prisma.$transaction(async (tx) => {
    await tx.message.update({
      where: { id: messageId },
      data: { retracted: true },
    });
    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: 'AUTO reply retracted',
        detail: 'Builder retracted an automatic brief reply.',
      },
    });
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function submitFeedbackService(
  projectId: string,
  userId: string,
  input: {
    target_type: FeedbackTargetType;
    target_id: string;
    target_label: string;
    preview_version_id?: string;
    text: string;
  }
) {
  const { project } = await getAuthorizedProject(projectId, userId);

  const [latestFrozen, reqs, milestones] = await Promise.all([
    prisma.briefVersion.findFirst({
      where: { projectId },
      orderBy: { version: 'desc' },
    }),
    prisma.projectRequirement.findMany({ where: { projectId } }),
    prisma.milestone.findMany({ where: { projectId } }),
  ]);

  const frozenReqs = latestFrozen
    ? (latestFrozen.requirements as Array<{ title: string; text: string }>)
    : reqs.map((r) => ({ title: r.title, text: r.description }));

  const classified = classifyFeedback(input.text, frozenReqs, milestones);
  const dbClassification = classified.kind.toUpperCase() as FeedbackClassification;

  await prisma.$transaction(async (tx) => {
    await tx.feedback.create({
      data: {
        projectId,
        authorId: userId,
        targetType: input.target_type,
        targetId: input.target_id,
        targetLabel: input.target_label,
        previewVersionId: input.preview_version_id || null,
        text: input.text.trim(),
        classification: dbClassification,
        confidence: classified.confidence,
        reason: classified.reason,
      },
    });

    if (classified.kind === 'tweak' && classified.matchedMilestoneId) {
      const ms = await tx.milestone.findUnique({ where: { id: classified.matchedMilestoneId } });
      if (ms) {
        await tx.milestone.update({
          where: { id: ms.id },
          data: { notes: [...ms.notes, `Tweak: ${input.text.trim()}`] },
        });
      }
    }

    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'CLIENT',
        action: `Feedback (${classified.kind.replace('_', ' ')})`,
        detail: input.text.trim(),
      },
    });

    if (project.builderId !== userId) {
      await createNotification(
        {
          recipientId: project.builderId,
          type: NotificationType.NEW_MESSAGE,
          title: `Client feedback (${classified.kind.replace('_', ' ')})`,
          message: input.text.trim().slice(0, 140),
          relatedEntityType: 'project',
          relatedEntityId: projectId,
        },
        tx
      );
    }
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function listFeedbackService(projectId: string, userId: string) {
  await getAuthorizedProject(projectId, userId);
  const bundle = await loadFullProjectBundle(projectId);
  return bundle?.feedback || [];
}

export async function decideChangeRequestService(
  projectId: string,
  feedbackId: string,
  userId: string,
  decision: 'accepted' | 'priced' | 'declined',
  priceAmount?: string
) {
  const { project } = await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  const fb = await prisma.feedback.findUnique({ where: { id: feedbackId } });
  if (!fb || fb.projectId !== projectId) {
    throw new NotFoundError('Feedback item not found.');
  }

  const dbDecision = decision.toUpperCase() as FeedbackDecision;

  await prisma.$transaction(async (tx) => {
    await tx.feedback.update({
      where: { id: feedbackId },
      data: {
        decision: dbDecision,
        ...(priceAmount ? { priceAmount } : {}),
      },
    });

    if (decision === 'accepted' || decision === 'priced') {
      const reqCount = await tx.projectRequirement.count({ where: { projectId } });
      await tx.projectRequirement.create({
        data: {
          projectId,
          checklistKey: `cr-${feedbackId.slice(0, 8)}`,
          category: 'Change Request',
          title: fb.text.slice(0, 56),
          description: fb.text,
          tag: 'confirmed',
          priority: 'important',
          evidenceQuote: fb.text,
          source: 'change_request',
          orderIndex: reqCount,
        },
      });

      const msCount = await tx.milestone.count({ where: { projectId } });
      await tx.milestone.create({
        data: {
          projectId,
          title: `CR: ${fb.text.slice(0, 48)}`,
          category: 'Change Request',
          status: 'TODO',
          order: msCount,
          notes: priceAmount ? [`Priced add-on: ${priceAmount}`] : [],
        },
      });

      if (project.frozenVersion > 0) {
        const nextVer = project.frozenVersion + 1;
        const allReqs = await tx.projectRequirement.findMany({
          where: { projectId },
          orderBy: { orderIndex: 'asc' },
        });
        await tx.briefVersion.create({
          data: {
            projectId,
            version: nextVer,
            clarityScore: project.clarityScore,
            requirements: allReqs.map((r) => ({
              id: r.id,
              project_id: r.projectId,
              checklist_key: r.checklistKey,
              category: r.category,
              title: r.title,
              text: r.description,
              tag: r.tag,
              priority: r.priority,
              evidence_quote: r.evidenceQuote,
              source: r.source,
            })) as unknown as Prisma.InputJsonValue,
            definitionOfDone: project.definitionOfDone,
          },
        });
        await tx.project.update({
          where: { id: projectId },
          data: { frozenVersion: nextVer },
        });
      }
    }

    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: `Change request ${decision}`,
        detail: priceAmount ? `${fb.text} (${priceAmount})` : fb.text,
      },
    });
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function setPreviewUrlService(
  projectId: string,
  userId: string,
  url: string | null
) {
  await getAuthorizedProject(projectId, userId, { requireBuilder: true });

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: projectId },
      data: { previewUrl: url ? url.trim() : null },
    });
    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: 'Preview link updated',
        detail: url ? `Set live preview to ${url.trim()}` : 'Cleared live preview link.',
      },
    });
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function markPreviewVersionService(
  projectId: string,
  userId: string,
  note: string
) {
  const { project } = await getAuthorizedProject(projectId, userId, { requireBuilder: true });
  if (!project.previewUrl) {
    throw new BadRequestError('Save a preview link before marking a new version.');
  }

  await prisma.$transaction(async (tx) => {
    const latest = await tx.previewVersion.findFirst({
      where: { projectId },
      orderBy: { version: 'desc' },
    });
    const nextVer = latest ? latest.version + 1 : 1;
    await tx.previewVersion.create({
      data: {
        projectId,
        version: nextVer,
        url: project.previewUrl!,
        note: note.trim() || `Preview v${nextVer}`,
      },
    });
    await tx.activityLog.create({
      data: {
        projectId,
        actor: 'BUILDER',
        action: `Preview v${nextVer} marked`,
        detail: note.trim() || project.previewUrl!,
      },
    });
  });

  await emitBundleUpdate(projectId, userId);
  return loadFullProjectBundle(projectId);
}

export async function listPreviewVersionsService(projectId: string, userId: string) {
  await getAuthorizedProject(projectId, userId);
  const versions = await prisma.previewVersion.findMany({
    where: { projectId },
    orderBy: { version: 'desc' },
  });
  return versions.map((pv) => ({
    id: pv.id,
    project_id: pv.projectId,
    version: pv.version,
    url: pv.url,
    note: pv.note,
    created_at: pv.createdAt.toISOString(),
  }));
}
