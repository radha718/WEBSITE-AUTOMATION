import React from 'react';
import { createRoot, Root } from 'react-dom/client';
import {
  WhatsAppOnboardingStep,
  WhatsAppOnboardingStepProps,
} from './WhatsAppOnboardingStep';

export interface MountOnboardingStepOptions
  extends Omit<WhatsAppOnboardingStepProps, 'lang'> {
  lang?: 'en' | 'hi';
}

interface FlowPilotOnboardingBridge {
  currentLanguage?: 'en' | 'hi' | string;
  openOnboardingMetaModal?: () => void;
  openOnboardingLinkModal?: () => void;
  handleOnboardingSkip?: () => void;
  navigateTo?: (path: string) => void;
}

let onboardingRoot: Root | null = null;
let mountedContainer: HTMLElement | null = null;

function getBridge(): FlowPilotOnboardingBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as Window & { flowPilotApp?: FlowPilotOnboardingBridge })
    .flowPilotApp;
}

export function renderFlowPilotOnboarding(
  container: HTMLElement | null,
  options?: MountOnboardingStepOptions
): void {
  if (!container) return;

  if (mountedContainer !== container) {
    if (onboardingRoot) {
      onboardingRoot.unmount();
      onboardingRoot = null;
    }
    onboardingRoot = createRoot(container);
    mountedContainer = container;
  }

  const bridge = getBridge();
  const resolvedLang: 'en' | 'hi' =
    options?.lang ?? (bridge?.currentLanguage === 'hi' ? 'hi' : 'en');

  onboardingRoot?.render(
    <WhatsAppOnboardingStep
      lang={resolvedLang}
      onConnectMeta={
        options?.onConnectMeta ?? (() => getBridge()?.openOnboardingMetaModal?.())
      }
      onLinkWhatsApp={
        options?.onLinkWhatsApp ?? (() => getBridge()?.openOnboardingLinkModal?.())
      }
      onSkip={options?.onSkip ?? (() => getBridge()?.handleOnboardingSkip?.())}
      onNavigateHome={
        options?.onNavigateHome ?? (() => getBridge()?.navigateTo?.('/'))
      }
    />
  );
}

declare global {
  interface Window {
    __renderFlowPilotOnboarding?: typeof renderFlowPilotOnboarding;
  }
}

if (typeof window !== 'undefined') {
  window.__renderFlowPilotOnboarding = renderFlowPilotOnboarding;

  const tryMount = (): void => {
    const container = document.getElementById('onboarding-step-root');
    if (container && mountedContainer !== container) {
      renderFlowPilotOnboarding(container);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', tryMount, { once: true });
  } else {
    tryMount();
  }
}
