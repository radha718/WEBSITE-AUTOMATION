import React, { useEffect, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from 'framer-motion';

export interface EssentialFeaturesBentoProps {
  lang?: 'en' | 'hi';
  className?: string;
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const TITLE_FONT =
  "'Rubert', 'Roobert', 'Plus Jakarta Sans', 'Inter', 'Noto Sans Devanagari', sans-serif";
const LABEL_FONT =
  "'Inter', 'Noto Sans Devanagari', -apple-system, BlinkMacSystemFont, sans-serif";

const CARD_SURFACE_CLASS =
  'group relative flex h-[270px] flex-col justify-between overflow-hidden rounded-3xl bg-zinc-50/70 p-6 ring-1 ring-black/[0.08] transition-[background-color,box-shadow,ring-color] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-white hover:shadow-md hover:ring-black/[0.12]';

interface BentoCopy {
  heading: string;
  cards: {
    instant: { title: string; subtitle: string; badge: string };
    capture: { title: string; subtitle: string; leadPill: string };
    nudges: { title: string; subtitle: string; feePill: string; tourPill: string };
    handover: { title: string; subtitle: string; ai: string; human: string };
  };
}

const COPY_EN: BentoCopy = {
  heading: 'Essential Features',
  cards: {
    instant: {
      title: 'Instant Replies',
      subtitle: 'Verified answers sent in under two seconds.',
      badge: '1.2s',
    },
    capture: {
      title: 'Auto Lead Capture',
      subtitle: 'Every chat turns into a structured lead.',
      leadPill: 'Aarav • Class 11',
    },
    nudges: {
      title: 'Smart Nudges',
      subtitle: 'Automated fee and campus visit reminders.',
      feePill: 'Fee Due',
      tourPill: 'Tour Sat',
    },
    handover: {
      title: '1-Click Handover',
      subtitle: 'Switch from AI to counselor anytime.',
      ai: 'AI',
      human: 'Human',
    },
  },
};

const COPY_HI: BentoCopy = {
  heading: 'मुख्य विशेषताएं',
  cards: {
    instant: {
      title: 'त्वरित उत्तर',
      subtitle: 'सत्यापित उत्तर दो सेकंड में भेजें।',
      badge: '1.2s',
    },
    capture: {
      title: 'ऑटो लीड कैप्चर',
      subtitle: 'हर चैट संरचित लीड में बदले।',
      leadPill: 'आरव • कक्षा 11',
    },
    nudges: {
      title: 'स्मार्ट रिमाइंडर',
      subtitle: 'स्वचालित शुल्क और विजिट रिमाइंडर।',
      feePill: 'फीस देय',
      tourPill: 'शनि टूर',
    },
    handover: {
      title: '1-क्लिक हैंडओवर',
      subtitle: 'कभी भी AI से काउंसलर चुनें।',
      ai: 'AI',
      human: 'काउंसलर',
    },
  },
};

/* ============================================================================
 * Card 1: Instant Replies — Floating abstract bar + SVG sparkle/arrow + morph
 * ========================================================================== */
const InstantRepliesStage: React.FC<{
  badgeText: string;
  reducedMotion: boolean;
}> = ({ badgeText, reducedMotion }) => {
  const [phase, setPhase] = useState<'typing' | 'verified'>(
    reducedMotion ? 'verified' : 'typing'
  );
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (reducedMotion) {
      setPhase('verified');
      return;
    }

    setPhase('typing');
    const verifyTimer = window.setTimeout(() => {
      setPhase('verified');
    }, 1250);

    const loopTimer = window.setTimeout(() => {
      setCycle((prev) => prev + 1);
    }, 3600);

    return () => {
      window.clearTimeout(verifyTimer);
      window.clearTimeout(loopTimer);
    };
  }, [cycle, reducedMotion]);

  const triggerReplay = () => {
    if (reducedMotion || phase === 'typing') return;
    setCycle((prev) => prev + 1);
  };

  return (
    <div
      onMouseEnter={triggerReplay}
      className="flex flex-1 items-center justify-center"
    >
      <div className="flex items-center gap-2.5 sm:gap-4">
        {/* Abstract incoming message pill */}
        <motion.div
          animate={
            reducedMotion
              ? undefined
              : {
                  y: phase === 'typing' ? [0, -1.5, 0] : 0,
                }
          }
          transition={{ duration: 0.4, ease: EASE_OUT }}
          className="flex h-10 items-center gap-2 rounded-2xl rounded-bl-sm bg-white px-3.5 shadow-[0_2px_10px_-3px_rgba(9,9,11,0.07)] ring-1 ring-black/[0.08]"
          aria-hidden="true"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#09090B]/25" />
          <div className="flex flex-col gap-1">
            <span className="h-1.5 w-14 rounded-full bg-[#09090B]/15 sm:w-20" />
            <span className="h-1.5 w-9 rounded-full bg-[#09090B]/10 sm:w-12" />
          </div>
        </motion.div>

        {/* Google Stitch hand-drawn SVG looping arrow & emerald sparkle doodle */}
        <svg
          className="h-12 w-12 shrink-0 overflow-visible sm:w-[70px]"
          viewBox="0 0 70 48"
          fill="none"
          aria-hidden="true"
        >
          {/* Base organic looping arrow */}
          <path
            d="M 3 29 C 12 31, 20 18, 17 14 C 14 10, 10 19, 19 24 C 30 29, 47 26, 62 19"
            stroke="#09090B"
            strokeOpacity={0.22}
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Animated trace sweeping along the doodle curve */}
          <motion.path
            key={`arrow-trace-${cycle}`}
            d="M 3 29 C 12 31, 20 18, 17 14 C 14 10, 10 19, 19 24 C 30 29, 47 26, 62 19"
            stroke="#09090B"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0.15, opacity: 0.4 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 0.65, ease: EASE_OUT }}
          />
          {/* Hand-drawn arrowhead */}
          <motion.path
            d="M 56 16.5 L 63.5 18.5 L 59.5 25"
            stroke="#09090B"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            animate={
              reducedMotion
                ? undefined
                : { opacity: phase === 'verified' ? 1 : 0.65 }
            }
            transition={{ duration: 0.2 }}
          />
          {/* Hand-drawn emerald 4-point sparkle */}
          <motion.g
            style={{ transformOrigin: '42px 11px', transformBox: 'view-box' }}
            animate={
              reducedMotion
                ? undefined
                : phase === 'verified'
                ? { scale: [0.9, 1.15, 1], rotate: [0, 8, 0], opacity: 1 }
                : { scale: 0.92, opacity: 0.65 }
            }
            transition={{ duration: 0.38, ease: EASE_OUT }}
          >
            <path
              d="M 42 4 Q 43 10 49 11 Q 43 12 42 18 Q 41 12 35 11 Q 41 10 42 4 Z"
              stroke="#16A34A"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="rgba(22, 163, 74, 0.12)"
            />
          </motion.g>
          {/* Secondary micro-sparkle dot */}
          <motion.circle
            cx="51"
            cy="7"
            r="1.4"
            fill="#16A34A"
            animate={
              reducedMotion
                ? undefined
                : { opacity: phase === 'verified' ? [0.4, 1, 0.8] : 0.35 }
            }
            transition={{ duration: 0.35 }}
          />
        </svg>

        {/* Live emerald typing indicator morphing smoothly into 1.2s ✓ badge */}
        <div className="relative flex h-10 min-w-[88px] items-center justify-center">
          <AnimatePresence mode="popLayout" initial={false}>
            {phase === 'typing' ? (
              <motion.div
                key="typing-indicator"
                initial={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.94, filter: 'blur(2px)' }
                }
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.94, filter: 'blur(2px)' }
                }
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="inline-flex h-10 items-center gap-1.5 rounded-2xl rounded-br-sm bg-white px-4 shadow-[0_2px_10px_-3px_rgba(9,9,11,0.07)] ring-1 ring-black/[0.08]"
                aria-label="Typing reply"
              >
                {[0, 1, 2].map((dot) => (
                  <motion.span
                    key={dot}
                    className="h-1.5 w-1.5 rounded-full bg-[#16A34A]"
                    animate={
                      reducedMotion
                        ? undefined
                        : { y: [0, -3.5, 0], opacity: [0.45, 1, 0.45] }
                    }
                    transition={{
                      duration: 0.8,
                      repeat: Infinity,
                      delay: dot * 0.13,
                      ease: 'easeInOut',
                    }}
                  />
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="verified-badge"
                initial={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.93, filter: 'blur(2px)' }
                }
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={
                  reducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.95, filter: 'blur(2px)' }
                }
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#16A34A]/10 px-3.5 font-sans text-[13px] font-semibold tracking-[-0.01em] text-[#16A34A] shadow-[0_2px_10px_-3px_rgba(22,163,74,0.22)] ring-1 ring-[#16A34A]/25"
              >
                <span className="tabular-nums">{badgeText}</span>
                <svg
                  className="h-3.5 w-3.5 shrink-0"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <motion.path
                    d="M 3.2 8.4 L 6.4 11.4 L 12.8 4.6"
                    stroke="#16A34A"
                    strokeWidth={1.65}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.28, ease: EASE_OUT }}
                  />
                </svg>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * Card 2: Auto Lead Capture — 3-Icon Connected Horizontal Flow (2.4s sequence)
 * ========================================================================== */
