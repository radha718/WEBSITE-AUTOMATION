import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BorderBeam } from 'border-beam';
import { TextMorph } from 'torph/react';
import { PikaIcon } from '@pikaicons/react';
import {
  AlertCircleIcon,
  CheckTickCircleIcon,
  LinkChainHorizontalIcon,
  MultipleCrossCancelIcon,
  PhoneIcon,
  RefreshIcon,
} from '@pikaicons/core-free';
import { usePrefersReducedMotion } from '../landing/usePrefersReducedMotion';

export interface LinkWhatsAppConnectedPayload {
  connectedPhone?: string | null;
  connectedName?: string | null;
  connection?: Record<string, unknown>;
}

export interface LinkWhatsAppModalProps {
  isOpen: boolean;
  userId?: string;
  businessName?: string;
  lang?: 'en' | 'hi';
  onClose: () => void;
  onConnected?: (payload: LinkWhatsAppConnectedPayload) => Promise<void> | void;
  onNotify?: (message: string, type?: 'success' | 'error' | 'info') => void;
}

type QrPhase = 'loading' | 'ready' | 'error' | 'connected';

interface DeviceStatusPayload {
  success?: boolean;
  status?: string;
  rawStatus?: string;
  statusMessage?: string | null;
  isConnected?: boolean;
  isQrReady?: boolean;
  qrCodeBase64?: string | null;
  qrDataUrl?: string | null;
  qrBase64?: string | null;
  qr?: string | null;
  qrExpiresInSeconds?: number;
  pairingCode?: string | null;
  connectedPhone?: string | null;
  connectedName?: string | null;
  lastError?: string | null;
  error?: string | null;
  message?: string | null;
  updatedAt?: unknown;
  updatedAtIso?: string | null;
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const RUBERT_FONT =
  "'Rubert', 'Roobert', 'Plus Jakarta Sans', 'Inter', 'Noto Sans Devanagari', sans-serif";
const INTER_FONT =
  "'Inter', 'Noto Sans Devanagari', -apple-system, BlinkMacSystemFont, sans-serif";

const QR_INIT_TIMEOUT_MS = 45000;
const STALE_DOCUMENT_TIMEOUT_MS = 45000;
const QR_POLL_INTERVAL_MS = 1800;
const BACKOFF_BASE_MS = 1000;
const BACKOFF_MAX_MS = 16000;
const MAX_CONSECUTIVE_FAILURES = 5;
const MAX_SSE_RECONNECTS = 3;

function computeBackoffDelayMs(attempt: number): number {
  const exp = Math.min(
    BACKOFF_BASE_MS * Math.pow(2, Math.max(0, attempt - 1)),
    BACKOFF_MAX_MS
  );
  const jitter = Math.floor(Math.random() * 350);
  return exp + jitter;
}

function normalizeUpdatedAtMs(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return null;
}

function normalizeQrImageSrc(payload: DeviceStatusPayload): string | null {
  const raw =
    payload.qrCodeBase64 || payload.qrDataUrl || payload.qrBase64 || payload.qr;
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:image/')) return trimmed;
  // Support raw base64 PNG/JPEG/SVG strings returned from backend
  if (/^[A-Za-z0-9+/=]+$/.test(trimmed.replace(/\s+/g, ''))) {
    return `data:image/png;base64,${trimmed.replace(/\s+/g, '')}`;
  }
  return null;
}

function triggerSubtleShake(
  element: HTMLElement | null,
  reducedMotion: boolean
): void {
  if (!element || reducedMotion || typeof element.animate !== 'function') return;
  element.getAnimations().forEach((anim) => anim.cancel());
  element.animate(
    [
      { transform: 'translateX(0px)' },
      { transform: 'translateX(-5px)' },
      { transform: 'translateX(5px)' },
      { transform: 'translateX(-3px)' },
      { transform: 'translateX(3px)' },
      { transform: 'translateX(-1.5px)' },
      { transform: 'translateX(0px)' },
    ],
    {
      duration: 360,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    }
  );
}

/**
 * Friendly 3D-styled Coaching Institute Study Mascot (Stitch-inspired tactile illustration)
 * shown inside the QR placeholder while generating the WhatsApp QR code.
 */
const CoachingMascotIllustration: React.FC<{ reducedMotion: boolean }> = ({
  reducedMotion,
}) => (
  <div className="relative flex items-center justify-center" aria-hidden="true">
    {/* Pulsing brand-green ambient shadow beneath the 3D mascot */}
    <motion.div
      animate={
        reducedMotion
          ? undefined
          : { opacity: [0.35, 0.72, 0.35], scale: [0.92, 1.08, 0.92] }
      }
      transition={
        reducedMotion
          ? undefined
          : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }
      }
      className="pointer-events-none absolute -bottom-1 h-6 w-16 rounded-full bg-[#25D366]/35 blur-md"
    />
    <motion.div
      animate={
        reducedMotion
          ? undefined
          : {
              y: [0, -4, 0],
              filter: [
                'drop-shadow(0 8px 14px rgba(22,163,74,0.20))',
                'drop-shadow(0 14px 24px rgba(37,211,102,0.38))',
                'drop-shadow(0 8px 14px rgba(22,163,74,0.20))',
              ],
            }
      }
      transition={
        reducedMotion
          ? undefined
          : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }
      }
      className="relative flex items-center justify-center"
    >
      <svg
        width="84"
        height="84"
        viewBox="0 0 96 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
      <defs>
        <radialGradient id="mascotBody" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#6EE7A0" />
          <stop offset="55%" stopColor="#25D366" />
          <stop offset="100%" stopColor="#128C4E" />
        </radialGradient>
        <radialGradient id="mascotBelly" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#ECFDF5" />
        </radialGradient>
        <linearGradient id="capGrad" x1="22" y1="14" x2="74" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1F2937" />
          <stop offset="100%" stopColor="#0B0F0D" />
        </linearGradient>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="48" cy="84" rx="22" ry="4.5" fill="#0B0F0D" fillOpacity="0.08" />

      {/* Mascot rounded 3D body */}
      <rect x="22" y="29" width="52" height="48" rx="24" fill="url(#mascotBody)" />

      {/* Subtle top-left specular highlight */}
      <ellipse
        cx="36"
        cy="39"
        rx="10"
        ry="5.5"
        transform="rotate(-18 36 39)"
        fill="#FFFFFF"
        fillOpacity="0.26"
      />

      {/* Belly / face plate */}
      <rect x="29" y="42" width="38" height="29" rx="16" fill="url(#mascotBelly)" />

      {/* Friendly eyes */}
      <circle cx="40" cy="54" r="3.6" fill="#0B0F0D" />
      <circle cx="56" cy="54" r="3.6" fill="#0B0F0D" />
      <circle cx="41.2" cy="52.7" r="1.2" fill="#FFFFFF" />
      <circle cx="57.2" cy="52.7" r="1.2" fill="#FFFFFF" />

      {/* Rosy cheeks */}
      <ellipse cx="34.5" cy="58.5" rx="3" ry="1.8" fill="#25D366" fillOpacity="0.28" />
      <ellipse cx="61.5" cy="58.5" rx="3" ry="1.8" fill="#25D366" fillOpacity="0.28" />

      {/* Warm smile */}
      <path
        d="M44.5 58.5C45.8 60.4 50.2 60.4 51.5 58.5"
        stroke="#0B0F0D"
        strokeWidth="2.1"
        strokeLinecap="round"
      />

      {/* Coaching Institute Graduation Cap */}
      <path d="M48 13L73 22.5L48 31L23 22.5L48 13Z" fill="url(#capGrad)" />
      <path
        d="M34 26.5V33.5C34 35.8 40.3 38 48 38C55.7 38 62 35.8 62 33.5V26.5"
        fill="#111827"
      />
      {/* Cap tassel in brand green */}
      <path
        d="M68 24.5V34.5"
        stroke="#25D366"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="68" cy="36" r="2.6" fill="#25D366" />

      {/* Tiny waving hand */}
      <circle cx="20.5" cy="53" r="5" fill="#25D366" stroke="#FFFFFF" strokeWidth="1.5" />
    </svg>
    </motion.div>
  </div>
);

