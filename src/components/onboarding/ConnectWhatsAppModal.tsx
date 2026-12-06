import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BorderBeam } from 'border-beam';
import { TextMorph } from 'torph/react';
import { PikaIcon } from '@pikaicons/react';
import {
  ChatSolidIcon,
  CheckTickCircleIcon,
  LinkChainHorizontalIcon,
  MultipleCrossCancelIcon,
  WhatsappSolidIcon,
} from '@pikaicons/core-free';
import { usePrefersReducedMotion } from '../landing/usePrefersReducedMotion';

export interface ConnectWhatsAppModalProps {
  isOpen: boolean;
  lang?: 'en' | 'hi';
  onClose: () => void;
  onConnectOfficial?: () => Promise<void> | void;
  onConnectLinked?: () => Promise<void> | void;
}

type ActiveConnectionOption = 'official' | 'linked' | null;

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const RUBERT_FONT =
  "'Rubert', 'Roobert', 'Plus Jakarta Sans', 'Inter', 'Noto Sans Devanagari', sans-serif";
const INTER_FONT =
  "'Inter', 'Noto Sans Devanagari', -apple-system, BlinkMacSystemFont, sans-serif";

interface ModalCopy {
  title: string;
  subtitle: string;
  closeLabel: string;
  trustBanner: string;
  officialCard: {
    title: string;
    badge: string;
    description: string;
    ctaIdle: string;
    ctaLoading: string;
  };
  linkedCard: {
    title: string;
    badge: string;
    description: string;
    ctaIdle: string;
    ctaLoading: string;
  };
  securityNotes: [string, string];
}

const COPY_EN: ModalCopy = {
  title: 'Connect WhatsApp',
  subtitle: 'Official Meta WhatsApp Business Cloud API',
  closeLabel: 'Close Connect WhatsApp dialog',
  trustBanner:
    "FlowPilot AI connects via Meta's official Cloud API for secure AI replies—no password or unauthorized sessions required.",
  officialCard: {
    title: 'Official Meta Authorization',
    badge: 'Recommended',
    description: 'Authorizes your business number via Meta Embedded Signup',
    ctaIdle: 'Connect WhatsApp with Meta',
    ctaLoading: 'Connecting to Meta…',
  },
  linkedCard: {
    title: 'Link Existing WhatsApp Device',
    badge: 'Instant Link',
    description: 'Scan QR code or use 8-digit pairing code with your phone',
    ctaIdle: 'Link WhatsApp Device (Scan QR)',
    ctaLoading: 'Opening QR Link…',
  },
  securityNotes: [
    'Never asks for or stores your WhatsApp password.',
    'Official Meta Cloud API (Graph v21.0) · Zero scraping.',
  ],
};

const COPY_HI: ModalCopy = {
  title: 'व्हाट्सएप कनेक्ट करें',
  subtitle: 'आधिकारिक मेटा व्हाट्सएप बिजनेस क्लाउड API',
  closeLabel: 'संवाद बंद करें',
  trustBanner:
    'FlowPilot AI सुरक्षित AI उत्तरों के लिए Meta के आधिकारिक Cloud API से जुड़ता है—कोई पासवर्ड या अनधिकृत सेशन आवश्यक नहीं।',
  officialCard: {
    title: 'आधिकारिक मेटा प्रमाणीकरण',
    badge: 'अनुशंसित',
    description: 'Meta Embedded Signup के माध्यम से अपना बिजनेस नंबर अधिकृत करें',
    ctaIdle: 'Meta से WhatsApp कनेक्ट करें',
    ctaLoading: 'Meta से जुड़ रहा है…',
  },
  linkedCard: {
    title: 'मौजूदा व्हाट्सएप डिवाइस लिंक करें',
    badge: 'तुरंत लिंक',
    description: 'अपने फोन से QR कोड स्कैन करें या 8-अंकों का पेयरिंग कोड उपयोग करें',
    ctaIdle: 'WhatsApp डिवाइस लिंक करें (QR स्कैन)',
    ctaLoading: 'QR लिंक खुल रहा है…',
  },
  securityNotes: [
    'आपका व्हाट्सएप पासवर्ड कभी नहीं मांगा या सेव किया जाता।',
    'आधिकारिक Meta Cloud API (Graph v21.0) · शून्य स्क्रैपिंग।',
  ],
};

