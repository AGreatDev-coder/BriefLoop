import { httpAdapter } from './httpAdapter';
import { getApiBaseUrl } from './httpClient';
import { localAdapter } from './localAdapter';
import { BriefLoopApi } from './types';

export * from './types';

const mode = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_MODE || 'local';

export const isHttpApiMode = mode === 'http';
export const api: BriefLoopApi = isHttpApiMode ? httpAdapter : localAdapter;

export function subscribeCrossTabSync(onSync: (projectId?: string) => void): () => void {
  if (isHttpApiMode && typeof EventSource !== 'undefined') {
    const es = new EventSource(`${getApiBaseUrl()}/notifications/events`, {
      withCredentials: true,
    });
    const onProjectUpdated = (ev: MessageEvent) => {
      try {
        const parsed = JSON.parse(ev.data);
        onSync(parsed?.projectId);
      } catch {
        onSync();
      }
    };
    const onNotification = () => onSync();

    es.addEventListener('project_updated', onProjectUpdated);
    es.addEventListener('notification', onNotification);
    return () => {
      es.close();
    };
  }

  let bc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    bc = new BroadcastChannel('briefloop_sync');
    bc.onmessage = (ev) => {
      onSync(ev.data?.projectId);
    };
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key === 'briefloop_sync_ping' && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue);
        onSync(parsed.projectId);
      } catch {
        onSync();
      }
    }
  };

  window.addEventListener('storage', onStorage);
  return () => {
    if (bc) bc.close();
    window.removeEventListener('storage', onStorage);
  };
}
