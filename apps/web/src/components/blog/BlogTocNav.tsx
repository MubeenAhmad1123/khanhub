// apps/web/src/components/blog/BlogTocNav.tsx
'use client';

import { useEffect, useState } from 'react';
import { List } from 'lucide-react';
import type { BlogTocItem } from '@/data/blog';
import { cn } from '@/lib/utils';

interface BlogTocNavProps {
  items: BlogTocItem[];
  mobileOnly?: boolean;
}

export function BlogTocNav({ items, mobileOnly = false }: BlogTocNavProps) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id || '');

  useEffect(() => {
    const sections = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        if (visible.length > 0 && visible[0].target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-20% 0px -65% 0px', threshold: 0 }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav
      aria-label="Table of contents"
      className={cn(
        'bg-white rounded-2xl border border-neutral-200 p-4 sm:p-5 shadow-sm',
        mobileOnly ? 'lg:hidden mb-8' : 'hidden lg:block sticky top-24'
      )}
    >
      <div className="flex items-center gap-2 pb-3 mb-3 border-b border-neutral-200">
        <List className="w-4 h-4 text-[#8A6508]" aria-hidden="true" />
        <span className="font-display font-bold text-xs uppercase tracking-widest text-[#0B0B0B]">
          On This Page
        </span>
      </div>
      <ol className="space-y-1.5 text-xs sm:text-sm max-h-[65vh] overflow-y-auto pr-1">
        {items.map((item) => {
          const isCurrent = activeId === item.id;
          return (
            <li key={item.id} className={item.level === 3 ? 'pl-3.5' : ''}>
              <a
                href={`#${item.id}`}
                aria-current={isCurrent ? 'true' : undefined}
                onClick={() => setActiveId(item.id)}
                className={cn(
                  'block py-1.5 px-2.5 rounded-lg border-l-2 transition-colors leading-snug',
                  isCurrent
                    ? 'border-[#C9A227] bg-[#FBF6E6] text-[#0B0B0B] font-bold'
                    : 'border-transparent text-neutral-600 hover:text-[#0B0B0B] hover:bg-neutral-50'
                )}
              >
                {item.label}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
