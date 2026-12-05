import { addDays, format, subDays } from 'date-fns';
import {
  analyzeBrief,
  buildDefinitionOfDone,
  CHECKLISTS,
  classifyFeedback,
  computeClarityScore,
  matchChecklistItemInMessage,
  normalizeForMatch,
  ProjectType,
  validateEvidenceQuote,
} from '../engine/index';
import { authApi, ForbiddenError, NotFoundError } from './auth';
import {
  applyProjectCompletionRating,
  buildScoreSummaryForUser,
  classifyProjectWeight,
} from './buildScore';
import { db } from './db';
import { generateSampleScreenshotBlob, validateAndPrepareMedia } from './media';
import {
  BriefLoopApi,
  BriefUpdateProposed,
  BuilderDiscoveryFilters,
  BuilderProfileRecord,
  ClientProfileRecord,
  DailyUpdateRecord,
  MilestoneRecord,
  ProjectBundle,
  ProjectRecord,
  RequirementRecord,
} from './types';

function uuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function nowIso(): string {
  return new Date().toISOString();
}

function randomToken(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = 'bl_';
  for (let i = 0; i < 12; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function hashToken(token: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(token);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `h_${token}`;
}

export function broadcastSync(projectId?: string) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('briefloop_sync');
      ch.postMessage({ type: 'sync', projectId, at: Date.now() });
      ch.close();
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('briefloop_sync_ping', JSON.stringify({ projectId, at: Date.now() }));
    }
  } catch {
    // Ignore storage/channel errors in restricted environments
  }
}

async function saveBundle(bundle: ProjectBundle): Promise<ProjectBundle> {
  bundle.project.updated_at = nowIso();
  await db.bundles.put({ ...bundle, id: bundle.project.id });
  broadcastSync(bundle.project.id);
  return bundle;
}

function addActivity(
  bundle: ProjectBundle,
  actor: 'builder' | 'client' | 'system',
  action: string,
  detail: string
) {
  bundle.activity_log.unshift({
    id: uuid(),
    project_id: bundle.project.id,
    actor,
    action,
    detail,
    created_at: nowIso(),
  });
}

function recomputeBriefMetrics(bundle: ProjectBundle) {
  const { clarityScore } = computeClarityScore(bundle.requirements);
  bundle.project.clarity_score = clarityScore;
  bundle.project.definition_of_done = buildDefinitionOfDone(bundle.requirements);
}

function generateMilestonesFromRequirements(
  projectId: string,
  requirements: RequirementRecord[]
): MilestoneRecord[] {
  const confirmed = requirements.filter((r) => r.tag === 'confirmed');
  const list = confirmed.length ? confirmed : requirements.slice(0, 3);
  return list.map((req, idx) => ({
    id: uuid(),
    project_id: projectId,
    title: req.title,
    category: req.category,
    status: 'todo',
    order: idx,
    notes: [],
  }));
}

async function requireBuilderSession() {
  const session = authApi.getSession();
  if (!session || session.role !== 'builder') {
    throw new ForbiddenError('Only builders can perform this action.');
  }
  return session;
}

async function loadRawBundle(id: string): Promise<ProjectBundle | null> {
  const found = await db.bundles.get(id);
  if (!found) return null;
  const { id: _ignored, ...rest } = found;
  return rest;
}

async function requireMemberBundle(projectId: string): Promise<{ bundle: ProjectBundle; role: 'builder' | 'client'; userId: string }> {
  const session = authApi.getSession();
  if (!session) throw new ForbiddenError('Please log in first.');
  const bundle = await loadRawBundle(projectId);
  if (!bundle) throw new NotFoundError('You do not have access to this project.');

  if (session.role === 'builder') {
    if (bundle.project.builder_id && bundle.project.builder_id !== session.userId) {
      throw new ForbiddenError('You do not have access to this project.');
    }
    return { bundle, role: 'builder', userId: session.userId };
  }

  const member = await db.project_members
    .where('[project_id+user_id]')
    .equals([projectId, session.userId])
    .first();
  if (!member || member.status !== 'joined') {
    throw new ForbiddenError('You do not have access to this project.');
  }
  return { bundle, role: 'client', userId: session.userId };
}

async function requireBuilderBundle(projectId: string): Promise<ProjectBundle> {
  const session = await requireBuilderSession();
  const bundle = await loadRawBundle(projectId);
  if (!bundle) throw new NotFoundError('You do not have access to this project.');
  if (bundle.project.builder_id && bundle.project.builder_id !== session.userId) {
    throw new ForbiddenError('You do not have access to this project.');
  }
  return bundle;
}

