import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Edit3,
  Film,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Loader2,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import ThemedSelect from '../ThemedSelect.jsx';
import {
  ConfirmDialog,
  Drawer,
  EmptyState,
  StatusBadge,
  SubTabBar,
  Toggle,
} from './AdminUi.jsx';
import { apiRequest, formatBytes, formatDate } from '../../api/client.js';
import { COURSE_BOARDS } from '../../config/site.js';

const EMPTY_CHAPTER = {
  title: '',
  subtitle: '',
  board: 'ICSE',
  level: '',
  feeLabel: '',
  description: '',
  isPaid: true,
  firstVideoFree: false,
  order: 0,
  isPublished: true,
};

const EMPTY_VIDEO = {
  title: '',
  subtitle: '',
  description: '',
  board: 'ICSE',
  level: '',
  isStandalone: false,
  chapterId: '',
  isPaid: true,
  feeLabel: '',
  order: 0,
  isPublished: true,
  sourceMode: 'upload', // 'upload' | 'url'
  youtubeUrl: '',
};

/**
 * Resumable chunked direct Browser -> YouTube uploader (8 MB chunks, auto-retry on network blip).
 * Zero video bytes ever pass through Render!
 */
async function uploadFileToYouTubeResumable({ uploadUrl, file, onProgress, abortSignal }) {
  const CHUNK_SIZE = 8 * 1024 * 1024; // 8 MB (multiple of 256 KB required by YouTube)
  const total = file.size;
  let offset = 0;
  let retries = 0;

  while (offset < total) {
    if (abortSignal?.aborted) throw new Error('Upload cancelled.');

    const end = Math.min(offset + CHUNK_SIZE, total);
    const chunk = file.slice(offset, end);

    try {
      const result = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', uploadUrl, true);
        xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');
        xhr.setRequestHeader('Content-Range', `bytes ${offset}-${end - 1}/${total}`);

        if (abortSignal) {
          abortSignal.addEventListener('abort', () => xhr.abort(), { once: true });
        }

        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            onProgress?.({
              loaded: offset + ev.loaded,
              total,
              pct: Math.min(99, Math.round(((offset + ev.loaded) / total) * 100)),
            });
          }
        };

        xhr.onload = () => {
          if (xhr.status === 200 || xhr.status === 201) {
            try {
              const json = JSON.parse(xhr.responseText || '{}');
              resolve({ done: true, id: json.id });
            } catch {
              reject(new Error('YouTube finished uploading but returned an invalid response.'));
            }
          } else if (xhr.status === 308) {
            const range = xhr.getResponseHeader('Range');
            const m = range && range.match(/bytes=0-(\d+)/);
            const nextOffset = m ? Number(m[1]) + 1 : end;
            resolve({ done: false, nextOffset });
          } else {
            reject(
              new Error(`YouTube rejected chunk (HTTP ${xhr.status}): ${xhr.responseText?.slice(0, 140) || ''}`)
            );
          }
        };

        xhr.onerror = () => reject(new Error('NETWORK_BLIP'));
        xhr.onabort = () => reject(new Error('Upload cancelled.'));
        xhr.send(chunk);
      });

      retries = 0;
      if (result.done) {
        onProgress?.({ loaded: total, total, pct: 100 });
        return result.id;
      }
      offset = result.nextOffset;
    } catch (err) {
      if (err.message === 'Upload cancelled.') throw err;
      if (err.message === 'NETWORK_BLIP' && retries < 4) {
        retries += 1;
        await new Promise((r) => setTimeout(r, 1500 * retries));
        continue;
      }
      throw err;
    }
  }

  throw new Error('Upload ended unexpectedly without receiving a YouTube Video ID.');
}

function getVideoDuration(file) {
  return new Promise((resolve) => {
    try {
      const url = URL.createObjectURL(file);
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.onloadedmetadata = () => {
        URL.revokeObjectURL(url);
        resolve(Math.floor(vid.duration || 0));
      };
      vid.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      vid.src = url;
    } catch {
      resolve(0);
    }
  });
}

