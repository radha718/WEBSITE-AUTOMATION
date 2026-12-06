import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { ConnectWhatsAppModal } from './ConnectWhatsAppModal';

export interface ConnectWhatsAppModalOpenOptions {
  lang?: 'en' | 'hi';
  onConnectOfficial?: () => Promise<void> | void;
  onConnectLinked?: () => Promise<void> | void;
}

interface ConnectModalStoreState {
  isOpen: boolean;
  lang: 'en' | 'hi';
  onConnectOfficial?: () => Promise<void> | void;
  onConnectLinked?: () => Promise<void> | void;
}

interface FlowPilotConnectBridge {
  currentLanguage?: 'en' | 'hi' | string;
  connectMetaWhatsApp?: () => Promise<void> | void;
  openOnboardingLinkModal?: () => void;
  closeAllModals?: () => void;
}

function getBridge(): FlowPilotConnectBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { flowPilotApp?: FlowPilotConnectBridge })
    .flowPilotApp;
}

let storeState: ConnectModalStoreState = {
  isOpen: false,
  lang: 'en',
};

const listeners = new Set<(state: ConnectModalStoreState) => void>();
let connectModalRoot: Root | null = null;
let mountedContainer: HTMLElement | null = null;

function notifyListeners(): void {
  const snapshot = { ...storeState };
  listeners.forEach((listener) => listener(snapshot));
}

export function openFlowPilotConnectModal(
  options?: ConnectWhatsAppModalOpenOptions
): void {
  const bridge = getBridge();
  storeState = {
    isOpen: true,
    lang: options?.lang ?? (bridge?.currentLanguage === 'hi' ? 'hi' : 'en'),
    onConnectOfficial: options?.onConnectOfficial,
    onConnectLinked: options?.onConnectLinked,
  };
  notifyListeners();
}

export function closeFlowPilotConnectModal(): void {
  if (!storeState.isOpen) return;
  storeState = { ...storeState, isOpen: false };
  notifyListeners();
}

export function setFlowPilotConnectModalLanguage(lang: 'en' | 'hi'): void {
  if (storeState.lang === lang) return;
  storeState = { ...storeState, lang };
  notifyListeners();
}

const ConnectWhatsAppModalHost: React.FC = () => {
  const [state, setState] = useState<ConnectModalStoreState>(storeState);
  const onConnectOfficialRef = useRef(state.onConnectOfficial);
  onConnectOfficialRef.current = state.onConnectOfficial;
  const onConnectLinkedRef = useRef(state.onConnectLinked);
  onConnectLinkedRef.current = state.onConnectLinked;

  useEffect(() => {
    const sync = (next: ConnectModalStoreState) => setState(next);
    listeners.add(sync);
    setState({ ...storeState });
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const handleClose = useCallback(() => {
    closeFlowPilotConnectModal();
  }, []);

  const handleConnectOfficial = useCallback(async () => {
    if (onConnectOfficialRef.current) {
      await onConnectOfficialRef.current();
      return;
    }
    await getBridge()?.connectMetaWhatsApp?.();
  }, []);

  const handleConnectLinked = useCallback(async () => {
    if (onConnectLinkedRef.current) {
      await onConnectLinkedRef.current();
      return;
    }
    closeFlowPilotConnectModal();
    const bridge = getBridge();
    if (bridge?.openOnboardingLinkModal) {
      bridge.openOnboardingLinkModal();
      return;
    }
    window.__openFlowPilotLinkWhatsAppModal?.({
      lang: storeState.lang,
    });
  }, []);

  return (
    <ConnectWhatsAppModal
      isOpen={state.isOpen}
      lang={state.lang}
      onClose={handleClose}
      onConnectOfficial={handleConnectOfficial}
      onConnectLinked={handleConnectLinked}
    />
  );
};

export function mountFlowPilotConnectModal(
  container: HTMLElement | null = typeof document !== 'undefined'
    ? document.getElementById('whatsapp-connect-modal-root')
    : null
): void {
  if (!container) return;

  if (mountedContainer !== container) {
    if (connectModalRoot) {
      connectModalRoot.unmount();
      connectModalRoot = null;
    }
    connectModalRoot = createRoot(container);
    mountedContainer = container;
  }

  connectModalRoot?.render(<ConnectWhatsAppModalHost />);
}

declare global {
  interface Window {
    __openFlowPilotConnectModal?: typeof openFlowPilotConnectModal;
    __closeFlowPilotConnectModal?: typeof closeFlowPilotConnectModal;
    __setFlowPilotConnectModalLang?: typeof setFlowPilotConnectModalLanguage;
    __pendingFlowPilotConnectModal?: ConnectWhatsAppModalOpenOptions | null;
  }
}

if (typeof window !== 'undefined') {
  window.__openFlowPilotConnectModal = openFlowPilotConnectModal;
  window.__closeFlowPilotConnectModal = closeFlowPilotConnectModal;
  window.__setFlowPilotConnectModalLang = setFlowPilotConnectModalLanguage;

  const tryMount = (): void => {
    const container = document.getElementById('whatsapp-connect-modal-root');
    if (container && mountedContainer !== container) {
      mountFlowPilotConnectModal(container);
    }
    const pending = window.__pendingFlowPilotConnectModal;
    if (pending) {
      window.__pendingFlowPilotConnectModal = null;
      openFlowPilotConnectModal(pending);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', tryMount, { once: true });
  } else {
    tryMount();
  }
}
