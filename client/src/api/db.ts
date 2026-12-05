import Dexie, { Table } from 'dexie';
import {
  BuilderProfileRecord,
  ClientProfileRecord,
  InviteRecord,
  MediaBlobRecord,
  ProjectBundle,
  ProjectMemberRecord,
  ProjectRequestRecord,
  SavedBuilderRecord,
  ScoreTransactionRecord,
  UserRecord,
} from './types';

export class BriefLoopDB extends Dexie {
  bundles!: Table<ProjectBundle & { id: string }, string>;
  media!: Table<MediaBlobRecord, string>;
  users!: Table<UserRecord, string>;
  project_members!: Table<ProjectMemberRecord, string>;
  invites!: Table<InviteRecord, string>;
  score_transactions!: Table<ScoreTransactionRecord, string>;
  project_requests!: Table<ProjectRequestRecord, string>;
  builder_profiles!: Table<BuilderProfileRecord, string>;
  client_profiles!: Table<ClientProfileRecord, string>;
  saved_builders!: Table<SavedBuilderRecord, string>;

  constructor() {
    super('BriefLoopDB');
    this.version(1).stores({
      bundles: 'id, project.client_token_hash, project.updated_at',
      media: 'id, project_id',
    });
    this.version(2).stores({
      bundles: 'id, project.client_token_hash, project.updated_at, project.builder_id',
      media: 'id, project_id',
      users: 'id, &email, role',
      project_members: 'id, project_id, user_id, [project_id+user_id]',
      invites: 'id, project_id, email, token_hash, status',
    });
    this.version(3).stores({
      bundles: 'id, project.client_token_hash, project.updated_at, project.builder_id',
      media: 'id, project_id',
      users: 'id, &email, role',
      project_members: 'id, project_id, user_id, [project_id+user_id]',
      invites: 'id, project_id, email, token_hash, status',
      score_transactions: 'id, user_id, project_id, &event_key, created_at',
      project_requests: 'id, builder_id, status, received_at',
    });
    this.version(4).stores({
      bundles: 'id, project.client_token_hash, project.updated_at, project.builder_id',
      media: 'id, project_id',
      users: 'id, &email, role',
      project_members: 'id, project_id, user_id, [project_id+user_id]',
      invites: 'id, project_id, email, token_hash, status',
      score_transactions: 'id, user_id, project_id, &event_key, created_at',
      project_requests: 'id, builder_id, client_id, status, received_at',
      builder_profiles: 'user_id, published, availability, experience_level, build_rating, updated_at',
      client_profiles: 'user_id, published, updated_at',
      saved_builders: 'id, client_id, builder_id, &[client_id+builder_id], saved_at',
    });
  }
}

export const db = new BriefLoopDB();
