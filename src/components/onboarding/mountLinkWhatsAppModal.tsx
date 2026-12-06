import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot, Root } from 'react-dom/client';
import {
  LinkWhatsAppConnectedPayload,
  LinkWhatsAppModal,
} from './LinkWhatsAppModal';

export interface LinkWhatsAppModalOpenOptions {
  userId?: string;
  businessName?: string;
  lang?: 'en' | 'hi';
  onConnected?: (payload: LinkWhatsAppConnectedPayload) => Promise<void> | void;
}

interface LinkModalStoreState {
  isOpen: boolean;
  userId: string;
  businessName: string;
  lang: 'en' | 'hi';
  onConnected?: (payload: LinkWhatsAppConnectedPayload) => Promise<void> | void;
}

interface FlowPilotLinkBridge {
  currentLanguage?: 'en' | 'hi' | string;
  data?: {
    user?: {
      id?: string;
      onboardingCompleted?: boolean;
      onboarding_completed?: boolean;
      onboardingStatus?: string;
      onboarding_status?: string;
      onboardingSkipped?: boolean;
    };
    business?: {
      name?: string;
    };
    whatsapp?: any;
  };
  saveDataLocally?: () => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
  navigateTo?: (path: string) => void;
}

function getBridge(): FlowPilotLinkBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { flowPilotApp?: FlowPilotLinkBridge })
    .flowPilotApp;
}

let storeState: LinkModalStoreState = {
  isOpen: false,
  userId: 'default',
  businessName: 'FlowPilot Business',
  lang: 'en',
};

const listeners = new Set<(state: LinkModalStoreState) => void>();
let linkModalRoot: Root | null = null;
let mountedContainer: HTMLElement | null = null;

function notifyListeners(): void {
  const snapshot = { ...storeState };
  listeners.forEach((listener) => listener(snapshot));
}

export function openFlowPilotLinkWhatsAppModal(
  options?: LinkWhatsAppModalOpenOptions
): void {
  const bridge = getBridge();
  storeState = {
    isOpen: true,
    userId: options?.userId ?? bridge?.data?.user?.id ?? 'default',
    businessName:
      options?.businessName ??
      bridge?.data?.business?.name ??
      'FlowPilot Business',
    lang: options?.lang ?? (bridge?.currentLanguage === 'hi' ? 'hi' : 'en'),
    onConnected: options?.onConnected,
  };
  notifyListeners();
}

export function closeFlowPilotLinkWhatsAppModal(): void {
  if (!storeState.isOpen) return;
  storeState = { ...storeState, isOpen: false };
  notifyListeners();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('flowpilot:link-modal-closed'));
  }
}

const LinkWhatsAppModalHost: React.FC = () => {
  const [state, setState] = useState<LinkModalStoreState>(storeState);
  const onConnectedCallbackRef = useRef(state.onConnected);
  onConnectedCallbackRef.current = state.onConnected;

  useEffect(() => {
    const sync = (next: LinkModalStoreState) => setState(next);
    listeners.add(sync);
    setState({ ...storeState });
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const handleClose = useCallback(() => {
    closeFlowPilotLinkWhatsAppModal();
  }, []);

  const handleConnected = useCallback(async (payload: LinkWhatsAppConnectedPayload) => {
    if (onConnectedCallbackRef.current) {
      await onConnectedCallbackRef.current(payload);
      return;
    }

    const bridge = getBridge();
    if (bridge?.data?.user) {
      bridge.data.user.onboardingCompleted = true;
      bridge.data.user.onboarding_completed = true;
      bridge.data.user.onboardingStatus = 'linked_device_connected';
      bridge.data.user.onboarding_status = 'linked_device_connected';
      bridge.data.user.onboardingSkipped = false;
    }
    if (bridge?.data) {
      bridge.data.whatsapp = {
        ...(bridge.data.whatsapp || {}),
        ...(payload.connection || {}),
        status: 'connected',
      };
      bridge.saveDataLocally?.();
    }

    bridge?.showToast?.(
      'WhatsApp Linked Device connected successfully!',
      'success'
    );

    window.setTimeout(() => {
      closeFlowPilotLinkWhatsAppModal();
      bridge?.navigateTo?.('/dashboard');
    }, 900);
  }, []);

  const handleNotify = useCallback(
    (msg: string, type?: 'success' | 'error' | 'info') => {
      getBridge()?.showToast?.(msg, type);
    },
    []
  );

  return (
    <LinkWhatsAppModal
      isOpen={state.isOpen}
      userId={state.userId}
      businessName={state.businessName}
      lang={state.lang}
      onClose={handleClose}
      onConnected={handleConnected}
      onNotify={handleNotify}
    />
  );
};

export function mountFlowPilotLinkWhatsAppModal(
  container: HTMLElement | null = typeof document !== 'undefined'
    ? document.getElementById('link-whatsapp-modal-root')
    : null
): void {
  if (!container) return;

  if (mountedContainer !== container) {
    if (linkModalRoot) {
      linkModalRoot.unmount();
      linkModalRoot = null;
    }
    linkModalRoot = createRoot(container);
    mountedContainer = container;
  }

  linkModalRoot?.render(<LinkWhatsAppModalHost />);
}

declare global {
  interface Window {
    __openFlowPilotLinkWhatsAppModal?: typeof openFlowPilotLinkWhatsAppModal;
    __closeFlowPilotLinkWhatsAppModal?: typeof closeFlowPilotLinkWhatsAppModal;
    __pendingFlowPilotLinkWhatsAppModal?: LinkWhatsAppModalOpenOptions | null;
  }
}

if (typeof window !== 'undefined') {
  window.__openFlowPilotLinkWhatsAppModal = openFlowPilotLinkWhatsAppModal;
  window.__closeFlowPilotLinkWhatsAppModal = closeFlowPilotLinkWhatsAppModal;

  const tryMount = (): void => {
    const container = document.getElementById('link-whatsapp-modal-root');
    if (container && mountedContainer !== container) {
      mountFlowPilotLinkWhatsAppModal(container);
    }
    const pending = window.__pendingFlowPilotLinkWhatsAppModal;
    if (pending) {
      window.__pendingFlowPilotLinkWhatsAppModal = null;
      openFlowPilotLinkWhatsAppModal(pending);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', tryMount, { once: true });
  } else {
    tryMount();
  }
}
