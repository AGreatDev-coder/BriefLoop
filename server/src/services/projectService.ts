import { addDays, format } from 'date-fns';
import {
  MilestoneStatus,
  Prisma,
  ProjectType,
  ProjectWeight,
  SenderRole,
} from '@prisma/client';
import { analyzeBrief } from '../engine/index.js';
import { prisma } from '../config/database.js';
import { ForbiddenError, NotFoundError } from '../utils/ApiError.js';
import { generateOpaqueToken, hashTokenSha256 } from '../utils/crypto.js';
import { classifyProjectWeight } from './ratingEngine.js';

export function mapMilestoneStatusToFrontend(status: MilestoneStatus): 'todo' | 'in_progress' | 'done' | 'approved' {
  switch (status) {
    case 'IN_PROGRESS':
      return 'in_progress';
    case 'DONE':
      return 'done';
    case 'APPROVED':
      return 'approved';
    case 'TODO':
    default:
      return 'todo';
  }
}

export function mapMilestoneStatusToDb(status: string): MilestoneStatus {
  switch (status.toLowerCase()) {
    case 'in_progress':
      return 'IN_PROGRESS';
    case 'done':
      return 'DONE';
    case 'approved':
      return 'APPROVED';
    case 'todo':
    default:
      return 'TODO';
  }
}

export function mapSenderRoleToFrontend(role: SenderRole): 'builder' | 'client' | 'system' {
  switch (role) {
    case 'BUILDER':
      return 'builder';
    case 'CLIENT':
      return 'client';
    default:
      return 'system';
  }
}

export function computeProgressFromMilestones(
  status: string,
  milestones: Array<{ status: MilestoneStatus }>
): number {
  if (status === 'closed') return 100;
  if (!milestones.length) return 0;
  const doneCount = milestones.filter(
    (m) => m.status === 'DONE' || m.status === 'APPROVED'
  ).length;
  return Math.round((doneCount / milestones.length) * 100);
}

export async function getAuthorizedProject(
  projectId: string,
  userId: string,
  options?: { requireBuilder?: boolean; requireClient?: boolean }
) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
  });
  if (!project) {
    throw new NotFoundError('You do not have access to this project.');
  }

  const isBuilderOwner = project.builderId === userId;
  let isJoinedClient = project.clientId === userId;

  if (!isBuilderOwner && !isJoinedClient) {
    const member = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
    });
    if (member && member.status === 'JOINED') {
      isJoinedClient = member.role === 'CLIENT';
    }
  }

  if (options?.requireBuilder && !isBuilderOwner) {
    throw new ForbiddenError('Only the project builder can perform this action.');
  }
  if (options?.requireClient && !isJoinedClient) {
    throw new ForbiddenError('Only a joined project client can perform this action.');
  }
  if (!isBuilderOwner && !isJoinedClient) {
    throw new ForbiddenError('You do not have access to this project.');
  }

  return {
    project,
    memberRole: (isBuilderOwner ? 'builder' : 'client') as 'builder' | 'client',
  };
}

