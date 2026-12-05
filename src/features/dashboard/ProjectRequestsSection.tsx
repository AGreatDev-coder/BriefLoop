import React, { useState } from 'react';
import type { ProjectRequestRecord } from '../../api/types';
import { StampButton } from '../../components/PaperPrimitives';

interface ProjectRequestsSectionProps {
  requests: ProjectRequestRecord[];
  onAccept: (requestId: string) => Promise<void>;
  onReject: (requestId: string) => Promise<void>;
}

export const ProjectRequestsSection: React.FC<ProjectRequestsSectionProps> = ({
  requests,
  onAccept,
  onReject,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  const handleAccept = async (id: string) => {
    setBusyId(id);
    try {
      await onAccept(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    setBusyId(id);
    try {
      await onReject(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-4">
      <div>
        <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-sand-200/80">
          Incoming Pipeline
        </span>
        <h2 className="text-xl font-bold text-sand-50">
          Project Requests ({pendingRequests.length})
        </h2>
      </div>

      {pendingRequests.length === 0 ? (
        <div className="paper-sheet rounded-sm p-6 text-center text-sm text-cobalt-800/80">
          No pending project requests. Load the sample project to preview incoming client requests.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {pendingRequests.map((req) => {
            const isExpanded = expandedId === req.id;
            const isBusy = busyId === req.id;

            return (
              <article
                key={req.id}
                className="paper-sheet rounded-sm p-5 border border-cobalt-800/20 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 bg-terracotta-500/15 text-terracotta-700 border border-terracotta-500/40 rounded-sm font-bold">
                          New Request
                        </span>
                        {req.project_weight && (
                          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 bg-sand-200 text-cobalt-950 rounded-sm font-semibold">
                            Weight: {req.project_weight}
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-cobalt-950 mt-2">{req.title}</h3>
                      <p className="text-xs font-mono text-cobalt-800/80 mt-0.5">
                        Client: {req.client_name} · Received {req.received_at.slice(0, 10)}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-base font-mono font-bold text-cobalt-950">
                        {req.budget}
                      </div>
                      <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/70">
                        Due {req.expected_deadline.slice(0, 10)}
                      </div>
                    </div>
                  </div>

                  <p className="text-sm text-cobalt-950/85 mt-3 leading-relaxed">
                    {req.description}
                  </p>

                  {isExpanded && (
                    <div className="mt-4 p-3 bg-sand-100 border border-cobalt-800/15 rounded-sm">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/70 font-bold mb-2">
                        Required Features & Scope
                      </div>
                      <ul className="space-y-1.5 text-xs text-cobalt-950 list-disc pl-4">
                        {req.features.map((feat, idx) => (
                          <li key={idx}>{feat}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-cobalt-800/15">
                  <StampButton
                    variant="terracotta"
                    disabled={isBusy}
                    onClick={() => handleAccept(req.id)}
                  >
                    {isBusy ? 'Processing...' : 'Accept Request'}
                  </StampButton>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleReject(req.id)}
                    className="px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-terracotta-600/50 text-terracotta-700 hover:bg-terracotta-500/10 rounded-sm"
                  >
                    Reject Request
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : req.id)}
                    className="ml-auto px-2.5 py-1.5 text-xs font-mono uppercase tracking-wider text-cobalt-800 hover:text-cobalt-950"
                  >
                    {isExpanded ? 'Hide Details' : 'View Details'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
