import Dexie, { Table } from 'dexie';
import {
  InviteRecord,
  MediaBlobRecord,
  ProjectBundle,
  ProjectMemberRecord,
  UserRecord,
} from './types';

export class BriefLoopDB extends Dexie {
  bundles!: Table<ProjectBundle & { id: string }, string>;
  media!: Table<MediaBlobRecord, string>;
  users!: Table<UserRecord, string>;
  project_members!: Table<ProjectMemberRecord, string>;
  invites!: Table<InviteRecord, string>;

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
  }
}

export const db = new BriefLoopDB();