export async function loadFullProjectBundle(projectId: string) {
  const p = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      requirements: { orderBy: { orderIndex: 'asc' } },
      openItems: { orderBy: { orderIndex: 'asc' } },
      messages: { orderBy: { createdAt: 'asc' } },
      briefUpdates: { orderBy: { createdAt: 'desc' } },
      briefVersions: { orderBy: { version: 'asc' } },
      milestones: { orderBy: { order: 'asc' } },
      dailyUpdates: {
        orderBy: { date: 'asc' },
        include: { reactions: { orderBy: { createdAt: 'asc' } } },
      },
      previewVersions: { orderBy: { version: 'desc' } },
      feedback: { orderBy: { createdAt: 'desc' } },
      activityLogs: { orderBy: { createdAt: 'desc' }, take: 100 },
    },
  });

  if (!p) return null;

  return {
    project: {
      id: p.id,
      title: p.title,
      description: p.description,
      client_name: p.clientName,
      project_type: p.projectType,
      status: p.status,
      raw_message: p.rawMessage,
      clarity_score: p.clarityScore,
      red_flags: p.redFlags as Array<{ word: string; reason: string }>,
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
    },
    requirements: p.requirements.map((r) => ({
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
      requirement_status: r.requirementStatus,
    })),
    open_items: p.openItems.map((o) => ({
      id: o.id,
      project_id: o.projectId,
      checklist_key: o.checklistKey,
      title: o.title,
      priority: o.priority,
      question: o.question,
      resolved: o.resolved,
      answer_quote: o.answerQuote || undefined,
    })),
    messages: p.messages.map((m) => ({
      id: m.id,
      project_id: m.projectId,
      sender: mapSenderRoleToFrontend(m.senderRole),
      text: m.message,
      is_auto: m.isAuto,
      retracted: m.retracted,
      created_at: m.createdAt.toISOString(),
    })),
    brief_updates_proposed: p.briefUpdates.map((u) => ({
      id: u.id,
      project_id: u.projectId,
      message_id: u.messageId,
      checklist_key: u.checklistKey,
      title: u.title,
      quote: u.quote,
      status: u.status,
      created_at: u.createdAt.toISOString(),
    })),
    brief_versions: p.briefVersions.map((v) => ({
      version: v.version,
      frozen_at: v.frozenAt.toISOString(),
      override_reason: v.overrideReason || undefined,
      clarity_score: v.clarityScore,
      requirements: v.requirements as unknown[],
      definition_of_done: v.definitionOfDone,
    })),
    milestones: p.milestones.map((m) => ({
      id: m.id,
      project_id: m.projectId,
      title: m.title,
      category: m.category,
      status: mapMilestoneStatusToFrontend(m.status),
      order: m.order,
      notes: m.notes,
      approved_at: m.approvedAt?.toISOString(),
    })),
    daily_updates: p.dailyUpdates.map((d) => ({
      id: d.id,
      project_id: d.projectId,
      date: d.date,
      note: d.note,
      client_summary: d.clientSummary,
      pending_tasks: d.pendingTasks || undefined,
      blockers: d.blockers || undefined,
      next_actions: d.nextActions || undefined,
      progress_percent: d.progressPercent ?? undefined,
      suggested_milestone_id: d.suggestedMilestoneId || undefined,
      suggested_status: (d.suggestedStatus as 'in_progress' | 'done' | undefined) || undefined,
      media_id: d.mediaId || undefined,
      media_type: (d.mediaType as 'image' | 'video' | undefined) || undefined,
      reactions: d.reactions.map((rx) => ({
        id: rx.id,
        kind: rx.kind,
        comment: rx.comment || undefined,
        created_at: rx.createdAt.toISOString(),
      })),
      created_at: d.createdAt.toISOString(),
    })),
    preview_versions: p.previewVersions.map((pv) => ({
      id: pv.id,
      project_id: pv.projectId,
      version: pv.version,
      url: pv.url,
      note: pv.note,
      created_at: pv.createdAt.toISOString(),
    })),
    feedback: p.feedback.map((f) => ({
      id: f.id,
      project_id: f.projectId,
      target_type: f.targetType,
      target_id: f.targetId,
      target_label: f.targetLabel,
      preview_version_id: f.previewVersionId || undefined,
      text: f.text,
      classification: f.classification.toLowerCase() as 'tweak' | 'change_request' | 'needs_decision',
      confidence: f.confidence,
      reason: f.reason,
      decision: f.decision ? (f.decision.toLowerCase() as 'accepted' | 'priced' | 'declined') : undefined,
      price_amount: f.priceAmount || undefined,
      created_at: f.createdAt.toISOString(),
    })),
    activity_log: p.activityLogs.map((a) => ({
      id: a.id,
      project_id: a.projectId,
      actor: mapSenderRoleToFrontend(a.actor),
      action: a.action,
      detail: a.detail,
      created_at: a.createdAt.toISOString(),
    })),
  };
}

