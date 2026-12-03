import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Globe, LayoutDashboard, Menu, X } from 'lucide-react';
import { PikaIcon } from '@pikaicons/react';
import { WhatsappIcon } from '@pikaicons/core-free';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

export interface LandingHeaderProps {
  lang?: 'en' | 'hi';
  isAuthenticated?: boolean;
  onToggleLanguage?: () => void;
  onSignIn?: () => void;
  onOpenDashboard?: () => void;
  onOpenPrivacy?: (e?: React.MouseEvent) => void;
  onNavigateHome?: (e?: React.MouseEvent) => void;
}

const SCROLL_THRESHOLD_PX = 50;
const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const LandingHeader: React.FC<LandingHeaderProps> = ({
  lang = 'en',
  isAuthenticated = false,
  onToggleLanguage,
  onSignIn,
  onOpenDashboard,
  onOpenPrivacy,
  onNavigateHome,
}) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const prefersReducedMotion = usePrefersReducedMotion();
  const headerRef = useRef<HTMLElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      const nextScrolled = window.scrollY > SCROLL_THRESHOLD_PX;
      setIsScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        mobileToggleRef.current?.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [mobileMenuOpen]);

  const isHi = lang === 'hi';

  const copy = isHi
    ? {
        howItWorks: 'यह कैसे काम करता है',
        features: 'विशेषताएं',
        privacy: 'गोपनीयता',
        signIn: 'साइन इन',
        dashboard: 'डैशबोर्ड',
        language: 'भाषा',
      }
    : {
        howItWorks: 'How It Works',
        features: 'Features',
        privacy: 'Privacy',
        signIn: 'Sign In',
        dashboard: 'Dashboard',
        language: 'Language',
      };

  const handleNavClick = (
    handler?: (e?: React.MouseEvent) => void,
    e?: React.MouseEvent
  ) => {
    setMobileMenuOpen(false);
    if (handler) {
      handler(e);
    }
  };

  return (
    <header
      ref={headerRef}
      data-scrolled={isScrolled ? 'true' : 'false'}
      className={`fixed left-1/2 -translate-x-1/2 z-50 font-sans transition-[top,width,max-width,padding,background-color,border-color,border-radius,box-shadow,backdrop-filter] duration-300 ease-in-out motion-reduce:transition-none ${
        isScrolled
          ? 'top-4 w-[calc(100%-2rem)] max-w-5xl rounded-full border border-white/10 bg-black/80 px-5 py-2.5 shadow-lg shadow-black/25 backdrop-blur-md sm:px-6'
          : 'top-0 w-full max-w-full rounded-none border border-transparent bg-transparent px-6 py-4 shadow-none backdrop-blur-none'
      }`}
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[1fr_auto] items-center gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        {/* Left: Brand Logo with WhatsApp icon */}
        <a
          href="/"
          id="nav-logo-link"
          onClick={(e) => {
            if (onNavigateHome) {
              e.preventDefault();
              handleNavClick(onNavigateHome, e);
            }
          }}
          className="group inline-flex items-center gap-2.5 justify-self-start whitespace-nowrap rounded-lg text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050806]"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-white/[0.06] text-[#25D366] shadow-sm shadow-black/25 ring-1 ring-white/10 transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:bg-white/[0.1] group-hover:ring-white/20">
            <PikaIcon
              icon={WhatsappIcon}
              size={16}
              strokeWidth={1.65}
              aria-hidden="true"
            />
          </span>
          <span className="font-display text-[17px] font-bold tracking-[-0.025em] text-white">
            FlowPilot AI
          </span>
        </a>

        {/* Center: Desktop Navigation Links */}
        <nav
          className="landing-desktop-nav hidden items-center gap-7 justify-self-center whitespace-nowrap lg:flex"
          aria-label="Main navigation"
        >
          <a
            href="#how-it-works"
            className="rounded-md px-1 py-1 font-sans text-[14px] font-medium tracking-[-0.01em] text-gray-300 transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/70"
          >
            {copy.howItWorks}
          </a>
          <a
            href="#features"
            className="rounded-md px-1 py-1 font-sans text-[14px] font-medium tracking-[-0.01em] text-gray-300 transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/70"
          >
            {copy.features}
          </a>
          <a
            href="/legal#privacy-policy"
            id="nav-privacy-btn"
            onClick={(e) => {
              if (onOpenPrivacy) {
                e.preventDefault();
                handleNavClick(onOpenPrivacy, e);
              }
            }}
            className="nav-policy-link rounded-md px-1 py-1 font-sans text-[14px] font-medium tracking-[-0.01em] text-gray-300 transition-colors duration-150 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/70"
          >
            {copy.privacy}
          </a>
        </nav>

        {/* Right: Language Toggle + Sign In / Dashboard CTA */}
        <div className="hidden items-center gap-2.5 justify-self-end whitespace-nowrap lg:flex">
          <button
            type="button"
            id="lang-toggle-btn"
            onClick={onToggleLanguage}
            aria-label="Switch Language / भाषा बदलें"
            title="Switch Language (English / हिंदी)"
            className="lang-toggle-btn lang-toggle-dark inline-flex h-9 items-center gap-1.5 rounded-full bg-white/5 px-3 font-sans text-[12.5px] font-medium text-gray-300 shadow-sm shadow-black/20 ring-1 ring-white/10 transition-[transform,background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-white/[0.09] hover:text-white hover:ring-white/15 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/70"
          >
            <Globe
              size={14}
              strokeWidth={1.5}
              className="text-gray-300"
              aria-hidden="true"
            />
            <span
              className={
                !isHi
                  ? 'font-semibold text-white'
                  : 'font-normal text-white/45'
              }
            >
              EN
            </span>
            <span className="text-white/20" aria-hidden="true">
              |
            </span>
            <span
              className={
                isHi
                  ? 'font-semibold text-white'
                  : 'font-normal text-white/45'
              }
            >
              हिंदी
            </span>
          </button>

          <button
            type="button"
            id="nav-signin-btn"
            onClick={onSignIn}
            className={`${
              isAuthenticated ? 'hidden' : 'inline-flex'
            } group relative h-9 items-center justify-center rounded-full bg-gradient-to-b from-white/[0.14] to-white/[0.05] px-4 font-sans text-[13.5px] font-medium tracking-[-0.01em] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(0,0,0,0.3)] ring-1 ring-white/15 backdrop-blur-sm transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:from-white/[0.2] hover:to-white/[0.09] hover:ring-white/25 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_0_22px_-4px_rgba(37,211,102,0.38)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/70`}
          >
            <span>{copy.signIn}</span>
          </button>

          <button
            type="button"
            id="nav-dashboard-btn"
            onClick={onOpenDashboard}
            className={`${
              isAuthenticated ? 'inline-flex' : 'hidden'
            } h-9 items-center gap-1.5 rounded-full bg-[#25D366] px-4 font-sans text-[13.5px] font-semibold tracking-[-0.01em] text-[#050806] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_10px_-2px_rgba(37,211,102,0.45)] transition-[transform,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-[#3CE37E] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80`}
          >
            <LayoutDashboard size={15} strokeWidth={1.8} aria-hidden="true" />
            <span>{copy.dashboard}</span>
          </button>
        </div>

        {/* Mobile Hamburger Trigger */}
        <button
          ref={mobileToggleRef}
          type="button"
          id="mobile-nav-toggle-btn"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Toggle menu"
          aria-controls="mobile-nav-menu"
          aria-expanded={mobileMenuOpen}
          className="inline-flex h-9 w-9 items-center justify-center justify-self-end rounded-full bg-white/5 text-gray-200 ring-1 ring-white/10 transition-[transform,background-color,color] duration-150 hover:bg-white/10 hover:text-white active:scale-[0.96] lg:hidden"
        >
          {mobileMenuOpen ? (
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Menu size={18} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Detached Mobile Glassmorphic Drawer (keeps pill shape intact when scrolled) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.nav
            id="mobile-nav-menu"
            aria-label="Mobile navigation"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -8, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -6, scale: 0.98 }
            }
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className={`absolute inset-x-0 top-full space-y-3 border border-white/10 bg-zinc-900/95 p-4 shadow-2xl shadow-black/40 backdrop-blur-xl lg:hidden ${
              isScrolled ? 'mt-2.5 rounded-2xl' : 'mt-0 rounded-b-2xl border-x-0 border-t-white/10'
            }`}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <span className="font-sans text-[12px] font-medium text-gray-400">
                {copy.language}
              </span>
              <button
                type="button"
                id="mobile-lang-toggle-btn"
                onClick={onToggleLanguage}
                aria-label="Switch Language / भाषा बदलें"
                className="lang-toggle-btn lang-toggle-dark inline-flex h-8 items-center gap-1.5 rounded-full bg-white/5 px-3 font-sans text-[12px] font-medium text-gray-300 ring-1 ring-white/10 transition-colors hover:bg-white/10 hover:text-white active:scale-[0.97]"
              >
                <Globe size={13} strokeWidth={1.5} aria-hidden="true" />
                <span className={!isHi ? 'font-semibold text-white' : 'text-white/45'}>
                  EN
                </span>
                <span className="text-white/20">|</span>
                <span className={isHi ? 'font-semibold text-white' : 'text-white/45'}>
                  हिंदी
                </span>
              </button>
            </div>

            <div className="flex flex-col space-y-1">
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-2 py-2 font-sans text-[14px] font-medium text-gray-300 transition-colors hover:bg-white/5 hover:text-white"
              >
                {copy.howItWorks}
              </a>
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-2 py-2 font-sans text-[14px] font-medium text-gray-300 transition-colors hover:bg-white/5 hover:text-white"
              >
                {copy.features}
              </a>
              <a
                href="/legal#privacy-policy"
                id="mobile-nav-privacy-btn"
                onClick={(e) => {
                  if (onOpenPrivacy) {
                    e.preventDefault();
                    handleNavClick(onOpenPrivacy, e);
                  }
                }}
                className="mobile-nav-policy-link rounded-lg px-2 py-2 font-sans text-[14px] font-medium text-gray-300 transition-colors hover:bg-white/5 hover:text-white"
              >
                {copy.privacy}
              </a>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                id="mobile-nav-signin-btn"
                onClick={() => handleNavClick(onSignIn)}
                className={`${
                  isAuthenticated ? 'hidden' : 'inline-flex'
                } h-10 w-full items-center justify-center rounded-full bg-gradient-to-b from-white/[0.14] to-white/[0.05] font-sans text-[14px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] ring-1 ring-white/15 active:scale-[0.98]`}
              >
                {copy.signIn}
              </button>
              <button
                type="button"
                id="mobile-nav-dashboard-btn"
                onClick={() => handleNavClick(onOpenDashboard)}
                className={`${
                  isAuthenticated ? 'inline-flex' : 'hidden'
                } h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#25D366] font-sans text-[14px] font-semibold text-[#050806] active:scale-[0.98]`}
              >
                <LayoutDashboard size={15} strokeWidth={1.8} aria-hidden="true" />
                <span>{copy.dashboard}</span>
              </button>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};

export default LandingHeader;
