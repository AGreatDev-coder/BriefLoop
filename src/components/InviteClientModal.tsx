import React, { useEffect, useState } from 'react';
import { authApi } from '../api/auth';

interface Props {
  projectId: string;
  projectTitle: string;
  defaultClientName: string;
  open: boolean;
  onClose: () => void;
}

export default function InviteClientModal({
  projectId,
  projectTitle,
  defaultClientName,
  open,
  onClose,
}: Props) {
  const [name, setName] = useState(defaultClientName);
  const [email, setEmail] = useState('');
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [members, setMembers] = useState<
    Array<{ id: string; name: string; email: string; status: string; userId?: string }>
  >([]);

  const refreshList = async () => {
    const list = await authApi.listInvites(projectId);
    setMembers(list);
  };

  useEffect(() => {
    if (open) {
      refreshList();
    }
  }, [open, projectId]);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const { token } = await authApi.createInvite({
        projectId,
        clientName: name,
        clientEmail: email,
      });
      const url = `${window.location.origin}/invite/${token}`;
      setInviteUrl(url);
      setEmail('');
      await refreshList();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not create invite.');
    }
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const mailtoHref = inviteUrl
    ? `mailto:?subject=${encodeURIComponent(`Join "${projectTitle}" on BriefLoop`)}&body=${encodeURIComponent(
        `Hi ${name},\n\nI set up our project "${projectTitle}" on BriefLoop. Open this link once to set your password and review the brief:\n\n${inviteUrl}\n`
      )}`
    : '#';

  return (
    <div className="fixed inset-0 z-50 bg-cobalt-950/60 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Invite client"
        className="w-full max-w-lg bg-sand-50 text-cobalt-800 border-2 border-cobalt-800 shadow-paper-lg p-6 space-y-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-sand-400 pb-3">
          <h2 className="font-display text-2xl font-bold text-cobalt-800">Invite client</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3 border border-cobalt-800 text-[14px] cursor-pointer"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label htmlFor="ic-name" className="block text-[14px] font-semibold mb-1">
              Client name
            </label>
            <input
              id="ic-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[42px] border-2 border-cobalt-800 bg-sand-100 px-3 text-[15px]"
            />
          </div>
          <div>
            <label htmlFor="ic-email" className="block text-[14px] font-semibold mb-1">
              Client email
            </label>
            <input
              id="ic-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@example.com"
              className="w-full min-h-[42px] border-2 border-cobalt-800 bg-sand-100 px-3 text-[15px]"
            />
          </div>
          {error && <p className="text-[14px] text-terracotta-700">{error}</p>}
          <button
            type="submit"
            className="min-h-[42px] px-5 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-[14px] font-medium hover:bg-terracotta-700 cursor-pointer"
          >
            Create invite
          </button>
        </form>

        {inviteUrl && (
          <div className="bg-sand-100 border-2 border-cobalt-600 p-4 space-y-3">
            <input
              readOnly
              value={inviteUrl}
              aria-label="Invite link"
              className="w-full min-h-[40px] border border-cobalt-800 bg-sand-50 px-3 font-mono text-[13px]"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[40px] px-4 bg-cobalt-600 text-sand-50 text-[14px] cursor-pointer"
              >
                {copied ? 'Copied' : 'Copy link'}
              </button>
              <a
                href={mailtoHref}
                className="min-h-[40px] inline-flex items-center px-4 border-2 border-cobalt-800 text-cobalt-800 text-[14px]"
              >
                Open email draft
              </a>
            </div>
            <p className="text-[13px] text-cobalt-800/80">
              Send this link to your client. It works once to set their password.
            </p>
          </div>
        )}

        {members.length > 0 && (
          <div className="pt-3 border-t border-sand-400 space-y-2">
            <h3 className="text-[14px] font-semibold">Client access</h3>
            <ul className="space-y-2">
              {members.map((m) => (
                <li
                  key={m.id}
                  className="bg-sand-100 border border-sand-400 p-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-[15px] font-medium">
                      {m.name} ({m.email})
                    </p>
                    <p className="text-[13px] text-cobalt-600 capitalize">{m.status}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await authApi.removeClientAccess(projectId, m.userId || m.email);
                      await refreshList();
                    }}
                    className="min-h-[40px] px-3 border border-terracotta-600 text-terracotta-700 text-[13px] hover:bg-terracotta-600 hover:text-sand-50 cursor-pointer"
                  >
                    Remove access
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
