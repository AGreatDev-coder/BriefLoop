import { create } from 'zustand';
import {
  api,
  BuildScoreSummary,
  isHttpApiMode,
  MilestoneRecord,
  NotificationRecord,
  ProjectBundle,
  ProjectRecord,
  ProjectRequestRecord,
} from '../api';
import { authApi } from '../api/auth';
import { AuthSession } from '../api/types';
import { ProjectType } from '../engine/types';

export type ViewRole = 'builder' | 'client';

interface AppState {
  session: AuthSession | null;
  sessionReady: boolean;
  projects: ProjectRecord[];
  projectBundles: ProjectBundle[];
  buildScore: BuildScoreSummary | null;
  projectRequests: ProjectRequestRecord[];
  notifications: NotificationRecord[];
  unreadNotifications: number;
  activeBundle: ProjectBundle | null;
  loading: boolean;
  error: string | null;
  notice: string | null;
  viewRole: ViewRole;
  unreadChatCount: number;

  refreshSession: () => void;
  restoreSession: () => Promise<void>;
  signOut: () => void;
  switchRole: (role: ViewRole) => Promise<void>;
  setViewRole: (role: ViewRole) => void;
  clearNotice: () => void;
  clearError: () => void;
  clearUnreadChat: () => void;

  fetchNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  fetchProjects: () => Promise<void>;
  fetchDashboardData: () => Promise<void>;
  acceptProjectRequest: (requestId: string) => Promise<ProjectBundle>;
  rejectProjectRequest: (requestId: string) => Promise<void>;
  respondToProjectRequest: (
    requestId: string,
    action: 'accept' | 'reject' | 'clarify',
    note?: string
  ) => Promise<void>;
  toggleProjectPause: (projectId: string) => Promise<void>;
  loadProject: (id: string, silent?: boolean) => Promise<void>;
  loadProjectByToken: (token: string, silent?: boolean) => Promise<void>;
  createProject: (input: {
    title: string;
    client_name: string;
    raw_message: string;
    override_type?: ProjectType;
    deadline_iso?: string;
  }) => Promise<ProjectBundle>;
  deleteProject: (id: string) => Promise<void>;
  loadSampleProject: () => Promise<ProjectBundle>;
  resetDemoData: () => Promise<void>;

  rotateClientToken: (projectId: string) => Promise<string>;
  sendMessage: (
    projectId: string,
    sender: 'builder' | 'client',
    text: string,
    questionKey?: string
  ) => Promise<void>;
  retractAutoMessage: (projectId: string, messageId: string) => Promise<void>;
  editAutoMessage: (projectId: string, messageId: string, text: string) => Promise<void>;
  acceptBriefUpdate: (projectId: string, proposalId: string) => Promise<void>;
  rejectBriefUpdate: (projectId: string, proposalId: string) => Promise<void>;
  freezeBrief: (projectId: string, overrideReason?: string) => Promise<void>;

  addMilestone: (projectId: string, title: string, category?: string) => Promise<void>;
  renameMilestone: (projectId: string, milestoneId: string, title: string) => Promise<void>;
  deleteMilestone: (projectId: string, milestoneId: string) => Promise<void>;
  updateMilestoneStatus: (
    projectId: string,
    milestoneId: string,
    status: MilestoneRecord['status']
  ) => Promise<void>;
  reorderMilestones: (projectId: string, orderedIds: string[]) => Promise<void>;
  approveMilestone: (projectId: string, milestoneId: string) => Promise<void>;
  closeProject: (projectId: string) => Promise<void>;

  postDailyUpdate: (
    projectId: string,
    input: {
      date: string;
      note: string;
      client_summary: string;
      mediaFile?: File | null;
      suggested_milestone_id?: string;
      suggested_status?: 'in_progress' | 'done';
      pending_tasks?: string;
      blockers?: string;
      next_actions?: string;
      progress_percent?: number;
    }
  ) => Promise<void>;
  toggleOffDay: (projectId: string, date: string) => Promise<void>;
  reactToDailyUpdate: (
    projectId: string,
    updateId: string,
    kind: 'looks_good' | 'suggest_change',
    comment?: string
  ) => Promise<void>;

