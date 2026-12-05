import { PriorityLevel, ProjectType, RedFlag, RequirementTag } from '../engine/types';

export interface RequirementRecord {
  id: string;
  project_id: string;
  checklist_key: string;
  category: string;
  title: string;
  text: string;
  tag: RequirementTag;
  priority: PriorityLevel;
  evidence_quote: string | null;
  source: 'engine' | 'chat' | 'manual' | 'change_request' | 'llm';
}

export interface OpenItemRecord {
  id: string;
  project_id: string;
  checklist_key: string;
  title: string;
  priority: PriorityLevel;
  question: string;
  resolved: boolean;
  answer_quote?: string;
}

export interface MessageRecord {
  id: string;
  project_id: string;
  sender: 'builder' | 'client' | 'system';
  text: string;
  is_auto: boolean;
  retracted?: boolean;
  created_at: string;
}

export interface BriefUpdateProposed {
  id: string;
  project_id: string;
  message_id: string;
  checklist_key: string;
  title: string;
  quote: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
}

export interface BriefVersionSnapshot {
  version: number;
  frozen_at: string;
  override_reason?: string;
  clarity_score: number;
  requirements: RequirementRecord[];
  definition_of_done: string[];
}

export interface MilestoneRecord {
  id: string;
  project_id: string;
  title: string;
  category: string;
  status: 'todo' | 'in_progress' | 'done' | 'approved';
  order: number;
  notes: string[];
  approved_at?: string;
}

export interface PreviewVersionRecord {
  id: string;
  project_id: string;
  version: number;
  url: string;
  note: string;
  created_at: string;
}

export interface ReactionRecord {
  id: string;
  kind: 'looks_good' | 'suggest_change';
  comment?: string;
  created_at: string;
}

export interface DailyUpdateRecord {
  id: string;
  project_id: string;
  date: string; // YYYY-MM-DD
  note: string;
  client_summary: string;
  pending_tasks?: string;
  blockers?: string;
  next_actions?: string;
  progress_percent?: number;
  suggested_milestone_id?: string;
  suggested_status?: 'in_progress' | 'done';
  media_id?: string;
  media_type?: 'image' | 'video';
  reactions: ReactionRecord[];
  created_at: string;
}

export interface FeedbackRecord {
  id: string;
  project_id: string;
  target_type: 'update' | 'milestone' | 'preview' | 'brief';
  target_id: string;
  target_label: string;
  preview_version_id?: string;
  text: string;
  classification: 'tweak' | 'change_request' | 'needs_decision';
  confidence: number;
  reason: string;
  decision?: 'accepted' | 'priced' | 'declined';
  price_amount?: string;
  created_at: string;
}

export interface ActivityLogRecord {
  id: string;
  project_id: string;
  actor: 'builder' | 'client' | 'system';
  action: string;
  detail: string;
  created_at: string;
}

export interface ProjectRecord {
  id: string;
  title: string;
  description?: string;
  client_name: string;
  project_type: ProjectType;
  status: 'draft' | 'active' | 'closed';
  raw_message: string;
  clarity_score: number;
  red_flags: RedFlag[];
  definition_of_done: string[];
  frozen_version: number;
  client_token_hash: string;
  client_token_plain: string;
  off_days: string[];
  deadline_iso: string;
  reminder_time: string;
  preview_url: string | null;
  builder_id?: string;
  client_id?: string;
  budget?: string;
  progress?: number;
  paused?: boolean;
  cancelled?: boolean;
  completed_at?: string;
  paused_at?: string;
  cancelled_at?: string;
  project_weight?: ProjectWeight;
  approved_extension_days?: number;
  working_days?: number[]; // 0=Sun..6=Sat, default [1,2,3,4,5]
  update_deadline_hour?: number; // 0-23, default 20
  created_at: string;
  updated_at: string;
}

export type ProjectWeight = 'Light' | 'Medium' | 'Heavy' | 'Critical';

export interface RatingCalculationBreakdown {
  oldRating: number;
  newRating: number;
  delta: number;
  K: number;
  W: number;
  P: number;
  E: number;
  deadlineScore: number;
  updateScore: number;
  daysDelta: number;
  approvedExtensionDays: number;
  requiredUpdateDays: number;
  timelyUpdates: number;
  lateUpdates: number;
  missedUpdates: number;
  deliverablesCompletedRatio: number;
  formula: string;
}

