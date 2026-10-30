/**
 * FlowPilot AI - Client Application Logic
 * Minimal, modern SaaS platform for WhatsApp Business automation.
 */

import { getSavedLanguage, t } from './i18n.js';

// --- INITIAL STATE & DATABASE CACHE ---
const DEFAULT_DATA = {
  business: {
    id: "b101-0001",
    name: "Apex Academy & Wellness",
    industry: "Education & Local Services",
    supportEmail: "hello@apexacademy.com",
    supportEmailVerified: false,
    supportPhone: "+1 (555) 234-5678",
    timezone: "America/New_York (EST)",
    businessHours: "Mon-Fri: 9:00 AM - 6:00 PM, Sat: 10:00 AM - 4:00 PM",
    currency: "USD"
  },
  user: {
    id: "u101-0001",
    email: "owner@apexacademy.com",
    fullName: "Elena Vance",
    role: "owner",
    isEmailVerified: false,
    emailVerifiedAt: null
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
    welcomeMessage: "Hello! Thanks for reaching out to Apex Academy. How can we help you today?",
    followupDelayHours: 4,
    followupMessage: "Hi! Just checking in to see if you had any questions or if you would like to book a free diagnostic trial session this Saturday?",
    confidenceThreshold: 0.75
  },
  knowledgeBase: [
    {
      id: "kb-1",
      category: "faq",
      categoryLabel: "FAQ",
      title: "Weekend Batch Schedules & Timings",
      content: "Our weekend batches run Saturdays from 10:00 AM to 2:00 PM and Sundays from 1:00 PM to 5:00 PM. All study modules, weekly practice tests, and 1-on-1 doubt clearing sessions are included.",
      updatedAt: "2026-10-26T10:00:00Z"
    },
    {
      id: "kb-2",
      category: "faq",
      categoryLabel: "FAQ",
      title: "Free Diagnostic Assessment & Trial Class",
      content: "We offer a complimentary 45-minute diagnostic evaluation and trial class for all prospective students every Saturday. Parents can observe the session and meet instructors.",
      updatedAt: "2026-10-26T11:30:00Z"
    },
    {
      id: "kb-3",
      category: "services",
      categoryLabel: "Product / Service",
      title: "Comprehensive 1-on-1 Mentorship Program",
      content: "Personalized tutoring program covering full curriculum, diagnostic progress tracking, recorded lecture access, and dedicated WhatsApp teacher support.",
      updatedAt: "2026-10-26T14:15:00Z"
    },
    {
      id: "kb-4",
      category: "pricing_and_fees",
      categoryLabel: "Pricing & Hours",
      title: "Tuition Fees & Installment Options",
      content: "Full annual program tuition is $950, or payable in 3 quarterly installments of $330 each. Individual 1-on-1 consultation and diagnostic reviews are $75 per session.",
      updatedAt: "2026-10-26T15:00:00Z"
    },
    {
      id: "kb-5",
      category: "pricing_and_fees",
      categoryLabel: "Pricing & Hours",
      title: "Customer Support & Office Hours",
      content: "Our team is available Monday through Friday from 9:00 AM to 6:00 PM EST, and Saturday from 10:00 AM to 4:00 PM EST. Inbound WhatsApp messages received outside hours are answered automatically by FlowPilot AI.",
      updatedAt: "2026-10-26T16:00:00Z"
    }
  ],
  conversations: [
    {
      id: "conv-1",
      contactName: "Sarah Jenkins",
      phoneNumber: "+1 (555) 492-1102",
      status: "interested",
      needsAttention: true,
      isHumanAssigned: false,
      assignedTo: "AI Assistant",
      lastMessagePreview: "Would you like me to book a consultation slot for you this Saturday?",
      lastMessageTime: "10:14 AM",
      messages: [
        {
          id: "msg-101",
          sender: "customer",
          text: "Hi! What are your consultation fees and are you open on Saturdays?",
          timestamp: "10:14 AM",
          deliveryStatus: "read"
        },
        {
          id: "msg-102",
          sender: "ai",
          text: "Hello Sarah! Our initial consultation is $75 (45 minutes). Yes, we're open Saturdays from 10:00 AM to 4:00 PM EST. Would you like me to book a consultation slot for you this Saturday?",
          timestamp: "10:14 AM",
          deliveryStatus: "delivered",
          groundedIn: "Tuition Fees & Installment Options"
        }
      ]
    },
    {
      id: "conv-2",
      contactName: "David Chen",
      phoneNumber: "+1 (555) 883-2941",
      status: "new",
      needsAttention: true,
      isHumanAssigned: true,
      assignedTo: "Admissions Desk (Marcus)",
      lastMessagePreview: "Are you available for a quick 5-minute call?",
      lastMessageTime: "09:50 AM",
      messages: [
        {
          id: "msg-201",
          sender: "customer",
          text: "Hello, I want to discuss a customized payment plan for two students enrolling together.",
          timestamp: "09:45 AM",
          deliveryStatus: "read"
        },
        {
          id: "msg-202",
          sender: "ai",
          text: "Hi David! I've flagged your request for our admissions director. A team member is stepping in right now to assist with sibling discount options.",
          timestamp: "09:46 AM",
          deliveryStatus: "delivered"
        },
        {
          id: "msg-203",
          sender: "human",
          text: "Hi David, this is Marcus from Admissions. I can certainly help set up a tailored sibling installment plan. Are you available for a quick 5-minute call?",
          timestamp: "09:50 AM",
          deliveryStatus: "delivered"
        }
      ]
    },
    {
      id: "conv-3",
      contactName: "Maria Rodriguez",
      phoneNumber: "+1 (555) 302-9988",
      status: "follow_up",
      needsAttention: false,
      isHumanAssigned: false,
      assignedTo: "AI Assistant",
      lastMessagePreview: "Here is the full syllabus outline for our weekend program...",
      lastMessageTime: "Yesterday",
      messages: [
        {
          id: "msg-301",
          sender: "customer",
          text: "Can you send me the curriculum syllabus for the weekend program?",
          timestamp: "Yesterday 4:10 PM",
          deliveryStatus: "read"
        },
        {
          id: "msg-302",
          sender: "ai",
          text: "Hi Maria! Here is the full syllabus outline for our weekend program. Our classes run Saturdays from 10:00 AM to 2:00 PM. Diagnostic trial assessments are held every Saturday. Would you like to reserve a spot?",
          timestamp: "Yesterday 4:11 PM",
          deliveryStatus: "delivered",
          groundedIn: "Weekend Batch Schedules & Timings"
        }
      ]
    },
    {
      id: "conv-4",
      contactName: "Alex Miller",
      phoneNumber: "+1 (555) 120-7744",
      status: "converted",
      needsAttention: false,
      isHumanAssigned: false,
      assignedTo: "AI Assistant",
      lastMessagePreview: "Your enrollment is confirmed and receipt sent to your email.",
      lastMessageTime: "Oct 25",
      messages: [
        {
          id: "msg-401",
          sender: "customer",
          text: "I've completed the enrollment deposit. Thank you for the quick answers!",
          timestamp: "Oct 25 11:30 AM",
          deliveryStatus: "read"
        },
        {
          id: "msg-402",
          sender: "ai",
          text: "Welcome to Apex Academy, Alex! Your enrollment is confirmed and receipt has been sent to your email. We look forward to seeing you Saturday at 10 AM!",
          timestamp: "Oct 25 11:31 AM",
          deliveryStatus: "delivered"
        }
      ]
    }
  ],
  team: [
    {
      id: "tm-1",
      name: "Elena Vance",
      email: "owner@apexacademy.com",
      role: "Owner",
      status: "Active"
    },
    {
      id: "tm-2",
      name: "Marcus Reid",
      email: "marcus@apexacademy.com",
      role: "Manager (Admissions)",
      status: "Active"
    },
    {
      id: "tm-3",
      name: "Chloe Bennett",
      email: "chloe@apexacademy.com",
      role: "Agent (Front Desk)",
      status: "Active"
    }
  ]
};

class FlowPilotApp {
  constructor() {
    this.data = this.loadInitialData();
    this.currentLanguage = getSavedLanguage();
    this.isAuthenticated = false;
    this.resolveSession();
    this.currentView = 'landing';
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
    this.marketingLayoutEl = null;
    this.dashboardLayoutEl = null;
    this.returnUrl = null;

    this.init();
  }

  // --- STORAGE & BACKEND SYNC ---
  loadInitialData() {
    try {
      const stored = localStorage.getItem('flowpilot_db');
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('Could not read from localStorage', e);
    }
    return JSON.parse(JSON.stringify(DEFAULT_DATA));
  }

  saveDataLocally() {
    try {
      localStorage.setItem('flowpilot_db', JSON.stringify(this.data));
    } catch (e) {
      console.error('Error saving to localStorage', e);
    }
  }

  async syncWithBackend() {
    try {
      const res = await fetch('/api/data', { cache: 'no-store' });
      if (res.ok) {
        const backendData = await res.json();
        if (backendData && backendData.business) {
          this.data = backendData;
          this.saveDataLocally();
          this.renderAll();
        }
      }
    } catch (err) {
      // Backend unavailable or running standalone; client state persists via localStorage
    }
  }

  async pollIncomingUpdates() {
    try {
      const res = await fetch('/api/data', { cache: 'no-store' });
      if (!res.ok) return;
      const backendData = await res.json();
      if (!backendData || !backendData.conversations) return;

      const currentConvCount = this.data.conversations?.length || 0;
      const currentMsgCount = (this.data.conversations || []).reduce((acc, c) => acc + (c.messages?.length || 0), 0);
      const newConvCount = backendData.conversations?.length || 0;
      const newMsgCount = (backendData.conversations || []).reduce((acc, c) => acc + (c.messages?.length || 0), 0);

      if (
        currentConvCount !== newConvCount ||
        currentMsgCount !== newMsgCount ||
        backendData.whatsapp?.status !== this.data.whatsapp?.status
      ) {
        this.data = backendData;
        this.saveDataLocally();
        this.updateWhatsAppUI();
        this.renderOverview();
        if (this.activeDashTab === 'inbox') {
          this.renderInbox();
        }
      }
    } catch (e) {
      // Ignore background poll errors
    }
  }

  // --- INITIALIZATION ---
  init() {
    this.setupLayouts();
    this.setupEventListeners();
    this.setupRouting();
    this.handleRouting();
    this.syncWithBackend();

    // Poll for real-time incoming WhatsApp messages every 3.5 seconds when in dashboard
    setInterval(() => {
      if (this.currentView === 'dashboard') {
        this.pollIncomingUpdates();
      }
    }, 3500);
  }

