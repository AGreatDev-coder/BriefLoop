import multer from 'multer';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate.js';
import { requireBuilder } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { NotFoundError, UnauthorizedError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import {
  acceptBriefUpdateService,
  addMilestoneService,
  addRequirementService,
  approveMilestoneService,
  completeProjectService,
  createProjectService,
  decideChangeRequestService,
  deleteMilestoneService,
  deleteProjectService,
  editAutoMessageService,
  freezeBriefService,
  getProjectBundleByToken,
  getProjectBundleForUser,
  listBriefVersionsService,
  listDailyUpdatesService,
  listFeedbackService,
  listMessagesService,
  listPreviewVersionsService,
  listProjectBundlesForUser,
  listProjectsForUser,
  markPreviewVersionService,
  postDailyUpdateService,
  reactToDailyUpdateService,
  rejectBriefUpdateService,
  reorderMilestonesService,
  retractAutoMessageService,
  rotateClientTokenService,
  sendMessageService,
  setPreviewUrlService,
  setProjectPauseService,
  submitFeedbackService,
  toggleOffDayService,
  updateMilestoneService,
  updateProjectSettingsService,
  updateRequirementService,
} from './projects.service.js';

export const projectsRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 },
});

const CreateProjectSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(200),
  client_name: z.string().trim().min(1, 'Client name is required.').max(120),
  raw_message: z.string().trim().min(1, 'Brief message is required.').max(10000),
  override_type: z.enum(['website', 'ecommerce', 'app', 'logo', 'video', 'custom']).optional(),
  deadline_iso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  budget: z.string().max(120).optional(),
});

const UpdateProjectSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(10000).optional(),
  deadline_iso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  reminder_time: z.string().max(20).optional(),
  budget: z.string().max(120).nullable().optional(),
  approved_extension_days: z.number().int().min(0).max(365).optional(),
  working_days: z.array(z.number().int().min(0).max(6)).optional(),
  update_deadline_hour: z.number().int().min(0).max(23).optional(),
  off_days: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
});

const RequirementSchema = z.object({
  checklist_key: z.string().max(80).optional(),
  category: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(2000),
  tag: z.enum(['confirmed', 'assumed', 'missing']).default('confirmed'),
  priority: z.enum(['critical', 'important', 'nice']).default('important'),
  evidence_quote: z.string().max(1000).nullable().optional(),
});

const FreezeSchema = z.object({
  override_reason: z.string().max(1000).optional(),
});

const MilestoneSchema = z.object({
  title: z.string().trim().min(1).max(200),
  category: z.string().trim().max(80).optional().default('Custom'),
});

const UpdateMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  category: z.string().trim().max(80).optional(),
  status: z.enum(['todo', 'in_progress', 'done', 'approved']).optional(),
});

const ReorderMilestonesSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1),
});

const SendMessageSchema = z.object({
  text: z.string().trim().min(1).max(4000),
  questionKey: z.string().max(80).optional(),
});

const EditMessageSchema = z.object({
  text: z.string().trim().min(1).max(4000),
});

const ReactUpdateSchema = z.object({
  kind: z.enum(['looks_good', 'suggest_change']),
  comment: z.string().max(1000).optional(),
});

const FeedbackSchema = z.object({
  target_type: z.enum(['update', 'milestone', 'preview', 'brief']),
  target_id: z.string().min(1).max(120),
  target_label: z.string().min(1).max(200),
  preview_version_id: z.string().max(120).optional(),
  text: z.string().trim().min(1).max(4000),
});

const DecisionSchema = z.object({
  decision: z.enum(['accepted', 'priced', 'declined']),
  price_amount: z.string().max(100).optional(),
});

const PreviewUrlSchema = z.object({
  url: z.string().max(1000).nullable(),
});

const PreviewVersionSchema = z.object({
  note: z.string().max(1000).optional().default(''),
});

const OffDaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

projectsRouter.get('/', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) throw new UnauthorizedError();
    const projects = await listProjectsForUser(req.user.id, req.user.activeRole);
    sendSuccess(res, projects);
  } catch (err) {
    next(err);
  }
});