export interface ScoreTransactionRecord {
  id: string;
  user_id: string;
  project_id: string;
  project_title: string;
  event_key: string;
  delta: number;
  previous_score: number;
  current_score: number;
  project_weight?: ProjectWeight;
  deadline_performance?: number; // 0-100%
  update_consistency?: number; // 0-100%
  calculation_breakdown?: RatingCalculationBreakdown;
  reason: string;
  created_at: string;
}

export interface ProjectRequestRecord {
  id: string;
  builder_id: string;
  client_id?: string;
  client_name: string;
  title: string;
  description: string;
  category?: string;
  budget: string;
  expected_deadline: string;
  features: string[];
  project_weight?: ProjectWeight;
  deliverables?: string[];
  attachments?: string[];
  additional_notes?: string;
  builder_response_note?: string;
  project_id?: string;
  received_at: string;
  updated_at?: string;
  status: 'pending' | 'accepted' | 'rejected' | 'clarification_requested' | 'cancelled';
}

export type BuildScoreLevel =
  | 'Grandmaster'
  | 'Master'
  | 'Proven'
  | 'Rising'
  | 'Needs Recovery';

export interface BuildScoreSummary {
  score: number;
  level: BuildScoreLevel;
  transactions: ScoreTransactionRecord[];
  trend: Array<{ label: string; score: number }>;
  averageDeadlinePerformance: number;
  averageUpdateConsistency: number;
  weightDistribution: Record<ProjectWeight, number>;
}

export type UserRole = 'builder' | 'client';

export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
export type AvailabilityStatus = 'Available' | 'Limited Availability' | 'Unavailable';
export type ClientType = 'Individual' | 'Startup' | 'Agency' | 'Enterprise';

export interface PortfolioProjectRecord {
  id: string;
  title: string;
  description: string;
  cover_image?: string;
  tech_stack: string[];
  category: string;
  live_url?: string;
  github_url?: string;
  completion_date: string;
  screenshots?: string[];
  is_verified_client_work: boolean; // true ONLY for verified closed BriefLoop projects
  verified_project_id?: string;
}

export interface BuilderServiceRecord {
  id: string;
  title: string;
  description: string;
  category: string;
  price_min?: number;
  price_max?: number;
  price_label?: string;
  delivery_days: number;
  technologies: string[];
}

export interface BuilderProfileRecord {
  user_id: string;
  full_name: string;
  avatar_url?: string;
  title: string;
  bio: string;
  location?: string;
  experience_level: ExperienceLevel;
  availability: AvailabilityStatus;
  member_since: string;
  published: boolean;
  primary_skills: string[];
  secondary_skills: string[];
  languages: string[];
  frameworks: string[];
  tools: string[];
  specializations: string[];
  preferred_categories: string[];
  preferred_workload?: string;
  portfolio: PortfolioProjectRecord[];
  services: BuilderServiceRecord[];
  build_rating: number;
  completed_projects: number;
  on_time_rate: number;
  update_consistency: number;
  weight_experience: Record<ProjectWeight, number>;
  last_active_at: string;
  updated_at: string;
}

export interface ClientProfileRecord {
  user_id: string;
  full_name: string;
  avatar_url?: string;
  company_name?: string;
  client_type: ClientType;
  bio: string;
  location?: string;
  website_url?: string;
  published: boolean;
  show_history_publicly: boolean;
  interested_categories: string[];
  preferred_technologies: string[];
  budget_range: string;
  preferred_duration: string;
  preferred_experience: ExperienceLevel | 'Any';
  updated_at: string;
}

export interface SavedBuilderRecord {
  id: string;
  client_id: string;
  builder_id: string;
  folder: string;
  note?: string;
  saved_at: string;
}

export type RatingFilterRange = 'all' | 'below_700' | '700_899' | '900_1099' | '1100_1299' | '1300_plus';

export type BuilderSortOption =
  | 'recommended'
  | 'recently_joined'
  | 'most_relevant'
  | 'highest_rating'
  | 'lowest_rating'
  | 'most_experienced'
  | 'recently_active'
  | 'price_low_high'
  | 'price_high_low';

