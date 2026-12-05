import React, { useState } from 'react';
import { addDays, format } from 'date-fns';
import {
  sendProjectRequestToBuilder,
  STANDARD_CATEGORIES,
  STANDARD_SKILLS,
} from '../../api/marketplace';
import type { BuilderProfileRecord, ProjectWeight } from '../../api/types';
import { useAppStore } from '../../store/useAppStore';
import { StampButton } from '../../components/PaperPrimitives';

interface SendRequestModalProps {
  builder: BuilderProfileRecord | null;
  onClose: () => void;
  onSuccess?: () => void;
}

export const SendRequestModal: React.FC<SendRequestModalProps> = ({
  builder,
  onClose,
  onSuccess,
}) => {
  const { session } = useAppStore();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(STANDARD_CATEGORIES[0]);
  const [budget, setBudget] = useState('₹25,000');
  const [expectedDeadline, setExpectedDeadline] = useState(
    format(addDays(new Date(), 14), 'yyyy-MM-dd')
  );
  const [projectWeight, setProjectWeight] = useState<ProjectWeight>('Medium');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState('');
  const [deliverablesText, setDeliverablesText] = useState('');
  const [attachmentsText, setAttachmentsText] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!builder) return null;

  const toggleSkill = (skill: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const addCustomSkill = () => {
    const clean = customSkill.trim();
    if (!clean) return;
    if (!selectedSkills.includes(clean)) {
      setSelectedSkills((prev) => [...prev, clean]);
    }
    setCustomSkill('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) {
      setError('Please sign in to send a project request.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await sendProjectRequestToBuilder({
        builder_id: builder.user_id,
        client_id: session.userId,
        client_name: session.name,
        title,
        description,
        category,
        budget,
        expected_deadline: expectedDeadline,
        project_weight: projectWeight,
        features: selectedSkills,
        deliverables: deliverablesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        attachments: attachmentsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        additional_notes: additionalNotes,
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-cobalt-950/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-request-title"
    >
      <div className="paper-sheet w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-sm p-6 border-2 border-cobalt-950">
        <div className="flex items-start justify-between gap-4 border-b border-cobalt-800/20 pb-4 mb-5">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-terracotta-700 font-bold">
              Project Request
            </div>
            <h2 id="send-request-title" className="font-display text-2xl font-bold text-cobalt-950 mt-1">
              Send Request to {builder.full_name}
            </h2>
            <p className="text-xs font-mono text-cobalt-800/75 mt-0.5">
              {builder.title} · {builder.build_rating} BR · {builder.availability}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-mono uppercase px-2.5 py-1 border border-cobalt-800/30 text-cobalt-950 hover:bg-sand-200 cursor-pointer"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1">
                Project Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., D2C Footwear Storefront"
                className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1">
                Project Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
              >
                {STANDARD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1">
              Project Description *
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe goals, pages/screens, target users, and key workflows..."
              className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1">
                Budget *
              </label>
              <input
                type="text"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="₹25,000"
                className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1">
                Expected Deadline *
              </label>
              <input
                type="date"
                value={expectedDeadline}
                onChange={(e) => setExpectedDeadline(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1">
                Project Weight
              </label>
              <select
                value={projectWeight}
                onChange={(e) => setProjectWeight(e.target.value as ProjectWeight)}
                className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
              >
                <option value="Light">Light (Simple / Small)</option>
                <option value="Medium">Medium (Standard Scope)</option>
                <option value="Heavy">Heavy (Multi-Feature)</option>
                <option value="Critical">Critical (High Complexity)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1.5">
              Required Skills
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {Array.from(new Set([...builder.primary_skills, ...STANDARD_SKILLS.slice(0, 8)])).map(
                (skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleSkill(skill)}
                    className={`px-2.5 py-1 text-xs font-mono border cursor-pointer ${
                      selectedSkills.includes(skill)
                        ? 'bg-cobalt-800 text-sand-50 border-cobalt-950'
                        : 'bg-sand-100 text-cobalt-950 border-cobalt-800/25 hover:bg-sand-200'
                    }`}
                  >
                    {skill}
                  </button>
                )
              )}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                placeholder="Add another skill..."
                className="flex-1 px-3 py-1.5 text-xs bg-sand-100 border border-cobalt-800/25 text-cobalt-950"
              />
              <button
                type="button"
                onClick={addCustomSkill}
                className="px-3 py-1.5 text-xs font-mono uppercase border border-cobalt-800 text-cobalt-950 hover:bg-sand-200 cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1">
                Required Deliverables (one per line)
              </label>
              <textarea
                rows={2}
                value={deliverablesText}
                onChange={(e) => setDeliverablesText(e.target.value)}
                placeholder="Responsive web app&#10;Deployed live URL"
                className="w-full px-3 py-2 text-xs bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1">
                Reference Links / Attachments
              </label>
              <textarea
                rows={2}
                value={attachmentsText}
                onChange={(e) => setAttachmentsText(e.target.value)}
                placeholder="https://figma.com/...&#10;https://docs.google.com/..."
                className="w-full px-3 py-2 text-xs bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1">
              Additional Requirements
            </label>
            <input
              type="text"
              value={additionalNotes}
              onChange={(e) => setAdditionalNotes(e.target.value)}
              placeholder="Communication cadence, timezone preferences, etc."
              className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
            />
          </div>

          {error && (
            <div className="p-2.5 text-xs font-mono bg-terracotta-500/15 border border-terracotta-600 text-terracotta-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-cobalt-800/20">
            <span className="text-[11px] font-mono text-cobalt-800/75">
              Active project is created only after the builder accepts.
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-mono uppercase text-cobalt-800 hover:text-cobalt-950 cursor-pointer"
              >
                Cancel
              </button>
              <StampButton type="submit" disabled={submitting} variant="terracotta">
                {submitting ? 'Sending...' : 'Send Project Request'}
              </StampButton>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