projectsRouter.get('/bundles', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) throw new UnauthorizedError();
    const bundles = await listProjectBundlesForUser(req.user.id, req.user.activeRole);
    sendSuccess(res, bundles);
  } catch (err) {
    next(err);
  }
});

projectsRouter.get('/by-token/:token', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const bundle = await getProjectBundleByToken(String(req.params.token));
    if (!bundle) throw new NotFoundError('Invalid or revoked client link.');
    sendSuccess(res, bundle);
  } catch (err) {
    next(err);
  }
});

projectsRouter.post(
  '/',
  authenticate,
  requireBuilder,
  validate({ body: CreateProjectSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await createProjectService(req.user.id, req.body);
      sendSuccess(res, bundle, 201);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.get('/:projectId', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) throw new UnauthorizedError();
    const bundle = await getProjectBundleForUser(String(req.params.projectId), req.user.id);
    sendSuccess(res, bundle);
  } catch (err) {
    next(err);
  }
});

projectsRouter.put(
  '/:projectId',
  authenticate,
  requireBuilder,
  validate({ body: UpdateProjectSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await updateProjectSettingsService(String(req.params.projectId), req.user.id, req.body);
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.delete(
  '/:projectId',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      await deleteProjectService(String(req.params.projectId), req.user.id);
      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/pause',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await setProjectPauseService(String(req.params.projectId), req.user.id, true);
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/resume',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await setProjectPauseService(String(req.params.projectId), req.user.id, false);
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/pause-toggle',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await setProjectPauseService(String(req.params.projectId), req.user.id);
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/complete',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await completeProjectService(String(req.params.projectId), req.user.id);
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/token/rotate',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const token = await rotateClientTokenService(String(req.params.projectId), req.user.id);
      sendSuccess(res, { token });
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/off-days/toggle',
  authenticate,
  requireBuilder,
  validate({ body: OffDaySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await toggleOffDayService(String(req.params.projectId), req.user.id, req.body.date);
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

// Requirements & Brief
projectsRouter.post(
  '/:projectId/requirements',
  authenticate,
  requireBuilder,
  validate({ body: RequirementSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await addRequirementService(String(req.params.projectId), req.user.id, req.body);
      sendSuccess(res, bundle, 201);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.put(
  '/:projectId/requirements/:requirementId',
  authenticate,
  requireBuilder,
  validate({ body: RequirementSchema.partial().extend({ requirement_status: z.string().optional() }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await updateRequirementService(
        String(req.params.projectId),
        String(req.params.requirementId),
        req.user.id,
        req.body
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/brief/freeze',
  authenticate,
  requireBuilder,
  validate({ body: FreezeSchema.optional().default({}) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await freezeBriefService(
        String(req.params.projectId),
        req.user.id,
        req.body?.override_reason
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.get(
  '/:projectId/brief/versions',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const versions = await listBriefVersionsService(String(req.params.projectId), req.user.id);
      sendSuccess(res, versions);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/brief-updates/:proposalId/accept',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await acceptBriefUpdateService(
        String(req.params.projectId),
        String(req.params.proposalId),
        req.user.id
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/brief-updates/:proposalId/reject',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await rejectBriefUpdateService(
        String(req.params.projectId),
        String(req.params.proposalId),
        req.user.id
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

// Milestones
projectsRouter.post(
  '/:projectId/milestones',
  authenticate,
  requireBuilder,
  validate({ body: MilestoneSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await addMilestoneService(
        String(req.params.projectId),
        req.user.id,
        req.body.title,
        req.body.category
      );
      sendSuccess(res, bundle, 201);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.put(
  '/:projectId/milestones/:milestoneId',
  authenticate,
  requireBuilder,
  validate({ body: UpdateMilestoneSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await updateMilestoneService(
        String(req.params.projectId),
        String(req.params.milestoneId),
        req.user.id,
        req.body
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.delete(
  '/:projectId/milestones/:milestoneId',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await deleteMilestoneService(
        String(req.params.projectId),
        String(req.params.milestoneId),
        req.user.id
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/milestones/reorder',
  authenticate,
  requireBuilder,
  validate({ body: ReorderMilestonesSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await reorderMilestonesService(
        String(req.params.projectId),
        req.user.id,
        req.body.orderedIds
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/milestones/:milestoneId/approve',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await approveMilestoneService(
        String(req.params.projectId),
        String(req.params.milestoneId),
        req.user.id
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

// Daily Updates
projectsRouter.post(
  '/:projectId/updates',
  authenticate,
  requireBuilder,
  upload.single('mediaFile'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const UpdateBodySchema = z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        note: z.string().trim().min(1).max(4000),
        client_summary: z.string().max(4000).optional().default(''),
        pending_tasks: z.string().max(2000).optional(),
        blockers: z.string().max(2000).optional(),
        next_actions: z.string().max(2000).optional(),
        progress_percent: z.coerce.number().int().min(0).max(100).optional(),
        suggested_milestone_id: z.string().optional(),
        suggested_status: z.enum(['in_progress', 'done']).optional(),
      });
      const parsed = UpdateBodySchema.parse(req.body);
      const bundle = await postDailyUpdateService(
        String(req.params.projectId),
        req.user.id,
        parsed,
        req.file
      );
      sendSuccess(res, bundle, 201);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.get(
  '/:projectId/updates',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const updates = await listDailyUpdatesService(String(req.params.projectId), req.user.id);
      sendSuccess(res, updates);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/updates/:updateId/react',
  authenticate,
  validate({ body: ReactUpdateSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await reactToDailyUpdateService(
        String(req.params.projectId),
        String(req.params.updateId),
        req.user.id,
        req.body.kind,
        req.body.comment
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

// Messaging
projectsRouter.get(
  '/:projectId/messages',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const messages = await listMessagesService(String(req.params.projectId), req.user.id);
      sendSuccess(res, messages);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/messages',
  authenticate,
  validate({ body: SendMessageSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await sendMessageService(
        String(req.params.projectId),
        req.user.id,
        req.body.text,
        req.body.questionKey
      );
      sendSuccess(res, bundle, 201);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.patch(
  '/:projectId/messages/:messageId',
  authenticate,
  requireBuilder,
  validate({ body: EditMessageSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await editAutoMessageService(
        String(req.params.projectId),
        String(req.params.messageId),
        req.user.id,
        req.body.text
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/messages/:messageId/retract',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await retractAutoMessageService(
        String(req.params.projectId),
        String(req.params.messageId),
        req.user.id
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

// Feedback & Change Requests
projectsRouter.post(
  '/:projectId/feedback',
  authenticate,
  validate({ body: FeedbackSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await submitFeedbackService(String(req.params.projectId), req.user.id, req.body);
      sendSuccess(res, bundle, 201);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.get(
  '/:projectId/feedback',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const items = await listFeedbackService(String(req.params.projectId), req.user.id);
      sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/feedback/:feedbackId/decision',
  authenticate,
  requireBuilder,
  validate({ body: DecisionSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await decideChangeRequestService(
        String(req.params.projectId),
        String(req.params.feedbackId),
        req.user.id,
        req.body.decision,
        req.body.price_amount
      );
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

// Preview Management
projectsRouter.put(
  '/:projectId/preview',
  authenticate,
  requireBuilder,
  validate({ body: PreviewUrlSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await setPreviewUrlService(String(req.params.projectId), req.user.id, req.body.url);
      sendSuccess(res, bundle);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.post(
  '/:projectId/preview/versions',
  authenticate,
  requireBuilder,
  validate({ body: PreviewVersionSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const bundle = await markPreviewVersionService(
        String(req.params.projectId),
        req.user.id,
        req.body.note
      );
      sendSuccess(res, bundle, 201);
    } catch (err) {
      next(err);
    }
  }
);

projectsRouter.get(
  '/:projectId/preview/versions',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const versions = await listPreviewVersionsService(String(req.params.projectId), req.user.id);
      sendSuccess(res, versions);
    } catch (err) {
      next(err);
    }
  }
);