export const LinkWhatsAppModal: React.FC<LinkWhatsAppModalProps> = ({
  isOpen,
  userId = 'default',
  businessName = 'FlowPilot Business',
  lang = 'en',
  onClose,
  onConnected,
  onNotify,
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const titleId = useId();
  const descId = useId();
  const phoneInputId = useId();

  const [qrPhase, setQrPhase] = useState<QrPhase>('loading');
  const [qrSrc, setQrSrc] = useState<string | null>(null);
  const [expiresIn, setExpiresIn] = useState<number>(35);
  const [errorMessage, setErrorMessage] = useState<string>(
    'Unable to reach WhatsApp servers. Please retry.'
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [connectedPhone, setConnectedPhone] = useState<string | null>(null);
  const [sessionStatusText, setSessionStatusText] = useState<string>(
    'Initializing session'
  );

  // 8-character pairing code disclosure state
  const [showPairingOption, setShowPairingOption] = useState(false);
  const [pairingPhone, setPairingPhone] = useState('');
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [isRequestingPairing, setIsRequestingPairing] = useState(false);
  const [pairingError, setPairingError] = useState<string | null>(null);

  const qrCardRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const sseReconnectTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const initTimeoutRef = useRef<number | null>(null);
  const staleDocTimeoutRef = useRef<number | null>(null);
  const refreshTimeoutRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastDocUpdatedAtRef = useRef<number>(Date.now());
  const sessionStartedAtRef = useRef<number>(Date.now());
  const isAutoRefreshingRef = useRef(false);
  const hasHandledConnectRef = useRef(false);
  const sessionEpochRef = useRef(0);
  const consecutiveFailuresRef = useRef(0);
  const sseFailuresRef = useRef(0);
  const qrPhaseRef = useRef<QrPhase>('loading');
  qrPhaseRef.current = qrPhase;

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onConnectedRef = useRef(onConnected);
  onConnectedRef.current = onConnected;
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;
  const prefersReducedMotionRef = useRef(prefersReducedMotion);
  prefersReducedMotionRef.current = prefersReducedMotion;

  const handleRefreshQrRef = useRef<
    (isAuto?: boolean, forceRetry?: boolean) => Promise<void>
  >(async () => {});

  const clearAllTimersAndStreams = useCallback((invalidateEpoch = false) => {
    if (invalidateEpoch) {
      sessionEpochRef.current += 1;
    }
    if (eventSourceRef.current) {
      const es = eventSourceRef.current;
      es.onopen = null;
      es.onmessage = null;
      es.onerror = null;
      es.close();
      eventSourceRef.current = null;
    }
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (sseReconnectTimerRef.current !== null) {
      window.clearTimeout(sseReconnectTimerRef.current);
      sseReconnectTimerRef.current = null;
    }
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (initTimeoutRef.current !== null) {
      window.clearTimeout(initTimeoutRef.current);
      initTimeoutRef.current = null;
    }
    if (staleDocTimeoutRef.current !== null) {
      window.clearTimeout(staleDocTimeoutRef.current);
      staleDocTimeoutRef.current = null;
    }
    if (refreshTimeoutRef.current !== null) {
      window.clearTimeout(refreshTimeoutRef.current);
      refreshTimeoutRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const clearInitTimeout = useCallback(() => {
    if (initTimeoutRef.current !== null) {
      window.clearTimeout(initTimeoutRef.current);
      initTimeoutRef.current = null;
    }
  }, []);

  const enterErrorState = useCallback(
    (msg: string, expectedEpoch?: number) => {
      if (
        expectedEpoch !== undefined &&
        expectedEpoch !== sessionEpochRef.current
      ) {
        return;
      }
      // Sever dead EventSources, pending API fetches, and polling timers
      clearAllTimersAndStreams(true);
      isAutoRefreshingRef.current = false;
      setIsRefreshing(false);
      setRetryAttempt(0);
      setQrSrc(null);
      setSessionStatusText('Connection paused');
      qrPhaseRef.current = 'error';
      setQrPhase('error');
      setErrorMessage(
        msg || 'Could not generate a WhatsApp QR code. Please try again.'
      );
      requestAnimationFrame(() => {
        triggerSubtleShake(qrCardRef.current, prefersReducedMotionRef.current);
      });
    },
    [clearAllTimersAndStreams]
  );

  const resetStaleDocumentWatchdog = useCallback(
    (epoch: number) => {
      lastDocUpdatedAtRef.current = Date.now();
      if (staleDocTimeoutRef.current !== null) {
        window.clearTimeout(staleDocTimeoutRef.current);
        staleDocTimeoutRef.current = null;
      }
      if (
        epoch !== sessionEpochRef.current ||
        qrPhaseRef.current === 'connected' ||
        qrPhaseRef.current === 'error'
      ) {
        return;
      }
      staleDocTimeoutRef.current = window.setTimeout(() => {
        staleDocTimeoutRef.current = null;
        if (epoch !== sessionEpochRef.current) return;
        const phase: QrPhase = qrPhaseRef.current;
        if (phase === 'loading' || phase === 'ready') {
          enterErrorState(
            'WhatsApp session timed out without an update for 45 seconds. Please try again.',
            epoch
          );
        }
      }, STALE_DOCUMENT_TIMEOUT_MS);
    },
    [enterErrorState]
  );

  const finalizeConnectedDevice = useCallback(
    async (payload: DeviceStatusPayload) => {
      if (hasHandledConnectRef.current) return;
      hasHandledConnectRef.current = true;
      clearAllTimersAndStreams(true);
      qrPhaseRef.current = 'connected';
      setQrPhase('connected');
      setRetryAttempt(0);
      setConnectedPhone(payload.connectedPhone || null);
      setSessionStatusText(
        payload.connectedPhone
          ? `Connected (${payload.connectedPhone})`
          : payload.statusMessage || 'WhatsApp Connected'
      );

      try {
        const res = await fetch('/api/onboarding/connect-linked-device', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId,
            phoneNumber: payload.connectedPhone,
            businessName: payload.connectedName || businessName,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (data?.success) {
          await onConnectedRef.current?.({
            connectedPhone: payload.connectedPhone,
            connectedName: payload.connectedName,
            connection: data.connection,
          });
        } else {
          await onConnectedRef.current?.({
            connectedPhone: payload.connectedPhone,
            connectedName: payload.connectedName,
          });
        }
      } catch {
        await onConnectedRef.current?.({
          connectedPhone: payload.connectedPhone,
          connectedName: payload.connectedName,
        });
      }
    },
    [businessName, clearAllTimersAndStreams, userId]
  );

  const applyStatusPayload = useCallback(
    (payload: DeviceStatusPayload, epoch: number) => {
      if (epoch !== sessionEpochRef.current) return;

      const rawDocStatus = payload.status || payload.rawStatus || '';
      const normalizedStatus = String(rawDocStatus).toLowerCase();

      if (payload.statusMessage) {
        setSessionStatusText(payload.statusMessage);
      } else if (rawDocStatus) {
        if (normalizedStatus === 'generating' || normalizedStatus === 'initializing') {
          setSessionStatusText('Generating QR Code...');
        } else if (normalizedStatus === 'qr_ready') {
          setSessionStatusText('Ready to scan');
        } else if (normalizedStatus === 'connected') {
          setSessionStatusText(
            payload.connectedPhone
              ? `Connected (${payload.connectedPhone})`
              : 'WhatsApp Connected'
          );
        } else if (normalizedStatus === 'failed' || normalizedStatus === 'error') {
          setSessionStatusText('Connection paused');
        } else {
          setSessionStatusText(rawDocStatus);
        }
      }

      const docUpdatedAt = normalizeUpdatedAtMs(payload.updatedAt);
      if (docUpdatedAt !== null && docUpdatedAt > lastDocUpdatedAtRef.current) {
        resetStaleDocumentWatchdog(epoch);
      }

      if (payload.success === false) {
        enterErrorState(
          payload.error ||
            payload.message ||
            'WhatsApp session initialization failed.',
          epoch
        );
        return;
      }

      if (payload.isConnected || normalizedStatus === 'connected') {
        void finalizeConnectedDevice(payload);
        return;
      }

      if (normalizedStatus === 'failed' || normalizedStatus === 'error') {
        enterErrorState(
          payload.lastError ||
            payload.error ||
            'WhatsApp connection failed. Tap Try Again to generate a new QR.',
          epoch
        );
        return;
      }

      const normalizedSrc = normalizeQrImageSrc(payload);
      if (
        normalizedSrc &&
        normalizedStatus !== 'qr_expired' &&
        normalizedStatus !== 'disconnected' &&
        normalizedStatus !== 'logged_out'
      ) {
        clearInitTimeout();
        consecutiveFailuresRef.current = 0;
        setRetryAttempt(0);
        resetStaleDocumentWatchdog(epoch);
        qrPhaseRef.current = 'ready';
        setQrSrc(normalizedSrc);
        setQrPhase('ready');
        setExpiresIn(
          typeof payload.qrExpiresInSeconds === 'number' &&
            payload.qrExpiresInSeconds > 0
            ? payload.qrExpiresInSeconds
            : 35
        );
        return;
      }

      if (normalizedStatus === 'pairing_code_ready' && payload.pairingCode) {
        clearInitTimeout();
        consecutiveFailuresRef.current = 0;
        setRetryAttempt(0);
        resetStaleDocumentWatchdog(epoch);
        setPairingCode(payload.pairingCode);
        return;
      }

      if (
        normalizedStatus === 'generating' ||
        normalizedStatus === 'initializing' ||
        normalizedStatus === 'idle'
      ) {
        // Check if an existing 'generating' session has gone stale (> 45s without update)
        if (
          docUpdatedAt !== null &&
          Date.now() - sessionStartedAtRef.current > 5000 &&
          Date.now() - docUpdatedAt >= STALE_DOCUMENT_TIMEOUT_MS
        ) {
          enterErrorState(
            'WhatsApp QR generation stalled for over 45 seconds. Please try again.',
            epoch
          );
          return;
        }
        if (qrPhaseRef.current !== 'ready') {
          qrPhaseRef.current = 'loading';
          setQrPhase('loading');
        }
        return;
      }

      if (normalizedStatus === 'disconnected' || normalizedStatus === 'logged_out') {
        if (payload.lastError) {
          enterErrorState(payload.lastError, epoch);
        }
        return;
      }

      if (normalizedStatus === 'qr_expired') {
        // Trigger a fresh QR automatically instead of staying stuck on expired
        if (!isAutoRefreshingRef.current) {
          isAutoRefreshingRef.current = true;
          void handleRefreshQrRef.current(true, false);
        }
      }
    },
    [
      clearInitTimeout,
      enterErrorState,
      finalizeConnectedDevice,
      resetStaleDocumentWatchdog,
    ]
  );

  const scheduleNextPoll = useCallback(
    (epoch: number, delayMs: number, pollFn: (ep: number) => Promise<void>) => {
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      if (
        epoch !== sessionEpochRef.current ||
        qrPhaseRef.current === 'connected' ||
        qrPhaseRef.current === 'error'
      ) {
        return;
      }
      pollTimerRef.current = window.setTimeout(() => {
        pollTimerRef.current = null;
        if (epoch !== sessionEpochRef.current) return;
        void pollFn(epoch);
      }, delayMs);
    },
    []
  );

  const pollQrStatusOnce = useCallback(
    async (epoch: number) => {
      if (
        epoch !== sessionEpochRef.current ||
        qrPhaseRef.current === 'connected' ||
        qrPhaseRef.current === 'error'
      ) {
        return;
      }

      try {
        const res = await fetch(
          `/api/whatsapp/device/qr?userId=${encodeURIComponent(userId)}`,
          {
            cache: 'no-store',
            signal: abortControllerRef.current?.signal,
          }
        );

        if (epoch !== sessionEpochRef.current) return;

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          const isClientFatal =
            res.status >= 400 &&
            res.status < 500 &&
            res.status !== 408 &&
            res.status !== 429;

          if (isClientFatal) {
            enterErrorState(
              errData.error ||
                errData.message ||
                `WhatsApp gateway returned ${res.status}.`,
              epoch
            );
            return;
          }

          consecutiveFailuresRef.current += 1;
          if (consecutiveFailuresRef.current <= MAX_CONSECUTIVE_FAILURES) {
            setRetryAttempt(consecutiveFailuresRef.current);
            const delay = computeBackoffDelayMs(consecutiveFailuresRef.current);
            scheduleNextPoll(epoch, delay, pollQrStatusOnce);
            return;
          }

          enterErrorState(
            errData.error ||
              errData.message ||
              `WhatsApp gateway returned ${res.status}. Please try again.`,
            epoch
          );
          return;
        }

        const data: DeviceStatusPayload = await res.json();
        if (epoch !== sessionEpochRef.current) return;

        consecutiveFailuresRef.current = 0;
        setRetryAttempt(0);
        applyStatusPayload(data, epoch);
        scheduleNextPoll(epoch, QR_POLL_INTERVAL_MS, pollQrStatusOnce);
      } catch (err: any) {
        if (err?.name === 'AbortError' || epoch !== sessionEpochRef.current) {
          return;
        }

        consecutiveFailuresRef.current += 1;
        if (consecutiveFailuresRef.current <= MAX_CONSECUTIVE_FAILURES) {
          setRetryAttempt(consecutiveFailuresRef.current);
          const delay = computeBackoffDelayMs(consecutiveFailuresRef.current);
          scheduleNextPoll(epoch, delay, pollQrStatusOnce);
          return;
        }

        enterErrorState(
          'Unable to reach the WhatsApp gateway after multiple retries. Please try again.',
          epoch
        );
      }
    },
    [applyStatusPayload, enterErrorState, scheduleNextPoll, userId]
  );

  const openEventStream = useCallback(
    (epoch: number) => {
      if (
        typeof EventSource === 'undefined' ||
        epoch !== sessionEpochRef.current ||
        qrPhaseRef.current === 'connected' ||
        qrPhaseRef.current === 'error'
      ) {
        return;
      }

      if (eventSourceRef.current) {
        const prev = eventSourceRef.current;
        prev.onopen = null;
        prev.onmessage = null;
        prev.onerror = null;
        prev.close();
        eventSourceRef.current = null;
      }

      try {
        const es = new EventSource(
          `/api/whatsapp/device/stream?userId=${encodeURIComponent(userId)}`
        );
        eventSourceRef.current = es;

        es.onopen = () => {
          if (epoch !== sessionEpochRef.current) {
            es.close();
            return;
          }
          sseFailuresRef.current = 0;
        };

        es.onmessage = (event) => {
          if (epoch !== sessionEpochRef.current) return;
          try {
            const payload: DeviceStatusPayload = JSON.parse(event.data);
            consecutiveFailuresRef.current = 0;
            setRetryAttempt(0);
            applyStatusPayload(payload, epoch);
          } catch {
            // Ignore malformed heartbeat
          }
        };

        es.onerror = () => {
          es.onopen = null;
          es.onmessage = null;
          es.onerror = null;
          es.close();
          if (eventSourceRef.current === es) {
            eventSourceRef.current = null;
          }

          if (
            epoch !== sessionEpochRef.current ||
            qrPhaseRef.current === 'connected' ||
            qrPhaseRef.current === 'error'
          ) {
            return;
          }

          // Exponential backoff before re-opening SSE stream (capped to avoid spamming backend)
          sseFailuresRef.current += 1;
          if (sseFailuresRef.current <= MAX_SSE_RECONNECTS) {
            const backoffDelay = computeBackoffDelayMs(sseFailuresRef.current);
            if (sseReconnectTimerRef.current !== null) {
              window.clearTimeout(sseReconnectTimerRef.current);
            }
            sseReconnectTimerRef.current = window.setTimeout(() => {
              sseReconnectTimerRef.current = null;
              openEventStream(epoch);
            }, backoffDelay);
          }
        };
      } catch {
        // Fallback to exponential-backoff polling seamlessly
      }
    },
    [applyStatusPayload, userId]
  );

  const startSessionAndListeners = useCallback(
    async (forceNew = false) => {
      // Sever all dead WebSockets/EventSources, abort pending requests, and clear timers
      clearAllTimersAndStreams(true);
      const epoch = ++sessionEpochRef.current;
      hasHandledConnectRef.current = false;
      isAutoRefreshingRef.current = false;
      consecutiveFailuresRef.current = 0;
      sseFailuresRef.current = 0;
      setRetryAttempt(0);

      const controller = new AbortController();
      abortControllerRef.current = controller;
      sessionStartedAtRef.current = Date.now();
      resetStaleDocumentWatchdog(epoch);

      setSessionStatusText('Generating QR Code...');
      qrPhaseRef.current = 'loading';
      setQrPhase('loading');
      setQrSrc(null);

      // Guard against infinite "Generating QR Code..." hang (45s)
      initTimeoutRef.current = window.setTimeout(() => {
        if (epoch !== sessionEpochRef.current) return;
        if (qrPhaseRef.current === 'loading') {
          enterErrorState(
            'QR generation took too long (45s). Tap Try Again to request a fresh code.',
            epoch
          );
        }
      }, QR_INIT_TIMEOUT_MS);

      const attemptStartRequest = async (useForceNew: boolean): Promise<void> => {
        if (epoch !== sessionEpochRef.current) return;

        try {
          const res = await fetch('/api/whatsapp/device/start', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ forceNew: useForceNew, userId }),
            signal: controller.signal,
          });
          const data: DeviceStatusPayload = await res.json().catch(() => ({}));
          if (epoch !== sessionEpochRef.current) return;

          if (!res.ok || data.success === false) {
            const isClientFatal =
              res.status >= 400 &&
              res.status < 500 &&
              res.status !== 408 &&
              res.status !== 429;

            if (!isClientFatal) {
              consecutiveFailuresRef.current += 1;
              if (consecutiveFailuresRef.current <= MAX_CONSECUTIVE_FAILURES) {
                setRetryAttempt(consecutiveFailuresRef.current);
                const delay = computeBackoffDelayMs(
                  consecutiveFailuresRef.current
                );
                pollTimerRef.current = window.setTimeout(() => {
                  pollTimerRef.current = null;
                  void attemptStartRequest(useForceNew);
                }, delay);
                return;
              }
            }

            enterErrorState(
              data.error ||
                data.message ||
                'Failed to initialize WhatsApp QR session.',
              epoch
            );
            return;
          }

          // Start succeeded: reset failure counters and apply immediate status
          consecutiveFailuresRef.current = 0;
          setRetryAttempt(0);
          applyStatusPayload(data, epoch);

          if (
            epoch !== sessionEpochRef.current ||
            qrPhaseRef.current === 'connected' ||
            qrPhaseRef.current === 'error'
          ) {
            return;
          }

          // Start SSE stream and resilient polling fallback
          openEventStream(epoch);

          // Schedule resilient polling with exponential backoff on drops
          scheduleNextPoll(epoch, 600, pollQrStatusOnce);
        } catch (err: any) {
          if (err?.name === 'AbortError' || epoch !== sessionEpochRef.current) {
            return;
          }

          consecutiveFailuresRef.current += 1;
          if (consecutiveFailuresRef.current <= MAX_CONSECUTIVE_FAILURES) {
            setRetryAttempt(consecutiveFailuresRef.current);
            const delay = computeBackoffDelayMs(consecutiveFailuresRef.current);
            pollTimerRef.current = window.setTimeout(() => {
              pollTimerRef.current = null;
              void attemptStartRequest(useForceNew);
            }, delay);
            return;
          }

          enterErrorState(
            'Network error while connecting to WhatsApp service. Please retry.',
            epoch
          );
        }
      };

      await attemptStartRequest(forceNew);
    },
    [
      applyStatusPayload,
      clearAllTimersAndStreams,
      enterErrorState,
      openEventStream,
      pollQrStatusOnce,
      resetStaleDocumentWatchdog,
      scheduleNextPoll,
      userId,
    ]
  );

  const handleRefreshQr = useCallback(
    async (isAuto = false, forceRetry = false) => {
      if (isRefreshing && !isAuto && !forceRetry) return;
      setIsRefreshing(true);
      const startedAt = Date.now();
      try {
        if (forceRetry && qrPhaseRef.current === 'error' && !prefersReducedMotionRef.current) {
          // Give Torph TextMorph a crisp 260ms beat ("Try Again" -> "Retrying…") before crossfading to mascot
          await new Promise((resolve) => window.setTimeout(resolve, 260));
          if (!isOpenRef.current) return;
        }
        await startSessionAndListeners(true);
      } finally {
        // Ensure Torph text morph has a crisp visual beat (>= 380ms)
        const elapsed = Date.now() - startedAt;
        const remaining = Math.max(0, 380 - elapsed);
        if (refreshTimeoutRef.current !== null) {
          window.clearTimeout(refreshTimeoutRef.current);
        }
        refreshTimeoutRef.current = window.setTimeout(() => {
          refreshTimeoutRef.current = null;
          setIsRefreshing(false);
          isAutoRefreshingRef.current = false;
        }, remaining);
      }
    },
    [isRefreshing, startSessionAndListeners]
  );

  handleRefreshQrRef.current = handleRefreshQr;

  // Mount lifecycle: start session on open, clean up on close
  useEffect(() => {
    if (!isOpen) {
      clearAllTimersAndStreams(true);
      setIsRefreshing(false);
      setRetryAttempt(0);
      setShowPairingOption(false);
      setPairingCode(null);
      setPairingError(null);
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    void startSessionAndListeners(false);

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 60);

    return () => {
      window.clearTimeout(focusTimer);
      clearAllTimersAndStreams(true);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, clearAllTimersAndStreams, startSessionAndListeners]);

  // Smooth 1-second local countdown timer while QR is displayed
  useEffect(() => {
    if (!isOpen || qrPhase !== 'ready') return;

    const timer = window.setInterval(() => {
      setExpiresIn((prev) => {
        if (prev <= 1) {
          if (!isAutoRefreshingRef.current) {
            isAutoRefreshingRef.current = true;
            void handleRefreshQrRef.current(true, false);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    countdownTimerRef.current = timer;
    return () => {
      window.clearInterval(timer);
      if (countdownTimerRef.current === timer) {
        countdownTimerRef.current = null;
      }
    };
  }, [isOpen, qrPhase]);

  // Escape key dismissal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const handleRequestPairingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = pairingPhone.replace(/[^\d+]/g, '');
    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (!digitsOnly || digitsOnly.length < 7) {
      setPairingError(
        'Enter a valid phone number with country code (e.g. +91 9876543210).'
      );
      return;
    }

    setPairingError(null);
    setIsRequestingPairing(true);
    try {
      const res = await fetch('/api/whatsapp/device/pairing-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: cleanPhone, userId }),
        signal: abortControllerRef.current?.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (data.alreadyConnected) {
        await finalizeConnectedDevice(data);
        return;
      }
      if (data.success && data.pairingCode) {
        setPairingCode(data.pairingCode);
        onNotifyRef.current?.(
          'Pairing code ready! Enter it in WhatsApp on your phone.',
          'success'
        );
      } else {
        setPairingError(
          data.message || data.error || 'Could not generate pairing code.'
        );
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setPairingError(
        err?.message ? `Network error: ${err.message}` : 'Network error.'
      );
    } finally {
      setIsRequestingPairing(false);
    }
  };

  // Jakub Antalík staggered blur-in reveal along Y-axis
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

  const statusDotClass =
    qrPhase === 'connected' || qrPhase === 'ready'
      ? 'bg-[#25D366]'
      : qrPhase === 'loading'
        ? 'bg-amber-400'
        : 'bg-red-500';

  const statusLabel =
    sessionStatusText ||
    (qrPhase === 'connected'
      ? connectedPhone
        ? `Connected (${connectedPhone})`
        : 'WhatsApp Linked'
      : qrPhase === 'ready'
        ? 'Ready to scan'
        : qrPhase === 'error'
          ? 'Connection paused'
          : 'Initializing session');

  const steps = [
    <>
      Open <strong>WhatsApp</strong> on your mobile phone
    </>,
    <>
      Tap <strong>Settings</strong> (iOS) or <strong>Menu ⋮</strong> (Android) &rarr;{' '}
      <strong>Linked Devices</strong>
    </>,
    <>
      Tap <strong>Link a Device</strong>
    </>,
    <>Point your camera at the QR code below to sync instantly</>,
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="modal-onboarding-link"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-neutral-950/45 p-4 backdrop-blur-[6px]"
          style={{ fontFamily: INTER_FONT }}
        >
          {/* Kobra Systems Modal Surface */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 10, filter: 'blur(4px)' }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)' }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.97, y: 6 }
            }
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className="relative my-auto w-full max-w-[476px] rounded-[24px] bg-white p-6 shadow-[0_2px_6px_rgba(0,0,0,0.05),0_28px_64px_-16px_rgba(0,0,0,0.22)] ring-1 ring-black/10 sm:p-7"
          >
            {/* Close Button */}
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-neutral-100 hover:text-neutral-900 active:scale-[0.95] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]"
            >
              <PikaIcon
                icon={MultipleCrossCancelIcon}
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>

            {/* 1. HEADER (Stagger 1) */}
            <motion.header
              {...staggerReveal(0.02, 6)}
              className="flex items-start gap-3.5 pr-8"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#f2fbf5] text-[#16A34A] shadow-sm shadow-black/5 ring-1 ring-[#16A34A]/15">
                <PikaIcon
                  icon={LinkChainHorizontalIcon}
                  size={19}
                  strokeWidth={1.45}
                  aria-hidden="true"
                />
              </div>

              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="text-[20px] font-bold leading-[1.2] tracking-[-0.028em] text-neutral-950"
                  style={{ fontFamily: RUBERT_FONT }}
                >
                  Link Existing WhatsApp
                </h2>
                <p
                  id={descId}
                  className="mt-1 text-[13px] font-normal leading-[1.45] tracking-[-0.01em] text-neutral-500"
                >
                  Scan QR Code or use 8-character Pairing Code
                </p>
              </div>
            </motion.header>

            {/* 2. INSTRUCTIONS BOX (Stagger 2 — Soft, borderless card with bg-green-50/50) */}
            <motion.section
              {...staggerReveal(0.07, 8)}
              aria-label="How to Link Mobile WhatsApp"
              className="mt-5 rounded-[16px] bg-green-50/50 px-4 py-3.5"
            >
              <div className="flex items-center gap-2 text-[12.5px] font-semibold tracking-[-0.01em] text-neutral-900">
                <PikaIcon
                  icon={CheckTickCircleIcon}
                  size={15}
                  strokeWidth={1.45}
                  className="shrink-0 text-[#16A34A]"
                  aria-hidden="true"
                />
                <span>How to Link Mobile WhatsApp</span>
              </div>

              <ol className="mt-2.5 space-y-1.5 text-[12px] leading-[1.45] tracking-[-0.008em] text-neutral-600">
                {steps.map((step, idx) => (
                  <li key={idx} className="flex items-baseline gap-2">
                    <span className="font-semibold tabular-nums text-[#16A34A]">
                      {idx + 1}.
                    </span>
                    <span className="[&_strong]:font-semibold [&_strong]:text-neutral-900">
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </motion.section>

            {/* 3. QR CODE DISPLAY AREA (Stagger 3 — Y-axis slide up + blur-in + BorderBeam while loading) */}
            <motion.section
              {...staggerReveal(0.12, 12)}
              className="mt-5 flex flex-col items-center"
            >
              <div ref={qrCardRef} className="relative">
                <BorderBeam
                  size="md"
                  colorVariant="forest"
                  theme="light"
                  borderRadius={20}
                  duration={2.6}
                  strength={0.9}
                  brightness={1.15}
                  saturation={1.35}
                  hueRange={14}
                  active={qrPhase === 'loading' && !prefersReducedMotion}
                  className="rounded-[20px] bg-white shadow-sm shadow-black/5 ring-1 ring-black/10"
                >
                  <div className="relative flex aspect-square w-[264px] items-center justify-center overflow-hidden rounded-[20px] bg-white p-3.5 sm:w-[304px] sm:p-4">
                    {/* Brand Green bottom radial glow — active ONLY during 'Generating' */}
                    {qrPhase === 'loading' && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-4 -bottom-6 h-24 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(37,211,102,0.28)_0%,rgba(22,163,74,0.08)_55%,transparent_75%)] blur-md"
                      />
                    )}
                    <AnimatePresence mode="wait">
                      {qrPhase === 'loading' && (
                        <motion.div
                          key="qr-loading"
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{
                            opacity: 0,
                            scale: 0.96,
                            filter: prefersReducedMotion ? 'none' : 'blur(4px)',
                          }}
                          transition={{ duration: 0.22, ease: EASE_OUT }}
                          className="relative z-10 flex flex-col items-center justify-center gap-2.5 text-center"
                        >
                          <CoachingMascotIllustration
                            reducedMotion={prefersReducedMotion}
                          />
                          <div className="space-y-0.5">
                            <p
                              className="text-[13.5px] font-bold tracking-[-0.02em] text-neutral-900"
                              style={{ fontFamily: RUBERT_FONT }}
                            >
                              {retryAttempt > 0
                                ? 'Reconnecting to WhatsApp...'
                                : 'Generating QR Code...'}
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              {retryAttempt > 0
                                ? `Backing off & retrying (${retryAttempt}/${MAX_CONSECUTIVE_FAILURES})`
                                : 'Preparing secure WhatsApp link'}
                            </p>
                          </div>
                        </motion.div>
                      )}

                      {qrPhase === 'ready' && qrSrc && (
                        <motion.div
                          key={qrSrc}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : {
                                  opacity: 0,
                                  scale: 0.96,
                                  filter: 'blur(6px)',
                                }
                          }
                          animate={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : {
                                  opacity: 1,
                                  scale: 1,
                                  filter: 'blur(0px)',
                                }
                          }
                          exit={{ opacity: 0, scale: 0.97 }}
                          transition={{ duration: 0.28, ease: EASE_OUT }}
                          className="relative flex h-full w-full items-center justify-center rounded-[14px] bg-white p-0.5"
                        >
                          <img
                            id="onb-qr-image"
                            src={qrSrc}
                            alt="WhatsApp Linked Device QR Code"
                            className="h-full w-full rounded-[10px] object-contain select-none"
                          />
                        </motion.div>
                      )}

                      {qrPhase === 'error' && (
                        <motion.div
                          key="qr-error"
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={{ duration: 0.2, ease: EASE_OUT }}
                          role="alert"
                          className="relative z-10 flex flex-col items-center justify-center gap-2.5 px-4 text-center"
                        >
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-50 text-red-600 ring-1 ring-red-500/20">
                            <PikaIcon
                              icon={AlertCircleIcon}
                              size={18}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </div>
                          <div className="space-y-1">
                            <p
                              className="text-[14px] font-bold tracking-[-0.02em] text-neutral-950"
                              style={{ fontFamily: RUBERT_FONT }}
                            >
                              QR Code Unavailable
                            </p>
                            <p className="line-clamp-3 text-[11.5px] leading-[1.45] text-neutral-500">
                              {errorMessage}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={isRefreshing}
                            onClick={() => void handleRefreshQr(false, true)}
                            className="mt-0.5 inline-flex h-8 min-w-[126px] items-center justify-center gap-1.5 rounded-[10px] bg-neutral-950 px-3.5 text-[12px] font-medium text-white shadow-sm shadow-black/15 transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-neutral-800 active:scale-[0.97] disabled:opacity-65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]"
                          >
                            <PikaIcon
                              icon={RefreshIcon}
                              size={13}
                              strokeWidth={1.55}
                              className={
                                isRefreshing && !prefersReducedMotion
                                  ? 'animate-spin'
                                  : ''
                              }
                              aria-hidden="true"
                            />
                            <TextMorph
                              duration={240}
                              ease="cubic-bezier(0.23, 1, 0.32, 1)"
                              locale={lang}
                              respectReducedMotion
                            >
                              {isRefreshing ? 'Retrying…' : 'Try Again'}
                            </TextMorph>
                          </button>
                        </motion.div>
                      )}

                      {qrPhase === 'connected' && (
                        <motion.div
                          key="qr-connected"
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.24, ease: EASE_OUT }}
                          className="relative z-10 flex flex-col items-center justify-center gap-2.5 px-4 text-center"
                        >
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f2fbf5] text-[#16A34A] ring-1 ring-[#16A34A]/20">
                            <PikaIcon
                              icon={CheckTickCircleIcon}
                              size={24}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </div>
                          <div>
                            <p
                              className="text-[14px] font-bold tracking-[-0.02em] text-neutral-950"
                              style={{ fontFamily: RUBERT_FONT }}
                            >
                              WhatsApp Connected
                            </p>
                            {connectedPhone && (
                              <p className="mt-0.5 text-[12px] text-neutral-500">
                                {connectedPhone}
                              </p>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </BorderBeam>
              </div>

              {/* Optional 8-Character Pairing Code Disclosure */}
              <div className="mt-3.5 w-full">
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowPairingOption((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11.5px] font-medium text-neutral-500 transition-colors duration-150 hover:bg-neutral-100/80 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]"
                  >
                    <PikaIcon
                      icon={PhoneIcon}
                      size={13}
                      strokeWidth={1.45}
                      aria-hidden="true"
                    />
                    <span>
                      {showPairingOption
                        ? 'Hide phone pairing option'
                        : 'Use 8-character Pairing Code instead'}
                    </span>
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {showPairingOption && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="overflow-hidden"
                    >
                      <form
                        onSubmit={handleRequestPairingCode}
                        className="mt-2.5 rounded-[14px] bg-neutral-50/85 p-3 ring-1 ring-black/[0.07]"
                      >
                        <label
                          htmlFor={phoneInputId}
                          className="block text-[11px] font-medium text-neutral-600"
                        >
                          Enter WhatsApp number with country code
                        </label>
                        <div className="mt-1.5 flex items-center gap-2">
                          <input
                            id={phoneInputId}
                            type="tel"
                            value={pairingPhone}
                            onChange={(e) => {
                              setPairingPhone(e.target.value);
                              if (pairingError) setPairingError(null);
                            }}
                            placeholder="+91 9876543210"
                            className="h-9 min-w-0 flex-1 rounded-[10px] bg-white px-3 text-[12.5px] text-neutral-950 placeholder:text-neutral-400 shadow-sm shadow-black/5 ring-1 ring-black/10 transition-[box-shadow] duration-150 focus:outline-none focus:ring-2 focus:ring-[#25D366]"
                          />
                          <button
                            type="submit"
                            disabled={isRequestingPairing}
                            className="inline-flex h-9 min-w-[92px] items-center justify-center rounded-[10px] bg-neutral-950 px-3 text-[12px] font-semibold text-white shadow-sm shadow-black/15 transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-neutral-800 active:scale-[0.97] disabled:opacity-60"
                          >
                            <TextMorph
                              duration={240}
                              ease="cubic-bezier(0.23, 1, 0.32, 1)"
                              locale={lang}
                              respectReducedMotion
                            >
                              {isRequestingPairing ? 'Getting…' : 'Get Code'}
                            </TextMorph>
                          </button>
                        </div>

                        {pairingError && (
                          <p className="mt-1.5 text-[11px] font-medium text-neutral-700">
                            {pairingError}
                          </p>
                        )}

                        {pairingCode && (
                          <div className="mt-2.5 rounded-[10px] bg-white px-3 py-2 text-center shadow-sm shadow-black/5 ring-1 ring-[#16A34A]/20">
                            <p className="text-[10.5px] text-neutral-500">
                              Enter this code on your phone
                            </p>
                            <p className="mt-0.5 font-mono text-[18px] font-bold tracking-[0.18em] text-[#16A34A] select-all">
                              {pairingCode}
                            </p>
                          </div>
                        )}
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.section>

            {/* 4. FOOTER (Stagger 4 — Status Dot, Expiration Timer, Torf-animated Refresh Button) */}
            <motion.footer
              {...staggerReveal(0.16, 6)}
              className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] pt-4"
            >
              <div className="flex flex-col gap-0.5">
                <div
                  id="onb-qr-status"
                  className="flex items-center gap-2 text-[12px] font-medium text-neutral-700"
                >
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span
                      className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                        prefersReducedMotion ? '' : 'animate-ping'
                      } ${statusDotClass}`}
                    />
                    <span
                      className={`relative inline-flex h-2 w-2 rounded-full ${statusDotClass}`}
                    />
                  </span>
                  <span>{statusLabel}</span>
                </div>

                <span
                  id="onb-qr-timer"
                  className="pl-4 font-mono text-[11px] tabular-nums text-neutral-400"
                >
                  {qrPhase === 'ready'
                    ? `Expires in ${expiresIn}s`
                    : qrPhase === 'loading'
                      ? retryAttempt > 0
                        ? `Retrying (${retryAttempt}/${MAX_CONSECUTIVE_FAILURES})…`
                        : 'Waiting for QR…'
                      : qrPhase === 'connected'
                        ? 'Synced'
                        : 'Tap Try Again to retry'}
                </span>
              </div>

              <button
                type="button"
                id="onb-qr-refresh-btn"
                disabled={isRefreshing || qrPhase === 'connected'}
                onClick={() => void handleRefreshQr(false)}
                className="inline-flex h-9 min-w-[156px] items-center justify-center gap-1.5 rounded-[11px] bg-white px-3.5 text-[12.5px] font-semibold tracking-[-0.01em] text-neutral-900 shadow-sm shadow-black/5 ring-1 ring-black/10 transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-neutral-50 hover:ring-black/20 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]"
              >
                <PikaIcon
                  icon={RefreshIcon}
                  size={14}
                  strokeWidth={1.5}
                  className={
                    isRefreshing && !prefersReducedMotion
                      ? 'animate-spin text-[#16A34A]'
                      : 'text-neutral-600'
                  }
                  aria-hidden="true"
                />
                <TextMorph
                  duration={240}
                  ease="cubic-bezier(0.23, 1, 0.32, 1)"
                  locale={lang}
                  respectReducedMotion
                >
                  {isRefreshing ? 'Refreshing...' : 'Refresh QR Code'}
                </TextMorph>
              </button>
            </motion.footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default LinkWhatsAppModal;
