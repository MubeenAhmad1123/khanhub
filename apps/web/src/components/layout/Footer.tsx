'use client';

// src/components/layout/Footer.tsx - PREMIUM GLASSMORPHISM VERSION
// ─────────────────────────────────────────────────────────────────
// Modern glassmorphism footer with light, elegant design
// Features:
// - Frosted glass effect matching navbar aesthetic
// - Subtle gradient backgrounds and animations
// - Smooth hover effects with Lucide React icons
// - Better visual hierarchy
// - Mobile-optimized layout
// - Current content with premium styling
// ─────────────────────────────────────────────────────────────────

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Facebook,
  Instagram,
  Youtube,
  Linkedin,
  Mail,
  Phone,
  MapPin,
  Heart,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  MessageCircle,

} from 'lucide-react';
import { SiTiktok, SiWhatsapp } from 'react-icons/si';
import { CgLogIn } from 'react-icons/cg';
import { SITE } from '@/data/site';
import { DEPARTMENTS } from '@/data/departments';
import GoogleTranslateWidget from '@/components/ui/GoogleTranslateWidget';
import { useAuth } from '@/hooks/useAuth';

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const { user } = useAuth();

  const socialMedia = [
    { platform: 'whatsapp', url: 'https://wa.me/923006395220', icon: SiWhatsapp, label: 'WhatsApp', hoverClass: 'hover:bg-emerald-950 hover:border-emerald-400 hover:text-emerald-300' },
    { platform: 'facebook', url: SITE.social.facebook, icon: Facebook, label: 'Facebook', hoverClass: 'hover:bg-[#171717] hover:border-[#D4A017] hover:text-[#D4A017]' },
    { platform: 'instagram', url: SITE.social.instagram, icon: Instagram, label: 'Instagram', hoverClass: 'hover:bg-[#171717] hover:border-[#D4A017] hover:text-[#D4A017]' },
    { platform: 'youtube', url: SITE.social.youtube, icon: Youtube, label: 'YouTube', hoverClass: 'hover:bg-red-950 hover:border-red-400 hover:text-red-300' },
    { platform: 'tiktok', url: SITE.social.tiktok, icon: SiTiktok, label: 'TikTok', hoverClass: 'hover:bg-[#171717] hover:border-white hover:text-white' },
    { platform: 'linkedin', url: SITE.social.linkedin, icon: Linkedin, label: 'LinkedIn', hoverClass: 'hover:bg-[#171717] hover:border-[#D4A017] hover:text-[#D4A017]' },
  ];

  return (
    <footer className="relative bg-[#0B0B0B] text-white border-t border-[#D4A017]/40 overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.06]" aria-hidden="true">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-[#D4A017] rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-white rounded-full blur-3xl" />
      </div>

      {/* ── Main Footer Grid ── */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-14">

          {/* ── Brand & Description ── */}
          <div className="space-y-6">
            <Link href="/" className="inline-flex items-center gap-3 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017] rounded-xl">
              <div className="relative w-12 h-12 rounded-xl bg-white border-2 border-[#D4A017] p-0.5 flex items-center justify-center shadow-lg shadow-[#D4A017]/20 transition-all duration-500 group-hover:scale-105">
                <Image
                  src="/logo.webp"
                  alt={SITE.name}
                  width={48}
                  height={48}
                  className="w-full h-full object-contain rounded-lg"
                />
              </div>
              <span className="block font-black text-2xl tracking-tighter leading-none text-white">
                Khan<span className="text-[#D4A017]">Hub</span>
              </span>
            </Link>

            <p className="text-neutral-300 text-sm leading-relaxed max-w-xs">
              Khan Hub is a multi-department welfare organization dedicated to providing healthcare, education, employment, and social services to underprivileged communities across Pakistan.
            </p>

            <div className="space-y-3">
              <div className="flex items-center gap-3 bg-emerald-950/60 border border-emerald-700/60 px-4 py-3 rounded-xl transition-colors">
                <span className="text-2xl font-black text-emerald-400" aria-hidden="true">✓</span>
                <span className="text-base font-bold text-emerald-200">16+ Active Departments</span>
              </div>
              <div className="flex items-center gap-3 bg-[#D4A017]/15 border border-[#D4A017]/40 px-4 py-3 rounded-xl transition-colors">
                <CheckCircle2 className="w-6 h-6 text-[#D4A017] shrink-0" aria-hidden="true" />
                <span className="text-sm font-bold text-[#D4A017]">Registered NGO, Punjab</span>
              </div>
            </div>

            <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-widest pt-2">
              © {currentYear} Khan Hub (Pvt.) Ltd. All rights reserved.
            </p>
          </div>

          {/* ── Organization ── */}
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-1 h-6 bg-[#D4A017] rounded-full" aria-hidden="true" />
              <p className="font-black text-xs uppercase tracking-widest text-white">Organization</p>
            </div>
            <ul className="space-y-3.5">
              {[
                { label: 'Blog', href: '/blog' },
                ...(user ? [{ label: 'Organogram', href: '/organogram' }] : []),
                { label: 'Leadership', href: '/leadership' },
                { label: 'Media', href: '/media' },
                { label: 'About Us', href: '/about' },
                { label: 'Certificates', href: '/certificates' },
                { label: 'Affiliate Program', href: '/affiliate' },
                { label: 'Departments', href: '/departments' }
              ].map((item) => (
                <li key={item.label} className="flex items-center gap-3 group">
                  <div className="w-1.5 h-1.5 rounded-full bg-neutral-500 group-hover:bg-[#D4A017] transition-all duration-300 group-hover:scale-125" aria-hidden="true" />
                  <Link href={item.href} className="text-neutral-300 hover:text-[#D4A017] text-sm transition-all duration-300 group-hover:translate-x-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017] rounded">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* ── Services ── */}
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-1 h-6 bg-[#D4A017] rounded-full" aria-hidden="true" />
              <p className="font-black text-xs uppercase tracking-widest text-white">Services</p>
            </div>
            <ul className="space-y-3.5">
              <li className="flex items-center gap-3 group">
                <div className="w-1.5 h-1.5 rounded-full bg-neutral-500 group-hover:bg-[#D4A017] transition-all duration-300 group-hover:scale-125" aria-hidden="true" />
                <Link href="/donate" prefetch={false} className="text-neutral-300 hover:text-[#D4A017] text-sm transition-all duration-300 group-hover:translate-x-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017] rounded">
                  Donate
                </Link>
              </li>
              <li className="flex items-center gap-3 group">
                <div className="w-1.5 h-1.5 rounded-full bg-neutral-500 group-hover:bg-[#D4A017] transition-all duration-300 group-hover:scale-125" aria-hidden="true" />
                <Link href="/contact" className="text-neutral-300 hover:text-[#D4A017] text-sm transition-all duration-300 group-hover:translate-x-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017] rounded">
                  Contact
                </Link>
              </li>
              <li className="flex items-center gap-3 group">
                <div className="w-1.5 h-1.5 rounded-full bg-red-500 group-hover:bg-red-400 transition-all duration-300 group-hover:scale-125" aria-hidden="true" />
                <Link href="/emergency" className="text-red-300 hover:text-red-200 text-sm font-semibold transition-all duration-300 group-hover:translate-x-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-400 rounded">
                  Emergency
                </Link>
              </li>
            </ul>
          </div>

          {/* ── Contact Us ── */}
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-1 h-6 bg-[#D4A017] rounded-full" aria-hidden="true" />
              <p className="font-black text-xs uppercase tracking-widest text-white">Contact Us</p>
            </div>
            <ul className="space-y-4">
              <li className="flex items-center gap-4 group hover:translate-x-1 transition-transform">
                <div className="relative">
                  <MessageCircle className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-500 border-2 border-[#0B0B0B] rounded-full" />
                </div>
                <Link href="/whatsapp" className="text-neutral-300 hover:text-emerald-300 text-sm transition-colors font-medium">
                  Whatsapp
                </Link>
              </li>
              <li className="flex items-center gap-4 group hover:translate-x-1 transition-transform">
                <Phone className="w-5 h-5 text-[#D4A017] shrink-0" aria-hidden="true" />
                <a href={`tel:${SITE.phone}`} className="text-neutral-300 text-sm hover:text-[#D4A017] transition-colors">
                  {SITE.phone}
                </a>
              </li>
              <li className="flex items-center gap-4 group hover:translate-x-1 transition-transform">
                <Mail className="w-5 h-5 text-[#D4A017] shrink-0" aria-hidden="true" />
                <a href={`mailto:${SITE.email}`} className="text-neutral-300 hover:text-[#D4A017] transition-colors text-sm truncate">
                  {SITE.email}
                </a>
              </li>
              <li className="flex gap-4 group hover:translate-x-1 transition-transform">
                <MapPin className="w-5 h-5 text-[#D4A017] shrink-0 mt-0.5" aria-hidden="true" />
                <span className="text-neutral-300 group-hover:text-white text-sm leading-relaxed transition-colors">
                  Khan Hub (Pvt.) Ltd. Multan Road Peer Muraad Vehari
                </span>
              </li>
            </ul>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {socialMedia.map(({ platform, url, icon: Icon, label, hoverClass }) => (
                <a
                  key={platform}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`relative w-11 h-11 rounded-xl bg-[#171717] border border-[#262626] flex items-center justify-center text-neutral-200 transition-all duration-300 hover:scale-105 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017] ${hoverClass}`}
                  aria-label={label}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </a>
              ))}

              {/* Dashboard Login Button */}
              <Link
                href="/auth/signin"
                prefetch={false}
                className="flex items-center justify-center w-11 h-11 rounded-xl bg-[#171717] text-[#D4A017] hover:bg-[#D4A017] hover:text-[#0B0B0B] transition-all border border-[#D4A017]/50 shadow-sm group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                aria-label="Dashboard Login"
              >
                <CgLogIn className="w-5 h-5 group-hover:scale-110 transition-transform" aria-hidden="true" />
              </Link>

              {/* Mobile App Button */}
              <Link
                href="/download-app"
                className="flex items-center justify-center w-11 h-11 rounded-xl bg-white text-[#0B0B0B] hover:border-[#D4A017] transition-all border-2 border-neutral-300 shadow-sm group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
                aria-label="Download Mobile App"
              >
                <div className="group-hover:scale-110 transition-transform">
                  <Image src="/app-download.webp" alt="App" width={20} height={20} className="rounded-md" />
                </div>
              </Link>
            </div>
          </div>
        </div>

        {/* ── Bottom Bar ── */}
        <div className="mt-12 pt-8 border-t border-[#262626] flex flex-col md:flex-row justify-between items-center gap-6 text-[12px] font-bold text-neutral-400">
          <div className="flex items-center gap-2 flex-wrap justify-center md:justify-start">
            Built with <Heart className="w-3.5 h-3.5 fill-red-500 text-red-500" aria-hidden="true" /> for <span className="text-white">Khan Hub (Pvt.) Ltd.</span> — Empowering Communities Across Pakistan
          </div>
          <div className="flex items-center gap-6 flex-wrap justify-center md:justify-end">
            <GoogleTranslateWidget />
            <Link href="/privacy-policy" className="text-neutral-300 hover:text-[#D4A017] transition-colors hover:underline underline-offset-2">Privacy Policy</Link>
            <Link href="/terms" className="text-neutral-300 hover:text-[#D4A017] transition-colors hover:underline underline-offset-2">Terms & Conditions</Link>
          </div>
        </div>
      </div>

      {/* ── Specialized Departments Dropdown ── */}
      <div className="relative bg-[#141414] border-t border-[#262626]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <FooterDropdown title="Our Specialized Departments">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 py-6">
              {DEPARTMENTS.map((dept) => (
                <Link
                  key={dept.slug}
                  href={`/departments/${dept.slug}`}
                  className="group flex items-center gap-3 text-neutral-200 hover:text-[#D4A017] transition-all bg-[#1C1C1C] hover:bg-[#262626] p-3 rounded-xl border border-[#262626] hover:border-[#D4A017]/60 shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017]"
                >
                  <span className="w-10 h-10 rounded-lg bg-[#0B0B0B] flex items-center justify-center text-xl border border-[#262626] group-hover:border-[#D4A017]/60 transition-all shrink-0" aria-hidden="true">
                    {dept.icon}
                  </span>
                  <span className="text-sm font-bold truncate">
                    {dept.shortName || dept.name}
                  </span>
                </Link>
              ))}
            </div>
          </FooterDropdown>
        </div>
      </div>
    </footer>
  );
}

function FooterDropdown({ title, children }: { title: string; children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between group py-5 transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A017] rounded-xl"
      >
        <div className="flex items-center gap-4">
          <div className="w-1.5 h-8 bg-[#D4A017] rounded-full" aria-hidden="true" />
          <span className="text-white font-black text-lg sm:text-xl tracking-tight transition-colors group-hover:text-[#D4A017]">
            {title}
          </span>
        </div>
        <div className="flex items-center justify-center w-10 h-10 rounded-full bg-[#1C1C1C] border border-[#262626] group-hover:bg-[#D4A017] group-hover:border-[#D4A017] transition-all duration-300 shadow-sm" aria-hidden="true">
          {isOpen ? (
            <ChevronUp className="w-5 h-5 text-white group-hover:text-[#0B0B0B] transition-colors" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-5 h-5 text-white group-hover:text-[#0B0B0B] transition-colors" aria-hidden="true" />
          )}
        </div>
      </button>

      <div className={`overflow-hidden transition-all duration-500 ease-in-out ${isOpen ? "max-h-[3500px] opacity-100" : "max-h-0 opacity-0"}`}>
        {children}
      </div>
    </div>
  );
}
