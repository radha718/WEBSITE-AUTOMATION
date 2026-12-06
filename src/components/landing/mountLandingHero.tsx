import React from 'react';
import { createRoot, Root } from 'react-dom/client';
import { LandingHeader } from './LandingHeader';
import { WhatsAppHeroSection } from './WhatsAppHeroSection';
import { EssentialFeaturesBento } from './EssentialFeaturesBento';
import { HowItWorksPipeline } from './HowItWorksPipeline';
import { mountFlowPilotAuthModal } from '../auth/mountAuthModal';
import { renderFlowPilotOnboarding } from '../onboarding/mountOnboardingStep';
import { mountFlowPilotLinkWhatsAppModal } from '../onboarding/mountLinkWhatsAppModal';
import { mountFlowPilotConnectModal } from '../onboarding/mountConnectWhatsAppModal';

let heroRoot: Root | null = null;
let mountedContainer: HTMLElement | null = null;
let howItWorksRoot: Root | null = null;
let mountedHowItWorksContainer: HTMLElement | null = null;
let featuresRoot: Root | null = null;
let mountedFeaturesContainer: HTMLElement | null = null;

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

export function renderLandingHowItWorks(
  container: HTMLElement | null,
  options?: { lang?: 'en' | 'hi' }
): void {
  if (!container) return;

  if (mountedHowItWorksContainer !== container) {
    if (howItWorksRoot) {
      howItWorksRoot.unmount();
      howItWorksRoot = null;
    }
    howItWorksRoot = createRoot(container);
    mountedHowItWorksContainer = container;
  }

  howItWorksRoot?.render(
    <HeroErrorBoundary>
      <HowItWorksPipeline lang={options?.lang === 'hi' ? 'hi' : 'en'} />
    </HeroErrorBoundary>
  );
}

export function renderLandingFeatures(
  container: HTMLElement | null,
  options?: { lang?: 'en' | 'hi' }
): void {
  if (!container) return;

  if (mountedFeaturesContainer !== container) {
    if (featuresRoot) {
      featuresRoot.unmount();
      featuresRoot = null;
    }
    featuresRoot = createRoot(container);
    mountedFeaturesContainer = container;
  }

  featuresRoot?.render(
    <HeroErrorBoundary>
      <EssentialFeaturesBento lang={options?.lang === 'hi' ? 'hi' : 'en'} />
    </HeroErrorBoundary>
  );
}

declare global {
  interface Window {
    __renderFlowPilotHero?: typeof renderLandingHero;
    __renderFlowPilotHowItWorks?: typeof renderLandingHowItWorks;
    __renderFlowPilotFeatures?: typeof renderLandingFeatures;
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

function mountLandingHowItWorksFromApp(container: HTMLElement): void {
  const app = getAppBridge();
  renderLandingHowItWorks(container, {
    lang: app?.currentLanguage === 'hi' ? 'hi' : 'en',
  });
}

function mountLandingFeaturesFromApp(container: HTMLElement): void {
  const app = getAppBridge();
  renderLandingFeatures(container, {
    lang: app?.currentLanguage === 'hi' ? 'hi' : 'en',
  });
}

if (typeof window !== 'undefined') {
  window.__renderFlowPilotHero = renderLandingHero;
  window.__renderFlowPilotHowItWorks = renderLandingHowItWorks;
  window.__renderFlowPilotFeatures = renderLandingFeatures;

  // Hydrate as soon as the marketing layout exists. This runs independently of
  // app.js so a failed/slow app boot can never leave the static fallback stuck.
  const tryMount = (): boolean => {
    const authModalContainer = document.getElementById('auth-modal-root');
    if (authModalContainer) {
      mountFlowPilotAuthModal(authModalContainer);
    }
    const connectModalContainer = document.getElementById('whatsapp-connect-modal-root');
    if (connectModalContainer) {
      mountFlowPilotConnectModal(connectModalContainer);
    }
    const linkWhatsAppModalContainer = document.getElementById('link-whatsapp-modal-root');
    if (linkWhatsAppModalContainer) {
      mountFlowPilotLinkWhatsAppModal(linkWhatsAppModalContainer);
    }
    const onboardingContainer = document.getElementById('onboarding-step-root');
    if (onboardingContainer) {
      renderFlowPilotOnboarding(onboardingContainer);
    }
    const container = document.getElementById('landing-hero-root');
    const howItWorksContainer = document.getElementById('landing-how-it-works-root');
    const featuresContainer = document.getElementById('landing-features-root');
    if (howItWorksContainer && mountedHowItWorksContainer !== howItWorksContainer) {
      mountLandingHowItWorksFromApp(howItWorksContainer);
    }
    if (featuresContainer && mountedFeaturesContainer !== featuresContainer) {
      mountLandingFeaturesFromApp(featuresContainer);
    }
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
