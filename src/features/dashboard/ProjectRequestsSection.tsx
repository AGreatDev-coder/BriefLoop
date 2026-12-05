import React, { useState } from 'react';
import type { ProjectRequestRecord } from '../../api/types';
import { StampButton } from '../../components/PaperPrimitives';

interface ProjectRequestsSectionProps {
  requests: ProjectRequestRecord[];
  onAccept: (requestId: string) => Promise<void>;
  onReject: (requestId: string) => Promise<void>;
  onClarify?: (requestId: string, note: string) => Promise<void>;
}

export const ProjectRequestsSection: React.FC<ProjectRequestsSectionProps> = ({
  requests,
  onAccept,
  onReject,
  onClarify,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [clarifyId, setClarifyId] = useState<string | null>(null);
  const [clarifyNote, setClarifyNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const openRequests = requests.filter(
    (r) => r.status === 'pending' || r.status === 'clarification_requested'
  );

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

  const handleClarifySubmit = async (id: string) => {
    if (!onClarify) return;
    setBusyId(id);
    try {
      await onClarify(id, clarifyNote);
      setClarifyId(null);
      setClarifyNote('');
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
          Project Requests ({openRequests.length})
        </h2>
      </div>

      {openRequests.length === 0 ? (
        <div className="paper-sheet rounded-sm p-6 text-center text-sm text-cobalt-800/80">
          No pending project requests. Load the sample project or publish your Builder Profile to receive client requests.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {openRequests.map((req) => {
            const isExpanded = expandedId === req.id;
            const isBusy = busyId === req.id;
            const isClarifying = clarifyId === req.id;

            return (
              <article
                key={req.id}
                className="paper-sheet rounded-sm p-5 border border-cobalt-800/20 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 border rounded-sm font-bold ${
                            req.status === 'clarification_requested'
                              ? 'bg-cobalt-800/10 text-cobalt-950 border-cobalt-800/40'
                              : 'bg-terracotta-500/15 text-terracotta-700 border-terracotta-500/40'
                          }`}
                        >
                          {req.status === 'clarification_requested'
                            ? 'Clarification Requested'
                            : 'New Request'}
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
                    <div className="mt-4 p-3 bg-sand-100 border border-cobalt-800/15 rounded-sm space-y-2">
                      {req.features.length > 0 && (
                        <div>
                          <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/70 font-bold mb-1">
                            Required Skills & Features
                          </div>
                          <ul className="space-y-1 text-xs text-cobalt-950 list-disc pl-4">
                            {req.features.map((feat, idx) => (
                              <li key={idx}>{feat}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {req.deliverables && req.deliverables.length > 0 && (
                        <div>
                          <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/70 font-bold mb-1">
                            Deliverables
                          </div>
                          <ul className="space-y-1 text-xs text-cobalt-950 list-disc pl-4">
                            {req.deliverables.map((d, idx) => (
                              <li key={idx}>{d}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {req.additional_notes && (
                        <div className="text-xs text-cobalt-800">
                          <strong>Notes:</strong> {req.additional_notes}
                        </div>
                      )}
                    </div>
                  )}

                  {isClarifying && (
                    <div className="mt-3 p-3 bg-sand-100 border border-cobalt-800/20 space-y-2">
                      <textarea
                        rows={2}
                        value={clarifyNote}
                        onChange={(e) => setClarifyNote(e.target.value)}
                        placeholder="Ask the client for any missing details..."
                        className="w-full px-2.5 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setClarifyId(null)}
                          className="text-xs font-mono uppercase text-cobalt-800 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleClarifySubmit(req.id)}
                          className="px-3 py-1 text-xs font-mono uppercase bg-cobalt-800 text-sand-50 cursor-pointer"
                        >
                          Send Clarification Request
                        </button>
                      </div>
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

                  {onClarify && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setClarifyId(isClarifying ? null : req.id)}
                      className="px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-cobalt-800/40 text-cobalt-950 hover:bg-sand-200 rounded-sm cursor-pointer"
                    >
                      Ask Clarification
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleReject(req.id)}
                    className="px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-terracotta-600/50 text-terracotta-700 hover:bg-terracotta-500/10 rounded-sm cursor-pointer"
                  >
                    Reject
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : req.id)}
                    className="ml-auto px-2.5 py-1.5 text-xs font-mono uppercase tracking-wider text-cobalt-800 hover:text-cobalt-950 cursor-pointer"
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
