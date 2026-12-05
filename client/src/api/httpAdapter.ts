import { BriefLoopApi } from './types';

function notImplemented(method: string): never {
  throw new Error(
    `httpAdapter.${method} is not connected to a backend yet. Set VITE_API_MODE=local (default) or implement REST calls in src/api/httpAdapter.ts.`
  );
}

export const httpAdapter: BriefLoopApi = {
  async listProjects() {
    return notImplemented('listProjects');
  },
  async listProjectBundles() {
    return notImplemented('listProjectBundles');
  },
  async getProject() {
    return notImplemented('getProject');
  },
  async getProjectByToken() {
    return notImplemented('getProjectByToken');
  },
  async createProject() {
    return notImplemented('createProject');
  },
  async deleteProject() {
    return notImplemented('deleteProject');
  },
  async revokeAndRegenerateToken() {
    return notImplemented('revokeAndRegenerateToken');
  },
  async sendMessage() {
    return notImplemented('sendMessage');
  },
  async retractAutoMessage() {
    return notImplemented('retractAutoMessage');
  },
  async editAutoMessage() {
    return notImplemented('editAutoMessage');
  },
  async acceptBriefUpdate() {
    return notImplemented('acceptBriefUpdate');
  },
  async rejectBriefUpdate() {
    return notImplemented('rejectBriefUpdate');
  },
  async freezeBrief() {
    return notImplemented('freezeBrief');
  },
  async addMilestone() {
    return notImplemented('addMilestone');
  },
  async renameMilestone() {
    return notImplemented('renameMilestone');
  },
  async deleteMilestone() {
    return notImplemented('deleteMilestone');
  },
  async updateMilestoneStatus() {
    return notImplemented('updateMilestoneStatus');
  },
  async reorderMilestones() {
    return notImplemented('reorderMilestones');
  },
  async approveMilestone() {
    return notImplemented('approveMilestone');
  },
  async closeProject() {
    return notImplemented('closeProject');
  },
  async postDailyUpdate() {
    return notImplemented('postDailyUpdate');
  },
  async toggleOffDay() {
    return notImplemented('toggleOffDay');
  },
  async reactToDailyUpdate() {
    return notImplemented('reactToDailyUpdate');
  },
  async getMediaUrl() {
    return notImplemented('getMediaUrl');
  },
  async submitFeedback() {
    return notImplemented('submitFeedback');
  },
  async setPreviewUrl() {
    return notImplemented('setPreviewUrl');
  },
  async markPreviewVersion() {
    return notImplemented('markPreviewVersion');
  },
  async listPreviewVersions() {
    return notImplemented('listPreviewVersions');
  },
  async getBuildScoreSummary() {
    return notImplemented('getBuildScoreSummary');
  },
  async listProjectRequests() {
    return notImplemented('listProjectRequests');
  },
  async acceptProjectRequest() {
    return notImplemented('acceptProjectRequest');
  },
  async rejectProjectRequest() {
    return notImplemented('rejectProjectRequest');
  },
  async toggleProjectPause() {
    return notImplemented('toggleProjectPause');
  },
  async decideChangeRequest() {
    return notImplemented('decideChangeRequest');
  },
  async updateSettings() {
    return notImplemented('updateSettings');
  },
  async loadSampleProject() {
    return notImplemented('loadSampleProject');
  },
  async resetDemoData() {
    return notImplemented('resetDemoData');
  },
};
