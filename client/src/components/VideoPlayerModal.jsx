import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client.js';

let ytApiPromise = null;
function loadYouTubeIframeApi() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    document.head.appendChild(tag);
  });
  return ytApiPromise;
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (h > 0) return `${h}:${pad(m)}:${pad(r)}`;
  return `${pad(m)}:${pad(r)}`;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export default function VideoPlayerModal({ videoId, isOpen, onClose, initialTitle = '' }) {
  const containerRef = useRef(null);
  const mountNodeRef = useRef(null);
  const playerRef = useRef(null);
  const pollRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState(null);
  const [ytReady, setYtReady] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [privacyBlur, setPrivacyBlur] = useState(false);

  // Screenshot / capture deterrents (matching PDF reader)
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('concept-protected-view');

    const onBlur = () => setPrivacyBlur(true);
    const onFocus = () => setPrivacyBlur(false);
    const onVis = () => setPrivacyBlur(document.hidden);
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose?.();
      } else if (e.key === ' ' && playerRef.current?.getPlayerState) {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'PrintScreen') {
        setPrivacyBlur(true);
        navigator.clipboard?.writeText?.('').catch(() => {});
        setTimeout(() => setPrivacyBlur(false), 1200);
      } else if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u', 'c'].includes(e.key.toLowerCase())) {
        e.preventDefault();
      }
    };
    const onFsChange = () => setFullscreen(Boolean(document.fullscreenElement));

    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFsChange);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.classList.remove('concept-protected-view');
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, onClose]);

  // Fetch gated video metadata & youtubeVideoId strictly from authorized backend endpoint
  useEffect(() => {
    if (!isOpen || !videoId) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    setMeta(null);
    setYtReady(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);

    apiRequest(`/videos/${videoId}/play`)
      .then((res) => {
        if (!cancelled) setMeta(res.video);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Unable to load this video.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, videoId]);

  // Mount YouTube IFrame API player with controls=0 & pointer-events disabled
  useEffect(() => {
    if (!isOpen || !meta?.youtubeVideoId || !mountNodeRef.current) return;
    let destroyed = false;

    loadYouTubeIframeApi().then((YT) => {
      if (destroyed || !YT || !mountNodeRef.current) return;
      mountNodeRef.current.innerHTML = '';
      const targetDiv = document.createElement('div');
      mountNodeRef.current.appendChild(targetDiv);

      const player = new YT.Player(targetDiv, {
        width: '100%',
        height: '100%',
        videoId: meta.youtubeVideoId,
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          controls: 0,
          modestbranding: 1,
          rel: 0,
          iv_load_policy: 3,
          fs: 0,
          disablekb: 1,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady(ev) {
            if (destroyed) return;
            playerRef.current = ev.target;
            setYtReady(true);
            setDuration(ev.target.getDuration?.() || 0);
            setVolume(ev.target.getVolume?.() ?? 100);
          },
          onStateChange(ev) {
            if (destroyed) return;
            const st = ev.data;
            if (st === 1) {
              setIsPlaying(true);
              setDuration(ev.target.getDuration?.() || 0);
            } else if (st === 2 || st === 0 || st === -1) {
              setIsPlaying(false);
            }
          },
          onError() {
            if (!destroyed) {
              setError(
                'Video is still processing on YouTube or temporarily unavailable. Please try again shortly.'
              );
            }
          },
        },
      });

      pollRef.current = setInterval(() => {
        if (playerRef.current?.getCurrentTime) {
          setCurrentTime(playerRef.current.getCurrentTime() || 0);
          const d = playerRef.current.getDuration?.() || 0;
          if (d > 0) setDuration(d);
        }
      }, 400);

      playerRef.current = player;
    });

    return () => {
      destroyed = true;
      if (pollRef.current) clearInterval(pollRef.current);
      try {
        playerRef.current?.destroy?.();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
  }, [isOpen, meta?.youtubeVideoId]);

  function togglePlay() {
    const p = playerRef.current;
    if (!p?.getPlayerState) return;
    if (p.getPlayerState() === 1) p.pauseVideo();
    else p.playVideo();
  }

  function seekTo(val) {
    const next = Math.max(0, Math.min(duration || 0, Number(val)));
    setCurrentTime(next);
    playerRef.current?.seekTo?.(next, true);
  }

  function skip(delta) {
    seekTo(currentTime + delta);
  }

  function toggleMute() {
    const p = playerRef.current;
    if (!p) return;
    if (muted) {
      p.unMute?.();
      setMuted(false);
    } else {
      p.mute?.();
      setMuted(true);
    }
  }

  function handleVolume(v) {
    const num = Number(v);
    setVolume(num);
    playerRef.current?.setVolume?.(num);
    if (num > 0 && muted) {
      playerRef.current?.unMute?.();
      setMuted(false);
    }
  }

  function cycleSpeed() {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    setSpeed(next);
    playerRef.current?.setPlaybackRate?.(next);
  }

  function toggleFullscreen() {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      containerRef.current.requestFullscreen?.();
    }
  }

  if (!isOpen) return null;

  const modalNode = (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-[#120103]/92 backdrop-blur-sm p-3 sm:p-6 concept-no-capture"
      onContextMenu={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
    >
      <div
        ref={containerRef}
        className={`w-full flex flex-col bg-[#1B0305] text-white overflow-hidden shadow-2xl border border-gold/40 ${
          fullscreen ? 'h-full rounded-none max-w-none' : 'max-w-5xl rounded-2xl max-h-[94vh]'
        }`}
      >
        {/* Top Bar */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-navy-deep border-b border-white/10">
          <div className="min-w-0">
            {meta?.chapterTitle && (
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold-light truncate">
                {meta.chapterTitle}
              </p>
            )}
            <h2 className="font-display text-sm sm:text-base font-bold text-white truncate">
              {meta?.title || initialTitle || 'Video Lecture'}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-950/60 border border-emerald-400/30 px-2.5 py-1 text-[10px] font-semibold text-emerald-300">
              <ShieldCheck className="h-3 w-3" /> Protected Player
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close video player"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Video Stage (YouTube IFrame has pointer-events-none so NO link/share/right-click works!) */}
        <div
          className={`relative w-full bg-black overflow-hidden select-none ${
            fullscreen ? 'flex-1' : 'aspect-video'
          }`}
          onClick={ytReady ? togglePlay : undefined}
        >
          {loading ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-gold-light">
              <Loader2 className="h-8 w-8 animate-spin" />
              <p className="text-xs">Verifying access &amp; loading lecture...</p>
            </div>
          ) : error ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
              <AlertCircle className="h-9 w-9 text-rose-400" />
              <p className="text-sm font-medium text-rose-100 max-w-md">{error}</p>
            </div>
          ) : (
            <>
              <div
                ref={mountNodeRef}
                className="absolute inset-0 w-full h-full pointer-events-none [&>iframe]:w-full [&>iframe]:h-full [&>iframe]:pointer-events-none"
              />

              {/* Subtle Top/Bottom Click-Shield strips hide YouTube title/share overlays */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-16 pointer-events-none bg-gradient-to-b from-black/55 to-transparent"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-16 pointer-events-none bg-gradient-to-t from-black/55 to-transparent"
              />

              {/* Center Big Play Button while paused */}
              {ytReady && !isPlaying && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePlay();
                  }}
                  className="absolute inset-0 flex items-center justify-center bg-black/25 hover:bg-black/15 transition-colors"
                  aria-label="Play video"
                >
                  <span className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full bg-gold text-navy-deep shadow-2xl ring-4 ring-gold-light/40 hover:scale-105 transition-transform">
                    <Play className="h-7 w-7 sm:h-8 sm:w-8 ml-1 fill-current" />
                  </span>
                </button>
              )}

              {/* Privacy Curtain when window loses focus */}
              {privacyBlur && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#180204]/96 text-center px-6">
                  <ShieldCheck className="h-10 w-10 text-gold-light mb-2" />
                  <p className="font-display text-base font-bold text-white">
                    Protected Lecture View
                  </p>
                  <p className="text-xs text-slate-300 mt-1">
                    Return to this window to continue watching.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Custom The Concept Control Bar (no external YouTube links!) */}
        {!error && !loading && (
          <div className="shrink-0 bg-navy-deep px-4 py-3 border-t border-white/10 space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-mono tabular-nums text-gold-light w-12 text-right">
                {formatTime(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.5}
                value={currentTime}
                onChange={(e) => seekTo(e.target.value)}
                disabled={!ytReady}
                aria-label="Seek video"
                className="flex-1 h-1.5 accent-[#DFB969] cursor-pointer"
              />
              <span className="text-[11px] font-mono tabular-nums text-slate-300 w-12">
                {formatTime(duration)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={!ytReady}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gold text-navy-deep hover:bg-gold-bright disabled:opacity-50"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => skip(-10)}
                  disabled={!ytReady}
                  title="Back 10 seconds"
                  className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10 disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => skip(10)}
                  disabled={!ytReady}
                  title="Forward 10 seconds"
                  className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10 disabled:opacity-50"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
                <div className="flex items-center gap-1.5 ml-2">
                  <button
                    type="button"
                    onClick={toggleMute}
                    disabled={!ytReady}
                    className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10"
                    aria-label={muted ? 'Unmute' : 'Mute'}
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="h-4 w-4 text-rose-300" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={muted ? 0 : volume}
                    onChange={(e) => handleVolume(e.target.value)}
                    disabled={!ytReady}
                    className="hidden sm:block w-20 h-1 accent-[#DFB969] cursor-pointer"
                    aria-label="Volume"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={cycleSpeed}
                  disabled={!ytReady}
                  className="rounded-lg border border-white/20 px-2.5 py-1 text-[11px] font-bold text-gold-light hover:bg-white/10 tabular-nums"
                >
                  {speed}x
                </button>
                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="rounded-lg p-1.5 text-slate-200 hover:bg-white/10"
                  aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                >
                  {fullscreen ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Description footer (non-fullscreen) */}
        {!fullscreen && meta && (meta.subtitle || meta.description) && (
          <div className="shrink-0 bg-[#220407] px-5 py-3 border-t border-white/8 text-xs text-slate-300 space-y-1 max-h-28 overflow-y-auto">
            {meta.subtitle && <p className="font-semibold text-gold-light">{meta.subtitle}</p>}
            {meta.description && <p className="leading-relaxed whitespace-pre-line">{meta.description}</p>}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}