export async function createProjectInTx(
  tx: Prisma.TransactionClient,
  input: {
    builderId: string;
    clientId?: string | null;
    title: string;
    clientName: string;
    description?: string;
    rawMessage: string;
    overrideType?: ProjectType;
    deadlineIso?: string;
    budget?: string;
    projectWeight?: ProjectWeight;
  }
) {
  const token = generateOpaqueToken('bl', 12);
  const tokenHash = hashTokenSha256(token);
  const extraction = analyzeBrief(input.rawMessage, input.overrideType);

  const defaultDeadline = format(addDays(new Date(), 18), 'yyyy-MM-dd');
  const deadlineIso = input.deadlineIso || defaultDeadline;
  const deadlineDate = new Date(`${deadlineIso.slice(0, 10)}T23:59:59.000Z`);
  const durationDays = Math.max(1, Math.round((deadlineDate.getTime() - Date.now()) / 86400000));

  const confirmedReqs = extraction.requirements.filter((r) => r.tag === 'confirmed');
  const milestoneSeeds = confirmedReqs.length ? confirmedReqs : extraction.requirements.slice(0, 3);

  const projectWeight =
    input.projectWeight ||
    classifyProjectWeight({
      projectType: extraction.projectType,
      featureCount: extraction.requirements.length,
      milestoneCount: milestoneSeeds.length,
      durationDays,
      description: input.rawMessage,
    });

  const project = await tx.project.create({
    data: {
      builderId: input.builderId,
      clientId: input.clientId || null,
      title: input.title.trim(),
      description: (input.description ?? input.rawMessage).trim(),
      clientName: input.clientName.trim(),
      projectType: extraction.projectType,
      status: 'active',
      rawMessage: input.rawMessage.trim(),
      clarityScore: extraction.clarityScore,
      redFlags: extraction.redFlags as unknown as Prisma.InputJsonValue,
      definitionOfDone: extraction.definitionOfDone,
      frozenVersion: 0,
      clientTokenHash: tokenHash,
      clientTokenPlain: token,
      offDays: [],
      deadline: deadlineDate,
      deadlineIso,
      projectWeight,
      budget: input.budget || null,
      progress: 0,
    },
  });

  if (extraction.requirements.length > 0) {
    await tx.projectRequirement.createMany({
      data: extraction.requirements.map((r, idx) => ({
        projectId: project.id,
        checklistKey: r.checklist_key,
        category: r.category,
        title: r.title,
        description: r.text,
        tag: r.tag,
        priority: r.priority,
        evidenceQuote: r.evidence_quote,
        source: r.source,
        orderIndex: idx,
      })),
    });
  }

  if (extraction.openItems.length > 0) {
    await tx.openItem.createMany({
      data: extraction.openItems.map((o, idx) => ({
        projectId: project.id,
        checklistKey: o.checklist_key,
        title: o.title,
        priority: o.priority,
        question: o.question,
        resolved: false,
        orderIndex: idx,
      })),
    });
  }

  if (milestoneSeeds.length > 0) {
    await tx.milestone.createMany({
      data: milestoneSeeds.map((req, idx) => ({
        projectId: project.id,
        title: req.title,
        category: req.category,
        status: 'TODO',
        order: idx,
        notes: [],
      })),
    });
  }

  await tx.message.create({
    data: {
      projectId: project.id,
      senderRole: 'SYSTEM',
      message: `Brief extracted (${extraction.typeLabel}). ${extraction.openItems.length} open item(s) pinned for clarification.`,
      isAuto: false,
    },
  });

  await tx.activityLog.create({
    data: {
      projectId: project.id,
      actor: 'BUILDER',
      action: 'Project created',
      detail: `Extracted brief for "${project.title}" (${project.clarityScore}% clarity).`,
    },
  });

  await tx.projectMember.create({
    data: {
      projectId: project.id,
      userId: input.builderId,
      role: 'BUILDER',
      status: 'JOINED',
    },
  });

  if (input.clientId && input.clientId !== input.builderId) {
    await tx.projectMember.create({
      data: {
        projectId: project.id,
        userId: input.clientId,
        role: 'CLIENT',
        status: 'JOINED',
      },
    });
  }

  return project;
}
