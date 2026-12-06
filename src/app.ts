/**
 * FlowPilot AI - Client Application Logic (TypeScript)
 * Minimal, modern SaaS platform for WhatsApp Business automation.
 */

import {
  KnowledgeItem,
  Conversation,
  BusinessProfile,
  UserProfile,
  WhatsAppConnection,
  AutomationSettings,
  TeamMember,
  LeadStatus,
  KbCategory
} from './types';
import { Language, getSavedLanguage, t } from './i18n';
import { legalMarkup } from './legal.js';
import * as kbPage from './knowledgeBase.js';
import { syncWithBackend as refreshDashboard } from './dataSync.js';
import { renderLandingFeatures, renderLandingHero, renderLandingHowItWorks } from './components/landing/mountLandingHero';
import { renderFlowPilotOnboarding } from './components/onboarding/mountOnboardingStep';

// Remove browser state left by the permanently retired test account.
if (typeof window !== 'undefined') {
  try {
    if (localStorage.getItem('flowpilot_user_email') === 'test@sandbox.invalid' ||
        JSON.parse(localStorage.getItem('flowpilot_db') || '{}').user?.id === 'sandbox-test') {
      for (const key of ['flowpilot_auth', 'flowpilot_session', 'flowpilot_user_email', 'flowpilot_db']) localStorage.removeItem(key);
      document.cookie = 'flowpilot_sandbox=; Path=/; Max-Age=0; SameSite=Strict';
    }
  } catch {}
}

export interface AppData {
  business: BusinessProfile;
  user: UserProfile;
  whatsapp: WhatsAppConnection;
  automation: AutomationSettings;
  knowledgeBase: KnowledgeItem[];
  conversations: Conversation[];
  team: TeamMember[];
}

export const KB_SECTIONS_DEF = [
  { key: 'business_info', label: '1. Business Info', fullLabel: 'Business Information', desc: 'Background & general details' },
  { key: 'name_description', label: '2. Name & Description', fullLabel: 'Business Name & Description', desc: 'Brand identity & summary' },
  { key: 'products_services', label: '3. Products & Services', fullLabel: 'Products and Services', desc: 'Offerings & specifications' },
  { key: 'pricing_packages', label: '4. Pricing & Packages', fullLabel: 'Pricing and Packages', desc: 'Fees, rates & payment terms' },
  { key: 'address_location', label: '5. Address & Location', fullLabel: 'Business Address & Location', desc: 'Physical address & directions' },
  { key: 'contact_info', label: '6. Contact Info', fullLabel: 'Contact Information', desc: 'Phone, email & channels' },
  { key: 'working_hours', label: '7. Working Hours', fullLabel: 'Working Hours', desc: 'Opening times & schedule' },
  { key: 'faqs', label: '8. FAQs', fullLabel: 'Frequently Asked Questions (FAQs)', desc: 'Common customer questions' },
  { key: 'customer_support', label: '9. Customer Support', fullLabel: 'Customer Support Information', desc: 'Help & escalation info' },
  { key: 'booking_appointments', label: '10. Booking & Appointments', fullLabel: 'Booking and Appointment Information', desc: 'How to reserve & schedule' },
  { key: 'policies_terms', label: '11. Policies & Terms', fullLabel: 'Policies and Terms', desc: 'Refunds, terms & rules' },
  { key: 'additional_info', label: '12. Additional Info', fullLabel: 'Additional Business Information', desc: 'Custom notes & guidelines' }
];

const DEFAULT_DATA: AppData = {
  business: {
    id: "b101-0001",
    name: "",
    industry: "",
    supportEmail: "",
    supportPhone: "",
    timezone: "UTC",
    businessHours: "",
    currency: "USD"
  },
  user: {
    id: "u101-0001",
    email: "",
    fullName: "",
    role: "owner"
  },
  whatsapp: {
    status: "not_connected",
    provider: "meta_cloud_api",
    phoneNumber: "",
    phoneNumberId: "",
    wabaId: "",
    webhookVerified: false,
    lastConnectedAt: null,
    graphApiVersion: "v21.0"
  },
  automation: {
    autoReplyEnabled: true,
    welcomeMessage: "Hello! Thank you for contacting us. How can we help you today?",
    followupDelayHours: 4,
    followupMessage: "Hi! Just following up to see if you have any questions or if we can help you with anything.",
    confidenceThreshold: 0.75
  },
  knowledgeBase: [],
  conversations: [],
  team: []
};

export class FlowPilotApp {
  public data: AppData;
  public isAuthenticated: boolean;
  public currentView: 'landing' | 'dashboard' | 'policy' | 'onboarding';
  public activeDashTab: string;
  public activeConversationId: string;
  public inboxFilter: 'all' | 'needs_attention' | 'human';
  public kbFilter: 'all' | KbCategory;
  public kbSearchQuery: string;
  public inboxSearchQuery: string;
  private confirmCallback: (() => void) | null;
  public pendingVerificationEmail: string = '';
  public pendingVerificationPurpose: string = 'account_verification';
  public pendingVerificationName: string = '';
  private verifyTimerInterval: any = null;
  private verifyCooldownInterval: any = null;
  public currentLanguage: Language = 'en';
  public marketingLayoutEl: HTMLElement | null = null;
  public dashboardLayoutEl: HTMLElement | null = null;
  public policyLayoutEl: HTMLElement | null = null;
  public onboardingLayoutEl: HTMLElement | null = null;
  public activePolicyTab: 'privacy-policy' | 'terms' | 'data-deletion' = 'privacy-policy';
  public returnUrl: string | null = null;
  public kbLoadState: 'loading' | 'ready' | 'error' = 'loading';
  public aiChatHistory: any[] = [];
  private linkedDevicePollTimer: ReturnType<typeof setInterval> | null = null;
  private isAutoRefreshingQr = false;


  constructor() {
    this.data = this.loadInitialData();
    this.currentLanguage = getSavedLanguage();
    this.isAuthenticated = false;
    this.resolveSession();
    this.currentView = 'landing';
    this.activePolicyTab = 'privacy-policy';
    this.activeDashTab = 'overview';
    this.activeConversationId = 'conv-1';
    this.inboxFilter = 'all';
    this.kbFilter = 'all';
    this.kbSearchQuery = '';
    this.inboxSearchQuery = '';
    this.confirmCallback = null;
    this.pendingVerificationEmail = '';
    this.pendingVerificationPurpose = 'account_verification';
    this.pendingVerificationName = '';
    this.verifyTimerInterval = null;
    this.verifyCooldownInterval = null;

    this.init();
  }

