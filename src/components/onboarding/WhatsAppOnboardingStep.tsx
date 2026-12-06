import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { BorderBeam } from 'border-beam';
import { TextMorph } from 'torph/react';
import { PikaIcon } from '@pikaicons/react';
import {
  ArrowRightIcon,
  CheckTickCircleIcon,
  LinkChainHorizontalIcon,
  ShieldCheckIcon,
  WhatsappIcon,
} from '@pikaicons/core-free';
import { usePrefersReducedMotion } from '../landing/usePrefersReducedMotion';

export interface WhatsAppOnboardingStepProps {
  lang?: 'en' | 'hi';
  onConnectMeta?: () => void;
  onLinkWhatsApp?: () => void;
  onSkip?: () => void;
  onNavigateHome?: () => void;
}

type ConnectingOption = 'meta' | 'link' | null;

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const RUBERT_FONT =
  "'Rubert', 'Roobert', 'Plus Jakarta Sans', 'Inter', 'Noto Sans Devanagari', sans-serif";
const INTER_FONT =
  "'Inter', 'Noto Sans Devanagari', -apple-system, BlinkMacSystemFont, sans-serif";

interface OnboardingCopy {
  brandName: string;
  stepper: {
    account: string;
    connect: string;
    dashboard: string;
  };
  stepBadge: string;
  headline: string;
  subcopy: string;
  metaCard: {
    badge: string;
    eyebrow: string;
    title: string;
    description: string;
    features: [string, string];
    ctaIdle: string;
    ctaLoading: string;
    footnote: string;
  };
  linkCard: {
    badge: string;
    eyebrow: string;
    title: string;
    description: string;
    features: [string, string];
    ctaIdle: string;
    ctaLoading: string;
    footnote: string;
  };
  securityNote: string;
  skipLabel: string;
}

const COPY_EN: OnboardingCopy = {
  brandName: 'FlowPilot AI',
  stepper: {
    account: '1. Account',
    connect: '2. Connect WhatsApp',
    dashboard: '3. Dashboard',
  },
  stepBadge: 'Step 2 of 3',
  headline: 'Connect Your WhatsApp',
  subcopy:
    'Connect your WhatsApp to streamline student admissions, automate parent updates, and unlock powerful AI features.',
  metaCard: {
    badge: 'Recommended',
    eyebrow: 'Official Cloud API',
    title: 'Connect Through Meta',
    description:
      "Connect your WhatsApp Business account through Meta's official integration for automated admissions and parent workflows.",
    features: [
      '24/7 AI Auto-Replies & Lead Capture',
      'Official Meta Cloud API Integration',
    ],
    ctaIdle: 'Connect with Meta',
    ctaLoading: 'Connecting to Meta…',
    footnote: 'Official Embedded Signup · Encrypted server-side tokens',
  },
  linkCard: {
    badge: 'Zero Setup Time',
    eyebrow: 'Quick & Easy Setup',
    title: 'Link Existing WhatsApp',
    description:
      'Already using WhatsApp? Link your existing WhatsApp experience to your workspace and start sharing immediately.',
    features: [
      'Instant wa.me Direct Chat Links',
      'Pre-Formatted Messages & Media Sharing',
    ],
    ctaIdle: 'Link WhatsApp',
    ctaLoading: 'Linking WhatsApp…',
    footnote: 'No Meta Developer Account required · Start in seconds',
  },
  securityNote:
    'FlowPilot AI strictly follows official WhatsApp policies. Zero unauthorized session scraping or web manipulation.',
  skipLabel: 'Skip for now',
};

