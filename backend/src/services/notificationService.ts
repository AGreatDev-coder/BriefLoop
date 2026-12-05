import { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import { realtimeHub } from './realtimeHub.js';

export interface CreateNotificationInput {
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
}

export async function createNotification(
  input: CreateNotificationInput,
  tx: Prisma.TransactionClient | typeof prisma = prisma
) {
  const notification = await tx.notification.create({
    data: {
      recipientId: input.recipientId,
      type: input.type,
      title: input.title,
      message: input.message,
      relatedEntityType: input.relatedEntityType,
      relatedEntityId: input.relatedEntityId,
    },
  });

  realtimeHub.emitToUser(input.recipientId, 'notification', notification);
  return notification;
}
