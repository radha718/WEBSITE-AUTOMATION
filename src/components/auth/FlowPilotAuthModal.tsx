import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { TextMorph } from 'torph/react';
import { PikaIcon } from '@pikaicons/react';
import {
  AlertCircleIcon,
  EyeOffIcon,
  EyeOnIcon,
  MultipleCrossCancelIcon,
  WhatsappIcon,
} from '@pikaicons/core-free';
import { usePrefersReducedMotion } from '../landing/usePrefersReducedMotion';

export type AuthMode = 'signin' | 'signup';
export type LegalSectionHash =
  | 'terms-of-service'
  | 'privacy-policy'
  | 'data-deletion';

export interface AuthSuccessPayload {
  user: any;
  email: string;
  isSignUp: boolean;
}

export interface FlowPilotAuthModalProps {
  isOpen: boolean;
  mode?: AuthMode;
  lang?: 'en' | 'hi';
  onClose: () => void;
  onModeChange?: (mode: AuthMode) => void;
  onNavigateLegal?: (section: LegalSectionHash) => void;
  onAuthSuccess?: (payload: AuthSuccessPayload) => Promise<void> | void;
  onSubmitAuth?: (payload: {
    mode: AuthMode;
    fullName: string;
    email: string;
    password: string;
  }) => Promise<any>;
}

type ErrorTarget = 'fullName' | 'email' | 'password' | 'form';

