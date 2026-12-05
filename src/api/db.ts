import Dexie, { Table } from 'dexie';
import { MediaBlobRecord, ProjectBundle } from './types';

export class BriefLoopDB extends Dexie {
  bundles!: Table<ProjectBundle & { id: string }, string>;
  media!: Table<MediaBlobRecord, string>;

  constructor() {
    super('BriefLoopDB');
    this.version(1).stores({
      bundles: 'id, project.client_token_hash, project.updated_at',
      media: 'id, project_id',
    });
  }
}

export const db = new BriefLoopDB();
