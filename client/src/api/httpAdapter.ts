import { httpRequest } from './httpClient';
import {
  BriefLoopApi,
  BuilderDiscoveryResult,
  BuilderProfileRecord,
  BuildScoreSummary,
  ClientProfileRecord,
  NotificationRecord,
  PreviewVersionRecord,
  ProjectBundle,
  ProjectRecord,
  ProjectRequestRecord,
  SavedBuilderRecord,
} from './types';

export const httpAdapter: BriefLoopApi = {
  async listProjects(): Promise<ProjectRecord[]> {
    return httpRequest<ProjectRecord[]>('/projects');
  },

  async listProjectBundles(): Promise<ProjectBundle[]> {
    return httpRequest<ProjectBundle[]>('/projects/bundles');
  },

  async getProject(id: string): Promise<ProjectBundle | null> {
    return httpRequest<ProjectBundle>(`/projects/${encodeURIComponent(id)}`);
  },

  async getProjectByToken(token: string): Promise<ProjectBundle | null> {
    try {
      return await httpRequest<ProjectBundle>(`/projects/by-token/${encodeURIComponent(token)}`);
    } catch {
      return null;
    }
  },

  async createProject(input): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>('/projects', {
      method: 'POST',
      body: input,
    });
  },

  async deleteProject(id: string): Promise<void> {
    await httpRequest<{ deleted: boolean }>(`/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async revokeAndRegenerateToken(projectId: string): Promise<string> {
    const res = await httpRequest<{ token: string }>(
      `/projects/${encodeURIComponent(projectId)}/token/rotate`,
      { method: 'POST' }
    );
    return res.token;
  },

  async sendMessage(projectId, _sender, text, questionKey): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(`/projects/${encodeURIComponent(projectId)}/messages`, {
      method: 'POST',
      body: { text, questionKey },
    });
  },

  async retractAutoMessage(projectId, messageId): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/messages/${encodeURIComponent(messageId)}/retract`,
      { method: 'POST' }
    );
  },

  async editAutoMessage(projectId, messageId, text): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/messages/${encodeURIComponent(messageId)}`,
      { method: 'PATCH', body: { text } }
    );
  },

  async acceptBriefUpdate(projectId, proposalId): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/brief-updates/${encodeURIComponent(proposalId)}/accept`,
      { method: 'POST' }
    );
  },

  async rejectBriefUpdate(projectId, proposalId): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/brief-updates/${encodeURIComponent(proposalId)}/reject`,
      { method: 'POST' }
    );
  },

  async freezeBrief(projectId, overrideReason): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(`/projects/${encodeURIComponent(projectId)}/brief/freeze`, {
      method: 'POST',
      body: { override_reason: overrideReason },
    });
  },

  async addMilestone(projectId, title, category = 'Custom'): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(`/projects/${encodeURIComponent(projectId)}/milestones`, {
      method: 'POST',
      body: { title, category },
    });
  },

  async renameMilestone(projectId, milestoneId, title): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}`,
      { method: 'PUT', body: { title } }
    );
  },

  async deleteMilestone(projectId, milestoneId): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}`,
      { method: 'DELETE' }
    );
  },

  async updateMilestoneStatus(projectId, milestoneId, status): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}`,
      { method: 'PUT', body: { status } }
    );
  },

  async reorderMilestones(projectId, orderedIds): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/milestones/reorder`,
      { method: 'POST', body: { orderedIds } }
    );
  },

  async approveMilestone(projectId, milestoneId): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}/approve`,
      { method: 'POST' }
    );
  },

  async closeProject(projectId): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(`/projects/${encodeURIComponent(projectId)}/complete`, {
      method: 'POST',
    });
  },

  async postDailyUpdate(projectId, input): Promise<ProjectBundle> {
    const form = new FormData();
    form.append('date', input.date);
    form.append('note', input.note);
    form.append('client_summary', input.client_summary);
    if (input.pending_tasks) form.append('pending_tasks', input.pending_tasks);
    if (input.blockers) form.append('blockers', input.blockers);
    if (input.next_actions) form.append('next_actions', input.next_actions);
    if (input.progress_percent !== undefined) {
      form.append('progress_percent', String(input.progress_percent));
    }
    if (input.suggested_milestone_id) {
      form.append('suggested_milestone_id', input.suggested_milestone_id);
    }
    if (input.suggested_status) {
      form.append('suggested_status', input.suggested_status);
    }
    if (input.mediaFile) {
      form.append('mediaFile', input.mediaFile);
    }

    return httpRequest<ProjectBundle>(`/projects/${encodeURIComponent(projectId)}/updates`, {
      method: 'POST',
      formData: form,
    });
  },

  async toggleOffDay(projectId, date): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/off-days/toggle`,
      { method: 'POST', body: { date } }
    );
  },

  async reactToDailyUpdate(projectId, updateId, kind, comment): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/updates/${encodeURIComponent(updateId)}/react`,
      { method: 'POST', body: { kind, comment } }
    );
  },

  async getMediaUrl(mediaId: string): Promise<string | null> {
    try {
      const res = await httpRequest<{ id: string; url: string }>(
        `/media/${encodeURIComponent(mediaId)}/url`
      );
      return res.url;
    } catch {
      return null;
    }
  },

  async submitFeedback(projectId, input): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(`/projects/${encodeURIComponent(projectId)}/feedback`, {
      method: 'POST',
      body: input,
    });
  },

  async setPreviewUrl(projectId, url): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(`/projects/${encodeURIComponent(projectId)}/preview`, {
      method: 'PUT',
      body: { url },
    });
  },

  async markPreviewVersion(projectId, note): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/preview/versions`,
      { method: 'POST', body: { note } }
    );
  },

  async listPreviewVersions(projectId): Promise<PreviewVersionRecord[]> {
    return httpRequest<PreviewVersionRecord[]>(
      `/projects/${encodeURIComponent(projectId)}/preview/versions`
    );
  },

  async getBuildScoreSummary(): Promise<BuildScoreSummary> {
    return httpRequest<BuildScoreSummary>('/ratings/me');
  },

  async listProjectRequests(): Promise<ProjectRequestRecord[]> {
    return httpRequest<ProjectRequestRecord[]>('/project-requests/received?status=open');
  },

  async acceptProjectRequest(requestId: string): Promise<ProjectBundle> {
    const res = await httpRequest<{ request: ProjectRequestRecord; bundle: ProjectBundle }>(
      `/project-requests/${encodeURIComponent(requestId)}/accept`,
      { method: 'POST' }
    );
    return res.bundle;
  },

  async rejectProjectRequest(requestId: string): Promise<void> {
    await httpRequest<ProjectRequestRecord>(
      `/project-requests/${encodeURIComponent(requestId)}/reject`,
      { method: 'POST' }
    );
  },

  async toggleProjectPause(projectId: string): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/pause-toggle`,
      { method: 'POST' }
    );
  },

  async decideChangeRequest(projectId, feedbackId, decision, priceAmount): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(
      `/projects/${encodeURIComponent(projectId)}/feedback/${encodeURIComponent(feedbackId)}/decision`,
      { method: 'POST', body: { decision, price_amount: priceAmount } }
    );
  },

  async updateSettings(projectId, patch): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>(`/projects/${encodeURIComponent(projectId)}`, {
      method: 'PUT',
      body: patch,
    });
  },

  async loadSampleProject(): Promise<ProjectBundle> {
    return httpRequest<ProjectBundle>('/projects', {
      method: 'POST',
      body: {
        title: 'KalaVastra Clothing Store',
        client_name: 'Rohan Mehra',
        raw_message:
          'Bhai ek website chahiye mere clothing store ke liye, modern look aur simple navigation ho. 4 pages honge (Home, Shop, About, Contact) aur WhatsApp order button chahiye. Next month tak live karni hai, photos main Friday tak bhej dunga. Budget around 25k hai, ASAP start karte hain.',
        override_type: 'ecommerce',
      },
    });
  },

  async resetDemoData(): Promise<void> {
    throw new Error('Reset Demo Data is only available in local demo mode.');
  },

  async getBuilderProfile(builderId: string): Promise<BuilderProfileRecord> {
    return httpRequest<BuilderProfileRecord>(`/builders/${encodeURIComponent(builderId)}`);
  },

  async getMyBuilderProfile(): Promise<BuilderProfileRecord> {
    return httpRequest<BuilderProfileRecord>('/builders/me');
  },

  async upsertBuilderProfile(_userId: string, patch: Partial<BuilderProfileRecord>): Promise<BuilderProfileRecord> {
    return httpRequest<BuilderProfileRecord>('/builders/me', {
      method: 'PUT',
      body: patch,
    });
  },

  async getClientProfile(clientId: string): Promise<ClientProfileRecord> {
    return httpRequest<ClientProfileRecord>(`/clients/${encodeURIComponent(clientId)}`);
  },

  async getMyClientProfile(): Promise<ClientProfileRecord> {
    return httpRequest<ClientProfileRecord>('/clients/me');
  },

  async upsertClientProfile(_userId: string, patch: Partial<ClientProfileRecord>): Promise<ClientProfileRecord> {
    return httpRequest<ClientProfileRecord>('/clients/me', {
      method: 'PUT',
      body: patch,
    });
  },

  async discoverBuilders(filters): Promise<BuilderDiscoveryResult> {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.skills.length) params.set('skills', filters.skills.join(','));
    if (filters.category && filters.category !== 'all') params.set('category', filters.category);
    if (filters.experience && filters.experience !== 'all') params.set('experience', filters.experience);
    if (filters.ratingRange && filters.ratingRange !== 'all') params.set('ratingRange', filters.ratingRange);
    if (filters.availability && filters.availability !== 'all') params.set('availability', filters.availability);
    if (filters.maxBudget !== null && filters.maxBudget > 0) params.set('maxBudget', String(filters.maxBudget));
    if (filters.location) params.set('location', filters.location);
    if (filters.sortBy) params.set('sortBy', filters.sortBy);
    params.set('limit', '50');
    return httpRequest<BuilderDiscoveryResult>(`/discovery/builders?${params.toString()}`);
  },

  async listSavedBuilders(): Promise<Array<{ saved: SavedBuilderRecord; builder: BuilderProfileRecord }>> {
    return httpRequest<Array<{ saved: SavedBuilderRecord; builder: BuilderProfileRecord }>>(
      '/clients/me/saved-builders'
    );
  },

  async saveBuilder(_clientId, builderId, folder = 'Shortlist', note): Promise<SavedBuilderRecord> {
    return httpRequest<SavedBuilderRecord>(
      `/clients/me/saved-builders/${encodeURIComponent(builderId)}`,
      { method: 'POST', body: { folder, note } }
    );
  },

  async removeSavedBuilder(_clientId, builderId): Promise<void> {
    await httpRequest<{ deleted: boolean }>(
      `/clients/me/saved-builders/${encodeURIComponent(builderId)}`,
      { method: 'DELETE' }
    );
  },

  async updateSavedBuilderMeta(idOrBuilderId, patch): Promise<void> {
    await httpRequest<SavedBuilderRecord>(
      `/clients/me/saved-builders/${encodeURIComponent(idOrBuilderId)}`,
      { method: 'PATCH', body: patch }
    );
  },

  async compareBuilders(builderIds): Promise<BuilderProfileRecord[]> {
    const res = await httpRequest<{ builders: BuilderProfileRecord[] }>(
      '/clients/me/compare-builders',
      { method: 'POST', body: { builderIds } }
    );
    return res.builders;
  },

  async sendProjectRequest(input): Promise<ProjectRequestRecord> {
    return httpRequest<ProjectRequestRecord>('/project-requests', {
      method: 'POST',
      body: input,
    });
  },

  async listClientRequests(): Promise<ProjectRequestRecord[]> {
    return httpRequest<ProjectRequestRecord[]>('/project-requests/sent');
  },

  async respondToProjectRequest(requestId, action, note) {
    if (action === 'accept') {
      return httpRequest<{ request: ProjectRequestRecord; bundle?: ProjectBundle }>(
        `/project-requests/${encodeURIComponent(requestId)}/accept`,
        { method: 'POST', body: { note } }
      );
    }
    if (action === 'reject') {
      const request = await httpRequest<ProjectRequestRecord>(
        `/project-requests/${encodeURIComponent(requestId)}/reject`,
        { method: 'POST', body: { note } }
      );
      return { request };
    }
    const request = await httpRequest<ProjectRequestRecord>(
      `/project-requests/${encodeURIComponent(requestId)}/clarification`,
      { method: 'POST', body: { note } }
    );
    return { request };
  },

  async cancelProjectRequest(requestId): Promise<ProjectRequestRecord> {
    return httpRequest<ProjectRequestRecord>(
      `/project-requests/${encodeURIComponent(requestId)}/cancel`,
      { method: 'POST' }
    );
  },

  async listNotifications(): Promise<{ notifications: NotificationRecord[]; unreadCount: number }> {
    return httpRequest<{ notifications: NotificationRecord[]; unreadCount: number }>('/notifications');
  },

  async markNotificationRead(id: string): Promise<void> {
    await httpRequest(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
  },

  async markAllNotificationsRead(): Promise<void> {
    await httpRequest('/notifications/read-all', { method: 'POST' });
  },

  async getRatingAnalytics() {
    return httpRequest<BuildScoreSummary & { formula?: string }>('/ratings/me/analytics');
  },

  async getBuilderDashboard() {
    return httpRequest<Record<string, unknown>>('/builder/dashboard');
  },

  async getClientDashboard() {
    return httpRequest<Record<string, unknown>>('/client/dashboard');
  },
};
