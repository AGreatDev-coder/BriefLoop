import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  computeBuilderProfileCompletion,
  getBuilderProfile,
  STANDARD_CATEGORIES,
  upsertBuilderProfile,
} from '../api/marketplace';
import type {
  AvailabilityStatus,
  BuilderProfileRecord,
  BuilderServiceRecord,
  ExperienceLevel,
  PortfolioProjectRecord,
} from '../api/types';
import { useAppStore } from '../store/useAppStore';
import AccountMenu from '../components/AccountMenu';
import PullTabIndex from '../components/PullTabIndex';
import { StampButton } from '../components/PaperPrimitives';
import { WaxSealDot } from '../components/Glyphs';

function uuid(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function BuilderProfilePage() {
  const { session } = useAppStore();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<BuilderProfileRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Skill input helpers
  const [skillGroup, setSkillGroup] = useState<
    'primary_skills' | 'secondary_skills' | 'languages' | 'frameworks' | 'tools' | 'specializations'
  >('primary_skills');
  const [skillInput, setSkillInput] = useState('');

  // New portfolio item form
  const [portTitle, setPortTitle] = useState('');
  const [portDesc, setPortDesc] = useState('');
  const [portCategory, setPortCategory] = useState(STANDARD_CATEGORIES[0]);
  const [portTech, setPortTech] = useState('');
  const [portLiveUrl, setPortLiveUrl] = useState('');
  const [portGithubUrl, setPortGithubUrl] = useState('');
  const [portCover, setPortCover] = useState('');

  // New service form
  const [srvTitle, setSrvTitle] = useState('');
  const [srvDesc, setSrvDesc] = useState('');
  const [srvCategory, setSrvCategory] = useState(STANDARD_CATEGORIES[0]);
  const [srvMinPrice, setSrvMinPrice] = useState('15000');
  const [srvMaxPrice, setSrvMaxPrice] = useState('35000');
  const [srvDays, setSrvDays] = useState('14');
  const [srvTech, setSrvTech] = useState('');

  useEffect(() => {
    if (!session) return;
    getBuilderProfile(session.userId).then(setProfile);
  }, [session]);

  if (!profile || !session) {
    return (
      <div className="min-h-screen bg-cobalt-800 text-sand-100 flex items-center justify-center font-mono text-xs uppercase">
        Loading Builder Profile...
      </div>
    );
  }

  const completion = computeBuilderProfileCompletion(profile);

  const handleSave = async (publishOverride?: boolean) => {
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    try {
      const updated = await upsertBuilderProfile(session.userId, {
        ...profile,
        published: publishOverride !== undefined ? publishOverride : profile.published,
      });
      setProfile(updated);
      setSavedMsg(
        updated.published
          ? 'Profile saved and published to Client Discovery.'
          : 'Profile draft saved.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const addSkill = () => {
    const clean = skillInput.trim();
    if (!clean) return;
    if (!profile[skillGroup].includes(clean)) {
      setProfile({
        ...profile,
        [skillGroup]: [...profile[skillGroup], clean],
      });
    }
    setSkillInput('');
  };

  const removeSkill = (group: typeof skillGroup, val: string) => {
    setProfile({
      ...profile,
      [group]: profile[group].filter((s) => s !== val),
    });
  };

  const addPortfolioProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!portTitle.trim()) return;
    const newItem: PortfolioProjectRecord = {
      id: uuid(),
      title: portTitle.trim(),
      description: portDesc.trim(),
      cover_image: portCover.trim() || undefined,
      tech_stack: portTech
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      category: portCategory,
      live_url: portLiveUrl.trim() || undefined,
      github_url: portGithubUrl.trim() || undefined,
      completion_date: new Date().toISOString().slice(0, 10),
      is_verified_client_work: false,
    };
    setProfile({ ...profile, portfolio: [newItem, ...profile.portfolio] });
    setPortTitle('');
    setPortDesc('');
    setPortTech('');
    setPortLiveUrl('');
    setPortGithubUrl('');
    setPortCover('');
  };

  const removePortfolioProject = (id: string) => {
    setProfile({
      ...profile,
      portfolio: profile.portfolio.filter((p) => p.id !== id || p.is_verified_client_work),
    });
  };

  const addService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!srvTitle.trim()) return;
    const min = Number(srvMinPrice) || 0;
    const max = Number(srvMaxPrice) || min;
    const item: BuilderServiceRecord = {
      id: uuid(),
      title: srvTitle.trim(),
      description: srvDesc.trim(),
      category: srvCategory,
      price_min: min,
      price_max: max,
      price_label: min ? `₹${min.toLocaleString()} – ₹${max.toLocaleString()}` : undefined,
      delivery_days: Number(srvDays) || 14,
      technologies: srvTech
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    setProfile({ ...profile, services: [...profile.services, item] });
    setSrvTitle('');
    setSrvDesc('');
    setSrvTech('');
  };

  const removeService = (id: string) => {
    setProfile({
      ...profile,
      services: profile.services.filter((s) => s.id !== id),
    });
  };

  return (
    <div className="on-cobalt min-h-screen bg-cobalt-800 texture-felt text-sand-100 pb-24 px-5 sm:px-10 lg:px-16 pt-8">
      <PullTabIndex />

      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cobalt-400/40 pb-4">
        <div className="flex items-center gap-3">
          <WaxSealDot variant="terracotta" />
          <button
            type="button"
            onClick={() => navigate('/app')}
            className="font-mono text-xs uppercase tracking-[0.2em] text-sand-100 hover:text-terracotta-300 cursor-pointer"
          >
            ← Back to Builder Workspace
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StampButton
            variant="sand"
            onClick={() => navigate(`/builders/${session.userId}`)}
          >
            Preview Public Profile
          </StampButton>
          <AccountMenu />
        </div>
      </div>

      {/* Header + Completion */}
      <div className="mt-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-terracotta-300">
            Builder Portfolio & Service Showcase
          </span>
          <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight mt-1">
            Your Builder <span className="italic font-normal text-terracotta-300">Profile.</span>
          </h1>
          <p className="mt-2 text-sm text-sand-200 max-w-2xl">
            Publish your skills, personal portfolio, verified BriefLoop projects, and services so clients can discover you fairly.
          </p>
        </div>

        <div className="paper-sheet p-4 min-w-[260px]">
          <div className="flex items-center justify-between text-xs font-mono uppercase">
            <span>Profile Completion</span>
            <strong className="text-terracotta-700">{completion.percent}%</strong>
          </div>
          <div className="w-full h-2 bg-sand-200 mt-2 overflow-hidden">
            <div className="h-full bg-cobalt-800" style={{ width: `${completion.percent}%` }} />
          </div>
          {completion.missing.length > 0 && (
            <p className="text-[11px] font-mono text-cobalt-800/75 mt-1.5">
              Missing: {completion.missing.slice(0, 3).join(', ')}
            </p>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-6 p-3 bg-terracotta-600 text-sand-50 font-mono text-xs border border-cobalt-950">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="mt-6 p-3 bg-sand-50 text-cobalt-950 font-mono text-xs border-2 border-cobalt-950">
          {savedMsg}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Basic Info + Skills + Availability */}
        <div className="lg:col-span-7 space-y-6">
          <section className="paper-sheet p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-cobalt-800/15 pb-3">
              <h2 className="font-display text-2xl font-bold text-cobalt-950">Basic Information</h2>
              <span className="font-mono text-xs px-2.5 py-1 bg-sand-200 text-cobalt-950">
                Build Rating: {profile.build_rating} BR
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-mono uppercase text-cobalt-950 font-semibold mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={profile.full_name}
                  onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
                />
              </div>
              <div>
                <label className="block text-xs font-mono uppercase text-cobalt-950 font-semibold mb-1">
                  Professional Title *
                </label>
                <input
                  type="text"
                  value={profile.title}
                  onChange={(e) => setProfile({ ...profile, title: e.target.value })}
                  placeholder="e.g., Full-Stack React & Node.js Builder"
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
                />
              </div>
              <div>
                <label className="block text-xs font-mono uppercase text-cobalt-950 font-semibold mb-1">
                  Location (Optional)
                </label>
                <input
                  type="text"
                  value={profile.location || ''}
                  onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                  placeholder="Bengaluru / Remote"
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
                />
              </div>
              <div>
                <label className="block text-xs font-mono uppercase text-cobalt-950 font-semibold mb-1">
                  Avatar Image URL (Optional)
                </label>
                <input
                  type="url"
                  value={profile.avatar_url || ''}
                  onChange={(e) => setProfile({ ...profile, avatar_url: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
                />
              </div>
              <div>
                <label className="block text-xs font-mono uppercase text-cobalt-950 font-semibold mb-1">
                  Experience Level
                </label>
                <select
                  value={profile.experience_level}
                  onChange={(e) =>
                    setProfile({ ...profile, experience_level: e.target.value as ExperienceLevel })
                  }
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                  <option value="Expert">Expert</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-mono uppercase text-cobalt-950 font-semibold mb-1">
                  Availability Status
                </label>
                <select
                  value={profile.availability}
                  onChange={(e) =>
                    setProfile({ ...profile, availability: e.target.value as AvailabilityStatus })
                  }
                  className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
                >
                  <option value="Available">Available for new projects</option>
                  <option value="Limited Availability">Limited availability</option>
                  <option value="Unavailable">Currently unavailable</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-cobalt-950 font-semibold mb-1">
                Short Introduction
              </label>
              <textarea
                rows={3}
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                placeholder="Tell clients what you specialize in and how you work..."
                className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase text-cobalt-950 font-semibold mb-1.5">
                Preferred Project Categories
              </label>
              <div className="flex flex-wrap gap-1.5">
                {STANDARD_CATEGORIES.map((cat) => {
                  const active = profile.preferred_categories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() =>
                        setProfile({
                          ...profile,
                          preferred_categories: active
                            ? profile.preferred_categories.filter((c) => c !== cat)
                            : [...profile.preferred_categories, cat],
                        })
                      }
                      className={`px-2.5 py-1 text-xs font-mono border cursor-pointer ${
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
          </section>

          {/* Skills Section */}
          <section className="paper-sheet p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-cobalt-950 border-b border-cobalt-800/15 pb-3">
              Professional Skills
            </h2>

            <div className="flex flex-wrap gap-2">
              <select
                value={skillGroup}
                onChange={(e) => setSkillGroup(e.target.value as typeof skillGroup)}
                className="px-3 py-2 text-xs font-mono bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
              >
                <option value="primary_skills">Primary Skills</option>
                <option value="secondary_skills">Secondary Skills</option>
                <option value="languages">Languages</option>
                <option value="frameworks">Frameworks</option>
                <option value="tools">Tools & Tech</option>
                <option value="specializations">Specializations</option>
              </select>
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkill();
                  }
                }}
                placeholder="e.g., React, Node.js, Figma..."
                className="flex-1 min-w-[180px] px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
              />
              <button
                type="button"
                onClick={addSkill}
                className="px-4 py-2 text-xs font-mono uppercase bg-cobalt-800 text-sand-50 cursor-pointer"
              >
                Add Skill
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {(
                [
                  ['primary_skills', 'Primary Skills'],
                  ['secondary_skills', 'Secondary Skills'],
                  ['languages', 'Languages'],
                  ['frameworks', 'Frameworks'],
                  ['tools', 'Tools & Tech'],
                  ['specializations', 'Specializations'],
                ] as const
              ).map(([key, label]) => (
                <div key={key} className="p-3 bg-sand-100 border border-cobalt-800/15">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/70 font-bold mb-2">
                    {label}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {profile[key].length === 0 ? (
                      <span className="text-xs text-cobalt-800/50">None added</span>
                    ) : (
                      profile[key].map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => removeSkill(key, item)}
                          title="Click to remove"
                          className="px-2 py-0.5 text-xs font-mono bg-sand-50 border border-cobalt-800/25 text-cobalt-950 hover:bg-terracotta-500/15 cursor-pointer"
                        >
                          {item} ×
                        </button>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Services + Portfolio + Publish */}
        <div className="lg:col-span-5 space-y-6">
          {/* Publish Controls */}
          <section className="paper-sheet p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-terracotta-700 font-bold">
                  Discovery Visibility
                </div>
                <div className="font-bold text-cobalt-950 mt-0.5">
                  {profile.published ? 'Published in Marketplace' : 'Draft (Hidden from Discovery)'}
                </div>
              </div>
              <span
                className={`px-2.5 py-1 text-[10px] font-mono uppercase font-bold ${
                  profile.published ? 'bg-cobalt-800 text-sand-50' : 'bg-sand-200 text-cobalt-800'
                }`}
              >
                {profile.published ? 'Live' : 'Draft'}
              </span>
            </div>

            <div className="flex flex-wrap gap-3">
              <StampButton
                variant="terracotta"
                disabled={saving}
                onClick={() => handleSave(true)}
              >
                {saving ? 'Saving...' : 'Save & Publish Profile'}
              </StampButton>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className="px-3.5 py-2 text-xs font-mono uppercase border border-cobalt-800 text-cobalt-950 hover:bg-sand-200 cursor-pointer"
              >
                Save as Draft
              </button>
            </div>
          </section>

          {/* Services Offered */}
          <section className="paper-sheet p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-cobalt-950 border-b border-cobalt-800/15 pb-2">
              Services Offered ({profile.services.length})
            </h2>

            <form onSubmit={addService} className="space-y-2.5 p-3 bg-sand-100 border border-cobalt-800/15">
              <input
                type="text"
                value={srvTitle}
                onChange={(e) => setSrvTitle(e.target.value)}
                placeholder="Service title (e.g., Full-Stack MVP)"
                className="w-full px-2.5 py-1.5 text-sm bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
              />
              <textarea
                rows={2}
                value={srvDesc}
                onChange={(e) => setSrvDesc(e.target.value)}
                placeholder="What is included..."
                className="w-full px-2.5 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  value={srvMinPrice}
                  onChange={(e) => setSrvMinPrice(e.target.value)}
                  placeholder="Min ₹"
                  className="px-2 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
                />
                <input
                  type="number"
                  value={srvMaxPrice}
                  onChange={(e) => setSrvMaxPrice(e.target.value)}
                  placeholder="Max ₹"
                  className="px-2 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
                />
                <input
                  type="number"
                  value={srvDays}
                  onChange={(e) => setSrvDays(e.target.value)}
                  placeholder="Days"
                  className="px-2 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={srvCategory}
                  onChange={(e) => setSrvCategory(e.target.value)}
                  className="px-2 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
                >
                  {STANDARD_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={srvTech}
                  onChange={(e) => setSrvTech(e.target.value)}
                  placeholder="Tech (React, Node.js)"
                  className="px-2 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
                />
              </div>
              <button
                type="submit"
                className="w-full py-1.5 text-xs font-mono uppercase bg-cobalt-800 text-sand-50 cursor-pointer"
              >
                + Add Service
              </button>
            </form>

            <div className="space-y-2.5">
              {profile.services.map((s) => (
                <div key={s.id} className="p-3 bg-sand-100 border border-cobalt-800/20 flex justify-between gap-3">
                  <div>
                    <div className="font-bold text-sm text-cobalt-950">{s.title}</div>
                    <div className="text-xs font-mono text-terracotta-700">
                      {s.price_label || 'Custom quote'} · {s.delivery_days}d · {s.category}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeService(s.id)}
                    className="text-xs font-mono text-terracotta-700 hover:underline self-start cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Portfolio Showcase */}
          <section className="paper-sheet p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-cobalt-950 border-b border-cobalt-800/15 pb-2">
              Portfolio ({profile.portfolio.length})
            </h2>

            <form onSubmit={addPortfolioProject} className="space-y-2.5 p-3 bg-sand-100 border border-cobalt-800/15">
              <input
                type="text"
                value={portTitle}
                onChange={(e) => setPortTitle(e.target.value)}
                placeholder="Personal project title"
                className="w-full px-2.5 py-1.5 text-sm bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
              />
              <textarea
                rows={2}
                value={portDesc}
                onChange={(e) => setPortDesc(e.target.value)}
                placeholder="Project description..."
                className="w-full px-2.5 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={portCategory}
                  onChange={(e) => setPortCategory(e.target.value)}
                  className="px-2 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
                >
                  {STANDARD_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={portTech}
                  onChange={(e) => setPortTech(e.target.value)}
                  placeholder="Tech (React, Python)"
                  className="px-2 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="url"
                  value={portLiveUrl}
                  onChange={(e) => setPortLiveUrl(e.target.value)}
                  placeholder="Live URL (optional)"
                  className="px-2 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
                />
                <input
                  type="url"
                  value={portGithubUrl}
                  onChange={(e) => setPortGithubUrl(e.target.value)}
                  placeholder="GitHub URL (optional)"
                  className="px-2 py-1.5 text-xs bg-sand-50 border border-cobalt-800/25 text-cobalt-950"
                />
              </div>
              <button
                type="submit"
                className="w-full py-1.5 text-xs font-mono uppercase bg-cobalt-800 text-sand-50 cursor-pointer"
              >
                + Add Personal Project
              </button>
            </form>

            <div className="space-y-2.5">
              {profile.portfolio.map((item) => (
                <div key={item.id} className="p-3 bg-sand-100 border border-cobalt-800/20 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block text-[10px] font-mono uppercase px-1.5 py-0.5 mb-1 ${
                          item.is_verified_client_work
                            ? 'bg-cobalt-800 text-sand-50'
                            : 'bg-sand-200 text-cobalt-950'
                        }`}
                      >
                        {item.is_verified_client_work ? 'Verified BriefLoop Client Work' : 'Personal Project'}
                      </span>
                      <div className="font-bold text-sm text-cobalt-950">{item.title}</div>
                    </div>
                    {!item.is_verified_client_work && (
                      <button
                        type="button"
                        onClick={() => removePortfolioProject(item.id)}
                        className="text-xs font-mono text-terracotta-700 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-cobalt-800/85">{item.description}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
