import type { Response } from 'express';
import type { UserRole } from '@prisma/client';

interface SseClient {
  id: string;
  userId: string;
  activeRole: UserRole;
  projectIds: Set<string>;
  res: Response;
}

class RealtimeHub {
  private clients = new Map<string, SseClient>();

  addClient(client: SseClient): void {
    this.clients.set(client.id, client);
  }

  removeClient(clientId: string): void {
    this.clients.delete(clientId);
  }

  updateClientProjects(userId: string, projectId: string): void {
    for (const c of this.clients.values()) {
      if (c.userId === userId) {
        c.projectIds.add(projectId);
      }
    }
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    const line = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.clients.values()) {
      if (client.userId === userId) {
        try {
          client.res.write(line);
        } catch {
          this.clients.delete(client.id);
        }
      }
    }
  }

  emitToProject(projectId: string, event: string, payload: unknown, excludeUserId?: string): void {
    const line = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of this.clients.values()) {
      if (client.projectIds.has(projectId) && client.userId !== excludeUserId) {
        try {
          client.res.write(line);
        } catch {
          this.clients.delete(client.id);
        }
      }
    }
  }
}

export const realtimeHub = new RealtimeHub();