const AutoLeadCaptureStage: React.FC<{
  leadPill: string;
  reducedMotion: boolean;
}> = ({ leadPill, reducedMotion }) => {
  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="flex items-center">
        {/* Node 1 — Incoming Chat (circular emerald badge + 1.5px WhatsApp / Chat icon) */}
        <motion.div
          animate={
            reducedMotion
              ? undefined
              : { scale: [1, 1.07, 1, 1] }
          }
          transition={{
            duration: 2.4,
            repeat: Infinity,
            times: [0, 0.1, 0.22, 1],
            ease: EASE_OUT,
          }}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm lg:h-11 lg:w-11"
          aria-hidden="true"
        >
          <svg
            className="h-4 w-4 lg:h-5 lg:w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        </motion.div>

        {/* Connector 1 — Dashed track + sequential glowing emerald pulse (Node 1 -> Node 2) */}
        <svg
          className="h-4 w-5 shrink-0 sm:w-8 md:w-4 lg:w-10"
          viewBox="0 0 40 16"
          fill="none"
          aria-hidden="true"
        >
          <line
            x1="0"
            y1="8"
            x2="40"
            y2="8"
            stroke="#D4D4D8"
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
          {reducedMotion ? (
            <circle cx="20" cy="8" r="2.25" fill="#16A34A" opacity={0.65} />
          ) : (
            <motion.g
              initial={{ x: 0, opacity: 0 }}
              animate={{ x: [0, 0, 36, 36], opacity: [0, 1, 1, 0] }}
              transition={{
                duration: 2.4,
                repeat: Infinity,
                times: [0, 0.12, 0.44, 0.48],
                ease: 'linear',
              }}
            >
              <circle cx="2" cy="8" r="5" fill="#16A34A" fillOpacity={0.22} />
              <circle cx="2" cy="8" r="2.5" fill="#16A34A" />
            </motion.g>
          )}
        </svg>

        {/* Node 2 — AI Extraction (white squircle + emerald AI spark icon) */}
        <motion.div
          animate={
            reducedMotion
              ? undefined
              : { scale: [1, 1, 1.07, 1, 1] }
          }
          transition={{
            duration: 2.4,
            repeat: Infinity,
            times: [0, 0.42, 0.5, 0.62, 1],
            ease: EASE_OUT,
          }}
          className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-black/10 lg:h-11 lg:w-11"
          aria-hidden="true"
        >
          {!reducedMotion && (
            <motion.span
              className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-[#16A34A]/35"
              animate={{ opacity: [0, 0, 1, 0, 0] }}
              transition={{
                duration: 2.4,
                repeat: Infinity,
                times: [0, 0.42, 0.5, 0.64, 1],
              }}
            />
          )}
          <motion.svg
            className="h-4 w-4 lg:h-5 lg:w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#16A34A"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            animate={
              reducedMotion
                ? undefined
                : { rotate: [0, 0, 12, 0, 0] }
            }
            transition={{
              duration: 2.4,
              repeat: Infinity,
              times: [0, 0.42, 0.5, 0.64, 1],
              ease: EASE_OUT,
            }}
          >
            <path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z" />
          </motion.svg>
        </motion.div>

        {/* Connector 2 — Dashed track + continuing glowing emerald pulse (Node 2 -> Node 3) */}
        <svg
          className="h-4 w-5 shrink-0 sm:w-8 md:w-4 lg:w-10"
          viewBox="0 0 40 16"
          fill="none"
          aria-hidden="true"
        >
          <line
            x1="0"
            y1="8"
            x2="40"
            y2="8"
            stroke="#D4D4D8"
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
          {reducedMotion ? (
            <circle cx="20" cy="8" r="2.25" fill="#16A34A" opacity={0.65} />
          ) : (
            <motion.g
              initial={{ x: 0, opacity: 0 }}
              animate={{ x: [0, 0, 36, 36], opacity: [0, 1, 1, 0] }}
              transition={{
                duration: 2.4,
                repeat: Infinity,
                times: [0, 0.52, 0.82, 0.86],
                ease: 'linear',
              }}
            >
              <circle cx="2" cy="8" r="5" fill="#16A34A" fillOpacity={0.22} />
              <circle cx="2" cy="8" r="2.5" fill="#16A34A" />
            </motion.g>
          )}
        </svg>

        {/* Node 3 — Structured Lead Output (User Check icon + "Aarav • Class 11" pill) */}
        <motion.div
          animate={
            reducedMotion
              ? undefined
              : { scale: [1, 1, 1.03, 1] }
          }
          transition={{
            duration: 2.4,
            repeat: Infinity,
            times: [0, 0.8, 0.88, 1],
            ease: EASE_OUT,
          }}
          className="relative flex shrink-0 items-center gap-1.5 rounded-full bg-white px-2.5 py-1.5 shadow-sm ring-1 ring-emerald-600/30 lg:gap-2 lg:px-3.5 lg:py-2"
        >
          {!reducedMotion && (
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-emerald-600/45"
              animate={{
                scale: [1, 1, 1.08, 1.15],
                opacity: [0, 0, 0.65, 0],
              }}
              transition={{
                duration: 2.4,
                repeat: Infinity,
                times: [0, 0.8, 0.87, 1],
                ease: EASE_OUT,
              }}
            />
          )}
          <svg
            className="h-3.5 w-3.5 shrink-0 text-emerald-600 lg:h-4 lg:w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <polyline points="16 11 18 13 22 9" />
          </svg>
          <span className="whitespace-nowrap font-sans text-[11px] font-medium text-zinc-900 lg:text-xs">
            {leadPill}
          </span>
        </motion.div>
      </div>
    </div>
  );
};

