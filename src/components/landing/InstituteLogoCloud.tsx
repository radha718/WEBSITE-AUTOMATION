import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

interface InstituteLogo {
  id: string;
  name: string;
  renderMark: () => React.ReactNode;
}

const INSTITUTE_SETS: [InstituteLogo[], InstituteLogo[]] = [
  [
    {
      id: 'nalanda',
      name: 'Nalanda Prep',
      renderMark: () => (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 19.5V6.5L12 3l8 3.5v13" />
          <path d="M9 19.5v-6h6v6" />
          <path d="M8 9.5h8" />
        </svg>
      ),
    },
    {
      id: 'meridian',
      name: 'Meridian Academy',
      renderMark: () => (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M3.5 12h17" />
          <path d="M12 3.5c2.6 2.4 2.6 14.6 0 17" />
          <path d="M12 3.5c-2.6 2.4-2.6 14.6 0 17" />
        </svg>
      ),
    },
    {
      id: 'takshila',
      name: 'Takshila STEM',
      renderMark: () => (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="12 3 20 7.5 20 16.5 12 21 4 16.5 4 7.5 12 3" />
          <path d="M12 12l8-4.5" />
          <path d="M12 12v9" />
          <path d="M12 12L4 7.5" />
        </svg>
      ),
    },
    {
      id: 'crestview',
      name: 'Crestview Public',
      renderMark: () => (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l8 4-8 4-8-4 8-4z" />
          <path d="M6 10.5v5.5c0 1.8 2.7 3 6 3s6-1.2 6-3v-5.5" />
        </svg>
      ),
    },
    {
      id: 'oakridge',
      name: 'Oakridge Scholars',
      renderMark: () => (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="4" width="7" height="7" rx="1.5" />
          <rect x="13" y="4" width="7" height="7" rx="1.5" />
          <rect x="4" y="13" width="7" height="7" rx="1.5" />
          <path d="M16.5 13v7M13 16.5h7" />
        </svg>
      ),
    },
  ],
  [
    {
      id: 'vidyabridge',
      name: 'VidyaBridge',
      renderMark: () => (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 17c2-6 5-9 8-9s6 3 8 9" />
          <path d="M3 17h18" />
          <path d="M12 8v9" />
        </svg>
      ),
    },
    {
      id: 'sankalp',
      name: 'Sankalp Classes',
      renderMark: () => (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4L12 3z" />
        </svg>
      ),
    },
    {
      id: 'horizon',
      name: 'Horizon EdTech',
      renderMark: () => (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 15h18" />
          <path d="M6.5 15a5.5 5.5 0 0 1 11 0" />
          <path d="M6 19h12" />
        </svg>
      ),
    },
    {
      id: 'apex',
      name: 'Apex Coaching',
      renderMark: () => (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 19L12 4l8 15" />
          <path d="M7.5 13.5h9" />
        </svg>
      ),
    },
    {
      id: 'northstar',
      name: 'Northstar Campus',
      renderMark: () => (
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <path d="M12 7v5l3.5 2" />
        </svg>
      ),
    },
  ],
];

const EASE_OUT_EXPO: [number, number, number, number] = [0.23, 1, 0.32, 1];

interface InstituteLogoCloudProps {
  label: string;
}

export const InstituteLogoCloud: React.FC<InstituteLogoCloudProps> = ({ label }) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [activeSetIndex, setActiveSetIndex] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveSetIndex((prev) => (prev + 1) % INSTITUTE_SETS.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  const currentLogos = INSTITUTE_SETS[activeSetIndex];

  return (
    <div
      className="mx-auto mt-14 w-full max-w-5xl border-t border-black/[0.06] pt-8 sm:mt-16"
      aria-label={label}
    >
      <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center lg:gap-10">
        {/* Left-aligned label (Aceternity Single Row Logo Cloud layout) */}
        <p className="shrink-0 text-[13px] font-medium tracking-[-0.01em] text-neutral-500">
          {label}
        </p>

        {/* Right-aligned logo strip with Jakub Antalík's staggered X-axis blur-in reveal */}
        <div className="relative w-full overflow-hidden py-1 lg:w-auto lg:flex-1">
          <div className="grid grid-cols-2 items-center gap-x-6 gap-y-4 sm:grid-cols-3 lg:flex lg:items-center lg:justify-end lg:gap-x-8">
            <AnimatePresence mode="popLayout" initial={true}>
              {currentLogos.map((logo, index) => (
                <motion.div
                  key={`${activeSetIndex}-${logo.id}`}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, x: 24, filter: 'blur(8px)' }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, x: 0, filter: 'blur(0px)' }
                  }
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, x: -24, filter: 'blur(8px)' }
                  }
                  transition={{
                    duration: prefersReducedMotion ? 0.15 : 0.42,
                    delay: prefersReducedMotion ? 0 : index * 0.055,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="inline-flex items-center gap-2 whitespace-nowrap text-neutral-500 transition-colors duration-150 hover:text-neutral-900"
                >
                  {logo.renderMark()}
                  <span className="font-display text-[14px] font-semibold tracking-[-0.02em]">
                    {logo.name}
                  </span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
};