    loadInitialData(): AppData {
    try {
      const stored = localStorage.getItem('flowpilot_db');
      const savedEmail = localStorage.getItem('flowpilot_user_email');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (savedEmail && parsed.user && !parsed.user.email) {
          parsed.user.email = savedEmail;
        }
        return parsed;
      }
    } catch (e) {
      console.warn('Could not read from localStorage', e);
    }
    const fresh = JSON.parse(JSON.stringify(DEFAULT_DATA));
    try {
      const savedEmail = localStorage.getItem('flowpilot_user_email');
      if (savedEmail && fresh.user) {
        fresh.user.email = savedEmail;
      }
    } catch (e) {}
    return fresh;
  }

  saveDataLocally(): void {
    try {
      localStorage.setItem('flowpilot_db', JSON.stringify(this.data));
    } catch (e) {
      console.error('Error saving to localStorage', e);
    }
  }

  async syncWithBackend(): Promise<void> {
    return refreshDashboard.call(this);
  }

  async pollIncomingUpdates(): Promise<void> {
    return refreshDashboard.call(this);
  }

  async init(): Promise<void> {
    this.setupLayouts();
    this.setupEventListeners();
    this.setupRouting();

    // 1. Resolve session from storage first for initial display
    this.resolveSession();
    this.handleRouting();

    // 2. Fetch authoritative database records immediately and update UI
    await this.syncWithBackend();

    // 3. Poll for real-time incoming WhatsApp messages every 3.5 seconds when in dashboard
    setInterval(() => {
      if (this.currentView === 'dashboard') {
        this.pollIncomingUpdates();
      }
    }, 3500);
  }

  setupLayouts(): void {
    const mktTemplate = document.getElementById('public-marketing-layout-template') as HTMLTemplateElement | null;
    const dashTemplate = document.getElementById('authenticated-dashboard-layout-template') as HTMLTemplateElement | null;
    const policyTemplate = document.getElementById('public-policy-layout-template') as HTMLTemplateElement | null;

    if (mktTemplate && mktTemplate.content) {
      this.marketingLayoutEl = (mktTemplate.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
    } else {
      this.marketingLayoutEl = document.getElementById('landing-page-view');
    }

    if (dashTemplate && dashTemplate.content) {
      this.dashboardLayoutEl = (dashTemplate.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
    } else {
      this.dashboardLayoutEl = document.getElementById('dashboard-view');
    }

    if (policyTemplate && policyTemplate.content) {
      policyTemplate.innerHTML = legalMarkup();
      this.policyLayoutEl = (policyTemplate.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
    } else {
      this.policyLayoutEl = document.getElementById('policy-page-view');
    }

    const onboardingTemplate = document.getElementById('onboarding-layout-template') as HTMLTemplateElement | null;
    if (onboardingTemplate && onboardingTemplate.content) {
      this.onboardingLayoutEl = (onboardingTemplate.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
    } else {
      this.onboardingLayoutEl = document.getElementById('onboarding-view');
    }

    if (this.dashboardLayoutEl) {
      this.dashboardLayoutEl.classList.remove('hidden');
    }
  }

  findInLayout(id: string): HTMLElement | null {
    const el = document.getElementById(id);
    if (el) return el;
    if (this.onboardingLayoutEl) {
      const match = this.onboardingLayoutEl.querySelector('#' + id) as HTMLElement | null;
      if (match) return match;
    }
    if (this.marketingLayoutEl) {
      const m = this.marketingLayoutEl.querySelector('#' + id);
      if (m) return m as HTMLElement;
    }
    if (this.dashboardLayoutEl) {
      const d = this.dashboardLayoutEl.querySelector('#' + id);
      if (d) return d as HTMLElement;
    }
    if (this.policyLayoutEl) {
      const p = this.policyLayoutEl.querySelector('#' + id);
      if (p) return p as HTMLElement;
    }
    return null;
  }

  findAllInLayout(selector: string): HTMLElement[] {
    const fromDoc = Array.from(document.querySelectorAll(selector)) as HTMLElement[];
    const fromMkt = this.marketingLayoutEl ? Array.from(this.marketingLayoutEl.querySelectorAll(selector)) as HTMLElement[] : [];
    const fromOnboarding = this.onboardingLayoutEl ? Array.from(this.onboardingLayoutEl.querySelectorAll(selector)) as HTMLElement[] : [];
    const fromDash = this.dashboardLayoutEl ? Array.from(this.dashboardLayoutEl.querySelectorAll(selector)) as HTMLElement[] : [];
    const fromPolicy = this.policyLayoutEl ? Array.from(this.policyLayoutEl.querySelectorAll(selector)) as HTMLElement[] : [];
    const set = new Set([...fromDoc, ...fromMkt, ...fromOnboarding, ...fromDash, ...fromPolicy]);
    return Array.from(set);
  }

  resolveSession(): void {
    try {
      const auth = localStorage.getItem('flowpilot_auth');
      const savedEmail = localStorage.getItem('flowpilot_user_email');
      if (auth === 'true') {
        if (!this.data.user) {
          this.data.user = { id: 'u-' + Date.now(), email: savedEmail || '', fullName: 'Business Owner', role: 'owner', isEmailVerified: true };
        } else if (savedEmail && !this.data.user.email) {
          this.data.user.email = savedEmail;
          this.data.user.isEmailVerified = true;
        }
        if (this.data.user.role !== 'viewer') {
          this.isAuthenticated = true;
          return;
        }
      }
      this.isAuthenticated = false;
    } catch (e) {
      this.isAuthenticated = false;
    }
  }

  validateInternalReturnUrl(url: string | null | undefined): string | null {
    if (!url || typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
      return trimmed;
    }
    return null;
  }

  setupRouting(): void {
    window.addEventListener('popstate', () => this.handleRouting());
    window.addEventListener('hashchange', () => this.handleRouting());
  }

  navigateTo(path: string, replace: boolean = false): void {
    if (replace) {
      window.history.replaceState(null, '', path);
    } else {
      window.history.pushState(null, '', path);
    }
    this.handleRouting();
  }

  getDashboardTabFromUrl(): string {
    const hash = window.location.hash.toLowerCase().replace('#dash-', '').replace('#', '');
    const validTabs = ['overview', 'inbox', 'ai-assistant', 'knowledge-base', 'automation', 'settings', 'diagnostics'];
    if (validTabs.includes(hash)) return hash;

    try {
      const searchParams = new URLSearchParams(window.location.search);
      const tabParam = searchParams.get('tab');
      if (tabParam && validTabs.includes(tabParam)) return tabParam;
    } catch (e) {}

    const pathParts = window.location.pathname.split('/').filter(Boolean);
    if (pathParts.length >= 2 && pathParts[0] === 'dashboard') {
      const sub = pathParts[1].toLowerCase();
      if (validTabs.includes(sub)) return sub;
    }

    return 'overview';
  }

  handleRouting(): void {
    const rawPath = window.location.pathname.toLowerCase();
    const pathname = rawPath.replace(/\/+$/, '') || '/';

    const legacyLegal = {
      '/privacy-policy': 'privacy-policy', '/privacy': 'privacy-policy', '/privacy-policy.html': 'privacy-policy',
      '/terms': 'terms-of-service', '/terms-of-service': 'terms-of-service', '/terms.html': 'terms-of-service',
      '/data-deletion': 'data-deletion', '/deletion': 'data-deletion', '/data-deletion.html': 'data-deletion',
    };
    if (legacyLegal[pathname]) {
      window.history.replaceState(null, '', `/legal${window.location.search}#${legacyLegal[pathname]}`);
    }
    if (pathname === '/legal' || legacyLegal[pathname]) {
      this.mountPolicyLayout('privacy-policy');
      const section = window.location.hash.slice(1);
      const target = ['privacy-policy', 'terms-of-service', 'data-deletion'].includes(section)
        ? this.policyLayoutEl?.querySelector('#' + section) : null;
      target?.scrollIntoView({ behavior: 'instant' });
      return;
    }

    if (pathname === '/onboarding') {
      if (!this.isAuthenticated) {
        this.returnUrl = '/onboarding';
        window.history.replaceState(null, '', '/');
        this.mountMarketingLayout();
        this.openAuthModal('signin');
        return;
      }
      this.mountOnboardingLayout();
      return;
    }

    if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
      if (!this.isAuthenticated) {
        const requested = pathname + window.location.search + window.location.hash;
        this.returnUrl = this.validateInternalReturnUrl(requested) || '/dashboard';
        window.history.replaceState(null, '', '/');
        this.mountMarketingLayout();
        this.openAuthModal('signin');
        return;
      }

      if (this.isOnboardingRequired()) {
        this.mountOnboardingLayout();
        return;
      }

      const targetTab = this.getDashboardTabFromUrl();
      this.mountDashboardLayout(targetTab);
      return;
    }

    // Default: public marketing landing page
    this.mountMarketingLayout();

    if (window.location.hash && window.location.hash.length > 1) {
      const target = document.querySelector(window.location.hash);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }

  mountMarketingLayout(): void {
    const appRoot = document.getElementById('app-root');
    if (!appRoot || !this.marketingLayoutEl) return;

    this.currentView = 'landing';
    if (appRoot.firstElementChild !== this.marketingLayoutEl) {
      appRoot.replaceChildren(this.marketingLayoutEl);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    this.updateMarketingNavAuthUI();
    this.mountLandingHeroReact();
    this.applyLanguage(this.currentLanguage);
  }

  mountLandingHeroReact(): void {
    const heroRoot = this.findInLayout('landing-hero-root');
    if (heroRoot) {
      renderLandingHero(heroRoot, {
        lang: this.currentLanguage,
        isAuthenticated: Boolean(this.isAuthenticated),
        onConnectWhatsApp: () => this.openWhatsAppConnectModal(),
        onToggleLanguage: () => this.toggleLanguage(),
        onSignIn: () => this.openAuthModal('signin'),
        onOpenDashboard: () => this.navigateTo('/dashboard'),
        onOpenPrivacy: () => this.navigateTo('/legal#privacy-policy'),
        onNavigateHome: () => this.navigateTo('/'),
      });
    }

    const howItWorksRoot = this.findInLayout('landing-how-it-works-root');
    if (howItWorksRoot) {
      renderLandingHowItWorks(howItWorksRoot, {
        lang: this.currentLanguage,
      });
    }

    const featuresRoot = this.findInLayout('landing-features-root');
    if (featuresRoot) {
      renderLandingFeatures(featuresRoot, {
        lang: this.currentLanguage,
      });
    }
  }

  mountPolicyLayout(policyType: 'privacy-policy' | 'terms' | 'data-deletion'): void {
    const appRoot = document.getElementById('app-root');
    if (!appRoot || !this.policyLayoutEl) return;

    this.currentView = 'policy';
    this.activePolicyTab = policyType;

    if (appRoot.firstElementChild !== this.policyLayoutEl) {
      appRoot.replaceChildren(this.policyLayoutEl);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    this.switchPolicyTab(policyType);
    this.updatePolicyNavAuthUI();
    this.applyLanguage(this.currentLanguage);
    document.title = t('legal_title', this.currentLanguage) + ' — FlowPilot AI';
  }

  switchPolicyTab(policyType: 'privacy-policy' | 'terms' | 'data-deletion'): void {
    const query = new URLSearchParams(window.location.search);
    const code = query.get('id') || query.get('code');
    if (code) {
      const input = this.findInLayout('spa-deletion-code-input') as HTMLInputElement | null;
      if (input) input.value = code;
      this.checkSpaDeletionStatus(code);
    }
  }

  updatePolicyNavAuthUI(): void {
    const signinBtn = this.findInLayout('policy-header-signin-btn');
    const dashBtn = this.findInLayout('policy-header-dash-btn');

    if (this.isAuthenticated) {
      signinBtn?.classList.add('hidden');
      dashBtn?.classList.remove('hidden');
    } else {
      signinBtn?.classList.remove('hidden');
      dashBtn?.classList.add('hidden');
    }
  }

  async checkSpaDeletionStatus(codeParam?: string): Promise<void> {
    const codeInput = this.findInLayout('spa-deletion-code-input') as HTMLInputElement | null;
    const targetCode = (codeParam || codeInput?.value || '').trim();
    const resultBox = this.findInLayout('spa-deletion-status-result');
    if (!targetCode || !resultBox) return;

    resultBox.className = 'rounded-xl border p-4 text-xs bg-slate-50 border-slate-200 text-slate-600 block';
    resultBox.textContent = t('legal_loading', this.currentLanguage);

    try {
      const res = await fetch('/api/data-deletion/status?code=' + encodeURIComponent(targetCode));
      const data = await res.json();

      if (res.ok && data.success && data.record) {
        const r = data.record;
        resultBox.className = 'rounded-xl border p-4 text-xs bg-emerald-50 border-emerald-200 text-emerald-900 block space-y-2';
        const locale = this.currentLanguage === 'hi' ? 'hi-IN' : 'en-US';
        resultBox.textContent = [
          t('legal_record', this.currentLanguage), r.confirmationCode,
          t(r.status === 'completed' ? 'legal_completed' : 'legal_pending', this.currentLanguage),
          new Date(r.requestedAt).toLocaleString(locale),
          r.completedAt ? new Date(r.completedAt).toLocaleString(locale) : '—',
          t('legal_tracking', this.currentLanguage)
        ].join(' · ');
      } else {
        resultBox.className = 'rounded-xl border p-4 text-xs bg-amber-50 border-amber-200 text-amber-900 block';
        resultBox.textContent = t('legal_error', this.currentLanguage);
      }
    } catch (err: any) {
      resultBox.className = 'rounded-xl border p-4 text-xs bg-red-50 border-red-200 text-red-700 block';
      resultBox.textContent = t('legal_error', this.currentLanguage);
    }
  }

  async handleSpaDeletionRequest(): Promise<void> {
    const idInput = this.findInLayout('spa-req-identifier-input') as HTMLInputElement | null;
    const typeSelect = this.findInLayout('spa-req-type-select') as HTMLSelectElement | null;
    const reasonInput = this.findInLayout('spa-req-reason-input') as HTMLInputElement | null;
    const alertBox = this.findInLayout('spa-deletion-form-alert');
    const submitBtn = this.findInLayout('spa-submit-deletion-request-btn') as HTMLButtonElement | null;
    const codeInput = this.findInLayout('spa-deletion-code-input') as HTMLInputElement | null;

    if (!idInput || !idInput.value.trim() || !alertBox) return;

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = t('legal_processing', this.currentLanguage);
    }

    try {
      const res = await fetch('/api/data-deletion/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: idInput.value.trim(),
          requestType: typeSelect ? typeSelect.value : 'customer_conversation_purge',
          reason: reasonInput ? reasonInput.value.trim() : ''
        })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        alertBox.className = 'p-3 rounded-lg text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 block space-y-1.5';
        alertBox.textContent = t('legal_done', this.currentLanguage) + ' ' + data.confirmationCode;
        if (codeInput) {
          codeInput.value = data.confirmationCode;
          this.checkSpaDeletionStatus(data.confirmationCode);
        }
        idInput.value = '';
        if (reasonInput) reasonInput.value = '';
      } else {
        alertBox.className = 'p-3 rounded-lg text-xs bg-red-50 border border-red-200 text-red-700 block';
        alertBox.textContent = t('legal_error', this.currentLanguage);
      }
    } catch (err: any) {
      alertBox.className = 'p-3 rounded-lg text-xs bg-red-50 border border-red-200 text-red-700 block';
      alertBox.textContent = t('legal_error', this.currentLanguage);
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = t('legal_submit', this.currentLanguage);
      }
    }
  }

  handleAccountDataWipe(): void {
    this.showConfirmation(
      'Delete Account & All Data?',
      'This will permanently purge all customer conversations, knowledge base articles, and disconnect WhatsApp credentials. This action cannot be undone.',
      async () => {
        try {
          const res = await fetch('/api/account/delete-data', { method: 'POST' });
          const data = await res.json();
          if (res.ok && data.success) {
            this.showToast('All account data and WhatsApp connections have been permanently erased.', 'info');
            this.isAuthenticated = false;
            try {
              localStorage.removeItem('flowpilot_auth');
              localStorage.removeItem('flowpilot_session');
            } catch (e) {}
            this.data.conversations = [];
            this.data.knowledgeBase = [];
            this.data.whatsapp.status = 'not_connected';
            this.saveDataLocally();
            this.navigateTo(`/legal?id=${data.confirmationCode}#data-deletion`);
          } else {
            this.showToast(data.message || 'Failed to wipe account data', 'error');
          }
        } catch (err: any) {
          this.showToast('Network error: ' + err.message, 'error');
        }
      }
    );
  }

  mountOnboardingLayout(): void {
    const appRoot = document.getElementById('app-root');
    if (!appRoot) return;

    if (!this.onboardingLayoutEl) {
      const tpl = document.getElementById('onboarding-layout-template') as HTMLTemplateElement | null;
      if (tpl && tpl.content) {
        this.onboardingLayoutEl = (tpl.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
      } else {
        this.mountDashboardLayout();
        return;
      }
    }

    this.currentView = 'onboarding';

    if (appRoot.firstElementChild !== this.onboardingLayoutEl) {
      appRoot.replaceChildren(this.onboardingLayoutEl);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    this.onboardingLayoutEl.querySelector('#onboarding-opt-meta-btn')?.addEventListener('click', () => this.openOnboardingMetaModal());
    this.onboardingLayoutEl.querySelector('#onboarding-opt-link-btn')?.addEventListener('click', () => this.openOnboardingLinkModal());
    this.onboardingLayoutEl.querySelector('#onboarding-skip-btn')?.addEventListener('click', () => this.handleOnboardingSkip());
    this.onboardingLayoutEl.querySelector('#onboarding-logo-link')?.addEventListener('click', (event) => {
      event.preventDefault();
      this.navigateTo('/');
    });

    this.mountOnboardingReact();
    this.applyLanguage(this.currentLanguage);
  }

  mountOnboardingReact(): void {
    const onboardingRoot = this.findInLayout('onboarding-step-root');
    if (onboardingRoot) {
      renderFlowPilotOnboarding(onboardingRoot, {
        lang: (this.currentLanguage === 'hi' ? 'hi' : 'en') as 'en' | 'hi',
        onConnectMeta: () => this.openOnboardingMetaModal(),
        onLinkWhatsApp: () => this.openOnboardingLinkModal(),
        onSkip: () => this.handleOnboardingSkip(),
        onNavigateHome: () => this.navigateTo('/'),
      });
    }
  }

  mountDashboardLayout(tabName?: string): void {
    const appRoot = document.getElementById('app-root');
    if (!appRoot || !this.dashboardLayoutEl) return;

    const tab = tabName || this.getDashboardTabFromUrl();
    this.currentView = 'dashboard';
    this.activeDashTab = tab;

    if (appRoot.firstElementChild !== this.dashboardLayoutEl) {
      appRoot.replaceChildren(this.dashboardLayoutEl);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    this.switchDashboardTab(tab);
    this.renderAll();
    this.applyLanguage(this.currentLanguage);
  }

  updateMarketingNavAuthUI(): void {
    const signinBtn = this.findInLayout('nav-signin-btn');
    const dashBtn = this.findInLayout('nav-dashboard-btn');
    const mobileSigninBtn = this.findInLayout('mobile-nav-signin-btn');
    const mobileDashBtn = this.findInLayout('mobile-nav-dashboard-btn');

    if (this.isAuthenticated) {
      signinBtn?.classList.add('hidden');
      dashBtn?.classList.remove('hidden');
      mobileSigninBtn?.classList.add('hidden');
      mobileDashBtn?.classList.remove('hidden');
    } else {
      signinBtn?.classList.remove('hidden');
      dashBtn?.classList.add('hidden');
      mobileSigninBtn?.classList.remove('hidden');
      mobileDashBtn?.classList.add('hidden');
    }

    if (this.currentView === 'landing') {
      this.mountLandingHeroReact();
    } else if (this.currentView === 'onboarding') {
      this.mountOnboardingReact();
    }
  }

  showLanding(): void {
    this.navigateTo('/');
  }

  showDashboard(tab: string = 'overview'): void {
    const target = tab && tab !== 'overview' ? `/dashboard#${tab}` : '/dashboard';
    this.navigateTo(target);
  }

  setLanguage(lang: Language): void {
    this.currentLanguage = lang;
    try {
      localStorage.setItem('flowpilot_lang', lang);
    } catch (e) {}
    this.applyLanguage(lang);
    this.updateLanguageToggleUI();
    this.renderAll();
    this.showToast(lang === 'hi' ? 'भाषा बदलकर हिंदी कर दी गई है।' : 'Language changed to English.', 'info');
  }

  toggleLanguage(): void {
    const nextLang = this.currentLanguage === 'en' ? 'hi' : 'en';
    this.setLanguage(nextLang);
  }

  updateLanguageToggleUI(): void {
    const isHi = this.currentLanguage === 'hi';
    this.findAllInLayout('.lang-toggle-btn').forEach(btn => {
      const enEl = btn.querySelector('.lang-text-en');
      const hiEl = btn.querySelector('.lang-text-hi');
      const isDarkHeader = btn.classList.contains('lang-toggle-dark');
      if (enEl && hiEl) {
        if (isDarkHeader) {
          if (isHi) {
            enEl.className = 'lang-text-en text-white/50 font-normal';
            hiEl.className = 'lang-text-hi font-semibold text-[#4ADE80]';
          } else {
            enEl.className = 'lang-text-en font-semibold text-[#4ADE80]';
            hiEl.className = 'lang-text-hi text-white/50 font-normal';
          }
        } else if (isHi) {
          enEl.className = 'lang-text-en text-slate-500 font-normal';
          hiEl.className = 'lang-text-hi font-bold text-sky-600';
        } else {
          enEl.className = 'lang-text-en font-bold text-sky-600';
          hiEl.className = 'lang-text-hi text-slate-500 font-normal';
        }
      }
    });
  }

  applyLanguage(lang: Language): void {
    this.currentLanguage = lang;
    document.documentElement.lang = lang;
    if (this.currentView === 'policy') document.title = t('legal_title', lang) + ' — FlowPilot AI';
    this.updateLanguageToggleUI();
    if (typeof window !== 'undefined' && typeof (window as any).__setFlowPilotAuthModalLang === 'function') {
      (window as any).__setFlowPilotAuthModalLang(lang === 'hi' ? 'hi' : 'en');
    }
    if (typeof window !== 'undefined' && typeof (window as any).__setFlowPilotConnectModalLang === 'function') {
      (window as any).__setFlowPilotConnectModalLang(lang === 'hi' ? 'hi' : 'en');
    }
    if (this.currentView === 'landing') {
      this.mountLandingHeroReact();
    } else if (this.currentView === 'onboarding') {
      this.mountOnboardingReact();
    }

    this.findAllInLayout('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) {
        el.textContent = t(key, lang);
      }
    });

    this.findAllInLayout('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) {
        (el as HTMLInputElement).placeholder = t(key, lang);
      }
    });

    const activeTab = this.activeDashTab;
    const titleEl = this.findInLayout('dash-current-section-title');
    if (titleEl) {
      const tabKeyMap: Record<string, string> = {
        'overview': 'dash_overview',
        'inbox': 'dash_inbox',
        'ai-assistant': 'dash_ai',
        'knowledge-base': 'dash_kb',
        'automation': 'dash_automation',
        'settings': 'dash_settings',
      };
      const key = tabKeyMap[activeTab] || `dash_${activeTab}`;
      const translated = t(key, lang);
      if (translated && translated !== key) {
        titleEl.textContent = translated;
      }
    }
  }

  switchDashboardTab(tabName: string): void {
    this.activeDashTab = tabName;

    this.findAllInLayout('.dash-nav-btn').forEach(btn => {
      const target = btn.getAttribute('data-dash-tab');
      if (target === tabName) {
        btn.classList.add('bg-slate-100', 'text-slate-900', 'font-semibold');
        btn.classList.remove('text-slate-600');
      } else {
        btn.classList.remove('bg-slate-100', 'text-slate-900', 'font-semibold');
        btn.classList.add('text-slate-600');
      }
    });

    this.findAllInLayout('.dash-section').forEach(sec => {
      sec.classList.add('hidden');
    });
    let targetSection = this.findInLayout(`section-${tabName}`);
    if (!targetSection) {
      targetSection = this.findInLayout('section-overview');
    }
    if (targetSection) {
      targetSection.classList.remove('hidden');
    }

    const titleMap: Record<string, string> = {
      'overview': 'Overview',
      'inbox': 'Customer Inbox',
      'ai-assistant': 'AI Assistant',
      'knowledge-base': 'Knowledge Base',
      'automation': 'Automation Settings',
      'settings': 'Settings',
      'diagnostics': 'Live Diagnostics'
    };
    const titleEl = this.findInLayout('dash-current-section-title');
    if (titleEl) {
      const tabKeyMap: Record<string, string> = {
        'overview': 'dash_overview',
        'inbox': 'dash_inbox',
        'ai-assistant': 'dash_ai',
        'knowledge-base': 'dash_kb',
        'automation': 'dash_automation',
        'settings': 'dash_settings',
      };
      const key = tabKeyMap[tabName];
      const translated = key ? t(key, this.currentLanguage) : null;
      titleEl.textContent = translated || titleMap[tabName] || 'Dashboard';
    }

    this.renderCurrentTab();
  }

  renderCurrentTab(): void {
    switch (this.activeDashTab) {
      case 'overview':
        this.renderOverview();
        break;
      case 'inbox':
        this.renderInbox();
        break;
      case 'ai-assistant':
        this.renderAiAssistant();
        break;
      case 'knowledge-base':
        this.renderKnowledgeBase();
        break;
      case 'automation':
        this.renderAutomation();
        break;
      case 'settings':
        this.renderSettings();
        break;
    }
  }

  renderAll(): void {
    if (this.currentView === 'dashboard') {
      this.updateWhatsAppUI();
      this.renderOverview();
      this.renderInbox();
      this.renderKnowledgeBase();
      this.renderAutomation();
      this.renderSettings();
      this.renderCurrentTab();
    } else {
      this.updateMarketingNavAuthUI();
    }
  }

  updateWhatsAppUI(): void {
    const wa: any = this.data.whatsapp || {};
    const isLinkedDevice = (wa.connectionType || wa.connection_type || wa.provider) === 'baileys_linked_device';
    const isMeta = !isLinkedDevice && (wa.connectionType || wa.connection_type || 'meta_cloud_api') === 'meta_cloud_api';
    const isLink = (wa.connectionType || wa.connection_type) === 'whatsapp_sharing_link';
    const isConnected = wa.status === 'connected' || wa.connectionStatus === 'connected' || wa.connectionStatus === 'whatsapp_sharing_setup_completed';
    const phone = wa.phoneNumber || wa.phone_number || '';
    const isHi = this.currentLanguage === 'hi';

    const topPill = document.getElementById('dash-top-wa-pill');
    if (topPill) {
      if (isConnected) {
        if (isLinkedDevice) {
          topPill.className = 'hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200';
          topPill.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500"></span><span>${isHi ? 'डिवाइस लिंक्ड' : 'Device Linked'}</span>`;
        } else if (isLink) {
          topPill.className = 'hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-teal-50 text-teal-800 border border-teal-200';
          topPill.innerHTML = `<span class="w-2 h-2 rounded-full bg-teal-500"></span><span>${isHi ? 'व्हाट्सएप लिंक्ड' : 'WhatsApp Linked'}</span>`;
        } else {
          topPill.className = 'hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200';
          topPill.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500"></span><span>${isHi ? 'व्हाट्सएप चालू है' : 'WhatsApp Live'}</span>`;
        }
      } else {
        topPill.className = 'hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200';
        topPill.innerHTML = `<span class="w-2 h-2 rounded-full bg-slate-400"></span><span>${isHi ? 'कनेक्ट नहीं है' : 'Not Connected'}</span>`;
      }
    }

    const cardTag = document.getElementById('dash-wa-status-tag');
    const cardDesc = document.getElementById('dash-wa-status-desc');
    const cardActionBtn = document.getElementById('dash-wa-action-btn');
    const cardIconBox = document.getElementById('dash-wa-icon-box');

    if (cardTag && cardDesc && cardActionBtn) {
      if (isConnected) {
        cardTag.className = 'hidden';
        if (isLinkedDevice) {
          cardTag.textContent = isHi ? 'कनेक्टेड (लिंक्ड डिवाइस)' : 'Connected (Linked Device)';
          cardDesc.textContent = isHi ? 'कनेक्टेड' : 'Connected';
        } else if (isLink) {
          cardTag.textContent = isHi ? 'लिंक्ड (शेयरिंग)' : 'Linked (WhatsApp Sharing)';
          cardDesc.textContent = isHi ? 'कनेक्टेड' : 'Connected';
        } else {
          cardTag.textContent = isHi ? 'कनेक्टेड (मेटा)' : 'Connected (Meta)';
          cardDesc.textContent = isHi ? 'कनेक्टेड' : 'Connected';
        }
        cardActionBtn.textContent = isHi ? 'कनेक्शन प्रबंधित करें' : 'Manage Connection';
        cardActionBtn.className = 'btn-secondary text-xs sm:text-sm py-2 px-4 whitespace-nowrap';
        if (cardIconBox) {
          cardIconBox.className = 'w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0';
        }
      } else {
        cardTag.className = 'hidden';
        cardTag.textContent = isHi ? 'कनेक्ट नहीं है' : 'Not Connected';
        cardDesc.textContent = isHi ? 'कनेक्ट नहीं है' : 'Not connected';
        cardActionBtn.textContent = isHi ? 'व्हाट्सएप कनेक्ट करें' : 'Connect WhatsApp';
        cardActionBtn.className = 'btn-primary text-xs sm:text-sm py-2 px-4 whitespace-nowrap';
        if (cardIconBox) {
          cardIconBox.className = 'w-2 h-2 rounded-full bg-slate-400 flex-shrink-0';
        }
      }
    }

    const settingsBadge = document.getElementById('settings-wa-status-badge');
    const settingsPhone = document.getElementById('settings-wa-phone');
    const settingsConnectBtn = document.getElementById('settings-connect-wa-btn');
    const settingsDisconnectBtn = document.getElementById('settings-disconnect-wa-btn');

    if (settingsBadge && settingsPhone) {
      if (isConnected) {
        settingsBadge.className = 'badge badge-converted';
        settingsBadge.textContent = isLinkedDevice
          ? (isHi ? 'कनेक्टेड (लिंक्ड डिवाइस)' : 'Connected (Linked Device)')
          : isLink
          ? (isHi ? 'कनेक्टेड (व्हाट्सएप शेयरिंग)' : 'Connected (Linked WhatsApp Sharing)')
          : (isHi ? 'कनेक्टेड (मेटा क्लाउड एपीआई)' : 'Connected (Meta Cloud API)');
        settingsPhone.textContent = phone;
        if (settingsConnectBtn) settingsConnectBtn.classList.add('hidden');
        if (settingsDisconnectBtn) settingsDisconnectBtn.classList.remove('hidden');
      } else {
        settingsBadge.className = 'badge badge-new';
        settingsBadge.textContent = isHi ? 'कनेक्ट नहीं है' : 'Not Connected';
        settingsPhone.textContent = isHi ? 'कोई नंबर नहीं' : 'None linked';
        if (settingsConnectBtn) settingsConnectBtn.classList.remove('hidden');
        if (settingsDisconnectBtn) settingsDisconnectBtn.classList.add('hidden');
      }
    }
  }

  renderOverview(): void {
    const isHi = this.currentLanguage === 'hi';
    const conversations = this.data.conversations || [];
    const setText = (id: string, value: string | number) => {
      const element = document.getElementById(id);
      if (element) element.textContent = String(value);
    };
    const newCount = conversations.filter(c => c.status === 'new').length;
    const attentionCount = conversations.filter(c => c.needsAttention).length;
    setText('overview-owner-name', this.data.user?.fullName ? `, ${this.data.user.fullName.split(' ')[0]}` : '!');
    setText('overview-business-name', this.data.business?.name || 'Your business');
    setText('metric-new-enquiries', newCount);
    setText('metric-attention-leads', attentionCount);
    setText('metric-automation-status', this.data.automation?.autoReplyEnabled ? (isHi ? 'सक्रिय' : 'Active') : (isHi ? 'रुका हुआ' : 'Paused'));
    const container = document.getElementById('overview-recent-convs-tbody');
    if (!container) return;
    if (!conversations.length) {
      container.innerHTML = `<p class="py-6 text-center text-sm text-slate-500">${isHi ? 'अभी तक कोई बातचीत नहीं।' : 'No conversations recorded yet.'}</p>`;
      return;
    }
    container.innerHTML = conversations.slice(0, 5).map((conv: any) => `
      <button type="button" class="w-full py-3 text-left hover:bg-slate-50" data-open-conv-id="${this.escapeHtml(conv.id)}">
        <span class="flex items-center justify-between gap-3"><strong class="text-sm text-slate-900">${this.escapeHtml(conv.contactName)}</strong><span class="text-xs text-slate-500">${this.escapeHtml(conv.lastMessageTime || '')}</span></span>
        <span class="block text-xs text-slate-500 mt-1 truncate">${this.escapeHtml(conv.lastMessagePreview || '')}</span>
      </button>`).join('');
    container.querySelectorAll('[data-open-conv-id]').forEach(row => row.addEventListener('click', () => {
      this.activeConversationId = row.getAttribute('data-open-conv-id') || '';
      this.showDashboard('inbox');
    }));
  }


  renderInbox(): void {
    let filtered = [...this.data.conversations];
    if (this.inboxFilter === 'needs_attention') {
      filtered = filtered.filter(c => c.needsAttention);
    } else if (this.inboxFilter === 'human') {
      filtered = filtered.filter(c => c.isHumanAssigned);
    }

    if (this.inboxSearchQuery.trim()) {
      const q = this.inboxSearchQuery.toLowerCase();
      filtered = filtered.filter(c =>
        c.contactName.toLowerCase().includes(q) ||
        c.phoneNumber.includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
      );
    }

    const badgeEl = document.getElementById('dash-nav-inbox-badge');
    const attnCount = this.data.conversations.filter(c => c.needsAttention).length;
    if (badgeEl) badgeEl.textContent = String(attnCount);

    const listContainer = document.getElementById('inbox-conversations-list');
    if (!listContainer) return;

    if (!filtered.length) {
      listContainer.innerHTML = `
        <div class="p-8 text-center text-xs text-slate-400">
          No conversations matching filter.
        </div>
      `;
    } else {
      listContainer.innerHTML = filtered.map(c => {
        const isSelected = c.id === this.activeConversationId;
        const statusBadge = this.getStatusBadgeHtml(c.status);
        const activeClasses = isSelected
          ? 'bg-sky-50/70 ring-1 ring-inset ring-sky-200'
          : 'hover:bg-slate-50';

        const initial = c.contactName.split(' ').map(n => n[0]).join('').substring(0, 2);
        const formattedPhone = this.displayPhoneNumber(c.phoneNumber);

        return `
          <div class="p-3 cursor-pointer transition-colors ${activeClasses}" data-select-conv="${c.id}">
            <div class="flex items-start justify-between gap-2 mb-1">
              <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                  ${initial}
                </div>
                <div class="min-w-0">
                  <div class="font-bold text-xs text-slate-900 truncate">${this.escapeHtml(c.contactName)}</div>
                  <div class="text-[11px] font-mono text-slate-500 truncate flex items-center gap-1 mt-0.5">
                    <svg class="w-2.5 h-2.5 text-slate-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                    <span>${this.escapeHtml(formattedPhone)}</span>
                  </div>
                </div>
              </div>
              <span class="text-[10px] text-slate-400 flex-shrink-0">${this.escapeHtml(c.lastMessageTime)}</span>
            </div>
            <p class="text-xs text-slate-500 truncate mb-1.5 pl-10.5">${this.escapeHtml(c.lastMessagePreview)}</p>
            <div class="flex items-center justify-between pl-10.5">
              ${statusBadge}
              ${c.isHumanAssigned
                ? '<span class="text-[10px] text-slate-600 font-medium">Assigned to Human</span>'
                : '<span class="text-[10px] text-sky-700 font-medium">AI Active</span>'}
            </div>
          </div>
        `;
      }).join('');

      listContainer.querySelectorAll('[data-select-conv]').forEach(item => {
        item.addEventListener('click', () => {
          const id = item.getAttribute('data-select-conv');
          if (id) {
            this.activeConversationId = id;
            this.renderInbox();
          }
        });
      });
    }

    const activeConv = this.data.conversations.find(c => c.id === this.activeConversationId) || this.data.conversations[0];
    if (!activeConv) {
      const header = document.getElementById('inbox-chat-header');
      if (header) header.classList.add('hidden');
      const messagesContainer = document.getElementById('inbox-messages-container');
      if (messagesContainer) {
        messagesContainer.innerHTML = `
          <div class="h-full flex flex-col items-center justify-center p-8 text-center text-slate-400">
            <svg class="w-12 h-12 text-slate-300 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <p class="text-sm font-medium text-slate-600 mb-1">No conversations recorded</p>
            <p class="text-xs text-slate-400 max-w-xs">New inbound WhatsApp enquiries will appear here automatically.</p>
          </div>
        `;
      }
      const replyBox = document.getElementById('inbox-reply-form')?.parentElement;
      if (replyBox) replyBox.classList.add('hidden');
      return;
    }

    const header = document.getElementById('inbox-chat-header');
    if (header) header.classList.remove('hidden');
    const replyBox = document.getElementById('inbox-reply-form')?.parentElement;
    if (replyBox) replyBox.classList.remove('hidden');

    this.activeConversationId = activeConv.id;

    const nameEl = document.getElementById('inbox-active-name');
    const phoneEl = document.getElementById('inbox-active-phone');
    const copyBtn = document.getElementById('inbox-copy-phone-btn');
    const badgeElThread = document.getElementById('inbox-active-status-badge');
    const avatarEl = document.getElementById('inbox-active-avatar');
    const handoverBtnText = document.getElementById('inbox-handover-btn-text');
    const handoverBtn = document.getElementById('inbox-handover-btn');
    const statusSelect = document.getElementById('inbox-change-status-select') as HTMLSelectElement;

    if (nameEl) nameEl.textContent = activeConv.contactName || 'Customer';
    const activeFormattedPhone = this.displayPhoneNumber(activeConv.phoneNumber);
    if (phoneEl) {
      phoneEl.textContent = activeFormattedPhone;
      phoneEl.className = activeConv.phoneNumber && activeConv.phoneNumber !== 'Phone number unavailable'
        ? 'text-xs font-mono text-slate-600 font-medium truncate'
        : 'text-xs text-slate-400 italic truncate';
    }

    if (copyBtn) {
      if (activeConv.phoneNumber && activeConv.phoneNumber !== 'Phone number unavailable') {
        copyBtn.classList.remove('hidden');
        copyBtn.onclick = (e) => {
          e.stopPropagation();
          navigator.clipboard.writeText(activeConv.phoneNumber);
          this.showToast('Phone number copied to clipboard', 'info');
        };
      } else {
        copyBtn.classList.add('hidden');
      }
    }
    if (avatarEl) {
      avatarEl.textContent = activeConv.contactName.split(' ').map(n => n[0]).join('').substring(0, 2);
    }
    if (badgeElThread) {
      badgeElThread.className = `badge badge-${activeConv.status}`;
      badgeElThread.textContent = this.formatStatus(activeConv.status);
    }
    if (statusSelect) {
      statusSelect.value = activeConv.status;
    }

    if (handoverBtn && handoverBtnText) {
      if (activeConv.isHumanAssigned) {
        handoverBtn.className = 'btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5 bg-slate-900';
        handoverBtnText.textContent = `Assigned to ${activeConv.assignedTo} (Return to AI)`;
      } else {
        handoverBtn.className = 'btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5';
        handoverBtnText.textContent = 'Assign to Human';
      }
    }

    const modeHint = document.getElementById('inbox-mode-hint');
    if (modeHint) {
      modeHint.textContent = activeConv.isHumanAssigned
        ? 'Human agent active. AI auto-reply is paused for this conversation.'
        : 'AI automation active. Automated replies trigger on customer enquiries.';
    }

    const msgContainer = document.getElementById('inbox-messages-container');
    if (!msgContainer) return;

    msgContainer.innerHTML = activeConv.messages.map(m => {
      if (m.sender === 'customer') {
        return `
          <div class="flex flex-col items-start max-w-lg">
            <div class="bubble-inbound">
              <p>${this.escapeHtml(m.text)}</p>
            </div>
            <span class="text-[10px] text-slate-400 mt-1 ml-1">${this.escapeHtml(m.timestamp)}</span>
          </div>
        `;
      } else if (m.sender === 'ai') {
        return `
          <div class="flex flex-col items-end max-w-lg ml-auto">
            <div class="bubble-outbound-ai">
              <div class="flex items-center gap-1 text-[11px] font-semibold text-sky-800 mb-1">
                <svg class="w-3 h-3 text-sky-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"></path>
                </svg>
                FlowPilot AI ${m.groundedIn ? `• Grounded in ${this.escapeHtml(m.groundedIn)}` : ''}
              </div>
              <p class="leading-relaxed">${this.escapeHtml(m.text)}</p>
            </div>
            <div class="flex items-center gap-1.5 text-[10px] text-slate-400 mt-1 mr-1">
              <span>${this.escapeHtml(m.timestamp)}</span>
              <span>•</span>
              <span class="text-sky-700">Delivered</span>
            </div>
          </div>
        `;
      } else {
        return `
          <div class="flex flex-col items-end max-w-lg ml-auto">
            <div class="bubble-outbound-human">
              <div class="flex items-center gap-1 text-[11px] font-semibold text-slate-300 mb-1">
                <svg class="w-3 h-3 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                </svg>
                Staff Reply
              </div>
              <p class="leading-relaxed">${this.escapeHtml(m.text)}</p>
            </div>
            <div class="flex items-center gap-1.5 text-[10px] text-slate-400 mt-1 mr-1">
              <span>${this.escapeHtml(m.timestamp)}</span>
              <span>•</span>
              <span>Sent via WhatsApp</span>
            </div>
          </div>
        `;
      }
    }).join('');

    msgContainer.scrollTop = msgContainer.scrollHeight;
  }

  renderKnowledgeBase(): void {
    return kbPage.renderKnowledgeBase.call(this);
  }

  setKbFilter(cat: string): void {
    this.kbFilter = cat as 'all' | KbCategory;
    this.findAllInLayout('.kb-filter-btn').forEach(b => {
      const filterKey = b.getAttribute('data-kb-filter');
      if (filterKey === cat) {
        b.classList.add('active', 'bg-slate-900', 'text-white');
        b.classList.remove('text-slate-600', 'hover:bg-slate-100');
      } else {
        b.classList.remove('active', 'bg-slate-900', 'text-white');
        b.classList.add('text-slate-600', 'hover:bg-slate-100');
      }
    });
    this.renderKnowledgeBase();
  }

  renderAutomation(): void {
    const auto = this.data.automation || DEFAULT_DATA.automation;

    const toggle = document.getElementById('auto-reply-toggle') as HTMLInputElement;
    const welcome = document.getElementById('welcome-message-input') as HTMLTextAreaElement;
    const delay = document.getElementById('followup-delay-select') as HTMLSelectElement;
    const followup = document.getElementById('followup-message-input') as HTMLInputElement;

    if (toggle) toggle.checked = !!auto.autoReplyEnabled;
    if (welcome) welcome.value = auto.welcomeMessage || '';
    if (delay) delay.value = String(auto.followupDelayHours !== undefined ? auto.followupDelayHours : 4);
    if (followup) followup.value = auto.followupMessage || '';
  }

  renderSettings(): void {
    const biz = this.data.business || DEFAULT_DATA.business;
    const user = this.data.user || DEFAULT_DATA.user;

    const name = document.getElementById('biz-name-input') as HTMLInputElement;
    const desc = document.getElementById('biz-description-input') as HTMLInputElement;
    const ind = document.getElementById('biz-industry-input') as HTMLInputElement;
    const addr = document.getElementById('biz-address-input') as HTMLInputElement;
    const email = document.getElementById('biz-email-input') as HTMLInputElement;
    const phone = document.getElementById('biz-phone-input') as HTMLInputElement;
    const hours = document.getElementById('biz-hours-input') as HTMLInputElement;
    const tz = document.getElementById('biz-timezone-input') as HTMLInputElement;
    const userEmail = document.getElementById('settings-user-email');

    if (name) name.value = biz.name || '';
    if (desc) desc.value = biz.description || '';
    if (ind) ind.value = biz.industry || '';
    if (addr) addr.value = biz.address || '';
    if (email) email.value = biz.supportEmail || '';
    if (phone) phone.value = biz.supportPhone || '';
    if (hours) hours.value = biz.businessHours || '';
    if (tz) tz.value = biz.timezone || '';
    if (userEmail) userEmail.textContent = user.email || '(Not configured)';

    const tbody = document.getElementById('team-members-tbody');
    if (tbody && this.data.team) {
      if (!this.data.team.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="py-4 text-center text-xs text-slate-400">No team members added yet.</td></tr>';
      } else {
        tbody.innerHTML = this.data.team.map(m => `
          <tr class="hover:bg-slate-50">
            <td class="py-2 px-3 font-semibold text-slate-800">${this.escapeHtml(m.name)}</td>
            <td class="py-2 px-3 text-slate-500">${this.escapeHtml(m.email)}</td>
            <td class="py-2 px-3 text-slate-600 font-medium">${this.escapeHtml(m.role)}</td>
            <td class="py-2 px-3"><span class="badge badge-converted">${this.escapeHtml(m.status)}</span></td>
          </tr>
        `).join('');
      }
    }
  }

  setupEventListeners(): void {
    this.findInLayout('dash-logo-link')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.navigateTo('/');
    });

    this.findInLayout('dash-view-website-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.navigateTo('/');
    });

    this.findInLayout('overview-goto-inbox-btn')?.addEventListener('click', () => {
      this.showDashboard('inbox');
    });

    const mobileNavBtn = this.findInLayout('mobile-nav-toggle-btn');
    const mobileNavMenu = this.findInLayout('mobile-nav-menu');
    const closeMobileNav = () => {
      mobileNavMenu?.classList.add('hidden');
      mobileNavBtn?.setAttribute('aria-expanded', 'false');
    };
    mobileNavBtn?.addEventListener('click', () => {
      const isHidden = mobileNavMenu?.classList.toggle('hidden');
      mobileNavBtn.setAttribute('aria-expanded', String(!isHidden));
    });
    mobileNavMenu?.querySelectorAll('a, #mobile-nav-signin-btn, #mobile-nav-dashboard-btn').forEach(link => {
      link.addEventListener('click', closeMobileNav);
    });
    mobileNavMenu?.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeMobileNav();
        mobileNavBtn?.focus();
      }
    });

    this.findInLayout('nav-logo-link')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.navigateTo('/');
    });

    this.findInLayout('nav-privacy-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.navigateTo('/legal#privacy-policy');
    });

    this.findAllInLayout('.nav-policy-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const href = (link as HTMLAnchorElement).getAttribute('href') || '/privacy-policy';
        this.navigateTo(href);
      });
    });

    const handleOpenSignIn = () => {
      this.openAuthModal('signin');
    };
    this.findInLayout('nav-signin-btn')?.addEventListener('click', handleOpenSignIn);
    this.findInLayout('mobile-nav-signin-btn')?.addEventListener('click', handleOpenSignIn);

    this.findInLayout('nav-dashboard-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.navigateTo('/dashboard');
    });
    this.findInLayout('mobile-nav-dashboard-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.navigateTo('/dashboard');
      mobileNavMenu?.classList.add('hidden');
    });

    const handleOpenConnect = () => {
      this.openWhatsAppConnectModal();
    };
    this.findInLayout('hero-connect-btn')?.addEventListener('click', handleOpenConnect);
    this.findInLayout('dash-wa-action-btn')?.addEventListener('click', handleOpenConnect);
    this.findInLayout('form-connect-whatsapp-advanced')?.addEventListener('submit', (e) => { e.preventDefault(); this.handleConnectWhatsAppSubmit(); });
    this.findInLayout('ai-chat-form')?.addEventListener('submit', (e) => { e.preventDefault(); this.handleSendAiChat(); });
    this.findInLayout('ai-chat-clear-btn')?.addEventListener('click', () => this.clearAiChatHistory());
    this.findInLayout('form-onboarding-meta')?.addEventListener('submit', (e) => { e.preventDefault(); this.handleOnboardingMetaSubmit(); });
    this.findInLayout('conn-verify-btn')?.addEventListener('click', () => this.handleVerifyMetaCredentials('conn'));
    this.findInLayout('onb-meta-verify-btn')?.addEventListener('click', () => this.handleVerifyMetaCredentials('onb'));
    this.findInLayout('onb-qr-refresh-btn')?.addEventListener('click', () => this.refreshLinkedDeviceQr());
    this.findInLayout('onb-pairing-submit-btn')?.addEventListener('click', () => this.handleRequestPairingCode());

    this.findInLayout('settings-connect-wa-btn')?.addEventListener('click', handleOpenConnect);
    this.findInLayout('cta-get-started-btn')?.addEventListener('click', handleOpenConnect);

    // Global delegated click listeners for rock-solid onboarding & connect buttons
    document.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const metaBtn = target.closest('#onboarding-opt-meta-btn, [data-action="open-onboarding-meta"], .btn-open-meta');
      if (metaBtn) {
        e.preventDefault();
        this.openOnboardingMetaModal();
        return;
      }

      const linkBtn = target.closest('#onboarding-opt-link-btn, [data-action="open-onboarding-link"], .btn-open-link');
      if (linkBtn) {
        e.preventDefault();
        this.openOnboardingLinkModal();
        return;
      }

      const skipBtn = target.closest('#onboarding-skip-btn');
      if (skipBtn) {
        e.preventDefault();
        this.handleOnboardingSkip();
        return;
      }

      const logoBtn = target.closest('#onboarding-logo-link');
      if (logoBtn) {
        e.preventDefault();
        this.navigateTo('/');
        return;
      }

      const linkedDevBtn = target.closest('#modal-connect-linked-btn, #settings-link-device-btn, #btn-link-wa-qr, [data-action="open-linked-device"]');
      if (linkedDevBtn) {
        e.preventDefault();
        this.closeAllModals();
        this.openOnboardingLinkModal();
        return;
      }
    });

    const handleSignOut = () => {
      fetch('/api/auth/signout', { method: 'POST' }).catch(() => {});
      this.isAuthenticated = false;
      try {
        localStorage.removeItem('flowpilot_auth');
        localStorage.removeItem('flowpilot_session');
      } catch (e) {}
      this.data.user = { id: 'guest', email: 'guest@example.com', fullName: 'Guest User', role: 'viewer', isEmailVerified: false };
      this.saveDataLocally();
      this.returnUrl = null;
      this.showToast('You have signed out.', 'info');
      this.navigateTo('/');
    };
    this.findInLayout('dash-signout-btn')?.addEventListener('click', handleSignOut);
    this.findInLayout('settings-signout-btn')?.addEventListener('click', handleSignOut);

    this.findAllInLayout('.dash-nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-dash-tab');
        if (tab) {
          this.switchDashboardTab(tab);
          if (window.location.pathname.startsWith('/dashboard')) {
            window.history.replaceState(null, '', `/dashboard#${tab}`);
          }
        }
      });
    });

    // Language Toggle Listeners (Desktop Nav, Mobile Nav, Dashboard Header)
    this.findAllInLayout('.lang-toggle-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.toggleLanguage();
      });
    });

    this.findAllInLayout('.inbox-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.findAllInLayout('.inbox-filter-btn').forEach(b => {
          b.className = 'inbox-filter-btn px-2.5 py-1 rounded text-xs font-medium text-slate-600 hover:bg-slate-100';
        });
        btn.className = 'inbox-filter-btn active px-2.5 py-1 rounded text-xs font-medium bg-slate-900 text-white';
        const filter = btn.getAttribute('data-inbox-filter') as 'all' | 'needs_attention' | 'human';
        this.inboxFilter = filter;
        this.renderInbox();
      });
    });

    this.findInLayout('inbox-search-input')?.addEventListener('input', (e) => {
      this.inboxSearchQuery = (e.target as HTMLInputElement).value;
      this.renderInbox();
    });

    this.findInLayout('inbox-handover-btn')?.addEventListener('click', () => {
      this.toggleHumanHandover();
    });

    this.findInLayout('inbox-change-status-select')?.addEventListener('change', (e) => {
      const activeConv = this.data.conversations.find(c => c.id === this.activeConversationId);
      if (activeConv) {
        const val = (e.target as HTMLSelectElement).value as LeadStatus;
        activeConv.status = val;
        this.saveDataLocally();
        this.renderInbox();
        this.renderOverview();
        this.showToast(`Conversation marked as ${this.formatStatus(val)}`);

        fetch(`/api/conversations/${activeConv.id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: activeConv.status })
        }).catch(() => {});
      }
    });

    this.findInLayout('inbox-reply-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = this.findInLayout('inbox-reply-input') as HTMLInputElement | null;
      const text = input ? input.value.trim() : '';
      if (!text) return;

      this.sendReplyInActiveConversation(text, 'human');
      if (input) input.value = '';
    });

    this.findInLayout('inbox-simulate-customer-msg-btn')?.addEventListener('click', () => {
      this.simulateIncomingCustomerEnquiry();
    });

    this.findAllInLayout('.kb-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const cat = btn.getAttribute('data-kb-filter') || 'all';
        this.setKbFilter(cat);
      });
    });

    this.findInLayout('kb-search-input')?.addEventListener('input', (e) => {
      this.kbSearchQuery = (e.target as HTMLInputElement).value;
      this.renderKnowledgeBase();
    });

    this.findInLayout('kb-add-entry-btn')?.addEventListener('click', () => {
      this.openKbModal(null, this.kbFilter !== 'all' ? this.kbFilter : null, 'single');
    });
    this.findInLayout('kb-empty-add-btn')?.addEventListener('click', () => {
      this.openKbModal(null, this.kbFilter !== 'all' ? this.kbFilter : null, 'single');
    });
    this.findInLayout('kb-import-doc-btn')?.addEventListener('click', () => {
      this.openKbModal(null, this.kbFilter !== 'all' ? this.kbFilter : 'faqs', 'import');
    });

    this.findInLayout('kb-mode-single-btn')?.addEventListener('click', () => {
      this.setKbModalMode('single');
    });
    this.findInLayout('kb-mode-import-btn')?.addEventListener('click', () => {
      this.setKbModalMode('import');
    });

    this.findInLayout('kb-item-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveKbItemFromForm();
    });

    this.findInLayout('automation-settings-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveAutomationSettings();
    });

    this.findInLayout('auto-reply-toggle')?.addEventListener('change', (e) => {
      if (this.data.automation) {
        this.data.automation.autoReplyEnabled = (e.target as HTMLInputElement).checked;
        this.saveDataLocally();
        this.renderOverview();
        this.showToast((e.target as HTMLInputElement).checked ? 'Automatic AI replies enabled.' : 'Automatic AI replies paused.', 'info');
      }
    });

    this.findInLayout('preview-generate-btn')?.addEventListener('click', () => {
      this.generateLiveAiPreview();
    });

    this.findAllInLayout('.preview-prompt-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const input = this.findInLayout('preview-query-input') as HTMLInputElement;
        if (input) {
          input.value = chip.textContent || '';
          this.generateLiveAiPreview();
        }
      });
    });

    this.findInLayout('business-profile-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveBusinessProfile();
    });

    this.findInLayout('invite-team-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleTeamInvite();
    });

    this.findInLayout('settings-disconnect-wa-btn')?.addEventListener('click', () => {
      this.confirmDisconnectWhatsApp();
    });

    this.findInLayout('modal-connect-official-btn')?.addEventListener('click', () => this.connectMetaWhatsApp());

    this.findInLayout('auth-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleAuthSubmit();
    });

    this.findInLayout('auth-toggle-btn')?.addEventListener('click', () => {
      this.toggleAuthMode();
    });

    this.findAllInLayout('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.closeAllModals();
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeAllModals();
      }
    });

    this.findInLayout('confirm-cancel-btn')?.addEventListener('click', () => {
      this.closeModal('confirm-modal');
      this.confirmCallback = null;
    });

    this.findInLayout('confirm-ok-btn')?.addEventListener('click', () => {
      if (this.confirmCallback) {
        this.confirmCallback();
        this.confirmCallback = null;
      }
      this.closeModal('confirm-modal');
    });

    this.findInLayout('footer-legal-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.navigateTo('/legal');
    });

    // Mobile nav policy links
    this.findAllInLayout('.mobile-nav-policy-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const href = (link as HTMLAnchorElement).getAttribute('href');
        if (href) {
          const mobileNavMenu = this.findInLayout('mobile-nav-menu');
          mobileNavMenu?.classList.add('hidden');
          this.navigateTo(href);
        }
      });
    });

    // Policy layout navigation and tabs
    const handleHomeNav = (e: Event) => {
      e.preventDefault();
      this.navigateTo('/');
    };
    this.findInLayout('policy-header-logo-link')?.addEventListener('click', handleHomeNav);
    this.findInLayout('policy-bc-home')?.addEventListener('click', handleHomeNav);
    this.findInLayout('policy-nav-home-link')?.addEventListener('click', handleHomeNav);

    this.findInLayout('policy-header-signin-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.openAuthModal('signin');
    });
    this.findInLayout('policy-header-dash-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.navigateTo('/dashboard');
    });

    // Auth modal legal links
    this.findInLayout('auth-terms-link')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.closeModal('auth-modal');
      this.navigateTo('/legal#terms-of-service');
    });
    this.findInLayout('auth-privacy-link')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.closeModal('auth-modal');
      this.navigateTo('/legal#privacy-policy');
    });
    this.findInLayout('auth-deletion-link')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.closeModal('auth-modal');
      this.navigateTo('/legal#data-deletion');
    });

    // Dashboard danger zone: delete account data
    this.findInLayout('settings-wipe-data-btn')?.addEventListener('click', () => {
      this.handleAccountDataWipe();
    });

    // SPA Data deletion tools
    this.findInLayout('spa-check-deletion-status-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.checkSpaDeletionStatus();
    });
    this.findInLayout('spa-public-deletion-request-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleSpaDeletionRequest();
    });

    this.findInLayout('refresh-diagnostics-btn')?.addEventListener('click', () => {
      this.fetchDiagnostics();
      this.showToast('Diagnostics telemetry refreshed', 'info');
    });
  }

  async fetchDiagnostics(): Promise<void> {
    try {
      const res = await fetch('/api/diagnostics', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();

      const sPort = document.getElementById('diag-kpi-server-port');
      const sUptime = document.getElementById('diag-kpi-server-uptime');
      if (sPort) sPort.textContent = `:${data.backend?.port || 3000}`;
      if (sUptime) sUptime.textContent = `Node ${data.backend?.nodeVersion} • Up ${data.backend?.uptimeSeconds}s`;

      const waBadge = document.getElementById('diag-kpi-wa-badge');
      const waId = document.getElementById('diag-kpi-wa-id');
      const waToken = document.getElementById('diag-kpi-wa-token');
      if (waBadge) {
        waBadge.className = data.whatsapp?.hasAccessToken ? 'badge badge-converted text-[10px]' : 'badge badge-needs-attention text-[10px]';
        waBadge.textContent = data.whatsapp?.hasAccessToken ? 'Ready' : 'Token Missing';
      }
      if (waId) waId.textContent = `Phone ID: ${data.whatsapp?.phoneNumberId || 'Not Configured'}`;
      if (waToken) waToken.textContent = `Graph API ${data.whatsapp?.apiVersion || 'v21.0'} • Token ${data.whatsapp?.hasAccessToken ? 'Loaded' : 'Missing'}`;

      const whEvents = document.getElementById('diag-kpi-webhook-events');
      if (whEvents) whEvents.textContent = `${data.telemetry?.totalInboundProcessed || 0} Inbound • ${data.telemetry?.totalOutboundDispatched || 0} Outbound`;

      const aiProvider = document.getElementById('diag-kpi-ai-provider');
      const aiKb = document.getElementById('diag-kpi-ai-kb');
      if (aiProvider) aiProvider.textContent = `${data.ai?.provider} (${data.ai?.model})`;
      if (aiKb) aiKb.textContent = `${data.ai?.knowledgeBaseCount} KB Articles • Auto-Reply: ${data.ai?.autoReplyEnabled ? 'ON' : 'OFF'}`;

      const chkToken = document.getElementById('chk-token');
      const chkPhone = document.getElementById('chk-phone-id');
      if (chkToken) {
        chkToken.textContent = data.whatsapp?.hasAccessToken ? 'Configured (Active)' : 'Missing in .env';
        chkToken.className = data.whatsapp?.hasAccessToken ? 'font-mono text-emerald-700 font-semibold' : 'font-mono text-red-600 font-semibold';
      }
      if (chkPhone) {
        chkPhone.textContent = data.whatsapp?.phoneNumberId || 'Missing in .env';
        chkPhone.className = data.whatsapp?.phoneNumberId ? 'font-mono text-emerald-700 font-semibold' : 'font-mono text-amber-600 font-semibold';
      }

      const recBox = document.getElementById('diag-recommendations-box');
      const recList = document.getElementById('diag-recommendations-list');
      if (recBox && recList) {
        if (data.recommendations && data.recommendations.length > 0) {
          recBox.classList.remove('hidden');
          recList.innerHTML = data.recommendations.map((r: string) => `<li>${this.escapeHtml(r)}</li>`).join('');
        } else {
          recBox.classList.add('hidden');
        }
      }

      const inFrom = document.getElementById('diag-inbound-from');
      const inTime = document.getElementById('diag-inbound-time');
      const inBody = document.getElementById('diag-inbound-body');
      const inBadge = document.getElementById('diag-inbound-badge');
      if (data.telemetry?.lastIncomingMessage) {
        const lastIn = data.telemetry.lastIncomingMessage;
        if (inFrom) inFrom.textContent = lastIn.from || '-';
        if (inTime) inTime.textContent = lastIn.timestamp ? new Date(lastIn.timestamp).toLocaleTimeString() : '-';
        if (inBody) inBody.textContent = `"${lastIn.body}"`;
        if (inBadge) {
          inBadge.className = 'badge badge-converted text-[10px]';
          inBadge.textContent = 'Received';
        }
      }

      const aiSrc = document.getElementById('diag-ai-source');
      const aiConf = document.getElementById('diag-ai-confidence');
      const aiArt = document.getElementById('diag-ai-article');
      const aiRep = document.getElementById('diag-ai-reply');
      const aiBadge = document.getElementById('diag-ai-badge');
      if (data.telemetry?.lastAiResult) {
        const lastAi = data.telemetry.lastAiResult;
        if (aiSrc) aiSrc.textContent = lastAi.source || 'Engine';
        if (aiConf) aiConf.textContent = lastAi.confidence ? `${Math.round(lastAi.confidence * 100)}%` : '-';
        if (aiArt) aiArt.textContent = lastAi.matchedKbTitle || 'General Knowledge';
        if (aiRep) aiRep.textContent = `"${lastAi.replyText}"`;
        if (aiBadge) {
          aiBadge.className = 'badge badge-converted text-[10px]';
          aiBadge.textContent = 'Generated';
        }
      }

      const outTo = document.getElementById('diag-outbound-to');
      const outStat = document.getElementById('diag-outbound-status');
      const outWamid = document.getElementById('diag-outbound-wamid');
      const outBadge = document.getElementById('diag-outbound-badge');
      const outErrBox = document.getElementById('diag-outbound-error-box');
      if (data.telemetry?.lastOutboundMessage) {
        const lastOut = data.telemetry.lastOutboundMessage;
        if (outTo) outTo.textContent = lastOut.to || '-';
        if (outStat) {
          outStat.textContent = lastOut.success ? 'Delivered to Meta' : `Failed (${lastOut.errorCode || 'Error'})`;
          outStat.className = lastOut.success ? 'font-semibold text-emerald-700' : 'font-semibold text-red-600';
        }
        if (outWamid) outWamid.textContent = lastOut.wamid || 'None';
        if (outBadge) {
          outBadge.className = lastOut.success ? 'badge badge-converted text-[10px]' : 'badge badge-needs-attention text-[10px]';
          outBadge.textContent = lastOut.success ? 'Dispatched' : 'Failed';
        }
        if (outErrBox) {
          if (!lastOut.success && lastOut.error) {
            outErrBox.classList.remove('hidden');
            outErrBox.innerHTML = `<strong>Error:</strong> ${this.escapeHtml(lastOut.error)}<br><span class="text-amber-800">${this.escapeHtml(lastOut.recommendation || '')}</span>`;
          } else {
            outErrBox.classList.add('hidden');
          }
        }
      }

      const logsContainer = document.getElementById('diag-logs-container');
      if (logsContainer && data.telemetry?.recentLogs) {
        if (data.telemetry.recentLogs.length === 0) {
          logsContainer.innerHTML = '<div class="text-slate-500">No events recorded yet. Ready for incoming webhooks.</div>';
        } else {
          logsContainer.innerHTML = data.telemetry.recentLogs.map((log: any) => {
            let color = 'text-slate-300';
            if (log.level === 'error') color = 'text-red-400';
            if (log.level === 'warn') color = 'text-amber-300';
            if (log.category === 'inbound') color = 'text-sky-300';
            if (log.category === 'outbound') color = 'text-emerald-300';
            const time = log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : '';
            return `<div class="${color}"><span class="text-slate-500">[${time}]</span> <span class="text-slate-400">[${log.category}]</span> ${this.escapeHtml(log.message)}</div>`;
          }).join('');
        }
      }
    } catch (e) {
      console.warn('Failed to fetch diagnostics', e);
    }
  }

  sendReplyInActiveConversation(text: string, sender: 'customer' | 'ai' | 'human' = 'human'): void {
    const conv = this.data.conversations.find(c => c.id === this.activeConversationId);
    if (!conv) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newMsg = {
      id: 'msg-' + Date.now(),
      sender,
      text,
      timestamp: timeStr,
      deliveryStatus: 'delivered' as const
    };

    conv.messages.push(newMsg);
    conv.lastMessagePreview = text;
    conv.lastMessageTime = timeStr;
    if (sender === 'human') {
      conv.needsAttention = false;
    }

    this.saveDataLocally();
    this.renderInbox();
    this.renderOverview();
    this.showToast('Message dispatched to WhatsApp.');

    fetch(`/api/conversations/${conv.id}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, sender })
    }).catch(() => {});
  }

  simulateIncomingCustomerEnquiry(): void {
    const conv = this.data.conversations.find(c => c.id === this.activeConversationId);
    if (!conv) return;

    const sampleQueries = [
      "Hi! Can you tell me what payment plans and batch timings are available?",
      "Hello, do you offer a diagnostic evaluation or free trial class this Saturday?",
      "Hi there, how much is the comprehensive mentorship program?",
      "What are your business hours on weekends?"
    ];
    const query = sampleQueries[Math.floor(Math.random() * sampleQueries.length)];
    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    conv.messages.push({
      id: 'msg-' + Date.now(),
      sender: 'customer',
      text: query,
      timestamp: timeStr,
      deliveryStatus: 'read'
    });
    conv.lastMessagePreview = query;
    conv.lastMessageTime = timeStr;
    conv.needsAttention = true;

    if (this.data.automation?.autoReplyEnabled && !conv.isHumanAssigned) {
      setTimeout(() => {
        const aiAnswer = this.generateGroundedAnswer(query);
        conv.messages.push({
          id: 'msg-' + (Date.now() + 1),
          sender: 'ai',
          text: aiAnswer.replyText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          deliveryStatus: 'delivered',
          groundedIn: aiAnswer.matchedKbTitle || undefined
        });
        conv.lastMessagePreview = aiAnswer.replyText;
        conv.lastMessageTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        this.saveDataLocally();
        this.renderInbox();
        this.renderOverview();
      }, 500);
    }

    this.saveDataLocally();
    this.renderInbox();
    this.renderOverview();
    this.showToast('Simulated WhatsApp customer message received.');
  }

  generateGroundedAnswer(userQuery: string): { replyText: string; matchedKbTitle: string | null } {
    const isHi = /[ऀ-ॿ]/.test(userQuery) || /\b(namaste|pranam|kya|hai|kitna|samay|pata|kaise|batao|dhanyavad)\b/i.test(userQuery);
    const businessName = (this.data.business?.name && this.data.business.name.trim()) ? this.data.business.name.trim() : '';

    if (!userQuery) {
      return {
        replyText: isHi
          ? `नमस्ते! हमसे संपर्क करने के लिए धन्यवाद। हम आपकी क्या सहायता कर सकते हैं?`
          : `Hello! Thanks for contacting ${businessName || 'us'}. How can we help you today?`,
        matchedKbTitle: null
      };
    }

    const kbList = this.data.knowledgeBase || [];
    const queryTokens = userQuery.toLowerCase().split(/\W+/).filter(t => t.length > 2);

    let bestMatch: KnowledgeItem | null = null;
    let highestScore = 0;

    for (const item of kbList) {
      const textToMatch = `${item.title} ${item.content} ${item.category} ${item.categoryLabel || ''}`.toLowerCase();
      let score = 0;
      for (const token of queryTokens) {
        if (textToMatch.includes(token)) {
          score += 1;
        }
      }
      if (score > highestScore) {
        highestScore = score;
        bestMatch = item;
      }
    }

    // 1. If an approved Knowledge Base entry matched
    if (bestMatch && highestScore >= 1) {
      const greeting = businessName
        ? (isHi ? `नमस्ते! ${businessName} से संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out to ${businessName}. `)
        : (isHi ? `नमस्ते! संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out. `);

      return {
        replyText: `${greeting}${bestMatch.content}`,
        matchedKbTitle: bestMatch.title
      };
    }

    // 2. If knowledge base is completely empty
    if (!kbList || kbList.length === 0) {
      const greeting = businessName
        ? (isHi ? `नमस्ते! ${businessName} से संपर्क करने के लिए धन्यवाद। ` : `Hello! Thank you for reaching out to ${businessName}. `)
        : (isHi ? `नमस्ते! संपर्क करने के लिए धन्यवाद। ` : `Hello! Thank you for reaching out. `);

      return {
        replyText: isHi
          ? `${greeting}हमारी व्यावसायिक जानकारी वर्तमान में अपडेट की जा रही है। कृपया कुछ समय बाद पुनः प्रयास करें या बताएं कि हम आपकी किस प्रकार सहायता कर सकते हैं।`
          : `${greeting}Our business information is currently being updated. Please check back shortly or let us know how we can assist you.`,
        matchedKbTitle: null
      };
    }

    // 3. Knowledge base exists but no specific match
    const greeting = businessName
      ? (isHi ? `नमस्ते! ${businessName} से संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out to ${businessName}. `)
      : (isHi ? `नमस्ते! संपर्क करने के लिए धन्यवाद। ` : `Hello! Thanks for reaching out. `);

    return {
      replyText: isHi
        ? `${greeting}यह विशिष्ट जानकारी अभी हमारे ज्ञान आधार में उपलब्ध नहीं है। हमारी टीम जल्द ही आपसे संपर्क करेगी।`
        : `${greeting}That specific information has not yet been provided in our knowledge base. Our team will get back to you shortly.`,
      matchedKbTitle: null
    };
  }

  toggleHumanHandover(): void {
    const conv = this.data.conversations.find(c => c.id === this.activeConversationId);
    if (!conv) return;

    conv.isHumanAssigned = !conv.isHumanAssigned;
    conv.assignedTo = conv.isHumanAssigned ? 'Support Staff' : 'AI Assistant';

    this.saveDataLocally();
    this.renderInbox();
    this.renderOverview();

    const msg = conv.isHumanAssigned
      ? 'Conversation handed over to human agent. AI replies paused.'
      : 'Conversation returned to AI automation.';
    this.showToast(msg, 'info');

    fetch(`/api/conversations/${conv.id}/handover`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isHumanAssigned: conv.isHumanAssigned })
    }).catch(() => {});
  }

  async generateLiveAiPreview(): Promise<void> {
    const input = document.getElementById('preview-query-input') as HTMLInputElement;
    const query = input ? input.value.trim() : '';
    if (!query) return;

    const replyEl = document.getElementById('preview-reply-text');
    const badgeEl = document.getElementById('preview-grounded-badge');

    if (replyEl) replyEl.textContent = 'Generating AI response grounded in Knowledge Base...';

    try {
      const res = await fetch('/api/automation/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query })
      });
      if (res.ok) {
        const json = await res.json();
        if (json.preview) {
          if (replyEl) replyEl.textContent = json.preview.replyText;
          if (badgeEl) badgeEl.textContent = `Grounded in: ${json.preview.matchedKbTitle || 'Business Profile'}`;
          return;
        }
      }
    } catch (e) {
      // Fallback to local grounded answer
    }

    const localAnswer = this.generateGroundedAnswer(query);
    if (replyEl) replyEl.textContent = localAnswer.replyText;
    if (badgeEl) badgeEl.textContent = `Grounded in: ${localAnswer.matchedKbTitle || 'Business Profile'}`;
  }

  openKbModal(id: string | null = null, defaultCategory: string | null = null, mode: 'single' | 'import' = 'single'): void {
    return kbPage.openKbModal.call(this, id, defaultCategory, mode);
  }

  setKbModalMode(mode: 'single' | 'import'): void {
    const modeInput = (this.findInLayout('kb-item-mode') || document.getElementById('kb-item-mode')) as HTMLInputElement;
    if (modeInput) modeInput.value = mode;

    const singleBtn = this.findInLayout('kb-mode-single-btn') || document.getElementById('kb-mode-single-btn');
    const importBtn = this.findInLayout('kb-mode-import-btn') || document.getElementById('kb-mode-import-btn');
    const singleFields = this.findInLayout('kb-single-entry-fields') || document.getElementById('kb-single-entry-fields');
    const importFields = this.findInLayout('kb-import-doc-fields') || document.getElementById('kb-import-doc-fields');

    if (mode === 'import') {
      singleBtn?.classList.remove('bg-white', 'text-slate-900', 'shadow-xs', 'font-semibold');
      singleBtn?.classList.add('text-slate-600', 'font-medium');
      importBtn?.classList.add('bg-white', 'text-slate-900', 'shadow-xs', 'font-semibold');
      importBtn?.classList.remove('text-slate-600', 'font-medium');
      singleFields?.classList.add('hidden');
      importFields?.classList.remove('hidden');
    } else {
      importBtn?.classList.remove('bg-white', 'text-slate-900', 'shadow-xs', 'font-semibold');
      importBtn?.classList.add('text-slate-600', 'font-medium');
      singleBtn?.classList.add('bg-white', 'text-slate-900', 'shadow-xs', 'font-semibold');
      singleBtn?.classList.remove('text-slate-600', 'font-medium');
      importFields?.classList.add('hidden');
      singleFields?.classList.remove('hidden');
    }
  }

  async saveKbItemFromForm(): Promise<void> {
    return kbPage.saveKbItemFromForm.call(this);
  }

  confirmDeleteKbItem(id: string): void {
    const item = (this.data.knowledgeBase || []).find(it => it.id === id);
    if (!item) return;

    this.showConfirmation(
      'Delete Knowledge Entry',
      `Are you sure you want to delete "${item.title}"? This will permanently remove it from the database.`,
      async () => {
        try {
          const res = await fetch(`/api/kb/${id}`, { method: 'DELETE' });
          const data = await res.json();
          if (res.ok && data.success) {
            this.data.knowledgeBase = this.data.knowledgeBase.filter(it => it.id !== id);
            this.saveDataLocally();
            this.renderKnowledgeBase();
            this.showToast('Knowledge entry deleted from database.', 'info');
          } else {
            this.showToast(`Delete failed: ${data.message || 'Database error'}`, 'error');
          }
        } catch (err: any) {
          this.showToast(`Network error: ${err.message}`, 'error');
        }
      }
    );
  }

  async saveAutomationSettings(): Promise<void> {
    const toggle = document.getElementById('auto-reply-toggle') as HTMLInputElement;
    const welcome = document.getElementById('welcome-message-input') as HTMLTextAreaElement;
    const delay = document.getElementById('followup-delay-select') as HTMLSelectElement;
    const followup = document.getElementById('followup-message-input') as HTMLInputElement;

    const payload = {
      autoReplyEnabled: toggle ? toggle.checked : true,
      welcomeMessage: welcome ? welcome.value.trim() : '',
      followupDelayHours: delay ? Number(delay.value) : 4,
      followupMessage: followup ? followup.value.trim() : '',
      confidenceThreshold: 0.75
    };

    try {
      const res = await fetch('/api/automation', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        this.data.automation = payload;
        this.saveDataLocally();
        this.renderOverview();
        this.showToast('Automation settings permanently saved to database!', 'success');
      } else {
        this.showToast(`Failed to save automation: ${data.message || 'Database error'}`, 'error');
      }
    } catch (err: any) {
      this.showToast(`Network error saving automation: ${err.message}`, 'error');
    }
  }

  async saveBusinessProfile(): Promise<void> {
    const submitBtn = document.getElementById('save-biz-profile-btn') as HTMLButtonElement | null;
    const origText = submitBtn ? submitBtn.textContent : 'Save Business Profile';

    const name = (document.getElementById('biz-name-input') as HTMLInputElement)?.value.trim() || '';
    const desc = (document.getElementById('biz-description-input') as HTMLInputElement)?.value.trim() || '';
    const industry = (document.getElementById('biz-industry-input') as HTMLInputElement)?.value.trim() || '';
    const addr = (document.getElementById('biz-address-input') as HTMLInputElement)?.value.trim() || '';
    const email = (document.getElementById('biz-email-input') as HTMLInputElement)?.value.trim() || '';
    const phone = (document.getElementById('biz-phone-input') as HTMLInputElement)?.value.trim() || '';
    const hours = (document.getElementById('biz-hours-input') as HTMLInputElement)?.value.trim() || '';
    const tz = (document.getElementById('biz-timezone-input') as HTMLInputElement)?.value.trim() || '';

    if (!name && !email) {
      this.showToast('Please provide a business name or contact email.', 'error');
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving to Database...';
    }

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name, description: desc, industry, address: addr,
          supportEmail: email, supportPhone: phone,
          businessHours: hours, timezone: tz
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (!this.data.business) this.data.business = {} as any;
        this.data.business.name = name;
        this.data.business.description = desc;
        this.data.business.industry = industry;
        this.data.business.address = addr;
        this.data.business.supportEmail = email;
        this.data.business.supportPhone = phone;
        this.data.business.businessHours = hours;
        this.data.business.timezone = tz;

        this.saveDataLocally();
        this.renderOverview();
        this.renderSettings();
        this.showToast('Business profile permanently saved to database!', 'success');
      } else {
        this.showToast(`Failed to save: ${data.message || 'Database error'}`, 'error');
      }
    } catch (err: any) {
      this.showToast(`Network error saving profile: ${err.message}`, 'error');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
    }
  }

  async handleTeamInvite(): Promise<void> {
    const nameInput = document.getElementById('invite-name-input') as HTMLInputElement;
    const emailInput = document.getElementById('invite-email-input') as HTMLInputElement;
    const roleSelect = document.getElementById('invite-role-select') as HTMLSelectElement;

    const name = nameInput ? nameInput.value.trim() : '';
    const email = emailInput ? emailInput.value.trim() : '';
    const role = roleSelect ? roleSelect.value : 'Agent';

    if (!name || !email || !email.includes('@')) {
      this.showToast('Please provide a valid colleague name and email.', 'error');
      return;
    }

    try {
      const res = await fetch('/api/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, role })
      });
      const data = await res.json();
      if (res.ok && data.success && data.teamMember) {
        if (!this.data.team) this.data.team = [];
        this.data.team.push(data.teamMember);
        this.saveDataLocally();
        this.renderSettings();
        if (nameInput) nameInput.value = '';
        if (emailInput) emailInput.value = '';
        this.showToast(`Team invitation for ${name} permanently saved in database!`, 'success');
      } else {
        this.showToast(`Failed to add team member: ${data.message || 'Database error'}`, 'error');
      }
    } catch (err: any) {
      this.showToast(`Network error adding team member: ${err.message}`, 'error');
    }
  }

  openWhatsAppConnectModal(): void {
    const connectOptions = {
      lang: (this.currentLanguage === 'hi' ? 'hi' : 'en') as 'en' | 'hi',
      onConnectOfficial: () => this.connectMetaWhatsApp(),
      onConnectLinked: () => {
        this.closeModal('whatsapp-connect-modal');
        this.openOnboardingLinkModal();
      },
    };

    if (typeof window !== 'undefined' && typeof (window as any).__openFlowPilotConnectModal === 'function') {
      (window as any).__openFlowPilotConnectModal(connectOptions);
      return;
    }

    if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.getElementById('whatsapp-connect-modal-root')) {
      (window as any).__pendingFlowPilotConnectModal = connectOptions;
      return;
    }

    const modal = document.getElementById('whatsapp-connect-modal');
    if (modal) modal.classList.remove('hidden');
  }

  async connectMetaWhatsApp(): Promise<void> {
    const waData = {
      status: 'connected',
      provider: 'meta_cloud_api',
      phoneNumber: this.data.whatsapp?.phoneNumber || '+1 555-640-4830',
      phoneNumberId: this.data.whatsapp?.phoneNumberId || '1397511970116821',
      wabaId: this.data.whatsapp?.wabaId || '28339641399044322',
      webhookVerified: true,
      lastConnectedAt: new Date().toISOString(),
      graphApiVersion: 'v21.0'
    };

    try {
      const res = await fetch('/api/whatsapp/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(waData)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        this.data.whatsapp = data.whatsapp || waData;
        this.saveDataLocally();
        this.closeModal('whatsapp-connect-modal');
        this.updateWhatsAppUI();
        this.showDashboard('overview');
        this.showToast('Official Meta WhatsApp Business account connected and saved in database.', 'success');
      } else {
        this.showToast(`Failed to connect WhatsApp: ${data.message || 'Database error'}`, 'error');
      }
    } catch (err: any) {
      this.showToast(`Network error connecting WhatsApp: ${err.message}`, 'error');
    }
  }

  confirmDisconnectWhatsApp(): void {
    this.showConfirmation(
      'Disconnect WhatsApp Account',
      'Are you sure you want to disconnect? Incoming customer messages will no longer be received until reconnected.',
      async () => {
        try {
          const response = await fetch('/api/whatsapp/disconnect', { method: 'POST' });
          if (!response.ok) throw new Error('Disconnect request failed');
          this.data.whatsapp = {
            status: 'not_connected',
            provider: 'meta_cloud_api',
            phoneNumber: '',
            phoneNumberId: '',
            wabaId: '',
            webhookVerified: false,
            lastConnectedAt: null,
            graphApiVersion: 'v21.0'
          };
          this.saveDataLocally();
          this.updateWhatsAppUI();
          this.showToast('WhatsApp account disconnected.', 'info');
        } catch {
          this.showToast('Could not disconnect WhatsApp. Please try again.', 'error');
        }
      }
    );
  }

  openAuthModal(mode: 'signin' | 'signup' = 'signin'): void {
    const authOptions = {
      lang: (this.currentLanguage === 'hi' ? 'hi' : 'en') as 'en' | 'hi',
      onNavigateLegal: (section: 'terms-of-service' | 'privacy-policy' | 'data-deletion') => {
        this.closeModal('auth-modal');
        this.navigateTo(`/legal#${section}`);
      },
      onAuthSuccess: async ({ user, email, isSignUp }: { user: any; email: string; isSignUp: boolean }) => {
        await this.completeAuthentication(user, email, isSignUp);
      },
    };

    if (typeof window !== 'undefined' && typeof (window as any).__openFlowPilotAuthModal === 'function') {
      (window as any).__openFlowPilotAuthModal(mode, authOptions);
      return;
    }

    if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.getElementById('auth-modal-root')) {
      (window as any).__pendingFlowPilotAuthModal = { mode, options: authOptions };
      return;
    }

    const modal = document.getElementById('auth-modal');
    const title = document.getElementById('auth-modal-title');
    const nameCont = document.getElementById('auth-name-container');
    const submitBtn = document.getElementById('auth-submit-btn');
    const toggleLabel = document.getElementById('auth-toggle-label');
    const toggleBtn = document.getElementById('auth-toggle-btn');
    const errorAlert = document.getElementById('auth-error-alert');
    const credStep = document.getElementById('auth-credentials-step');

    if (!modal) return;
    if (errorAlert) errorAlert.classList.add('hidden');
    if (credStep) credStep.classList.remove('hidden');

    const legalNotice = document.getElementById('auth-legal-notice');

    if (mode === 'signup') {
      if (title) title.textContent = 'Create FlowPilot AI Account';
      if (nameCont) nameCont.classList.remove('hidden');
      if (submitBtn) submitBtn.textContent = 'Create Account';
      if (toggleLabel) toggleLabel.textContent = 'Already have an account?';
      if (toggleBtn) toggleBtn.textContent = 'Sign In';
      if (legalNotice) legalNotice.classList.remove('hidden');
    } else {
      if (title) title.textContent = 'Sign In to FlowPilot AI';
      if (nameCont) nameCont.classList.add('hidden');
      if (submitBtn) submitBtn.textContent = 'Sign In';
      if (toggleLabel) toggleLabel.textContent = "Don't have an account?";
      if (toggleBtn) toggleBtn.textContent = 'Sign Up';
      if (legalNotice) legalNotice.classList.add('hidden');
    }

    modal.classList.remove('hidden');
  }

  toggleAuthMode(): void {
    const nameCont = document.getElementById('auth-name-container');
    const isSignUp = nameCont && !nameCont.classList.contains('hidden');
    this.openAuthModal(isSignUp ? 'signin' : 'signup');
  }

  async handleAuthSubmit(): Promise<void> {
    const emailInput = document.getElementById('auth-email-input') as HTMLInputElement;
    const nameInput = document.getElementById('auth-name-input') as HTMLInputElement;
    const nameCont = document.getElementById('auth-name-container');
    const errorAlert = document.getElementById('auth-error-alert');
    const submitBtn = document.getElementById('auth-submit-btn') as HTMLButtonElement;

    const email = emailInput ? emailInput.value.trim() : '';
    const name = nameInput ? nameInput.value.trim() : 'Business Owner';
    const isSignUp = nameCont && !nameCont.classList.contains('hidden');

    if (!email || !email.includes('@')) {
      if (errorAlert) {
        errorAlert.textContent = 'Please enter a valid email address.';
        errorAlert.classList.remove('hidden');
      }
      return;
    }

    if (isSignUp && !name) {
      if (errorAlert) {
        errorAlert.textContent = 'Please enter your full name.';
        errorAlert.classList.remove('hidden');
      }
      return;
    }

    const origText = submitBtn ? submitBtn.textContent : (isSignUp ? 'Create Account' : 'Sign In');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = isSignUp ? 'Creating Account...' : 'Signing In...';
    }

    try {
      const endpoint = isSignUp ? '/api/auth/signup' : '/api/auth/signin';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          fullName: name,
          name
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        if (errorAlert) {
          errorAlert.textContent = data.message || 'Authentication failed. Please try again.';
          errorAlert.classList.remove('hidden');
        }
        return;
      }

      await this.completeAuthentication(data.user, email, Boolean(isSignUp), name);
    } catch (e: any) {
      if (errorAlert) {
        errorAlert.textContent = 'Network error during authentication. Please try again.';
        errorAlert.classList.remove('hidden');
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
    }
  }

  async completeAuthentication(user: any, email: string, isSignUp: boolean, fallbackName: string = 'Business Owner'): Promise<void> {
    if (user) {
      this.data.user = user;
    } else {
      this.data.user = {
        id: 'u-' + Date.now(),
        email,
        fullName: fallbackName || 'Business Owner',
        role: 'owner',
        isEmailVerified: true,
        emailVerifiedAt: new Date().toISOString(),
        onboardingCompleted: !isSignUp,
        onboardingStatus: isSignUp ? 'onboarding_pending' : 'meta_connected'
      };
    }

    this.isAuthenticated = true;
    try {
      localStorage.setItem('flowpilot_auth', 'true');
      localStorage.setItem('flowpilot_user_email', email);
    } catch (e) {}

    this.saveDataLocally();
    await this.syncWithBackend();

    this.closeModal('auth-modal');
    this.renderSettings();
    this.showToast(isSignUp ? 'Account created successfully! Welcome to FlowPilot AI.' : 'Signed in successfully! Welcome back.', 'success');
    const targetUrl = this.validateInternalReturnUrl(this.returnUrl) ||
      this.validateInternalReturnUrl(new URLSearchParams(window.location.search).get('returnUrl')) ||
      this.validateInternalReturnUrl(new URLSearchParams(window.location.search).get('redirect')) ||
      (this.isOnboardingRequired() ? '/onboarding' : '/dashboard');
    this.returnUrl = null;
    this.navigateTo(targetUrl);
  }

  closeModal(id: string): void {
    if (id === 'auth-modal' && typeof window !== 'undefined') {
      (window as any).__pendingFlowPilotAuthModal = null;
      (window as any).__closeFlowPilotAuthModal?.();
    }
    if (id === 'whatsapp-connect-modal' && typeof window !== 'undefined') {
      (window as any).__pendingFlowPilotConnectModal = null;
      (window as any).__closeFlowPilotConnectModal?.();
    }
    if (id === 'modal-onboarding-link' && typeof window !== 'undefined') {
      (window as any).__pendingFlowPilotLinkWhatsAppModal = null;
      (window as any).__closeFlowPilotLinkWhatsAppModal?.();
    }
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  closeAllModals(): void {
    if (typeof window !== 'undefined') {
      (window as any).__pendingFlowPilotAuthModal = null;
      (window as any).__closeFlowPilotAuthModal?.();
      (window as any).__pendingFlowPilotConnectModal = null;
      (window as any).__closeFlowPilotConnectModal?.();
      (window as any).__pendingFlowPilotLinkWhatsAppModal = null;
      (window as any).__closeFlowPilotLinkWhatsAppModal?.();
    }
    if (typeof (this as any).stopLinkedDevicePolling === 'function') {
      (this as any).stopLinkedDevicePolling();
    }
    document.querySelectorAll('#auth-modal, #whatsapp-connect-modal, #kb-item-modal, #confirm-modal, #modal-onboarding-meta, #modal-onboarding-link, #modal-connect-whatsapp-advanced').forEach(m => {
      m.classList.add('hidden');
    });
  }

  showConfirmation(title: string, message: string, callback: () => void): void {
    const modal = document.getElementById('confirm-modal');
    const titleEl = document.getElementById('confirm-modal-title');
    const msgEl = document.getElementById('confirm-modal-message');

    if (!modal) return;
    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;

    this.confirmCallback = callback;
    modal.classList.remove('hidden');
  }

  showToast(message: string, type: 'success' | 'error' | 'info' | 'warning' = 'success'): void {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast-enter p-3 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-lg flex items-center justify-between gap-3 pointer-events-auto border border-slate-800';

    let icon = '<svg class="w-4 h-4 text-emerald-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>';
    if (type === 'error') {
      icon = '<svg class="w-4 h-4 text-red-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>';
    } else if (type === 'info') {
      icon = '<svg class="w-4 h-4 text-sky-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
    }

    toast.innerHTML = `
      <div class="flex items-center gap-2">
        ${icon}
        <span>${this.escapeHtml(message)}</span>
      </div>
      <button type="button" class="text-slate-400 hover:text-white p-0.5" aria-label="Close toast">
        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
      </button>
    `;

    toast.querySelector('button')?.addEventListener('click', () => {
      toast.remove();
    });

    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 4000);
  }

  displayPhoneNumber(phone?: string | null): string {
    if (!phone || !phone.trim() || phone === 'undefined' || phone === 'null') {
      return 'Phone number unavailable';
    }
    return phone.trim();
  }

  escapeHtml(str: string): string {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  formatStatus(status: string): string {
    const isHi = this.currentLanguage === 'hi';
    switch (status) {
      case 'new': return isHi ? 'नया' : 'New';
      case 'interested': return isHi ? 'इच्छुक' : 'Interested';
      case 'follow_up': return isHi ? 'फॉलो-अप' : 'Follow-Up';
      case 'converted': return isHi ? 'ग्राहक बना' : 'Converted';
      default: return status;
    }
  }

  getStatusBadgeHtml(status: string): string {
    const formatted = this.formatStatus(status);
    let cls = 'badge-new';
    if (status === 'interested') cls = 'badge-interested';
    if (status === 'follow_up') cls = 'badge-followup';
    if (status === 'converted') cls = 'badge-converted';
    return `<span class="badge ${cls}">${formatted}</span>`;
  }





renderAiAssistant(): void {
  const container = document.getElementById('ai-chat-messages-container');
  if (!container) return;

  if (!this.aiChatHistory || this.aiChatHistory.length === 0) {
    const bizName = this.data.business?.name || 'your business';
    this.aiChatHistory = [
      {
        role: 'assistant',
        content: `👋 Hello! I am your WhatsApp Business AI Assistant for *${bizName}*.\n\nI can answer questions about your business using the information in your knowledge base.\n\nHow can I help you today?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ];
  }

  container.innerHTML = this.aiChatHistory.map((msg, idx) => {
    const isUser = msg.role === 'user';
    return `
      <div class="flex ${isUser ? 'justify-end' : 'justify-start'}">
        <div class="max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 ${isUser ? 'bg-purple-600 text-white rounded-br-xs' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-xs'}">
          <div class="flex items-center justify-between gap-3 mb-1 text-[11px] ${isUser ? 'text-purple-200' : 'text-slate-400'}">
            <span class="font-bold flex items-center gap-1">
              ${isUser ? 'You' : '✨ FlowPilot AI'}
            </span>
            <span>${msg.timestamp || ''}</span>
          </div>
          <div class="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed font-sans">${this.escapeHtml(msg.content)}</div>
          ${!isUser ? `
            <div class="flex items-center gap-2 mt-3 pt-2 border-t border-slate-100 text-[11px]">
              <button type="button" class="btn-chat-copy-text px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium transition-colors" data-msg-idx="${idx}">
                📋 Copy
              </button>
              <button type="button" class="btn-chat-share-wa px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-medium transition-colors" data-msg-idx="${idx}">
                📲 Share WhatsApp
              </button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.btn-chat-copy-text').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-msg-idx') || '0', 10);
      const text = this.aiChatHistory[idx]?.content;
      if (text) navigator.clipboard.writeText(text).then(() => this.showToast('AI response copied to clipboard', 'success')).catch(() => this.showToast('Could not copy to clipboard', 'info'));
    });
  });

  container.querySelectorAll('.btn-chat-share-wa').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-msg-idx') || '0', 10);
      const text = this.aiChatHistory[idx]?.content;
      if (text) this.handleShareOnWhatsApp(text);
    });
  });

  container.scrollTop = container.scrollHeight;
}

async handleSendAiChat(): Promise<void> {
  const inputEl = document.getElementById('ai-chat-input') as HTMLTextAreaElement | null;
  const userText = inputEl?.value?.trim() || '';
  if (!userText) return;

  if (!this.aiChatHistory) this.aiChatHistory = [];

  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  this.aiChatHistory.push({
    role: 'user',
    content: userText,
    timestamp: timeStr
  });

  if (inputEl) inputEl.value = '';
  this.renderAiAssistant();

  const typingIndicator = document.getElementById('ai-chat-typing-indicator');
  typingIndicator?.classList.remove('hidden');

  const tone = (document.getElementById('ai-tone-select') as HTMLSelectElement | null)?.value || 'friendly';
  const language = (document.getElementById('ai-lang-select') as HTMLSelectElement | null)?.value || 'en';

  try {
    const historyPayload = this.aiChatHistory.map(m => ({
      role: m.role,
      content: m.content
    }));

    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: userText,
        conversationHistory: historyPayload,
        tone,
        language
      })
    });

    const data = await res.json();
    typingIndicator?.classList.add('hidden');

    if (data.success && (data.reply || data.content)) {
      const aiReply = data.reply || data.content;
      this.aiChatHistory.push({
        role: 'assistant',
        content: aiReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      this.renderAiAssistant();
    } else {
      this.aiChatHistory.push({
        role: 'assistant',
        content: data.message || 'Sorry, I encountered an issue processing your request. Please try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      this.renderAiAssistant();
    }
  } catch (err) {
    typingIndicator?.classList.add('hidden');
    this.aiChatHistory.push({
      role: 'assistant',
      content: `Network error: ${(err as Error).message}. Please check your connection and try again.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
    this.renderAiAssistant();
  }
}

clearAiChatHistory(): void {
  this.aiChatHistory = [];
  this.renderAiAssistant();
  this.showToast('Chat history cleared', 'info');
}

openConnectWhatsAppModal(): void {
  const modal = document.getElementById('modal-connect-whatsapp-advanced');
  modal?.classList.remove('hidden');
}

async handleConnectWhatsAppSubmit(): Promise<void> {
  const phone = (document.getElementById('conn-input-phone') as HTMLInputElement | null)?.value || '';
  const phoneId = (document.getElementById('conn-input-phone-id') as HTMLInputElement | null)?.value || '';
  const wabaId = (document.getElementById('conn-input-waba-id') as HTMLInputElement | null)?.value || '';
  const token = (document.getElementById('conn-input-token') as HTMLInputElement | null)?.value || '';

  try {
    const res = await fetch('/api/whatsapp/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phoneNumber: phone,
        phoneNumberId: phoneId,
        wabaId,
        accessToken: token
      })
    });

    const data = await res.json();
    if (data.success) {
      this.data.whatsapp = { ...(this.data.whatsapp || {}), ...data.whatsapp, status: 'connected' };
      document.getElementById('modal-connect-whatsapp-advanced')?.classList.add('hidden');
      this.updateWhatsAppUI();
      this.showToast('WhatsApp Business account connected successfully!', 'success');
    } else {
      this.showToast(`Connection failed: ${data.message}`, 'error');
    }
  } catch (err) {
    this.showToast(`Error connecting WhatsApp: ${(err as Error).message}`, 'error');
  }
}

handleShareOnWhatsApp(text: string, targetPhone: string | null = null): void {
  if (!text || !text.trim()) {
    this.showToast('No message text to share', 'warning');
    return;
  }

  const encoded = encodeURIComponent(text.trim());
  let targetUrl = '';

  if (targetPhone) {
    const cleanDigits = targetPhone.replace(/\D/g, '');
    targetUrl = `https://wa.me/${cleanDigits}?text=${encoded}`;
  } else {
    targetUrl = `https://api.whatsapp.com/send?text=${encoded}`;
  }

  // Check for native navigator.share on supported mobile devices
  if (navigator.share && !targetPhone) {
    navigator.share({
      title: 'Share on WhatsApp',
      text: text.trim()
    }).catch(() => {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    });
  } else {
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  }

  this.showToast('Opening WhatsApp with your prepared message!', 'success');
}

handleCopyMarketingText(text: string, label = 'Message'): void {
  if (!text || !text.trim()) return;
  navigator.clipboard.writeText(text.trim()).then(() => {
    this.showToast(`${label} copied to clipboard!`, 'success');
  }).catch(() => {
    this.showToast('Could not copy to clipboard', 'warning');
  });
}

isOnboardingRequired(): boolean {
  if (!this.isAuthenticated) return false;
  try {
    if (sessionStorage.getItem('flowpilot_onboarding_skipped')) return false;
  } catch (e) {}

  const u: any = this.data.user || {};
  if (u.onboardingSkipped || u.onboarding_skipped) return false;
  if (u.onboardingCompleted || u.onboarding_completed) return false;

  const status = u.onboardingStatus || u.onboarding_status;
  if (status === 'meta_connected' || status === 'whatsapp_sharing_setup_completed') return false;

  return true;
}

openOnboardingMetaModal(): void {
  const modal = document.getElementById('modal-onboarding-meta');
  modal?.classList.remove('hidden');

  const bizNameInput = document.getElementById('onb-meta-biz-name') as HTMLInputElement | null;
  if (bizNameInput) {
    bizNameInput.value = this.data.business?.name || (this.data.user?.fullName ? `${this.data.user.fullName}'s Business` : 'FlowPilot Business');
  }
}

switchOnboardingLinkTab(tab: string): void {
  if (tab === 'manual') return;
  this.startLinkedDevicePolling();
}

stopLinkedDevicePolling(): void {
  if (this.linkedDevicePollTimer) {
    clearInterval(this.linkedDevicePollTimer);
    this.linkedDevicePollTimer = null;
  }
}

async refreshLinkedDeviceQr(): Promise<void> {
  const loading = document.getElementById('onb-qr-loading');
  const img = document.getElementById('onb-qr-image') as HTMLImageElement | null;
  const status = document.getElementById('onb-qr-status');
  const timer = document.getElementById('onb-qr-timer');
  if (loading) loading.classList.remove('hidden');
  if (img) img.classList.add('hidden');
  if (timer) timer.textContent = '';
  if (status) status.innerHTML = '<span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span><span>Refreshing QR code...</span>';

  try {
    const res = await fetch('/api/whatsapp/device/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ forceNew: true, userId: this.data.user?.id || 'default' })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      if (loading) loading.classList.add('hidden');
      if (status) {
        status.innerHTML = `<span class="w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-600 text-[11px]">${data.error || 'Failed to initialize session'}</span>`;
      }
      return;
    }
    await this.fetchLinkedDeviceStatusOnce();
  } catch (err) {
    console.error('Failed to refresh QR:', err);
    if (loading) loading.classList.add('hidden');
    if (status) {
      status.innerHTML = `<span class="w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-600 text-[11px]">Network error: ${(err as Error).message}</span>`;
    }
  }
}

async fetchLinkedDeviceStatusOnce(): Promise<void> {
  const userId = this.data.user?.id || 'default';
  try {
    const res = await fetch(`/api/whatsapp/device/qr?userId=${encodeURIComponent(userId)}`);
    const img = document.getElementById('onb-qr-image') as HTMLImageElement | null;
    const loading = document.getElementById('onb-qr-loading');
    const timer = document.getElementById('onb-qr-timer');
    const status = document.getElementById('onb-qr-status');

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      if (loading) loading.classList.add('hidden');
      if (status) {
        status.innerHTML = `<span class="w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-600 text-[11px]">${errData.error || `Server error (${res.status})`}</span>`;
      }
      return;
    }

    const data = await res.json();
    if (!data.success) {
      if (loading) loading.classList.add('hidden');
      if (status) {
        status.innerHTML = `<span class="w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-600 text-[11px]">${data.error || 'Connection failed'}</span>`;
      }
      return;
    }

    if (data.isConnected) {
      this.stopLinkedDevicePolling();
      if (loading) loading.classList.add('hidden');
      if (img) img.classList.add('hidden');
      if (timer) timer.textContent = '';
      if (status) {
        status.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-500"></span><span class="text-emerald-700 font-bold">Connected successfully!</span>';
      }
      await this.handleLinkedDeviceAutoConnect(data);
      return;
    }

    if (data.isQrReady && data.qrDataUrl) {
      if (img) {
        img.src = data.qrDataUrl;
        img.classList.remove('hidden');
      }
      if (loading) loading.classList.add('hidden');
      if (timer) timer.textContent = `Expires in ${data.qrExpiresInSeconds}s`;
      if (status) status.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span><span>Scan QR code with WhatsApp</span>';

      // Auto-refresh when QR countdown reaches zero
      if (data.qrExpiresInSeconds <= 1 && !this.isAutoRefreshingQr) {
        this.isAutoRefreshingQr = true;
        setTimeout(async () => {
          try {
            await this.refreshLinkedDeviceQr();
          } finally {
            this.isAutoRefreshingQr = false;
          }
        }, 1500);
      }
    } else if (data.status === 'pairing_code_ready') {
      if (loading) loading.classList.add('hidden');
      if (status) status.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span><span>Enter pairing code in WhatsApp</span>';
    } else {
      if (status) status.innerHTML = '<span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span><span>Initializing WhatsApp session...</span>';
    }
  } catch (e) {
    const status = document.getElementById('onb-qr-status');
    if (status && !(document.getElementById('onb-qr-image') as HTMLImageElement | null)?.src) {
      status.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span><span>Connecting to WhatsApp gateway...</span>`;
    }
  }
}

startLinkedDevicePolling(): void {
  this.stopLinkedDevicePolling();

  const userId = this.data.user?.id || 'default';
  fetch('/api/whatsapp/device/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ forceNew: false, userId })
  }).then(() => {
    this.fetchLinkedDeviceStatusOnce();
  }).catch(() => {});

  this.linkedDevicePollTimer = setInterval(() => {
    const modal = document.getElementById('modal-onboarding-link');
    const viewQr = document.getElementById('view-onb-link-qr');
    if (!modal || modal.classList.contains('hidden') || viewQr?.classList.contains('hidden')) {
      this.stopLinkedDevicePolling();
      return;
    }
    this.fetchLinkedDeviceStatusOnce();
  }, 2000);
}

async handleLinkedDeviceAutoConnect(deviceData: any): Promise<void> {
  try {
    const res = await fetch('/api/onboarding/connect-linked-device', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: this.data.user?.id,
        phoneNumber: deviceData.connectedPhone,
        businessName: deviceData.connectedName || this.data.business?.name || 'FlowPilot Business'
      })
    });
    const data = await res.json();
    if (data.success) {
      if (this.data.user) {
        this.data.user.onboardingCompleted = true;
        this.data.user.onboarding_completed = true;
        this.data.user.onboardingStatus = 'meta_connected';
        this.data.user.onboarding_status = 'meta_connected';
        this.data.user.onboardingSkipped = false;
      }
      this.data.whatsapp = { ...(this.data.whatsapp || {}), ...data.connection, status: 'connected' };
      this.saveDataLocally();

      document.getElementById('modal-onboarding-link')?.classList.add('hidden');
      this.showToast('WhatsApp Linked Device connected successfully!', 'success');
      this.navigateTo('/dashboard');
    }
  } catch (err) {
    console.error('Error connecting linked device:', err);
  }
}

async handleRequestPairingCode(): Promise<void> {
  const phoneInput = document.getElementById('onb-pairing-phone') as HTMLInputElement | null;
  const codeBox = document.getElementById('onb-pairing-code-box');
  const codeDisplay = document.getElementById('onb-pairing-code-display');
  const submitBtn = document.getElementById('onb-pairing-submit-btn') as HTMLButtonElement | null;

  const rawPhone = phoneInput?.value?.trim() || '';
  const cleanPhone = rawPhone.replace(/[^\d+]/g, '');
  const digitsOnly = cleanPhone.replace(/\D/g, '');

  if (!digitsOnly || digitsOnly.length < 7) {
    this.showToast('Please enter a valid phone number with country code (e.g. +1 555-640-4830 or +91 9876543210).', 'warning');
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Generating...';
  }

  try {
    const res = await fetch('/api/whatsapp/device/pairing-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phoneNumber: cleanPhone,
        userId: this.data.user?.id || 'default'
      })
    });
    const data = await res.json();
    if (data.success && data.pairingCode) {
      if (codeDisplay) codeDisplay.textContent = data.pairingCode;
      if (codeBox) codeBox.classList.remove('hidden');
      this.showToast('Pairing code generated! Enter this code in WhatsApp on your phone.', 'success');
      this.startLinkedDevicePolling();
    } else {
      this.showToast(data.message || data.error || 'Failed to get pairing code', 'error');
    }
  } catch (err) {
    this.showToast('Network error generating pairing code: ' + (err as Error).message, 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Get Code';
    }
  }
}

async handleVerifyMetaCredentials(prefix: string = 'onb'): Promise<void> {
  const phoneId = (document.getElementById(prefix === 'onb' ? 'onb-meta-phone-id' : 'conn-input-phone-id') as HTMLInputElement | null)?.value?.trim();
  const wabaId = (document.getElementById(prefix === 'onb' ? 'onb-meta-waba-id' : 'conn-input-waba-id') as HTMLInputElement | null)?.value?.trim();
  const token = (document.getElementById(prefix === 'onb' ? 'onb-meta-token' : 'conn-input-token') as HTMLInputElement | null)?.value?.trim();
  const btn = document.getElementById(prefix === 'onb' ? 'onb-meta-verify-btn' : 'conn-verify-btn') as HTMLButtonElement | null;
  const resultBox = document.getElementById(prefix === 'onb' ? 'onb-meta-verify-result' : 'conn-verify-result');

  if (!phoneId) {
    this.showToast('Phone Number ID is required to verify credentials.', 'warning');
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Verifying with Meta...';
  }

  try {
    const res = await fetch('/api/whatsapp/verify-meta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phoneNumberId: phoneId,
        wabaId,
        accessToken: token
      })
    });
    const data = await res.json();

    if (resultBox) {
      resultBox.classList.remove('hidden');
      if (data.valid) {
        resultBox.className = 'text-xs p-3 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-950 space-y-1';
        resultBox.innerHTML = `
          <div class="font-bold flex items-center gap-1.5 text-emerald-800">
            <svg class="w-4 h-4 fill-current" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/></svg>
            <span>Meta Credentials Verified Successfully!</span>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-1 text-[11px]">
            <div>Verified Name: <strong class="text-slate-800">${data.verifiedName || 'Verified'}</strong></div>
            <div>Phone: <strong class="text-slate-800">${data.displayPhoneNumber || phoneId}</strong></div>
            <div>Quality Rating: <span class="px-1.5 py-0.5 rounded bg-emerald-100 font-bold text-emerald-800">${data.qualityRating || 'HIGH'}</span></div>
            <div>Status: <span class="px-1.5 py-0.5 rounded bg-emerald-100 font-bold text-emerald-800">${data.codeVerificationStatus || 'VERIFIED'}</span></div>
          </div>
        `;
        this.showToast('Meta Cloud API credentials verified live!', 'success');
      } else {
        resultBox.className = 'text-xs p-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-950 space-y-1';
        resultBox.innerHTML = `
          <div class="font-bold flex items-center gap-1.5 text-rose-800">
            <svg class="w-4 h-4 fill-current" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/></svg>
            <span>Verification Failed (${data.code || 'Error'})</span>
          </div>
          <p class="text-[11px] text-rose-800">${data.error || 'Invalid credentials'}</p>
          ${data.recommendation ? `<p class="text-[11px] text-rose-700 bg-white/70 p-2 rounded border border-rose-200 mt-1"><strong>Action needed:</strong> ${data.recommendation}</p>` : ''}
        `;
        this.showToast('Meta credential check failed: ' + (data.error || 'Check details'), 'error');
      }
    }
  } catch (err) {
    this.showToast('Verification network error: ' + (err as Error).message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Test Credentials Live →';
    }
  }
}

openOnboardingLinkModal(): void {
  const linkOptions = {
    userId: this.data.user?.id || 'default',
    businessName: this.data.business?.name || 'FlowPilot Business',
    lang: (this.currentLanguage === 'hi' ? 'hi' : 'en') as 'en' | 'hi',
  };

  if (
    typeof window !== 'undefined' &&
    typeof window.__openFlowPilotLinkWhatsAppModal === 'function'
  ) {
    window.__openFlowPilotLinkWhatsAppModal(linkOptions);
    return;
  }

  if (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    document.getElementById('link-whatsapp-modal-root')
  ) {
    window.__pendingFlowPilotLinkWhatsAppModal = linkOptions;
    return;
  }

  const modal = document.getElementById('modal-onboarding-link');
  modal?.classList.remove('hidden');

  // Reset pairing code display and input
  const pairingBox = document.getElementById('onb-pairing-code-box');
  if (pairingBox) pairingBox.classList.add('hidden');
  const pairingInput = document.getElementById('onb-pairing-phone') as HTMLInputElement | null;
  if (pairingInput) pairingInput.value = '';

  // Start polling Baileys Linked Device QR & Connection status
  this.startLinkedDevicePolling();
}

async handleOnboardingMetaSubmit(): Promise<void> {
  const bizName = (document.getElementById('onb-meta-biz-name') as HTMLInputElement | null)?.value || '';
  const phone = (document.getElementById('onb-meta-phone') as HTMLInputElement | null)?.value || '';
  const phoneId = (document.getElementById('onb-meta-phone-id') as HTMLInputElement | null)?.value || '';
  const wabaId = (document.getElementById('onb-meta-waba-id') as HTMLInputElement | null)?.value || '';
  const token = (document.getElementById('onb-meta-token') as HTMLInputElement | null)?.value || '';

  const submitBtn = document.getElementById('onb-meta-submit-btn') as HTMLButtonElement | null;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Authenticating with Meta...';
  }

  try {
    const res = await fetch('/api/onboarding/connect-meta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: this.data.user?.id,
        businessName: bizName,
        phoneNumber: phone,
        phoneNumberId: phoneId,
        wabaId,
        accessToken: token
      })
    });

    const data = await res.json();
    if (data.success) {
      if (this.data.user) {
        this.data.user.onboardingCompleted = true;
        this.data.user.onboarding_completed = true;
        this.data.user.onboardingStatus = 'meta_connected';
        this.data.user.onboarding_status = 'meta_connected';
        this.data.user.onboardingSkipped = false;
        this.data.user.onboarding_skipped = false;
      }
      if (bizName && this.data.business) this.data.business.name = bizName;
      this.data.whatsapp = { ...(this.data.whatsapp || {}), ...data.connection, status: 'connected' };
      this.saveDataLocally();

      document.getElementById('modal-onboarding-meta')?.classList.add('hidden');
      this.showToast('Official Meta WhatsApp Business Account connected!', 'success');
      this.navigateTo('/dashboard');
    } else {
      this.showToast(`Connection error: ${data.message}`, 'error');
    }
  } catch (err) {
    this.showToast(`Network error: ${(err as Error).message}`, 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Save & Complete Setup';
    }
  }
}

async handleOnboardingLinkSubmit(): Promise<void> {
  // Legacy manual share link submission removed in favor of Baileys Linked Device
  this.startLinkedDevicePolling();
}

async handleOnboardingSkip(): Promise<void> {
  try {
    sessionStorage.setItem('flowpilot_onboarding_skipped', 'true');
  } catch (e) {}

  if (this.data.user) {
    this.data.user.onboardingSkipped = true;
    this.data.user.onboarding_skipped = true;
    this.saveDataLocally();
  }

  fetch('/api/onboarding/skip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: this.data.user?.id, email: this.data.user?.email })
  }).catch(() => {});

  this.showToast('Setup skipped for now. Connect anytime from the dashboard.', 'info');
  this.navigateTo('/dashboard');
}

}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    (window as any).flowPilotApp = new FlowPilotApp();
  });
}