/* ============================================================================
 * Card 3: Smart Nudges — Bell/Clock doodle with spring swing + bobbing pills
 * ========================================================================== */
const SmartNudgesStage: React.FC<{
  feePill: string;
  tourPill: string;
  isCardHovered: boolean;
  reducedMotion: boolean;
}> = ({ feePill, tourPill, isCardHovered, reducedMotion }) => {
  const [chimeCount, setChimeCount] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;
    const interval = window.setInterval(() => {
      setChimeCount((prev) => prev + 1);
    }, 3800);
    return () => window.clearInterval(interval);
  }, [reducedMotion]);

  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="flex items-center justify-center gap-3 sm:gap-4">
        {/* Left Floating Micro-Pill: Fee Due */}
        <motion.span
          animate={
            reducedMotion
              ? undefined
              : isCardHovered
              ? { y: -4 }
              : { y: [0, -2.5, 0] }
          }
          transition={
            isCardHovered
              ? { type: 'spring', stiffness: 320, damping: 20 }
              : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
          }
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-sans text-[12px] font-medium tracking-[-0.01em] text-[#09090B] shadow-[0_2px_8px_-2px_rgba(9,9,11,0.06)] ring-1 ring-black/[0.08]"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#09090B]/40" aria-hidden="true" />
          <span>{feePill}</span>
        </motion.span>

        {/* Center Google Stitch Bell + Clock Doodle with spring swing */}
        <motion.svg
          key={isCardHovered ? 'hovered' : `chime-${chimeCount}`}
          className="h-14 w-14 shrink-0 overflow-visible"
          viewBox="0 0 60 60"
          fill="none"
          aria-hidden="true"
        >
          {/* Soundwave doodles flanking the bell */}
          <motion.path
            d="M 10.5 18 C 8.5 21 8.5 26 10.5 29"
            stroke="#16A34A"
            strokeWidth={1.5}
            strokeLinecap="round"
            initial={{ opacity: 0.45, x: 0 }}
            animate={
              reducedMotion
                ? { opacity: 0.7 }
                : { opacity: [0.35, 1, 0.45], x: [0, -1.5, 0] }
            }
            transition={{ duration: 0.85, ease: EASE_OUT }}
          />
          <motion.path
            d="M 49.5 18 C 51.5 21 51.5 26 49.5 29"
            stroke="#16A34A"
            strokeWidth={1.5}
            strokeLinecap="round"
            initial={{ opacity: 0.45, x: 0 }}
            animate={
              reducedMotion
                ? { opacity: 0.7 }
                : { opacity: [0.35, 1, 0.45], x: [0, 1.5, 0] }
            }
            transition={{ duration: 0.85, ease: EASE_OUT }}
          />

          {/* Top-pivoted Bell + Minimal Clock Hands group */}
          <motion.g
            style={{ transformOrigin: '30px 11px', transformBox: 'view-box' }}
            initial={{ rotate: 0 }}
            animate={
              reducedMotion
                ? { rotate: 0 }
                : { rotate: [0, -11, 9, -5, 2, 0] }
            }
            transition={{
              duration: 1.05,
              ease: EASE_OUT,
            }}
          >
            {/* Hand-drawn bell body */}
            <path
              d="M 30 11 C 23 11 18.5 16.2 18.5 23 V 32.5 L 14.5 37.5 H 45.5 L 41.5 32.5 V 23 C 41.5 16.2 37 11 30 11 Z"
              stroke="#09090B"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="#FFFFFF"
            />
            {/* Minimal clock hands inside the bell */}
            <path
              d="M 30 21 V 26.5 L 33.8 28.5"
              stroke="#09090B"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Bell clapper */}
            <path
              d="M 26.5 41 C 27.3 42.9 28.6 43.8 30 43.8 C 31.4 43.8 32.7 42.9 33.5 41"
              stroke="#09090B"
              strokeWidth={1.5}
              strokeLinecap="round"
            />
            {/* Emerald reminder badge dot */}
            <circle cx="40.5" cy="14.5" r="3" fill="#16A34A" />
          </motion.g>
        </motion.svg>

        {/* Right Floating Micro-Pill: Tour Sat */}
        <motion.span
          animate={
            reducedMotion
              ? undefined
              : isCardHovered
              ? { y: 4 }
              : { y: [0, 2.5, 0] }
          }
          transition={
            isCardHovered
              ? { type: 'spring', stiffness: 320, damping: 20 }
              : { duration: 3.2, delay: 0.4, repeat: Infinity, ease: 'easeInOut' }
          }
          className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A]/10 px-3 py-1.5 font-sans text-[12px] font-medium tracking-[-0.01em] text-[#16A34A] shadow-[0_2px_8px_-2px_rgba(22,163,74,0.14)] ring-1 ring-[#16A34A]/25"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" aria-hidden="true" />
          <span>{tourPill}</span>
        </motion.span>
      </div>
    </div>
  );
};

