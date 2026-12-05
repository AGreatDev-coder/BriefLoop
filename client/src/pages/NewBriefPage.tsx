import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { analyzeBrief, PROJECT_TYPE_LABELS, ProjectType } from '../engine/index';
import { SAMPLE_FIXTURES } from '../engine/fixtures';
import { useAppStore } from '../store/useAppStore';
import PullTabIndex from '../components/PullTabIndex';
import { StampButton } from '../components/PaperPrimitives';
import { ConfirmedGlyph, MissingPunchGlyph, WaxSealDot } from '../components/Glyphs';

const IntakeSchema = z.object({
  title: z.string().trim().min(3, 'Project title must be at least 3 characters.'),
  client_name: z.string().trim().min(2, 'Client name must be at least 2 characters.'),
  raw_message: z.string().trim().min(12, 'Paste at least 12 characters of the client message.'),
  deadline_iso: z.string().min(4, 'Pick a target deadline date.'),
});

export default function NewBriefPage() {
  const navigate = useNavigate();
  const createProject = useAppStore((s) => s.createProject);

  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [rawMessage, setRawMessage] = useState('');
  const [overrideType, setOverrideType] = useState<ProjectType | ''>('');
  const [deadlineIso, setDeadlineIso] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const preview = useMemo(
    () => (rawMessage.trim().length > 5 ? analyzeBrief(rawMessage, overrideType || undefined) : null),
    [rawMessage, overrideType]
  );

  const handleSample = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const f = SAMPLE_FIXTURES.find((x) => x.id === e.target.value);
    if (!f) return;
    setRawMessage(f.text);
    if (!title) setTitle(f.label.replace(/\s*\([^)]*\)/, ''));
    if (!clientName) setClientName('Sample Client');
    setOverrideType('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = IntakeSchema.safeParse({
      title,
      client_name: clientName,
      raw_message: rawMessage,
      deadline_iso: deadlineIso,
    });

    if (!parsed.success) {
      const nextErr: Record<string, string> = {};
      parsed.error.issues.forEach((iss) => {
        const key = String(iss.path[0] || 'form');
        nextErr[key] = iss.message;
      });
      setErrors(nextErr);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const bundle = await createProject({
        title: parsed.data.title,
        client_name: parsed.data.client_name,
        raw_message: parsed.data.raw_message,
        override_type: overrideType || undefined,
        deadline_iso: parsed.data.deadline_iso,
      });
      navigate(`/app/p/${bundle.project.id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="on-cobalt min-h-screen bg-cobalt-800 texture-felt text-sand-100 pb-24 px-5 sm:px-10 lg:px-16 pt-8">
      <PullTabIndex />

      <div className="flex items-center justify-between border-b border-cobalt-400/40 pb-4">
        <button
          type="button"
          onClick={() => navigate('/app')}
          className="font-mono text-xs uppercase tracking-[0.18em] text-sand-100 hover:text-terracotta-300 cursor-pointer"
        >
          &larr; Back to Projects Desk
        </button>
        <span className="inline-flex items-center gap-2 font-mono text-xs text-terracotta-300">
          <WaxSealDot variant="terracotta" /> New Brief Intake
        </span>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 paper-sheet p-6 sm:p-8">
          <div className="tape-strip -top-3 left-8 -rotate-2" />
          <h1 className="font-display text-3xl sm:text-4xl font-black text-cobalt-800">
            Paste Client Message
          </h1>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="intake-title" className="block font-mono text-[11px] uppercase mb-1 text-cobalt-800">
                Project Title
              </label>
              <input
                id="intake-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. KalaVastra Clothing Store"
                className="w-full border-2 border-cobalt-800 bg-sand-50 px-3 py-2 text-sm text-cobalt-800"
              />
              {errors.title && (
                <p className="mt-1 font-mono text-[11px] text-terracotta-700 underline">{errors.title}</p>
              )}
            </div>

            <div>
              <label htmlFor="intake-client" className="block font-mono text-[11px] uppercase mb-1 text-cobalt-800">
                Client Name
              </label>
              <input
                id="intake-client"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Rohan Mehra"
                className="w-full border-2 border-cobalt-800 bg-sand-50 px-3 py-2 text-sm text-cobalt-800"
              />
              {errors.client_name && (
                <p className="mt-1 font-mono text-[11px] text-terracotta-700 underline">{errors.client_name}</p>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label htmlFor="intake-msg" className="font-mono text-[11px] uppercase text-cobalt-800">
                Raw WhatsApp / Email / Hinglish Transcript
              </label>
              <select
                aria-label="Try a sample request"
                onChange={handleSample}
                defaultValue=""
                className="font-mono text-[11px] bg-sand-200 border border-cobalt-800 px-2 py-1 text-cobalt-800"
              >
                <option value="" disabled>
                  Fill from 20 sample requests...
                </option>
                {SAMPLE_FIXTURES.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              id="intake-msg"
              rows={5}
              value={rawMessage}
              onChange={(e) => setRawMessage(e.target.value)}
              placeholder="Paste raw message here..."
              className="w-full border-2 border-cobalt-800 bg-sand-50 p-3 text-sm leading-relaxed text-cobalt-800"
            />
            {errors.raw_message && (
              <p className="mt-1 font-mono text-[11px] text-terracotta-700 underline">{errors.raw_message}</p>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="intake-type" className="block font-mono text-[11px] uppercase mb-1 text-cobalt-800">
                Project Type (auto-detected)
              </label>
              <select
                id="intake-type"
                value={overrideType || preview?.projectType || ''}
                onChange={(e) => setOverrideType(e.target.value as ProjectType)}
                className="w-full border-2 border-cobalt-800 bg-sand-200 px-3 py-2 font-mono text-xs text-cobalt-800"
              >
                <option value="">Auto-detect</option>
                {Object.entries(PROJECT_TYPE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="intake-deadline" className="block font-mono text-[11px] uppercase mb-1 text-cobalt-800">
                Target Deadline
              </label>
              <input
                id="intake-deadline"
                type="date"
                value={deadlineIso}
                onChange={(e) => setDeadlineIso(e.target.value)}
                className="w-full border-2 border-cobalt-800 bg-sand-200 px-3 py-2 font-mono text-xs text-cobalt-800"
              />
            </div>
          </div>

          <div className="mt-6 flex items-center gap-4">
            <StampButton type="submit" variant="terracotta" disabled={submitting}>
              {submitting ? 'Extracting...' : 'Extract & Open Workspace →'}
            </StampButton>
          </div>
        </form>

        <aside className="lg:col-span-5 paper-sheet p-6 rotate-[0.8deg]">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700">
            Live Pre-Flight Check
          </p>
          {!preview ? (
            <p className="mt-3 text-sm text-cobalt-800 italic">
              Start typing or pick a sample request to preview Confirmed / Missing items and clarity
              score.
            </p>
          ) : (
            <div className="mt-3 space-y-4">
              <div className="flex items-center justify-between border-b border-sand-400 pb-2">
                <span className="font-display text-xl font-bold text-cobalt-800">
                  {preview.typeLabel}
                </span>
                <span className="bg-cobalt-600 text-sand-50 font-mono text-sm px-2.5 py-1">
                  {preview.clarityScore}%
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <ConfirmedGlyph
                  label={`Confirmed (${preview.requirements.filter((r) => r.tag === 'confirmed').length})`}
                />
                <MissingPunchGlyph
                  label={`Missing (${preview.requirements.filter((r) => r.tag === 'missing').length})`}
                  size={15}
                  className="!text-terracotta-700"
                />
              </div>

              {preview.redFlags.length > 0 && (
                <div className="bg-sand-200 border border-terracotta-500 p-2.5 text-xs text-cobalt-800">
                  <span className="font-mono text-[10px] uppercase font-bold block text-terracotta-700">
                    Red flags detected:
                  </span>
                  {preview.redFlags.map((rf) => rf.word).join(', ')}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
