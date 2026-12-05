import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api';
import { STANDARD_CATEGORIES } from '../../api/marketplace';
import type {
  BuilderDiscoveryFilters,
  BuilderProfileRecord,
  BuilderSortOption,
  ClientProfileRecord,
  RatingFilterRange,
} from '../../api/types';
import { StampButton } from '../../components/PaperPrimitives';

interface Props {
  clientProfile: ClientProfileRecord | null;
  savedIds: Set<string>;
  onToggleSave: (builder: BuilderProfileRecord) => Promise<void>;
  onSendRequest: (builder: BuilderProfileRecord) => void;
}

const DEFAULT_FILTERS: BuilderDiscoveryFilters = {
  search: '',
  skills: [],
  category: 'all',
  experience: 'all',
  ratingRange: 'all',
  availability: 'all',
  maxBudget: null,
  location: '',
  sortBy: 'recommended',
};

const PAGE_SIZE = 4;

export const DiscoverBuildersSection: React.FC<Props> = ({
  clientProfile,
  savedIds,
  onToggleSave,
  onSendRequest,
}) => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<BuilderDiscoveryFilters>(DEFAULT_FILTERS);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [data, setData] = useState<{
    results: BuilderProfileRecord[];
    recommended: BuilderProfileRecord[];
    recentlyJoined: BuilderProfileRecord[];
    emergingBuilders: BuilderProfileRecord[];
    exploreAll: BuilderProfileRecord[];
    availableSkills: string[];
  }>({
    results: [],
    recommended: [],
    recentlyJoined: [],
    emergingBuilders: [],
    exploreAll: [],
    availableSkills: [],
  });

  useEffect(() => {
    api.discoverBuilders(filters, clientProfile).then(setData);
  }, [filters, clientProfile]);

  const hasActiveFilters =
    Boolean(filters.search.trim()) ||
    filters.skills.length > 0 ||
    filters.category !== 'all' ||
    filters.experience !== 'all' ||
    filters.ratingRange !== 'all' ||
    filters.availability !== 'all' ||
    filters.maxBudget !== null ||
    Boolean(filters.location.trim());

  const toggleSkill = (skill: string) => {
    setVisibleCount(PAGE_SIZE);
    setFilters((f) => ({
      ...f,
      skills: f.skills.includes(skill)
        ? f.skills.filter((s) => s !== skill)
        : [...f.skills, skill],
    }));
  };

  const renderCard = (b: BuilderProfileRecord) => {
    const isSaved = savedIds.has(b.user_id);
    const firstPortfolio = b.portfolio[0];
    const categories = Array.from(
      new Set([...b.preferred_categories, ...b.services.map((s) => s.category)])
    ).slice(0, 2);

    return (
      <article
        key={b.user_id}
        className="paper-sheet p-5 border border-cobalt-800/25 flex flex-col justify-between gap-4"
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              {b.avatar_url ? (
                <img
                  src={b.avatar_url}
                  alt={b.full_name}
                  className="w-12 h-12 object-cover border border-cobalt-950 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 bg-cobalt-800 text-sand-50 flex items-center justify-center font-display text-xl font-bold border border-cobalt-950 shrink-0">
                  {b.full_name.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <h3 className="font-display text-lg font-bold text-cobalt-950 leading-snug">
                  {b.full_name}
                </h3>
                <p className="text-xs font-semibold text-terracotta-700">{b.title}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-mono uppercase">
                  <span className="px-1.5 py-0.5 bg-sand-200 text-cobalt-950 font-bold">
                    {b.experience_level}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 font-bold ${
                      b.availability === 'Available'
                        ? 'bg-cobalt-800 text-sand-50'
                        : 'bg-terracotta-500/20 text-terracotta-700'
                    }`}
                  >
                    {b.availability}
                  </span>
                  {b.location && <span className="text-cobalt-800/70">· {b.location}</span>}
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="font-mono text-base font-bold text-cobalt-950">
                {b.build_rating} BR
              </div>
              <div className="text-[10px] font-mono text-cobalt-800/65">
                {b.completed_projects} completed
              </div>
            </div>
          </div>

          <p className="text-xs text-cobalt-800/90 leading-relaxed line-clamp-2">
            {b.bio || 'Independent builder on BriefLoop.'}
          </p>

          {/* Primary Skills */}
          <div className="flex flex-wrap gap-1">
            {b.primary_skills.slice(0, 5).map((s) => (
              <span
                key={s}
                className="px-2 py-0.5 text-[10px] font-mono bg-sand-200 text-cobalt-950"
              >
                {s}
              </span>
            ))}
          </div>

          {/* Portfolio Preview & Categories */}
          <div className="p-2.5 bg-sand-100 border border-cobalt-800/15 text-xs space-y-1">
            <div className="text-[10px] font-mono uppercase text-cobalt-800/65">
              {categories.join(' · ') || 'General'}
            </div>
            {firstPortfolio ? (
              <div className="text-cobalt-950 font-semibold truncate">
                Portfolio: {firstPortfolio.title}
                <span className="font-normal text-cobalt-800/75">
                  {' '}
                  ({firstPortfolio.is_verified_client_work ? 'Verified' : 'Personal'})
                </span>
              </div>
            ) : (
              <div className="text-cobalt-800/70">New portfolio</div>
            )}
            {b.services[0]?.price_label && (
              <div className="font-mono text-[11px] text-terracotta-700">
                From {b.services[0].price_label}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-cobalt-800/15">
          <StampButton variant="terracotta" onClick={() => onSendRequest(b)}>
            Send Project Request
          </StampButton>
          <button
            type="button"
            onClick={() => navigate(`/builders/${b.user_id}`)}
            className="px-3 py-1.5 text-xs font-mono uppercase border border-cobalt-800 text-cobalt-950 hover:bg-sand-200 cursor-pointer"
          >
            View Profile
          </button>
          <button
            type="button"
            onClick={() => onToggleSave(b)}
            className="ml-auto px-2.5 py-1.5 text-xs font-mono uppercase text-cobalt-800 hover:text-terracotta-700 cursor-pointer"
          >
            {isSaved ? 'Saved ✓' : 'Save'}
          </button>
        </div>
      </article>
    );
  };

  const pagedResults = data.results.slice(0, visibleCount);

  return (
    <div className="space-y-8">
      {/* Filter & Sort Console */}
      <section className="paper-sheet p-5 border-2 border-cobalt-950 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-terracotta-700 font-bold">
              Fair Skill-First Discovery
            </div>
            <h2 className="font-display text-2xl font-bold text-cobalt-950">
              Discover Builders
            </h2>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="text-cobalt-800 font-bold">
              {data.results.length} builder(s) found
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setFilters(DEFAULT_FILTERS);
                  setVisibleCount(PAGE_SIZE);
                }}
                className="px-2.5 py-1 border border-terracotta-600 text-terracotta-700 hover:bg-terracotta-500/10 uppercase cursor-pointer"
              >
                Clear All Filters
              </button>
            )}
          </div>
        </div>

        {/* Search + Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={filters.search}
            onChange={(e) => {
              setVisibleCount(PAGE_SIZE);
              setFilters({ ...filters, search: e.target.value });
            }}
            placeholder="Search name, skill, or service..."
            className="px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
          />

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => {
              setVisibleCount(PAGE_SIZE);
              setFilters({ ...filters, category: e.target.value });
            }}
            className="px-3 py-2 text-xs font-mono bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
          >
            <option value="all">All Categories</option>
            {STANDARD_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by experience"
            value={filters.experience}
            onChange={(e) => {
              setVisibleCount(PAGE_SIZE);
              setFilters({ ...filters, experience: e.target.value });
            }}
            className="px-3 py-2 text-xs font-mono bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
          >
            <option value="all">Any Experience</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
            <option value="Expert">Expert</option>
          </select>

          <select
            aria-label="Sort builders"
            value={filters.sortBy}
            onChange={(e) =>
              setFilters({ ...filters, sortBy: e.target.value as BuilderSortOption })
            }
            className="px-3 py-2 text-xs font-mono bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
          >
            <option value="recommended">Sort: Recommended for You</option>
            <option value="recently_joined">Sort: Recently Joined</option>
            <option value="most_relevant">Sort: Most Relevant</option>
            <option value="highest_rating">Sort: Highest Build Rating</option>
            <option value="lowest_rating">Sort: Lowest Build Rating</option>
            <option value="most_experienced">Sort: Most Experienced</option>
            <option value="recently_active">Sort: Recently Active</option>
            <option value="price_low_high">Sort: Price Low to High</option>
            <option value="price_high_low">Sort: Price High to Low</option>
          </select>
        </div>

        {/* Optional Rating, Availability, Budget, Location */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            aria-label="Optional Build Rating range"
            value={filters.ratingRange}
            onChange={(e) => {
              setVisibleCount(PAGE_SIZE);
              setFilters({ ...filters, ratingRange: e.target.value as RatingFilterRange });
            }}
            className="px-3 py-2 text-xs font-mono bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
          >
            <option value="all">Build Rating: All (Fair Visibility)</option>
            <option value="below_700">Below 700 BR</option>
            <option value="700_899">700–899 BR</option>
            <option value="900_1099">900–1099 BR</option>
            <option value="1100_1299">1100–1299 BR</option>
            <option value="1300_plus">1300+ BR</option>
          </select>

          <select
            aria-label="Filter by availability"
            value={filters.availability}
            onChange={(e) => {
              setVisibleCount(PAGE_SIZE);
              setFilters({ ...filters, availability: e.target.value });
            }}
            className="px-3 py-2 text-xs font-mono bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
          >
            <option value="all">Any Availability</option>
            <option value="Available">Available</option>
            <option value="Limited Availability">Limited Availability</option>
            <option value="Unavailable">Unavailable</option>
          </select>

          <input
            type="number"
            value={filters.maxBudget ?? ''}
            onChange={(e) => {
              setVisibleCount(PAGE_SIZE);
              setFilters({
                ...filters,
                maxBudget: e.target.value ? Number(e.target.value) : null,
              });
            }}
            placeholder="Max starting budget (₹)"
            className="px-3 py-2 text-xs font-mono bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
          />

          <input
            type="text"
            value={filters.location}
            onChange={(e) => {
              setVisibleCount(PAGE_SIZE);
              setFilters({ ...filters, location: e.target.value });
            }}
            placeholder="Location (e.g. Bengaluru, Remote)"
            className="px-3 py-2 text-xs font-mono bg-sand-100 border border-cobalt-800/30 text-cobalt-950"
          />
        </div>

        {/* Dynamic Skill Filter Chips */}
        <div>
          <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/70 mb-1.5">
            Filter by Skills
          </div>
          <div className="flex flex-wrap gap-1.5">
            {data.availableSkills.slice(0, 14).map((skill) => {
              const active = filters.skills.includes(skill);
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => toggleSkill(skill)}
                  className={`px-2.5 py-1 text-xs font-mono border cursor-pointer ${
                    active
                      ? 'bg-cobalt-800 text-sand-50 border-cobalt-950'
                      : 'bg-sand-100 text-cobalt-950 border-cobalt-800/25 hover:bg-sand-200'
                  }`}
                >
                  {skill}
                </button>
              );
            })}
          </div>
        </div>

        {/* Applied Filter Chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-cobalt-800/15 text-[11px] font-mono">
            <span className="text-cobalt-800/70 uppercase">Active:</span>
            {filters.skills.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => toggleSkill(s)}
                className="px-2 py-0.5 bg-terracotta-600 text-sand-50 cursor-pointer"
              >
                {s} ×
              </button>
            ))}
            {filters.category !== 'all' && (
              <span className="px-2 py-0.5 bg-sand-200 text-cobalt-950">{filters.category}</span>
            )}
            {filters.experience !== 'all' && (
              <span className="px-2 py-0.5 bg-sand-200 text-cobalt-950">{filters.experience}</span>
            )}
            {filters.ratingRange !== 'all' && (
              <span className="px-2 py-0.5 bg-sand-200 text-cobalt-950">Rating: {filters.ratingRange}</span>
            )}
          </div>
        )}
      </section>

      {/* Filtered / Sorted Main Directory */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-2xl font-bold text-cobalt-950">
            {hasActiveFilters ? 'Matching Builders' : 'Recommended for You'}
          </h3>
        </div>

        {pagedResults.length === 0 ? (
          <div className="paper-sheet p-8 text-center text-sm text-cobalt-800">
            No builders match your current filters. Try clearing one or more filters.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {pagedResults.map(renderCard)}
            </div>
            {visibleCount < data.results.length && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  className="px-5 py-2 text-xs font-mono uppercase border-2 border-cobalt-950 bg-sand-50 text-cobalt-950 hover:bg-sand-200 cursor-pointer"
                >
                  Load More Builders ({data.results.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Fair Discovery Spotlights (when browsing) */}
      {!hasActiveFilters && (
        <>
          <section className="space-y-4">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-terracotta-700 font-bold">
                Fair Exposure
              </div>
              <h3 className="font-display text-2xl font-bold text-cobalt-950">
                Emerging Builders
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {data.emergingBuilders.map(renderCard)}
            </div>
          </section>

          <section className="space-y-4">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-cobalt-800/70 font-bold">
                Fresh Talent
              </div>
              <h3 className="font-display text-2xl font-bold text-cobalt-950">
                Recently Joined
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {data.recentlyJoined.slice(0, 2).map(renderCard)}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
