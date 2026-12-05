import React, { useEffect, useState } from 'react';
import { z } from 'zod';
import { api, ProjectBundle } from '../../api';
import { useAppStore } from '../../store/useAppStore';

interface Props {
  bundle: ProjectBundle;
  role: 'builder' | 'client';
}

const UrlSchema = z
  .string()
  .trim()
  .refine((val) => {
    if (!val) return true;
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Enter a valid link starting with https:// or http://');

export default function WorkbenchPreviewTab({ bundle, role }: Props) {
  const { setPreviewUrl, markPreviewVersion, submitFeedback } = useAppStore();
  const { project, daily_updates, preview_versions = [] } = bundle;
  const isBuilder = role === 'builder';

  const [urlInput, setUrlInput] = useState(project.preview_url || '');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [versionNote, setVersionNote] = useState('');
  const [device, setDevice] = useState<'desktop' | 'phone'>('desktop');
  const [iframeKey, setIframeKey] = useState(0);

  const [showScreenshotFallback, setShowScreenshotFallback] = useState(false);
  const [fallbackImgUrl, setFallbackImgUrl] = useState<string | null>(null);

  const [fbOpen, setFbOpen] = useState(false);
  const [fbPage, setFbPage] = useState('');
  const [fbText, setFbText] = useState('');

  useEffect(() => {
    setUrlInput(project.preview_url || '');
  }, [project.preview_url]);

  const latestWithMedia = [...daily_updates].reverse().find((u) => u.media_id);

  useEffect(() => {
    let alive = true;
    if (!showScreenshotFallback || !latestWithMedia?.media_id) return;
    api.getMediaUrl(latestWithMedia.media_id).then((u) => {
      if (alive) setFallbackImgUrl(u);
    });
    return () => {
      alive = false;
    };
  }, [showScreenshotFallback, latestWithMedia?.media_id]);

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setUrlError(null);
    const parsed = UrlSchema.safeParse(urlInput);
    if (!parsed.success) {
      setUrlError(parsed.error.issues[0]?.message || 'Invalid URL');
      return;
    }
    await setPreviewUrl(project.id, parsed.data || null);
    setIframeKey((k) => k + 1);
  };

  const handleMarkVersion = async () => {
    await markPreviewVersion(project.id, versionNote);
    setVersionNote('');
  };

  const latestVer = preview_versions[0];

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbText.trim()) return;
    const prefix = fbPage.trim() ? `[${fbPage.trim()}] ` : '';
    await submitFeedback(project.id, {
      target_type: 'preview',
      target_id: latestVer?.id || 'live-preview',
      target_label: latestVer ? `Preview v${latestVer.version}` : 'Live preview',
      preview_version_id: latestVer?.id,
      text: `${prefix}${fbText.trim()}`,
    });
    setFbPage('');
    setFbText('');
    setFbOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Builder URL + Version controls */}
      {isBuilder && (
        <div className="bg-sand-50 border border-sand-400 shadow-paper p-5 space-y-4">
          <form onSubmit={handleSaveUrl} className="space-y-2">
            <label htmlFor="prev-url" className="block text-[14px] font-semibold text-cobalt-800">
              Preview link
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="prev-url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://my-site.vercel.app"
                className="flex-1 min-w-[220px] min-h-[42px] border-2 border-cobalt-800 bg-sand-100 px-3 text-[15px] text-cobalt-800"
              />
              <button
                type="submit"
                className="min-h-[42px] px-5 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-[14px] font-medium hover:bg-terracotta-700 cursor-pointer"
              >
                Save
              </button>
            </div>
            {urlError && <p className="text-[14px] text-terracotta-700">{urlError}</p>}
            <p className="text-[13px] text-cobalt-800/80">
              Note: http://localhost links work only on your own computer. Use a deployed link so
              your client can open it too.
            </p>
          </form>

          {project.preview_url && (
            <div className="pt-3 border-t border-sand-400 space-y-3">
              <div className="flex flex-wrap gap-2">
                <input
                  value={versionNote}
                  onChange={(e) => setVersionNote(e.target.value)}
                  placeholder="What changed in this version? (optional)"
                  className="flex-1 min-w-[220px] min-h-[40px] border border-cobalt-800 bg-sand-100 px-3 text-[14px] text-cobalt-800"
                />
                <button
                  type="button"
                  onClick={handleMarkVersion}
                  className="min-h-[40px] px-4 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
                >
                  Mark as new version
                </button>
              </div>

              {preview_versions.length > 0 && (
                <div>
                  <p className="text-[14px] font-semibold text-cobalt-800 mb-1.5">Versions</p>
                  <ul className="space-y-1 text-[14px] text-cobalt-800">
                    {preview_versions.map((v) => (
                      <li key={v.id}>
                        <strong>v{v.version}</strong> · {v.created_at.slice(0, 10)} — {v.note}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Preview Frame Area */}
      {!project.preview_url ? (
        <div className="bg-sand-50 border border-sand-400 shadow-paper p-8 text-center space-y-4">
          <p className="text-[16px] text-cobalt-800">
            {isBuilder
              ? 'No live preview yet. Paste a link to your work in progress.'
              : 'Your builder has not added a live preview link yet.'}
          </p>
          {latestWithMedia && (
            <button
              type="button"
              onClick={() => setShowScreenshotFallback((s) => !s)}
              className="min-h-[40px] px-4 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium cursor-pointer"
            >
              {showScreenshotFallback ? 'Hide screenshot' : 'Show latest screenshot instead'}
            </button>
          )}
          {showScreenshotFallback && fallbackImgUrl && (
            <div className="mt-4 border border-sand-400 overflow-hidden max-w-xl mx-auto">
              <img
                src={fallbackImgUrl}
                alt="Latest project screenshot"
                className="w-full object-contain"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="bg-sand-50 border border-sand-400 shadow-paper p-4 space-y-3">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDevice('desktop')}
                className={`min-h-[40px] px-3.5 border border-cobalt-800 text-[14px] cursor-pointer ${
                  device === 'desktop'
                    ? 'bg-cobalt-600 text-sand-50'
                    : 'bg-sand-100 text-cobalt-800'
                }`}
              >
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setDevice('phone')}
                className={`min-h-[40px] px-3.5 border border-cobalt-800 text-[14px] cursor-pointer ${
                  device === 'phone'
                    ? 'bg-cobalt-600 text-sand-50'
                    : 'bg-sand-100 text-cobalt-800'
                }`}
              >
                Phone
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setIframeKey((k) => k + 1)}
                className="min-h-[40px] px-3.5 border border-cobalt-800 text-[14px] text-cobalt-800 cursor-pointer"
              >
                Refresh
              </button>
              <a
                href={project.preview_url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] inline-flex items-center px-4 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium hover:bg-cobalt-600 hover:text-sand-50"
              >
                Open in new tab
              </a>
            </div>
          </div>

          <div className="bg-sand-200 border border-sand-400 p-2 flex justify-center overflow-x-auto">
            <iframe
              key={`${project.preview_url}-${iframeKey}`}
              src={project.preview_url}
              title={`Live preview for ${project.title}`}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              referrerPolicy="no-referrer"
              loading="lazy"
              className={`bg-sand-50 border border-cobalt-800 ${
                device === 'phone' ? 'w-[375px] h-[600px]' : 'w-full h-[540px]'
              }`}
            />
          </div>

          <p className="text-[13px] text-cobalt-800/80">
            Not showing? Some sites do not allow preview here. Use Open in new tab.
          </p>

          {/* Client feedback on this preview version */}
          {!isBuilder && (
            <div className="pt-3 border-t border-sand-400 space-y-3">
              <button
                type="button"
                onClick={() => setFbOpen((s) => !s)}
                className="min-h-[42px] px-5 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-[14px] font-medium cursor-pointer"
              >
                Send feedback on this version
              </button>

              {fbOpen && (
                <form onSubmit={handleSendFeedback} className="space-y-3 bg-sand-100 p-4 border border-sand-400">
                  <input
                    value={fbPage}
                    onChange={(e) => setFbPage(e.target.value)}
                    placeholder="What page? e.g. Shop page"
                    className="w-full min-h-[40px] border border-cobalt-800 bg-sand-50 px-3 text-[14px] text-cobalt-800"
                  />
                  <textarea
                    rows={3}
                    value={fbText}
                    onChange={(e) => setFbText(e.target.value)}
                    placeholder="What would you change?"
                    className="w-full border border-cobalt-800 bg-sand-50 p-3 text-[15px] text-cobalt-800"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 bg-cobalt-600 text-sand-50 text-[14px] font-medium cursor-pointer"
                  >
                    Send feedback
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
