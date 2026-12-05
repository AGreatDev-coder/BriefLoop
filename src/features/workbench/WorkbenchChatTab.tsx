import React, { useEffect, useRef, useState } from 'react';
import { ProjectBundle } from '../../api';
import { useAppStore } from '../../store/useAppStore';

interface Props {
  bundle: ProjectBundle;
  prefillText: string;
  onClearPrefill: () => void;
}

export default function WorkbenchChatTab({ bundle, prefillText, onClearPrefill }: Props) {
  const {
    sendMessage,
    acceptBriefUpdate,
    rejectBriefUpdate,
    retractAutoMessage,
    editAutoMessage,
  } = useAppStore();

  const [draft, setDraft] = useState('');
  const [showAllQuestions, setShowAllQuestions] = useState(false);
  const [editingAutoId, setEditingAutoId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  const { project, open_items, messages, brief_updates_proposed } = bundle;
  const unresolvedItems = open_items.filter((o) => !o.resolved);
  const visibleQuestions = showAllQuestions ? unresolvedItems : unresolvedItems.slice(0, 3);
  const pendingProposals = brief_updates_proposed.filter((p) => p.status === 'pending');

  useEffect(() => {
    if (prefillText) {
      setDraft(prefillText);
      onClearPrefill();
    }
  }, [prefillText, onClearPrefill]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, pendingProposals.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const text = draft;
    setDraft('');
    await sendMessage(project.id, 'builder', text);
  };

  const userMessages = messages.filter((m) => !m.retracted && m.sender !== 'system');

  return (
    <div className="bg-sand-50 border border-sand-400 shadow-paper flex flex-col h-[calc(100vh-290px)] min-h-[480px]">
      {/* Scrollable messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
        {userMessages.length === 0 && messages.length <= 1 ? (
          <div className="h-full flex items-center justify-center text-center p-6">
            <p className="text-[16px] text-cobalt-800">
              No messages yet. Pick a question below to start.
            </p>
          </div>
        ) : (
          messages.map((m) => {
            if (m.retracted) return null;
            if (m.sender === 'system') {
              return (
                <div
                  key={m.id}
                  className="bg-sand-100 border border-dashed border-terracotta-500 px-4 py-2.5 text-[14px] text-cobalt-800"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {m.is_auto && (
                      <span className="bg-terracotta-600 text-sand-50 text-[13px] font-medium px-2 py-0.5">
                        Auto
                      </span>
                    )}
                    {editingAutoId === m.id ? (
                      <div className="flex-1 flex gap-2">
                        <input
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="flex-1 min-h-[40px] border border-cobalt-800 bg-sand-50 px-3 text-[14px]"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await editAutoMessage(project.id, m.id, editingText);
                            setEditingAutoId(null);
                          }}
                          className="min-h-[40px] px-3 bg-cobalt-600 text-sand-50 text-[14px] cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <span>{m.text}</span>
                    )}
                  </div>
                  {m.is_auto && editingAutoId !== m.id && (
                    <div className="mt-2 flex gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAutoId(m.id);
                          setEditingText(m.text);
                        }}
                        className="min-h-[40px] px-3 border border-cobalt-800 text-[14px] text-cobalt-800 cursor-pointer"
                      >
                        Edit reply
                      </button>
                      <button
                        type="button"
                        onClick={() => retractAutoMessage(project.id, m.id)}
                        className="min-h-[40px] px-3 border border-terracotta-600 text-[14px] text-terracotta-700 cursor-pointer"
                      >
                        Remove reply
                      </button>
                    </div>
                  )}
                </div>
              );
            }

            const isBuilder = m.sender === 'builder';
            return (
              <div key={m.id} className={`flex ${isBuilder ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] p-3.5 text-[16px] ${
                    isBuilder
                      ? 'bg-cobalt-600 text-sand-50'
                      : 'bg-sand-200 text-cobalt-800 border border-sand-400'
                  }`}
                >
                  <p className="leading-snug">{m.text}</p>
                  <p
                    className={`mt-1.5 text-[13px] ${
                      isBuilder ? 'text-sand-200' : 'text-cobalt-800/80'
                    }`}
                  >
                    {isBuilder ? 'You' : project.client_name} ·{' '}
                    {new Date(m.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
            );
          })
        )}

        {/* Proposed brief updates from client answers */}
        {pendingProposals.map((prop) => (
          <div
            key={prop.id}
            className="bg-sand-100 border-2 border-terracotta-500 p-4 space-y-3"
          >
            <div>
              <p className="text-[14px] font-semibold text-terracotta-700">
                Add this to the brief?
              </p>
              <p className="mt-1 text-[16px] text-cobalt-800">
                &ldquo;{prop.quote}&rdquo; ({prop.title})
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => acceptBriefUpdate(project.id, prop.id)}
                className="min-h-[40px] px-4 bg-terracotta-600 text-sand-50 text-[14px] font-medium cursor-pointer"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => rejectBriefUpdate(project.id, prop.id)}
                className="min-h-[40px] px-4 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium cursor-pointer"
              >
                Ignore
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Bottom fixed area: Questions to ask chips + Input */}
      <div className="border-t border-sand-400 bg-sand-100 p-4 space-y-3">
        {unresolvedItems.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-semibold text-cobalt-800">
                Questions to ask
              </span>
              {unresolvedItems.length > 3 && (
                <button
                  type="button"
                  onClick={() => setShowAllQuestions((s) => !s)}
                  className="text-[14px] text-cobalt-600 font-medium cursor-pointer"
                >
                  {showAllQuestions ? 'Show fewer' : `Show all ${unresolvedItems.length}`}
                </button>
              )}
            </div>
            <div className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto no-scrollbar pb-1">
              {visibleQuestions.map((q) => {
                const isMust = q.priority === 'critical';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setDraft(q.question)}
                    className={`shrink-0 min-h-[40px] px-3 py-1.5 text-left text-[14px] border cursor-pointer transition-colors ${
                      isMust
                        ? 'bg-sand-50 border-terracotta-500 text-cobalt-800 hover:bg-terracotta-600 hover:text-sand-50'
                        : 'bg-sand-50 border-cobalt-600 text-cobalt-800 hover:bg-cobalt-600 hover:text-sand-50'
                    }`}
                  >
                    <span
                      className={`mr-1.5 font-semibold ${
                        isMust ? 'text-terracotta-700' : 'text-cobalt-600'
                      }`}
                    >
                      {isMust ? 'Must answer:' : 'Good to know:'}
                    </span>
                    {q.question}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleSend} className="flex gap-3">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a message to your client..."
            aria-label="Message to client"
            className="flex-1 min-h-[44px] border-2 border-cobalt-800 bg-sand-50 px-3.5 text-[16px] text-cobalt-800"
          />
          <button
            type="submit"
            className="min-h-[44px] px-5 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-[15px] font-medium hover:bg-terracotta-700 cursor-pointer"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
