// src/app/page.tsx
// ─────────────────────────────────────────────
// HOME PAGE — revamped structured layout (khanhub.com.pk).
// 1. Hero & Impact Overview
// 2. Departments & Services Directory
// 3. Vision & Mission
// 4. Interactive Organogram Tree (Group Governance & Units)
// 5. Video Mission Story & Trust Metrics
// 6. Success Stories & Community Testimonials
// 7. Compact Executive Leadership Glimpse (links to /leadership)
// 8. Support / Donation CTA
// ─────────────────────────────────────────────

import HeroSection from '@/components/sections/HeroSection';
import DepartmentsSection from '@/components/sections/DepartmentsSection';
import { VisionMissionSection } from '@/components/sections/VisionMissionSection';
import { OrganogramSection } from '@/components/sections/OrganogramSection';
import { MissionSection } from '@/components/sections/MissionSection';
import { SuccessStoriesSection } from '@/components/sections/SuccessStoriesSection';
import { TestimonialsSection } from '@/components/sections/TestimonialsSection';
import { LeadershipGlimpseSection } from '@/components/sections/LeadershipGlimpseSection';
import { DonateCTASection } from '@/components/sections/Donationsection';
import { getPublicOrganogramData } from '@/lib/publicOrganogram';

export const revalidate = 3600;

export default async function HomePage() {
  const organogramData = await getPublicOrganogramData();

  return (
    <main className="w-full overflow-x-hidden relative bg-white">
      <HeroSection />
      <DepartmentsSection />
      <VisionMissionSection />
      <OrganogramSection data={organogramData} variant="homepage" />
      <MissionSection />
      <SuccessStoriesSection />
      <TestimonialsSection />
      <LeadershipGlimpseSection />
      <DonateCTASection />
    </main>
  );
}
