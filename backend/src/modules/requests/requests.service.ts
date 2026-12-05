import { NotificationType, Prisma, ProjectRequestStatus, ProjectWeight } from '@prisma/client';
import { prisma } from '../../config/database.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/ApiError.js';
import { createNotification } from '../../services/notificationService.js';
import { createProjectInTx, loadFullProjectBundle } from '../../services/projectService.js';
import { realtimeHub } from '../../services/realtimeHub.js';

export function serializeProjectRequest(
  req: Prisma.ProjectRequestGetPayload<object>
) {
  return {
    id: req.id,
    builder_id: req.builderId,
    client_id: req.clientId,
    client_name: req.clientName,
    title: req.title,
    description: req.description,
    category: req.category || undefined,
    budget: req.budget,
    expected_deadline: req.expectedDeadline,
    features: req.features,
    project_weight: req.projectWeight,
    deliverables: req.deliverables,
    attachments: req.attachments,
    additional_notes: req.additionalNotes || undefined,
    builder_response_note: req.builderResponseNote || undefined,
    project_id: req.projectId || undefined,
    received_at: req.receivedAt.toISOString(),
    updated_at: req.updatedAt.toISOString(),
    status: req.status.toLowerCase() as
      | 'pending'
      | 'clarification_requested'
      | 'accepted'
      | 'rejected'
      | 'cancelled',
  };
}

export async function submitProjectRequest(
  clientId: string,
  clientName: string,
  input: {
    builder_id: string;
    client_name?: string;
    title: string;
    description: string;
    category?: string;
    budget: string;
    expected_deadline: string;
    features?: string[];
    project_weight?: ProjectWeight;
    deliverables?: string[];
    attachments?: string[];
    additional_notes?: string;
  }
) {
  const builderUser = await prisma.user.findUnique({
    where: { id: input.builder_id },
    include: { builderProfile: true },
  });
  if (!builderUser || !builderUser.roles.includes('BUILDER')) {
    throw new NotFoundError('Target builder not found.');
  }

  const cleanTitle = input.title.trim();
  const duplicate = await prisma.projectRequest.findFirst({
    where: {
      clientId,
      builderId: input.builder_id,
      title: { equals: cleanTitle, mode: 'insensitive' },
      status: { in: ['PENDING', 'CLARIFICATION_REQUESTED'] },
    },
  });
  if (duplicate) {
    throw new ConflictError('You already have an open request with this title for this builder.');
  }

  const created = await prisma.$transaction(async (tx) => {
    const req = await tx.projectRequest.create({
      data: {
        clientId,
        builderId: input.builder_id,
        clientName: (input.client_name || clientName).trim(),
        title: cleanTitle,
        description: input.description.trim(),
        category: input.category?.trim() || null,
        budget: input.budget.trim(),
        expectedDeadline: input.expected_deadline,
        features: input.features ?? [],
        projectWeight: input.project_weight ?? 'Medium',
        deliverables: input.deliverables ?? [],
        attachments: input.attachments ?? [],
        additionalNotes: input.additional_notes?.trim() || null,
        status: 'PENDING',
      },
    });

    await createNotification(
      {
        recipientId: input.builder_id,
        type: NotificationType.PROJECT_REQUEST_NEW,
        title: 'New project request received',
        message: `${req.clientName} sent a request for "${req.title}" (${req.budget}).`,
        relatedEntityType: 'project_request',
        relatedEntityId: req.id,
      },
      tx
    );

    return req;
  });

  return serializeProjectRequest(created);
}

export async function listSentRequests(clientId: string) {
  const rows = await prisma.projectRequest.findMany({
    where: { clientId },
    orderBy: { receivedAt: 'desc' },
  });
  return rows.map(serializeProjectRequest);
}