const COPY_HI: OnboardingCopy = {
  brandName: 'FlowPilot AI',
  stepper: {
    account: '1. खाता',
    connect: '2. व्हाट्सएप कनेक्ट करें',
    dashboard: '3. डैशबोर्ड',
  },
  stepBadge: 'चरण 2 / 3',
  headline: 'अपना व्हाट्सएप कनेक्ट करें',
  subcopy:
    'छात्र प्रवेश को सरल बनाने, अभिभावक अपडेट स्वचालित करने और शक्तिशाली AI सुविधाएं अनलॉक करने के लिए अपना व्हाट्सएप कनेक्ट करें।',
  metaCard: {
    badge: 'अनुशंसित',
    eyebrow: 'आधिकारिक Cloud API',
    title: 'मेटा के माध्यम से कनेक्ट करें',
    description:
      'स्वचालित प्रवेश और अभिभावक अपडेट के लिए मेटा के आधिकारिक एकीकरण से अपना व्हाट्सएप बिजनेस खाता जोड़ें।',
    features: [
      '24/7 AI ऑटो-रिप्लाई और लीड कैप्चर',
      'आधिकारिक Meta Cloud API एकीकरण',
    ],
    ctaIdle: 'मेटा से कनेक्ट करें',
    ctaLoading: 'मेटा से जुड़ रहा है…',
    footnote: 'आधिकारिक एम्बेडेड साइनअप · सुरक्षित सर्वर टोकन',
  },
  linkCard: {
    badge: 'तुरंत सेटअप',
    eyebrow: 'त्वरित एवं आसान सेटअप',
    title: 'मौजूदा व्हाट्सएप लिंक करें',
    description:
      'पहले से व्हाट्सएप उपयोग कर रहे हैं? अपने मौजूदा नंबर को डैशबोर्ड से लिंक करें और तुरंत साझा करना शुरू करें।',
    features: [
      'तुरंत wa.me डायरेक्ट चैट लिंक',
      'प्री-फॉर्मेटेड संदेश और मीडिया शेयरिंग',
    ],
    ctaIdle: 'व्हाट्सएप लिंक करें',
    ctaLoading: 'व्हाट्सएप लिंक हो रहा है…',
    footnote: 'मेटा डेवलपर खाते की आवश्यकता नहीं · सेकंडों में शुरू करें',
  },
  securityNote:
    'FlowPilot AI आधिकारिक व्हाट्सएप नीतियों का सख्ती से पालन करता है। कोई अनधिकृत वेब सत्र हेरफेर नहीं।',
  skipLabel: 'अभी के लिए छोड़ें',
};