interface AuthErrorState {
  field: ErrorTarget;
  message: string;
  key: number;
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const RUBERT_FONT =
  "'Rubert', 'Roobert', 'Plus Jakarta Sans', 'Inter', 'Noto Sans Devanagari', sans-serif";
const INTER_FONT =
  "'Inter', 'Noto Sans Devanagari', -apple-system, BlinkMacSystemFont, sans-serif";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BASE_INPUT_CLASS =
  'h-10 w-full rounded-[11px] bg-white px-3.5 font-sans text-[14px] text-neutral-950 placeholder:text-[#6b7280] shadow-sm shadow-black/5 transition-[box-shadow,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus:outline-none focus-visible:outline-none focus-visible:ring-offset-0';

const VALID_INPUT_RING_CLASS =
  'ring-1 ring-black/10 hover:ring-black/[0.16] focus:ring-2 focus:ring-[#25D366] focus-visible:ring-2 focus-visible:ring-[#25D366] focus:shadow-[0_1px_2px_rgba(0,0,0,0.05),0_0_0_4px_rgba(37,211,102,0.14)]';

const ERROR_INPUT_RING_CLASS =
  'ring-1 ring-red-500/75 hover:ring-red-500 focus:ring-2 focus:ring-red-500 focus-visible:ring-2 focus-visible:ring-red-500 focus:shadow-[0_1px_2px_rgba(0,0,0,0.05),0_0_0_4px_rgba(239,68,68,0.12)]';

function getInputClass(hasError: boolean, extraClass = ''): string {
  return `${BASE_INPUT_CLASS} ${hasError ? ERROR_INPUT_RING_CLASS : VALID_INPUT_RING_CLASS}${extraClass ? ` ${extraClass}` : ''}`;
}

function triggerShake(element: HTMLElement | null, reducedMotion: boolean): void {
  if (!element || reducedMotion || typeof element.animate !== 'function') return;
  element.getAnimations().forEach((anim) => anim.cancel());
  element.animate(
    [
      { transform: 'translateX(0px)' },
      { transform: 'translateX(-5px)' },
      { transform: 'translateX(5px)' },
      { transform: 'translateX(-3.5px)' },
      { transform: 'translateX(3.5px)' },
      { transform: 'translateX(-1.5px)' },
      { transform: 'translateX(0px)' },
    ],
    {
      duration: 340,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    }
  );
}

interface InlineErrorProps {
  id: string;
  message: string;
}

const InlineError: React.FC<InlineErrorProps> = ({ id, message }) => (
  <motion.p
    id={id}
    role="alert"
    initial={{ opacity: 0, y: -3 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -2 }}
    transition={{ duration: 0.16, ease: EASE_OUT }}
    className="mt-1.5 flex items-center gap-1.5 font-sans text-[12px] font-medium leading-[1.35] text-red-600"
  >
    <PikaIcon
      icon={AlertCircleIcon}
      size={13}
      strokeWidth={1.6}
      className="shrink-0 text-red-500"
      aria-hidden="true"
    />
    <span>{message}</span>
  </motion.p>
);

export const FlowPilotAuthModal: React.FC<FlowPilotAuthModalProps> = ({
  isOpen,
  mode = 'signup',
  lang = 'en',
  onClose,
  onModeChange,
  onNavigateLegal,
  onAuthSuccess,
  onSubmitAuth,
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [internalMode, setInternalMode] = useState<AuthMode>(mode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<AuthErrorState | null>(null);

  const errorSeqRef = useRef(0);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const fullNameInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const fullNameFieldRef = useRef<HTMLDivElement>(null);
  const emailFieldRef = useRef<HTMLDivElement>(null);
  const passwordFieldRef = useRef<HTMLDivElement>(null);
  const formErrorRef = useRef<HTMLDivElement>(null);

  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();

  useEffect(() => {
    setInternalMode(mode);
  }, [mode]);

  useEffect(() => {
    if (!isOpen) {
      setIsSubmitting(false);
      setError(null);
      setShowPassword(false);
      return;
    }

    setInternalMode(mode);
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setError(null);
    setShowPassword(false);

    const frameId = window.requestAnimationFrame(() => {
      const target =
        mode === 'signup' ? fullNameInputRef.current : emailInputRef.current;
      target?.focus({ preventScroll: true });
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      previousFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [isOpen, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const isSignUp = internalMode === 'signup';
  const isHi = lang === 'hi';

  const copy = isHi
    ? {
        headline: isSignUp
          ? 'फ़्लोपायलट एआई खाता बनाएं'
          : 'फ़्लोपायलट एआई में साइन इन करें',
        subcopy: 'व्हाट्सएप उत्तर और अपडेट ऑटोमेट करें।',
        nameLabel: 'पूरा नाम',
        namePlaceholder: 'आरव शर्मा',
        emailLabel: 'ईमेल पता',
        emailPlaceholder: 'you@yourinstitute.com',
        passwordLabel: 'पासवर्ड',
        passwordPlaceholder: isSignUp ? 'न्यूनतम 6 अक्षर' : 'अपना पासवर्ड दर्ज करें',
        showPassword: 'पासवर्ड दिखाएं',
        hidePassword: 'पासवर्ड छिपाएं',
        ctaIdle: isSignUp ? 'खाता बनाएं' : 'साइन इन करें',
        ctaLoading: 'प्रमाणित हो रहा है…',
        legalPrefix: 'खाता बनाकर, आप हमारी ',
        terms: 'सेवा की शर्तें',
        privacy: 'गोपनीयता नीति',
        and: ' और ',
        deletion: 'डेटा हटाने की शर्तें',
        legalSuffix: ' से सहमत होते हैं।',
        togglePrompt: isSignUp ? 'पहले से खाता है?' : 'खाता नहीं है?',
        toggleAction: isSignUp ? 'साइन इन करें' : 'खाता बनाएं',
        errName: 'कृपया अपना पूरा नाम दर्ज करें।',
        errEmail: 'कृपया एक मान्य ईमेल पता दर्ज करें।',
        errPasswordEmpty: 'कृपया अपना पासवर्ड दर्ज करें।',
        errPasswordShort: 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।',
        errAuthFailed: 'प्रमाणीकरण विफल रहा। कृपया पुनः प्रयास करें।',
        errNetwork: 'प्रमाणीकरण के दौरान नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।',
        closeLabel: 'संवाद बंद करें',
      }
    : {
        headline: isSignUp
          ? 'Create FlowPilot AI Account'
          : 'Sign In to FlowPilot AI',
        subcopy: 'Automate WhatsApp replies and updates.',
        nameLabel: 'Full Name',
        namePlaceholder: 'Aarav Sharma',
        emailLabel: 'Email Address',
        emailPlaceholder: 'you@institute.edu',
        passwordLabel: 'Password',
        passwordPlaceholder: isSignUp ? 'At least 6 characters' : 'Enter your password',
        showPassword: 'Show password',
        hidePassword: 'Hide password',
        ctaIdle: isSignUp ? 'Create Account' : 'Sign In',
        ctaLoading: 'Authenticating…',
        legalPrefix: 'By creating an account, you agree to our ',
        terms: 'Terms of Service',
        privacy: 'Privacy Policy',
        and: ', and ',
        deletion: 'Data Deletion Terms',
        legalSuffix: '.',
        togglePrompt: isSignUp
          ? 'Already have an account?'
          : "Don't have an account?",
        toggleAction: isSignUp ? 'Sign In' : 'Sign Up',
        errName: 'Please enter your full name.',
        errEmail: 'Please enter a valid email address.',
        errPasswordEmpty: 'Please enter your password.',
        errPasswordShort: 'Password must be at least 6 characters.',
        errAuthFailed: 'Authentication failed. Please try again.',
        errNetwork: 'Network error during authentication. Please try again.',
        closeLabel: 'Close dialog',
      };

  const raiseError = (field: ErrorTarget, message: string) => {
    errorSeqRef.current += 1;
    setError({ field, message, key: errorSeqRef.current });

    const shakeTargets: Record<ErrorTarget, HTMLElement | null> = {
      fullName: fullNameFieldRef.current,
      email: emailFieldRef.current,
      password: passwordFieldRef.current,
      form: formErrorRef.current,
    };

    window.requestAnimationFrame(() => {
      triggerShake(shakeTargets[field], prefersReducedMotion);
    });
  };

  const clearFieldError = (field: ErrorTarget) => {
    setError((prev) =>
      prev && (prev.field === field || prev.field === 'form') ? null : prev
    );
  };

  const handleToggleMode = () => {
    if (isSubmitting) return;
    const nextMode: AuthMode = isSignUp ? 'signin' : 'signup';
    setInternalMode(nextMode);
    setError(null);
    onModeChange?.(nextMode);
  };

  const handleLegalClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    section: LegalSectionHash
  ) => {
    if (onNavigateLegal) {
      event.preventDefault();
      onNavigateLegal(section);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (isSignUp && !trimmedName) {
      raiseError('fullName', copy.errName);
      fullNameInputRef.current?.focus();
      return;
    }

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      raiseError('email', copy.errEmail);
      emailInputRef.current?.focus();
      return;
    }

    if (!password) {
      raiseError('password', copy.errPasswordEmpty);
      passwordFieldRef.current?.querySelector('input')?.focus();
      return;
    }

    if (isSignUp && password.length < 6) {
      raiseError('password', copy.errPasswordShort);
      passwordFieldRef.current?.querySelector('input')?.focus();
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      let result: any;
      if (onSubmitAuth) {
        result = await onSubmitAuth({
          mode: internalMode,
          fullName: trimmedName || 'Business Owner',
          email: trimmedEmail,
          password,
        });
      } else {
        const endpoint = isSignUp ? '/api/auth/signup' : '/api/auth/signin';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: trimmedEmail,
            fullName: trimmedName || 'Business Owner',
            name: trimmedName || 'Business Owner',
          }),
        });
        let result: any = null;
        try {
          result = await res.json();
        } catch {
          result = null;
        }
        if (!res.ok || !result?.success) {
          raiseError('form', result?.message || copy.errAuthFailed);
          return;
        }
      }

      if (onAuthSuccess) {
        await onAuthSuccess({
          user: result?.user,
          email: trimmedEmail,
          isSignUp,
        });
      }
    } catch {
      raiseError('form', copy.errNetwork);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Jakub Antalík blur-in stagger presets (non-uniform shrinking gaps; total <= 170ms)
  const blurReveal = (delay: number, yOffset = 10) =>
    prefersReducedMotion
      ? {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          transition: { duration: 0.16, ease: EASE_OUT },
        }
      : {
          initial: { opacity: 0, y: yOffset, filter: 'blur(6px)' },
          animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
          transition: { duration: 0.28, delay, ease: EASE_OUT },
        };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          id="auth-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          aria-describedby="auth-modal-subtitle"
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
          {/* Weightless subtle Black -> Brand Green -> White radial atmosphere */}
          <div
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 backdrop-blur-md"
            style={{
              backgroundColor: 'rgba(5, 8, 6, 0.44)',
              backgroundImage: [
                'radial-gradient(88% 72% at 50% 98%, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0.46) 38%, rgba(255, 255, 255, 0) 76%)',
                'radial-gradient(72% 54% at 50% 48%, rgba(37, 211, 102, 0.22) 0%, rgba(22, 163, 74, 0.12) 44%, rgba(5, 8, 6, 0) 78%)',
                'radial-gradient(125% 110% at 50% 0%, rgba(5, 8, 6, 0.86) 0%, rgba(7, 22, 13, 0.66) 46%, rgba(16, 62, 35, 0.30) 76%, rgba(255, 255, 255, 0.72) 100%)',
              ].join(', '),
            }}
          />

          {/* Crisp white modal card with soft diffused drop shadow */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.96, y: 8 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, transition: { duration: 0.14, ease: EASE_OUT } }
                : {
                    opacity: 0,
                    scale: 0.97,
                    y: 4,
                    transition: { duration: 0.18, ease: EASE_OUT },
                  }
            }
            transition={{ duration: 0.26, ease: EASE_OUT }}
            className="relative z-10 w-full max-w-[420px] origin-center rounded-[22px] bg-white p-7 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_20px_50px_-12px_rgba(5,20,12,0.18),0_40px_90px_-20px_rgba(5,8,6,0.22)] ring-1 ring-black/[0.04] sm:p-8"
          >
            {/* Close trigger */}
            <button
              type="button"
              data-close-modal
              onClick={onClose}
              aria-label={copy.closeLabel}
              className="absolute right-4 top-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100/90 text-neutral-700 shadow-sm shadow-black/5 ring-1 ring-black/[0.08] transition-[background-color,color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-neutral-200/80 hover:text-neutral-950 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-0"
            >
              <PikaIcon
                icon={MultipleCrossCancelIcon}
                size={16}
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </button>

            {/* 1. Header: Static WhatsApp Logo + Rubert Headline + Inter Subcopy */}
            <div className="mb-6 flex flex-col items-center text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f3fbf6] text-[#16A34A] shadow-sm shadow-black/5 ring-1 ring-black/[0.08]">
                <PikaIcon
                  icon={WhatsappIcon}
                  size={22}
                  strokeWidth={1.55}
                  aria-hidden="true"
                />
              </div>

              <motion.div {...blurReveal(0.02, 8)} className="flex flex-col items-center">
                <h2
                  id="auth-modal-title"
                  className="text-balance text-[22px] font-bold leading-[1.2] tracking-[-0.028em] text-neutral-950"
                  style={{ fontFamily: RUBERT_FONT }}
                >
                  {copy.headline}
                </h2>

                <p
                  id="auth-modal-subtitle"
                  className="mt-2 font-sans text-[13.5px] font-normal leading-[1.5] tracking-[-0.01em] text-neutral-600 sm:whitespace-nowrap"
                >
                  {copy.subcopy}
                </p>
              </motion.div>
            </div>

            {/* 2. Form Inputs (Kobra Systems layered shadow + green focus ring + blur-in stagger) */}
            <form id="auth-form" noValidate onSubmit={handleSubmit} className="space-y-4">
              <AnimatePresence initial={false}>
                {isSignUp && (
                  <motion.div
                    key="auth-name-field"
                    id="auth-name-container"
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0, height: 0 }
                        : { opacity: 0, height: 0, y: 8, filter: 'blur(6px)' }
                    }
                    animate={{
                      opacity: 1,
                      height: 'auto',
                      y: 0,
                      filter: 'blur(0px)',
                      transition: {
                        duration: prefersReducedMotion ? 0.14 : 0.26,
                        delay: prefersReducedMotion ? 0 : 0.055,
                        ease: EASE_OUT,
                      },
                    }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0, height: 0 }
                        : {
                            opacity: 0,
                            height: 0,
                            y: -4,
                            filter: 'blur(4px)',
                            transition: { duration: 0.18, ease: EASE_OUT },
                          }
                    }
                    className="-mx-1.5 overflow-hidden px-1.5 py-0.5 -my-0.5"
                  >
                    <div ref={fullNameFieldRef}>
                      <label
                        htmlFor={nameId}
                        className="mb-1.5 block font-sans text-[12.5px] font-medium tracking-[-0.01em] text-neutral-700"
                      >
                        {copy.nameLabel}
                      </label>
                      <input
                        ref={fullNameInputRef}
                        id={nameId}
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          clearFieldError('fullName');
                        }}
                        placeholder={copy.namePlaceholder}
                        aria-invalid={error?.field === 'fullName'}
                        aria-describedby={
                          error?.field === 'fullName' ? `${nameId}-error` : undefined
                        }
                        className={getInputClass(error?.field === 'fullName')}
                      />
                      <AnimatePresence>
                        {error?.field === 'fullName' && (
                          <InlineError id={`${nameId}-error`} message={error.message} />
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.div
                ref={emailFieldRef}
                {...blurReveal(isSignUp ? 0.09 : 0.055)}
              >
                <label
                  htmlFor={emailId}
                  className="mb-1.5 block font-sans text-[12.5px] font-medium tracking-[-0.01em] text-neutral-700"
                >
                  {copy.emailLabel}
                </label>
                <input
                  ref={emailInputRef}
                  id={emailId}
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError('email');
                  }}
                  placeholder={copy.emailPlaceholder}
                  aria-invalid={error?.field === 'email'}
                  aria-describedby={
                    error?.field === 'email' ? `${emailId}-error` : undefined
                  }
                  className={getInputClass(error?.field === 'email')}
                />
                <AnimatePresence>
                  {error?.field === 'email' && (
                    <InlineError id={`${emailId}-error`} message={error.message} />
                  )}
                </AnimatePresence>
              </motion.div>

              <motion.div
                ref={passwordFieldRef}
                {...blurReveal(isSignUp ? 0.12 : 0.09)}
              >
                <label
                  htmlFor={passwordId}
                  className="mb-1.5 block font-sans text-[12.5px] font-medium tracking-[-0.01em] text-neutral-700"
                >
                  {copy.passwordLabel}
                </label>
                <div className="relative">
                  <input
                    id={passwordId}
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isSignUp ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError('password');
                    }}
                    placeholder={copy.passwordPlaceholder}
                    aria-invalid={error?.field === 'password'}
                    aria-describedby={
                      error?.field === 'password' ? `${passwordId}-error` : undefined
                    }
                    className={getInputClass(error?.field === 'password', 'pr-10')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? copy.hidePassword : copy.showPassword}
                    aria-pressed={showPassword}
                    className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-neutral-600 transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-neutral-100 hover:text-neutral-950 active:scale-[0.94] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-0"
                  >
                    <PikaIcon
                      icon={showPassword ? EyeOffIcon : EyeOnIcon}
                      size={16}
                      strokeWidth={1.55}
                      aria-hidden="true"
                    />
                  </button>
                </div>
                <AnimatePresence>
                  {error?.field === 'password' && (
                    <InlineError id={`${passwordId}-error`} message={error.message} />
                  )}
                </AnimatePresence>
              </motion.div>

              {/* Form-level sleek inline error directly above the CTA button */}
              <div ref={formErrorRef}>
                <AnimatePresence>
                  {error?.field === 'form' && (
                    <InlineError id="auth-form-error" message={error.message} />
                  )}
                </AnimatePresence>
              </div>

              {/* 3. Full-width Dark CTA Button with Kobra layering & Torf TextMorph */}
              <motion.div {...blurReveal(isSignUp ? 0.145 : 0.115)} className="pt-0.5">
                <button
                  type="submit"
                  id="auth-submit-btn"
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                  aria-label={isSubmitting ? copy.ctaLoading : copy.ctaIdle}
                  className="inline-flex h-11 w-full items-center justify-center rounded-[11px] bg-[#0B0F0D] px-4 font-sans text-[14px] font-semibold tracking-[-0.01em] text-white shadow-[0_1px_2px_rgba(0,0,0,0.2),0_8px_20px_-6px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.16)] ring-1 ring-black/90 transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#171E1B] active:scale-[0.97] disabled:cursor-wait disabled:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  <TextMorph
                    duration={320}
                    ease="cubic-bezier(0.23, 1, 0.32, 1)"
                    locale={lang}
                    respectReducedMotion
                  >
                    {isSubmitting ? copy.ctaLoading : copy.ctaIdle}
                  </TextMorph>
                </button>
              </motion.div>
            </form>

            {/* 4. Footer: Terms links + Sign In / Sign Up toggle */}
            <motion.div {...blurReveal(isSignUp ? 0.165 : 0.135)} className="mt-5">
              <AnimatePresence initial={false}>
                {isSignUp && (
                  <motion.p
                    id="auth-legal-notice"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{
                      opacity: 1,
                      height: 'auto',
                      transition: { duration: 0.2, ease: EASE_OUT },
                    }}
                    exit={{
                      opacity: 0,
                      height: 0,
                      transition: { duration: 0.15, ease: EASE_OUT },
                    }}
                    className="overflow-hidden text-center font-sans text-[11.5px] leading-[1.55] text-neutral-500"
                  >
                    <span>{copy.legalPrefix}</span>
                    <a
                      href="/legal#terms-of-service"
                      id="auth-terms-link"
                      onClick={(e) => handleLegalClick(e, 'terms-of-service')}
                      className="rounded-sm font-medium text-neutral-700 underline decoration-neutral-300 underline-offset-2 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-0"
                    >
                      {copy.terms}
                    </a>
                    <span>, </span>
                    <a
                      href="/legal#privacy-policy"
                      id="auth-privacy-link"
                      onClick={(e) => handleLegalClick(e, 'privacy-policy')}
                      className="rounded-sm font-medium text-neutral-700 underline decoration-neutral-300 underline-offset-2 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-0"
                    >
                      {copy.privacy}
                    </a>
                    <span>{copy.and}</span>
                    <a
                      href="/legal#data-deletion"
                      id="auth-deletion-link"
                      onClick={(e) => handleLegalClick(e, 'data-deletion')}
                      className="rounded-sm font-medium text-neutral-700 underline decoration-neutral-300 underline-offset-2 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-0"
                    >
                      {copy.deletion}
                    </a>
                    <span>{copy.legalSuffix}</span>
                  </motion.p>
                )}
              </AnimatePresence>

              <div className="mt-4 border-t border-black/[0.06] pt-4 text-center font-sans text-[13px] text-neutral-600">
                <span id="auth-toggle-label">{copy.togglePrompt}</span>{' '}
                <button
                  type="button"
                  id="auth-toggle-btn"
                  onClick={handleToggleMode}
                  className="rounded-sm font-semibold text-[#15803D] transition-colors hover:text-[#166534] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                >
                  {copy.toggleAction}
                </button>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default FlowPilotAuthModal;
