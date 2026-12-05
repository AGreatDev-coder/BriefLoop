import React, { useState } from 'react';
import { ProjectBundle } from '../../api';
import { useAppStore } from '../../store/useAppStore';
import { ConfirmedGlyph, MissingPunchGlyph, TallyPriority, WaxSealDot } from '../../components/Glyphs';
import { StampButton } from '../../components/PaperPrimitives';

interface Props {
  bundle: ProjectBundle;
  isClient: boolean;
}

export default function ChatTab({ bundle, isClient }: Props) {
  const {
    sendMessage,
    acceptBriefUpdate,
    rejectBriefUpdate,
    retractAutoMessage,
    editAutoMessage,
  } = useAppStore();

  const [draft, setDraft] = useState('');
  const [editingAutoId, setEditingAutoId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const { project, open_items, messages, brief_updates_proposed } = bundle;
  const senderRole = isClient ? 'client' : 'builder';
  const pendingProposals = brief_updates_proposed.filter((p) => p.status === 'pending');

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const text = draft;
    setDraft('');
    await sendMessage(project.id, senderRole, text);
  };

  const handleAskOpenItem = async (question: string) => {
    await sendMessage(project.id, 'builder', question);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-4 paper-sheet p-5">
        <div className="flex items-center justify-between border-b border-sand-400 pb-2">
          <span className="font-mono text-xs uppercase tracking-[0.14em] font-medium text-cobalt-800">
            Pinned Open Items
          </span>
          <span className="font-mono text-xs text-terracotta-700">
            {open_items.filter((o) => o.resolved).length}/{open_items.length}
          </span>
        </div>

        {open_items.length === 0 ? (
          <p className="mt-4 text-sm text-cobalt-800">All checklist items resolved!</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {open_items.map((item) => (
              <li
                key={item.id}
                className={`p-3 border ${
                  item.resolved
                    ? 'bg-sand-200 border-cobalt-600'
                    : 'bg-sand-50 border-sand-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  {item.resolved ? (
                    <ConfirmedGlyph label="Resolved" />
                  ) : (
                    <MissingPunchGlyph label="Open" size={14} className="!text-terracotta-700" />
                  )}
                  <TallyPriority
                    level={item.priority === 'critical' ? 3 : item.priority === 'important' ? 2 : 1}
                  />
                </div>
                <p className="mt-1.5 font-semibold text-sm text-cobalt-800">{item.title}</p>
                {!item.resolved && !isClient && (
                  <button
                    type="button"
                    onClick={() => handleAskOpenItem(item.question)}
                    className="mt-2 w-full text-left font-mono text-[10px] uppercase tracking-[0.12em] bg-cobalt-600 text-sand-50 px-2.5 py-1.5 hover:bg-cobalt-800 cursor-pointer"
                  >
                    Ask in chat &rarr;
                  </button>
                )}
                {item.answer_quote && (
                  <p className="mt-1 text-xs italic text-cobalt-800">
                    &ldquo;{item.answer_quote}&rdquo;
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="lg:col-span-8 space-y-5">
        {!isClient && pendingProposals.length > 0 && (
          <div className="space-y-3">
            {pendingProposals.map((prop) => (
              <div
                key={prop.id}
                className="bg-sand-100 text-cobalt-800 border-2 border-terracotta-500 p-4 shadow-paper flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-bold block text-terracotta-700">
                    Brief Update Proposed · {prop.title}
                  </span>
                  <p className="mt-1 text-sm italic">&ldquo;{prop.quote}&rdquo;</p>
                </div>
                <div className="flex gap-2">
                  <StampButton
                    variant="cobalt"
                    onClick={() => acceptBriefUpdate(project.id, prop.id)}
                    className="text-[11px]"
                  >
                    Accept Quote
                  </StampButton>
                  <StampButton
                    variant="terracotta"
                    onClick={() => rejectBriefUpdate(project.id, prop.id)}
                    className="text-[11px]"
                  >
                    Reject
                  </StampButton>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="bg-cobalt-950 text-sand-100 border-2 border-cobalt-950 shadow-paper p-5">
          <div className="flex items-center justify-between border-b border-cobalt-400/40 pb-3">
            <div className="flex items-center gap-2">
              <WaxSealDot variant="terracotta" />
              <span className="font-mono text-xs uppercase tracking-[0.16em]">
                Two-Way Chat · Viewing as {isClient ? 'Client' : 'Builder'}
              </span>
            </div>
            <span className="font-mono text-[10px] text-sand-200">Cross-tab live sync active</span>
          </div>

          <div className="mt-4 space-y-3 max-h-[380px] overflow-y-auto pr-1">
            {messages.map((m) => {
              if (m.retracted) return null;
              if (m.sender === 'system') {
                return (
                  <div
                    key={m.id}
                    className="bg-sand-100 text-cobalt-800 border-2 border-dashed border-terracotta-500 px-3.5 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      {m.is_auto && (
                        <span className="bg-terracotta-600 text-sand-50 font-mono text-[9px] uppercase px-1.5 py-0.5 font-bold">
                          AUTO
                        </span>
                      )}
                      {editingAutoId === m.id ? (
                        <div className="flex-1 flex gap-2">
                          <input
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            className="flex-1 bg-sand-50 border border-cobalt-800 px-2 py-1 text-xs text-cobalt-800"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await editAutoMessage(project.id, m.id, editingText);
                              setEditingAutoId(null);
                            }}
                            className="font-mono text-[10px] uppercase bg-cobalt-600 text-sand-50 px-2 cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <span>{m.text}</span>
                      )}
                    </div>
                    {m.is_auto && !isClient && editingAutoId !== m.id && (
                      <div className="mt-1 flex gap-3 font-mono text-[10px] text-terracotta-700">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAutoId(m.id);
                            setEditingText(m.text);
                          }}
                          className="underline hover:text-cobalt-800 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => retractAutoMessage(project.id, m.id)}
                          className="underline hover:text-cobalt-800 cursor-pointer"
                        >
                          Retract
                        </button>
                      </div>
                    )}
                  </div>
                );
              }

              // Client = sand-200 with cobalt-800 text; Builder = cobalt-600 with sand-50 text
              const isBuilderMsg = m.sender === 'builder';
              return (
                <div
                  key={m.id}
                  className={`p-3.5 text-sm ${
                    isBuilderMsg
                      ? 'bg-cobalt-600 text-sand-50 border border-cobalt-400 ml-8'
                      : 'bg-sand-200 text-cobalt-800 mr-8 shadow-paper-sm border border-sand-400'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase opacity-80 mb-1">
                    <span>{m.sender}</span>
                    <span>
                      {new Date(m.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p>{m.text}</p>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleSend} className="mt-4 pt-3 border-t border-cobalt-400/40 flex gap-3">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                isClient
                  ? 'Reply to open questions or ask about the brief...'
                  : 'Message client...'
              }
              className="flex-1 bg-cobalt-800 border border-cobalt-400 px-3 py-2 text-sm text-sand-100 placeholder:text-sand-200/70"
            />
            <StampButton type="submit" variant="terracotta">
              Send
            </StampButton>
          </form>
        </div>
      </div>
    </div>
  );
}