export default function AdminVideosTab({
  chapters = [],
  videos = [],
  grants = [],
  config = {},
  loading = false,
  onReload,
  onOpenGrant,
  onPlayVideo,
  showToast,
  drawerSignal = 0,
}) {
  const [subTab, setSubTab] = useState('chapters'); // 'chapters' | 'videos' | 'grants'
  const [search, setSearch] = useState('');
  const [chapterFilter, setChapterFilter] = useState('all'); // 'all' | 'standalone' | <chapterId>

  // Chapter drawer
  const [chDrawerOpen, setChDrawerOpen] = useState(false);
  const [editingChId, setEditingChId] = useState(null);
  const [chForm, setChForm] = useState(EMPTY_CHAPTER);
  const [chThumb, setChThumb] = useState(null);
  const [chThumbPreview, setChThumbPreview] = useState('');
  const [chBusy, setChBusy] = useState(false);

  // Video drawer + direct YouTube upload
  const [vidDrawerOpen, setVidDrawerOpen] = useState(false);
  const [editingVidId, setEditingVidId] = useState(null);
  const [vidForm, setVidForm] = useState(EMPTY_VIDEO);
  const [vidThumb, setVidThumb] = useState(null);
  const [vidThumbPreview, setVidThumbPreview] = useState('');
  const [vidFile, setVidFile] = useState(null);
  const [vidBusy, setVidBusy] = useState(false);
  const [uploadState, setUploadState] = useState(null); // { pct, loaded, total, phase }
  const abortRef = useRef(null);

  // Confirm delete / revoke
  const [deleteChTarget, setDeleteChTarget] = useState(null);
  const [deleteVidTarget, setDeleteVidTarget] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const boardOptions = useMemo(
    () => COURSE_BOARDS.map((b) => ({ value: b, label: b })),
    []
  );

  const chapterSelectOptions = useMemo(
    () =>
      chapters.map((c) => ({
        value: c._id,
        label: c.title,
        sub: `${c.board} • ${c.videoCount || 0} video(s)`,
        badge: c.isPaid ? c.feeLabel || 'Paid' : 'Free',
      })),
    [chapters]
  );

  // Warn teacher before accidentally closing the browser tab while uploading 0% -> 100%!
  useEffect(() => {
    if (!uploadState || uploadState.pct >= 100) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = 'Video upload is in progress. Closing this tab will cancel the upload.';
      return e.returnValue;
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [uploadState]);

  useEffect(() => {
    if (drawerSignal > 0) {
      openNewVideo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawerSignal]);

  const filteredChapters = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return chapters;
    return chapters.filter(
      (c) =>
        (c.title || '').toLowerCase().includes(q) ||
        (c.subtitle || '').toLowerCase().includes(q) ||
        (c.board || '').toLowerCase().includes(q)
    );
  }, [chapters, search]);

  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => {
      if (chapterFilter === 'standalone' && !v.isStandalone) return false;
      if (chapterFilter !== 'all' && chapterFilter !== 'standalone' && String(v.chapterId) !== chapterFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (v.title || '').toLowerCase().includes(q) ||
        (v.subtitle || '').toLowerCase().includes(q) ||
        (v.chapterTitle || '').toLowerCase().includes(q)
      );
    });
  }, [videos, chapterFilter, search]);

  const filteredGrants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return grants;
    return grants.filter(
      (g) =>
        (g.email || '').toLowerCase().includes(q) ||
        (g.chapterId?.title || '').toLowerCase().includes(q) ||
        (g.videoId?.title || '').toLowerCase().includes(q)
    );
  }, [grants, search]);

  useEffect(() => {
    if (!chThumb) return undefined;
    const url = URL.createObjectURL(chThumb);
    setChThumbPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [chThumb]);

  useEffect(() => {
    if (!vidThumb) return undefined;
    const url = URL.createObjectURL(vidThumb);
    setVidThumbPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [vidThumb]);

  function openNewChapter() {
    setEditingChId(null);
    setChThumb(null);
    setChThumbPreview('');
    setChForm({ ...EMPTY_CHAPTER, order: chapters.length });
    setChDrawerOpen(true);
  }

  function openEditChapter(c) {
    setEditingChId(c._id);
    setChThumb(null);
    setChThumbPreview(c.thumbnailUrl || '');
    setChForm({
      title: c.title || '',
      subtitle: c.subtitle || '',
      board: c.board || 'ICSE',
      level: c.level || '',
      feeLabel: c.feeLabel || '',
      description: c.description || '',
      isPaid: c.isPaid !== false,
      firstVideoFree: Boolean(c.firstVideoFree),
      order: c.order || 0,
      isPublished: c.isPublished !== false,
    });
    setChDrawerOpen(true);
  }

  function openNewVideo(preselectedChapterId = '') {
    setEditingVidId(null);
    setVidThumb(null);
    setVidThumbPreview('');
    setVidFile(null);
    setUploadState(null);
    setVidForm({
      ...EMPTY_VIDEO,
      isStandalone: !preselectedChapterId && chapters.length === 0,
      chapterId: preselectedChapterId || chapters[0]?._id || '',
      sourceMode: config.youtubeConfigured ? 'upload' : 'url',
      order: preselectedChapterId
        ? videos.filter((v) => String(v.chapterId) === String(preselectedChapterId)).length
        : 0,
    });
    setVidDrawerOpen(true);
  }

  function openEditVideo(v) {
    setEditingVidId(v._id);
    setVidThumb(null);
    setVidThumbPreview(v.thumbnailUrl || '');
    setVidFile(null);
    setUploadState(null);
    setVidForm({
      title: v.title || '',
      subtitle: v.subtitle || '',
      description: v.description || '',
      board: v.board || 'ICSE',
      level: v.level || '',
      isStandalone: Boolean(v.isStandalone || !v.chapterId),
      chapterId: v.chapterId || '',
      isPaid: v.isPaid !== false,
      feeLabel: v.feeLabel || '',
      order: v.order || 0,
      isPublished: v.isPublished !== false,
      sourceMode: 'url',
      youtubeUrl: '',
    });
    setVidDrawerOpen(true);
  }

  async function handleSaveChapter(e) {
    e.preventDefault();
    setChBusy(true);
    try {
      const fd = new FormData();
      Object.entries(chForm).forEach(([k, v]) => fd.append(k, String(v)));
      if (chThumb) fd.append('thumbnail', chThumb);

      const res = editingChId
        ? await apiRequest(`/videos/admin/chapters/${editingChId}`, {
            method: 'PUT',
            body: fd,
            isFormData: true,
          })
        : await apiRequest('/videos/admin/chapters', {
            method: 'POST',
            body: fd,
            isFormData: true,
          });
      showToast(res.message || 'Chapter saved.');
      setChDrawerOpen(false);
      onReload?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setChBusy(false);
    }
  }

  async function handleSaveVideo(e) {
    e.preventDefault();
    if (!vidForm.isStandalone && !vidForm.chapterId) {
      showToast('Please select a chapter (or toggle Standalone Video).', 'error');
      return;
    }

    setVidBusy(true);
    try {
      let youtubeVideoId = '';
      let durationSeconds = 0;

      // Upload new video file straight to YouTube (Unlisted, resumable)
      if (!editingVidId && vidForm.sourceMode === 'upload') {
        if (!vidFile) {
          showToast('Please select a video file to upload.', 'error');
          setVidBusy(false);
          return;
        }
        durationSeconds = await getVideoDuration(vidFile);
        setUploadState({ pct: 0, loaded: 0, total: vidFile.size, phase: 'Preparing YouTube upload...' });

        const { uploadUrl } = await apiRequest('/videos/admin/youtube/init-upload', {
          method: 'POST',
          body: {
            title: vidForm.title,
            description: vidForm.description || vidForm.subtitle || '',
            fileSize: vidFile.size,
            mimeType: vidFile.type || 'video/mp4',
          },
        });

        abortRef.current = new AbortController();
        setUploadState({ pct: 0, loaded: 0, total: vidFile.size, phase: 'Uploading directly to YouTube (keep tab open)...' });

        youtubeVideoId = await uploadFileToYouTubeResumable({
          uploadUrl,
          file: vidFile,
          abortSignal: abortRef.current.signal,
          onProgress: (prog) =>
            setUploadState({
              ...prog,
              phase:
                prog.pct >= 100
                  ? 'Upload complete! Saving thumbnail & lecture...'
                  : 'Uploading directly to YouTube (keep tab open)...',
            }),
        });
      } else if (!editingVidId) {
        youtubeVideoId = vidForm.youtubeUrl.trim();
        if (!youtubeVideoId) {
          showToast('Please paste an Unlisted YouTube link or Video ID.', 'error');
          setVidBusy(false);
          return;
        }
      }

      const fd = new FormData();
      fd.append('title', vidForm.title);
      fd.append('subtitle', vidForm.subtitle);
      fd.append('description', vidForm.description);
      fd.append('board', vidForm.board);
      fd.append('level', vidForm.level);
      fd.append('isStandalone', String(vidForm.isStandalone));
      if (!vidForm.isStandalone) fd.append('chapterId', vidForm.chapterId);
      fd.append('isPaid', String(vidForm.isPaid));
      if (vidForm.isStandalone && vidForm.isPaid) fd.append('feeLabel', vidForm.feeLabel);
      fd.append('order', String(vidForm.order || 0));
      fd.append('isPublished', String(vidForm.isPublished));
      if (youtubeVideoId) fd.append('youtubeVideoId', youtubeVideoId);
      if (vidForm.sourceMode === 'url' && vidForm.youtubeUrl.trim() && editingVidId) {
        fd.append('youtubeUrl', vidForm.youtubeUrl.trim());
      }
      if (durationSeconds > 0) fd.append('durationSeconds', String(durationSeconds));
      if (vidThumb) fd.append('thumbnail', vidThumb);

      const res = editingVidId
        ? await apiRequest(`/videos/admin/videos/${editingVidId}`, {
            method: 'PUT',
            body: fd,
            isFormData: true,
          })
        : await apiRequest('/videos/admin/videos', {
            method: 'POST',
            body: fd,
            isFormData: true,
          });

      showToast(res.message || 'Video lecture saved!');
      setUploadState(null);
      setVidDrawerOpen(false);
      setVidFile(null);
      setVidThumb(null);
      onReload?.();
    } catch (err) {
      setUploadState(null);
      showToast(err.message || 'Upload failed.', 'error');
    } finally {
      setVidBusy(false);
      abortRef.current = null;
    }
  }

  async function confirmDeleteChapter() {
    if (!deleteChTarget) return;
    setConfirmBusy(true);
    try {
      const res = await apiRequest(`/videos/admin/chapters/${deleteChTarget._id}`, {
        method: 'DELETE',
      });
      showToast(res.message || 'Chapter deleted.');
      setDeleteChTarget(null);
      onReload?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setConfirmBusy(false);
    }
  }

  async function confirmDeleteVideo() {
    if (!deleteVidTarget) return;
    setConfirmBusy(true);
    try {
      const res = await apiRequest(`/videos/admin/videos/${deleteVidTarget._id}`, {
        method: 'DELETE',
      });
      showToast(res.message || 'Video deleted.');
      setDeleteVidTarget(null);
      onReload?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setConfirmBusy(false);
    }
  }

  async function confirmRevokeGrant() {
    if (!revokeTarget) return;
    setConfirmBusy(true);
    try {
      const res = await apiRequest(`/videos/admin/grants/${revokeTarget._id}`, {
        method: 'DELETE',
      });
      showToast(res.message || 'Video access revoked.');
      setRevokeTarget(null);
      onReload?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Integration Status Banner */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 font-semibold ${
            config.youtubeConfigured ? 'text-emerald-wa' : 'text-amber-800'
          }`}
        >
          {config.youtubeConfigured ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4 text-gold" />
          )}
          YouTube Direct Upload:{' '}
          {config.youtubeConfigured ? 'Connected (Unlisted)' : 'Pending youtube:auth token'}
        </span>
        <span className="text-line">|</span>
        <span
          className={`inline-flex items-center gap-1.5 font-semibold ${
            config.cloudinaryConfigured ? 'text-emerald-wa' : 'text-amber-800'
          }`}
        >
          {config.cloudinaryConfigured ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4 text-gold" />
          )}
          Cloudinary Thumbnails:{' '}
          {config.cloudinaryConfigured ? 'Connected' : 'Pending CLOUDINARY_* keys (using fallback)'}
        </span>
      </div>

      {/* Sub-tabs & Primary Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <SubTabBar
          active={subTab}
          onChange={setSubTab}
          tabs={[
            { id: 'chapters', label: 'Chapters', count: chapters.length },
            { id: 'videos', label: 'Videos', count: videos.length },
            { id: 'grants', label: 'Video Grants', count: grants.length },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search videos..."
              className="w-full rounded-xl border border-line bg-white pl-8 pr-3 py-2 text-xs focus:border-navy focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => onOpenGrant()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-wa px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#146340]"
          >
            <KeyRound className="h-3.5 w-3.5" /> Grant Access
          </button>
          <button
            type="button"
            onClick={openNewChapter}
            className="inline-flex items-center gap-1.5 rounded-xl border border-navy bg-white px-3.5 py-2 text-xs font-semibold text-navy hover:bg-parchment"
          >
            <FolderOpen className="h-3.5 w-3.5 text-gold" /> New Chapter
          </button>
          <button
            type="button"
            onClick={() => openNewVideo()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-navy-soft"
          >
            <CloudUpload className="h-3.5 w-3.5 text-gold-light" /> Upload Video
          </button>
        </div>
      </div>

      {/* CHAPTERS VIEW */}
      {subTab === 'chapters' && (
        loading ? (
          <p className="text-sm text-slate-500 py-8 text-center">Loading chapters...</p>
        ) : filteredChapters.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title="No video chapters yet"
            description="Create a paid chapter category (e.g. 'The Tempest — Act 1'), toggle whether its first video is free, and upload lectures inside it."
            actionLabel="Create First Chapter"
            onAction={openNewChapter}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredChapters.map((c) => (
              <article
                key={c._id}
                className="rounded-2xl border border-line bg-white overflow-hidden shadow-xs flex flex-col justify-between card-lift"
              >
                <div>
                  <div className="aspect-video bg-navy-mesh relative overflow-hidden flex items-center justify-center">
                    {c.thumbnailUrl ? (
                      <img
                        src={c.thumbnailUrl}
                        alt={c.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Film className="h-10 w-10 text-gold-light/70" />
                    )}
                    <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                      <StatusBadge>{c.board}</StatusBadge>
                      {c.firstVideoFree && (
                        <StatusBadge tone="success">
                          <Sparkles className="h-3 w-3" /> 1st Video Free
                        </StatusBadge>
                      )}
                    </div>
                    <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-black/75 px-2 py-0.5 text-[11px] font-bold text-white">
                      {c.videoCount || 0} video{c.videoCount === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge tone={c.isPaid ? 'gold' : 'success'}>
                        {c.isPaid ? c.feeLabel || 'Paid Chapter' : 'Free Chapter'}
                      </StatusBadge>
                      {!c.isPublished && <StatusBadge tone="muted">Draft</StatusBadge>}
                    </div>
                    <h3 className="font-display text-base font-bold text-navy leading-snug">
                      {c.title}
                    </h3>
                    {c.subtitle && <p className="text-xs text-slate-500 line-clamp-2">{c.subtitle}</p>}
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-line flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-emerald-wa">
                    {c.enrolledCount || 0} granted
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openNewVideo(c._id)}
                      title="Add video to this chapter"
                      className="rounded-lg p-1.5 text-navy hover:bg-parchment"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenGrant('', `vchapter:${c._id}`)}
                      title="Grant chapter access to student"
                      className="rounded-lg p-1.5 text-emerald-wa hover:bg-emerald-50"
                    >
                      <KeyRound className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditChapter(c)}
                      title="Edit chapter"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-parchment hover:text-navy"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteChTarget(c)}
                      title="Delete chapter"
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      )}

      {/* VIDEOS VIEW */}
      {subTab === 'videos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setChapterFilter('all')}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold border ${
                chapterFilter === 'all'
                  ? 'bg-navy text-white border-navy'
                  : 'bg-white text-slate-600 border-line'
              }`}
            >
              All ({videos.length})
            </button>
            <button
              type="button"
              onClick={() => setChapterFilter('standalone')}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold border ${
                chapterFilter === 'standalone'
                  ? 'bg-navy text-white border-navy'
                  : 'bg-white text-slate-600 border-line'
              }`}
            >
              Standalone
            </button>
            {chapters.map((c) => (
              <button
                key={c._id}
                type="button"
                onClick={() => setChapterFilter(c._id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold border ${
                  chapterFilter === c._id
                    ? 'bg-navy text-white border-navy'
                    : 'bg-white text-slate-600 border-line'
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>

          {filteredVideos.length === 0 ? (
            <EmptyState
              icon={Film}
              title="No videos yet"
              description="Upload a lecture directly to your YouTube account (Unlisted) or add a standalone paid video."
              actionLabel="Upload Video"
              onAction={() => openNewVideo()}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredVideos.map((v) => (
                <article
                  key={v._id}
                  className="rounded-2xl border border-line bg-white overflow-hidden shadow-xs flex flex-col justify-between card-lift"
                >
                  <div>
                    <div className="aspect-video bg-navy-mesh relative overflow-hidden group">
                      {v.thumbnailUrl ? (
                        <img
                          src={v.thumbnailUrl}
                          alt={v.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Film className="h-9 w-9 text-gold-light/70" />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => onPlayVideo({ id: v._id, title: v.title })}
                        className="absolute inset-0 bg-black/30 opacity-90 group-hover:bg-black/40 flex items-center justify-center transition-colors"
                        aria-label={`Play ${v.title}`}
                      >
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold text-navy-deep shadow-xl">
                          <Play className="h-5 w-5 ml-0.5 fill-current" />
                        </span>
                      </button>
                    </div>
                    <div className="p-4 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        {v.isStandalone ? (
                          <StatusBadge tone={v.isPaid ? 'gold' : 'success'}>
                            {v.isPaid ? `Standalone • ${v.feeLabel || 'Paid'}` : 'Free Video'}
                          </StatusBadge>
                        ) : (
                          <StatusBadge>
                            <Link2 className="h-3 w-3" /> {v.chapterTitle || 'Chapter'}
                          </StatusBadge>
                        )}
                        <span className="text-[10px] text-slate-400">#{v.order ?? 0}</span>
                      </div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-navy leading-snug">
                        {v.title}
                      </h3>
                      {v.subtitle && <p className="text-xs text-slate-500 line-clamp-2">{v.subtitle}</p>}
                    </div>
                  </div>
                  <div className="px-4 py-2.5 border-t border-line flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">
                      {v.isStandalone ? `${v.enrolledCount || 0} granted` : 'Chapter Access'}
                    </span>
                    <div className="flex items-center gap-1">
                      {v.isStandalone && v.isPaid && (
                        <button
                          type="button"
                          onClick={() => onOpenGrant('', `video:${v._id}`)}
                          title="Grant standalone video access"
                          className="rounded-lg p-1.5 text-emerald-wa hover:bg-emerald-50"
                        >
                          <KeyRound className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditVideo(v)}
                        title="Edit video"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-parchment hover:text-navy"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteVidTarget(v)}
                        title="Delete video"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIDEO GRANTS VIEW */}
      {subTab === 'grants' && (
        filteredGrants.length === 0 ? (
          <EmptyState
            icon={KeyRound}
            title="No video grants yet"
            description="Unlock a paid video chapter (grants all videos inside it) or a standalone paid video for a student."
            actionLabel="Grant Video Access"
            onAction={() => onOpenGrant()}
          />
        ) : (
          <div className="rounded-2xl border border-line bg-white overflow-x-auto shadow-xs">
            <table className="w-full text-sm">
              <thead className="bg-parchment text-left text-[11px] uppercase tracking-wider text-slate-600 border-b border-line">
                <tr>
                  <th className="px-5 py-3">Student Email ID</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Chapter / Video</th>
                  <th className="px-5 py-3">Paid</th>
                  <th className="px-5 py-3">Granted</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredGrants.map((g) => {
                  const item = g.targetType === 'chapter' ? g.chapterId : g.videoId;
                  return (
                    <tr key={g._id} className="hover:bg-parchment/30">
                      <td className="px-5 py-3 font-semibold text-navy text-xs sm:text-sm">
                        {g.email}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge tone={g.targetType === 'chapter' ? 'neutral' : 'gold'}>
                          {g.targetType === 'chapter' ? 'Chapter' : 'Standalone'}
                        </StatusBadge>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-700 font-medium">
                        {item?.title || 'Deleted item'}
                      </td>
                      <td className="px-5 py-3 text-xs font-bold text-emerald-wa tabular-nums">
                        {g.amountPaid !== null && g.amountPaid !== undefined
                          ? `₹${Number(g.amountPaid).toLocaleString('en-IN')}`
                          : item?.feeLabel || 'Listed'}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500">
                        {formatDate(g.grantedAt)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setRevokeTarget(g)}
                          className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          Revoke
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* CHAPTER DRAWER */}
      <Drawer
        open={chDrawerOpen}
        onClose={() => setChDrawerOpen(false)}
        title={editingChId ? 'Edit Video Chapter' : 'Create Video Chapter'}
        subtitle="Group related videos under one paid chapter category"
        icon={FolderOpen}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setChDrawerOpen(false)}
              className="rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="chapter-drawer-form"
              disabled={chBusy}
              className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft disabled:opacity-60"
            >
              {chBusy ? 'Saving...' : editingChId ? 'Save Chapter' : 'Create Chapter'}
            </button>
          </div>
        }
      >
        <form id="chapter-drawer-form" onSubmit={handleSaveChapter} className="space-y-4">
          {/* Card 1: Chapter Details */}
          <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-3.5 shadow-[0_1px_2px_rgba(80,9,14,0.03)]">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold">
              Chapter Details
            </p>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Chapter Title *</label>
              <input
                type="text"
                required
                value={chForm.title}
                onChange={(e) => setChForm({ ...chForm, title: e.target.value })}
                placeholder="e.g., Chapter 1 — The Tempest Act I"
                className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Subtitle</label>
              <input
                type="text"
                value={chForm.subtitle}
                onChange={(e) => setChForm({ ...chForm, subtitle: e.target.value })}
                placeholder="e.g., 5 complete scene-by-scene lecture videos"
                className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 transition-all"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="relative z-30">
                <label className="block text-xs font-semibold text-navy mb-1">Board</label>
                <ThemedSelect
                  value={chForm.board}
                  onChange={(val) => setChForm({ ...chForm, board: val })}
                  options={boardOptions}
                  variant="light"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy mb-1">Class / Level</label>
                <input
                  type="text"
                  value={chForm.level}
                  onChange={(e) => setChForm({ ...chForm, level: e.target.value })}
                  placeholder="e.g., Classes XI–XII"
                  className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Description</label>
              <textarea
                rows={3}
                value={chForm.description}
                onChange={(e) => setChForm({ ...chForm, description: e.target.value })}
                placeholder="What will students master inside this chapter?"
                className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 transition-all"
              />
            </div>
          </div>

          {/* Card 2: Pricing & Free Preview Rule */}
          <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-3 shadow-[0_1px_2px_rgba(80,9,14,0.03)]">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold">
              Pricing &amp; Preview Access
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-navy mb-1">
                  Chapter Fee Label
                </label>
                <input
                  type="text"
                  value={chForm.feeLabel}
                  onChange={(e) => setChForm({ ...chForm, feeLabel: e.target.value })}
                  placeholder="e.g., ₹599"
                  className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy mb-1">Sort Order</label>
                <input
                  type="number"
                  value={chForm.order}
                  onChange={(e) => setChForm({ ...chForm, order: e.target.value })}
                  className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-navy transition-all"
                />
              </div>
            </div>

            <Toggle
              checked={chForm.isPaid}
              onChange={(val) => setChForm({ ...chForm, isPaid: val })}
              label="Paid Chapter (default ON)"
              sub="Students must buy the chapter on WhatsApp to unlock all videos inside."
            />

            {chForm.isPaid && (
              <Toggle
                checked={chForm.firstVideoFree}
                onChange={(val) => setChForm({ ...chForm, firstVideoFree: val })}
                label="Make First Video Public / Free"
                sub="Anyone can watch Video #1 free as a preview. Remaining videos stay locked until paid."
              />
            )}
          </div>

          {/* Card 3: Cover Thumbnail & Visibility */}
          <div className="rounded-2xl border border-line bg-white p-4 sm:p-5 space-y-3 shadow-[0_1px_2px_rgba(80,9,14,0.03)]">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold">
              Cover Thumbnail &amp; Visibility
            </p>
            <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-gold/45 bg-paper overflow-hidden hover:border-gold hover:bg-parchment/40 transition-all">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setChThumb(e.target.files?.[0] || null)}
                className="sr-only"
              />
              {chThumbPreview ? (
                <div className="relative aspect-video bg-navy-deep">
                  <img
                    src={chThumbPreview}
                    alt="Chapter thumbnail preview"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white">
                    Click to replace
                  </span>
                </div>
              ) : (
                <div className="p-6 text-center">
                  <span className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 border border-gold/30 text-gold">
                    <ImageIcon className="h-5 w-5" />
                  </span>
                  <p className="text-xs font-semibold text-navy">
                    Upload Chapter Thumbnail
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Stored on Cloudinary &bull; JPG, PNG, or WebP (max 5 MB, 16:9 recommended)
                  </p>
                </div>
              )}
            </label>

            <Toggle
              checked={chForm.isPublished}
              onChange={(val) => setChForm({ ...chForm, isPublished: val })}
              label="Published on Website"
              sub="Show this chapter on the Courses page and Student Dashboard."
            />
          </div>
        </form>
      </Drawer>

      {/* VIDEO UPLOAD / EDIT DRAWER */}
      <Drawer
        open={vidDrawerOpen}
        onClose={() => {
          if (vidBusy) return;
          setVidDrawerOpen(false);
        }}
        title={editingVidId ? 'Edit Video Lecture' : 'Upload Video Lecture'}
        subtitle="Uploads directly from browser to YouTube (Unlisted) — zero load on Render"
        icon={CloudUpload}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (abortRef.current) abortRef.current.abort();
                else setVidDrawerOpen(false);
              }}
              className="rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-semibold text-slate-600"
            >
              {vidBusy && uploadState ? 'Cancel Upload' : 'Cancel'}
            </button>
            <button
              type="submit"
              form="video-drawer-form"
              disabled={vidBusy}
              className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy-soft disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              {vidBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {vidBusy
                ? uploadState
                  ? `Uploading ${uploadState.pct}%...`
                  : 'Saving...'
                : editingVidId
                  ? 'Save Changes'
                  : 'Upload & Publish Video'}
            </button>
          </div>
        }
      >
        <form id="video-drawer-form" onSubmit={handleSaveVideo} className="space-y-4">
          {uploadState && (
            <div className="rounded-xl border border-gold bg-amber-50 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-navy">
                <span>{uploadState.phase}</span>
                <span className="tabular-nums">{uploadState.pct}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-white overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-wa transition-all"
                  style={{ width: `${uploadState.pct}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-600">
                {formatBytes(uploadState.loaded)} / {formatBytes(uploadState.total)} &bull; Keep
                this tab open until 100%. Once complete, YouTube finishes HD processing on its own.
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Video Title *</label>
            <input
              type="text"
              required
              value={vidForm.title}
              onChange={(e) => setVidForm({ ...vidForm, title: e.target.value })}
              placeholder="e.g., Part 1 — Opening Storm Scene Analysis"
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Subtitle (optional)
            </label>
            <input
              type="text"
              value={vidForm.subtitle}
              onChange={(e) => setVidForm({ ...vidForm, subtitle: e.target.value })}
              placeholder="e.g., Line-by-line explanation with key quotations"
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm"
            />
          </div>

          <Toggle
            checked={vidForm.isStandalone}
            onChange={(val) =>
              setVidForm((p) => ({
                ...p,
                isStandalone: val,
                chapterId: val ? '' : p.chapterId || chapters[0]?._id || '',
              }))
            }
            label="Standalone Video (not inside a chapter)"
            sub={
              vidForm.isStandalone
                ? 'Students buy & unlock this single video individually.'
                : 'Placed inside a chapter — chapter buyers unlock all videos in that chapter.'
            }
          />

          {!vidForm.isStandalone ? (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 relative z-30">
              <div className="sm:col-span-9">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Select Chapter *
                </label>
                <ThemedSelect
                  value={vidForm.chapterId}
                  onChange={(val) => setVidForm({ ...vidForm, chapterId: val })}
                  options={chapterSelectOptions}
                  placeholder="Choose a chapter..."
                  searchable
                  emptyText="Create a chapter first."
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Order</label>
                <input
                  type="number"
                  value={vidForm.order}
                  onChange={(e) => setVidForm({ ...vidForm, order: e.target.value })}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-gold/30 bg-parchment/50 p-4">
              <Toggle
                checked={vidForm.isPaid}
                onChange={(val) => setVidForm({ ...vidForm, isPaid: val })}
                label="Paid Video (default ON)"
                sub="Turn OFF to make this standalone video free for everyone."
              />
              {vidForm.isPaid && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Video Fee Label
                  </label>
                  <input
                    type="text"
                    value={vidForm.feeLabel}
                    onChange={(e) => setVidForm({ ...vidForm, feeLabel: e.target.value })}
                    placeholder="e.g., ₹249"
                    className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 relative z-20">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Board</label>
              <ThemedSelect
                value={vidForm.board}
                onChange={(val) => setVidForm({ ...vidForm, board: val })}
                options={boardOptions}
                variant="light"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Class / Level</label>
              <input
                type="text"
                value={vidForm.level}
                onChange={(e) => setVidForm({ ...vidForm, level: e.target.value })}
                placeholder="e.g., Class XII"
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description (optional)
            </label>
            <textarea
              rows={2}
              value={vidForm.description}
              onChange={(e) => setVidForm({ ...vidForm, description: e.target.value })}
              className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-sm"
            />
          </div>

          {/* Thumbnail Upload (Cloudinary + YouTube) */}
          <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-gold/45 bg-white overflow-hidden hover:border-gold hover:bg-parchment/40 transition-all">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setVidThumb(e.target.files?.[0] || null)}
              className="sr-only"
            />
            {vidThumbPreview ? (
              <div className="relative aspect-video bg-navy-deep">
                <img
                  src={vidThumbPreview}
                  alt="Video thumbnail preview"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-2.5 right-2.5 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-white">
                  Click to replace
                </span>
              </div>
            ) : (
              <div className="p-5 text-center">
                <span className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 border border-gold/30 text-gold">
                  <ImageIcon className="h-5 w-5" />
                </span>
                <p className="text-xs font-semibold text-navy">
                  Upload Video Thumbnail (Cloudinary + YouTube)
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  JPG, PNG, or WebP (max 5 MB, 16:9 recommended)
                </p>
              </div>
            )}
          </label>

          {/* Video File or Paste Unlisted URL */}
          {!editingVidId && (
            <div className="space-y-3 pt-2 border-t border-line">
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-parchment p-1">
                <button
                  type="button"
                  onClick={() => setVidForm({ ...vidForm, sourceMode: 'upload' })}
                  className={`rounded-lg py-1.5 text-xs font-semibold ${
                    vidForm.sourceMode === 'upload'
                      ? 'bg-navy text-white'
                      : 'text-slate-600'
                  }`}
                >
                  Upload Video to YouTube
                </button>
                <button
                  type="button"
                  onClick={() => setVidForm({ ...vidForm, sourceMode: 'url' })}
                  className={`rounded-lg py-1.5 text-xs font-semibold ${
                    vidForm.sourceMode === 'url' ? 'bg-navy text-white' : 'text-slate-600'
                  }`}
                >
                  Paste Unlisted Link
                </button>
              </div>

              {vidForm.sourceMode === 'upload' ? (
                <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-navy/35 bg-white p-5 text-center hover:border-gold">
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => setVidFile(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                  <CloudUpload className="mx-auto h-7 w-7 text-navy mb-1.5" />
                  {vidFile ? (
                    <>
                      <p className="text-xs font-bold text-emerald-wa">{vidFile.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatBytes(vidFile.size)} &bull; Uploads directly to YouTube as Unlisted
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-semibold text-navy">
                        Select Video File (MP4, MOV, MKV, WebM — up to 12 hrs)
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Direct browser upload — Render server never handles heavy video data
                      </p>
                    </>
                  )}
                </label>
              ) : (
                <input
                  type="text"
                  value={vidForm.youtubeUrl}
                  onChange={(e) => setVidForm({ ...vidForm, youtubeUrl: e.target.value })}
                  placeholder="https://youtu.be/... or 11-char YouTube Video ID"
                  className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm"
                />
              )}
            </div>
          )}

          <Toggle
            checked={vidForm.isPublished}
            onChange={(val) => setVidForm({ ...vidForm, isPublished: val })}
            label="Published on Website"
          />
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteChTarget)}
        title="Delete Video Chapter?"
        description={`"${deleteChTarget?.title || ''}" and all videos & student grants inside it will be removed from the website.`}
        confirmLabel="Delete Chapter"
        busy={confirmBusy}
        onCancel={() => setDeleteChTarget(null)}
        onConfirm={confirmDeleteChapter}
      />

      <ConfirmDialog
        open={Boolean(deleteVidTarget)}
        title="Delete Video Lecture?"
        description={`Remove "${deleteVidTarget?.title || ''}" from the website? (The YouTube upload itself stays safe in your channel.)`}
        confirmLabel="Delete Video"
        busy={confirmBusy}
        onCancel={() => setDeleteVidTarget(null)}
        onConfirm={confirmDeleteVideo}
      />

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke Video Access?"
        description={`Remove video access for ${revokeTarget?.email || ''}?`}
        confirmLabel="Revoke Access"
        busy={confirmBusy}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={confirmRevokeGrant}
      />
    </div>
  );
}