export const ConnectWhatsAppModal: React.FC<ConnectWhatsAppModalProps> = ({
  isOpen,
  lang = 'en',
  onClose,
  onConnectOfficial,
  onConnectLinked,
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [activeOption, setActiveOption] =
    useState<ActiveConnectionOption>(null);

  const titleId = useId();
  const descId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isMountedRef = useRef(true);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const copy = lang === 'hi' ? COPY_HI : COPY_EN;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setActiveOption(null);
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const frameId = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      previousFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleConnectOfficialClick = async () => {
    if (activeOption !== null) return;
    setActiveOption('official');
    try {
      if (!prefersReducedMotion) {
        await new Promise((resolve) => window.setTimeout(resolve, 260));
      }
      await onConnectOfficial?.();
    } finally {
      if (isMountedRef.current) {
        setActiveOption(null);
      }
    }
  };

  const handleConnectLinkedClick = async (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.stopPropagation();
    if (activeOption !== null) return;
    setActiveOption('linked');
    try {
      if (!prefersReducedMotion) {
        await new Promise((resolve) => window.setTimeout(resolve, 240));
      }
      await onConnectLinked?.();
    } finally {
      if (isMountedRef.current) {
        setActiveOption(null);
      }
    }
  };

  // Staggered Y-axis blur-in reveal (collapses cleanly under prefers-reduced-motion)
  const staggerReveal = (delay: number, yOffset: number) =>
    prefersReducedMotion
      ? {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          transition: { duration: 0.16, ease: EASE_OUT },
        }
      : {
          initial: { opacity: 0, y: yOffset, filter: 'blur(6px)' },
          animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
          transition: { duration: 0.3, delay, ease: EASE_OUT },
        };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="whatsapp-connect-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            pointerEvents: 'none',
            transition: { duration: 0.18, ease: EASE_OUT },
          }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6 selection:bg-[#25D366]/20 selection:text-[#052e16]"
          style={{ fontFamily: INTER_FONT }}
        >
          {/* Atmospheric scrim */}
          <div
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 bg-neutral-950/45 backdrop-blur-[6px]"
          />

          {/* Kobra Systems Modal Surface */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.95 }
            }
            animate={{ opacity: 1, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0.14, ease: EASE_OUT } }
                : {
                    opacity: 0,
                    scale: 0.96,
                    transition: { duration: 0.18, ease: EASE_OUT },
                  }
            }
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className="relative z-10 my-auto w-full max-w-[496px] origin-center rounded-[24px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_20px_50px_-12px_rgba(5,20,12,0.18),0_40px_90px_-20px_rgba(5,8,6,0.22)] ring-1 ring-black/10 sm:p-6"
          >
            {/* Subtle Close Button */}
            <button
              ref={closeBtnRef}
              type="button"
              data-close-modal
              onClick={onClose}
              aria-label={copy.closeLabel}
              className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-neutral-100 hover:text-neutral-900 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]"
            >
              <PikaIcon
                icon={MultipleCrossCancelIcon}
                size={16}
                strokeWidth={1.6}
                aria-hidden="true"
              />
            </button>

            {/* 1. HEADER */}
            <motion.header
              {...staggerReveal(0.02, 6)}
              className="flex items-center gap-3.5 pr-9"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[#0B0F0D] text-white shadow-sm shadow-black/15 ring-1 ring-black/15">
                <PikaIcon
                  icon={ChatSolidIcon}
                  size={20}
                  aria-hidden="true"
                />
              </div>

              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="text-[20px] font-bold leading-[1.2] tracking-[-0.028em] text-neutral-950"
                  style={{ fontFamily: RUBERT_FONT }}
                >
                  {copy.title}
                </h2>
                <p
                  id={descId}
                  className="mt-0.5 text-[13px] font-normal leading-[1.45] tracking-[-0.01em] text-neutral-500"
                >
                  {copy.subtitle}
                </p>
              </div>
            </motion.header>

            {/* 2. TRUST INFO BANNER */}
            <motion.div
              {...staggerReveal(0.055, 8)}
              className="mt-4 rounded-[14px] bg-gray-50/50 px-3.5 py-3"
            >
              <p className="text-[12.5px] font-normal leading-[1.5] tracking-[-0.008em] text-neutral-600">
                {copy.trustBanner}
              </p>
            </motion.div>

            {/* CONNECTION CARDS */}
            <div className="mt-4 space-y-3">
              {/* 3. CARD 1: Official Meta Authorization (BorderBeam + Kobra Systems + Dark CTA) */}
              <motion.div {...staggerReveal(0.1, 10)}>
                <BorderBeam
                  size="md"
                  colorVariant="forest"
                  theme="light"
                  borderRadius={18}
                  duration={4.5}
                  strength={0.85}
                  brightness={1.15}
                  saturation={1.35}
                  hueRange={12}
                  active={!prefersReducedMotion}
                  className="onboarding-card-lift rounded-[18px] bg-white shadow-sm shadow-black/5 ring-1 ring-black/10"
                >
                  <article className="relative rounded-[18px] bg-white p-[18px] sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#f2fbf5] text-[#16A34A] shadow-sm shadow-black/5 ring-1 ring-[#16A34A]/15">
                          <PikaIcon
                            icon={WhatsappSolidIcon}
                            size={18}
                            aria-hidden="true"
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3
                              className="text-[15px] font-bold leading-[1.25] tracking-[-0.022em] text-neutral-950"
                              style={{ fontFamily: RUBERT_FONT }}
                            >
                              {copy.officialCard.title}
                            </h3>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-semibold tracking-[-0.01em] text-green-700 ring-1 ring-green-600/15">
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-[#25D366]"
                                aria-hidden="true"
                              />
                              <span>{copy.officialCard.badge}</span>
                            </span>
                          </div>
                          <p className="mt-1 text-[12.5px] leading-[1.45] tracking-[-0.008em] text-neutral-500">
                            {copy.officialCard.description}
                          </p>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      id="modal-connect-official-btn"
                      disabled={activeOption !== null}
                      aria-busy={activeOption === 'official'}
                      onClick={() => void handleConnectOfficialClick()}
                      className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-[11px] bg-[#0B0F0D] px-4 text-[13.5px] font-semibold tracking-[-0.01em] text-white shadow-[0_1px_2px_rgba(0,0,0,0.2),0_6px_16px_-6px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.16)] ring-1 ring-black/90 transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#171E1B] active:scale-[0.97] disabled:cursor-wait disabled:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                    >
                      <TextMorph
                        duration={280}
                        ease="cubic-bezier(0.23, 1, 0.32, 1)"
                        locale={lang}
                        respectReducedMotion
                      >
                        {activeOption === 'official'
                          ? copy.officialCard.ctaLoading
                          : copy.officialCard.ctaIdle}
                      </TextMorph>
                    </button>
                  </article>
                </BorderBeam>
              </motion.div>

              {/* 4. CARD 2: Link Existing WhatsApp Device (Kobra Systems + Brand Green CTA) */}
              <motion.div {...staggerReveal(0.145, 12)}>
                <article className="onboarding-card-lift relative rounded-[18px] bg-white p-[18px] shadow-sm shadow-black/5 ring-1 ring-black/10 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-neutral-100/90 text-neutral-800 shadow-sm shadow-black/5 ring-1 ring-black/[0.08]">
                        <PikaIcon
                          icon={LinkChainHorizontalIcon}
                          size={17}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3
                            className="text-[15px] font-bold leading-[1.25] tracking-[-0.022em] text-neutral-950"
                            style={{ fontFamily: RUBERT_FONT }}
                          >
                            {copy.linkedCard.title}
                          </h3>
                          <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-0.5 text-[11px] font-semibold tracking-[-0.01em] text-green-700 ring-1 ring-green-600/15">
                            {copy.linkedCard.badge}
                          </span>
                        </div>
                        <p className="mt-1 text-[12.5px] leading-[1.45] tracking-[-0.008em] text-neutral-500">
                          {copy.linkedCard.description}
                        </p>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    id="modal-connect-linked-btn"
                    disabled={activeOption !== null}
                    aria-busy={activeOption === 'linked'}
                    onClick={(e) => void handleConnectLinkedClick(e)}
                    className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-[11px] bg-[#16A34A] px-4 text-[13.5px] font-semibold tracking-[-0.01em] text-white shadow-[0_1px_2px_rgba(0,0,0,0.14),0_8px_18px_-6px_rgba(37,211,102,0.42),inset_0_1px_0_rgba(255,255,255,0.22)] ring-1 ring-[#15803D] transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#15803D] active:scale-[0.97] disabled:cursor-wait disabled:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                  >
                    <TextMorph
                      duration={280}
                      ease="cubic-bezier(0.23, 1, 0.32, 1)"
                      locale={lang}
                      respectReducedMotion
                    >
                      {activeOption === 'linked'
                        ? copy.linkedCard.ctaLoading
                        : copy.linkedCard.ctaIdle}
                    </TextMorph>
                  </button>
                </article>
              </motion.div>
            </div>

            {/* 5. SECURITY FOOTER */}
            <motion.footer
              {...staggerReveal(0.185, 6)}
              className="mt-4 space-y-1.5 border-t border-black/[0.06] pt-3.5"
            >
              {copy.securityNotes.map((note) => (
                <div
                  key={note}
                  className="flex items-start gap-2 text-left text-[12px] leading-[1.45] tracking-[-0.008em] text-neutral-500"
                >
                  <PikaIcon
                    icon={CheckTickCircleIcon}
                    size={15}
                    strokeWidth={1.6}
                    className="mt-0.5 shrink-0 text-[#16A34A]"
                    aria-hidden="true"
                  />
                  <span>{note}</span>
                </div>
              ))}
            </motion.footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ConnectWhatsAppModal;