export async function listReceivedRequests(builderId: string, status?: string) {
  const where: Prisma.ProjectRequestWhereInput = { builderId };
  if (status === 'open') {
    where.status = { in: ['PENDING', 'CLARIFICATION_REQUESTED'] };
  } else if (status) {
    where.status = status.toUpperCase() as ProjectRequestStatus;
  }

  const rows = await prisma.projectRequest.findMany({
    where,
    orderBy: { receivedAt: 'desc' },
  });
  return rows.map(serializeProjectRequest);
}

export async function getProjectRequestById(requestId: string, userId: string) {
  const req = await prisma.projectRequest.findUnique({ where: { id: requestId } });
  if (!req) throw new NotFoundError('Project request not found.');
  if (req.clientId !== userId && req.builderId !== userId) {
    throw new ForbiddenError('You do not have access to this project request.');
  }
  return serializeProjectRequest(req);
}

export async function acceptProjectRequest(
  requestId: string,
  builderId: string,
  note?: string
) {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM project_requests WHERE id = ${requestId} FOR UPDATE`;

    const req = await tx.projectRequest.findUnique({ where: { id: requestId } });
    if (!req) throw new NotFoundError('Project request not found.');
    if (req.builderId !== builderId) {
      throw new ForbiddenError('Only the target builder can accept this request.');
    }
    if (req.status === 'ACCEPTED' || req.projectId) {
      throw new ConflictError('This project request has already been accepted.');
    }
    if (req.status !== 'PENDING' && req.status !== 'CLARIFICATION_REQUESTED') {
      throw new BadRequestError(`Cannot accept a request with status ${req.status.toLowerCase()}.`);
    }

    const rawMessage = [
      req.description,
      req.features.length ? `Required skills: ${req.features.join(', ')}.` : '',
      req.deliverables.length ? `Deliverables: ${req.deliverables.join(', ')}.` : '',
      `Budget: ${req.budget}. Deadline: ${req.expectedDeadline}.`,
      req.additionalNotes ? `Notes: ${req.additionalNotes}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const project = await createProjectInTx(tx, {
      builderId,
      clientId: req.clientId,
      title: req.title,
      clientName: req.clientName,
      description: req.description,
      rawMessage,
      deadlineIso: req.expectedDeadline,
      budget: req.budget,
      projectWeight: req.projectWeight,
    });

    const updatedReq = await tx.projectRequest.update({
      where: { id: requestId },
      data: {
        status: 'ACCEPTED',
        projectId: project.id,
        builderResponseNote: note?.trim() || req.builderResponseNote,
      },
    });

    await createNotification(
      {
        recipientId: req.clientId,
        type: NotificationType.PROJECT_REQUEST_ACCEPTED,
        title: 'Project request accepted!',
        message: `Your request "${req.title}" was accepted and is now an active project.`,
        relatedEntityType: 'project',
        relatedEntityId: project.id,
      },
      tx
    );

    return { updatedReq, projectId: project.id, clientId: req.clientId };
  });

  realtimeHub.updateClientProjects(builderId, result.projectId);
  realtimeHub.updateClientProjects(result.clientId, result.projectId);

  const bundle = await loadFullProjectBundle(result.projectId);
  return {
    request: serializeProjectRequest(result.updatedReq),
    bundle,
  };
}

export async function rejectProjectRequest(
  requestId: string,
  builderId: string,
  note?: string
) {
  const req = await prisma.projectRequest.findUnique({ where: { id: requestId } });
  if (!req) throw new NotFoundError('Project request not found.');
  if (req.builderId !== builderId) {
    throw new ForbiddenError('Only the target builder can reject this request.');
  }
  if (req.status === 'ACCEPTED') {
    throw new BadRequestError('Cannot reject an already accepted request.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.projectRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        builderResponseNote: note?.trim() || req.builderResponseNote,
      },
    });

    await createNotification(
      {
        recipientId: req.clientId,
        type: NotificationType.PROJECT_REQUEST_REJECTED,
        title: 'Project request declined',
        message: `Your request "${req.title}" was declined by the builder.`,
        relatedEntityType: 'project_request',
        relatedEntityId: req.id,
      },
      tx
    );
    return row;
  });

  return serializeProjectRequest(updated);
}