  submitFeedback: (
    projectId: string,
    input: {
      target_type: 'update' | 'milestone' | 'preview' | 'brief';
      target_id: string;
      target_label: string;
      preview_version_id?: string;
      text: string;
    }
  ) => Promise<void>;
  setPreviewUrl: (projectId: string, url: string | null) => Promise<void>;
  markPreviewVersion: (projectId: string, note: string) => Promise<void>;
  decideChangeRequest: (
    projectId: string,
    feedbackId: string,
    decision: 'accepted' | 'priced' | 'declined',
    priceAmount?: string
  ) => Promise<void>;
  updateSettings: (
    projectId: string,
    patch: Partial<Pick<ProjectRecord, 'deadline_iso' | 'reminder_time' | 'title'>>
  ) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  session: authApi.getSession(),
  sessionReady: !isHttpApiMode,
  projects: [],
  projectBundles: [],
  buildScore: null,
  projectRequests: [],
  notifications: [],
  unreadNotifications: 0,
  activeBundle: null,
  loading: false,
  error: null,
  notice: null,
  viewRole: 'builder',
  unreadChatCount: 0,

  refreshSession: () => set({ session: authApi.getSession(), sessionReady: true }),
  restoreSession: async () => {
    const session = await authApi.restoreSession();
    set({
      session,
      sessionReady: true,
      viewRole: session?.role ?? 'builder',
    });
  },
  signOut: () => {
    authApi.signOut();
    set({ session: null, projects: [], projectBundles: [], activeBundle: null, notifications: [], unreadNotifications: 0 });
  },
  switchRole: async (role) => {
    const nextSession = await authApi.switchActiveRole(role);
    set({
      session: nextSession,
      viewRole: role,
      projects: [],
      projectBundles: [],
      activeBundle: null,
      notice: `Switched to ${role === 'builder' ? 'Builder' : 'Client'} workspace.`,
    });
  },
  setViewRole: (role) => set({ viewRole: role }),
  clearNotice: () => set({ notice: null }),
  clearError: () => set({ error: null }),
  clearUnreadChat: () => set({ unreadChatCount: 0 }),

  async fetchNotifications() {
    try {
      const res = await api.listNotifications();
      set({ notifications: res.notifications, unreadNotifications: res.unreadCount });
    } catch {
      // ignore if unauthenticated
    }
  },

  async markNotificationRead(id) {
    await api.markNotificationRead(id);
    await get().fetchNotifications();
  },

  async markAllNotificationsRead() {
    await api.markAllNotificationsRead();
    await get().fetchNotifications();
  },

  async fetchProjects() {
    set({ loading: true, error: null });
    try {
      const projects = await api.listProjects();
      set({ projects, loading: false });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load projects', loading: false });
    }
  },

  async fetchDashboardData() {
    set({ loading: true, error: null });
    try {
      const [bundles, buildScore, projectRequests] = await Promise.all([
        api.listProjectBundles(),
        api.getBuildScoreSummary(),
        api.listProjectRequests(),
      ]);
      set({
        projectBundles: bundles,
        projects: bundles.map((b) => b.project),
        buildScore,
        projectRequests,
        loading: false,
      });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load dashboard', loading: false });
    }
  },

  async acceptProjectRequest(requestId) {
    const bundle = await api.acceptProjectRequest(requestId);
    await get().fetchDashboardData();
    set({ notice: `Accepted "${bundle.project.title}" into Ongoing Projects.` });
    return bundle;
  },

  async rejectProjectRequest(requestId) {
    await api.rejectProjectRequest(requestId);
    await get().fetchDashboardData();
    set({ notice: 'Project request declined.' });
  },

