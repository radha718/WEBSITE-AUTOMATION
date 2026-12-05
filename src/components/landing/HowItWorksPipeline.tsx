import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

export interface HowItWorksPipelineProps {
  lang?: 'en' | 'hi';
  className?: string;
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const RUBERT_FONT =
  "'Rubert', 'Roobert', 'Plus Jakarta Sans', 'Inter', 'Noto Sans Devanagari', sans-serif";
const INTER_FONT =
  "'Inter', 'Noto Sans Devanagari', -apple-system, BlinkMacSystemFont, sans-serif";

interface PipelineStepCopy {
  number: string;
  title: string;
  description: string;
}

interface PipelineCopy {
  heading: string;
  subtitle: string;
  steps: [PipelineStepCopy, PipelineStepCopy, PipelineStepCopy];
  node2: {
    pdf: string;
    docx: string;
  };
  node3: {
    incoming: string;
    reply: string;
  };
}

const COPY_EN: PipelineCopy = {
  heading: 'How It Works',
  subtitle: 'Set up in minutes without any technical expertise.',
  steps: [
    {
      number: '01',
      title: 'Connect WhatsApp',
      description: "Link your institute's number via the official Meta API.",
    },
    {
      number: '02',
      title: 'Add Institute Info',
      description: 'Upload fee structures, FAQs, and admission brochures.',
    },
    {
      number: '03',
      title: 'Automate Enquiries',
      description: 'AI takes over student inquiries and parent updates 24/7.',
    },
  ],
  node2: {
    pdf: 'Fee.pdf',
    docx: 'FAQs.docx',
  },
  node3: {
    incoming: 'B.Tech fee structure?',
    reply: 'Sent brochure & dates',
  },
};

const COPY_HI: PipelineCopy = {
  heading: 'यह कैसे काम करता है',
  subtitle: 'बिना किसी तकनीकी ज्ञान के कुछ ही मिनटों में सेटअप करें।',
  steps: [
    {
      number: '01',
      title: 'व्हाट्सएप कनेक्ट करें',
      description: 'आधिकारिक मेटा API से अपने संस्थान का नंबर जोड़ें।',
    },
    {
      number: '02',
      title: 'संस्थान की जानकारी जोड़ें',
      description: 'फीस संरचना, FAQs और एडमिशन ब्रोशर अपलोड करें।',
    },
    {
      number: '03',
      title: 'पूछताछ स्वचालित करें',
      description: 'AI 24/7 छात्र पूछताछ और अभिभावक अपडेट संभालता है।',
    },
  ],
  node2: {
    pdf: 'Fee.pdf',
    docx: 'FAQs.docx',
  },
  node3: {
    incoming: 'B.Tech फीस क्या है?',
    reply: 'ब्रोशर व तिथियां भेजीं',
  },
};

/* Minimal 1.5px document glyph generated via Google Stitch MCP */
const DocumentGlyph: React.FC = () => (
  <svg
    className="h-3.5 w-3.5 shrink-0 text-zinc-700"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
);

/* ============================================================================
 * Stitch Asset (Node 1): Floating WhatsApp <-> Cloud vector node (solid bg)
 * ========================================================================== */
const ConnectWhatsAppNode: React.FC<{ reducedMotion: boolean }> = ({
  reducedMotion,
}) => (
  <motion.div
    animate={reducedMotion ? undefined : { y: [0, -3, 0] }}
    transition={
      reducedMotion
        ? undefined
        : { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }
    }
    className="relative z-10 inline-flex items-center gap-2.5 rounded-full bg-white px-4 py-2.5 shadow-sm ring-1 ring-black/5"
    aria-hidden="true"
  >
    {/* Emerald 1.5px WhatsApp glyph */}
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600/10 text-[#16A34A]">
      <svg
        className="h-[18px] w-[18px]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
        <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
      </svg>
    </span>

    {/* Smooth 1.5px curved connector with gliding pulse */}
    <svg
      className="h-6 w-11 shrink-0 overflow-visible text-[#16A34A]"
      viewBox="0 0 44 24"
      fill="none"
    >
      <path
        d="M 2 12 C 14 3, 30 21, 42 12"
        stroke="currentColor"
        strokeOpacity={0.28}
        strokeWidth={1.5}
        strokeDasharray="3 3"
        strokeLinecap="round"
      />
      <motion.path
        d="M 2 12 C 14 3, 30 21, 42 12"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        initial={
          reducedMotion
            ? { pathLength: 1, opacity: 0.7 }
            : { pathLength: 0.25, pathOffset: 0, opacity: 0.9 }
        }
        animate={
          reducedMotion
            ? undefined
            : { pathOffset: [0, 1], opacity: [0.35, 1, 0.35] }
        }
        transition={
          reducedMotion
            ? undefined
            : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
        }
      />
      <motion.circle
        cx="22"
        cy="12"
        r="2.25"
        fill="currentColor"
        animate={
          reducedMotion
            ? undefined
            : { scale: [0.9, 1.35, 0.9], opacity: [0.65, 1, 0.65] }
        }
        transition={
          reducedMotion
            ? undefined
            : { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
        }
      />
    </svg>

    {/* Minimal 1.5px Cloud vector */}
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-50 text-zinc-950 ring-1 ring-black/5">
      <svg
        className="h-[18px] w-[18px]"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
      </svg>
    </span>
  </motion.div>
);

/* ============================================================================
 * Stitch Asset (Node 2): Dynamic documents pulled into AI database + sparkle
 * ========================================================================== */
const AddInstituteInfoNode: React.FC<{
  pdfLabel: string;
  docxLabel: string;
  reducedMotion: boolean;
}> = ({ pdfLabel, docxLabel, reducedMotion }) => {
  const docs = [
    { label: pdfLabel, restRotate: -3, pullDelay: 0 },
    { label: docxLabel, restRotate: 3, pullDelay: 0.9 },
  ];

  return (
    <div className="relative z-10 flex flex-col items-center" aria-hidden="true">
      {/* Dynamic stack of minimal document pills */}
      <div className="flex items-center gap-2">
        {docs.map((doc) => (
          <motion.div
            key={doc.label}
            initial={{ rotate: doc.restRotate, y: 0 }}
            animate={
              reducedMotion
                ? { rotate: doc.restRotate, y: 0 }
                : {
                    y: [0, 4, 0],
                    rotate: [
                      doc.restRotate,
                      doc.restRotate * 0.4,
                      doc.restRotate,
                    ],
                  }
            }
            transition={
              reducedMotion
                ? undefined
                : {
                    duration: 2.6,
                    delay: doc.pullDelay,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 shadow-sm ring-1 ring-black/5"
          >
            <DocumentGlyph />
            <span
              className="text-[11px] font-medium tracking-[-0.01em] text-zinc-950"
              style={{ fontFamily: INTER_FONT }}
            >
              {doc.label}
            </span>
          </motion.div>
        ))}
      </div>

      {/* 1.5px directional pull strokes converging downward */}
      <svg
        className="my-0.5 h-6 w-14 text-[#16A34A]"
        viewBox="0 0 56 24"
        fill="none"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M 14 2 C 16 10, 22 14, 28 20"
          stroke="#A1A1AA"
          strokeOpacity={0.55}
        />
        <path
          d="M 42 2 C 40 10, 34 14, 28 20"
          stroke="#A1A1AA"
          strokeOpacity={0.55}
        />
        <motion.path
          d="M 28 2 V 21"
          stroke="currentColor"
          animate={reducedMotion ? undefined : { opacity: [0.45, 1, 0.45] }}
          transition={
            reducedMotion
              ? undefined
              : { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
          }
        />
        <motion.polyline
          points="24.5 17.5 28 21 31.5 17.5"
          stroke="currentColor"
          animate={reducedMotion ? undefined : { y: [-1.5, 1, -1.5] }}
          transition={
            reducedMotion
              ? undefined
              : { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }
          }
        />
      </svg>

      {/* AI Database cylinder + emerald sparkle capsule anchored onto pipeline track */}
      <div className="relative z-10 inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 shadow-sm ring-1 ring-black/5">
        <svg
          className="h-5 w-5 text-zinc-950"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <ellipse cx="12" cy="5" rx="9" ry="3" />
          <path d="M3 5V19A9 3 0 0 0 21 19V5" />
          <path d="M3 12A9 3 0 0 0 21 12" />
        </svg>
        <motion.svg
          className="h-4 w-4 text-[#16A34A]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          animate={
            reducedMotion
              ? undefined
              : { scale: [0.92, 1.16, 0.92], rotate: [0, 8, 0] }
          }
          transition={
            reducedMotion
              ? undefined
              : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
          }
        >
          <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
        </motion.svg>
      </div>
    </div>
  );
};

/* ============================================================================
 * Stitch Asset (Node 3): Incoming message instantly triggering emerald auto-reply
 * ========================================================================== */
const AutomateEnquiriesNode: React.FC<{
  incomingText: string;
  replyText: string;
  reducedMotion: boolean;
}> = ({ incomingText, replyText, reducedMotion }) => {
  const [phase, setPhase] = useState<'incoming' | 'replied'>(
    reducedMotion ? 'replied' : 'incoming'
  );
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (reducedMotion) {
      setPhase('replied');
      return;
    }

    setPhase('incoming');
    const replyTimer = window.setTimeout(() => {
      setPhase('replied');
    }, 850);

    const loopTimer = window.setTimeout(() => {
      setCycle((prev) => prev + 1);
    }, 3400);

    return () => {
      window.clearTimeout(replyTimer);
      window.clearTimeout(loopTimer);
    };
  }, [cycle, reducedMotion]);

  return (
    <div
      className="relative z-10 w-[228px] rounded-2xl bg-white p-2.5 shadow-sm ring-1 ring-black/5 sm:w-[238px]"
      aria-hidden="true"
    >
      {/* Subtle floating lightning bolt badge */}
      <motion.span
        animate={
          reducedMotion
            ? undefined
            : phase === 'replied'
            ? { scale: [1, 1.18, 1], opacity: 1 }
            : { scale: 0.95, opacity: 0.65 }
        }
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#16A34A] shadow-sm ring-1 ring-emerald-600/20"
      >
        <svg
          className="h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      </motion.span>

      <div className="flex flex-col gap-1.5">
        {/* Incoming neutral message block */}
        <motion.div
          key={`in-${cycle}`}
          initial={reducedMotion ? false : { opacity: 0, x: -6 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
          className="self-start rounded-xl rounded-tl-sm bg-zinc-100 px-3 py-1.5 text-[11.5px] font-medium text-zinc-700"
          style={{ fontFamily: INTER_FONT }}
        >
          {incomingText}
        </motion.div>

        {/* Emerald auto-reply block */}
        <div className="flex min-h-[28px] justify-end">
          <AnimatePresence mode="wait">
            {phase === 'incoming' ? (
              <motion.div
                key="typing"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                className="inline-flex items-center gap-1 rounded-xl rounded-tr-sm bg-emerald-600/10 px-3 py-2 ring-1 ring-emerald-600/15"
              >
                {[0, 1, 2].map((dot) => (
                  <motion.span
                    key={dot}
                    className="h-1.5 w-1.5 rounded-full bg-[#16A34A]"
                    animate={{ opacity: [0.35, 1, 0.35], y: [0, -1.5, 0] }}
                    transition={{
                      duration: 0.65,
                      repeat: Infinity,
                      delay: dot * 0.14,
                    }}
                  />
                ))}
              </motion.div>
            ) : (
              <motion.div
                key={`reply-${cycle}`}
                initial={
                  reducedMotion ? false : { opacity: 0, y: 4, scale: 0.96 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? undefined : { opacity: 0 }}
                transition={{ duration: 0.24, ease: EASE_OUT }}
                className="inline-flex items-center gap-1.5 rounded-xl rounded-tr-sm bg-emerald-600/10 px-3 py-1.5 text-[11.5px] font-medium text-emerald-700 ring-1 ring-emerald-600/20"
                style={{ fontFamily: INTER_FONT }}
              >
                <svg
                  className="h-3 w-3 shrink-0 text-[#16A34A]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                </svg>
                <span>{replyText}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * Main Self-Contained Component: HowItWorksPipeline
 * ========================================================================== */
export const HowItWorksPipeline: React.FC<HowItWorksPipelineProps> = ({
  lang = 'en',
  className = '',
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const copy = lang === 'hi' ? COPY_HI : COPY_EN;

  const pipelineRef = useRef<HTMLDivElement>(null);
  const firstAnchorRef = useRef<HTMLSpanElement>(null);
  const lastAnchorRef = useRef<HTMLSpanElement>(null);
  const [mobileTrackBounds, setMobileTrackBounds] = useState<{
    top: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    const updateMobileTrack = () => {
      const container = pipelineRef.current;
      const first = firstAnchorRef.current;
      const last = lastAnchorRef.current;
      if (!container || !first || !last) return;

      const containerRect = container.getBoundingClientRect();
      const firstRect = first.getBoundingClientRect();
      const lastRect = last.getBoundingClientRect();

      if (!firstRect.height || !lastRect.height) {
        setMobileTrackBounds(null);
        return;
      }

      const startY = firstRect.top + firstRect.height / 2 - containerRect.top;
      const endY = lastRect.top + lastRect.height / 2 - containerRect.top;
      setMobileTrackBounds({
        top: Math.round(startY),
        height: Math.max(0, Math.round(endY - startY)),
      });
    };

    updateMobileTrack();
    window.addEventListener('resize', updateMobileTrack);
    return () => window.removeEventListener('resize', updateMobileTrack);
  }, [lang]);

  const desktopNodeAlignment = [
    'md:pb-7',
    'md:pb-[34px]',
    'md:pb-3.5',
  ] as const;

  const nodes = [
    <ConnectWhatsAppNode key="node-1" reducedMotion={reducedMotion} />,
    <AddInstituteInfoNode
      key="node-2"
      pdfLabel={copy.node2.pdf}
      docxLabel={copy.node2.docx}
      reducedMotion={reducedMotion}
    />,
    <AutomateEnquiriesNode
      key="node-3"
      incomingText={copy.node3.incoming}
      replyText={copy.node3.reply}
      reducedMotion={reducedMotion}
    />,
  ];

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className={`how-it-works-pipeline-section relative overflow-hidden border-t border-black/[0.05] bg-white pt-14 pb-12 md:pt-20 md:pb-16 ${className}`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mx-auto mb-14 max-w-2xl text-center md:mb-16">
          <h2
            id="how-it-works-heading"
            className="text-3xl font-bold tracking-[-0.03em] text-zinc-950 sm:text-4xl"
            style={{ fontFamily: RUBERT_FONT }}
          >
            {copy.heading}
          </h2>
          <p
            className="mt-3 text-base leading-[1.6] text-zinc-500"
            style={{ fontFamily: INTER_FONT }}
          >
            {copy.subtitle}
          </p>
        </div>

        {/* Isolated stacking context keeps -z-10 track above white section bg and behind z-10 nodes */}
        <div ref={pipelineRef} className="relative isolate">
          {/* Desktop Continuous Track: spans center of Col 1 to center of Col 3 in grid-cols-3 gap-8 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[calc((100%-4rem)/6)] right-[calc((100%-4rem)/6)] top-[120px] -z-10 hidden h-[1px] bg-zinc-200 md:block"
          >
            {!reducedMotion && (
              <motion.div
                className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2"
                initial={{ left: '0%', opacity: 0 }}
                animate={{
                  left: ['0%', '100%'],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{
                  duration: 4,
                  ease: 'linear',
                  repeat: Infinity,
                  times: [0, 0.04, 0.96, 1],
                }}
              >
                <span className="absolute right-1 top-1/2 h-[1.5px] w-14 -translate-y-1/2 bg-gradient-to-r from-transparent via-emerald-400/60 to-emerald-500" />
                <span className="block h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.8)]" />
              </motion.div>
            )}
          </div>

          {/* Mobile Continuous Vertical Track: spans center of Step 1 anchor to center of Step 3 anchor */}
          <div
            aria-hidden="true"
            style={
              mobileTrackBounds
                ? {
                    top: `${mobileTrackBounds.top}px`,
                    height: `${mobileTrackBounds.height}px`,
                  }
                : undefined
            }
            className={`pointer-events-none absolute left-[15px] -z-10 w-[1px] bg-zinc-200 md:hidden ${
              mobileTrackBounds ? '' : 'bottom-40 top-[62px]'
            }`}
          >
            {!reducedMotion && (
              <motion.div
                className="absolute left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2"
                initial={{ top: '0%', opacity: 0 }}
                animate={{
                  top: ['0%', '100%'],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{
                  duration: 4,
                  ease: 'linear',
                  repeat: Infinity,
                  times: [0, 0.04, 0.96, 1],
                }}
              >
                <span className="absolute bottom-1 left-1/2 h-14 w-[1.5px] -translate-x-1/2 bg-gradient-to-b from-transparent via-emerald-400/60 to-emerald-500" />
                <span className="block h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.8)]" />
              </motion.div>
            )}
          </div>

          {/* 3-Column Grid */}
          <div className="relative z-10 grid grid-cols-1 gap-12 md:grid-cols-3 md:gap-8">
            {copy.steps.map((step, index) => (
              <div
                key={step.number}
                className="relative flex flex-col items-start pl-10 text-left md:items-center md:pl-0 md:text-center"
              >
                {/* Mobile timeline anchor dot fixed on the vertical rail */}
                <span
                  ref={
                    index === 0
                      ? firstAnchorRef
                      : index === 2
                      ? lastAnchorRef
                      : undefined
                  }
                  aria-hidden="true"
                  className="absolute left-[15px] top-[62px] z-10 flex h-3 w-3 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white ring-2 ring-emerald-600/45 md:hidden"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                </span>

                <motion.div
                  initial={reducedMotion ? false : { y: 8 }}
                  whileInView={{ y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { duration: 0.36, delay: index * 0.06, ease: EASE_OUT }
                  }
                  className="flex w-full flex-col items-start md:items-center"
                >
                  {/* Visual Node Stage aligned with horizontal track at y=120px on desktop */}
                  <div
                    className={`relative mb-6 flex h-[124px] w-full items-center justify-start md:h-[176px] md:items-end md:justify-center ${desktopNodeAlignment[index]}`}
                  >
                    {nodes[index]}
                  </div>

                  {/* Step Number in Rubert + Heading & Short Description in Inter */}
                  <div className="max-w-xs">
                    <span
                      className="mb-1.5 block text-xl font-bold tracking-[-0.02em] text-emerald-600"
                      style={{ fontFamily: RUBERT_FONT }}
                    >
                      {step.number}
                    </span>
                    <h3
                      className="text-[18px] font-semibold leading-[1.35] tracking-[-0.015em] text-zinc-950"
                      style={{ fontFamily: INTER_FONT }}
                    >
                      {step.title}
                    </h3>
                    <p
                      className="mt-1.5 text-[14px] leading-[1.6] text-zinc-500"
                      style={{ fontFamily: INTER_FONT }}
                    >
                      {step.description}
                    </p>
                  </div>
                </motion.div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorksPipeline;
