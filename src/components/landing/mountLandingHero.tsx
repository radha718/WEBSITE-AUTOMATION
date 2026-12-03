import React from 'react';
import { createRoot, Root } from 'react-dom/client';
import { LandingHeader } from './LandingHeader';
import { WhatsAppHeroSection } from './WhatsAppHeroSection';

let heroRoot: Root | null = null;
let mountedContainer: HTMLElement | null = null;

export interface MountLandingHeroOptions {
  lang: 'en' | 'hi';
  isAuthenticated?: boolean;
  onConnectWhatsApp: () => void;
  onToggleLanguage?: () => void;
  onSignIn?: () => void;
  onOpenDashboard?: () => void;
  onOpenPrivacy?: () => void;
  onNavigateHome?: () => void;
}

class HeroErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: unknown): void {
    console.error('[FlowPilot Hero] Render error:', error);
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export function renderLandingHero(
  container: HTMLElement | null,
  options: MountLandingHeroOptions
): void {
  if (!container) return;

  if (mountedContainer !== container) {
    if (heroRoot) {
      heroRoot.unmount();
      heroRoot = null;
    }
    heroRoot = createRoot(container);
    mountedContainer = container;
  }

  heroRoot?.render(
    <HeroErrorBoundary>
      <LandingHeader
        lang={options.lang}
        isAuthenticated={options.isAuthenticated}
        onToggleLanguage={options.onToggleLanguage}
        onSignIn={options.onSignIn}
        onOpenDashboard={options.onOpenDashboard}
        onOpenPrivacy={options.onOpenPrivacy}
        onNavigateHome={options.onNavigateHome}
      />
      <WhatsAppHeroSection
        lang={options.lang}
        onConnectWhatsApp={options.onConnectWhatsApp}
      />
    </HeroErrorBoundary>
  );
}

declare global {
  interface Window {
    __renderFlowPilotHero?: typeof renderLandingHero;
  }
}

interface FlowPilotAppBridge {
  currentLanguage?: 'en' | 'hi';
  isAuthenticated?: boolean;
  openWhatsAppConnectModal?: () => void;
  toggleLanguage?: () => void;
  openAuthModal?: (mode: 'signin' | 'signup') => void;
  navigateTo?: (path: string) => void;
}

function getAppBridge(): FlowPilotAppBridge | undefined {
  return (window as Window & { flowPilotApp?: FlowPilotAppBridge }).flowPilotApp;
}

function mountLandingHeroFromApp(container: HTMLElement): void {
  const app = getAppBridge();
  renderLandingHero(container, {
    lang: app?.currentLanguage === 'hi' ? 'hi' : 'en',
    isAuthenticated: Boolean(app?.isAuthenticated),
    // Resolve the bridge lazily so clicks still work if app.js finishes booting later.
    onConnectWhatsApp: () => getAppBridge()?.openWhatsAppConnectModal?.(),
    onToggleLanguage: () => getAppBridge()?.toggleLanguage?.(),
    onSignIn: () => getAppBridge()?.openAuthModal?.('signin'),
    onOpenDashboard: () => getAppBridge()?.navigateTo?.('/dashboard'),
    onOpenPrivacy: () => getAppBridge()?.navigateTo?.('/legal#privacy-policy'),
    onNavigateHome: () => getAppBridge()?.navigateTo?.('/'),
  });
}

if (typeof window !== 'undefined') {
  window.__renderFlowPilotHero = renderLandingHero;

  // Hydrate as soon as the marketing layout exists. This runs independently of
  // app.js so a failed/slow app boot can never leave the static fallback stuck.
  const tryMount = (): boolean => {
    const container = document.getElementById('landing-hero-root');
    if (!container || mountedContainer === container) return Boolean(container);
    mountLandingHeroFromApp(container);
    return true;
  };

  const watchForHeroRoot = (): void => {
    if (tryMount()) return;

    let attempts = 0;
    const tick = () => {
      if (tryMount()) return;
      if (attempts++ < 90) {
        window.setTimeout(tick, 100);
      }
    };
    window.setTimeout(tick, 100);
  };

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        if (!tryMount()) watchForHeroRoot();
      },
      { once: true }
    );
  } else if (!tryMount()) {
    watchForHeroRoot();
  }
}