  async respondToProjectRequest(requestId, action, note) {
    await api.respondToProjectRequest(requestId, action, note);
    await get().fetchDashboardData();
    set({
      notice:
        action === 'accept'
          ? 'Project request accepted into Ongoing Projects.'
          : action === 'reject'
            ? 'Project request declined.'
            : 'Clarification request sent to client.',
    });
  },

  async toggleProjectPause(projectId) {
    await api.toggleProjectPause(projectId);
    await get().fetchDashboardData();
    set({ notice: 'Project pause status updated.' });
  },

  async loadProject(id, silent = false) {
    if (!silent) set({ loading: true, error: null });
    try {
      const prevCount = get().activeBundle?.messages.length || 0;
      const bundle = await api.getProject(id);
      if (!bundle) {
        set({ activeBundle: null, loading: false, error: 'Project not found.' });
        return;
      }
      const nextCount = bundle.messages.length;
      const diff = silent && nextCount > prevCount ? nextCount - prevCount : 0;
      set((s) => ({
        activeBundle: bundle,
        loading: false,
        unreadChatCount: s.unreadChatCount + diff,
      }));
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load project', loading: false });
    }
  },

  async loadProjectByToken(token, silent = false) {
    if (!silent) set({ loading: true, error: null });
    try {
      const prevCount = get().activeBundle?.messages.length || 0;
      const bundle = await api.getProjectByToken(token);
      if (!bundle) {
        set({
          activeBundle: null,
          loading: false,
          error: 'This client link is invalid or has been revoked.',
        });
        return;
      }
      const nextCount = bundle.messages.length;
      const diff = silent && nextCount > prevCount ? nextCount - prevCount : 0;
      set((s) => ({
        activeBundle: bundle,
        loading: false,
        viewRole: 'client',
        unreadChatCount: s.unreadChatCount + diff,
      }));
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to load client link', loading: false });
    }
  },

  async createProject(input) {
    set({ loading: true, error: null });
    try {
      const bundle = await api.createProject(input);
      const projects = await api.listProjects();
      set({
        activeBundle: bundle,
        projects,
        loading: false,
        notice: 'Brief extracted & saved to desk.',
      });
      return bundle;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not create project';
      set({ error: msg, loading: false });
      throw e;
    }
  },

  async deleteProject(id) {
    await api.deleteProject(id);
    const projects = await api.listProjects();
    set({ projects, notice: 'Project removed from desk.' });
  },

  async loadSampleProject() {
    set({ loading: true, error: null });
    try {
      const bundle = await api.loadSampleProject();
      const projects = await api.listProjects();
      set({
        activeBundle: bundle,
        projects,
        loading: false,
        notice: 'Sample project "KalaVastra Clothing Store" loaded.',
      });
      return bundle;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Could not load sample project';
      set({ error: msg, loading: false });
      throw e;
    }
  },

  async resetDemoData() {
    await api.resetDemoData();
    set({
      projects: [],
      projectBundles: [],
      buildScore: null,
      projectRequests: [],
      activeBundle: null,
      notice: 'All demo data cleared from browser storage.',
    });
  },

  async rotateClientToken(projectId) {
    const token = await api.revokeAndRegenerateToken(projectId);
    const bundle = await api.getProject(projectId);
    set({ activeBundle: bundle, notice: 'Client link regenerated. Old link revoked.' });
    return token;
  },

  async sendMessage(projectId, sender, text, questionKey) {
    const bundle = await api.sendMessage(projectId, sender, text, questionKey);
    set({ activeBundle: bundle });
  },

  async retractAutoMessage(projectId, messageId) {
    const bundle = await api.retractAutoMessage(projectId, messageId);
    set({ activeBundle: bundle, notice: 'AUTO reply retracted.' });
  },

  async editAutoMessage(projectId, messageId, text) {
    const bundle = await api.editAutoMessage(projectId, messageId, text);
    set({ activeBundle: bundle, notice: 'AUTO reply updated.' });
  },