  // --- LAYOUTS & DOM SEPARATION ---
  setupLayouts() {
    const mktTemplate = document.getElementById('public-marketing-layout-template');
    const dashTemplate = document.getElementById('authenticated-dashboard-layout-template');

    if (mktTemplate && mktTemplate.content) {
      this.marketingLayoutEl = mktTemplate.content.firstElementChild.cloneNode(true);
    } else {
      this.marketingLayoutEl = document.getElementById('landing-page-view');
    }

    if (dashTemplate && dashTemplate.content) {
      this.dashboardLayoutEl = dashTemplate.content.firstElementChild.cloneNode(true);
    } else {
      this.dashboardLayoutEl = document.getElementById('dashboard-view');
    }

    if (this.dashboardLayoutEl) {
      this.dashboardLayoutEl.classList.remove('hidden');
    }
  }

  findInLayout(id) {
    const el = document.getElementById(id);
    if (el) return el;
    if (this.marketingLayoutEl) {
      const m = this.marketingLayoutEl.querySelector('#' + id);
      if (m) return m;
    }
    if (this.dashboardLayoutEl) {
      const d = this.dashboardLayoutEl.querySelector('#' + id);
      if (d) return d;
    }
    return null;
  }

  findAllInLayout(selector) {
    const fromDoc = Array.from(document.querySelectorAll(selector));
    const fromMkt = this.marketingLayoutEl ? Array.from(this.marketingLayoutEl.querySelectorAll(selector)) : [];
    const fromDash = this.dashboardLayoutEl ? Array.from(this.dashboardLayoutEl.querySelectorAll(selector)) : [];
    return Array.from(new Set([...fromDoc, ...fromMkt, ...fromDash]));
  }

  resolveSession() {
    try {
      const auth = localStorage.getItem('flowpilot_auth');
      if (auth === 'true' && this.data.user && this.data.user.role !== 'viewer') {
        this.isAuthenticated = true;
      } else {
        this.isAuthenticated = false;
      }
    } catch (e) {
      this.isAuthenticated = false;
    }
  }