export async function requestClarificationOnProjectRequest(
  requestId: string,
  builderId: string,
  note?: string
) {
  const req = await prisma.projectRequest.findUnique({ where: { id: requestId } });
  if (!req) throw new NotFoundError('Project request not found.');
  if (req.builderId !== builderId) {
    throw new ForbiddenError('Only the target builder can request clarification.');
  }
  if (req.status !== 'PENDING' && req.status !== 'CLARIFICATION_REQUESTED') {
    throw new BadRequestError('Clarification can only be requested on open requests.');
  }

  const messageText =
    note?.trim() || 'Could you share a bit more detail on scope and timeline?';

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.projectRequest.update({
      where: { id: requestId },
      data: {
        status: 'CLARIFICATION_REQUESTED',
        builderResponseNote: messageText,
      },
    });

    await createNotification(
      {
        recipientId: req.clientId,
        type: NotificationType.PROJECT_REQUEST_CLARIFICATION,
        title: 'Clarification requested on your project request',
        message: `${req.title}: ${messageText}`,
        relatedEntityType: 'project_request',
        relatedEntityId: req.id,
      },
      tx
    );
    return row;
  });

  return serializeProjectRequest(updated);
}

export async function cancelProjectRequest(requestId: string, clientId: string) {
  const req = await prisma.projectRequest.findUnique({ where: { id: requestId } });
  if (!req) throw new NotFoundError('Project request not found.');
  if (req.clientId !== clientId) {
    throw new ForbiddenError('Only the client who sent this request can cancel it.');
  }
  if (req.status === 'ACCEPTED') {
    throw new BadRequestError('Accepted requests cannot be cancelled.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.projectRequest.update({
      where: { id: requestId },
      data: { status: 'CANCELLED' },
    });

    await createNotification(
      {
        recipientId: req.builderId,
        type: NotificationType.PROJECT_REQUEST_CANCELLED,
        title: 'Project request cancelled',
        message: `${req.clientName} cancelled the request "${req.title}".`,
        relatedEntityType: 'project_request',
        relatedEntityId: req.id,
      },
      tx
    );
    return row;
  });

  return serializeProjectRequest(updated);
}

export async function updateClientProjectRequest(
  requestId: string,
  clientId: string,
  patch: Partial<{
    title: string;
    description: string;
    category: string;
    budget: string;
    expected_deadline: string;
    features: string[];
    deliverables: string[];
    attachments: string[];
    additional_notes: string;
  }>
) {
  const req = await prisma.projectRequest.findUnique({ where: { id: requestId } });
  if (!req) throw new NotFoundError('Project request not found.');
  if (req.clientId !== clientId) {
    throw new ForbiddenError('Only the client who sent this request can edit it.');
  }
  if (req.status !== 'PENDING' && req.status !== 'CLARIFICATION_REQUESTED') {
    throw new BadRequestError('Only pending or clarification-requested requests can be updated.');
  }

  const updated = await prisma.projectRequest.update({
    where: { id: requestId },
    data: {
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
      ...(patch.category !== undefined ? { category: patch.category.trim() } : {}),
      ...(patch.budget !== undefined ? { budget: patch.budget.trim() } : {}),
      ...(patch.expected_deadline !== undefined
        ? { expectedDeadline: patch.expected_deadline }
        : {}),
      ...(patch.features !== undefined ? { features: patch.features } : {}),
      ...(patch.deliverables !== undefined ? { deliverables: patch.deliverables } : {}),
      ...(patch.attachments !== undefined ? { attachments: patch.attachments } : {}),
      ...(patch.additional_notes !== undefined
        ? { additionalNotes: patch.additional_notes.trim() }
        : {}),
    },
  });

  return serializeProjectRequest(updated);
}
