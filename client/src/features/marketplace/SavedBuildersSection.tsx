import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateSavedBuilderMeta } from '../../api/marketplace';
import type { BuilderProfileRecord, SavedBuilderRecord } from '../../api/types';
import { StampButton } from '../../components/PaperPrimitives';

interface SavedItem {
  saved: SavedBuilderRecord;
  builder: BuilderProfileRecord;
}

interface Props {
  items: SavedItem[];
  onRemove: (builderId: string) => Promise<void>;
  onSendRequest: (builder: BuilderProfileRecord) => void;
  onRefresh: () => Promise<void>;
}

export const SavedBuildersSection: React.FC<Props> = ({
  items,
  onRemove,
  onSendRequest,
  onRefresh,
}) => {
  const navigate = useNavigate();
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [folderFilter, setFolderFilter] = useState<string>('all');

  const folders = Array.from(new Set(items.map((i) => i.saved.folder || 'Shortlist')));
  const visible =
    folderFilter === 'all'
      ? items
      : items.filter((i) => (i.saved.folder || 'Shortlist') === folderFilter);

  const comparedBuilders = items
    .filter((i) => compareIds.includes(i.builder.user_id))
    .map((i) => i.builder);

  const toggleCompare = (builderId: string) => {
    setCompareIds((prev) =>
      prev.includes(builderId)
        ? prev.filter((id) => id !== builderId)
        : prev.length < 3
          ? [...prev, builderId]
          : prev
    );
  };

  if (items.length === 0) {
    return (
      <div className="paper-sheet p-8 text-center space-y-2">
        <h3 className="font-display text-2xl font-bold text-cobalt-950">No Saved Builders Yet</h3>
        <p className="text-sm text-cobalt-800/80">
          Save builders from Discover Builders to organize your shortlist and compare them side-by-side.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold text-cobalt-950">
          Saved Builders ({items.length})
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-mono bg-sand-50 border border-cobalt-800/30 text-cobalt-950"
          >
            <option value="all">All Folders</option>
            {folders.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Side-by-Side Comparison Matrix */}
      {comparedBuilders.length >= 2 && (
        <section className="paper-sheet p-5 border-2 border-cobalt-950 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-xl font-bold text-cobalt-950">
              Builder Comparison ({comparedBuilders.length})
            </h3>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-mono uppercase text-terracotta-700 hover:underline cursor-pointer"
            >
              Clear Comparison
            </button>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cobalt-800/20 bg-sand-100 font-mono uppercase">
                <th className="py-2.5 px-3">Metric</th>
                {comparedBuilders.map((b) => (
                  <th key={b.user_id} className="py-2.5 px-3 text-cobalt-950">
                    {b.full_name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-cobalt-800/15">
              <tr>
                <td className="py-2.5 px-3 font-mono text-cobalt-800/75">Skills</td>
                {comparedBuilders.map((b) => (
                  <td key={b.user_id} className="py-2.5 px-3">
                    {b.primary_skills.join(', ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono text-cobalt-800/75">Experience</td>
                {comparedBuilders.map((b) => (
                  <td key={b.user_id} className="py-2.5 px-3 font-semibold">
                    {b.experience_level}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono text-cobalt-800/75">Build Rating</td>
                {comparedBuilders.map((b) => (
                  <td key={b.user_id} className="py-2.5 px-3 font-mono font-bold">
                    {b.build_rating} BR
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono text-cobalt-800/75">Availability</td>
                {comparedBuilders.map((b) => (
                  <td key={b.user_id} className="py-2.5 px-3">
                    {b.availability}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono text-cobalt-800/75">Service Pricing</td>
                {comparedBuilders.map((b) => (
                  <td key={b.user_id} className="py-2.5 px-3 font-mono">
                    {b.services[0]?.price_label || 'Custom'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono text-cobalt-800/75">Portfolio Projects</td>
                {comparedBuilders.map((b) => (
                  <td key={b.user_id} className="py-2.5 px-3 font-mono">
                    {b.portfolio.length} ({b.completed_projects} completed)
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visible.map(({ saved, builder }) => {
          const isCompared = compareIds.includes(builder.user_id);
          return (
            <article key={saved.id} className="paper-sheet p-5 border border-cobalt-800/20 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-cobalt-950">
                    {builder.full_name}
                  </h3>
                  <p className="text-xs text-terracotta-700 font-semibold">{builder.title}</p>
                  <p className="text-[11px] font-mono text-cobalt-800/75 mt-1">
                    {builder.experience_level} · {builder.build_rating} BR · {builder.availability}
                  </p>
                </div>

                <label className="flex items-center gap-1.5 text-xs font-mono cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCompared}
                    onChange={() => toggleCompare(builder.user_id)}
                  />
                  <span>Compare</span>
                </label>
              </div>

              <div className="flex items-center gap-2 text-xs font-mono">
                <span className="text-cobalt-800/70">Folder:</span>
                <select
                  value={saved.folder}
                  onChange={async (e) => {
                    await updateSavedBuilderMeta(saved.id, { folder: e.target.value });
                    await onRefresh();
                  }}
                  className="px-2 py-1 bg-sand-100 border border-cobalt-800/25 text-cobalt-950"
                >
                  <option value="Shortlist">Shortlist</option>
                  <option value="Top Picks">Top Picks</option>
                  <option value="Future Projects">Future Projects</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-cobalt-800/15">
                <StampButton variant="terracotta" onClick={() => onSendRequest(builder)}>
                  Send Project Request
                </StampButton>
                <button
                  type="button"
                  onClick={() => navigate(`/builders/${builder.user_id}`)}
                  className="px-3 py-1.5 text-xs font-mono uppercase border border-cobalt-800 text-cobalt-950 hover:bg-sand-200 cursor-pointer"
                >
                  Open Profile
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(builder.user_id)}
                  className="ml-auto text-xs font-mono uppercase text-terracotta-700 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