  async acceptBriefUpdate(projectId, proposalId) {
    const bundle = await api.acceptBriefUpdate(projectId, proposalId);
    set({ activeBundle: bundle, notice: 'Brief updated — verbatim quote attached.' });
  },

  async rejectBriefUpdate(projectId, proposalId) {
    const bundle = await api.rejectBriefUpdate(projectId, proposalId);
    set({ activeBundle: bundle, notice: 'Proposed update dismissed.' });
  },

  async freezeBrief(projectId, overrideReason) {
    const bundle = await api.freezeBrief(projectId, overrideReason);
    set({
      activeBundle: bundle,
      notice: `Brief frozen at v${bundle.project.frozen_version}.`,
    });
  },

  async addMilestone(projectId, title, category) {
    const bundle = await api.addMilestone(projectId, title, category);
    set({ activeBundle: bundle, notice: 'Milestone added.' });
  },

  async renameMilestone(projectId, milestoneId, title) {
    const bundle = await api.renameMilestone(projectId, milestoneId, title);
    set({ activeBundle: bundle });
  },

  async deleteMilestone(projectId, milestoneId) {
    const bundle = await api.deleteMilestone(projectId, milestoneId);
    set({ activeBundle: bundle, notice: 'Milestone removed.' });
  },

  async updateMilestoneStatus(projectId, milestoneId, status) {
    const bundle = await api.updateMilestoneStatus(projectId, milestoneId, status);
    set({ activeBundle: bundle });
  },

  async reorderMilestones(projectId, orderedIds) {
    const bundle = await api.reorderMilestones(projectId, orderedIds);
    set({ activeBundle: bundle });
  },

  async approveMilestone(projectId, milestoneId) {
    const bundle = await api.approveMilestone(projectId, milestoneId);
    set({
      activeBundle: bundle,
      notice: 'Step approved!',
    });
  },

  async closeProject(projectId) {
    const bundle = await api.closeProject(projectId);
    set({
      activeBundle: bundle,
      notice: 'Project closed!',
    });
  },

  async postDailyUpdate(projectId, input) {
    try {
      const bundle = await api.postDailyUpdate(projectId, input);
      set({ activeBundle: bundle, error: null, notice: `Proof posted for ${input.date}.` });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to post daily update';
      set({ error: msg });
      throw e;
    }
  },

  async toggleOffDay(projectId, date) {
    const bundle = await api.toggleOffDay(projectId, date);
    set({ activeBundle: bundle });
  },

  async reactToDailyUpdate(projectId, updateId, kind, comment) {
    const bundle = await api.reactToDailyUpdate(projectId, updateId, kind, comment);
    set({ activeBundle: bundle, notice: 'Reaction recorded on daily card.' });
  },

  async submitFeedback(projectId, input) {
    const bundle = await api.submitFeedback(projectId, input);
    set({ activeBundle: bundle, notice: 'Feedback sent.' });
  },

  async setPreviewUrl(projectId, url) {
    const bundle = await api.setPreviewUrl(projectId, url);
    set({ activeBundle: bundle, notice: url ? 'Preview link saved.' : 'Preview link cleared.' });
  },

  async markPreviewVersion(projectId, note) {
    const bundle = await api.markPreviewVersion(projectId, note);
    set({ activeBundle: bundle, notice: 'New preview version marked.' });
  },

  async decideChangeRequest(projectId, feedbackId, decision, priceAmount) {
    const bundle = await api.decideChangeRequest(projectId, feedbackId, decision, priceAmount);
    set({ activeBundle: bundle, notice: `Change request stamped: ${decision.toUpperCase()}.` });
  },

  async updateSettings(projectId, patch) {
    const bundle = await api.updateSettings(projectId, patch);
    set({ activeBundle: bundle, notice: 'Settings saved.' });
  },
}));