/* ============================================================================
 * Card 4: 1-Click Handover — Interactive spring layoutId toggle + cursor doodle
 * ========================================================================== */
const HandoverStage: React.FC<{
  aiLabel: string;
  humanLabel: string;
  reducedMotion: boolean;
}> = ({ aiLabel, humanLabel, reducedMotion }) => {
  const [mode, setMode] = useState<'ai' | 'human'>('ai');
  const [hasInteracted, setHasInteracted] = useState(false);

  // Subtle attention loop before user interacts; yields permanently on first click
  useEffect(() => {
    if (reducedMotion || hasInteracted) return;
    const timer = window.setInterval(() => {
      setMode((prev) => (prev === 'ai' ? 'human' : 'ai'));
    }, 3400);
    return () => window.clearInterval(timer);
  }, [hasInteracted, reducedMotion]);

  const handleSelect = (nextMode: 'ai' | 'human') => {
    setHasInteracted(true);
    setMode(nextMode);
  };

  return (
    <div className="flex flex-1 items-center justify-center">
      <div className="relative inline-flex items-center">
        <LayoutGroup id="flowpilot-handover-toggle">
          <div
            role="group"
            aria-label="Handover mode"
            className="relative inline-flex items-center rounded-full bg-white p-1.5 shadow-[0_4px_16px_-6px_rgba(9,9,11,0.1)] ring-1 ring-black/[0.08]"
          >
            {(['ai', 'human'] as const).map((option) => {
              const active = mode === option;
              const label = option === 'ai' ? aiLabel : humanLabel;

              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelect(option)}
                  className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-6 py-2 font-sans text-[14px] font-medium tracking-[-0.01em] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A] focus-visible:ring-offset-1 active:scale-[0.97] ${
                    active ? 'text-white' : 'text-zinc-500 hover:text-[#09090B]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="handover-active-pill"
                      transition={
                        reducedMotion
                          ? { duration: 0.12 }
                          : { type: 'spring', stiffness: 460, damping: 32 }
                      }
                      className={`absolute inset-0 -z-10 rounded-full ${
                        option === 'ai'
                          ? 'bg-[#16A34A] shadow-[0_2px_10px_-2px_rgba(22,163,74,0.45)]'
                          : 'bg-[#09090B] shadow-[0_2px_10px_-2px_rgba(9,9,11,0.3)]'
                      }`}
                    />
                  )}
                  <span
                    className={`h-1.5 w-1.5 rounded-full transition-colors duration-150 ${
                      active
                        ? 'bg-white'
                        : option === 'ai'
                        ? 'bg-[#16A34A]/45'
                        : 'bg-zinc-300'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        {/* Google Stitch hand-drawn SVG looping doodle arrow + cursor pointer */}
        <motion.svg
          className="pointer-events-none relative z-20 -ml-1 -mt-6 h-14 w-16 shrink-0 select-none overflow-visible"
          viewBox="0 0 64 56"
          fill="none"
          aria-hidden="true"
        >
          {/* Organic curved dashed guide arrow */}
          <path
            d="M 55 10 C 48 22, 38 28, 22 27"
            stroke="#16A34A"
            strokeWidth={1.5}
            strokeDasharray="3 3.5"
            strokeLinecap="round"
          />
          <path
            d="M 26.5 22.5 L 20.5 27 L 25.5 31.5"
            stroke="#16A34A"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Hand-drawn cursor pointer nudging toward the active option */}
          <motion.g
            style={{ transformOrigin: '14px 33px', transformBox: 'view-box' }}
            animate={
              reducedMotion
                ? undefined
                : mode === 'human'
                ? { x: -3, y: 2, scale: [1, 0.92, 1] }
                : { x: 4, y: 0, scale: [1, 0.94, 1] }
            }
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
          >
            <path
              d="M 13 33 L 16.8 46.5 L 19.8 41 L 26 39.8 L 13 33 Z"
              fill="#FFFFFF"
              stroke="#09090B"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </motion.g>
        </motion.svg>
      </div>
    </div>
  );
};

/* ============================================================================
 * Shared Bento Card Shell (eliminates duplicated card layout & typography)
 * ========================================================================== */
const BentoCard: React.FC<{
  colSpanClass: string;
  delay: number;
  title: string;
  subtitle: string;
  reducedMotion: boolean;
  onHoverChange?: (hovered: boolean) => void;
  children: React.ReactNode;
}> = ({
  colSpanClass,
  delay,
  title,
  subtitle,
  reducedMotion,
  onHoverChange,
  children,
}) => (
  <motion.article
    initial={reducedMotion ? false : { y: 8 }}
    whileInView={{ y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={
      reducedMotion
        ? { duration: 0 }
        : { duration: 0.36, delay, ease: EASE_OUT }
    }
    onMouseEnter={onHoverChange ? () => onHoverChange(true) : undefined}
    onMouseLeave={onHoverChange ? () => onHoverChange(false) : undefined}
    className={`${colSpanClass} ${CARD_SURFACE_CLASS}`}
  >
    {children}
    <div className="relative z-10">
      <h3
        className="font-display text-[18px] font-semibold tracking-[-0.02em] text-[#09090B]"
        style={{ fontFamily: TITLE_FONT }}
      >
        {title}
      </h3>
      <p
        className="mt-0.5 font-sans text-[13px] leading-snug text-zinc-600 sm:text-[13.5px]"
        style={{ fontFamily: LABEL_FONT }}
      >
        {subtitle}
      </p>
    </div>
  </motion.article>
);

/* ============================================================================
 * Main Self-Contained Component: EssentialFeaturesBento
 * ========================================================================== */
export const EssentialFeaturesBento: React.FC<EssentialFeaturesBentoProps> = ({
  lang = 'en',
  className = '',
}) => {
  const reducedMotion = Boolean(useReducedMotion());
  const copy = lang === 'hi' ? COPY_HI : COPY_EN;
  const [hoveredNudges, setHoveredNudges] = useState(false);

  return (
    <section
      id="features"
      aria-labelledby="essential-features-heading"
      className={`features-bento-section border-t border-black/[0.05] bg-white pt-14 pb-16 md:pt-20 md:pb-24 ${className}`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Minimalist Section Header */}
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <h2
            id="essential-features-heading"
            className="font-display text-3xl font-bold tracking-[-0.03em] text-[#09090B] sm:text-4xl"
            style={{ fontFamily: TITLE_FONT }}
          >
            {copy.heading}
          </h2>
        </div>

        {/* 12-Column Asymmetric Bento Grid (7 / 5 / 5 / 7) */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
          <BentoCard
            colSpanClass="md:col-span-7"
            delay={0}
            title={copy.cards.instant.title}
            subtitle={copy.cards.instant.subtitle}
            reducedMotion={reducedMotion}
          >
            <InstantRepliesStage
              badgeText={copy.cards.instant.badge}
              reducedMotion={reducedMotion}
            />
          </BentoCard>

          <BentoCard
            colSpanClass="md:col-span-5"
            delay={0.055}
            title={copy.cards.capture.title}
            subtitle={copy.cards.capture.subtitle}
            reducedMotion={reducedMotion}
          >
            <AutoLeadCaptureStage
              leadPill={copy.cards.capture.leadPill}
              reducedMotion={reducedMotion}
            />
          </BentoCard>

          <BentoCard
            colSpanClass="md:col-span-5"
            delay={0.095}
            title={copy.cards.nudges.title}
            subtitle={copy.cards.nudges.subtitle}
            reducedMotion={reducedMotion}
            onHoverChange={setHoveredNudges}
          >
            <SmartNudgesStage
              feePill={copy.cards.nudges.feePill}
              tourPill={copy.cards.nudges.tourPill}
              isCardHovered={hoveredNudges}
              reducedMotion={reducedMotion}
            />
          </BentoCard>

          <BentoCard
            colSpanClass="md:col-span-7"
            delay={0.13}
            title={copy.cards.handover.title}
            subtitle={copy.cards.handover.subtitle}
            reducedMotion={reducedMotion}
          >
            <HandoverStage
              aiLabel={copy.cards.handover.ai}
              humanLabel={copy.cards.handover.human}
              reducedMotion={reducedMotion}
            />
          </BentoCard>
        </div>
      </div>
    </section>
  );
};

export default EssentialFeaturesBento;
