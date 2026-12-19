'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Star, CheckCircle2 } from 'lucide-react';
import { TESTIMONIALS } from '@/data/testimonials';
import { cn } from '@/lib/utils';

export function TestimonialsSection() {
    const trackRef = useRef<HTMLDivElement>(null);
    const pendingTargetRef = useRef<number | null>(null);
    const settleTimerRef = useRef<number | null>(null);
    const userInitiatedRef = useRef(false);
    const lastSettledRef = useRef(0);

    const [activeIndex, setActiveIndex] = useState(0);
    const [visibleCount, setVisibleCount] = useState(1);
    const [isPaused, setIsPaused] = useState(false);
    const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
    const [statusMessage, setStatusMessage] = useState('');

    const totalSlides = TESTIMONIALS.length;
    const maxStartIndex = Math.max(0, totalSlides - visibleCount);

    const getVisibleCount = useCallback(() => {
        if (typeof window === 'undefined') return 1;
        if (window.innerWidth >= 1024) return 3;
        if (window.innerWidth >= 768) return 2;
        return 1;
    }, []);

    useEffect(() => {
        const updateLayout = () => {
            const count = getVisibleCount();
            setVisibleCount(count);
            setActiveIndex((prev) => Math.min(prev, Math.max(0, totalSlides - count)));
        };
        updateLayout();
        window.addEventListener('resize', updateLayout);
        return () => window.removeEventListener('resize', updateLayout);
    }, [getVisibleCount, totalSlides]);

    const scrollToSlide = useCallback(
        (targetIndex: number, announce = true) => {
            const clamped = Math.max(0, Math.min(maxStartIndex, targetIndex));
            pendingTargetRef.current = clamped;
            userInitiatedRef.current = announce;
            setActiveIndex(clamped);

            const track = trackRef.current;
            if (!track) return;
            const slideEl = track.children[clamped] as HTMLElement | undefined;
            if (!slideEl) return;

            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            track.scrollTo({
                left: slideEl.offsetLeft,
                behavior: reduced ? 'auto' : 'smooth',
            });
        },
        [maxStartIndex]
    );

    const nextSlide = useCallback(
        (announce = true) => {
            const base = pendingTargetRef.current ?? activeIndex;
            const next = base >= maxStartIndex ? 0 : base + 1;
            scrollToSlide(next, announce);
        },
        [activeIndex, maxStartIndex, scrollToSlide]
    );

    const prevSlide = useCallback(
        (announce = true) => {
            const base = pendingTargetRef.current ?? activeIndex;
            const prev = base <= 0 ? maxStartIndex : base - 1;
            scrollToSlide(prev, announce);
        },
        [activeIndex, maxStartIndex, scrollToSlide]
    );

    useEffect(() => {
        if (isPaused) return;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduced) return;

        const interval = window.setInterval(() => {
            nextSlide(false);
        }, 5500);
        return () => window.clearInterval(interval);
    }, [isPaused, nextSlide]);

    // Sync active dot on manual scroll/swipe and announce once scrolling settles
    useEffect(() => {
        const track = trackRef.current;
        if (!track) return;

        let rafId: number | null = null;

        const getNearestIndex = () => {
            const children = Array.from(track.children) as HTMLElement[];
            if (children.length === 0) return 0;
            const currentLeft = track.scrollLeft;
            let nearestIdx = 0;
            let minDiff = Infinity;
            for (let i = 0; i <= Math.min(maxStartIndex, children.length - 1); i++) {
                const diff = Math.abs(children[i].offsetLeft - currentLeft);
                if (diff < minDiff) {
                    minDiff = diff;
                    nearestIdx = i;
                }
            }
            return nearestIdx;
        };

        const handleSettle = () => {
            const settled = pendingTargetRef.current ?? getNearestIndex();
            pendingTargetRef.current = null;
            setActiveIndex(settled);
            if (userInitiatedRef.current && settled !== lastSettledRef.current) {
                setStatusMessage(`Testimonial ${settled + 1} of ${totalSlides}`);
            }
            lastSettledRef.current = settled;
            userInitiatedRef.current = false;
        };

        const scheduleFallbackSettle = () => {
            if (settleTimerRef.current !== null) {
                window.clearTimeout(settleTimerRef.current);
            }
            settleTimerRef.current = window.setTimeout(handleSettle, 140);
        };

        const supportsScrollEnd = 'onscrollend' in window;

        const onScroll = () => {
            if (!supportsScrollEnd) {
                scheduleFallbackSettle();
            }
            if (pendingTargetRef.current !== null) return;
            if (rafId !== null) return;
            rafId = window.requestAnimationFrame(() => {
                rafId = null;
                userInitiatedRef.current = true;
                const nearest = getNearestIndex();
                setActiveIndex(nearest);
            });
        };

        track.addEventListener('scroll', onScroll, { passive: true });
        if (supportsScrollEnd) {
            track.addEventListener('scrollend', handleSettle, { passive: true });
        }

        return () => {
            track.removeEventListener('scroll', onScroll);
            if (supportsScrollEnd) {
                track.removeEventListener('scrollend', handleSettle);
            }
            if (rafId !== null) window.cancelAnimationFrame(rafId);
            if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
        };
    }, [maxStartIndex, totalSlides]);

    return (
        <section
            className="py-14 sm:py-16 md:py-24 bg-[#F7F7F5] relative"
            id="testimonials"
            aria-roledescription="carousel"
            aria-label="Community testimonials"
        >
            <div className="container-custom px-4 sm:px-6 relative z-10">
                {/* Section Header */}
                <div className="text-center mb-8 sm:mb-12 md:mb-14">
                    <div className="inline-flex items-center justify-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0B0B0B] border border-[#D4A017]/50 mb-4">
                        <Star className="w-4 h-4 fill-[#D4A017] text-[#D4A017]" aria-hidden="true" />
                        <span className="text-[#D4A017] font-extrabold text-xs tracking-widest uppercase font-display">
                            Testimonials
                        </span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl md:text-5xl font-extrabold text-neutral-900 font-display tracking-tight leading-tight">
                        What Our Community Says
                    </h2>
                    <p className="text-sm md:text-base text-neutral-600 mt-2.5 max-w-xl mx-auto">
                        Real stories from real people in our community who have experienced our premium support and training.
                    </p>
                </div>

                {/* Carousel Container */}
                <div
                    className="max-w-5xl mx-auto"
                    onMouseEnter={() => setIsPaused(true)}
                    onMouseLeave={() => setIsPaused(false)}
                    onFocusCapture={() => setIsPaused(true)}
                    onBlurCapture={() => setIsPaused(false)}
                >
                    {/* Previous / Next Controls placed before track in DOM order without overlapping card text */}
                    <div className="flex items-center justify-between gap-3 mb-4">
                        <p className="text-xs font-semibold text-neutral-600">
                            Showing {Math.min(activeIndex + 1, totalSlides)}
                            {visibleCount > 1
                                ? `–${Math.min(activeIndex + visibleCount, totalSlides)}`
                                : ''}{' '}
                            of {totalSlides} verified reviews
                        </p>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => prevSlide(true)}
                                aria-label="Previous testimonial"
                                style={{ touchAction: 'manipulation' }}
                                className="w-11 h-11 rounded-full bg-white border border-neutral-300 shadow-sm flex items-center justify-center text-[#0B0B0B] hover:bg-[#D4A017] hover:border-[#0B0B0B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0B] transition-colors active:scale-95 cursor-pointer"
                            >
                                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={() => nextSlide(true)}
                                aria-label="Next testimonial"
                                style={{ touchAction: 'manipulation' }}
                                className="w-11 h-11 rounded-full bg-white border border-neutral-300 shadow-sm flex items-center justify-center text-[#0B0B0B] hover:bg-[#D4A017] hover:border-[#0B0B0B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0B] transition-colors active:scale-95 cursor-pointer"
                            >
                                <ChevronRight className="w-5 h-5" aria-hidden="true" />
                            </button>
                        </div>
                    </div>

                    {/* Native CSS Scroll-Snap Track: 1 full card on mobile, 2 on tablet, 3 on desktop */}
                    <div
                        ref={trackRef}
                        tabIndex={0}
                        role="group"
                        aria-label="Testimonial slides"
                        style={{ overscrollBehaviorX: 'contain', touchAction: 'manipulation' }}
                        onTouchStart={() => setIsPaused(true)}
                        onTouchEnd={() => setIsPaused(false)}
                        className="flex overflow-x-auto snap-x snap-mandatory gap-4 md:gap-6 py-2 scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B0B0B] rounded-3xl"
                    >
                        {TESTIMONIALS.map((review, index) => {
                            const isExpanded = Boolean(expandedIds[review.id]);
                            const needsTruncation = review.text.length > 150;

                            return (
                                <div
                                    key={review.id}
                                    role="group"
                                    aria-roledescription="slide"
                                    aria-label={`${index + 1} of ${totalSlides}`}
                                    className="basis-full md:basis-[calc((100%-24px)/2)] lg:basis-[calc((100%-48px)/3)] shrink-0 snap-center md:snap-start min-w-0 bg-white rounded-3xl p-5 sm:p-6 md:p-7 border border-neutral-200/80 hover:border-[#D4A017]/50 transition-all duration-300 flex flex-col justify-between min-h-[240px] sm:min-h-[270px] md:min-h-[300px] shadow-[0_4px_16px_-4px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_28px_-4px_rgba(0,0,0,0.08)]"
                                >
                                    <div className="min-w-0">
                                        {/* Card Header */}
                                        <div className="flex items-start justify-between gap-2 mb-4">
                                            <div className="flex items-center gap-3 min-w-0">
                                                {review.avatarUrl ? (
                                                    <div className="relative w-11 h-11 rounded-full overflow-hidden border border-neutral-200 shadow-sm shrink-0">
                                                        <Image
                                                            src={review.avatarUrl}
                                                            alt={review.name}
                                                            fill
                                                            sizes="44px"
                                                            className="object-cover"
                                                        />
                                                    </div>
                                                ) : (
                                                    <div
                                                        className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-base shadow-sm shrink-0"
                                                        style={{ backgroundColor: review.avatarColor || '#4285F4' }}
                                                    >
                                                        {review.name.charAt(0)}
                                                    </div>
                                                )}
                                                <div className="min-w-0">
                                                    <h3 className="font-extrabold text-neutral-900 leading-tight truncate text-sm sm:text-base">
                                                        {review.name}
                                                    </h3>
                                                    <p className="text-xs text-neutral-500 mt-0.5">{review.timeAgo}</p>
                                                </div>
                                            </div>
                                            {/* Google Logo */}
                                            <svg
                                                className="w-5 h-5 shrink-0 select-none"
                                                viewBox="0 0 24 24"
                                                aria-hidden="true"
                                            >
                                                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                                                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                                                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                                                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                                            </svg>
                                        </div>

                                        {/* Rating */}
                                        <div className="flex items-center gap-0.5 mb-3">
                                            {[...Array(review.stars)].map((_, i) => (
                                                <Star key={i} className="w-4 h-4 fill-[#D4A017] text-[#D4A017]" aria-hidden="true" />
                                            ))}
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600 fill-emerald-500/10 ml-1.5" aria-hidden="true" />
                                        </div>

                                        {/* Review Text */}
                                        <p
                                            className={cn(
                                                "text-neutral-700 text-sm leading-relaxed break-words select-text",
                                                review.isRtl && "text-right font-medium leading-loose"
                                            )}
                                            dir={review.isRtl ? 'rtl' : 'ltr'}
                                        >
                                            {needsTruncation ? (
                                                <>
                                                    {isExpanded ? review.text : `${review.text.substring(0, 150)}...`}
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setExpandedIds((prev) => ({
                                                                ...prev,
                                                                [review.id]: !prev[review.id],
                                                            }))
                                                        }
                                                        aria-expanded={isExpanded}
                                                        className="text-[#8A6508] underline underline-offset-2 text-xs ml-2 hover:text-[#0B0B0B] font-bold cursor-pointer"
                                                    >
                                                        {isExpanded ? 'Show less' : 'Read more'}
                                                    </button>
                                                </>
                                            ) : (
                                                review.text
                                            )}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Visually hidden polite live status announcement after user scroll settles */}
                    <p className="sr-only" role="status" aria-live="polite">
                        {statusMessage}
                    </p>

                    {/* Marker Dots with >=24px WCAG touch targets */}
                    <nav
                        aria-label="Choose a testimonial"
                        className="flex flex-wrap items-center justify-center gap-1 mt-5"
                    >
                        {Array.from({ length: maxStartIndex + 1 }).map((_, idx) => {
                            const isCurrent = activeIndex === idx;
                            return (
                                <button
                                    key={`marker-${idx}`}
                                    type="button"
                                    onClick={() => scrollToSlide(idx, true)}
                                    aria-label={`Go to testimonial ${idx + 1}`}
                                    aria-current={isCurrent ? 'true' : undefined}
                                    style={{ touchAction: 'manipulation' }}
                                    className="min-w-[24px] min-h-[24px] flex items-center justify-center p-1 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0B]"
                                >
                                    <span
                                        className={cn(
                                            "block h-2.5 rounded-full transition-all duration-300",
                                            isCurrent
                                                ? "w-7 bg-[#0B0B0B] ring-2 ring-[#D4A017]"
                                                : "w-2.5 bg-neutral-400 hover:bg-neutral-600"
                                        )}
                                    />
                                </button>
                            );
                        })}
                    </nav>
                </div>

                {/* Section Footer */}
                <div className="mt-10 sm:mt-12 flex flex-col md:flex-row items-center justify-center gap-6">
                    <a
                        href="https://g.page/r/CRlw4v0AEnHaEBM/review"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-[#D4A017] hover:bg-[#B88912] text-[#0B0B0B] px-8 py-4 rounded-xl font-black shadow-lg shadow-[#D4A017]/20 hover:scale-[1.03] active:scale-95 transition-all duration-300 text-sm md:text-base text-center"
                    >
                        Post Your Review
                    </a>
                </div>
            </div>
        </section>
    );
}