export interface BuilderDiscoveryFilters {
  search: string;
  skills: string[];
  category: string;
  experience: string;
  ratingRange: RatingFilterRange;
  availability: string;
  maxBudget: number | null;
  location: string;
  sortBy: BuilderSortOption;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string; // lowercased
  password_hash: string;
  salt: string;
  role: UserRole;
  roles?: UserRole[];
  created_at: string;
}

export interface ProjectMemberRecord {
  id: string;
  project_id: string;
  user_id: string;
  role: UserRole;
  status: 'invited' | 'joined';
}

export interface InviteRecord {
  id: string;
  project_id: string;
  email: string;
  name: string;
  token_hash: string;
  status: 'pending' | 'used' | 'expired' | 'removed';
  expires_at: string;
  created_by: string;
  created_at: string;
}

export interface AuthSession {
  userId: string;
  role: UserRole;
  roles?: UserRole[];
  name: string;
  email: string;
  expiresAt: string;
}

export interface NotificationRecord {
  id: string;
  recipient_id: string;
  type: string;
  title: string;
  message: string;
  related_entity_type?: string;
  related_entity_id?: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface BuilderDiscoveryResult {
  results: BuilderProfileRecord[];
  recommended: BuilderProfileRecord[];
  recentlyJoined: BuilderProfileRecord[];
  emergingBuilders: BuilderProfileRecord[];
  exploreAll: BuilderProfileRecord[];
  availableSkills: string[];
  allMatchingCount?: number;
}

export interface ProjectBundle {
  project: ProjectRecord;
  requirements: RequirementRecord[];
  open_items: OpenItemRecord[];
  messages: MessageRecord[];
  brief_updates_proposed: BriefUpdateProposed[];
  brief_versions: BriefVersionSnapshot[];
  milestones: MilestoneRecord[];
  daily_updates: DailyUpdateRecord[];
  preview_versions?: PreviewVersionRecord[];
  feedback: FeedbackRecord[];
  activity_log: ActivityLogRecord[];
}

export interface MediaBlobRecord {
  id: string;
  project_id: string;
  mime_type: string;
  blob: Blob;
  created_at: string;
}

export interface BriefLoopApi {
  listProjects(): Promise<ProjectRecord[]>;
  listProjectBundles(): Promise<ProjectBundle[]>;
  getProject(id: string): Promise<ProjectBundle | null>;
  getProjectByToken(token: string): Promise<ProjectBundle | null>;
  createProject(input: {
    title: string;
    client_name: string;
    raw_message: string;
    override_type?: ProjectType;
    deadline_iso?: string;
  }): Promise<ProjectBundle>;
  deleteProject(id: string): Promise<void>;
  revokeAndRegenerateToken(projectId: string): Promise<string>;
  sendMessage(
    projectId: string,
    sender: 'builder' | 'client',
    text: string,
    questionKey?: string
  ): Promise<ProjectBundle>;
  retractAutoMessage(projectId: string, messageId: string): Promise<ProjectBundle>;
  editAutoMessage(projectId: string, messageId: string, text: string): Promise<ProjectBundle>;
  acceptBriefUpdate(projectId: string, proposalId: string): Promise<ProjectBundle>;
  rejectBriefUpdate(projectId: string, proposalId: string): Promise<ProjectBundle>;
  freezeBrief(projectId: string, overrideReason?: string): Promise<ProjectBundle>;
  addMilestone(projectId: string, title: string, category?: string): Promise<ProjectBundle>;
  renameMilestone(projectId: string, milestoneId: string, title: string): Promise<ProjectBundle>;
  deleteMilestone(projectId: string, milestoneId: string): Promise<ProjectBundle>;
  updateMilestoneStatus(
    projectId: string,
    milestoneId: string,
    status: MilestoneRecord['status']
  ): Promise<ProjectBundle>;
  reorderMilestones(projectId: string, orderedIds: string[]): Promise<ProjectBundle>;
  approveMilestone(projectId: string, milestoneId: string): Promise<ProjectBundle>;
  closeProject(projectId: string): Promise<ProjectBundle>;
  postDailyUpdate(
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
  ): Promise<ProjectBundle>;
  toggleOffDay(projectId: string, date: string): Promise<ProjectBundle>;
  reactToDailyUpdate(
    projectId: string,
    updateId: string,
    kind: 'looks_good' | 'suggest_change',
    comment?: string
  ): Promise<ProjectBundle>;
  getMediaUrl(mediaId: string): Promise<string | null>;
  submitFeedback(
    projectId: string,
    input: {
      target_type: 'update' | 'milestone' | 'preview' | 'brief';
      target_id: string;
      target_label: string;
      preview_version_id?: string;
      text: string;
    }
  ): Promise<ProjectBundle>;
  setPreviewUrl(projectId: string, url: string | null): Promise<ProjectBundle>;
  markPreviewVersion(projectId: string, note: string): Promise<ProjectBundle>;
  listPreviewVersions(projectId: string): Promise<PreviewVersionRecord[]>;
  getBuildScoreSummary(): Promise<BuildScoreSummary>;
  listProjectRequests(): Promise<ProjectRequestRecord[]>;
  acceptProjectRequest(requestId: string): Promise<ProjectBundle>;
  rejectProjectRequest(requestId: string): Promise<void>;
  toggleProjectPause(projectId: string): Promise<ProjectBundle>;
  decideChangeRequest(
    projectId: string,
    feedbackId: string,
    decision: 'accepted' | 'priced' | 'declined',
    priceAmount?: string
  ): Promise<ProjectBundle>;
  updateSettings(
    projectId: string,
    patch: Partial<Pick<ProjectRecord, 'deadline_iso' | 'reminder_time' | 'title'>>
  ): Promise<ProjectBundle>;
  loadSampleProject(): Promise<ProjectBundle>;
  resetDemoData(): Promise<void>;

