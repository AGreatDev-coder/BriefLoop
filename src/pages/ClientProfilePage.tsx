import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getClientProfile,
  listClientRequests,
  STANDARD_CATEGORIES,
  STANDARD_SKILLS,
  upsertClientProfile,
} from '../api/marketplace';
import type { ClientProfileRecord, ClientType, ExperienceLevel } from '../api/types';
import { useAppStore } from '../store/useAppStore';
import AccountMenu from '../components/AccountMenu';
import PullTabIndex from '../components/PullTabIndex';
import { StampButton } from '../components/PaperPrimitives';
import { WaxSealDot } from '../components/Glyphs';

export default function ClientProfilePage() {
  const { session, projects, fetchProjects } = useAppStore();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<ClientProfileRecord | null>(null);
  const [requestCount, setRequestCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    fetchProjects();
    getClientProfile(session.userId).then(setProfile);
    listClientRequests(session.userId).then((r) => setRequestCount(r.length));
  }, [session, fetchProjects]);

  if (!profile || !session) {
    return (
      <div className="min-h-screen bg-sand-100 text-cobalt-800 flex items-center justify-center font-mono text-xs uppercase">
        Loading Client Profile...
      </div>
    );
  }

  const activeCount = projects.filter((p) => p.status !== 'closed').length;
  const completedCount = projects.filter((p) => p.status === 'closed').length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const updated = await upsertClientProfile(session.userId, profile);
      setProfile(updated);
      setSavedMsg('Client profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save client profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-surface="sand" className="min-h-screen bg-sand-100 text-cobalt-800 pb-20">
      <PullTabIndex />

      <header
        data-surface="cobalt"
        className="on-cobalt bg-cobalt-800 text-sand-50 pt-6 pb-8 px-4 sm:px-8"
      >
        <div className="max-w-[1040px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <WaxSealDot variant="terracotta" />
            <button
              type="button"
              onClick={() => navigate('/client')}
              className="font-mono text-xs uppercase tracking-[0.18em] text-sand-100 hover:text-terracotta-300 cursor-pointer"
            >
              ← Back to Client Workspace
            </button>
          </div>
          <div className="flex items-center gap-3">
            <StampButton variant="sand" onClick={() => navigate(`/clients/${session.userId}`)}>
              Preview Public Profile
            </StampButton>
            <AccountMenu />
          </div>
        </div>
      </header>

      <main className="max-w-[1040px] mx-auto px-4 sm:px-8 pt-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-cobalt-950">
              Client Profile & Preferences
            </h1>
            <p className="text-sm text-cobalt-800/80 mt-1">
              Share your project preferences so builders understand your stack, budget, and collaboration style.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 bg-terracotta-600 text-sand-50 font-mono text-xs">{error}</div>
        )}
        {savedMsg && (
          <div className="p-3 bg-cobalt-800 text-sand-50 font-mono text-xs">{savedMsg}</div>
        )}

        {/* History Summary */}
        <div className="grid grid-cols-3 gap-4">
          <div className="paper-sheet p-4">
            <div className="text-[10px] font-mono uppercase text-cobalt-800/70">Total Posted Requests</div>
            <div className="text-2xl font-mono font-bold text-cobalt-950 mt-0.5">{requestCount}</div>
          </div>
          <div className="paper-sheet p-4">
            <div className="text-[10px] font-mono uppercase text-cobalt-800/70">Active Collaborations</div>
            <div className="text-2xl font-mono font-bold text-cobalt-950 mt-0.5">{activeCount}</div>
          </div>
          <div className="paper-sheet p-4">
            <div className="text-[10px] font-mono uppercase text-cobalt-800/70">Completed Projects</div>
            <div className="text-2xl font-mono font-bold text-terracotta-700 mt-0.5">{completedCount}</div>
          </div>
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 paper-sheet p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-cobalt-950 border-b border-cobalt-800/15 pb-2">
              Basic Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono uppercase font-semibold mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={profile.full_name}
                  onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-mono uppercase font-semibold mb-1">
                  Company / Organization
                </label>
                <input
                  type="text"
                  value={profile.company_name || ''}
                  onChange={(e) => setProfile({ ...profile, company_name: e.target.value })}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30"
                />
              </div>
              <div>
                <label className="block text-xs font-mono uppercase font-semibold mb-1">
                  Client Type
                </label>
                <select
                  value={profile.client_type}
                  onChange={(e) =>
                    setProfile({ ...profile, client_type: e.target.value as ClientType })
                  }
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30"
                >
                  <option value="Individual">Individual</option>
                  <option value="Startup">Startup</option>
                  <option value="Agency">Agency</option>
                  <option value="Enterprise">Enterprise</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-mono uppercase font-semibold mb-1">
                  Location
                </label>
                <input
                  type="text"
                  value={profile.location || ''}
                  onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-mono uppercase font-semibold mb-1">
                  Website URL
                </label>
                <input
                  type="url"
                  value={profile.website_url || ''}
                  onChange={(e) => setProfile({ ...profile, website_url: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase font-semibold mb-1">
                Short Introduction
              </label>
              <textarea
                rows={3}
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                placeholder="What kind of products or brands are you building?"
                className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30"
              />
            </div>

            <div className="pt-2 border-t border-cobalt-800/15 space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.published}
                  onChange={(e) => setProfile({ ...profile, published: e.target.checked })}
                />
                <span>Make my client profile visible to builders I contact</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.show_history_publicly}
                  onChange={(e) =>
                    setProfile({ ...profile, show_history_publicly: e.target.checked })
                  }
                />
                <span>Show project collaboration counts publicly</span>
              </label>
            </div>
          </section>

          <section className="lg:col-span-5 paper-sheet p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-cobalt-950 border-b border-cobalt-800/15 pb-2">
              Project Preferences
            </h2>

            <div>
              <label className="block text-xs font-mono uppercase font-semibold mb-1.5">
                Interested Categories
              </label>
              <div className="flex flex-wrap gap-1.5">
                {STANDARD_CATEGORIES.map((cat) => {
                  const active = profile.interested_categories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() =>
                        setProfile({
                          ...profile,
                          interested_categories: active
                            ? profile.interested_categories.filter((c) => c !== cat)
                            : [...profile.interested_categories, cat],
                        })
                      }
                      className={`px-2 py-1 text-xs font-mono border cursor-pointer ${
                        active
                          ? 'bg-cobalt-800 text-sand-50 border-cobalt-950'
                          : 'bg-sand-100 text-cobalt-950 border-cobalt-800/25'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase font-semibold mb-1.5">
                Preferred Technologies
              </label>
              <div className="flex flex-wrap gap-1.5">
                {STANDARD_SKILLS.slice(0, 10).map((tech) => {
                  const active = profile.preferred_technologies.includes(tech);
                  return (
                    <button
                      key={tech}
                      type="button"
                      onClick={() =>
                        setProfile({
                          ...profile,
                          preferred_technologies: active
                            ? profile.preferred_technologies.filter((t) => t !== tech)
                            : [...profile.preferred_technologies, tech],
                        })
                      }
                      className={`px-2 py-1 text-xs font-mono border cursor-pointer ${
                        active
                          ? 'bg-terracotta-600 text-sand-50 border-cobalt-950'
                          : 'bg-sand-100 text-cobalt-950 border-cobalt-800/25'
                      }`}
                    >
                      {tech}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase font-semibold mb-1">
                Expected Budget Range
              </label>
              <input
                type="text"
                value={profile.budget_range}
                onChange={(e) => setProfile({ ...profile, budget_range: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-mono uppercase font-semibold mb-1">
                  Preferred Duration
                </label>
                <input
                  type="text"
                  value={profile.preferred_duration}
                  onChange={(e) => setProfile({ ...profile, preferred_duration: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30"
                />
              </div>
              <div>
                <label className="block text-xs font-mono uppercase font-semibold mb-1">
                  Builder Experience
                </label>
                <select
                  value={profile.preferred_experience}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      preferred_experience: e.target.value as ExperienceLevel | 'Any',
                    })
                  }
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30"
                >
                  <option value="Any">Any Level</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                  <option value="Expert">Expert</option>
                </select>
              </div>
            </div>

            <div className="pt-2">
              <StampButton type="submit" disabled={saving} variant="terracotta">
                {saving ? 'Saving...' : 'Save Client Profile'}
              </StampButton>
            </div>
          </section>
        </form>
      </main>
    </div>
  );
}