  validateInternalReturnUrl(url) {
    if (!url || typeof url !== 'string') return null;
    const trimmed = url.trim();
    if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
      return trimmed;
    }
    return null;
  }

  setupRouting() {
    window.addEventListener('popstate', () => this.handleRouting());
    window.addEventListener('hashchange', () => this.handleRouting());
  }

  navigateTo(path, replace = false) {
    if (replace) {
      window.history.replaceState(null, '', path);
    } else {
      window.history.pushState(null, '', path);
    }
    this.handleRouting();
  }

  getDashboardTabFromUrl() {
    const hash = window.location.hash.toLowerCase().replace('#dash-', '').replace('#', '');
    const validTabs = ['overview', 'inbox', 'knowledge-base', 'automation', 'settings', 'diagnostics'];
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

  handleRouting() {
    const pathname = window.location.pathname;

    if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
      if (!this.isAuthenticated) {
        const requested = pathname + window.location.search + window.location.hash;
        this.returnUrl = this.validateInternalReturnUrl(requested) || '/dashboard';
        window.history.replaceState(null, '', '/');
        this.mountMarketingLayout();
        this.openAuthModal('signin');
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

  mountMarketingLayout() {
    const appRoot = document.getElementById('app-root');
    if (!appRoot || !this.marketingLayoutEl) return;

    this.currentView = 'landing';
    if (appRoot.firstElementChild !== this.marketingLayoutEl) {
      appRoot.replaceChildren(this.marketingLayoutEl);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    this.updateMarketingNavAuthUI();
    this.applyLanguage(this.currentLanguage);
  }

  mountDashboardLayout(tabName) {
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

  updateMarketingNavAuthUI() {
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
  }

  showLanding() {
    this.navigateTo('/');
  }

  showDashboard(tab = 'overview') {
    if (this.currentView === 'dashboard') {
      this.switchDashboardTab(tab);
      window.history.replaceState(null, '', tab !== 'overview' ? `/dashboard#${tab}` : '/dashboard');
      return;
    }
    const target = tab && tab !== 'overview' ? `/dashboard#${tab}` : '/dashboard';
    this.navigateTo(target);
  }

  // --- LANGUAGE MANAGEMENT (ENGLISH / HINDI) ---
  setLanguage(lang) {
    this.currentLanguage = lang;
    try {
      localStorage.setItem('flowpilot_lang', lang);
    } catch (e) {}
    this.applyLanguage(lang);
    this.updateLanguageToggleUI();
    this.renderAll();
    this.showToast(lang === 'hi' ? 'भाषा बदलकर हिंदी कर दी गई है।' : 'Language changed to English.', 'info');
  }

  toggleLanguage() {
    const nextLang = this.currentLanguage === 'en' ? 'hi' : 'en';
    this.setLanguage(nextLang);
  }

  updateLanguageToggleUI() {
    const isHi = this.currentLanguage === 'hi';
    this.findAllInLayout('.lang-toggle-btn').forEach(btn => {
      const enEl = btn.querySelector('.lang-text-en');
      const hiEl = btn.querySelector('.lang-text-hi');
      if (enEl && hiEl) {
        if (isHi) {
          enEl.className = 'lang-text-en text-slate-500 font-normal';
          hiEl.className = 'lang-text-hi font-bold text-sky-600';
        } else {
          enEl.className = 'lang-text-en font-bold text-sky-600';
          hiEl.className = 'lang-text-hi text-slate-500 font-normal';
        }
      }
    });
  }

  applyLanguage(lang) {
    document.documentElement.lang = lang;
    this.updateLanguageToggleUI();

    this.findAllInLayout('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) {
        el.textContent = t(key, lang);
      }
    });

    this.findAllInLayout('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) {
        el.placeholder = t(key, lang);
      }
    });

    const activeTab = this.activeDashTab;
    const titleEl = this.findInLayout('dash-current-section-title');
    if (titleEl) {
      titleEl.textContent = t(`dash_${activeTab === 'knowledge-base' ? 'kb' : activeTab}`, lang);
    }
  }

  switchDashboardTab(tabName) {
    this.activeDashTab = tabName;

    // Update sidebar buttons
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

    // Update section visibility
    this.findAllInLayout('.dash-section').forEach(sec => {
      sec.classList.add('hidden');
    });
    const targetSection = this.findInLayout(`section-${tabName}`);
    if (targetSection) {
      targetSection.classList.remove('hidden');
    }

    const titleMap = {
      'overview': 'Overview',
      'inbox': 'Customer Inbox',
      'knowledge-base': 'Knowledge Base',
      'automation': 'Automation Settings',
      'settings': 'Settings',
      'diagnostics': 'Live Diagnostics'
    };
    const titleEl = this.findInLayout('dash-current-section-title');
    if (titleEl) {
      titleEl.textContent = titleMap[tabName] || 'Dashboard';
    }

    switch (tabName) {
      case 'overview':
        this.renderOverview();
        break;
      case 'inbox':
        this.renderInbox();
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
      case 'diagnostics':
        this.fetchDiagnostics();
        break;
    }
  }

  renderAll() {
    if (this.currentView === 'dashboard') {
      this.updateWhatsAppUI();
      this.updateEmailVerificationUI();
      this.renderOverview();
      this.renderInbox();
      this.renderKnowledgeBase();
      this.renderAutomation();
      this.renderSettings();
    } else {
      this.updateMarketingNavAuthUI();
    }
  }

  // --- RESEND EMAIL VERIFICATION UI ---
  updateEmailVerificationUI() {
    const isVerified = !!(this.data.user && this.data.user.isEmailVerified);
    const isHi = this.currentLanguage === 'hi';
    const pill = document.getElementById('dash-top-email-verified-pill');
    const iconVerified = document.getElementById('dash-top-email-icon-verified');
    const iconUnverified = document.getElementById('dash-top-email-icon-unverified');
    const text = document.getElementById('dash-top-email-verified-text');

    if (pill && text && iconVerified && iconUnverified) {
      if (isVerified) {
        pill.className = 'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer hover:bg-emerald-100 transition-colors';
        iconVerified.classList.remove('hidden');
        iconUnverified.classList.add('hidden');
        text.textContent = isHi ? 'ईमेल सत्यापित' : 'Email Verified';
        pill.title = `${isHi ? 'सत्यापित खाता' : 'Verified account'}: ${this.data.user.email}`;
      } else {
        pill.className = 'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 cursor-pointer hover:bg-amber-100 transition-colors';
        iconVerified.classList.add('hidden');
        iconUnverified.classList.remove('hidden');
        text.textContent = isHi ? 'ईमेल सत्यापित करें' : 'Verify Email';
        pill.title = isHi ? 'रीसेंड के माध्यम से ईमेल सत्यापित करने के लिए क्लिक करें' : 'Click to verify your email via Resend';
      }
    }
  }

  // --- WHATSAPP CONNECTION STATUS ---
  updateWhatsAppUI() {
    const isConnected = this.data.whatsapp && this.data.whatsapp.status === 'connected';
    const isSandbox = this.data.whatsapp && this.data.whatsapp.isSandbox;
    const phone = this.data.whatsapp?.phoneNumber || '+1 (555) 019-2830';
    const isHi = this.currentLanguage === 'hi';

    // Top Bar Pill
    const topPill = document.getElementById('dash-top-wa-pill');
    const topText = document.getElementById('dash-top-wa-text');
    if (topPill && topText) {
      if (isConnected) {
        topPill.className = 'hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200';
        const label = isSandbox ? (isHi ? 'सैंडबॉक्स कनेक्टेड' : 'Sandbox Connected') : (isHi ? 'व्हाट्सएप चालू है' : 'WhatsApp Live');
        topPill.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500"></span><span>${label}</span>`;
      } else {
        topPill.className = 'hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200';
        topPill.innerHTML = `<span class="w-2 h-2 rounded-full bg-slate-400"></span><span>${isHi ? 'कनेक्ट नहीं है' : 'Not Connected'}</span>`;
      }
    }

    // Overview Card
    const cardTag = document.getElementById('dash-wa-status-tag');
    const cardDesc = document.getElementById('dash-wa-status-desc');
    const cardActionBtn = document.getElementById('dash-wa-action-btn');
    const cardIconBox = document.getElementById('dash-wa-icon-box');

    if (cardTag && cardDesc && cardActionBtn) {
      if (isConnected) {
        cardTag.className = 'badge badge-converted';
        cardTag.textContent = isSandbox ? (isHi ? 'वर्चुअल सैंडबॉक्स कनेक्टेड' : 'Virtual Sandbox Connected') : (isHi ? 'कनेक्टेड' : 'Connected');
        cardDesc.innerHTML = isHi
          ? `मेटा क्लाउड एपीआई के माध्यम से <strong>${this.escapeHtml(phone)}</strong> पर सक्रिय है। ग्राहकों के संदेश प्राप्त करने के लिए तैयार है।`
          : `Active on <strong>${this.escapeHtml(phone)}</strong> via Meta Cloud API. Ready to process incoming customer messages.`;
        cardActionBtn.textContent = isHi ? 'कनेक्शन प्रबंधित करें' : 'Manage Connection';
        cardActionBtn.className = 'btn-secondary text-xs sm:text-sm py-2 px-4 whitespace-nowrap';
        if (cardIconBox) {
          cardIconBox.className = 'w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0';
        }
      } else {
        cardTag.className = 'badge badge-new';
        cardTag.textContent = isHi ? 'कनेक्ट नहीं है' : 'Not Connected';
        cardDesc.textContent = isHi
          ? 'ग्राहकों की पूछताछ प्राप्त करने के लिए मेटा के माध्यम से अपना व्यावसायिक व्हाट्सएप नंबर कनेक्ट करें।'
          : 'Connect your business WhatsApp number through Meta to start receiving customer enquiries.';
        cardActionBtn.textContent = isHi ? 'व्हाट्सएप कनेक्ट करें' : 'Connect WhatsApp';
        cardActionBtn.className = 'btn-primary text-xs sm:text-sm py-2 px-4 whitespace-nowrap';
        if (cardIconBox) {
          cardIconBox.className = 'w-10 h-10 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0';
        }
      }
    }

    // Settings page connection badge
    const settingsBadge = document.getElementById('settings-wa-status-badge');
    const settingsPhone = document.getElementById('settings-wa-phone');
    const settingsConnectBtn = document.getElementById('settings-connect-wa-btn');
    const settingsDisconnectBtn = document.getElementById('settings-disconnect-wa-btn');

    if (settingsBadge && settingsPhone) {
      if (isConnected) {
        settingsBadge.className = 'badge badge-converted';
        settingsBadge.textContent = isSandbox ? (isHi ? 'कनेक्टेड (सैंडबॉक्स)' : 'Connected (Sandbox)') : (isHi ? 'कनेक्टेड (मेटा क्लाउड एपीआई)' : 'Connected (Meta Cloud API)');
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

  // --- TAB 1: OVERVIEW RENDERING ---
  renderOverview() {
    const isHi = this.currentLanguage === 'hi';
    const newEnquiriesCount = this.data.conversations.filter(c => c.status === 'new').length;
    const attentionLeadsCount = this.data.conversations.filter(c => c.needsAttention).length;

    const metricNew = document.getElementById('metric-new-enquiries');
    const metricAttn = document.getElementById('metric-attention-leads');
    const metricAuto = document.getElementById('metric-automation-status');

    if (metricNew) metricNew.textContent = newEnquiriesCount;
    if (metricAttn) metricAttn.textContent = attentionLeadsCount;
    if (metricAuto) {
      metricAuto.textContent = this.data.automation?.autoReplyEnabled ? (isHi ? 'सक्रिय' : 'Active') : (isHi ? 'रुका हुआ' : 'Paused');
    }

    // Recent conversations table
    const tbody = document.getElementById('overview-recent-convs-tbody');
    if (!tbody) return;

    if (!this.data.conversations.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="py-6 text-center text-xs text-slate-400">${isHi ? 'अभी तक कोई बातचीत दर्ज नहीं की गई है।' : 'No conversations recorded yet.'}</td></tr>`;
      return;
    }

    tbody.innerHTML = this.data.conversations.slice(0, 5).map(conv => {
      const statusBadge = this.getStatusBadgeHtml(conv.status);
      const modeHtml = conv.isHumanAssigned
        ? `<span class="inline-flex items-center gap-1 text-xs text-slate-700 font-medium"><svg class="w-3 h-3 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle></svg>${isHi ? 'मानव' : 'Human'} (${this.escapeHtml(conv.assignedTo)})</span>`
        : `<span class="inline-flex items-center gap-1 text-xs text-sky-700 font-medium"><svg class="w-3 h-3 text-sky-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"></path></svg>${isHi ? 'एआई स्वचालित' : 'AI Automated'}</span>`;

      return `
        <tr class="hover:bg-slate-50 transition-colors cursor-pointer" data-open-conv-id="${conv.id}">
          <td class="py-3 px-3 font-semibold text-slate-900">
            <div>${this.escapeHtml(conv.contactName)}</div>
            <div class="text-[11px] text-slate-400 font-normal">${this.escapeHtml(conv.phoneNumber)}</div>
          </td>
          <td class="py-3 px-3">${statusBadge}</td>
          <td class="py-3 px-3">${modeHtml}</td>
          <td class="py-3 px-3 text-xs text-slate-600 max-w-xs truncate">${this.escapeHtml(conv.lastMessagePreview)}</td>
          <td class="py-3 px-3 text-right text-xs text-slate-400">${this.escapeHtml(conv.lastMessageTime)}</td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-open-conv-id]').forEach(row => {
      row.addEventListener('click', () => {
        const id = row.getAttribute('data-open-conv-id');
        this.activeConversationId = id;
        this.showDashboard('inbox');
      });
    });
  }

  // --- TAB 2: INBOX RENDERING ---
  renderInbox() {
    // 1. Filter conversations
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

    // Update inbox badge
    const badgeEl = document.getElementById('dash-nav-inbox-badge');
    const attnCount = this.data.conversations.filter(c => c.needsAttention).length;
    if (badgeEl) badgeEl.textContent = attnCount;

    // Render left list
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
          ? 'bg-sky-50/60 border-l-4 border-slate-900'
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
          this.activeConversationId = item.getAttribute('data-select-conv');
          this.renderInbox();
        });
      });
    }

    // 2. Render right thread
    const activeConv = this.data.conversations.find(c => c.id === this.activeConversationId) || this.data.conversations[0];
    if (!activeConv) return;
    this.activeConversationId = activeConv.id;

    // Header info
    const nameEl = document.getElementById('inbox-active-name');
    const phoneEl = document.getElementById('inbox-active-phone');
    const copyBtn = document.getElementById('inbox-copy-phone-btn');
    const badgeElThread = document.getElementById('inbox-active-status-badge');
    const avatarEl = document.getElementById('inbox-active-avatar');
    const handoverBtnText = document.getElementById('inbox-handover-btn-text');
    const handoverBtn = document.getElementById('inbox-handover-btn');
    const statusSelect = document.getElementById('inbox-change-status-select');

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

    // Handover toggle state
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

    // Messages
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
        // Human agent reply
        return `
          <div class="flex flex-col items-end max-w-lg ml-auto">
            <div class="bubble-outbound-human">
              <div class="flex items-center gap-1 text-[11px] font-semibold text-slate-300 mb-1">
                <svg class="w-3 h-3 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                  <circle cx="9" cy="7" r="4"></circle>
                </svg>
                Staff Reply (Marcus)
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

    // Scroll to bottom
    msgContainer.scrollTop = msgContainer.scrollHeight;
  }

  // --- TAB 3: KNOWLEDGE BASE RENDERING ---
  renderKnowledgeBase() {
    let items = [...(this.data.knowledgeBase || [])];

    // Filter by category
    if (this.kbFilter !== 'all') {
      items = items.filter(it => it.category === this.kbFilter);
    }

    // Search query
    if (this.kbSearchQuery.trim()) {
      const q = this.kbSearchQuery.toLowerCase();
      items = items.filter(it =>
        it.title.toLowerCase().includes(q) ||
        it.content.toLowerCase().includes(q)
      );
    }

    const container = document.getElementById('kb-items-container');
    const emptyState = document.getElementById('kb-empty-state');
    if (!container) return;

    if (!items.length) {
      container.innerHTML = '';
      if (emptyState) emptyState.classList.remove('hidden');
      return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    container.innerHTML = items.map(item => {
      let badgeClass = 'bg-slate-100 text-slate-700';
      if (item.category === 'faq') badgeClass = 'bg-sky-50 text-sky-800 border border-sky-200';
      if (item.category === 'services') badgeClass = 'bg-emerald-50 text-emerald-800 border border-emerald-200';
      if (item.category === 'pricing_and_fees') badgeClass = 'bg-amber-50 text-amber-800 border border-amber-200';

      return `
        <div class="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors shadow-xs">
          <div class="flex items-start justify-between gap-3 mb-2">
            <div>
              <div class="flex items-center gap-2 mb-1">
                <span class="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${badgeClass}">
                  ${this.escapeHtml(item.categoryLabel || item.category)}
                </span>
                <h4 class="font-bold text-slate-900 text-sm">${this.escapeHtml(item.title)}</h4>
              </div>
            </div>
            <div class="flex items-center gap-1">
              <button
                type="button"
                data-kb-edit="${item.id}"
                class="text-xs text-slate-600 hover:text-slate-900 px-2.5 py-1 rounded hover:bg-slate-100 transition-colors font-medium"
              >
                Edit
              </button>
              <button
                type="button"
                data-kb-delete="${item.id}"
                class="text-xs text-red-600 hover:text-red-700 px-2 py-1 rounded hover:bg-red-50 transition-colors font-medium"
              >
                Delete
              </button>
            </div>
          </div>
          <p class="text-xs text-slate-600 leading-relaxed">${this.escapeHtml(item.content)}</p>
        </div>
      `;
    }).join('');

    // Attach edit and delete listeners
    container.querySelectorAll('[data-kb-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-kb-edit');
        this.openKbModal(id);
      });
    });

    container.querySelectorAll('[data-kb-delete]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-kb-delete');
        this.confirmDeleteKbItem(id);
      });
    });
  }

  // --- TAB 4: AUTOMATION RENDERING ---
  renderAutomation() {
    const auto = this.data.automation || DEFAULT_DATA.automation;

    const toggle = document.getElementById('auto-reply-toggle');
    const welcome = document.getElementById('welcome-message-input');
    const delay = document.getElementById('followup-delay-select');
    const followup = document.getElementById('followup-message-input');

    if (toggle) toggle.checked = !!auto.autoReplyEnabled;
    if (welcome) welcome.value = auto.welcomeMessage || '';
    if (delay) delay.value = String(auto.followupDelayHours !== undefined ? auto.followupDelayHours : 4);
    if (followup) followup.value = auto.followupMessage || '';
  }

  // --- TAB 5: SETTINGS RENDERING ---
  renderSettings() {
    const biz = this.data.business || DEFAULT_DATA.business;
    const user = this.data.user || DEFAULT_DATA.user;

    const name = document.getElementById('biz-name-input');
    const ind = document.getElementById('biz-industry-input');
    const email = document.getElementById('biz-email-input');
    const phone = document.getElementById('biz-phone-input');
    const hours = document.getElementById('biz-hours-input');
    const tz = document.getElementById('biz-timezone-input');
    const userEmail = document.getElementById('settings-user-email');

    if (name) name.value = biz.name || '';
    if (ind) ind.value = biz.industry || '';
    if (email) email.value = biz.supportEmail || '';
    if (phone) phone.value = biz.supportPhone || '';
    if (hours) hours.value = biz.businessHours || '';
    if (tz) tz.value = biz.timezone || '';
    if (userEmail) userEmail.textContent = user.email || 'owner@apexacademy.com';

    // Team members
    const tbody = document.getElementById('team-members-tbody');
    if (tbody && this.data.team) {
      tbody.innerHTML = this.data.team.map(m => `
        <tr class="hover:bg-slate-50">
          <td class="py-2 px-3 font-semibold text-slate-800">${this.escapeHtml(m.name)}</td>
          <td class="py-2 px-3 text-slate-500">${this.escapeHtml(m.email)}</td>
          <td class="py-2 px-3 text-slate-600 font-medium">${this.escapeHtml(m.role)}</td>
          <td class="py-2 px-3"><span class="badge badge-converted">${this.escapeHtml(m.status)}</span></td>
        </tr>
      `).join('');
    }

    // Render email verification statuses
    const userVerifiedBadge = document.getElementById('settings-user-verified-badge');
    const userEmailDisplay = document.getElementById('settings-user-email-display');
    const userVerifiedTime = document.getElementById('settings-user-verified-time');
    const verifyUserBtn = document.getElementById('verify-account-email-btn');

    const bizVerifiedBadge = document.getElementById('settings-biz-verified-badge');
    const bizEmailDisplay = document.getElementById('settings-biz-email-display');
    const verifyBizBtn = document.getElementById('verify-biz-email-btn');

    if (userEmailDisplay) userEmailDisplay.textContent = user.email || 'owner@apexacademy.com';
    if (bizEmailDisplay) bizEmailDisplay.textContent = biz.supportEmail || 'hello@apexacademy.com';

    if (userVerifiedBadge) {
      if (user.isEmailVerified) {
        userVerifiedBadge.className = 'badge badge-converted text-[11px]';
        userVerifiedBadge.textContent = 'Verified';
      } else {
        userVerifiedBadge.className = 'badge badge-needs-attention text-[11px]';
        userVerifiedBadge.textContent = 'Unverified';
      }
    }

    if (userVerifiedTime) {
      if (user.isEmailVerified) {
        const dateStr = user.emailVerifiedAt ? new Date(user.emailVerifiedAt).toLocaleString() : 'Recently';
        userVerifiedTime.textContent = `Verified on ${dateStr}`;
        userVerifiedTime.className = 'text-[11px] text-emerald-600 font-medium';
      } else {
        userVerifiedTime.textContent = 'Not verified yet. Verification recommended.';
        userVerifiedTime.className = 'text-[11px] text-slate-400';
      }
    }

    if (verifyUserBtn) {
      verifyUserBtn.textContent = user.isEmailVerified ? 'Re-verify Account Email' : 'Verify Account Email';
    }

    if (bizVerifiedBadge) {
      if (biz.supportEmailVerified) {
        bizVerifiedBadge.className = 'badge badge-converted text-[11px]';
        bizVerifiedBadge.textContent = 'Verified';
      } else {
        bizVerifiedBadge.className = 'badge badge-needs-attention text-[11px]';
        bizVerifiedBadge.textContent = 'Unverified';
      }
    }

    if (verifyBizBtn) {
      verifyBizBtn.textContent = biz.supportEmailVerified ? 'Re-verify Business Email' : 'Verify Business Email';
    }

    this.fetchVerificationHistory();
  }

  // --- EVENT LISTENERS ---
  setupEventListeners() {
    // 1. Navigation & Brand
    this.findInLayout('dash-logo-link')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.navigateTo('/');
    });

    this.findInLayout('dash-view-website-btn')?.addEventListener('click', () => {
      this.navigateTo('/');
    });

    this.findInLayout('overview-goto-inbox-btn')?.addEventListener('click', () => {
      this.showDashboard('inbox');
    });

    // Mobile nav toggle
    const mobileNavBtn = this.findInLayout('mobile-nav-toggle-btn');
    const mobileNavMenu = this.findInLayout('mobile-nav-menu');
    mobileNavBtn?.addEventListener('click', () => {
      mobileNavMenu?.classList.toggle('hidden');
    });

    // Sign In buttons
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

    // Connect WhatsApp buttons
    const handleOpenConnect = () => {
      this.openWhatsAppConnectModal();
    };
    this.findInLayout('nav-connect-btn')?.addEventListener('click', handleOpenConnect);
    this.findInLayout('mobile-nav-connect-btn')?.addEventListener('click', handleOpenConnect);
    this.findInLayout('hero-connect-btn')?.addEventListener('click', handleOpenConnect);
    this.findInLayout('dash-wa-action-btn')?.addEventListener('click', handleOpenConnect);
    this.findInLayout('settings-connect-wa-btn')?.addEventListener('click', handleOpenConnect);
    this.findInLayout('cta-get-started-btn')?.addEventListener('click', handleOpenConnect);

    // Dashboard Sign Out buttons
    const handleSignOut = () => {
      this.isAuthenticated = false;
      try {
        localStorage.removeItem('flowpilot_auth');
        localStorage.removeItem('flowpilot_session');
      } catch (e) {}
      this.data.user = { email: 'guest@example.com', fullName: 'Guest User', role: 'viewer', isEmailVerified: false };
      this.saveDataLocally();
      this.returnUrl = null;
      fetch('/api/auth/signout', { method: 'POST' }).catch(() => {});
      this.showToast('You have signed out.', 'info');
      this.navigateTo('/');
    };
    this.findInLayout('dash-signout-btn')?.addEventListener('click', handleSignOut);
    this.findInLayout('settings-signout-btn')?.addEventListener('click', handleSignOut);

    // Dashboard sidebar tab buttons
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

    // Language Toggle Button Listeners (Desktop, Mobile, Dashboard Header)
    this.findAllInLayout('.lang-toggle-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.toggleLanguage();
      });
    });

    // Inbox Filter Buttons
    this.findAllInLayout('.inbox-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.findAllInLayout('.inbox-filter-btn').forEach(b => {
          b.className = 'inbox-filter-btn px-2.5 py-1 rounded text-xs font-medium text-slate-600 hover:bg-slate-100';
        });
        btn.className = 'inbox-filter-btn active px-2.5 py-1 rounded text-xs font-medium bg-slate-900 text-white';
        this.inboxFilter = btn.getAttribute('data-inbox-filter');
        this.renderInbox();
      });
    });

    // Inbox Search Input
    this.findInLayout('inbox-search-input')?.addEventListener('input', (e) => {
      this.inboxSearchQuery = e.target.value;
      this.renderInbox();
    });

    // Inbox Handover Button (Human vs AI toggle)
    this.findInLayout('inbox-handover-btn')?.addEventListener('click', () => {
      this.toggleHumanHandover();
    });

    // Inbox Status Change Select
    this.findInLayout('inbox-change-status-select')?.addEventListener('change', (e) => {
      const activeConv = this.data.conversations.find(c => c.id === this.activeConversationId);
      if (activeConv) {
        activeConv.status = e.target.value;
        this.saveDataLocally();
        this.renderInbox();
        this.renderOverview();
        this.showToast(`Conversation marked as ${this.formatStatus(e.target.value)}`);
        // Notify backend
        fetch(`/api/conversations/${activeConv.id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: activeConv.status })
        }).catch(() => {});
      }
    });

    // Inbox Reply Form Submit (Manual Human Reply)
    this.findInLayout('inbox-reply-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = this.findInLayout('inbox-reply-input');
      const text = input ? input.value.trim() : '';
      if (!text) return;

      this.sendReplyInActiveConversation(text, 'human');
      if (input) input.value = '';
    });

    // Simulate Customer Enquiry Button (For testing live chat)
    this.findInLayout('inbox-simulate-customer-msg-btn')?.addEventListener('click', () => {
      this.simulateIncomingCustomerEnquiry();
    });

    // Knowledge Base Filter Buttons
    this.findAllInLayout('.kb-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.findAllInLayout('.kb-filter-btn').forEach(b => {
          b.className = 'kb-filter-btn px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100';
        });
        btn.className = 'kb-filter-btn active px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white';
        this.kbFilter = btn.getAttribute('data-kb-filter');
        this.renderKnowledgeBase();
      });
    });

    // Knowledge Base Search
    this.findInLayout('kb-search-input')?.addEventListener('input', (e) => {
      this.kbSearchQuery = e.target.value;
      this.renderKnowledgeBase();
    });

    // Knowledge Base Add Entry Button
    this.findInLayout('kb-add-entry-btn')?.addEventListener('click', () => {
      this.openKbModal();
    });
    this.findInLayout('kb-empty-add-btn')?.addEventListener('click', () => {
      this.openKbModal();
    });

    // Knowledge Base Form Submit
    this.findInLayout('kb-item-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveKbItemFromForm();
    });

    // Automation Settings Form
    this.findInLayout('automation-settings-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveAutomationSettings();
    });

    // Automation Master Toggle Checkbox change
    this.findInLayout('auto-reply-toggle')?.addEventListener('change', (e) => {
      if (this.data.automation) {
        this.data.automation.autoReplyEnabled = e.target.checked;
        this.saveDataLocally();
        this.renderOverview();
        this.showToast(e.target.checked ? 'Automatic AI replies enabled.' : 'Automatic AI replies paused.', 'info');
      }
    });

    // AI Preview Generation
    this.findInLayout('preview-generate-btn')?.addEventListener('click', () => {
      this.generateLiveAiPreview();
    });

    // AI Preview Chips
    this.findAllInLayout('.preview-prompt-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const input = this.findInLayout('preview-query-input');
        if (input) {
          input.value = chip.textContent;
          this.generateLiveAiPreview();
        }
      });
    });

    // Business Profile Form
    this.findInLayout('business-profile-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveBusinessProfile();
    });

    // Invite Team Form
    this.findInLayout('invite-team-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleTeamInvite();
    });

    // WhatsApp Disconnect button
    this.findInLayout('settings-disconnect-wa-btn')?.addEventListener('click', () => {
      this.confirmDisconnectWhatsApp();
    });

    // Meta Official WhatsApp Connection button in Modal
    this.findInLayout('modal-connect-official-btn')?.addEventListener('click', () => {
      this.connectMetaWhatsApp(false);
    });

    // Sandbox Virtual Number button in Modal
    this.findInLayout('modal-connect-sandbox-btn')?.addEventListener('click', () => {
      this.connectMetaWhatsApp(true);
    });

    // Auth Form Submit
    this.findInLayout('auth-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleAuthSubmit();
    });

    // Auth Toggle (Sign In <-> Sign Up)
    this.findInLayout('auth-toggle-btn')?.addEventListener('click', () => {
      this.toggleAuthMode();
    });

    // Email verification listeners
    this.findInLayout('dash-top-email-verified-pill')?.addEventListener('click', () => {
      this.openEmailVerificationModal(this.data.user?.email || 'owner@apexacademy.com', 'account_verification');
    });

    this.findInLayout('verify-account-email-btn')?.addEventListener('click', () => {
      this.openEmailVerificationModal(this.data.user?.email || 'owner@apexacademy.com', 'account_verification');
    });

    this.findInLayout('verify-biz-email-btn')?.addEventListener('click', () => {
      this.openEmailVerificationModal(this.data.business?.supportEmail || 'hello@apexacademy.com', 'business_email');
    });

    this.findInLayout('refresh-verifications-btn')?.addEventListener('click', () => {
      this.fetchVerificationHistory();
      this.showToast('Verification history refreshed.', 'info');
    });

    this.findInLayout('test-verify-send-btn')?.addEventListener('click', () => {
      this.handleTestVerifySend();
    });

    this.findInLayout('test-verify-check-btn')?.addEventListener('click', () => {
      this.handleTestVerifyCheck();
    });

    this.findInLayout('auth-verify-submit-btn')?.addEventListener('click', () => {
      this.handleVerifySubmit();
    });

    this.findInLayout('auth-resend-btn')?.addEventListener('click', () => {
      this.handleResendCode();
    });

    this.findInLayout('auth-verify-back-btn')?.addEventListener('click', () => {
      this.backToCredentialsStep();
    });

    this.setupOtpInputs();

    // Global Modal Close Triggers
    this.findAllInLayout('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.closeAllModals();
      });
    });

    // Close modal on escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeAllModals();
      }
    });

    // Confirmation Modal Confirm/Cancel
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

    // Footer links
    this.findInLayout('footer-privacy-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.showToast('Privacy Policy: Customer data is processed securely via official Meta APIs without unauthorized storage.');
    });
    this.findInLayout('footer-terms-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.showToast('Terms of Service: FlowPilot AI complies with WhatsApp Business Messaging Policies.');
    });
    this.findInLayout('footer-contact-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.showToast('Contact: Reach support at hello@apexacademy.com or +1 (555) 234-5678.');
    });

    this.findInLayout('refresh-diagnostics-btn')?.addEventListener('click', () => {
      this.fetchDiagnostics();
      this.showToast('Diagnostics telemetry refreshed', 'info');
    });

    this.findInLayout('diag-test-send-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const phoneInput = this.findInLayout('diag-test-phone-input');
      const textInput = this.findInLayout('diag-test-text-input');
      const indicator = this.findInLayout('diag-test-result-indicator');
      const submitBtn = this.findInLayout('diag-test-send-btn');

      const to = phoneInput?.value.trim();
      const text = textInput?.value.trim();
      if (!to) return;

      if (submitBtn) submitBtn.disabled = true;
      if (indicator) {
        indicator.className = 'text-xs font-medium text-slate-500';
        indicator.textContent = 'Dispatching to Meta Cloud API...';
      }

      try {
        const res = await fetch('/api/whatsapp/test-send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to, text })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          if (indicator) {
            indicator.className = 'text-xs font-semibold text-emerald-600';
            indicator.textContent = `Dispatched! WAMID: ${data.messageId || 'Success'}`;
          }
          this.showToast('Test WhatsApp message dispatched successfully!');
        } else {
          if (indicator) {
            indicator.className = 'text-xs font-semibold text-red-600';
            indicator.textContent = `Failed: ${data.error || 'Meta rejected message'}`;
          }
          this.showToast(data.error || 'Test message failed', 'info');
        }
      } catch (err) {
        if (indicator) {
          indicator.className = 'text-xs font-semibold text-red-600';
          indicator.textContent = 'Network error contacting backend';
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        setTimeout(() => this.fetchDiagnostics(), 1000);
      }
    });
  }

  async fetchDiagnostics() {
    try {
      const res = await fetch('/api/diagnostics', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();

      const sPort = this.findInLayout('diag-kpi-server-port');
      const sUptime = this.findInLayout('diag-kpi-server-uptime');
      if (sPort) sPort.textContent = `:${data.backend?.port || 3000}`;
      if (sUptime) sUptime.textContent = `Node ${data.backend?.nodeVersion} • Up ${data.backend?.uptimeSeconds}s`;

      const waBadge = this.findInLayout('diag-kpi-wa-badge');
      const waId = this.findInLayout('diag-kpi-wa-id');
      const waToken = this.findInLayout('diag-kpi-wa-token');
      if (waBadge) {
        waBadge.className = data.whatsapp?.hasAccessToken ? 'badge badge-converted text-[10px]' : 'badge badge-needs-attention text-[10px]';
        waBadge.textContent = data.whatsapp?.hasAccessToken ? 'Ready' : 'Token Missing';
      }
      if (waId) waId.textContent = `Phone ID: ${data.whatsapp?.phoneNumberId || 'Not Configured'}`;
      if (waToken) waToken.textContent = `Graph API ${data.whatsapp?.apiVersion || 'v21.0'} • Token ${data.whatsapp?.hasAccessToken ? 'Loaded' : 'Missing'}`;

      const whEvents = this.findInLayout('diag-kpi-webhook-events');
      if (whEvents) whEvents.textContent = `${data.telemetry?.totalInboundProcessed || 0} Inbound • ${data.telemetry?.totalOutboundDispatched || 0} Outbound`;

      const aiProvider = this.findInLayout('diag-kpi-ai-provider');
      const aiKb = this.findInLayout('diag-kpi-ai-kb');
      if (aiProvider) aiProvider.textContent = `${data.ai?.provider} (${data.ai?.model})`;
      if (aiKb) aiKb.textContent = `${data.ai?.knowledgeBaseCount} KB Articles • Auto-Reply: ${data.ai?.autoReplyEnabled ? 'ON' : 'OFF'}`;

      const chkToken = this.findInLayout('chk-token');
      const chkPhone = this.findInLayout('chk-phone-id');
      if (chkToken) {
        chkToken.textContent = data.whatsapp?.hasAccessToken ? 'Configured (Active)' : 'Missing in .env';
        chkToken.className = data.whatsapp?.hasAccessToken ? 'font-mono text-emerald-700 font-semibold' : 'font-mono text-red-600 font-semibold';
      }
      if (chkPhone) {
        chkPhone.textContent = data.whatsapp?.phoneNumberId || 'Missing in .env';
        chkPhone.className = data.whatsapp?.phoneNumberId ? 'font-mono text-emerald-700 font-semibold' : 'font-mono text-amber-600 font-semibold';
      }

      const recBox = this.findInLayout('diag-recommendations-box');
      const recList = this.findInLayout('diag-recommendations-list');
      if (recBox && recList) {
        if (data.recommendations && data.recommendations.length > 0) {
          recBox.classList.remove('hidden');
          recList.innerHTML = data.recommendations.map(r => `<li>${this.escapeHtml(r)}</li>`).join('');
        } else {
          recBox.classList.add('hidden');
        }
      }

      const inFrom = this.findInLayout('diag-inbound-from');
      const inTime = this.findInLayout('diag-inbound-time');
      const inBody = this.findInLayout('diag-inbound-body');
      const inBadge = this.findInLayout('diag-inbound-badge');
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

      const aiSrc = this.findInLayout('diag-ai-source');
      const aiConf = this.findInLayout('diag-ai-confidence');
      const aiArt = this.findInLayout('diag-ai-article');
      const aiRep = this.findInLayout('diag-ai-reply');
      const aiBadge = this.findInLayout('diag-ai-badge');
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

      const outTo = this.findInLayout('diag-outbound-to');
      const outStat = this.findInLayout('diag-outbound-status');
      const outWamid = this.findInLayout('diag-outbound-wamid');
      const outBadge = this.findInLayout('diag-outbound-badge');
      const outErrBox = this.findInLayout('diag-outbound-error-box');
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

      const logsContainer = this.findInLayout('diag-logs-container');
      if (logsContainer && data.telemetry?.recentLogs) {
        if (data.telemetry.recentLogs.length === 0) {
          logsContainer.innerHTML = '<div class="text-slate-500">No events recorded yet. Ready for incoming webhooks.</div>';
        } else {
          logsContainer.innerHTML = data.telemetry.recentLogs.map(log => {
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

  // --- ACTIONS & BUSINESS LOGIC ---

  // 1. Reply in active conversation
  sendReplyInActiveConversation(text, sender = 'human') {
    const conv = this.data.conversations.find(c => c.id === this.activeConversationId);
    if (!conv) return;

    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newMsg = {
      id: 'msg-' + Date.now(),
      sender,
      text,
      timestamp: timeStr,
      deliveryStatus: 'delivered'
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

    // Sync with backend API
    fetch(`/api/conversations/${conv.id}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, sender })
    }).catch(() => {});
  }

  // 2. Simulate customer enquiry
  simulateIncomingCustomerEnquiry() {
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

    // 1. Customer sends enquiry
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

    // 2. If AI automated replies enabled and NOT assigned to human, generate grounded AI answer
    if (this.data.automation?.autoReplyEnabled && !conv.isHumanAssigned) {
      setTimeout(() => {
        const aiAnswer = this.generateGroundedAnswer(query);
        conv.messages.push({
          id: 'msg-' + (Date.now() + 1),
          sender: 'ai',
          text: aiAnswer.replyText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          deliveryStatus: 'delivered',
          groundedIn: aiAnswer.matchedKbTitle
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

  // 3. Grounded AI reply generation (Client-side engine matching backend logic)
  generateGroundedAnswer(userQuery) {
    if (!userQuery) {
      return {
        replyText: `Hello! Thanks for messaging ${this.data.business?.name || 'us'}. How can we help you today?`,
        matchedKbTitle: null
      };
    }

    const kbList = this.data.knowledgeBase || [];
    const queryTokens = userQuery.toLowerCase().split(/\W+/).filter(t => t.length > 2);

    let bestMatch = null;
    let highestScore = 0;

    for (const item of kbList) {
      const textToMatch = `${item.title} ${item.content} ${item.category}`.toLowerCase();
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

    const businessName = this.data.business?.name || 'Apex Academy';

    if (bestMatch && highestScore >= 1) {
      let reply = `Hello! Thanks for reaching out to ${businessName}. `;
      if (bestMatch.category === 'pricing_and_fees' || bestMatch.title.toLowerCase().includes('fee')) {
        reply += `Regarding our pricing and schedule: ${bestMatch.content} Would you like me to book a slot for you this Saturday?`;
      } else if (bestMatch.category === 'faq') {
        reply += `${bestMatch.content} Would you like more details or assistance booking this?`;
      } else {
        reply += `${bestMatch.content} Let us know if you have any questions!`;
      }

      return {
        replyText: reply,
        matchedKbTitle: bestMatch.title
      };
    }

    return {
      replyText: `Hello! Thanks for contacting ${businessName}. We received your enquiry and our staff will be happy to assist. We are open ${this.data.business?.businessHours || 'regular hours'}. Would you like us to schedule a call?`,
      matchedKbTitle: "General Business Profile"
    };
  }

  // 4. Toggle Human Handover
  toggleHumanHandover() {
    const conv = this.data.conversations.find(c => c.id === this.activeConversationId);
    if (!conv) return;

    conv.isHumanAssigned = !conv.isHumanAssigned;
    conv.assignedTo = conv.isHumanAssigned ? 'Admissions Desk (Marcus)' : 'AI Assistant';

    this.saveDataLocally();
    this.renderInbox();
    this.renderOverview();

    const msg = conv.isHumanAssigned
      ? 'Conversation handed over to human agent. AI replies paused.'
      : 'Conversation returned to AI automation.';
    this.showToast(msg, 'info');

    // Sync with backend API
    fetch(`/api/conversations/${conv.id}/handover`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isHumanAssigned: conv.isHumanAssigned })
    }).catch(() => {});
  }

  // 5. Live AI Preview
  async generateLiveAiPreview() {
    const input = this.findInLayout('preview-query-input');
    const query = input ? input.value.trim() : '';
    if (!query) return;

    const replyEl = this.findInLayout('preview-reply-text');
    const badgeEl = this.findInLayout('preview-grounded-badge');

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
      // Fallback to local grounded engine
    }

    const localAnswer = this.generateGroundedAnswer(query);
    if (replyEl) replyEl.textContent = localAnswer.replyText;
    if (badgeEl) badgeEl.textContent = `Grounded in: ${localAnswer.matchedKbTitle || 'Business Profile'}`;
  }

  // 6. Knowledge Base Item Modal & CRUD
  openKbModal(id = null) {
    const modal = this.findInLayout('kb-item-modal');
    const titleEl = this.findInLayout('kb-modal-title');
    const idInput = this.findInLayout('kb-item-id');
    const catSelect = this.findInLayout('kb-category-select');
    const titleInput = this.findInLayout('kb-title-input');
    const contentInput = this.findInLayout('kb-content-input');

    if (!modal) return;

    if (id) {
      const item = (this.data.knowledgeBase || []).find(it => it.id === id);
      if (item) {
        if (titleEl) titleEl.textContent = 'Edit Business Information';
        if (idInput) idInput.value = item.id;
        if (catSelect) catSelect.value = item.category;
        if (titleInput) titleInput.value = item.title;
        if (contentInput) contentInput.value = item.content;
      }
    } else {
      if (titleEl) titleEl.textContent = 'Add Business Information';
      if (idInput) idInput.value = '';
      if (catSelect) catSelect.value = 'faq';
      if (titleInput) titleInput.value = '';
      if (contentInput) contentInput.value = '';
    }

    modal.classList.remove('hidden');
  }

  saveKbItemFromForm() {
    const idInput = this.findInLayout('kb-item-id');
    const catSelect = this.findInLayout('kb-category-select');
    const titleInput = this.findInLayout('kb-title-input');
    const contentInput = this.findInLayout('kb-content-input');

    const id = idInput ? idInput.value : '';
    const category = catSelect ? catSelect.value : 'faq';
    const title = titleInput ? titleInput.value.trim() : '';
    const content = contentInput ? contentInput.value.trim() : '';

    if (!title || !content) {
      this.showToast('Please provide both title and content.', 'error');
      return;
    }

    const categoryMap = {
      faq: 'FAQ',
      services: 'Product / Service',
      pricing_and_fees: 'Pricing & Hours'
    };

    if (id) {
      // Edit
      const item = this.data.knowledgeBase.find(it => it.id === id);
      if (item) {
        item.title = title;
        item.content = content;
        item.category = category;
        item.categoryLabel = categoryMap[category] || 'FAQ';
        item.updatedAt = new Date().toISOString();
        this.showToast('Knowledge entry updated.');

        fetch(`/api/kb/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title, content, category })
        }).catch(() => {});
      }
    } else {
      // Create new
      const newItem = {
        id: 'kb-' + Date.now(),
        category,
        categoryLabel: categoryMap[category] || 'FAQ',
        title,
        content,
        updatedAt: new Date().toISOString()
      };
      this.data.knowledgeBase.unshift(newItem);
      this.showToast('New knowledge entry added.');

      fetch('/api/kb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newItem)
      }).catch(() => {});
    }

    this.saveDataLocally();
    this.closeModal('kb-item-modal');
    this.renderKnowledgeBase();
  }

  confirmDeleteKbItem(id) {
    const item = (this.data.knowledgeBase || []).find(it => it.id === id);
    if (!item) return;

    this.showConfirmation(
      'Delete Knowledge Entry',
      `Are you sure you want to delete "${item.title}"? AI will no longer use this entry to answer customer questions.`,
      () => {
        this.data.knowledgeBase = this.data.knowledgeBase.filter(it => it.id !== id);
        this.saveDataLocally();
        this.renderKnowledgeBase();
        this.showToast('Entry deleted successfully.');

        fetch(`/api/kb/${id}`, { method: 'DELETE' }).catch(() => {});
      }
    );
  }

  // 7. Automation settings save
  saveAutomationSettings() {
    const toggle = this.findInLayout('auto-reply-toggle');
    const welcome = this.findInLayout('welcome-message-input');
    const delay = this.findInLayout('followup-delay-select');
    const followup = this.findInLayout('followup-message-input');

    if (!this.data.automation) this.data.automation = {};
    this.data.automation.autoReplyEnabled = toggle ? toggle.checked : true;
    this.data.automation.welcomeMessage = welcome ? welcome.value.trim() : '';
    this.data.automation.followupDelayHours = delay ? Number(delay.value) : 4;
    this.data.automation.followupMessage = followup ? followup.value.trim() : '';

    this.saveDataLocally();
    this.renderOverview();
    this.showToast('Automation settings saved successfully.');

    fetch('/api/automation', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(this.data.automation)
    }).catch(() => {});
  }

  // 8. Business profile save
  saveBusinessProfile() {
    const name = this.findInLayout('biz-name-input')?.value.trim();
    const industry = this.findInLayout('biz-industry-input')?.value.trim();
    const email = this.findInLayout('biz-email-input')?.value.trim();
    const phone = this.findInLayout('biz-phone-input')?.value.trim();
    const hours = this.findInLayout('biz-hours-input')?.value.trim();
    const tz = this.findInLayout('biz-timezone-input')?.value.trim();

    if (!name || !email) {
      this.showToast('Business name and support email are required.', 'error');
      return;
    }

    if (!this.data.business) this.data.business = {};
    this.data.business.name = name;
    this.data.business.industry = industry;
    this.data.business.supportEmail = email;
    this.data.business.supportPhone = phone;
    this.data.business.businessHours = hours;
    this.data.business.timezone = tz;

    this.saveDataLocally();
    this.showToast('Business profile updated successfully.');

    fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(this.data.business)
    }).catch(() => {});
  }

  // 9. Team invite
  handleTeamInvite() {
    const nameInput = this.findInLayout('invite-name-input');
    const emailInput = this.findInLayout('invite-email-input');
    const roleSelect = this.findInLayout('invite-role-select');

    const name = nameInput ? nameInput.value.trim() : '';
    const email = emailInput ? emailInput.value.trim() : '';
    const role = roleSelect ? roleSelect.value : 'Agent';

    if (!name || !email || !email.includes('@')) {
      this.showToast('Please provide a valid colleague name and email.', 'error');
      return;
    }

    const newMember = {
      id: 'tm-' + Date.now(),
      name,
      email,
      role,
      status: 'Active'
    };

    if (!this.data.team) this.data.team = [];
    this.data.team.push(newMember);
    this.saveDataLocally();
    this.renderSettings();

    if (nameInput) nameInput.value = '';
    if (emailInput) emailInput.value = '';

    this.showToast(`Invitation sent to ${email}.`);

    fetch('/api/team', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newMember)
    }).catch(() => {});
  }

  // 10. WhatsApp Connection Experience (Section 5)
  openWhatsAppConnectModal() {
    const modal = this.findInLayout('whatsapp-connect-modal');
    if (modal) modal.classList.remove('hidden');
  }

  connectMetaWhatsApp(isSandbox = false) {
    const phoneNumber = isSandbox ? '+1 (555) 019-2830' : '+1 (555) 234-5678';
    this.data.whatsapp = {
      status: 'connected',
      provider: 'meta_cloud_api',
      phoneNumber,
      phoneNumberId: isSandbox ? '109845729184' : '109845729184',
      wabaId: isSandbox ? 'waba_992147102' : 'waba_992147102',
      webhookVerified: true,
      isSandbox,
      lastConnectedAt: new Date().toISOString(),
      graphApiVersion: 'v21.0'
    };

    this.saveDataLocally();
    this.closeModal('whatsapp-connect-modal');
    this.updateWhatsAppUI();
    this.showDashboard('overview');

    const msg = isSandbox
      ? 'Virtual WhatsApp Sandbox activated (+1 555-019-2830).'
      : 'Official Meta WhatsApp Business account connected.';
    this.showToast(msg);

    fetch('/api/whatsapp/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isSandbox, phoneNumber })
    }).catch(() => {});
  }

  confirmDisconnectWhatsApp() {
    this.showConfirmation(
      'Disconnect WhatsApp Account',
      'Are you sure you want to disconnect? Incoming customer messages will no longer be received until reconnected.',
      () => {
        this.data.whatsapp = {
          status: 'not_connected',
          provider: 'meta_cloud_api',
          phoneNumber: '',
          phoneNumberId: '',
          wabaId: '',
          webhookVerified: false,
          isSandbox: false,
          lastConnectedAt: null,
          graphApiVersion: 'v21.0'
        };
        this.saveDataLocally();
        this.updateWhatsAppUI();
        this.showToast('WhatsApp account disconnected.', 'info');

        fetch('/api/whatsapp/disconnect', { method: 'POST' }).catch(() => {});
      }
    );
  }

  // 11. Auth Modal & Resend Email Verification
  openAuthModal(mode = 'signin') {
    const modal = document.getElementById('auth-modal');
    const title = document.getElementById('auth-modal-title');
    const nameCont = document.getElementById('auth-name-container');
    const submitBtn = document.getElementById('auth-submit-btn');
    const toggleLabel = document.getElementById('auth-toggle-label');
    const toggleBtn = document.getElementById('auth-toggle-btn');
    const errorAlert = document.getElementById('auth-error-alert');
    const credStep = document.getElementById('auth-credentials-step');
    const verifyStep = document.getElementById('auth-verify-step');

    if (!modal) return;
    if (errorAlert) errorAlert.classList.add('hidden');
    if (credStep) credStep.classList.remove('hidden');
    if (verifyStep) verifyStep.classList.add('hidden');
    this.clearVerifyTimers();

    if (mode === 'signup') {
      if (title) title.textContent = 'Create FlowPilot AI Account';
      if (nameCont) nameCont.classList.remove('hidden');
      if (submitBtn) submitBtn.textContent = 'Create Account & Verify';
      if (toggleLabel) toggleLabel.textContent = 'Already have an account?';
      if (toggleBtn) toggleBtn.textContent = 'Sign In';
    } else {
      if (title) title.textContent = 'Sign In to FlowPilot AI';
      if (nameCont) nameCont.classList.add('hidden');
      if (submitBtn) submitBtn.textContent = 'Sign In & Verify';
      if (toggleLabel) toggleLabel.textContent = "Don't have an account?";
      if (toggleBtn) toggleBtn.textContent = 'Sign Up';
    }

    modal.classList.remove('hidden');
  }

  toggleAuthMode() {
    const nameCont = document.getElementById('auth-name-container');
    const isSignUp = nameCont && !nameCont.classList.contains('hidden');
    this.openAuthModal(isSignUp ? 'signin' : 'signup');
  }

  openEmailVerificationModal(email, purpose = 'account_verification') {
    const modal = document.getElementById('auth-modal');
    const credStep = document.getElementById('auth-credentials-step');
    const verifyStep = document.getElementById('auth-verify-step');
    const targetEmailEl = document.getElementById('auth-verify-target-email');
    const alertBox = document.getElementById('auth-verify-alert');

    if (!modal || !verifyStep || !credStep) return;

    this.pendingVerificationEmail = email || this.data.user?.email || 'owner@apexacademy.com';
    this.pendingVerificationPurpose = purpose;

    if (targetEmailEl) {
      targetEmailEl.textContent = this.pendingVerificationEmail;
    }

    if (alertBox) {
      alertBox.className = 'hidden mb-4 p-3 rounded-lg text-xs';
      alertBox.textContent = '';
    }

    // Reset OTP boxes
    document.querySelectorAll('.auth-otp-digit').forEach(input => {
      input.value = '';
    });

    credStep.classList.add('hidden');
    verifyStep.classList.remove('hidden');
    modal.classList.remove('hidden');

    // Trigger code dispatch via Resend
    this.sendVerificationCode(this.pendingVerificationEmail, purpose);

    // Focus first input
    const firstInput = document.querySelector('.auth-otp-digit[data-index="0"]');
    if (firstInput) {
      setTimeout(() => firstInput.focus(), 150);
    }
  }

  backToCredentialsStep() {
    const credStep = document.getElementById('auth-credentials-step');
    const verifyStep = document.getElementById('auth-verify-step');
    if (credStep) credStep.classList.remove('hidden');
    if (verifyStep) verifyStep.classList.add('hidden');
    this.clearVerifyTimers();
  }

  async sendVerificationCode(email, purpose) {
    const alertBox = document.getElementById('auth-verify-alert');
    const attemptsEl = document.getElementById('auth-verify-attempts-left');

    if (alertBox) {
      alertBox.className = 'mb-4 p-3 rounded-lg text-xs bg-sky-50 text-sky-800 border border-sky-200';
      alertBox.textContent = `Dispatching secure verification code to ${email} via Resend...`;
      alertBox.classList.remove('hidden');
    }

    if (attemptsEl) {
      attemptsEl.textContent = '5 attempts left';
    }

    try {
      const res = await fetch('/api/verify/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, purpose })
      });
      const data = await res.json();

      if (data.success) {
        if (alertBox) {
          alertBox.className = 'mb-4 p-3 rounded-lg text-xs bg-emerald-50 text-emerald-800 border border-emerald-200';
          const msgIdDisplay = data.resendEmailId ? `<span class="font-mono text-[11px] block text-emerald-700 mt-1">Resend Message ID: ${data.resendEmailId}</span>` : '';
          const devNotice = data.devCode ? `<span class="block mt-1.5 p-2 bg-emerald-100/70 rounded text-emerald-900 font-medium">Sandbox Test Code: <strong class="font-mono tracking-widest text-emerald-800">${data.devCode}</strong></span>` : '';
          alertBox.innerHTML = `Verification email sent! Check your inbox for the 6-digit code.${msgIdDisplay}${devNotice}`;
        }
        if (data.devCode) {
          const digits = (data.devCode + '').split('');
          digits.forEach((d, idx) => {
            const input = document.querySelector(`.auth-otp-digit[data-index="${idx}"]`);
            if (input) input.value = d;
          });
        }
        this.startVerifyTimer(data.expiresInSeconds || 600);
        this.startCooldownTimer(data.cooldownSeconds || 60);
      } else {
        if (alertBox) {
          alertBox.className = 'mb-4 p-3 rounded-lg text-xs bg-amber-50 text-amber-800 border border-amber-200';
          alertBox.textContent = data.message || 'Could not send verification code.';
        }
        if (data.cooldown && data.remainingSeconds) {
          this.startCooldownTimer(data.remainingSeconds);
        }
      }
    } catch (e) {
      if (alertBox) {
        alertBox.className = 'mb-4 p-3 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200';
        alertBox.textContent = 'Network error contacting Resend verification service.';
      }
    }
  }

  startVerifyTimer(seconds) {
    if (this.verifyTimerInterval) clearInterval(this.verifyTimerInterval);
    let remaining = seconds;
    const timerEl = document.getElementById('auth-verify-timer');

    const updateDisplay = () => {
      if (!timerEl) return;
      const mins = Math.floor(remaining / 60);
      const secs = remaining % 60;
      timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    };

    updateDisplay();
    this.verifyTimerInterval = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(this.verifyTimerInterval);
        this.verifyTimerInterval = null;
        if (timerEl) timerEl.textContent = 'Expired';
        const alertBox = document.getElementById('auth-verify-alert');
        if (alertBox) {
          alertBox.className = 'mb-4 p-3 rounded-lg text-xs bg-amber-50 text-amber-800 border border-amber-200';
          alertBox.textContent = 'Verification code expired. Please click "Resend Code" to generate a new code.';
          alertBox.classList.remove('hidden');
        }
      } else {
        updateDisplay();
      }
    }, 1000);
  }

  startCooldownTimer(seconds) {
    if (this.verifyCooldownInterval) clearInterval(this.verifyCooldownInterval);
    let remaining = seconds;
    const resendBtn = document.getElementById('auth-resend-btn');
    if (resendBtn) {
      resendBtn.disabled = true;
      resendBtn.textContent = `Resend in ${remaining}s`;
    }

    this.verifyCooldownInterval = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(this.verifyCooldownInterval);
        this.verifyCooldownInterval = null;
        if (resendBtn) {
          resendBtn.disabled = false;
          resendBtn.textContent = 'Resend Code';
        }
      } else if (resendBtn) {
        resendBtn.textContent = `Resend in ${remaining}s`;
      }
    }, 1000);
  }

  clearVerifyTimers() {
    if (this.verifyTimerInterval) clearInterval(this.verifyTimerInterval);
    if (this.verifyCooldownInterval) clearInterval(this.verifyCooldownInterval);
    this.verifyTimerInterval = null;
    this.verifyCooldownInterval = null;
  }

  handleResendCode() {
    if (!this.pendingVerificationEmail) return;
    this.sendVerificationCode(this.pendingVerificationEmail, this.pendingVerificationPurpose);
  }

  setupOtpInputs() {
    const inputs = Array.from(document.querySelectorAll('.auth-otp-digit'));
    inputs.forEach((input, idx) => {
      input.addEventListener('input', () => {
        const val = input.value.replace(/[^0-9]/g, '');
        input.value = val.slice(0, 1);
        if (val && idx < inputs.length - 1) {
          inputs[idx + 1].focus();
        }
        const allFilled = inputs.every(i => i.value.trim().length === 1);
        if (allFilled) {
          this.handleVerifySubmit();
        }
      });

      input.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !input.value && idx > 0) {
          inputs[idx - 1].focus();
        } else if (e.key === 'ArrowLeft' && idx > 0) {
          inputs[idx - 1].focus();
        } else if (e.key === 'ArrowRight' && idx < inputs.length - 1) {
          inputs[idx + 1].focus();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          this.handleVerifySubmit();
        }
      });

      input.addEventListener('paste', (e) => {
        e.preventDefault();
        const pasted = e.clipboardData?.getData('text') || '';
        const digits = pasted.replace(/[^0-9]/g, '').slice(0, 6);
        if (digits.length > 0) {
          digits.split('').forEach((d, i) => {
            if (inputs[i]) inputs[i].value = d;
          });
          const nextIdx = Math.min(digits.length, inputs.length - 1);
          inputs[nextIdx].focus();
          if (digits.length === 6) {
            this.handleVerifySubmit();
          }
        }
      });
    });
  }

  async handleVerifySubmit() {
    const alertBox = document.getElementById('auth-verify-alert');
    const submitBtn = document.getElementById('auth-verify-submit-btn');
    const attemptsEl = document.getElementById('auth-verify-attempts-left');

    const inputs = Array.from(document.querySelectorAll('.auth-otp-digit'));
    const code = inputs.map(i => i.value.trim()).join('');

    if (code.length < 6) {
      if (alertBox) {
        alertBox.className = 'mb-4 p-3 rounded-lg text-xs bg-amber-50 text-amber-800 border border-amber-200';
        alertBox.textContent = 'Please enter all 6 digits of your verification code.';
        alertBox.classList.remove('hidden');
      }
      return;
    }

    const originalText = submitBtn ? submitBtn.textContent : 'Verify Code & Continue';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Validating code...';
    }

    try {
      const res = await fetch('/api/verify/check-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: this.pendingVerificationEmail,
          code,
          purpose: this.pendingVerificationPurpose
        })
      });
      const data = await res.json();

      if (data.success && data.verified) {
        if (alertBox) {
          alertBox.className = 'mb-4 p-3 rounded-lg text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold';
          alertBox.textContent = '✓ Verification successful! Activating workspace...';
          alertBox.classList.remove('hidden');
        }

        // Update local state
        if (this.pendingVerificationPurpose === 'business_email') {
          if (this.data.business) {
            this.data.business.supportEmailVerified = true;
          }
        } else {
          this.data.user = {
            id: 'u-' + Date.now(),
            email: this.pendingVerificationEmail,
            fullName: this.pendingVerificationName || this.data.user?.fullName || 'Elena Vance',
            role: 'owner',
            isEmailVerified: true,
            emailVerifiedAt: data.verifiedAt || new Date().toISOString()
          };
          this.isAuthenticated = true;
          try {
            localStorage.setItem('flowpilot_auth', 'true');
          } catch (e) {}
        }

        this.saveDataLocally();
        this.clearVerifyTimers();

        setTimeout(() => {
          this.closeModal('auth-modal');
          this.updateEmailVerificationUI();
          this.renderSettings();
          this.showToast('Email verified successfully! Welcome to FlowPilot AI.', 'success');
          const targetUrl = this.validateInternalReturnUrl(this.returnUrl) ||
            this.validateInternalReturnUrl(new URLSearchParams(window.location.search).get('returnUrl')) ||
            this.validateInternalReturnUrl(new URLSearchParams(window.location.search).get('redirect')) ||
            '/dashboard';
          this.returnUrl = null;
          this.navigateTo(targetUrl);
        }, 700);
      } else {
        if (alertBox) {
          alertBox.className = 'mb-4 p-3 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200';
          alertBox.textContent = data.message || 'Incorrect verification code.';
          alertBox.classList.remove('hidden');
        }
        if (attemptsEl && data.remainingAttempts !== undefined) {
          attemptsEl.textContent = `${data.remainingAttempts} attempt${data.remainingAttempts === 1 ? '' : 's'} left`;
        }
        inputs.forEach(i => i.classList.add('border-red-400'));
        setTimeout(() => {
          inputs.forEach(i => i.classList.remove('border-red-400'));
        }, 1500);
      }
    } catch (e) {
      if (alertBox) {
        alertBox.className = 'mb-4 p-3 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200';
        alertBox.textContent = 'Network failure validating verification code.';
        alertBox.classList.remove('hidden');
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    }
  }

  handleAuthSubmit() {
    const emailInput = document.getElementById('auth-email-input');
    const nameInput = document.getElementById('auth-name-input');
    const nameCont = document.getElementById('auth-name-container');
    const errorAlert = document.getElementById('auth-error-alert');
    const submitBtn = document.getElementById('auth-submit-btn');

    const email = emailInput ? emailInput.value.trim() : '';
    const name = nameInput ? nameInput.value.trim() : 'Elena Vance';
    const isSignUp = nameCont && !nameCont.classList.contains('hidden');

    if (!email || !email.includes('@')) {
      if (errorAlert) {
        errorAlert.textContent = 'Please enter a valid email address.';
        errorAlert.classList.remove('hidden');
      }
      return;
    }

    this.pendingVerificationEmail = email;
    this.pendingVerificationName = isSignUp ? name : (this.data.user?.fullName || 'Elena Vance');
    this.pendingVerificationPurpose = isSignUp ? 'signup' : 'signin';

    const origText = submitBtn ? submitBtn.textContent : 'Submit';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending Verification Code...';
    }

    // Seamlessly transition to Resend OTP verification step
    this.openEmailVerificationModal(email, this.pendingVerificationPurpose);

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = origText;
    }
  }

  async handleTestVerifySend() {
    const emailInput = document.getElementById('test-verify-email-input');
    const purposeSelect = document.getElementById('test-verify-purpose-select');
    const sendBtn = document.getElementById('test-verify-send-btn');
    const alertBox = document.getElementById('test-verify-send-alert');

    const email = emailInput ? emailInput.value.trim() : 'delivered@resend.dev';
    const purpose = purposeSelect ? purposeSelect.value : 'test_verification';

    if (!email || !email.includes('@')) {
      if (alertBox) {
        alertBox.className = 'mb-3 p-2.5 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200';
        alertBox.textContent = 'Please enter a valid recipient email.';
        alertBox.classList.remove('hidden');
      }
      return;
    }

    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = 'Sending via Resend...';
    }

    try {
      const res = await fetch('/api/verify/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, purpose })
      });
      const data = await res.json();

      if (data.success) {
        if (alertBox) {
          alertBox.className = 'mb-3 p-2.5 rounded-lg text-xs bg-emerald-50 text-emerald-800 border border-emerald-200';
          alertBox.innerHTML = `<strong>✓ Verification code delivered via Resend!</strong><br /><span class="font-mono text-[11px] text-emerald-700">Resend Message ID: ${data.resendEmailId}</span><br /><span class="text-emerald-600">Enter the 6-digit code in the field below to validate.</span>`;
          alertBox.classList.remove('hidden');
        }
        this.fetchVerificationHistory();
      } else {
        if (alertBox) {
          alertBox.className = 'mb-3 p-2.5 rounded-lg text-xs bg-amber-50 text-amber-800 border border-amber-200';
          alertBox.textContent = data.message || 'Failed to dispatch test verification.';
          alertBox.classList.remove('hidden');
        }
      }
    } catch (e) {
      if (alertBox) {
        alertBox.className = 'mb-3 p-2.5 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200';
        alertBox.textContent = 'Error connecting to verification server.';
        alertBox.classList.remove('hidden');
      }
    } finally {
      if (sendBtn) {
        sendBtn.disabled = false;
        sendBtn.textContent = 'Send Verification Email via Resend';
      }
    }
  }

  async handleTestVerifyCheck() {
    const emailInput = document.getElementById('test-verify-email-input');
    const codeInput = document.getElementById('test-verify-code-input');
    const checkBtn = document.getElementById('test-verify-check-btn');
    const alertBox = document.getElementById('test-verify-check-alert');

    const email = emailInput ? emailInput.value.trim() : 'delivered@resend.dev';
    const code = codeInput ? codeInput.value.trim() : '';

    if (!code) {
      if (alertBox) {
        alertBox.className = 'mt-2 p-2.5 rounded-lg text-xs bg-amber-50 text-amber-800 border border-amber-200';
        alertBox.textContent = 'Please enter the 6-digit code to validate.';
        alertBox.classList.remove('hidden');
      }
      return;
    }

    if (checkBtn) {
      checkBtn.disabled = true;
      checkBtn.textContent = 'Checking...';
    }

    try {
      const res = await fetch('/api/verify/check-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code })
      });
      const data = await res.json();

      if (data.success && data.verified) {
        if (alertBox) {
          alertBox.className = 'mt-2 p-2.5 rounded-lg text-xs bg-emerald-50 text-emerald-800 border border-emerald-200';
          alertBox.innerHTML = `<strong>✓ Code Validated Successfully!</strong><br /><span class="text-emerald-700">Recipient ${data.email} verified at ${new Date(data.verifiedAt).toLocaleTimeString()}.</span>`;
          alertBox.classList.remove('hidden');
        }
        if (email === this.data.user?.email) {
          this.data.user.isEmailVerified = true;
          this.data.user.emailVerifiedAt = data.verifiedAt;
          this.saveDataLocally();
          this.updateEmailVerificationUI();
          this.renderSettings();
        }
        this.fetchVerificationHistory();
      } else {
        if (alertBox) {
          alertBox.className = 'mt-2 p-2.5 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200';
          alertBox.textContent = data.message || 'Incorrect verification code.';
          alertBox.classList.remove('hidden');
        }
        this.fetchVerificationHistory();
      }
    } catch (e) {
      if (alertBox) {
        alertBox.className = 'mt-2 p-2.5 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200';
        alertBox.textContent = 'Error verifying code.';
        alertBox.classList.remove('hidden');
      }
    } finally {
      if (checkBtn) {
        checkBtn.disabled = false;
        checkBtn.textContent = 'Check Code';
      }
    }
  }

  async fetchVerificationHistory() {
    const tbody = document.getElementById('verification-history-tbody');
    if (!tbody) return;

    try {
      const res = await fetch('/api/verify/history?limit=10');
      const data = await res.json();
      const list = data.history || [];

      if (list.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="5" class="py-3 px-3 text-center text-slate-400">No verification requests logged yet. Use the tester above to send one!</td>
          </tr>
        `;
        return;
      }

      tbody.innerHTML = list.map((item) => {
        let statusBadge = '<span class="badge badge-needs-attention">Pending</span>';
        if (item.status === 'verified') {
          statusBadge = '<span class="badge badge-converted">Verified</span>';
        } else if (item.status === 'expired') {
          statusBadge = '<span class="badge badge-new">Expired</span>';
        } else if (item.status === 'max_attempts_exceeded') {
          statusBadge = '<span class="badge badge-needs-attention">Locked</span>';
        }

        const dateStr = item.createdAt ? new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-';
        const resendIdShort = item.resendEmailId ? `<span class="font-mono text-[11px] text-slate-600" title="${item.resendEmailId}">${item.resendEmailId.slice(0, 10)}...</span>` : '<span class="text-slate-400">-</span>';

        return `
          <tr class="hover:bg-slate-50">
            <td class="py-2 px-3 font-mono font-medium text-slate-800">${this.escapeHtml(item.email)}</td>
            <td class="py-2 px-3 text-slate-500 capitalize">${this.escapeHtml(item.purpose.replace(/_/g, ' '))}</td>
            <td class="py-2 px-3">${resendIdShort}</td>
            <td class="py-2 px-3">${statusBadge}</td>
            <td class="py-2 px-3 text-slate-400">${dateStr}</td>
          </tr>
        `;
      }).join('');
    } catch (e) {
      console.warn('Failed to load verification history', e);
    }
  }

  // --- MODAL UTILITIES ---
  closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  closeAllModals() {
    document.querySelectorAll('#auth-modal, #whatsapp-connect-modal, #kb-item-modal, #confirm-modal').forEach(m => {
      m.classList.add('hidden');
    });
  }

  showConfirmation(title, message, callback) {
    const modal = document.getElementById('confirm-modal');
    const titleEl = document.getElementById('confirm-modal-title');
    const msgEl = document.getElementById('confirm-modal-message');

    if (!modal) return;
    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;

    this.confirmCallback = callback;
    modal.classList.remove('hidden');
  }

  showToast(message, type = 'success') {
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

  // --- HELPERS ---
  displayPhoneNumber(phone) {
    if (!phone || typeof phone !== 'string' || !phone.trim() || phone === 'undefined' || phone === 'null') {
      return 'Phone number unavailable';
    }
    return phone.trim();
  }

  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  formatStatus(status) {
    const isHi = this.currentLanguage === 'hi';
    switch (status) {
      case 'new': return isHi ? 'नया' : 'New';
      case 'interested': return isHi ? 'इच्छुक' : 'Interested';
      case 'follow_up': return isHi ? 'फॉलो-अप' : 'Follow-Up';
      case 'converted': return isHi ? 'ग्राहक बना' : 'Converted';
      default: return status;
    }
  }

  getStatusBadgeHtml(status) {
    const formatted = this.formatStatus(status);
    let cls = 'badge-new';
    if (status === 'interested') cls = 'badge-interested';
    if (status === 'follow_up') cls = 'badge-followup';
    if (status === 'converted') cls = 'badge-converted';
    return `<span class="badge ${cls}">${formatted}</span>`;
  }
}

// Instantiate FlowPilot app on DOMContentLoaded
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    window.flowPilotApp = new FlowPilotApp();
  });
}

export { FlowPilotApp };
