'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Film,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import type { PublicMediaItem } from '@/lib/media/types';
import { formatYouTubeViews } from '@/lib/media/youtubeUtils';

interface DailyMediaShowcaseSectionProps {
  items: PublicMediaItem[];
  todayDate: string;
}

export function DailyMediaShowcaseSection({
  items,
  todayDate,
}: DailyMediaShowcaseSectionProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [selectedVideo, setSelectedVideo] = useState<PublicMediaItem | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<PublicMediaItem | null>(null);

  // Group into slides of 2 posts each (1-2 posts visible per slide)
  const slides = useMemo(() => {
    const groups: PublicMediaItem[][] = [];
    for (let i = 0; i < items.length; i += 2) {
      groups.push(items.slice(i, i + 2));
    }
    return groups;
  }, [items]);

  const totalSlides = slides.length;

  // Close open modals with Escape
  useEffect(() => {
    if (!selectedVideo && !selectedPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedVideo(null);
        setSelectedPhoto(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedVideo, selectedPhoto]);

  const scrollToSlide = useCallback(
    (index: number) => {
      if (totalSlides === 0) return;
      const wrapped = ((index % totalSlides) + totalSlides) % totalSlides;
      setActiveSlide(wrapped);
      setStatusMessage(`Slide ${wrapped + 1} of ${totalSlides}`);

      const track = trackRef.current;
      if (!track) return;
      const targetChild = track.children[wrapped] as HTMLElement | undefined;
      if (targetChild) {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        track.scrollTo({
          left: targetChild.offsetLeft,
          behavior: reduced ? 'auto' : 'smooth',
        });
      }
    },
    [totalSlides]
  );

  // Sync active pagination dot on user scroll/swipe
  useEffect(() => {
    const track = trackRef.current;
    if (!track || totalSlides <= 1) return;

    let rafId: number | null = null;
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const width = track.clientWidth || 1;
        const idx = Math.round(track.scrollLeft / width);
        const clamped = Math.max(0, Math.min(totalSlides - 1, idx));
        setActiveSlide((prev) => {
          if (prev !== clamped) {
            setStatusMessage(`Slide ${clamped + 1} of ${totalSlides}`);
          }
          return clamped;
        });
      });
    };

    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      track.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [totalSlides]);

  const hasTodayPosts = items.some((item) => item.publishedDate === todayDate);

  return (
    <section
      id="daily-media"
      aria-roledescription="carousel"
      aria-label="Daily Media Highlights"
      className="bg-[#0B0B0B] text-white border-y border-[#D4A017]/30 px-4 py-12 sm:py-16"
    >
      <div className="max-w-7xl mx-auto">
        {/* Header Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-[#D4A017]/50 mb-3">
              <Sparkles className="w-3.5 h-3.5 text-[#D4A017]" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-widest text-[#D4A017] font-display">
                {hasTodayPosts ? `Today's Updates (${todayDate})` : 'Daily Media Spotlight'}
              </span>
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-white leading-tight">
              Daily Field Updates &amp; <span className="text-[#D4A017]">Stories in Action</span>
            </h2>
            <p className="text-sm text-neutral-300 mt-1.5 max-w-2xl">
              Fresh daily photographs and YouTube video stories from Khan Hub clinics, educational
              institutes, and community outreach across Punjab.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/media"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D4A017] text-[#0B0B0B] hover:bg-[#E2BE4C] font-bold text-xs sm:text-sm transition-colors"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>View Full Media Page</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="/blog"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/10 text-white border border-[#D4A017]/40 hover:border-[#D4A017] hover:bg-[#D4A017]/15 font-bold text-xs sm:text-sm transition-colors"
            >
              <BookOpen className="w-4 h-4 text-[#D4A017]" aria-hidden="true" />
              <span>Read Blog Guides</span>
            </Link>
          </div>
        </div>

        {/* Carousel Track or Graceful Fallback */}
        {items.length === 0 ? (
          <div className="rounded-3xl bg-[#141414] border border-[#262626] p-8 sm:p-10 text-center space-y-4">
            <p className="text-sm sm:text-base text-neutral-200 max-w-xl mx-auto">
              Browse daily event photos, educational briefings, and awareness videos across our
              departments in the full Media Gallery.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/media"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4A017] text-[#0B0B0B] font-bold text-sm hover:bg-[#E2BE4C] transition-colors"
              >
                Open Media Gallery
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/blog"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 text-white border border-white/20 font-bold text-sm hover:border-[#D4A017] transition-colors"
              >
                Visit Blog
              </Link>
            </div>
          </div>
        ) : (
          <div className="relative">
            {/* Scroll-snap Horizontal Track */}
            <div
              ref={trackRef}
              tabIndex={0}
              role="group"
              aria-label="Daily media slides"
              style={{ overscrollBehaviorX: 'contain', touchAction: 'manipulation' }}
              className="flex overflow-x-auto snap-x snap-mandatory gap-4 scrollbar-none pb-2 motion-safe:scroll-smooth"
            >
              {slides.map((group, slideIdx) => (
                <div
                  key={`slide-${slideIdx}`}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${slideIdx + 1} of ${totalSlides}`}
                  className="w-full shrink-0 snap-center grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6"
                >
                  {group.map((item) => {
                    const isVideo = item.mediaType === 'video';
                    const imgSrc = isVideo
                      ? item.imageUrl ||
                        (item.youtubeVideoId
                          ? `https://img.youtube.com/vi/${item.youtubeVideoId}/hqdefault.jpg`
                          : '/images/media-hero.webp')
                      : item.imageUrl.includes('/upload/')
                      ? item.imageUrl.replace('/upload/', '/upload/w_700,q_auto/')
                      : item.imageUrl;

                    return (
                      <article
                        key={item.id}
                        className="group bg-[#141414] rounded-2xl border border-[#262626] hover:border-[#D4A017]/70 overflow-hidden flex flex-col transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => (isVideo ? setSelectedVideo(item) : setSelectedPhoto(item))}
                          className="relative aspect-[16/9] w-full bg-black overflow-hidden text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D4A017]"
                          aria-label={isVideo ? `Watch video: ${item.title}` : `View photo: ${item.title}`}
                        >
                          <img
                            src={imgSrc}
                            alt={item.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                          {isVideo && (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="w-12 h-12 rounded-full bg-[#D4A017] text-[#0B0B0B] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                                <Play className="w-5 h-5 fill-current translate-x-0.5" aria-hidden="true" />
                              </span>
                            </div>
                          )}

                          <div className="absolute top-3 left-3 flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-black/80 text-[#D4A017] border border-[#D4A017]/40 backdrop-blur-sm">
                              {isVideo ? (
                                <>
                                  <Film className="w-3 h-3" aria-hidden="true" />
                                  Video
                                </>
                              ) : (
                                <>
                                  <Camera className="w-3 h-3" aria-hidden="true" />
                                  Photo
                                </>
                              )}
                            </span>
                            {isVideo && typeof item.viewCount === 'number' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-black/80 text-white border border-white/15 backdrop-blur-sm">
                                <Eye className="w-3 h-3 text-[#D4A017]" aria-hidden="true" />
                                {formatYouTubeViews(item.viewCount)}
                              </span>
                            )}
                          </div>

                          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                            <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-black/75 text-white border border-white/10 truncate">
                              {item.departmentName}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-neutral-300 bg-black/75 px-2.5 py-1 rounded-md shrink-0">
                              <Calendar className="w-3 h-3 text-[#D4A017]" aria-hidden="true" />
                              {item.publishedDate}
                            </span>
                          </div>
                        </button>

                        <div className="p-4 sm:p-5 flex-1 flex items-center justify-between gap-3">
                          <h3 className="font-display font-bold text-sm sm:text-base text-white line-clamp-2 leading-snug">
                            {item.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => (isVideo ? setSelectedVideo(item) : setSelectedPhoto(item))}
                            className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-[#D4A017] hover:text-white transition-colors"
                          >
                            {isVideo ? 'Watch' : 'Open'}
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Live Status Region */}
            <p className="sr-only" role="status" aria-live="polite">
              {statusMessage}
            </p>

            {/* Controls & Pagination Dots */}
            {totalSlides > 1 && (
              <div className="mt-6 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => scrollToSlide(activeSlide - 1)}
                  aria-label="Previous media slide"
                  style={{ touchAction: 'manipulation' }}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#171717] border border-[#262626] hover:border-[#D4A017] text-white hover:text-[#D4A017] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D4A017]"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>

                <nav aria-label="Choose a daily media slide" className="flex items-center gap-1.5 flex-wrap justify-center">
                  {slides.map((_, idx) => {
                    const isCurrent = idx === activeSlide;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => scrollToSlide(idx)}
                        aria-label={`Go to media slide ${idx + 1} of ${totalSlides}`}
                        aria-current={isCurrent ? 'true' : undefined}
                        style={{ touchAction: 'manipulation', backgroundClip: 'padding-box' }}
                        className="min-w-[28px] min-h-[28px] flex items-center justify-center p-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D4A017] rounded-full"
                      >
                        <span
                          className={`block h-2.5 rounded-full transition-all duration-300 ${
                            isCurrent
                              ? 'w-7 bg-[#D4A017] ring-2 ring-[#D4A017]/40'
                              : 'w-2.5 bg-neutral-600 hover:bg-neutral-400'
                          }`}
                        />
                      </button>
                    );
                  })}
                </nav>

                <button
                  type="button"
                  onClick={() => scrollToSlide(activeSlide + 1)}
                  aria-label="Next media slide"
                  style={{ touchAction: 'manipulation' }}
                  className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#171717] border border-[#262626] hover:border-[#D4A017] text-white hover:text-[#D4A017] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D4A017]"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Inline Photo Preview Modal */}
      {selectedPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedPhoto(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selectedPhoto.title}
        >
          <div
            className="max-w-4xl w-full bg-[#141414] border border-[#D4A017]/50 rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-xs text-neutral-300">
                <span className="font-bold text-[#D4A017]">{selectedPhoto.departmentName}</span>
                <span>&bull; {selectedPhoto.publishedDate}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                aria-label="Close photo preview"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="bg-black flex items-center justify-center max-h-[70vh] p-2">
              <img
                src={selectedPhoto.imageUrl}
                alt={selectedPhoto.title}
                className="max-h-[65vh] w-auto object-contain rounded-xl"
              />
            </div>
            <div className="p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold text-sm text-white">{selectedPhoto.title}</p>
              <Link
                href="/media"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4A017] hover:underline"
              >
                Browse All Photos
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Inline YouTube Video Player Modal */}
      {selectedVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedVideo(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selectedVideo.title}
        >
          <div
            className="max-w-4xl w-full bg-[#141414] border border-[#D4A017]/50 rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-xs text-neutral-300">
                <span className="font-bold text-[#D4A017]">{selectedVideo.departmentName}</span>
                <span>&bull; {selectedVideo.publishedDate}</span>
                {typeof selectedVideo.viewCount === 'number' && (
                  <span className="inline-flex items-center gap-1 text-white font-semibold">
                    &bull; <Eye className="w-3.5 h-3.5 text-[#D4A017]" aria-hidden="true" />
                    {selectedVideo.viewCount.toLocaleString()} views
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedVideo(null)}
                aria-label="Close video player"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              {selectedVideo.youtubeVideoId ? (
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${selectedVideo.youtubeVideoId}?autoplay=1&rel=0`}
                  title={selectedVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : null}
            </div>
            <div className="p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold text-sm text-white">{selectedVideo.title}</p>
              <div className="flex items-center gap-3">
                <a
                  href={
                    selectedVideo.externalUrl ||
                    `https://www.youtube.com/watch?v=${selectedVideo.youtubeVideoId}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  Watch on YouTube
                </a>
                <Link
                  href="/media?type=videos"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4A017] hover:underline"
                >
                  All Videos
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