export const localAdapter: BriefLoopApi = {
  async listProjects(): Promise<ProjectRecord[]> {
    const session = authApi.getSession();
    if (!session) return [];

    const all = await db.bundles.toArray();
    if (session.role === 'builder') {
      return all
        .map((b) => b.project)
        .filter((p) => !p.builder_id || p.builder_id === session.userId)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    }

    const memberships = await db.project_members
      .where('user_id')
      .equals(session.userId)
      .toArray();
    const allowedIds = new Set(
      memberships.filter((m) => m.status === 'joined').map((m) => m.project_id)
    );
    return all
      .map((b) => b.project)
      .filter((p) => allowedIds.has(p.id))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  },

  async listProjectBundles(): Promise<ProjectBundle[]> {
    const session = authApi.getSession();
    if (!session) return [];
    const all = await db.bundles.toArray();
    if (session.role === 'builder') {
      return all
        .filter((b) => !b.project.builder_id || b.project.builder_id === session.userId)
        .map(({ id: _ignored, ...rest }) => rest)
        .sort((a, b) => b.project.updated_at.localeCompare(a.project.updated_at));
    }
    const memberships = await db.project_members
      .where('user_id')
      .equals(session.userId)
      .toArray();
    const allowedIds = new Set(
      memberships.filter((m) => m.status === 'joined').map((m) => m.project_id)
    );
    return all
      .filter((b) => allowedIds.has(b.project.id))
      .map(({ id: _ignored, ...rest }) => rest)
      .sort((a, b) => b.project.updated_at.localeCompare(a.project.updated_at));
  },

  async getProject(id: string): Promise<ProjectBundle | null> {
    const { bundle } = await requireMemberBundle(id);
    return bundle;
  },

  async getProjectByToken(token: string): Promise<ProjectBundle | null> {
    const hashed = await hashToken(token);
    const all = await db.bundles.toArray();
    const found = all.find(
      (b) => b.project.client_token_hash === hashed || b.project.client_token_plain === token
    );
    if (!found) return null;
    const { id: _ignored, ...rest } = found;
    return rest;
  },

  async createProject(input): Promise<ProjectBundle> {
    const session = await requireBuilderSession();
    const projectId = uuid();
    const token = randomToken();
    const tokenHash = await hashToken(token);
    const extraction = analyzeBrief(input.raw_message, input.override_type);

    const createdAt = nowIso();
    const defaultDeadline = format(addDays(new Date(), 18), 'yyyy-MM-dd');

    const project: ProjectRecord = {
      id: projectId,
      title: input.title.trim(),
      client_name: input.client_name.trim(),
      project_type: extraction.projectType,
      status: 'active',
      raw_message: input.raw_message.trim(),
      clarity_score: extraction.clarityScore,
      red_flags: extraction.redFlags,
      definition_of_done: extraction.definitionOfDone,
      frozen_version: 0,
      client_token_hash: tokenHash,
      client_token_plain: token,
      off_days: [],
      deadline_iso: input.deadline_iso || defaultDeadline,
      reminder_time: '19:00',
      preview_url: null,
      builder_id: session.userId,
      created_at: createdAt,
      updated_at: createdAt,
    };

    const requirements: RequirementRecord[] = extraction.requirements.map((r) => ({
      id: uuid(),
      project_id: projectId,
      checklist_key: r.checklist_key,
      category: r.category,
      title: r.title,
      text: r.text,
      tag: r.tag,
      priority: r.priority,
      evidence_quote: r.evidence_quote,
      source: r.source,
    }));

    const milestones = generateMilestonesFromRequirements(projectId, requirements);
    const deadlineStr = input.deadline_iso || defaultDeadline;
    const durationDays = Math.max(
      1,
      Math.round((new Date(deadlineStr).getTime() - Date.now()) / 86400000)
    );
    project.project_weight = classifyProjectWeight({
      projectType: extraction.projectType,
      featureCount: requirements.length,
      milestoneCount: milestones.length,
      durationDays,
      description: input.raw_message,
    });

    const open_items = extraction.openItems.map((o) => ({
      id: uuid(),
      project_id: projectId,
      checklist_key: o.checklist_key,
      title: o.title,
      priority: o.priority,
      question: o.question,
      resolved: false,
    }));

    const bundle: ProjectBundle = {
      project,
      requirements,
      open_items,
      messages: [
        {
          id: uuid(),
          project_id: projectId,
          sender: 'system',
          text: `Brief extracted (${extraction.typeLabel}). ${open_items.length} open item(s) pinned for clarification.`,
          is_auto: false,
          created_at: createdAt,
        },
      ],
      brief_updates_proposed: [],
      brief_versions: [],
      milestones,
      daily_updates: [],
      preview_versions: [],
      feedback: [],
      activity_log: [
        {
          id: uuid(),
          project_id: projectId,
          actor: 'builder',
          action: 'Project created',
          detail: `Extracted brief for "${project.title}" (${project.clarity_score}% clarity).`,
          created_at: createdAt,
        },
      ],
    };

    await db.project_members.put({
      id: uuid(),
      project_id: projectId,
      user_id: session.userId,
      role: 'builder',
      status: 'joined',
    });

    return saveBundle(bundle);
  },

  async deleteProject(id: string): Promise<void> {
    await requireBuilderBundle(id);
    await db.bundles.delete(id);
    await db.media.where('project_id').equals(id).delete();
    await db.project_members.where('project_id').equals(id).delete();
    await db.invites.where('project_id').equals(id).delete();
    broadcastSync(id);
  },

  async revokeAndRegenerateToken(projectId: string): Promise<string> {
    const bundle = await requireBuilderBundle(projectId);
    const token = randomToken();
    bundle.project.client_token_plain = token;
    bundle.project.client_token_hash = await hashToken(token);
    addActivity(bundle, 'builder', 'Client link rotated', 'Previous client link revoked and replaced.');
    await saveBundle(bundle);
    return token;
  },

  async sendMessage(projectId, sender, text, questionKey): Promise<ProjectBundle> {
    const { bundle } = await requireMemberBundle(projectId);

    const cleanText = text.trim();
    const msgId = uuid();
    bundle.messages.push({
      id: msgId,
      project_id: projectId,
      sender,
      text: cleanText,
      is_auto: false,
      created_at: nowIso(),
    });

    if (sender === 'client') {
      const isQuestion = cleanText.includes('?') || /^(what|when|how|kitna|kab|kya|kaun)/i.test(cleanText);
      if (isQuestion && !questionKey) {
        const normMsg = normalizeForMatch(cleanText);
        const matchedConfirmed = bundle.requirements.find(
          (r) =>
            r.tag === 'confirmed' &&
            r.evidence_quote &&
            r.title
              .toLowerCase()
              .split(/\s+/)
              .some((w) => w.length > 3 && normMsg.includes(w))
        );
        if (matchedConfirmed) {
          bundle.messages.push({
            id: uuid(),
            project_id: projectId,
            sender: 'system',
            text: `From confirmed brief (${matchedConfirmed.title}): "${matchedConfirmed.evidence_quote}"`,
            is_auto: true,
            created_at: nowIso(),
          });
        }
      }

      const checklist = CHECKLISTS[bundle.project.project_type] || CHECKLISTS.custom;
      const openKeys = new Set(
        bundle.open_items.filter((o) => !o.resolved).map((o) => o.checklist_key)
      );
      const explicitDef = questionKey
        ? checklist.find((c) => c.key === questionKey) ||
          ({
            key: questionKey,
            label:
              bundle.open_items.find((o) => o.checklist_key === questionKey)?.title ||
              questionKey,
          } as { key: string; label: string })
        : null;
      const candidateChecklist = checklist.filter((c) => openKeys.has(c.key));
      const matchedDef = explicitDef || matchChecklistItemInMessage(cleanText, candidateChecklist);

      if (matchedDef && validateEvidenceQuote(cleanText, cleanText)) {
        const proposal: BriefUpdateProposed = {
          id: uuid(),
          project_id: projectId,
          message_id: msgId,
          checklist_key: matchedDef.key,
          title: matchedDef.label,
          quote: cleanText,
          status: 'pending',
          created_at: nowIso(),
        };
        bundle.brief_updates_proposed.unshift(proposal);
        addActivity(
          bundle,
          'system',
          'Brief update proposed',
          `Client reply matched "${matchedDef.label}". Awaiting builder confirmation.`
        );
      }
    }

    return saveBundle(bundle);
  },

  async retractAutoMessage(projectId, messageId): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    bundle.messages = bundle.messages.map((m) =>
      m.id === messageId ? { ...m, retracted: true } : m
    );
    addActivity(bundle, 'builder', 'AUTO reply retracted', 'Builder retracted an automatic brief reply.');
    return saveBundle(bundle);
  },

  async editAutoMessage(projectId, messageId, text): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    bundle.messages = bundle.messages.map((m) =>
      m.id === messageId ? { ...m, text: text.trim() } : m
    );
    return saveBundle(bundle);
  },

  async acceptBriefUpdate(projectId, proposalId): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);

    const prop = bundle.brief_updates_proposed.find((p) => p.id === proposalId);
    if (!prop || prop.status !== 'pending') return bundle;
    prop.status = 'accepted';

    bundle.requirements = bundle.requirements.map((r) =>
      r.checklist_key === prop.checklist_key
        ? {
            ...r,
            tag: 'confirmed',
            text: prop.title,
            evidence_quote: prop.quote,
            source: 'chat',
          }
        : r
    );

    bundle.open_items = bundle.open_items.map((o) =>
      o.checklist_key === prop.checklist_key
        ? { ...o, resolved: true, answer_quote: prop.quote }
        : o
    );

    recomputeBriefMetrics(bundle);
    addActivity(
      bundle,
      'builder',
      'Confirmed from chat',
      `"${prop.title}" confirmed with quote: "${prop.quote}"`
    );

    return saveBundle(bundle);
  },

  async rejectBriefUpdate(projectId, proposalId): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);

    const prop = bundle.brief_updates_proposed.find((p) => p.id === proposalId);
    if (!prop) return bundle;
    prop.status = 'rejected';
    addActivity(bundle, 'builder', 'Proposal rejected', `Rejected brief update for "${prop.title}".`);
    return saveBundle(bundle);
  },

  async freezeBrief(projectId, overrideReason): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);

    const nextVer = bundle.project.frozen_version + 1;
    bundle.project.frozen_version = nextVer;

    bundle.brief_versions.push({
      version: nextVer,
      frozen_at: nowIso(),
      override_reason: overrideReason?.trim() || undefined,
      clarity_score: bundle.project.clarity_score,
      requirements: JSON.parse(JSON.stringify(bundle.requirements)),
      definition_of_done: [...bundle.project.definition_of_done],
    });

    if (nextVer === 1 && bundle.milestones.length === 0) {
      bundle.milestones = generateMilestonesFromRequirements(projectId, bundle.requirements);
    }

    addActivity(
      bundle,
      'builder',
      `Brief frozen v${nextVer}`,
      overrideReason ? `Frozen with override: ${overrideReason}` : `Frozen at ${bundle.project.clarity_score}% clarity.`
    );
    return saveBundle(bundle);
  },

  async addMilestone(projectId, title, category = 'Custom'): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    bundle.milestones.push({
      id: uuid(),
      project_id: projectId,
      title: title.trim(),
      category,
      status: 'todo',
      order: bundle.milestones.length,
      notes: [],
    });
    addActivity(bundle, 'builder', 'Milestone added', `Added "${title.trim()}".`);
    return saveBundle(bundle);
  },

  async renameMilestone(projectId, milestoneId, title): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    bundle.milestones = bundle.milestones.map((m) =>
      m.id === milestoneId ? { ...m, title: title.trim() } : m
    );
    return saveBundle(bundle);
  },

  async deleteMilestone(projectId, milestoneId): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    bundle.milestones = bundle.milestones.filter((m) => m.id !== milestoneId);
    return saveBundle(bundle);
  },

  async updateMilestoneStatus(projectId, milestoneId, status): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    bundle.milestones = bundle.milestones.map((m) =>
      m.id === milestoneId ? { ...m, status } : m
    );
    addActivity(bundle, 'builder', 'Milestone status', `Marked milestone as ${status}.`);
    return saveBundle(bundle);
  },

  async reorderMilestones(projectId, orderedIds): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    const map = new Map<string, MilestoneRecord>(bundle.milestones.map((m) => [m.id, m]));
    bundle.milestones = orderedIds
      .map((id, idx) => {
        const item = map.get(id);
        return item ? { ...item, order: idx } : null;
      })
      .filter((x): x is MilestoneRecord => Boolean(x));
    return saveBundle(bundle);
  },

  async approveMilestone(projectId, milestoneId): Promise<ProjectBundle> {
    const { bundle } = await requireMemberBundle(projectId);
    const approvedAt = nowIso();
    bundle.milestones = bundle.milestones.map((m) =>
      m.id === milestoneId ? { ...m, status: 'approved', approved_at: approvedAt } : m
    );
    addActivity(bundle, 'client', 'Step approved', 'Client approved a step.');
    return saveBundle(bundle);
  },

  async closeProject(projectId): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    bundle.project.status = 'closed';
    bundle.project.completed_at = new Date().toISOString();
    addActivity(bundle, 'builder', 'Project closed', 'All steps approved and project closed.');

    const saved = await saveBundle(bundle);
    const userId = bundle.project.builder_id || authApi.getSession()?.userId;
    if (userId) {
      await applyProjectCompletionRating(userId, saved);
    }
    return saved;
  },

  async postDailyUpdate(projectId, input): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);

    if (bundle.daily_updates.some((u) => u.date === input.date)) {
      throw new Error(`An update already exists for ${input.date}. Only one proof per day is allowed.`);
    }

    let mediaId: string | undefined;
    let mediaType: 'image' | 'video' | undefined;

    if (input.mediaFile) {
      const prepared = await validateAndPrepareMedia(input.mediaFile);
      mediaId = uuid();
      mediaType = prepared.mediaType;
      await db.media.put({
        id: mediaId,
        project_id: projectId,
        mime_type: prepared.mimeType,
        blob: prepared.blob,
        created_at: nowIso(),
      });
    }

    const update: DailyUpdateRecord = {
      id: uuid(),
      project_id: projectId,
      date: input.date,
      note: input.note.trim(),
      client_summary: input.client_summary.trim(),
      pending_tasks: input.pending_tasks?.trim(),
      blockers: input.blockers?.trim(),
      next_actions: input.next_actions?.trim(),
      progress_percent: input.progress_percent,
      suggested_milestone_id: input.suggested_milestone_id,
      suggested_status: input.suggested_status,
      media_id: mediaId,
      media_type: mediaType,
      reactions: [],
      created_at: nowIso(),
    };

    bundle.daily_updates.push(update);
    bundle.daily_updates.sort((a, b) => a.date.localeCompare(b.date));

    if (input.suggested_milestone_id && input.suggested_status) {
      bundle.milestones = bundle.milestones.map((m) =>
        m.id === input.suggested_milestone_id ? { ...m, status: input.suggested_status! } : m
      );
    }

    addActivity(bundle, 'builder', 'Daily proof posted', `Posted update for ${input.date}.`);
    return saveBundle(bundle);
  },

  async toggleOffDay(projectId, date): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    const exists = bundle.project.off_days.includes(date);
    bundle.project.off_days = exists
      ? bundle.project.off_days.filter((d) => d !== date)
      : [...bundle.project.off_days, date];
    return saveBundle(bundle);
  },

  async reactToDailyUpdate(projectId, updateId, kind, comment): Promise<ProjectBundle> {
    const { bundle } = await requireMemberBundle(projectId);
    bundle.daily_updates = bundle.daily_updates.map((u) =>
      u.id === updateId
        ? {
            ...u,
            reactions: [
              ...u.reactions,
              { id: uuid(), kind, comment: comment?.trim() || undefined, created_at: nowIso() },
            ],
          }
        : u
    );
    addActivity(
      bundle,
      'client',
      kind === 'looks_good' ? 'Update liked' : 'Change suggested',
      comment?.trim() || (kind === 'looks_good' ? 'Looks good!' : 'Suggested a change.')
    );
    return saveBundle(bundle);
  },

  async getMediaUrl(mediaId): Promise<string | null> {
    const record = await db.media.get(mediaId);
    if (!record) return null;
    return URL.createObjectURL(record.blob);
  },

  async submitFeedback(projectId, input): Promise<ProjectBundle> {
    const { bundle } = await requireMemberBundle(projectId);

    const latestFrozen = bundle.brief_versions[bundle.brief_versions.length - 1];
    const frozenReqs = latestFrozen ? latestFrozen.requirements : bundle.requirements;
    const classified = classifyFeedback(input.text, frozenReqs, bundle.milestones);

    bundle.feedback.unshift({
      id: uuid(),
      project_id: projectId,
      target_type: input.target_type,
      target_id: input.target_id,
      target_label: input.target_label,
      preview_version_id: input.preview_version_id,
      text: input.text.trim(),
      classification: classified.kind,
      confidence: classified.confidence,
      reason: classified.reason,
      created_at: nowIso(),
    });

    if (classified.kind === 'tweak' && classified.matchedMilestoneId) {
      bundle.milestones = bundle.milestones.map((m) =>
        m.id === classified.matchedMilestoneId
          ? { ...m, notes: [...m.notes, `Tweak: ${input.text.trim()}`] }
          : m
      );
    }

    addActivity(
      bundle,
      'client',
      `Feedback (${classified.kind.replace('_', ' ')})`,
      input.text.trim()
    );
    return saveBundle(bundle);
  },

  async decideChangeRequest(projectId, feedbackId, decision, priceAmount): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);

    const fb = bundle.feedback.find((f) => f.id === feedbackId);
    if (!fb) return bundle;
    fb.decision = decision;
    if (priceAmount) fb.price_amount = priceAmount;

    if (decision === 'accepted' || decision === 'priced') {
      const newReq: RequirementRecord = {
        id: uuid(),
        project_id: projectId,
        checklist_key: `cr-${uuid().slice(0, 6)}`,
        category: 'Change Request',
        title: fb.text.slice(0, 56),
        text: fb.text,
        tag: 'confirmed',
        priority: 'important',
        evidence_quote: fb.text,
        source: 'change_request',
      };
      bundle.requirements.push(newReq);
      bundle.milestones.push({
        id: uuid(),
        project_id: projectId,
        title: `CR: ${fb.text.slice(0, 48)}`,
        category: 'Change Request',
        status: 'todo',
        order: bundle.milestones.length,
        notes: priceAmount ? [`Priced add-on: ${priceAmount}`] : [],
      });
      if (bundle.project.frozen_version > 0) {
        const nextVer = bundle.project.frozen_version + 1;
        bundle.project.frozen_version = nextVer;
        bundle.brief_versions.push({
          version: nextVer,
          frozen_at: nowIso(),
          clarity_score: bundle.project.clarity_score,
          requirements: JSON.parse(JSON.stringify(bundle.requirements)),
          definition_of_done: [...bundle.project.definition_of_done],
        });
      }
    }

    addActivity(
      bundle,
      'builder',
      `Change request ${decision}`,
      priceAmount ? `${fb.text} (${priceAmount})` : fb.text
    );
    return saveBundle(bundle);
  },

  async setPreviewUrl(projectId, url): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    bundle.project.preview_url = url ? url.trim() : null;
    addActivity(
      bundle,
      'builder',
      'Preview link updated',
      url ? `Set live preview to ${url.trim()}` : 'Cleared live preview link.'
    );
    return saveBundle(bundle);
  },

  async markPreviewVersion(projectId, note): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    if (!bundle.project.preview_url) {
      throw new Error('Save a preview link before marking a new version.');
    }
    const existing = bundle.preview_versions || [];
    const nextVer = existing.length ? Math.max(...existing.map((v) => v.version)) + 1 : 1;
    bundle.preview_versions = [
      {
        id: uuid(),
        project_id: projectId,
        version: nextVer,
        url: bundle.project.preview_url,
        note: note.trim() || `Preview v${nextVer}`,
        created_at: nowIso(),
      },
      ...existing,
    ];
    addActivity(
      bundle,
      'builder',
      `Preview v${nextVer} marked`,
      note.trim() || bundle.project.preview_url
    );
    return saveBundle(bundle);
  },

  async listPreviewVersions(projectId) {
    const { bundle } = await requireMemberBundle(projectId);
    return bundle?.preview_versions || [];
  },

  async getBuildScoreSummary() {
    const session = await requireBuilderSession();
    return buildScoreSummaryForUser(session.userId);
  },

  async listProjectRequests() {
    const session = await requireBuilderSession();
    const all = await db.project_requests.toArray();
    return all
      .filter((r) => r.builder_id === session.userId && r.status === 'pending')
      .sort((a, b) => b.received_at.localeCompare(a.received_at));
  },

  async acceptProjectRequest(requestId) {
    const session = await requireBuilderSession();
    const req = await db.project_requests.get(requestId);
    if (!req || req.builder_id !== session.userId) {
      throw new NotFoundError('Project request not found.');
    }
    await db.project_requests.update(requestId, { status: 'accepted' });
    const rawMsg = `${req.description} Features: ${req.features.join(', ')}. Budget ${req.budget}. Deadline ${req.expected_deadline}.`;
    return this.createProject({
      title: req.title,
      client_name: req.client_name,
      raw_message: rawMsg,
      deadline_iso: req.expected_deadline,
    });
  },

  async rejectProjectRequest(requestId) {
    const session = await requireBuilderSession();
    const req = await db.project_requests.get(requestId);
    if (!req || req.builder_id !== session.userId) return;
    await db.project_requests.update(requestId, { status: 'rejected' });
    broadcastSync();
  },

  async toggleProjectPause(projectId) {
    const bundle = await requireBuilderBundle(projectId);
    bundle.project.paused = !bundle.project.paused;
    addActivity(
      bundle,
      'builder',
      bundle.project.paused ? 'Project paused' : 'Project resumed',
      bundle.project.paused
        ? 'Paused project — Build Score penalties suspended.'
        : 'Resumed active tracking.'
    );
    return saveBundle(bundle);
  },

  async updateSettings(projectId, patch): Promise<ProjectBundle> {
    const bundle = await requireBuilderBundle(projectId);
    bundle.project = { ...bundle.project, ...patch };
    return saveBundle(bundle);
  },

  async loadSampleProject(): Promise<ProjectBundle> {
    await authApi.ensureDemoSeed();
    const rawMsg =
      'Bhai ek website chahiye mere clothing store ke liye, modern look aur simple navigation ho. 4 pages honge (Home, Shop, About, Contact) aur WhatsApp order button chahiye. Next month tak live karni hai, photos main Friday tak bhej dunga. Budget around 25k hai, ASAP start karte hain.';
    const bundle = await this.createProject({
      title: 'KalaVastra Clothing Store',
      client_name: 'Rohan Mehra',
      raw_message: rawMsg,
      override_type: 'ecommerce',
      deadline_iso: format(addDays(new Date(), 14), 'yyyy-MM-dd'),
    });

    // Attach demo client as a joined member
    await db.project_members.put({
      id: uuid(),
      project_id: bundle.project.id,
      user_id: 'demo-client-id',
      role: 'client',
      status: 'joined',
    });

    // Resolve one open item via chat history so it is half-resolved
    const deadlineItem = bundle.open_items.find((o) => o.checklist_key === 'deadline');
    if (deadlineItem) {
      await this.sendMessage(bundle.project.id, 'builder', deadlineItem.question);
      const afterClient = await this.sendMessage(
        bundle.project.id,
        'client',
        '18 May ko launch lock karte hain, 20th ko store opening hai.'
      );
      const pendingProp = afterClient.brief_updates_proposed[0];
      if (pendingProp) {
        await this.acceptBriefUpdate(bundle.project.id, pendingProp.id);
      }
    }

    const updated = (await loadRawBundle(bundle.project.id))!;

    // Seed 3 daily updates across 4 days (leaving day -2 empty so NO UPDATE card appears!)
    const dayOffsets = [3, 2, 0];
    const labels = [
      ['Day 01 · Sitemap & Wireframe', 'Mapped Home, Shop, About, Contact + sticky WhatsApp CTA.'],
      ['Day 02 · Mobile 375px Grid', 'Tested 36 kurti & saree cards with fast image loading.'],
      ['Day 04 · WhatsApp Order Hook', 'Order button pre-fills SKU, size, and price in WhatsApp.'],
    ];

    for (let i = 0; i < dayOffsets.length; i++) {
      const dateStr = format(subDays(new Date(), dayOffsets[i]), 'yyyy-MM-dd');
      const blob = await generateSampleScreenshotBlob(labels[i][0], labels[i][1]);
      const mediaId = uuid();
      await db.media.put({
        id: mediaId,
        project_id: updated.project.id,
        mime_type: 'image/png',
        blob,
        created_at: nowIso(),
      });
      updated.daily_updates.push({
        id: uuid(),
        project_id: updated.project.id,
        date: dateStr,
        note: labels[i][1],
        client_summary: labels[i][1],
        media_id: mediaId,
        media_type: 'image',
        reactions:
          i === 0
            ? [{ id: uuid(), kind: 'looks_good', comment: 'Looks good, clean layout!', created_at: nowIso() }]
            : [],
        created_at: nowIso(),
      });
    }

    if (updated.milestones[0]) updated.milestones[0].status = 'approved';
    if (updated.milestones[1]) updated.milestones[1].status = 'done';
    if (updated.milestones[2]) updated.milestones[2].status = 'in_progress';

    // One pending change request
    updated.feedback.push({
      id: uuid(),
      project_id: updated.project.id,
      target_type: 'update',
      target_id: updated.daily_updates[2].id,
      target_label: 'WhatsApp Order Hook',
      text: 'Ek aur coupon code box aur Razorpay UPI checkout bhi chahiye.',
      classification: 'change_request',
      confidence: 0.88,
      reason: 'Low overlap with frozen brief plus additive action words ("ek aur", "bhi chahiye").',
      created_at: nowIso(),
    });

    // Seed 2 incoming project requests + 1 completed past project for rich dashboard demo
    const builderId = updated.project.builder_id || 'demo-builder-id';
    await db.project_requests.bulkPut([
      {
        id: uuid(),
        builder_id: builderId,
        client_name: 'Ananya Verma',
        title: 'Aura Skincare D2C Store',
        description:
          'Need a clean 5-page storefront for 18 organic skincare products with WhatsApp & UPI checkout.',
        budget: '₹32,000',
        expected_deadline: format(addDays(new Date(), 21), 'yyyy-MM-dd'),
        features: ['Product catalog', 'Mobile-first shop', 'WhatsApp & UPI checkout', 'Reviews'],
        project_weight: 'Heavy',
        received_at: nowIso(),
        status: 'pending',
      },
      {
        id: uuid(),
        builder_id: builderId,
        client_name: 'Vikram Kapoor',
        title: 'Kala Roast Cafe Booking Site',
        description:
          'Cafe menu + table reservation site with Google Maps embed and Instagram gallery.',
        budget: '₹18,500',
        expected_deadline: format(addDays(new Date(), 12), 'yyyy-MM-dd'),
        features: ['Digital menu', 'Table booking form', 'Instagram feed'],
        project_weight: 'Medium',
        received_at: subDays(new Date(), 1).toISOString(),
        status: 'pending',
      },
    ]);

    // Seed 1 completed past project so Elo Build Rating starts with a real historical transaction
    const pastBundle = await this.createProject({
      title: 'Veda Yoga Studio Landing',
      client_name: 'Meera Nair',
      raw_message:
        'Clean 3-page landing site for our yoga studio with class schedule, trainer bios, and WhatsApp trial booking.',
      override_type: 'website',
      deadline_iso: format(subDays(new Date(), 2), 'yyyy-MM-dd'),
    });
    pastBundle.project.created_at = subDays(new Date(), 10).toISOString();
    pastBundle.project.completed_at = subDays(new Date(), 4).toISOString();
    pastBundle.project.status = 'closed';
    pastBundle.project.project_weight = 'Medium';
    pastBundle.milestones = pastBundle.milestones.map((m) => ({ ...m, status: 'approved' as const }));
    pastBundle.daily_updates = [4, 5, 6, 7, 8, 9, 10].map((daysAgo) => {
      const d = format(subDays(new Date(), daysAgo), 'yyyy-MM-dd');
      return {
        id: uuid(),
        project_id: pastBundle.project.id,
        date: d,
        note: 'Completed section & shared preview.',
        client_summary: 'Completed section & shared preview.',
        reactions: [],
        created_at: `${d}T10:00:00.000Z`,
      };
    });
    await saveBundle(pastBundle);
    await applyProjectCompletionRating(builderId, pastBundle, subDays(new Date(), 4));

    return saveBundle(updated);
  },

  async resetDemoData(): Promise<void> {
    await db.bundles.clear();
    await db.media.clear();
    await db.project_members.clear();
    await db.invites.clear();
    await db.users.clear();
    await db.score_transactions.clear();
    await db.project_requests.clear();
    authApi.signOut();
    await authApi.ensureDemoSeed();
    broadcastSync();
  },

  async getBuilderProfile(builderId: string) {
    const m = await import('./marketplace');
    return m.getBuilderProfile(builderId);
  },

  async getMyBuilderProfile() {
    const session = await requireBuilderSession();
    const m = await import('./marketplace');
    return m.getBuilderProfile(session.userId);
  },

  async upsertBuilderProfile(userId: string, patch: Partial<BuilderProfileRecord>) {
    const m = await import('./marketplace');
    return m.upsertBuilderProfile(userId, patch);
  },

  async getClientProfile(clientId: string) {
    const m = await import('./marketplace');
    return m.getClientProfile(clientId);
  },

  async getMyClientProfile() {
    const session = authApi.getSession();
    if (!session) throw new ForbiddenError('Please log in first.');
    const m = await import('./marketplace');
    return m.getClientProfile(session.userId);
  },

  async upsertClientProfile(userId: string, patch: Partial<ClientProfileRecord>) {
    const m = await import('./marketplace');
    return m.upsertClientProfile(userId, patch);
  },

  async discoverBuilders(
    filters: BuilderDiscoveryFilters,
    clientProfile?: ClientProfileRecord | null
  ) {
    const m = await import('./marketplace');
    return m.discoverBuilders(filters, clientProfile);
  },

  async listSavedBuilders(clientId?: string) {
    const id = clientId || authApi.getSession()?.userId;
    if (!id) return [];
    const m = await import('./marketplace');
    return m.listSavedBuilders(id);
  },

  async saveBuilder(clientId: string, builderId: string, folder?: string, note?: string) {
    const m = await import('./marketplace');
    return m.saveBuilder(clientId, builderId, folder, note);
  },

  async removeSavedBuilder(clientId: string, builderId: string) {
    const m = await import('./marketplace');
    return m.removeSavedBuilder(clientId, builderId);
  },

  async updateSavedBuilderMeta(idOrBuilderId: string, patch) {
    const m = await import('./marketplace');
    return m.updateSavedBuilderMeta(idOrBuilderId, patch);
  },

  async compareBuilders(builderIds: string[]) {
    const m = await import('./marketplace');
    return Promise.all(builderIds.map((id) => m.getBuilderProfile(id)));
  },

  async sendProjectRequest(input) {
    const m = await import('./marketplace');
    return m.sendProjectRequestToBuilder(input);
  },

  async listClientRequests(clientId?: string) {
    const id = clientId || authApi.getSession()?.userId;
    if (!id) return [];
    const m = await import('./marketplace');
    return m.listClientRequests(id);
  },

  async respondToProjectRequest(requestId, action, note) {
    const m = await import('./marketplace');
    return m.respondToProjectRequest(requestId, action, note);
  },

  async cancelProjectRequest(requestId) {
    const req = await db.project_requests.get(requestId);
    if (!req) throw new NotFoundError('Project request not found.');
    await db.project_requests.update(requestId, { status: 'cancelled' });
    return (await db.project_requests.get(requestId))!;
  },

  async listNotifications() {
    return { notifications: [], unreadCount: 0 };
  },

  async markNotificationRead() {},
  async markAllNotificationsRead() {},

  async getRatingAnalytics() {
    const session = await requireBuilderSession();
    return buildScoreSummaryForUser(session.userId);
  },

  async getBuilderDashboard() {
    const [bundles, buildScore, projectRequests] = await Promise.all([
      this.listProjectBundles(),
      this.getBuildScoreSummary(),
      this.listProjectRequests(),
    ]);
    return { bundles, buildScore, projectRequests };
  },

  async getClientDashboard() {
    const session = authApi.getSession();
    const [projects, requests, saved] = await Promise.all([
      this.listProjects(),
      session ? this.listClientRequests(session.userId) : Promise.resolve([]),
      session ? this.listSavedBuilders(session.userId) : Promise.resolve([]),
    ]);
    return { projects, requests, saved };
  },
};
