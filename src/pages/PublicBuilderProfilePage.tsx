import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  getBuilderProfile,
  listSavedBuilders,
  removeSavedBuilder,
  saveBuilder,
} from '../api/marketplace';
import type { BuilderProfileRecord } from '../api/types';
import { useAppStore } from '../store/useAppStore';
import AccountMenu from '../components/AccountMenu';
import { StampButton } from '../components/PaperPrimitives';
import { WaxSealDot } from '../components/Glyphs';
import { SendRequestModal } from '../features/marketplace/SendRequestModal';

export default function PublicBuilderProfilePage() {
  const { builderId } = useParams();
  const navigate = useNavigate();
  const { session } = useAppStore();

  const [profile, setProfile] = useState<BuilderProfileRecord | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!builderId) return;
    getBuilderProfile(builderId).then(setProfile);
  }, [builderId]);

  useEffect(() => {
    if (!session || !builderId) return;
    listSavedBuilders(session.userId).then((list) => {
      setIsSaved(list.some((item) => item.builder.user_id === builderId));
    });
  }, [session, builderId]);

  if (!profile) {
    return (
      <div className="min-h-screen bg-cobalt-800 text-sand-100 flex items-center justify-center font-mono text-xs uppercase">
        Loading Builder Profile...
      </div>
    );
  }

  const isOwnProfile = session?.userId === profile.user_id;

  const handleToggleSave = async () => {
    if (!session) {
      navigate('/login?as=client');
      return;
    }
    if (isSaved) {
      await removeSavedBuilder(session.userId, profile.user_id);
      setIsSaved(false);
      setNotice('Removed from Saved Builders.');
    } else {
      await saveBuilder(session.userId, profile.user_id);
      setIsSaved(true);
      setNotice('Saved builder to your shortlist.');
    }
  };

  return (
    <div className="on-cobalt min-h-screen bg-cobalt-800 texture-felt text-sand-100 pb-24 px-5 sm:px-10 lg:px-16 pt-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cobalt-400/40 pb-4">
        <div className="flex items-center gap-3">
          <WaxSealDot variant="terracotta" />
          <button
            type="button"
            onClick={() => navigate(session?.role === 'builder' ? '/app' : '/client')}
            className="font-mono text-xs uppercase tracking-[0.2em] text-sand-100 hover:text-terracotta-300 cursor-pointer"
          >
            ← Back to Workspace
          </button>
        </div>
        <div className="flex items-center gap-3">
          {isOwnProfile && (
            <StampButton variant="sand" onClick={() => navigate('/app/profile')}>
              Edit Profile
            </StampButton>
          )}
          <AccountMenu />
        </div>
      </div>

      {notice && (
        <div className="mt-5 p-3 bg-sand-50 text-cobalt-950 font-mono text-xs border-2 border-cobalt-950">
          {notice}
        </div>
      )}

      {/* Hero Profile Card */}
      <div className="mt-8 paper-sheet p-6 sm:p-8 border-2 border-cobalt-950">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex items-start gap-5">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name}
                className="w-20 h-20 object-cover border-2 border-cobalt-950 shrink-0"
              />
            ) : (
              <div className="w-20 h-20 bg-cobalt-800 text-sand-50 flex items-center justify-center font-display text-3xl font-bold border-2 border-cobalt-950 shrink-0">
                {profile.full_name.slice(0, 1).toUpperCase()}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-sand-200 text-cobalt-950 font-bold">
                  {profile.experience_level}
                </span>
                <span
                  className={`px-2 py-0.5 text-[10px] font-mono uppercase font-bold ${
                    profile.availability === 'Available'
                      ? 'bg-cobalt-800 text-sand-50'
                      : 'bg-terracotta-500/20 text-terracotta-700'
                  }`}
                >
                  {profile.availability}
                </span>
                {profile.location && (
                  <span className="text-xs font-mono text-cobalt-800/75">
                    · {profile.location}
                  </span>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-black text-cobalt-950 mt-2">
                {profile.full_name}
              </h1>
              <p className="text-base font-semibold text-terracotta-700 mt-0.5">{profile.title}</p>
              <p className="text-sm text-cobalt-800/90 mt-2 max-w-2xl leading-relaxed">
                {profile.bio || 'Independent builder on BriefLoop.'}
              </p>
              <p className="text-[11px] font-mono text-cobalt-800/65 mt-2">
                Member since {profile.member_since}
              </p>
            </div>
          </div>

          {/* Visitor Actions */}
          {!isOwnProfile && (
            <div className="flex flex-wrap md:flex-col gap-2.5 shrink-0">
              <StampButton variant="terracotta" onClick={() => setShowRequestModal(true)}>
                Send Project Request
              </StampButton>
              <button
                type="button"
                onClick={handleToggleSave}
                className="px-4 py-2 text-xs font-mono uppercase border-2 border-cobalt-800 text-cobalt-950 hover:bg-sand-200 cursor-pointer"
              >
                {isSaved ? 'Saved Builder ✓' : 'Save Builder'}
              </button>
              <button
                type="button"
                onClick={() => setShowRequestModal(true)}
                className="px-4 py-2 text-xs font-mono uppercase border border-cobalt-800/40 text-cobalt-800 hover:bg-sand-200 cursor-pointer"
              >
                Contact Builder
              </button>
            </div>
          )}
        </div>

        {/* Transparent Build Rating Strip (visible, not dominating) */}
        <div className="mt-6 pt-5 border-t border-cobalt-800/15 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-[10px] font-mono uppercase text-cobalt-800/65">Build Rating</div>
            <div className="text-xl font-mono font-bold text-cobalt-950 mt-0.5">
              {profile.build_rating} BR
            </div>
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase text-cobalt-800/65">Completed Projects</div>
            <div className="text-xl font-mono font-bold text-cobalt-950 mt-0.5">
              {profile.completed_projects}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase text-cobalt-800/65">On-Time Delivery</div>
            <div className="text-xl font-mono font-bold text-cobalt-950 mt-0.5">
              {profile.on_time_rate}%
            </div>
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase text-cobalt-800/65">Update Consistency</div>
            <div className="text-xl font-mono font-bold text-cobalt-950 mt-0.5">
              {profile.update_consistency}%
            </div>
          </div>
        </div>
      </div>

      {/* Skills + Services + Portfolio */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-6">
          <section className="paper-sheet p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-cobalt-950">Skills & Stack</h2>
            <div className="flex flex-wrap gap-1.5">
              {[...profile.primary_skills, ...profile.secondary_skills, ...profile.frameworks].map(
                (s) => (
                  <span
                    key={s}
                    className="px-2.5 py-1 text-xs font-mono bg-sand-200 text-cobalt-950"
                  >
                    {s}
                  </span>
                )
              )}
            </div>
          </section>

          <section className="paper-sheet p-5 space-y-3">
            <h2 className="font-display text-xl font-bold text-cobalt-950">Services Offered</h2>
            {profile.services.length === 0 ? (
              <p className="text-xs text-cobalt-800/75">No fixed services listed yet.</p>
            ) : (
              <div className="space-y-3">
                {profile.services.map((s) => (
                  <div key={s.id} className="p-3 bg-sand-100 border border-cobalt-800/15 space-y-1">
                    <div className="font-bold text-sm text-cobalt-950">{s.title}</div>
                    <p className="text-xs text-cobalt-800/85">{s.description}</p>
                    <div className="text-[11px] font-mono text-terracotta-700 font-semibold pt-1">
                      {s.price_label || 'Custom quote'} · {s.delivery_days} days
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-8">
          <section id="portfolio" className="paper-sheet p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-cobalt-950">
              Portfolio ({profile.portfolio.length})
            </h2>
            {profile.portfolio.length === 0 ? (
              <p className="text-sm text-cobalt-800/75">No portfolio projects added yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {profile.portfolio.map((item) => (
                  <article key={item.id} className="p-4 bg-sand-100 border border-cobalt-800/20 space-y-2">
                    <span
                      className={`inline-block text-[10px] font-mono uppercase px-2 py-0.5 font-bold ${
                        item.is_verified_client_work
                          ? 'bg-cobalt-800 text-sand-50'
                          : 'bg-sand-200 text-cobalt-950'
                      }`}
                    >
                      {item.is_verified_client_work
                        ? 'Verified BriefLoop Client Project'
                        : 'Personal Project'}
                    </span>
                    <h3 className="font-bold text-base text-cobalt-950">{item.title}</h3>
                    <p className="text-xs text-cobalt-800/85">{item.description}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {item.tech_stack.map((t) => (
                        <span key={t} className="px-1.5 py-0.5 text-[10px] font-mono bg-sand-50 border border-cobalt-800/20">
                          {t}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <SendRequestModal
        builder={showRequestModal ? profile : null}
        onClose={() => setShowRequestModal(false)}
        onSuccess={() => setNotice(`Project request sent to ${profile.full_name}.`)}
      />
    </div>
  );
}
