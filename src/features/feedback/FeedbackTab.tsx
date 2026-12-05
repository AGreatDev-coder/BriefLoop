import React, { useState } from 'react';
import { ProjectBundle } from '../../api';
import { useAppStore } from '../../store/useAppStore';
import { StampButton } from '../../components/PaperPrimitives';

interface Props {
  bundle: ProjectBundle;
  isClient: boolean;
}

export default function FeedbackTab({ bundle, isClient }: Props) {
  const { submitFeedback, decideChangeRequest } = useAppStore();
  const { project, milestones, daily_updates, feedback } = bundle;

  const [targetType, setTargetType] = useState<'milestone' | 'update'>('milestone');
  const [targetId, setTargetId] = useState(milestones[0]?.id || 'general');
  const [text, setText] = useState('');
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});

  const targetOptions =
    targetType === 'milestone'
      ? milestones.map((m) => ({ id: m.id, label: m.title }))
      : daily_updates.map((u) => ({ id: u.id, label: `Proof ${u.date}: ${u.note.slice(0, 32)}` }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const chosen = targetOptions.find((o) => o.id === targetId) || {
      id: 'general',
      label: 'General Brief',
    };
    await submitFeedback(project.id, {
      target_type: targetType,
      target_id: chosen.id,
      target_label: chosen.label,
      text,
    });
    setText('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={handleSubmit} className="lg:col-span-5 paper-sheet p-5 space-y-4">
        <h3 className="font-display text-2xl font-bold text-cobalt-800">
          {isClient ? 'Submit Feedback' : 'Simulate Client Feedback'}
        </h3>
        <p className="text-xs text-cobalt-800">
          Every note is compared against the frozen brief to classify it as an in-scope{' '}
          <strong>tweak</strong>, a <strong>change request</strong>, or{' '}
          <strong>needs your decision</strong>.
        </p>

        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Feedback target type"
            value={targetType}
            onChange={(e) => {
              const nextType = e.target.value as 'milestone' | 'update';
              setTargetType(nextType);
              const first = nextType === 'milestone' ? milestones[0]?.id : daily_updates[0]?.id;
              setTargetId(first || 'general');
            }}
            className="border-2 border-cobalt-800 bg-sand-200 px-2 py-2 font-mono text-xs text-cobalt-800"
          >
            <option value="milestone">Milestone</option>
            <option value="update">Daily Update</option>
          </select>

          <select
            aria-label="Feedback target item"
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            className="border-2 border-cobalt-800 bg-sand-200 px-2 py-2 text-xs text-cobalt-800"
          >
            {targetOptions.length === 0 ? (
              <option value="general">General Brief</option>
            ) : (
              targetOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))
            )}
          </select>
        </div>

        <textarea
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='Try: "Adjust spacing on mobile grid" (tweak) or "Add a coupon code box & Razorpay" (change request)'
          className="w-full border-2 border-cobalt-800 bg-sand-50 p-3 text-sm text-cobalt-800"
        />

        <StampButton type="submit" variant="cobalt">
          Classify &amp; Submit Feedback
        </StampButton>
      </form>

      <div className="lg:col-span-7 space-y-4">
        {feedback.length === 0 ? (
          <div className="paper-sheet p-8 text-center">
            <p className="font-display text-2xl font-bold text-cobalt-800">No feedback logged yet.</p>
          </div>
        ) : (
          feedback.map((fb) => {
            // Change request = terracotta stamp; Tweak = cobalt stamp; Needs decision = sand stamp with dashed terracotta border
            const badgeClass =
              fb.classification === 'change_request'
                ? 'bg-terracotta-600 text-sand-50 border-cobalt-950'
                : fb.classification === 'tweak'
                  ? 'bg-cobalt-600 text-sand-50 border-cobalt-950'
                  : 'bg-sand-100 text-terracotta-700 border-dashed border-terracotta-500';

            return (
              <article key={fb.id} className="paper-sheet p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-400 pb-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-cobalt-800">
                    On: {fb.target_label}
                  </span>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-0.5 border-2 ${badgeClass}`}
                  >
                    {fb.classification.replace('_', ' ')} ({Math.round(fb.confidence * 100)}%)
                  </span>
                </div>

                <p className="font-display italic text-lg text-cobalt-800">&ldquo;{fb.text}&rdquo;</p>
                <p className="text-xs text-cobalt-800">{fb.reason}</p>

                {fb.decision ? (
                  <div className="bg-cobalt-800 text-sand-100 font-mono text-xs uppercase px-3 py-2">
                    Decision: {fb.decision}
                    {fb.price_amount ? ` (${fb.price_amount})` : ''}
                  </div>
                ) : (
                  !isClient &&
                  fb.classification !== 'tweak' && (
                    <div className="pt-2 border-t border-dashed border-sand-400 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StampButton
                          variant="cobalt"
                          className="text-[11px]"
                          onClick={() => decideChangeRequest(project.id, fb.id, 'accepted')}
                        >
                          Accept (+0)
                        </StampButton>
                        <input
                          value={priceInputs[fb.id] || ''}
                          onChange={(e) =>
                            setPriceInputs({ ...priceInputs, [fb.id]: e.target.value })
                          }
                          placeholder="e.g. ₹4,500"
                          className="w-28 border border-cobalt-800 bg-sand-50 px-2 py-1.5 font-mono text-xs text-cobalt-800"
                        />
                        <StampButton
                          variant="terracotta"
                          className="text-[11px]"
                          onClick={() =>
                            decideChangeRequest(
                              project.id,
                              fb.id,
                              'priced',
                              priceInputs[fb.id] || '₹4,500'
                            )
                          }
                        >
                          Price Add-on
                        </StampButton>
                        <StampButton
                          variant="outlineCobalt"
                          className="text-[11px]"
                          onClick={() => decideChangeRequest(project.id, fb.id, 'declined')}
                        >
                          Decline (v2)
                        </StampButton>
                      </div>
                    </div>
                  )
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
