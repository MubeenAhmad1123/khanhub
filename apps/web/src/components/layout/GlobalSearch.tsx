'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { Search, X, Building, BookOpen, ArrowRight, Loader2 } from 'lucide-react';
import { DEPARTMENTS } from '@/data/departments';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import Image from 'next/image';

interface GlobalSearchProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SearchResult {
  id: string;
  title: string;
  description?: string;
  type: 'department' | 'program' | 'course';
  href: string;
  icon?: string;
  category?: string;
}

export default function GlobalSearch({ isOpen, onClose }: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Flatten departments and programs for searching
  const searchableData = useMemo(() => {
    const data: SearchResult[] = [];

    DEPARTMENTS.forEach((dept) => {
      // Add Department
      data.push({
        id: `dept-${dept.slug}`,
        title: dept.name,
        description: dept.tagline || dept.description,
        type: 'department',
        href: `/departments/${dept.slug}`,
        icon: dept.icon,
        category: typeof dept.category === 'string' ? dept.category : dept.category[0]
      });

      // Add Programs
      if (dept.programs) {
        dept.programs.forEach((prog) => {
          if (typeof prog === 'string') {
            data.push({
              id: `prog-${dept.slug}-${prog.toLowerCase().replace(/\s+/g, '-')}`,
              title: prog,
              type: 'program',
              href: `/departments/${dept.slug}`,
              icon: '📋'
            });
          } else {
            data.push({
              id: `prog-${dept.slug}-${prog.slug}`,
              title: prog.name,
              description: prog.description,
              type: 'program',
              href: `/departments/${dept.slug}/${prog.slug}`,
              icon: '📋'
            });
          }
        });
      }

      // Add Courses from Sub-departments
      if (dept.subDepartments) {
        dept.subDepartments.forEach((sub) => {
          if (sub.courses) {
            sub.courses.forEach((course) => {
              data.push({
                id: `course-${dept.slug}-${course.slug}`,
                title: course.name,
                description: course.description,
                type: 'course',
                href: `/departments/${dept.slug}/${course.slug}`,
                icon: '🎓'
              });
            });
          }
        });
      }
    });

    return data;
  }, []);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    const lowerQuery = query.toLowerCase();
    return searchableData.filter(item => 
      item.title.toLowerCase().includes(lowerQuery) || 
      item.description?.toLowerCase().includes(lowerQuery) ||
      item.category?.toLowerCase().includes(lowerQuery)
    ).slice(0, 8); // Limit results
  }, [query, searchableData]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
      setQuery('');
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-16 sm:pt-28 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Search Khan Hub"
    >
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-[#0B0B0B]/70 backdrop-blur-md animate-in fade-in duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Search Container */}
      <div className="relative w-full max-w-2xl bg-white rounded-[2rem] shadow-2xl border-2 border-[#D4A017]/50 overflow-hidden animate-in zoom-in-95 slide-in-from-top-10 duration-300">
        <div className="p-4 sm:p-6">
          <div className="relative flex items-center">
            <Search className="absolute left-4 w-6 h-6 text-neutral-500" aria-hidden="true" />
            <input
              ref={inputRef}
              type="text"
              placeholder="Search departments, courses, programs..."
              className="w-full pl-14 pr-12 py-4 bg-neutral-100 border border-neutral-200 rounded-2xl text-lg font-bold text-[#0B0B0B] focus:outline-none focus:ring-2 focus:ring-[#D4A017] placeholder:text-neutral-500 transition-all"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setIsSearching(true);
                setTimeout(() => setIsSearching(false), 300);
              }}
            />
            {query && (
              <button 
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-4 p-1.5 hover:bg-neutral-200 rounded-lg transition-colors cursor-pointer"
                aria-label="Clear search query"
              >
                <X className="w-5 h-5 text-neutral-600" />
              </button>
            )}
          </div>

          {/* Results Area */}
          <div className="mt-6 min-h-[100px] max-h-[60vh] overflow-y-auto custom-scrollbar">
            {!query && (
              <div className="py-8 text-center">
                <div className="w-16 h-16 bg-[#FBF6E6] border border-[#D4A017]/40 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Search className="w-8 h-8 text-[#8A6508]" aria-hidden="true" />
                </div>
                <p className="text-neutral-600 font-bold">Start typing to search across Khan Hub</p>
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {['Medical', 'Education', 'Job Placement', 'Rehab'].map(tag => (
                    <button 
                      type="button"
                      key={tag}
                      onClick={() => setQuery(tag)}
                      className="px-4 py-2 bg-neutral-100 hover:bg-[#D4A017] border border-neutral-300 hover:border-[#D4A017] rounded-xl text-xs font-black text-[#0B0B0B] uppercase tracking-widest transition-all cursor-pointer"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {query && results.length === 0 && !isSearching && (
              <div className="py-12 text-center">
                <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Search className="w-8 h-8 text-red-400" aria-hidden="true" />
                </div>
                <p className="text-[#0B0B0B] font-black text-xl mb-1">No results found</p>
                <p className="text-neutral-600">We couldn't find anything matching "{query}"</p>
              </div>
            )}

            {query && results.length > 0 && (
              <div className="space-y-2 pb-4">
                <p className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.2em] px-4 mb-4">
                  {results.length} Search Results
                </p>
                {results.map((result) => (
                  <Link
                    key={result.id}
                    href={result.href}
                    onClick={onClose}
                    className="flex items-center gap-4 p-4 rounded-2xl hover:bg-[#FBF6E6] group transition-all border border-transparent hover:border-[#D4A017]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0B]"
                  >
                    <div className="w-12 h-12 rounded-xl bg-white border-2 border-neutral-200 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform shadow-sm">
                      {result.icon || (result.type === 'department' ? '🏢' : '📄')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-sm font-black text-[#0B0B0B] line-clamp-1">
                          {result.title}
                        </span>
                        <span className={cn(
                          "px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest",
                          result.type === 'department' ? "bg-[#D4A017]/25 text-[#0B0B0B]" : 
                          result.type === 'program' ? "bg-[#0B0B0B] text-white" :
                          "bg-emerald-100 text-emerald-800"
                        )}>
                          {result.type}
                        </span>
                      </div>
                      {result.description && (
                        <p className="text-xs text-neutral-600 line-clamp-1">
                          {result.description}
                        </p>
                      )}
                    </div>
                    <ArrowRight className="w-5 h-5 text-neutral-400 group-hover:text-[#0B0B0B] transition-all group-hover:translate-x-1" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="bg-[#0B0B0B] text-white border-t border-[#262626] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 text-[10px] text-neutral-300 font-bold">
              <kbd className="px-1.5 py-0.5 bg-white/10 border border-white/20 rounded shadow-sm text-white font-sans">ESC</kbd>
              to close
            </div>
          </div>
          <LogoIcon />
        </div>
      </div>
    </div>
  );
}

function LogoIcon() {
  return (
    <div className="flex items-center gap-2">
      <div className="w-4 h-4 bg-[#D4A017] rounded-sm" />
      <span className="text-xs font-black tracking-tighter text-[#D4A017]">KHANHUB</span>
    </div>
  );
}
