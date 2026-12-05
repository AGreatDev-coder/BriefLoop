import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getClientProfile } from '../api/marketplace';
import type { ClientProfileRecord } from '../api/types';
import { useAppStore } from '../store/useAppStore';
import AccountMenu from '../components/AccountMenu';
import { StampButton } from '../components/PaperPrimitives';
import { WaxSealDot } from '../components/Glyphs';

export default function PublicClientProfilePage() {
  const { clientId } = useParams();
  const navigate = useNavigate();
  const { session } = useAppStore();
  const [profile, setProfile] = useState<ClientProfileRecord | null>(null);

  useEffect(() => {
    if (!clientId) return;
    getClientProfile(clientId).then(setProfile);
  }, [clientId]);

  if (!profile) {
    return (
      <div className="min-h-screen bg-sand-100 text-cobalt-800 flex items-center justify-center font-mono text-xs uppercase">
        Loading Client Profile...
      </div>
    );
  }

  const isOwn = session?.userId === profile.user_id;

  return (
    <div data-surface="sand" className="min-h-screen bg-sand-100 text-cobalt-800 pb-20">
      <header
        data-surface="cobalt"
        className="on-cobalt bg-cobalt-800 text-sand-50 pt-6 pb-8 px-4 sm:px-8"
      >
        <div className="max-w-[900px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <WaxSealDot variant="terracotta" />
            <button
              type="button"
              onClick={() => navigate(session?.role === 'builder' ? '/app' : '/client')}
              className="font-mono text-xs uppercase tracking-[0.18em] text-sand-100 hover:text-terracotta-300 cursor-pointer"
            >
              ← Back to Workspace
            </button>
          </div>
          <div className="flex items-center gap-3">
            {isOwn && (
              <StampButton variant="sand" onClick={() => navigate('/client/profile')}>
                Edit Client Profile
              </StampButton>
            )}
            <AccountMenu />
          </div>
        </div>
      </header>

      <main className="max-w-[900px] mx-auto px-4 sm:px-8 pt-8 space-y-6">
        <div className="paper-sheet p-6 sm:p-8 border-2 border-cobalt-950 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-cobalt-800 text-sand-50 font-bold">
              {profile.client_type}
            </span>
            {profile.company_name && (
              <span className="text-xs font-mono text-terracotta-700 font-bold">
                {profile.company_name}
              </span>
            )}
            {profile.location && (
              <span className="text-xs font-mono text-cobalt-800/75">· {profile.location}</span>
            )}
          </div>

          <h1 className="font-display text-3xl sm:text-4xl font-black text-cobalt-950">
            {profile.full_name}
          </h1>

          <p className="text-sm text-cobalt-800/90 leading-relaxed">
            {profile.bio || 'BriefLoop client looking to collaborate with independent builders.'}
          </p>

          {profile.website_url && (
            <a
              href={profile.website_url}
              target="_blank"
              rel="noreferrer"
              className="inline-block text-xs font-mono text-terracotta-700 underline"
            >
              {profile.website_url}
            </a>
          )}

          <div className="pt-4 border-t border-cobalt-800/15 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[10px] font-mono uppercase text-cobalt-800/65">Budget Range</div>
              <div className="font-mono font-bold text-cobalt-950 mt-0.5">
                {profile.budget_range}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase text-cobalt-800/65">Preferred Duration</div>
              <div className="font-mono font-bold text-cobalt-950 mt-0.5">
                {profile.preferred_duration}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase text-cobalt-800/65">Preferred Experience</div>
              <div className="font-mono font-bold text-cobalt-950 mt-0.5">
                {profile.preferred_experience}
              </div>
            </div>
          </div>
        </div>

        <div className="paper-sheet p-6 space-y-3">
          <h2 className="font-display text-xl font-bold text-cobalt-950">
            Interested Categories & Technologies
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {profile.interested_categories.map((c) => (
              <span key={c} className="px-2.5 py-1 text-xs font-mono bg-cobalt-800 text-sand-50">
                {c}
              </span>
            ))}
            {profile.preferred_technologies.map((t) => (
              <span key={t} className="px-2.5 py-1 text-xs font-mono bg-sand-200 text-cobalt-950">
                {t}
              </span>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