  // Builder & Client Profile APIs
  getBuilderProfile(builderId: string): Promise<BuilderProfileRecord>;
  getMyBuilderProfile(): Promise<BuilderProfileRecord>;
  upsertBuilderProfile(
    userId: string,
    patch: Partial<BuilderProfileRecord>
  ): Promise<BuilderProfileRecord>;
  getClientProfile(clientId: string): Promise<ClientProfileRecord>;
  getMyClientProfile(): Promise<ClientProfileRecord>;
  upsertClientProfile(
    userId: string,
    patch: Partial<ClientProfileRecord>
  ): Promise<ClientProfileRecord>;

  // Fair Builder Discovery & Saved Builders
  discoverBuilders(
    filters: BuilderDiscoveryFilters,
    clientProfile?: ClientProfileRecord | null
  ): Promise<BuilderDiscoveryResult>;
  listSavedBuilders(
    clientId?: string
  ): Promise<Array<{ saved: SavedBuilderRecord; builder: BuilderProfileRecord }>>;
  saveBuilder(
    clientId: string,
    builderId: string,
    folder?: string,
    note?: string
  ): Promise<SavedBuilderRecord>;
  removeSavedBuilder(clientId: string, builderId: string): Promise<void>;
  updateSavedBuilderMeta(
    idOrBuilderId: string,
    patch: Partial<Pick<SavedBuilderRecord, 'folder' | 'note'>>
  ): Promise<void>;
  compareBuilders(builderIds: string[]): Promise<BuilderProfileRecord[]>;

  // Project Requests
  sendProjectRequest(input: {
    builder_id: string;
    client_id: string;
    client_name: string;
    title: string;
    description: string;
    category: string;
    budget: string;
    expected_deadline: string;
    project_weight: ProjectWeight;
    features: string[];
    deliverables?: string[];
    attachments?: string[];
    additional_notes?: string;
  }): Promise<ProjectRequestRecord>;
  listClientRequests(clientId?: string): Promise<ProjectRequestRecord[]>;
  respondToProjectRequest(
    requestId: string,
    action: 'accept' | 'reject' | 'clarify',
    note?: string
  ): Promise<{ request: ProjectRequestRecord; bundle?: ProjectBundle }>;
  cancelProjectRequest(requestId: string): Promise<ProjectRequestRecord>;

  // Notifications & Analytics
  listNotifications(): Promise<{ notifications: NotificationRecord[]; unreadCount: number }>;
  markNotificationRead(id: string): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
  getRatingAnalytics(): Promise<BuildScoreSummary & { formula?: string }>;
  getBuilderDashboard(): Promise<Record<string, unknown>>;
  getClientDashboard(): Promise<Record<string, unknown>>;
}
