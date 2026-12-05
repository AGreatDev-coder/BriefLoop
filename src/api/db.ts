import Dexie, { Table } from 'dexie';
import {
  InviteRecord,
  MediaBlobRecord,
  ProjectBundle,
  ProjectMemberRecord,
  ProjectRequestRecord,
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
  }
}

export const db = new BriefLoopDB();
