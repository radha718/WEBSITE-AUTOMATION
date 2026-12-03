import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { PikaIcon } from '@pikaicons/react';
import { ArrowRightIcon, WhatsappIcon } from '@pikaicons/core-free';
import { AnnouncementBadge } from './AnnouncementBadge';
import { WhatsAppAgentChatBox } from './WhatsAppAgentChatBox';
import { InstituteLogoCloud } from './InstituteLogoCloud';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

export interface WhatsAppHeroSectionProps {
  lang?: 'en' | 'hi';
  onConnectWhatsApp?: () => void;
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const WhatsAppHeroSection: React.FC<WhatsAppHeroSectionProps> = ({
  lang = 'en',
  onConnectWhatsApp,
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [scenarioTrigger, setScenarioTrigger] = useState<string | null>(null);

  const handleConnect = () => {
    if (onConnectWhatsApp) {
      onConnectWhatsApp();
      return;
    }
    if (typeof window !== 'undefined' && (window as any).flowPilotApp?.openWhatsAppConnectModal) {
      (window as any).flowPilotApp.openWhatsAppConnectModal();
    }
  };

  const handleBadgeClick = () => {
    setScenarioTrigger(null);
    window.requestAnimationFrame(() => {
      setScenarioTrigger('parent-updates');
    });
  };

  const copy =
    lang === 'hi'
      ? {
          badgeTag: 'नया',
          badgeText: 'स्वचालित अभिभावक अपडेट',
          headline: 'संस्थानों के लिए व्हाट्सएप ऑटोमेशन।',
          subheadline:
            'विद्यार्थियों की पूछताछ का सेकंडों में उत्तर दें, अभिभावकों को फीस व उपस्थिति अपडेट भेजें, और पूरा एडमिशन वर्कफ़्लो व्हाट्सएप पर चलाएं।',
          primaryCta: 'व्हाट्सएप कनेक्ट करें',
          secondaryCta: 'यह कैसे काम करता है',
          trustedBy: 'प्रमुख संस्थानों का भरोसा',
        }
      : {
          badgeTag: 'New',
          badgeText: 'Automated Parent Updates',
          headline: 'WhatsApp automation for institutes.',
          subheadline:
            'Reply to student inquiries in seconds, send attendance and fee updates to parents, and run your admissions desk directly on WhatsApp.',
          primaryCta: 'Connect WhatsApp',
          secondaryCta: 'See how it works',
          trustedBy: 'Trusted by institutes',
        };

  return (
    <section className="hero-whatsapp-canvas relative isolate overflow-hidden pt-[7.25rem] pb-16 sm:pt-[8.25rem] sm:pb-20 lg:pt-[9.25rem] lg:pb-24">
      {/* Seamless multi-layered radial gradient: Top Black -> Middle vibrant WhatsApp Brand Green -> Bottom White */}
      <div className="hero-radial-backdrop pointer-events-none absolute inset-0 -z-10" aria-hidden="true" />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Centered Header Stack */}
        <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
          {/* 1. Top Announcement Badge with Jakub Antalík's BorderBeam */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.38, ease: EASE_OUT }}
          >
            <AnnouncementBadge
              badgeTag={copy.badgeTag}
              label={copy.badgeText}
              onClick={handleBadgeClick}
            />
          </motion.div>

          {/* 2. Centered Headline in Roobert/Rubert with subtle top-to-bottom text gradient */}
          <motion.h1
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.44, delay: 0.05, ease: EASE_OUT }}
            className="hero-display-headline mt-7 bg-gradient-to-b from-white via-white to-white/75 bg-clip-text font-display text-[2.125rem] font-bold leading-[1.1] tracking-[-0.036em] text-transparent sm:text-[3rem] lg:whitespace-nowrap lg:text-[3.625rem]"
          >
            {copy.headline}
          </motion.h1>

          {/* Subheadline in Inter */}
          <motion.p
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.44, delay: 0.1, ease: EASE_OUT }}
            className="mt-5 max-w-xl font-sans text-[15.5px] font-normal leading-[1.6] tracking-[-0.01em] text-white/75 sm:text-[17px]"
          >
            {copy.subheadline}
          </motion.p>

          {/* Crisp Kobra-styled Action Bar */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.14, ease: EASE_OUT }}
            className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <button
              type="button"
              id="hero-connect-btn"
              onClick={handleConnect}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-[14px] font-semibold tracking-[-0.01em] text-neutral-950 shadow-[0_1px_2px_rgba(0,0,0,0.14),0_8px_24px_-6px_rgba(0,0,0,0.3)] ring-1 ring-black/10 transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-neutral-100 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050806] sm:w-auto"
            >
              <PikaIcon
                icon={WhatsappIcon}
                size={16}
                strokeWidth={1.85}
                className="text-[#16A34A]"
                aria-hidden="true"
              />
              <span>{copy.primaryCta}</span>
            </button>

            <a
              href="#how-it-works"
              className="group inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-white/[0.08] px-5 text-[14px] font-medium tracking-[-0.01em] text-white/90 shadow-sm shadow-black/10 ring-1 ring-white/15 backdrop-blur-md transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-white/[0.14] hover:text-white active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:w-auto"
            >
              <span>{copy.secondaryCta}</span>
              <PikaIcon
                icon={ArrowRightIcon}
                size={15}
                strokeWidth={1.75}
                className="text-white/75 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </a>
          </motion.div>
        </div>

        {/* 3. Floating WhatsApp Agent Chat Box (Kobra Systems + Torph + Pikaicons + Jakub Reveal) */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.18, ease: EASE_OUT }}
          className="mt-10 sm:mt-12"
        >
          <WhatsAppAgentChatBox
            lang={lang}
            onConnectWhatsApp={handleConnect}
            activeScenarioTrigger={scenarioTrigger}
          />
        </motion.div>

        {/* 4. Social Proof: Left-aligned "Trusted by institutes" + Right-aligned Aceternity UI Logo Cloud */}
        <InstituteLogoCloud label={copy.trustedBy} />
      </div>
    </section>
  );
};

export default WhatsAppHeroSection;
