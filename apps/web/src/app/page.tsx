// src/app/page.tsx
// ─────────────────────────────────────────────
// HOME PAGE — revamped structured layout (khanhub.com.pk).
// 1. Hero & Impact Overview
// 2. Daily Media Showcase (directly below Hero, pagination dots + CTA to /media & /blog)
// 3. Departments & Services Directory
// 4. Vision & Mission
// 5. Protected Interactive Organogram Tree (logged-in users only)
// 6. Video Mission Story & Trust Metrics
// 7. Success Stories & Community Testimonials
// 8. Compact Executive Leadership Glimpse (links to /leadership)
// 9. Support / Donation CTA
// ─────────────────────────────────────────────

import HeroSection from '@/components/sections/HeroSection';
import { DailyMediaShowcaseSection } from '@/components/sections/DailyMediaShowcaseSection';
import DepartmentsSection from '@/components/sections/DepartmentsSection';
import { VisionMissionSection } from '@/components/sections/VisionMissionSection';
import { ProtectedOrganogram } from '@/components/sections/ProtectedOrganogram';
import { MissionSection } from '@/components/sections/MissionSection';
import { SuccessStoriesSection } from '@/components/sections/SuccessStoriesSection';
import { TestimonialsSection } from '@/components/sections/TestimonialsSection';
import { LeadershipGlimpseSection } from '@/components/sections/LeadershipGlimpseSection';
import { DonateCTASection } from '@/components/sections/Donationsection';
import { getDailyHomepageMedia } from '@/lib/media/mediaQueries';

export const revalidate = 3600;

export default async function HomePage() {
  const dailyMedia = await getDailyHomepageMedia(10);

  return (
    <main className="w-full overflow-x-hidden relative bg-white">
      <HeroSection />
      <DailyMediaShowcaseSection
        items={dailyMedia.items}
        todayDate={dailyMedia.todayDate}
      />
      <DepartmentsSection />
      <VisionMissionSection />
      <ProtectedOrganogram variant="homepage" />
      <MissionSection />
      <SuccessStoriesSection />
      <TestimonialsSection />
      <LeadershipGlimpseSection />
      <DonateCTASection />
    </main>
  );
}
