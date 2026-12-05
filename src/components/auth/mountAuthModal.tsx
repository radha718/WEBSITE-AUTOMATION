import React, { useEffect, useState } from 'react';
import { createRoot, Root } from 'react-dom/client';
import {
  AuthMode,
  AuthSuccessPayload,
  FlowPilotAuthModal,
  LegalSectionHash,
} from './FlowPilotAuthModal';

export interface AuthModalOpenOptions {
  lang?: 'en' | 'hi';
  onNavigateLegal?: (section: LegalSectionHash) => void;
  onAuthSuccess?: (payload: AuthSuccessPayload) => Promise<void> | void;
}

interface AuthModalStoreState {
  isOpen: boolean;
  mode: AuthMode;
  lang: 'en' | 'hi';
  onNavigateLegal?: (section: LegalSectionHash) => void;
  onAuthSuccess?: (payload: AuthSuccessPayload) => Promise<void> | void;
}

interface FlowPilotBridge {
  currentLanguage?: 'en' | 'hi';
  closeModal?: (id: string) => void;
  navigateTo?: (path: string) => void;
  completeAuthentication?: (
    user: any,
    email: string,
    isSignUp: boolean
  ) => Promise<void>;
}

function getBridge(): FlowPilotBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as Window & { flowPilotApp?: FlowPilotBridge }).flowPilotApp;
}

let storeState: AuthModalStoreState = {
  isOpen: false,
  mode: 'signup',
  lang: 'en',
};

const listeners = new Set<(state: AuthModalStoreState) => void>();
let authRoot: Root | null = null;
let mountedAuthContainer: HTMLElement | null = null;

function notifyListeners(): void {
  const snapshot = { ...storeState };
  listeners.forEach((listener) => listener(snapshot));
}

export function openFlowPilotAuthModal(
  mode: AuthMode = 'signin',
  options?: AuthModalOpenOptions
): void {
  const bridge = getBridge();
  storeState = {
    isOpen: true,
    mode,
    lang: options?.lang ?? (bridge?.currentLanguage === 'hi' ? 'hi' : 'en'),
    onNavigateLegal: options?.onNavigateLegal,
    onAuthSuccess: options?.onAuthSuccess,
  };
  notifyListeners();
}

export function closeFlowPilotAuthModal(): void {
  if (!storeState.isOpen) return;
  storeState = { ...storeState, isOpen: false };
  notifyListeners();
}

export function setFlowPilotAuthModalLanguage(lang: 'en' | 'hi'): void {
  if (storeState.lang === lang) return;
  storeState = { ...storeState, lang };
  notifyListeners();
}

const AuthModalHost: React.FC = () => {
  const [state, setState] = useState<AuthModalStoreState>(storeState);

  useEffect(() => {
    const sync = (next: AuthModalStoreState) => setState(next);
    listeners.add(sync);
    setState({ ...storeState });
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const handleClose = () => {
    closeFlowPilotAuthModal();
  };

  const handleNavigateLegal = (section: LegalSectionHash) => {
    if (state.onNavigateLegal) {
      state.onNavigateLegal(section);
      return;
    }
    closeFlowPilotAuthModal();
    getBridge()?.navigateTo?.(`/legal#${section}`);
  };

  const handleAuthSuccess = async (payload: AuthSuccessPayload) => {
    if (state.onAuthSuccess) {
      await state.onAuthSuccess(payload);
      return;
    }
    await getBridge()?.completeAuthentication?.(
      payload.user,
      payload.email,
      payload.isSignUp
    );
  };

  return (
    <FlowPilotAuthModal
      isOpen={state.isOpen}
      mode={state.mode}
      lang={state.lang}
      onClose={handleClose}
      onModeChange={(nextMode) => {
        storeState = { ...storeState, mode: nextMode };
        notifyListeners();
      }}
      onNavigateLegal={handleNavigateLegal}
      onAuthSuccess={handleAuthSuccess}
    />
  );
};

export function mountFlowPilotAuthModal(
  container: HTMLElement | null = typeof document !== 'undefined'
    ? document.getElementById('auth-modal-root')
    : null
): void {
  if (!container) return;

  if (mountedAuthContainer !== container) {
    if (authRoot) {
      authRoot.unmount();
      authRoot = null;
    }
    authRoot = createRoot(container);
    mountedAuthContainer = container;
  }

  authRoot?.render(<AuthModalHost />);
}

declare global {
  interface Window {
    __openFlowPilotAuthModal?: typeof openFlowPilotAuthModal;
    __closeFlowPilotAuthModal?: typeof closeFlowPilotAuthModal;
    __setFlowPilotAuthModalLang?: typeof setFlowPilotAuthModalLanguage;
    __pendingFlowPilotAuthModal?: {
      mode: AuthMode;
      options?: AuthModalOpenOptions;
    } | null;
  }
}

if (typeof window !== 'undefined') {
  window.__openFlowPilotAuthModal = openFlowPilotAuthModal;
  window.__closeFlowPilotAuthModal = closeFlowPilotAuthModal;
  window.__setFlowPilotAuthModalLang = setFlowPilotAuthModalLanguage;

  if (window.__pendingFlowPilotAuthModal) {
    const pending = window.__pendingFlowPilotAuthModal;
    window.__pendingFlowPilotAuthModal = null;
    openFlowPilotAuthModal(pending.mode, pending.options);
  }
}