export const WhatsAppOnboardingStep: React.FC<WhatsAppOnboardingStepProps> = ({
  lang = 'en',
  onConnectMeta,
  onLinkWhatsApp,
  onSkip,
  onNavigateHome,
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [connectingOption, setConnectingOption] =
    useState<ConnectingOption>(null);

  const actionTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const modalObserverRef = useRef<MutationObserver | null>(null);

  const copy = lang === 'hi' ? COPY_HI : COPY_EN;

  const clearPendingTimers = () => {
    if (actionTimerRef.current !== null) {
      window.clearTimeout(actionTimerRef.current);
      actionTimerRef.current = null;
    }
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (modalObserverRef.current) {
      modalObserverRef.current.disconnect();
      modalObserverRef.current = null;
    }
  };

  useEffect(() => {
    const handleReactLinkModalClosed = () => {
      setConnectingOption((prev) => (prev === 'link' ? null : prev));
    };
    window.addEventListener(
      'flowpilot:link-modal-closed',
      handleReactLinkModalClosed
    );
    return () => {
      window.removeEventListener(
        'flowpilot:link-modal-closed',
        handleReactLinkModalClosed
      );
      clearPendingTimers();
    };
  }, []);

  // Watch the target modal so the button morphs smoothly back when the modal closes.
  const observeModalReset = (modalId: string) => {
    const modalEl = document.getElementById(modalId);
    if (!modalEl) {
      resetTimerRef.current = window.setTimeout(() => {
        setConnectingOption(null);
      }, 1500);
      return;
    }

    let wasOpened = !modalEl.classList.contains('hidden');
    const observer = new MutationObserver(() => {
      const isHidden = modalEl.classList.contains('hidden');
      if (!isHidden) {
        wasOpened = true;
      } else if (wasOpened) {
        setConnectingOption(null);
        observer.disconnect();
        if (modalObserverRef.current === observer) {
          modalObserverRef.current = null;
        }
      }
    });

    observer.observe(modalEl, { attributes: true, attributeFilter: ['class'] });
    modalObserverRef.current = observer;

    resetTimerRef.current = window.setTimeout(() => {
      if (modalEl.classList.contains('hidden')) {
        setConnectingOption(null);
        observer.disconnect();
      }
    }, 2400);
  };

  const triggerConnection = (
    event: React.MouseEvent<HTMLButtonElement>,
    option: Exclude<ConnectingOption, null>,
    modalId: string,
    handler?: () => void
  ) => {
    // Prevent global delegated document click listeners from opening the modal
    // twice before the Torf button morph finishes its initial visual beat.
    event.stopPropagation();
    if (connectingOption !== null) return;

    clearPendingTimers();
    setConnectingOption(option);

    const launchDelay = prefersReducedMotion ? 0 : 260;
    actionTimerRef.current = window.setTimeout(() => {
      actionTimerRef.current = null;
      if (handler) {
        handler();
      } else {
        const app = (window as Window & { flowPilotApp?: any }).flowPilotApp;
        if (option === 'meta') {
          app?.openOnboardingMetaModal?.();
        } else {
          app?.openOnboardingLinkModal?.();
        }
      }
      observeModalReset(modalId);
    }, launchDelay);
  };

  // Jakub Antalík blur-in Y-axis staggered entrance (collapses gracefully under reduced motion).
  const blurSlideReveal = (delay: number, yOffset: number) =>
    prefersReducedMotion
      ? {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          transition: { duration: 0.16, ease: EASE_OUT },
        }
      : {
          initial: { opacity: 0, y: yOffset, filter: 'blur(7px)' },
          animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
          transition: { duration: 0.36, delay, ease: EASE_OUT },
        };

  return (
    <div
      className="onboarding-radial-backdrop relative isolate flex min-h-screen flex-col selection:bg-[#25D366]/20 selection:text-[#052e16]"
      style={{ fontFamily: INTER_FONT }}
    >
      {/* Top Minimalist Bar with Brand & Progress Stepper */}
      <header className="sticky top-0 z-20 border-b border-black/[0.06] bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <a
            href="/"
            id="onboarding-logo-link"
            onClick={(e) => {
              if (onNavigateHome) {
                e.preventDefault();
                e.stopPropagation();
                onNavigateHome();
              }
            }}
            className="group inline-flex items-center gap-2.5 rounded-lg text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#0B0F0D] text-[#25D366] shadow-sm shadow-black/15 ring-1 ring-black/10 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03]">
              <PikaIcon
                icon={WhatsappIcon}
                size={16}
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </span>
            <span
              className="text-[17px] font-bold tracking-[-0.025em] text-neutral-950"
              style={{ fontFamily: RUBERT_FONT }}
            >
              {copy.brandName}
            </span>
          </a>

          {/* Elegant Progress Stepper */}
          <nav aria-label="Onboarding progress" className="flex items-center">
            <ol className="flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-[12px] font-medium tracking-[-0.01em] text-neutral-500 shadow-sm shadow-black/5 ring-1 ring-black/[0.08] sm:gap-2.5 sm:px-3.5">
              <li className="flex items-center gap-1.5 text-neutral-700">
                <PikaIcon
                  icon={CheckTickCircleIcon}
                  size={14}
                  strokeWidth={1.65}
                  className="shrink-0 text-[#16A34A]"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">{copy.stepper.account}</span>
                <span className="sm:hidden">1</span>
              </li>

              <li className="text-neutral-300" aria-hidden="true">
                <span className="inline-block h-px w-3 bg-black/10 align-middle sm:w-4" />
              </li>

              <li
                aria-current="step"
                className="flex items-center gap-1.5 font-semibold text-neutral-950"
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-[#25D366] ring-[3px] ring-[#25D366]/20"
                  aria-hidden="true"
                />
                <span>{copy.stepper.connect}</span>
              </li>

              <li className="text-neutral-300" aria-hidden="true">
                <span className="inline-block h-px w-3 bg-black/10 align-middle sm:w-4" />
              </li>

              <li className="flex items-center gap-1.5 text-neutral-400">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full border border-neutral-300"
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">{copy.stepper.dashboard}</span>
                <span className="sm:hidden">3</span>
              </li>
            </ol>
          </nav>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-14">
        {/* Header Area: Enters first */}
        <motion.div
          {...blurSlideReveal(0, 10)}
          className="mx-auto mb-10 max-w-xl text-center sm:mb-12"
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[12px] font-medium tracking-[-0.01em] text-neutral-700 shadow-sm shadow-black/5 ring-1 ring-black/10">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#25D366]"
              aria-hidden="true"
            />
            <span>{copy.stepBadge}</span>
          </div>

          <h1
            className="text-balance text-[2rem] font-bold leading-[1.12] tracking-[-0.032em] text-neutral-950 sm:text-[2.5rem]"
            style={{ fontFamily: RUBERT_FONT }}
          >
            {copy.headline}
          </h1>

          <p className="mx-auto mt-3.5 max-w-lg text-pretty text-[15px] font-normal leading-[1.6] tracking-[-0.01em] text-neutral-600 sm:text-[16px]">
            {copy.subcopy}
          </p>
        </motion.div>

        {/* Balanced 2-Column Bento Grid */}
        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:gap-7">
          {/* CARD 1 (Left): Official Cloud API — BorderBeam + Kobra Systems + Blur-in Reveal */}
          <motion.div {...blurSlideReveal(0.075, 14)} className="flex">
            <BorderBeam
              size="md"
              colorVariant="forest"
              theme="light"
              borderRadius={22}
              duration={4.5}
              strength={0.85}
              brightness={1.15}
              saturation={1.35}
              hueRange={12}
              active={!prefersReducedMotion}
              className="onboarding-card-lift w-full rounded-[22px] bg-white shadow-sm shadow-black/5 ring-1 ring-black/10"
            >
              <article className="relative flex h-full flex-col justify-between rounded-[22px] bg-white p-6 sm:p-8">
                <div>
                  {/* Card Top Row: Clean Pikaicon + Sleek Inline Tag */}
                  <div className="mb-6 flex items-center justify-between gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[#f2fbf5] text-[#16A34A] shadow-sm shadow-black/5 ring-1 ring-[#16A34A]/15">
                      <PikaIcon
                        icon={WhatsappIcon}
                        size={22}
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </div>

                    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-[11.5px] font-semibold tracking-[-0.01em] text-green-700 ring-1 ring-green-600/15">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#25D366]"
                        aria-hidden="true"
                      />
                      <span>{copy.metaCard.badge}</span>
                    </span>
                  </div>

                  <p className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-green-700">
                    {copy.metaCard.eyebrow}
                  </p>

                  <h2
                    className="text-[22px] font-bold leading-[1.2] tracking-[-0.026em] text-neutral-950"
                    style={{ fontFamily: RUBERT_FONT }}
                  >
                    {copy.metaCard.title}
                  </h2>

                  <p className="mt-2.5 text-pretty text-[14px] leading-[1.6] tracking-[-0.008em] text-neutral-600">
                    {copy.metaCard.description}
                  </p>

                  {/* Minimalist Feature List */}
                  <ul className="mt-6 space-y-3">
                    {copy.metaCard.features.map((feature) => (
                      <li
                        key={feature}
                        className="flex items-start gap-2.5 text-[13.5px] leading-[1.45] text-neutral-800"
                      >
                        <PikaIcon
                          icon={CheckTickCircleIcon}
                          size={16}
                          strokeWidth={1.45}
                          className="mt-0.5 shrink-0 text-[#16A34A]"
                          aria-hidden="true"
                        />
                        <span className="font-medium tracking-[-0.008em]">
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Primary Brand Green CTA with Torf TextMorph */}
                <div className="mt-8 border-t border-black/[0.06] pt-6">
                  <button
                    type="button"
                    id="onboarding-opt-meta-btn"
                    aria-busy={connectingOption === 'meta'}
                    disabled={connectingOption === 'link'}
                    onClick={(e) =>
                      triggerConnection(
                        e,
                        'meta',
                        'modal-onboarding-meta',
                        onConnectMeta
                      )
                    }
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-[#16A34A] px-5 text-[14px] font-semibold tracking-[-0.01em] text-white shadow-[0_1px_2px_rgba(0,0,0,0.16),0_8px_20px_-6px_rgba(22,163,74,0.42),inset_0_1px_0_rgba(255,255,255,0.22)] ring-1 ring-[#15803D] transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#15803D] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                  >
                    <PikaIcon
                      icon={WhatsappIcon}
                      size={16}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <TextMorph
                      duration={280}
                      ease="cubic-bezier(0.23, 1, 0.32, 1)"
                      locale={lang}
                      respectReducedMotion
                    >
                      {connectingOption === 'meta'
                        ? copy.metaCard.ctaLoading
                        : copy.metaCard.ctaIdle}
                    </TextMorph>
                  </button>

                  <p className="mt-2.5 text-center text-[11.5px] tracking-[-0.005em] text-neutral-400">
                    {copy.metaCard.footnote}
                  </p>
                </div>
              </article>
            </BorderBeam>
          </motion.div>

          {/* CARD 2 (Right): Quick & Easy Setup — Kobra Systems + Blur-in Reveal */}
          <motion.div {...blurSlideReveal(0.13, 16)} className="flex">
            <article className="onboarding-card-lift relative flex w-full flex-col justify-between rounded-[22px] bg-white p-6 shadow-sm shadow-black/5 ring-1 ring-black/10 sm:p-8">
              <div>
                {/* Card Top Row: Link Pikaicon + Sleek Inline Tag */}
                <div className="mb-6 flex items-center justify-between gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-neutral-100/90 text-neutral-800 shadow-sm shadow-black/5 ring-1 ring-black/[0.08]">
                    <PikaIcon
                      icon={LinkChainHorizontalIcon}
                      size={22}
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  </div>

                  <span className="inline-flex items-center rounded-full bg-neutral-100 px-2.5 py-1 text-[11.5px] font-semibold tracking-[-0.01em] text-neutral-700 ring-1 ring-black/[0.08]">
                    {copy.linkCard.badge}
                  </span>
                </div>

                <p className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-[0.06em] text-neutral-500">
                  {copy.linkCard.eyebrow}
                </p>

                <h2
                  className="text-[22px] font-bold leading-[1.2] tracking-[-0.026em] text-neutral-950"
                  style={{ fontFamily: RUBERT_FONT }}
                >
                  {copy.linkCard.title}
                </h2>

                <p className="mt-2.5 text-pretty text-[14px] leading-[1.6] tracking-[-0.008em] text-neutral-600">
                  {copy.linkCard.description}
                </p>

                {/* Minimalist Feature List */}
                <ul className="mt-6 space-y-3">
                  {copy.linkCard.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2.5 text-[13.5px] leading-[1.45] text-neutral-800"
                    >
                      <PikaIcon
                        icon={CheckTickCircleIcon}
                        size={16}
                        strokeWidth={1.45}
                        className="mt-0.5 shrink-0 text-neutral-600"
                        aria-hidden="true"
                      />
                      <span className="font-medium tracking-[-0.008em]">
                        {feature}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Subtle Ghost/Outline CTA with Torf TextMorph */}
              <div className="mt-8 border-t border-black/[0.06] pt-6">
                <button
                  type="button"
                  id="onboarding-opt-link-btn"
                  aria-busy={connectingOption === 'link'}
                  disabled={connectingOption === 'meta'}
                  onClick={(e) =>
                    triggerConnection(
                      e,
                      'link',
                      'modal-onboarding-link',
                      onLinkWhatsApp
                    )
                  }
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-white px-5 text-[14px] font-semibold tracking-[-0.01em] text-neutral-900 shadow-sm shadow-black/5 ring-1 ring-black/15 transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-neutral-50 hover:ring-black/25 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  <PikaIcon
                    icon={LinkChainHorizontalIcon}
                    size={16}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <TextMorph
                    duration={280}
                    ease="cubic-bezier(0.23, 1, 0.32, 1)"
                    locale={lang}
                    respectReducedMotion
                  >
                    {connectingOption === 'link'
                      ? copy.linkCard.ctaLoading
                      : copy.linkCard.ctaIdle}
                  </TextMorph>
                </button>

                <p className="mt-2.5 text-center text-[11.5px] tracking-[-0.005em] text-neutral-400">
                  {copy.linkCard.footnote}
                </p>
              </div>
            </article>
          </motion.div>
        </div>

        {/* Quiet Security Guarantee & Skip Link */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{
            duration: prefersReducedMotion ? 0.14 : 0.28,
            delay: prefersReducedMotion ? 0 : 0.17,
            ease: EASE_OUT,
          }}
          className="mx-auto mt-10 flex max-w-2xl flex-col items-center gap-4 text-center"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-2 text-[12px] leading-[1.45] text-neutral-500 shadow-sm shadow-black/5 ring-1 ring-black/[0.07]">
            <PikaIcon
              icon={ShieldCheckIcon}
              size={15}
              strokeWidth={1.5}
              className="shrink-0 text-[#16A34A]"
              aria-hidden="true"
            />
            <span>{copy.securityNote}</span>
          </div>

          <button
            type="button"
            id="onboarding-skip-btn"
            onClick={(e) => {
              if (onSkip) {
                e.preventDefault();
                e.stopPropagation();
                onSkip();
              }
            }}
            className="group inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] font-medium tracking-[-0.01em] text-neutral-500 transition-colors duration-150 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2"
          >
            <span>{copy.skipLabel}</span>
            <PikaIcon
              icon={ArrowRightIcon}
              size={14}
              strokeWidth={1.6}
              className="transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        </motion.div>
      </main>
    </div>
  );
};

export default WhatsAppOnboardingStep;
