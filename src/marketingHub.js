/**
 * FlowPilot AI - WhatsApp Marketing & Growth Hub Frontend Controller
 * Provides end-to-end interactive workflows for:
 * 1. WhatsApp Device Connection (Meta Cloud API, status, setup guide)
 * 2. Marketing Analytics Dashboard (Customers, Messages Sent, Delivery Rate, Engagement)
 * 3. Promotional Message Creator (Templates, Customizer, Formatting, Live WhatsApp Phone Mockup)
 * 4. WhatsApp Sharing & Broadcasting (1-click wa.me share, Native share, Official Meta API broadcasts)
 * 5. AI Marketing Assistant (Powered by OpenRouter with preset chips and Hindi/English copy)
 * 6. One-Click Business Sharing ("Promote My Business")
 * 7. Customer Directory & Consent Management (Opt-in records, STOP keyword opt-out)
 */

export function initMarketing() {
  if (this._marketingInitialized) return;
  this._marketingInitialized = true;

  this.activeMarketingSubTab = this.activeMarketingSubTab || 'overview';
  this.currentCreatorCat = this.currentCreatorCat || 'all';
  this.currentCreatorTemplateId = this.currentCreatorTemplateId || 'tmpl-promo-brand-intro';
  this.currentCreatorLang = this.currentCreatorLang || 'en';
  this.currentPromoteLang = this.currentPromoteLang || 'en';

  // Delegated document-level click listener to ensure buttons ALWAYS trigger
  if (!this._documentDelegatedListenersBound) {
    this._documentDelegatedListenersBound = true;
    document.addEventListener('click', (e) => {
      const target = e.target;
      if (!target || !(target instanceof Element)) return;

      // 1. Connect with Meta (Option 1)
      const metaBtn = target.closest('#onboarding-opt-meta-btn, [data-action="open-onboarding-meta"], .btn-open-meta');
      if (metaBtn) {
        e.preventDefault();
        this.openOnboardingMetaModal();
        return;
      }

      // 2. Link WhatsApp (Option 2)
      const linkBtn = target.closest('#onboarding-opt-link-btn, [data-action="open-onboarding-link"], .btn-open-link');
      if (linkBtn) {
        e.preventDefault();
        this.openOnboardingLinkModal();
        return;
      }

      // 3. Skip Onboarding
      const skipBtn = target.closest('#onboarding-skip-btn');
      if (skipBtn) {
        e.preventDefault();
        this.handleOnboardingSkip();
        return;
      }

      // 4. Logo Link in Onboarding
      const logoBtn = target.closest('#onboarding-logo-link');
      if (logoBtn) {
        e.preventDefault();
        this.navigateTo('/');
        return;
      }

      // 5. Link Device from WhatsApp Connect modal or Settings
      const linkDevBtn = target.closest('#modal-connect-linked-btn, #settings-link-device-btn, #btn-link-wa-qr, [data-action="open-linked-device"]');
      if (linkDevBtn) {
        e.preventDefault();
        this.closeAllModals?.();
        this.openOnboardingLinkModal();
        return;
      }
    });
  }

  // Direct element listeners (fallback & direct bindings)
  document.getElementById('onboarding-opt-meta-btn')?.addEventListener('click', () => {
    this.openOnboardingMetaModal();
  });

  document.getElementById('onboarding-opt-link-btn')?.addEventListener('click', () => {
    this.openOnboardingLinkModal();
  });

  document.getElementById('onboarding-skip-btn')?.addEventListener('click', () => {
    this.handleOnboardingSkip();
  });

  document.getElementById('onboarding-logo-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    this.navigateTo('/');
  });

  document.getElementById('form-onboarding-meta')?.addEventListener('submit', (e) => {
    e.preventDefault();
    this.handleOnboardingMetaSubmit();
  });

  document.getElementById('onb-meta-verify-btn')?.addEventListener('click', () => {
    this.handleVerifyMetaCredentials('onb');
  });

  document.getElementById('conn-verify-btn')?.addEventListener('click', () => {
    this.handleVerifyMetaCredentials('conn');
  });

  // WhatsApp Linked Device Modal Actions (Baileys Multi-Device)
  document.getElementById('onb-qr-refresh-btn')?.addEventListener('click', () => {
    this.refreshLinkedDeviceQr();
  });

  document.getElementById('onb-pairing-submit-btn')?.addEventListener('click', () => {
    this.handleRequestPairingCode();
  });

  // 1. Top Quick Buttons
  const headerPromoteBtn = document.getElementById('dash-quick-promote-btn');
  headerPromoteBtn?.addEventListener('click', () => {
    this.switchDashboardTab('marketing');
    this.switchMarketingSubTab('promote');
  });

  const mktHeadPromoteBtn = document.getElementById('mkt-btn-open-promote');
  mktHeadPromoteBtn?.addEventListener('click', () => {
    this.switchMarketingSubTab('promote');
  });

  const mktHeadConnectBtn = document.getElementById('mkt-btn-open-connect-modal');
  mktHeadConnectBtn?.addEventListener('click', () => {
    this.openConnectWhatsAppModal();
  });

  // Overview Tab Banner Buttons
  const ovGotoPromoteBtn = document.getElementById('ov-goto-promote-btn');
  ovGotoPromoteBtn?.addEventListener('click', () => {
    this.switchDashboardTab('marketing');
    this.switchMarketingSubTab('promote');
  });

  const ovGotoMarketingBtn = document.getElementById('ov-goto-marketing-btn');
  ovGotoMarketingBtn?.addEventListener('click', () => {
    this.switchDashboardTab('marketing');
    this.switchMarketingSubTab('overview');
  });

  // 2. Sub-Navigation Tabs
  document.querySelectorAll('.mkt-subnav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-mkt-subtab');
      if (target) this.switchMarketingSubTab(target);
    });
  });

  // Quick tool buttons
  document.querySelectorAll('.btn-goto-subtab').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-target-subtab');
      if (target) this.switchMarketingSubTab(target);
    });
  });

  // 3. 1-Click Promote Controls
  const promoteTypeSelect = document.getElementById('promote-type-select');
  promoteTypeSelect?.addEventListener('change', () => {
    this.updatePromoteTemplateDropdown();
  });

  const promoteTemplateSelect = document.getElementById('promote-template-select');
  promoteTemplateSelect?.addEventListener('change', () => {
    this.applySelectedPromoteTemplate();
  });

  ['promote-biz-name', 'promote-product', 'promote-offer', 'promote-link', 'promote-phone'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => {
      this.updatePromoteMockup();
    });
  });

  document.getElementById('promote-lang-en-btn')?.addEventListener('click', () => {
    this.currentPromoteLang = 'en';
    this.updatePromoteLanguageUI();
    this.updatePromoteMockup();
  });

  document.getElementById('promote-lang-hi-btn')?.addEventListener('click', () => {
    this.currentPromoteLang = 'hi';
    this.updatePromoteLanguageUI();
    this.updatePromoteMockup();
  });

  document.getElementById('promote-share-whatsapp-btn')?.addEventListener('click', () => {
    const text = document.getElementById('promote-mockup-bubble-text')?.innerText || '';
    this.handleShareOnWhatsApp(text);
  });

  document.getElementById('promote-copy-text-btn')?.addEventListener('click', () => {
    const text = document.getElementById('promote-mockup-bubble-text')?.innerText || '';
    this.handleCopyMarketingText(text, 'Promotional Message');
  });

  // 4 Share Quick Cards
  document.getElementById('share-biz-profile-btn')?.addEventListener('click', () => {
    const biz = this.data.business || {};
    const phone = this.data.whatsapp?.phoneNumber || '+1 555-640-4830';
    const text = `✨ *${biz.name || 'Our Business'}* ✨\n\n📍 *Address:* ${biz.address || 'Central District'}\n📞 *Call/WhatsApp:* ${phone}\n🌐 *Website:* ${biz.website || 'https://flowpilot.ai'}\n⏰ *Hours:* ${biz.businessHours || 'Mon-Fri 9:00 AM - 6:00 PM'}\n\n👉 *Reply directly to this chat for personal assistance!*`;
    this.handleShareOnWhatsApp(text);
  });

  document.getElementById('share-website-link-btn')?.addEventListener('click', () => {
    const biz = this.data.business || {};
    const link = biz.website || 'https://flowpilot.ai';
    const text = `🌟 *Discover what is new at ${biz.name || 'our store'}!* 🌟\n\nBrowse our full catalog, view special offers, and order online:\n👉 ${link}\n\n_Reply to this chat if you have any questions!_`;
    this.handleShareOnWhatsApp(text);
  });

  document.getElementById('share-poster-preview-btn')?.addEventListener('click', () => {
    this.openPosterModal();
  });

  document.getElementById('share-catalogue-btn')?.addEventListener('click', () => {
    this.handleDownloadBrochure();
  });

  // 4. Message Creator Controls
  document.querySelectorAll('.creator-cat-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.creator-cat-pill').forEach(b => {
        b.classList.remove('active', 'bg-emerald-600', 'text-white');
        b.classList.add('text-slate-600');
      });
      btn.classList.add('active', 'bg-emerald-600', 'text-white');
      btn.classList.remove('text-slate-600');
      this.currentCreatorCat = btn.getAttribute('data-cat') || 'all';
      this.renderCreatorTemplatesList();
    });
  });

  const creatorMsgInput = document.getElementById('creator-message-input');
  creatorMsgInput?.addEventListener('input', () => {
    this.updateCreatorMockup();
  });

  // Formatting Buttons
  document.getElementById('fmt-bold-btn')?.addEventListener('click', () => this.insertFormatting('*', '*'));
  document.getElementById('fmt-italic-btn')?.addEventListener('click', () => this.insertFormatting('_', '_'));
  document.getElementById('fmt-strike-btn')?.addEventListener('click', () => this.insertFormatting('~', '~'));
  document.getElementById('fmt-bullet-btn')?.addEventListener('click', () => this.insertFormatting('\n• ', ''));

  document.querySelectorAll('.fmt-emoji-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const emoji = btn.getAttribute('data-emoji') || '';
      this.insertTextAtCursor(emoji);
    });
  });

  document.querySelectorAll('.fmt-var-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = btn.getAttribute('data-var') || '';
      this.insertTextAtCursor(` ${v} `);
    });
  });

  document.getElementById('creator-ai-rewrite-btn')?.addEventListener('click', () => {
    this.switchMarketingSubTab('ai');
    const input = document.getElementById('creator-message-input');
    if (input && input.value.trim()) {
      const aiPrompt = document.getElementById('ai-prompt-input');
      if (aiPrompt) aiPrompt.value = `Rewrite and boost conversion for this WhatsApp promotional copy:\n${input.value.trim()}`;
    }
  });

  document.getElementById('creator-share-wa-btn')?.addEventListener('click', () => {
    const text = document.getElementById('creator-message-input')?.value || '';
    if (!text.trim()) {
      this.showToast('Please type or select a message to share', 'warning');
      return;
    }
    this.handleShareOnWhatsApp(text);
  });

  document.getElementById('creator-copy-btn')?.addEventListener('click', () => {
    const text = document.getElementById('creator-message-input')?.value || '';
    this.handleCopyMarketingText(text, 'Message copy');
  });

  document.getElementById('creator-save-campaign-btn')?.addEventListener('click', () => {
    const text = document.getElementById('creator-message-input')?.value || '';
    this.openCreateCampaignModal(text);
  });

  // 5. AI Marketing Assistant & Chat Controls
  document.querySelectorAll('.ai-preset-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const prompt = chip.getAttribute('data-prompt') || '';
      const promptInput = document.getElementById('ai-prompt-input');
      if (promptInput) {
        promptInput.value = prompt;
      }
      const chatInput = document.getElementById('ai-chat-input');
      if (chatInput) {
        chatInput.value = prompt;
        chatInput.focus();
      }
    });
  });

  const aiChatForm = document.getElementById('ai-chat-form');
  aiChatForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    this.handleSendAiChat();
  });

  const aiChatInput = document.getElementById('ai-chat-input');
  aiChatInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      this.handleSendAiChat();
    }
  });

  document.getElementById('ai-chat-clear-btn')?.addEventListener('click', () => {
    this.clearAiChatHistory();
  });

  document.getElementById('ai-generate-submit-btn')?.addEventListener('click', () => {
    this.handleGenerateAiMarketingCopy();
  });

  document.getElementById('ai-use-in-creator-btn')?.addEventListener('click', () => {
    const outputBox = document.getElementById('ai-output-box');
    const text = outputBox?.innerText || '';
    if (text) {
      const creatorInput = document.getElementById('creator-message-input');
      if (creatorInput) creatorInput.value = text;
      this.switchDashboardTab('message-creator');
      this.updateCreatorMockup();
      this.showToast('AI copy applied to Message Creator!', 'success');
    }
  });

  document.getElementById('ai-share-wa-btn')?.addEventListener('click', () => {
    const outputBox = document.getElementById('ai-output-box');
    const text = outputBox?.innerText || '';
    if (text) this.handleShareOnWhatsApp(text);
  });

  // 6. Broadcast Campaigns Controls
  document.getElementById('mkt-overview-new-camp-btn')?.addEventListener('click', () => {
    this.openCreateCampaignModal();
  });

  document.getElementById('btn-open-create-campaign-modal')?.addEventListener('click', () => {
    this.openCreateCampaignModal();
  });

  document.getElementById('form-create-campaign')?.addEventListener('submit', (e) => {
    e.preventDefault();
    this.handleSaveCampaignFromModal(true); // send now
  });

  document.getElementById('camp-btn-save-draft')?.addEventListener('click', () => {
    this.handleSaveCampaignFromModal(false); // draft
  });

  // 7. Customers & Consent Controls
  document.getElementById('btn-open-add-customer-modal')?.addEventListener('click', () => {
    this.openAddCustomerModal();
  });

  document.getElementById('btn-open-import-customers-modal')?.addEventListener('click', () => {
    this.openImportCustomersModal();
  });

  document.getElementById('btn-export-customers-csv')?.addEventListener('click', () => {
    this.exportCustomersCsv();
  });

  document.getElementById('form-add-customer')?.addEventListener('submit', (e) => {
    e.preventDefault();
    this.handleAddCustomerSubmit();
  });

  document.getElementById('form-import-customers')?.addEventListener('submit', (e) => {
    e.preventDefault();
    this.handleImportCustomersSubmit();
  });

  document.getElementById('customers-search-input')?.addEventListener('input', () => {
    this.renderMarketingCustomers();
  });

  document.getElementById('customers-category-filter')?.addEventListener('change', () => {
    this.renderMarketingCustomers();
  });

  document.getElementById('customers-consent-filter')?.addEventListener('change', () => {
    this.renderMarketingCustomers();
  });

  // 8. Device Connection Controls
  document.getElementById('btn-reconnect-wa-account')?.addEventListener('click', () => {
    this.openConnectWhatsAppModal();
  });

  document.getElementById('btn-disconnect-wa-account')?.addEventListener('click', () => {
    this.confirmDisconnectWhatsApp();
  });

  document.getElementById('form-connect-whatsapp-advanced')?.addEventListener('submit', (e) => {
    e.preventDefault();
    this.handleConnectWhatsAppSubmit();
  });

  // Poster Modal
  document.getElementById('poster-download-png-btn')?.addEventListener('click', () => {
    this.handleDownloadPosterCard();
  });

  document.getElementById('poster-share-whatsapp-btn')?.addEventListener('click', () => {
    const biz = document.getElementById('poster-card-biz-name')?.innerText || 'Our Business';
    const offer = document.getElementById('poster-card-offer-badge')?.innerText || 'Special Offer';
    const text = `🎉 *${offer} from ${biz}!* 🎉\n\nOrder directly on WhatsApp or visit our website!\n📞 Phone: ${this.data.whatsapp?.phoneNumber || '+1 555-640-4830'}\n🌐 Website: ${this.data.business?.website || 'https://flowpilot.ai'}`;
    this.handleShareOnWhatsApp(text);
  });
}

// ============================================================================
// SUB-TAB NAVIGATION
// ============================================================================

export function switchMarketingSubTab(subTabName) {
  const promotedTabs = {
    'creator': 'message-creator',
    'ai': 'ai-assistant',
    'broadcast': 'campaigns',
    'campaigns': 'campaigns',
    'customers': 'customers'
  };

  if (promotedTabs[subTabName] && typeof this.switchDashboardTab === 'function') {
    this.switchDashboardTab(promotedTabs[subTabName]);
    return;
  }

  this.activeMarketingSubTab = subTabName;

  document.querySelectorAll('.mkt-subnav-btn').forEach(btn => {
    const target = btn.getAttribute('data-mkt-subtab');
    if (target === subTabName) {
      btn.classList.add('active', 'font-semibold', 'text-emerald-900', 'bg-emerald-50');
      btn.classList.remove('text-slate-600', 'hover:bg-slate-50');
    } else {
      btn.classList.remove('active', 'font-semibold', 'text-emerald-900', 'bg-emerald-50');
      btn.classList.add('text-slate-600', 'hover:bg-slate-50');
    }
  });

  document.querySelectorAll('.mkt-subview').forEach(view => {
    view.classList.add('hidden');
  });

  const targetView = document.getElementById(`mkt-view-${subTabName}`);
  if (targetView) targetView.classList.remove('hidden');

  switch (subTabName) {
    case 'overview':
      this.renderMarketingOverview();
      break;
    case 'promote':
      this.renderPromoteBusiness();
      break;
    case 'creator':
      this.renderMessageCreator();
      break;
    case 'ai':
      this.renderAiAssistant();
      break;
    case 'broadcast':
      this.renderMarketingCampaigns();
      break;
    case 'customers':
      this.renderMarketingCustomers();
      break;
    case 'connection':
      this.renderWhatsAppConnectionTab();
      break;
  }
}

export function renderMarketing() {
  this.initMarketing();
  this.updateMarketingPills();
  const dashboardTabToSubtab = {
    customers: 'customers',
    campaigns: 'broadcast',
    'message-creator': 'creator',
    'ai-assistant': 'ai'
  };
  this.switchMarketingSubTab(dashboardTabToSubtab[this.activeDashTab] || this.activeMarketingSubTab || 'overview');
}

export function updateMarketingPills() {
  const isConnected = this.data.whatsapp?.status === 'connected';
  const phone = this.data.whatsapp?.phoneNumber || '+1 555-640-4830';

  const pill = document.getElementById('mkt-connection-status-pill');
  const indicator = document.getElementById('mkt-pill-indicator');
  const phoneDisplay = document.getElementById('mkt-connected-phone-display');
  const statusText = document.getElementById('mkt-pill-status-text');

  if (pill && phoneDisplay && statusText) {
    if (isConnected) {
      pill.className = 'flex items-center gap-2 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 text-xs font-medium text-emerald-900';
      if (indicator) indicator.className = 'w-2 h-2 rounded-full bg-emerald-500';
      phoneDisplay.textContent = phone;
      statusText.textContent = '• Connected';
    } else {
      pill.className = 'flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-100 text-xs font-medium text-slate-600';
      if (indicator) indicator.className = 'w-2 h-2 rounded-full bg-slate-400';
      phoneDisplay.textContent = 'WhatsApp Not Linked';
      statusText.textContent = '• Disconnected';
    }
  }
}

// ============================================================================
// 1. OVERVIEW & ANALYTICS
// ============================================================================

export async function renderMarketingOverview() {
  let stats = this.data.marketingOverview?.overview;
  let campaigns = this.data.marketingCampaigns || [];

  try {
    const res = await fetch('/api/marketing/overview');
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.overview) {
        stats = json.overview;
        campaigns = json.recentCampaigns || campaigns;
      }
    }
  } catch (e) {}

  if (stats) {
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };

    setText('mkt-stat-total-customers', stats.totalCustomers ?? 0);
    setText('mkt-stat-opted-in-count', stats.optedInCount ?? 0);
    setText('mkt-optin-rate-tag', `${stats.optedInCount ?? 0} opted in`);
    setText('mkt-stat-messages-sent', stats.analyticsAvailable ? (stats.totalMessagesSent ?? 0) : 'No data available');
    setText('mkt-stat-delivered-rate', stats.deliveryAnalyticsAvailable ? String(stats.totalDelivered ?? 0) : 'No data available');
    setText('mkt-stat-read-rate', stats.readAnalyticsAvailable ? String(stats.totalRead ?? 0) : 'No data available');
    setText('mkt-stat-click-rate', stats.engagementRate === null || stats.engagementRate === undefined ? 'No data available' : `${stats.engagementRate}% read`);
    setText('mkt-stat-total-campaigns', stats.totalCampaigns ?? campaigns.length);
    setText('mkt-stat-templates-count', '');
    const activeBadge = document.getElementById('mkt-stat-active-badge');
    if (activeBadge) activeBadge.textContent = `${stats.activeCampaignsCount ?? 0} active`;
  }

  // Populate recent campaigns
  const tbody = document.getElementById('mkt-overview-campaigns-tbody');
  if (tbody) {
    if (campaigns.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="py-6 text-center text-xs text-slate-400">No campaigns yet. Click "1-Click Promote" to start sharing!</td></tr>`;
      return;
    }

    tbody.innerHTML = campaigns.slice(0, 5).map(c => `
      <tr class="hover:bg-slate-50 transition-colors">
        <td class="py-3 px-3">
          <div class="font-bold text-slate-900">${this.escapeHtml(c.name)}</div>
          <div class="text-[11px] text-slate-400 truncate max-w-[200px]">${this.escapeHtml(c.messageContent.slice(0, 60))}…</div>
        </td>
        <td class="py-3 px-3">
          <span class="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">${this.escapeHtml(c.typeLabel || c.type)}</span>
        </td>
        <td class="py-3 px-3 text-xs text-slate-600">${this.escapeHtml(c.targetCategoryLabel || c.targetCategory)}</td>
        <td class="py-3 px-3">
          <div class="text-xs font-semibold text-slate-900">${c.sentCount || c.recipientCount || 0} sent</div>
          <div class="text-[10px] text-slate-400">${c.deliveredCount || 0} delivered • ${c.readCount || 0} read</div>
        </td>
        <td class="py-3 px-3">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${c.status === 'completed' || c.status === 'sent' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
            <span class="w-1.5 h-1.5 rounded-full ${c.status === 'completed' || c.status === 'sent' ? 'bg-emerald-600' : 'bg-amber-600'}"></span>
            ${c.status === 'completed' || c.status === 'sent' ? 'Delivered' : 'Draft'}
          </span>
        </td>
        <td class="py-3 px-3 text-right">
          <button type="button" class="btn-share-camp px-2.5 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors" data-camp-id="${c.id}">
            Share &rarr;
          </button>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('.btn-share-camp').forEach(btn => {
      btn.addEventListener('click', () => {
        const campId = btn.getAttribute('data-camp-id');
        const camp = campaigns.find(x => x.id === campId);
        if (camp) this.handleShareOnWhatsApp(camp.messageContent);
      });
    });
  }
}

// ============================================================================
// 2. PROMOTE MY BUSINESS (1-CLICK SHARING)
// ============================================================================

export function renderPromoteBusiness() {
  this.updatePromoteTemplateDropdown();
  this.prefillPromoteInputs();
  this.updatePromoteMockup();
}

export async function updatePromoteTemplateDropdown() {
  const typeSelect = document.getElementById('promote-type-select');
  const tmplSelect = document.getElementById('promote-template-select');
  if (!typeSelect || !tmplSelect) return;

  const selectedCategory = typeSelect.value;
  let templates = this.data.marketingTemplates || [];

  try {
    const res = await fetch(`/api/marketing/templates?category=${encodeURIComponent(selectedCategory)}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.templates?.length) templates = json.templates;
    }
  } catch (e) {}

  tmplSelect.innerHTML = templates.map(t => `
    <option value="${t.id}">${this.escapeHtml(t.title)}</option>
  `).join('');

  if (templates.length > 0) {
    this.applySelectedPromoteTemplate();
  }
}

export function prefillPromoteInputs() {
  const biz = this.data.business || {};
  const wa = this.data.whatsapp || {};

  const bizInput = document.getElementById('promote-biz-name');
  if (bizInput && !bizInput.value) {
    bizInput.value = biz.name || 'FlowPilot Mini Store';
  }

  const prodInput = document.getElementById('promote-product');
  if (prodInput && !prodInput.value) {
    prodInput.value = 'Cute Stationery & Gifts';
  }

  const offerInput = document.getElementById('promote-offer');
  if (offerInput && !offerInput.value) {
    offerInput.value = 'Flat 20% Off + Free Gift Box';
  }

  const linkInput = document.getElementById('promote-link');
  if (linkInput && !linkInput.value) {
    linkInput.value = biz.website || 'https://flowpilot.ai';
  }

  const phoneInput = document.getElementById('promote-phone');
  if (phoneInput && !phoneInput.value) {
    phoneInput.value = wa.phoneNumber || '+1 555-640-4830';
  }
}

export function applySelectedPromoteTemplate() {
  const tmplSelect = document.getElementById('promote-template-select');
  const tmplId = tmplSelect?.value;
  if (!tmplId) return;

  const templates = this.data.marketingTemplates || [];
  const tmpl = templates.find(t => t.id === tmplId);
  if (!tmpl) return;

  this.currentActiveTemplate = tmpl;
  this.updatePromoteMockup();
}

export function updatePromoteLanguageUI() {
  const enBtn = document.getElementById('promote-lang-en-btn');
  const hiBtn = document.getElementById('promote-lang-hi-btn');
  if (this.currentPromoteLang === 'hi') {
    hiBtn?.classList.add('bg-emerald-100', 'text-emerald-800', 'font-semibold');
    hiBtn?.classList.remove('text-slate-600');
    enBtn?.classList.remove('bg-emerald-100', 'text-emerald-800', 'font-semibold');
    enBtn?.classList.add('text-slate-600');
  } else {
    enBtn?.classList.add('bg-emerald-100', 'text-emerald-800', 'font-semibold');
    enBtn?.classList.remove('text-slate-600');
    hiBtn?.classList.remove('bg-emerald-100', 'text-emerald-800', 'font-semibold');
    hiBtn?.classList.add('text-slate-600');
  }
}

export function updatePromoteMockup() {
  const bubble = document.getElementById('promote-mockup-bubble-text');
  const headerTitle = document.getElementById('promote-mockup-header-title');
  const timeEl = document.getElementById('promote-mockup-bubble-time');

  const bizName = document.getElementById('promote-biz-name')?.value || 'FlowPilot Mini Store';
  const prod = document.getElementById('promote-product')?.value || 'Cute Stationery & Home Decor';
  const offer = document.getElementById('promote-offer')?.value || 'Flat 20% Off';
  const link = document.getElementById('promote-link')?.value || 'https://flowpilot.ai';
  const phone = document.getElementById('promote-phone')?.value || '+1 555-640-4830';
  const addr = this.data.business?.address || 'City Center';

  if (headerTitle) headerTitle.textContent = bizName;
  if (timeEl) {
    timeEl.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  const tmpl = this.currentActiveTemplate;
  let rawText = '';

  if (tmpl) {
    rawText = this.currentPromoteLang === 'hi' && tmpl.hindiContent ? tmpl.hindiContent : tmpl.content;
  } else {
    rawText = `✨ *Welcome to {business_name}!* ✨\n\nUpgrade your experience with our *{product_service}*!\n\n🎁 *Special Offer:* {offer_details}\n\n📍 *Address:* {address}\n📞 *Call/WhatsApp:* {phone}\n🌐 *Website:* {website_link}\n\n👉 *Reply "OFFER" to claim your voucher!*`;
  }

  const formatted = rawText
    .replace(/\{business_name\}/gi, bizName)
    .replace(/\{product_service\}/gi, prod)
    .replace(/\{offer_details\}/gi, offer)
    .replace(/\{website_link\}/gi, link)
    .replace(/\{phone\}/gi, phone)
    .replace(/\{address\}/gi, addr);

  if (bubble) {
    bubble.innerHTML = this.renderWhatsAppFormattedText(formatted);
  }
}

// ============================================================================
// 3. PROMOTIONAL MESSAGE CREATOR
// ============================================================================

export function renderMessageCreator() {
  this.renderCreatorTemplatesList();
  this.updateCreatorMockup();
}

export async function renderCreatorTemplatesList() {
  const container = document.getElementById('creator-templates-grid');
  if (!container) return;

  let templates = this.data.marketingTemplates || [];
  try {
    const res = await fetch(`/api/marketing/templates?category=${encodeURIComponent(this.currentCreatorCat || 'all')}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.templates) templates = json.templates;
    }
  } catch (e) {}

  if (templates.length === 0) {
    container.innerHTML = `<div class="col-span-3 text-xs text-slate-400 py-4 text-center">No templates in this category.</div>`;
    return;
  }

  container.innerHTML = templates.map(t => `
    <div class="border border-slate-200 hover:border-emerald-500 rounded-xl p-3 bg-white shadow-2xs flex flex-col justify-between transition-all cursor-pointer group" data-load-template="${t.id}">
      <div>
        <div class="flex items-center justify-between mb-1">
          <span class="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">${this.escapeHtml(t.categoryLabel)}</span>
        </div>
        <h4 class="font-bold text-slate-900 text-xs group-hover:text-emerald-700 transition-colors">${this.escapeHtml(t.title)}</h4>
        <p class="text-[11px] text-slate-500 mt-1 line-clamp-2">${this.escapeHtml(t.description)}</p>
      </div>
      <button type="button" class="mt-3 w-full py-1.5 px-2 text-[11px] font-semibold text-emerald-800 bg-emerald-50 group-hover:bg-emerald-600 group-hover:text-white rounded-md transition-colors">
        Load Template &rarr;
      </button>
    </div>
  `).join('');

  container.querySelectorAll('[data-load-template]').forEach(card => {
    card.addEventListener('click', () => {
      const id = card.getAttribute('data-load-template');
      const tmpl = templates.find(x => x.id === id);
      if (tmpl) {
        const input = document.getElementById('creator-message-input');
        if (input) {
          const biz = this.data.business?.name || 'FlowPilot Mini Store';
          const link = this.data.business?.website || 'https://flowpilot.ai';
          const phone = this.data.whatsapp?.phoneNumber || '+1 555-640-4830';
          const filled = tmpl.content
            .replace(/\{business_name\}/gi, biz)
            .replace(/\{product_service\}/gi, 'Our Premium Products')
            .replace(/\{offer_details\}/gi, 'Flat 20% Off')
            .replace(/\{website_link\}/gi, link)
            .replace(/\{phone\}/gi, phone)
            .replace(/\{address\}/gi, 'City Center');
          input.value = filled;
          this.updateCreatorMockup();
          this.showToast(`Loaded "${tmpl.title}"`, 'success');
        }
      }
    });
  });

  // If input is empty, load first template by default
  const input = document.getElementById('creator-message-input');
  if (input && !input.value.trim() && templates.length > 0) {
    const t0 = templates[0];
    const biz = this.data.business?.name || 'FlowPilot Mini Store';
    input.value = t0.content.replace(/\{business_name\}/gi, biz).replace(/\{website_link\}/gi, 'https://flowpilot.ai');
    this.updateCreatorMockup();
  }
}

export function updateCreatorMockup() {
  const input = document.getElementById('creator-message-input');
  const bubble = document.getElementById('creator-mockup-bubble-text');
  const countEl = document.getElementById('creator-char-count');
  const text = input?.value || '';

  if (countEl) countEl.textContent = `${text.length} characters`;
  if (bubble) {
    bubble.innerHTML = this.renderWhatsAppFormattedText(text || 'Type your message in the editor to see preview...');
  }
}

export function insertFormatting(prefix, suffix) {
  const input = document.getElementById('creator-message-input');
  if (!input) return;

  const start = input.selectionStart || 0;
  const end = input.selectionEnd || 0;
  const val = input.value;
  const selected = val.substring(start, end) || 'text';
  const replacement = `${prefix}${selected}${suffix}`;

  input.value = val.substring(0, start) + replacement + val.substring(end);
  input.focus();
  input.selectionStart = start + prefix.length;
  input.selectionEnd = start + prefix.length + selected.length;
  this.updateCreatorMockup();
}

export function insertTextAtCursor(text) {
  const input = document.getElementById('creator-message-input');
  if (!input) return;

  const start = input.selectionStart || 0;
  const end = input.selectionEnd || 0;
  const val = input.value;
  input.value = val.substring(0, start) + text + val.substring(end);
  input.focus();
  input.selectionStart = input.selectionEnd = start + text.length;
  this.updateCreatorMockup();
}

// ============================================================================
// 4. AI MARKETING COPYWRITER
// ============================================================================

export async function handleGenerateAiMarketingCopy() {
  const promptInput = document.getElementById('ai-prompt-input');
  const toneSelect = document.getElementById('ai-tone-select');
  const langSelect = document.getElementById('ai-lang-select');
  const btnSpinner = document.getElementById('ai-btn-spinner');
  const btnText = document.getElementById('ai-btn-text');
  const submitBtn = document.getElementById('ai-generate-submit-btn');

  const customPrompt = promptInput?.value || '';
  const tone = toneSelect?.value || 'friendly';
  const language = langSelect?.value || 'en';

  if (btnSpinner) btnSpinner.classList.remove('hidden');
  if (btnText) btnText.textContent = 'Generating Copy via AI...';
  if (submitBtn) submitBtn.disabled = true;

  try {
    const res = await fetch('/api/marketing/ai-generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessName: this.data.business?.name || 'FlowPilot Mini Store',
        industry: this.data.business?.industry || 'Gifts & Home Decor',
        campaignType: 'promotional',
        productOrService: 'Cute Stationery & Handcrafted Gifts',
        offerDetails: 'Flat 20% Off + Free Gift Box',
        tone,
        language,
        customPrompt,
        includeEmojis: true,
        includeCta: true,
        websiteUrl: this.data.business?.website || 'https://flowpilot.ai',
        phone: this.data.whatsapp?.phoneNumber || '+1 555-640-4830'
      })
    });

    const data = await res.json();
    if (data.success && data.message) {
      const outputBox = document.getElementById('ai-output-box');
      if (outputBox) outputBox.innerText = data.message;

      const modelTag = document.getElementById('ai-model-tag');
      if (modelTag) modelTag.textContent = data.model || 'openrouter/free';

      const tipsList = document.getElementById('ai-tips-list');
      if (tipsList && Array.isArray(data.strategyTips)) {
        tipsList.innerHTML = data.strategyTips.map(t => `<li>${this.escapeHtml(t)}</li>`).join('');
      }

      this.showToast('AI WhatsApp copy generated successfully!', 'success');
    } else {
      this.showToast('Generation failed. Please try again.', 'error');
    }
  } catch (err) {
    this.showToast(`AI generation error: ${err.message}`, 'error');
  } finally {
    if (btnSpinner) btnSpinner.classList.add('hidden');
    if (btnText) btnText.textContent = 'Generate AI WhatsApp Copy';
    if (submitBtn) submitBtn.disabled = false;
  }
}

export function renderAiAssistant() {
  const container = document.getElementById('ai-chat-messages-container');
  if (!container) return;

  if (!this.aiChatHistory || this.aiChatHistory.length === 0) {
    const bizName = this.data.business?.name || 'your business';
    this.aiChatHistory = [
      {
        role: 'assistant',
        content: `👋 Hello! I am your FlowPilot WhatsApp Marketing & Growth Assistant for *${bizName}*.\n\nI can help you:\n• Draft high-converting WhatsApp promotional messages & festive announcements\n• Plan broadcast schedules & customer segmentation strategy\n• Suggest polite follow-up messages for customer enquiries\n• Write marketing copy in English, हिन्दी, or Hinglish\n\nHow can I help you today? Try typing below or click any of the preset prompts above!`,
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
              <button type="button" class="btn-chat-use-in-creator px-2 py-1 rounded bg-purple-50 hover:bg-purple-100 text-purple-700 font-medium transition-colors" data-msg-idx="${idx}">
                ✍️ Use in Creator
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
      if (text) this.handleCopyMarketingText(text, 'AI response');
    });
  });

  container.querySelectorAll('.btn-chat-use-in-creator').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = parseInt(btn.getAttribute('data-msg-idx') || '0', 10);
      const text = this.aiChatHistory[idx]?.content;
      if (text) {
        const creatorInput = document.getElementById('creator-message-input');
        if (creatorInput) creatorInput.value = text;
        this.switchDashboardTab('message-creator');
        this.updateCreatorMockup();
        this.showToast('Copied to Message Creator!', 'success');
      }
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

export function renderAiMarketingAssistant() {
  return renderAiAssistant.call(this);
}

export async function handleSendAiChat() {
  const inputEl = document.getElementById('ai-chat-input');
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

  const tone = document.getElementById('ai-tone-select')?.value || 'friendly';
  const language = document.getElementById('ai-lang-select')?.value || 'en';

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
      content: `Network error: ${err.message}. Please check your connection and try again.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });
    this.renderAiAssistant();
  }
}

export function clearAiChatHistory() {
  this.aiChatHistory = [];
  this.renderAiAssistant();
  this.showToast('Chat history cleared', 'info');
}

// ============================================================================
// 5. BROADCAST CAMPAIGNS
// ============================================================================

export async function renderMarketingCampaigns() {
  const tbody = document.getElementById('campaigns-full-table-tbody');
  if (!tbody) return;

  // Show loading state
  tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-xs text-slate-400">Loading campaigns...</td></tr>`;

  let campaigns = this.data.marketingCampaigns || [];
  try {
    const res = await fetch('/api/marketing/campaigns');
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.campaigns) campaigns = json.campaigns;
    }
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-xs text-red-600">Error loading campaigns. Please refresh the page.</td></tr>`;
    return;
  }

  if (campaigns.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-xs text-slate-400">No campaigns yet. Click "+ Create Broadcast Campaign" to begin.</td></tr>`;
    return;
  }

  tbody.innerHTML = campaigns.map(c => `
    <tr class="hover:bg-slate-50 transition-colors">
      <td class="py-3.5 px-3">
        <div class="font-bold text-slate-900">${this.escapeHtml(c.name)}</div>
        <div class="text-xs text-slate-500 truncate max-w-[220px] mt-0.5">${this.escapeHtml(c.messageContent.slice(0, 70))}…</div>
      </td>
      <td class="py-3.5 px-3">
        <span class="px-2 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-700">${this.escapeHtml(c.typeLabel || c.type)}</span>
      </td>
      <td class="py-3.5 px-3 text-xs text-slate-600 font-medium">
        ${this.escapeHtml(c.targetCategoryLabel || c.targetCategory)}
      </td>
      <td class="py-3.5 px-3">
        <div class="text-xs font-bold text-slate-900">${c.sentCount || 0} / ${c.recipientCount || c.sentCount || 0}</div>
        <div class="text-[10px] text-emerald-700 font-semibold">${c.deliveredCount || 0} delivered • ${c.readCount || 0} read</div>
      </td>
      <td class="py-3.5 px-3">
        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${c.status === 'completed' || c.status === 'sent' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
          <span class="w-1.5 h-1.5 rounded-full ${c.status === 'completed' || c.status === 'sent' ? 'bg-emerald-600' : 'bg-amber-600'}"></span>
          ${c.status === 'completed' || c.status === 'sent' ? 'Sent & Delivered' : 'Draft / Ready'}
        </span>
      </td>
      <td class="py-3.5 px-3 text-right space-x-1.5 whitespace-nowrap">
        ${c.status !== 'completed' ? `
          <button type="button" class="btn-dispatch-campaign px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs" data-camp-id="${c.id}">
            Broadcast
          </button>
        ` : `
          <button type="button" class="btn-share-camp px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800" data-camp-id="${c.id}">
            Share
          </button>
        `}
        <button type="button" class="btn-delete-campaign p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50" data-camp-id="${c.id}" title="Delete Campaign">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
        </button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.btn-dispatch-campaign').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-camp-id');
      this.handleBroadcastCampaign(id);
    });
  });

  tbody.querySelectorAll('.btn-share-camp').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-camp-id');
      const c = campaigns.find(x => x.id === id);
      if (c) this.handleShareOnWhatsApp(c.messageContent);
    });
  });

  tbody.querySelectorAll('.btn-delete-campaign').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-camp-id');
      this.confirmDeleteCampaign(id);
    });
  });
}

export async function handleBroadcastCampaign(id) {
  if (!confirm('Broadcast this campaign to all opted-in customers in the target category via official WhatsApp Business API?')) {
    return;
  }

  this.showToast('Broadcasting campaign via Meta WhatsApp Cloud API...', 'info');

  try {
    const res = await fetch(`/api/marketing/campaigns/${id}/send`, { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      this.showToast(`Broadcast successful! Sent to ${data.sentCount} customer(s).`, 'success');
      this.renderMarketingCampaigns();
      this.renderMarketingOverview();
    } else {
      this.showToast(`Broadcast error: ${data.message}`, 'error');
    }
  } catch (err) {
    this.showToast(`Network error: ${err.message}`, 'error');
  }
}

export async function confirmDeleteCampaign(id) {
  if (!confirm('Are you sure you want to delete this campaign?')) return;
  try {
    const res = await fetch(`/api/marketing/campaigns/${id}`, { method: 'DELETE' });
    if (res.ok) {
      this.showToast('Campaign deleted.', 'info');
      this.renderMarketingCampaigns();
      this.renderMarketingOverview();
    }
  } catch (e) {}
}

// ============================================================================
// 6. CUSTOMERS & CONSENT MANAGEMENT
// ============================================================================

export async function renderMarketingCustomers() {
  const tbody = document.getElementById('customers-table-tbody');
  if (!tbody) return;

  const q = document.getElementById('customers-search-input')?.value || '';
  const cat = document.getElementById('customers-category-filter')?.value || 'all';
  const consent = document.getElementById('customers-consent-filter')?.value || 'all';

  // Show loading state
  tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-xs text-slate-400">Loading customers...</td></tr>`;

  let list = this.data.marketingCustomers || [];
  try {
    const res = await fetch(`/api/customers?query=${encodeURIComponent(q)}&category=${encodeURIComponent(cat)}&consentStatus=${encodeURIComponent(consent)}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.customers) {
        list = json.customers;
        this.data.marketingCustomers = list;
      }
    }
  } catch (e) {
    tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-xs text-red-600">Error loading customers. Please refresh the page.</td></tr>`;
    return;
  }

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="py-8 text-center text-xs text-slate-400">No customers found matching filters.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(c => {
    const isOptedIn = c.consentStatus === 'opted_in';
    const cleanPhone = (c.rawPhone || c.phoneNumber || '').replace(/\D/g, '');
    return `
      <tr class="hover:bg-slate-50 transition-colors">
        <td class="py-3 px-3">
          <div class="font-bold text-slate-900">${this.escapeHtml(c.name)}</div>
          <div class="text-[11px] text-slate-400">${this.escapeHtml(c.notes || '')}</div>
        </td>
        <td class="py-3 px-3 font-mono text-xs text-slate-800">
          ${this.escapeHtml(c.phoneNumber)}
        </td>
        <td class="py-3 px-3">
          <span class="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">${this.escapeHtml(c.categoryLabel || c.category)}</span>
        </td>
        <td class="py-3 px-3">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${isOptedIn ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}">
            <span class="w-1.5 h-1.5 rounded-full ${isOptedIn ? 'bg-emerald-600' : 'bg-red-600'}"></span>
            ${isOptedIn ? 'Opted-In' : 'Opted-Out'}
          </span>
        </td>
        <td class="py-3 px-3 text-xs text-slate-500">
          ${this.escapeHtml(c.consentSource || 'Direct Consent')}
        </td>
        <td class="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">
          <button
            type="button"
            class="btn-wa-direct px-2.5 py-1 text-xs font-bold rounded-md bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors"
            data-phone="${cleanPhone}"
            data-name="${this.escapeHtml(c.name)}"
            title="Chat on WhatsApp"
          >
            Chat
          </button>
          <button
            type="button"
            class="btn-edit-cust p-1 text-slate-400 hover:text-slate-800 rounded transition-colors"
            data-cust-id="${c.id}"
            title="Edit Customer"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
          </button>
          <button
            type="button"
            class="btn-toggle-optout px-2 py-1 text-xs font-medium rounded-md border ${isOptedIn ? 'border-amber-200 text-amber-700 hover:bg-amber-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'} transition-colors"
            data-cust-id="${c.id}"
            data-status="${c.consentStatus}"
          >
            ${isOptedIn ? 'Opt-Out' : 'Opt-In'}
          </button>
          <button
            type="button"
            class="btn-delete-cust p-1 text-slate-400 hover:text-red-600 rounded"
            data-cust-id="${c.id}"
            title="Delete Customer"
          >
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.btn-wa-direct').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = btn.getAttribute('data-phone');
      const name = btn.getAttribute('data-name');
      const text = `Hello ${name}! Reaching out from ${this.data.business?.name || 'our business'}. How can we assist you today?`;
      this.handleShareOnWhatsApp(text, p);
    });
  });

  tbody.querySelectorAll('.btn-edit-cust').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-cust-id');
      if (id) this.openEditCustomerModal(id);
    });
  });

  tbody.querySelectorAll('.btn-toggle-optout').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-cust-id');
      const curStatus = btn.getAttribute('data-status');
      this.handleToggleCustomerOptOut(id, curStatus);
    });
  });

  tbody.querySelectorAll('.btn-delete-cust').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-cust-id');
      this.confirmDeleteCustomer(id);
    });
  });
}

export async function handleToggleCustomerOptOut(id, currentStatus) {
  const newStatus = currentStatus === 'opted_in' ? 'opted_out' : 'opted_in';
  try {
    const res = await fetch(`/api/customers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        consentStatus: newStatus,
        consentSource: newStatus === 'opted_out' ? 'Manual Opt-Out via Dashboard' : 'Manual Opt-In Reactivation'
      })
    });
    if (res.ok) {
      this.showToast(`Customer consent status updated to ${newStatus}.`, 'success');
      this.renderMarketingCustomers();
      this.renderMarketingOverview();
    }
  } catch (e) {}
}

export async function confirmDeleteCustomer(id) {
  if (!confirm('Remove this customer record from the directory?')) return;
  try {
    const res = await fetch(`/api/customers/${id}`, { method: 'DELETE' });
    if (res.ok) {
      this.showToast('Customer record removed.', 'info');
      this.renderMarketingCustomers();
      this.renderMarketingOverview();
    }
  } catch (e) {}
}

// ============================================================================
// 7. WHATSAPP DEVICE CONNECTION
// ============================================================================

export async function renderWhatsAppConnectionTab() {
  try {
    const res = await fetch('/api/whatsapp/status');
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.whatsapp) {
        const wa = json.whatsapp;
        const setText = (id, val) => {
          const el = document.getElementById(id);
          if (el) el.textContent = val || '—';
        };

        setText('conn-phone-display', wa.phoneNumber || '+1 555-640-4830');
        setText('conn-quality-display', `${wa.qualityRating || 'HIGH'} (Green)`);
        setText('conn-limit-display', wa.messagingLimitTier || 'Tier 1 (1,000 / day)');
        setText('conn-version-display', wa.graphApiVersion || 'v21.0');
        setText('conn-phone-id-display', wa.phoneNumberId || '1397511970116821');
        setText('conn-waba-id-display', wa.wabaId || '28339641399044322');

        const liveBadge = document.getElementById('conn-live-badge');
        if (liveBadge) {
          if (wa.status === 'connected') {
            liveBadge.className = 'badge badge-converted';
            liveBadge.textContent = 'Live & Connected';
          } else {
            liveBadge.className = 'badge badge-new';
            liveBadge.textContent = 'Disconnected';
          }
        }
      }
    }
  } catch (e) {}
}

export async function confirmDisconnectWhatsApp() {
  if (!confirm('Are you sure you want to disconnect your WhatsApp Business account? Inbound automated replies and broadcasts will be paused.')) {
    return;
  }

  try {
    const res = await fetch('/api/whatsapp/disconnect', { method: 'POST' });
    if (res.ok) {
      this.data.whatsapp.status = 'not_connected';
      this.updateWhatsAppUI();
      this.updateMarketingPills();
      this.renderWhatsAppConnectionTab();
      this.showToast('WhatsApp Business account disconnected.', 'info');
    }
  } catch (e) {}
}

// ============================================================================
// MODAL MANAGEMENT & FORM SUBMISSIONS
// ============================================================================

export function openConnectWhatsAppModal() {
  const modal = document.getElementById('modal-connect-whatsapp-advanced');
  modal?.classList.remove('hidden');
}

export async function handleConnectWhatsAppSubmit() {
  const phone = document.getElementById('conn-input-phone')?.value || '';
  const phoneId = document.getElementById('conn-input-phone-id')?.value || '';
  const wabaId = document.getElementById('conn-input-waba-id')?.value || '';
  const token = document.getElementById('conn-input-token')?.value || '';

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
      this.updateMarketingPills();
      this.renderWhatsAppConnectionTab();
      this.showToast('WhatsApp Business account connected successfully!', 'success');
    } else {
      this.showToast(`Connection failed: ${data.message}`, 'error');
    }
  } catch (err) {
    this.showToast(`Error connecting WhatsApp: ${err.message}`, 'error');
  }
}

export function openAddCustomerModal() {
  const modal = document.getElementById('modal-add-customer');
  if (!modal) return;

  const form = document.getElementById('form-add-customer');
  form?.reset();

  const title = document.getElementById('cust-modal-title');
  if (title) title.textContent = 'Add New Customer';
  const subtitle = document.getElementById('cust-modal-subtitle');
  if (subtitle) subtitle.textContent = 'Add customer contact details and confirm WhatsApp opt-in consent.';

  const editId = document.getElementById('cust-edit-id');
  if (editId) editId.value = '';

  const consentBox = document.getElementById('cust-consent-checkbox');
  if (consentBox) consentBox.checked = true;

  modal.classList.remove('hidden');
  const nameInput = document.getElementById('cust-input-name');
  nameInput?.focus();
}

export function openEditCustomerModal(customerId) {
  const list = this.data.marketingCustomers || [];
  const cust = list.find(c => c.id === customerId);
  if (!cust) return;

  const modal = document.getElementById('modal-add-customer');
  if (!modal) return;

  const title = document.getElementById('cust-modal-title');
  if (title) title.textContent = 'Edit Customer';
  const subtitle = document.getElementById('cust-modal-subtitle');
  if (subtitle) subtitle.textContent = 'Update customer contact details and consent status.';

  const editId = document.getElementById('cust-edit-id');
  if (editId) editId.value = cust.id;

  const nameInput = document.getElementById('cust-input-name');
  if (nameInput) nameInput.value = cust.name || '';

  const phoneInput = document.getElementById('cust-input-phone');
  if (phoneInput) phoneInput.value = cust.phoneNumber || '';

  const emailInput = document.getElementById('cust-input-email');
  if (emailInput) emailInput.value = cust.email || '';

  const catSelect = document.getElementById('cust-input-category');
  if (catSelect) catSelect.value = cust.category || 'leads';

  const sourceInput = document.getElementById('cust-input-source');
  if (sourceInput) sourceInput.value = cust.consentSource || 'Direct Opt-In';

  const notesInput = document.getElementById('cust-input-notes');
  if (notesInput) notesInput.value = cust.notes || '';

  const consentBox = document.getElementById('cust-consent-checkbox');
  if (consentBox) consentBox.checked = cust.consentStatus === 'opted_in';

  modal.classList.remove('hidden');
  nameInput?.focus();
}

export async function handleAddCustomerSubmit() {
  const editId = document.getElementById('cust-edit-id')?.value || '';
  const name = document.getElementById('cust-input-name')?.value?.trim() || '';
  const phone = document.getElementById('cust-input-phone')?.value?.trim() || '';
  const email = document.getElementById('cust-input-email')?.value?.trim() || null;
  const category = document.getElementById('cust-input-category')?.value || 'leads';
  const source = document.getElementById('cust-input-source')?.value || 'Direct Opt-In';
  const notes = document.getElementById('cust-input-notes')?.value?.trim() || null;
  const consent = document.getElementById('cust-consent-checkbox')?.checked;

  if (!consent && !editId) {
    this.showToast('Customer opt-in consent confirmation is mandatory.', 'warning');
    return;
  }

  const payload = {
    name,
    phoneNumber: phone,
    email,
    category,
    consentStatus: consent ? 'opted_in' : 'opted_out',
    consentSource: source,
    notes
  };

  try {
    let res;
    if (editId) {
      res = await fetch(`/api/customers/${encodeURIComponent(editId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } else {
      res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }

    const data = await res.json();
    if (data.success) {
      document.getElementById('modal-add-customer')?.classList.add('hidden');
      document.getElementById('form-add-customer')?.reset();
      this.showToast(editId ? `Customer "${name}" updated!` : `Added customer "${name}" with confirmed opt-in!`, 'success');
      this.renderMarketingCustomers();
      this.renderMarketingOverview();
    } else {
      this.showToast(`Error: ${data.message}`, 'error');
    }
  } catch (err) {
    this.showToast(`Failed to save customer: ${err.message}`, 'error');
  }
}

export async function exportCustomersCsv() {
  try {
    const res = await fetch('/api/customers');
    const json = await res.json();
    const list = json.success && Array.isArray(json.customers) ? json.customers : (this.data.marketingCustomers || []);

    if (!list.length) {
      this.showToast('No customer records to export.', 'warning');
      return;
    }

    const headers = ['Name', 'Phone Number', 'Email', 'Category', 'Consent Status', 'Consent Source', 'Notes', 'Created At'];
    const rows = list.map(c => [
      `"${(c.name || '').replace(/"/g, '""')}"`,
      `"${(c.phoneNumber || '').replace(/"/g, '""')}"`,
      `"${(c.email || '').replace(/"/g, '""')}"`,
      `"${(c.category || '').replace(/"/g, '""')}"`,
      `"${(c.consentStatus || '').replace(/"/g, '""')}"`,
      `"${(c.consentSource || '').replace(/"/g, '""')}"`,
      `"${(c.notes || '').replace(/"/g, '""')}"`,
      `"${(c.createdAt || c.optedInAt || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flowpilot-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    this.showToast(`Successfully exported ${list.length} customers to CSV!`, 'success');
  } catch (err) {
    this.showToast(`Failed to export CSV: ${err.message}`, 'error');
  }
}

export function openImportCustomersModal() {
  const modal = document.getElementById('modal-import-customers');
  modal?.classList.remove('hidden');
}

export async function handleImportCustomersSubmit() {
  const text = document.getElementById('import-contacts-textarea')?.value || '';
  const consentConfirmed = document.getElementById('import-consent-checkbox')?.checked;

  if (!consentConfirmed) {
    this.showToast('You must confirm customer opt-in consent before importing contacts.', 'warning');
    return;
  }

  const lines = text.split('\n').filter(l => l.trim().length > 0);
  const contacts = [];

  for (const line of lines) {
    const parts = line.split(/[,\t]/).map(p => p.trim());
    if (parts.length >= 2) {
      contacts.push({
        name: parts[0],
        phoneNumber: parts[1],
        category: parts[2] || 'leads'
      });
    }
  }

  if (contacts.length === 0) {
    this.showToast('Please provide valid contacts (Name, Phone).', 'warning');
    return;
  }

  try {
    const res = await fetch('/api/customers/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contacts,
        consentConfirmed
      })
    });

    const data = await res.json();
    if (data.success) {
      document.getElementById('modal-import-customers')?.classList.add('hidden');
      document.getElementById('form-import-customers')?.reset();
      this.showToast(`Imported ${data.importedCount} contacts successfully!`, 'success');
      this.renderMarketingCustomers();
      this.renderMarketingOverview();
    } else {
      this.showToast(`Import error: ${data.message}`, 'error');
    }
  } catch (err) {
    this.showToast(`Import exception: ${err.message}`, 'error');
  }
}

export function openCreateCampaignModal(prefilledMessage = '') {
  const modal = document.getElementById('modal-create-campaign');
  modal?.classList.remove('hidden');

  const msgInput = document.getElementById('camp-input-message');
  if (msgInput && prefilledMessage) {
    msgInput.value = prefilledMessage;
  }

  const nameInput = document.getElementById('camp-input-name');
  if (nameInput) {
    nameInput.value = `Promotion - ${new Date().toLocaleDateString()}`;
  }
}

export async function handleSaveCampaignFromModal(sendNow = false) {
  const name = document.getElementById('camp-input-name')?.value || '';
  const type = document.getElementById('camp-input-type')?.value || 'promotional';
  const targetCategory = document.getElementById('camp-input-target')?.value || 'all';
  const messageContent = document.getElementById('camp-input-message')?.value || '';

  if (!name.trim() || !messageContent.trim()) {
    this.showToast('Please fill in campaign title and message content', 'warning');
    return;
  }

  try {
    const res = await fetch('/api/marketing/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        type,
        targetCategory,
        messageContent,
        status: 'draft'
      })
    });

    const data = await res.json();
    if (data.success && data.campaign) {
      document.getElementById('modal-create-campaign')?.classList.add('hidden');
      document.getElementById('form-create-campaign')?.reset();

      if (sendNow) {
        await this.handleBroadcastCampaign(data.campaign.id);
      } else {
        this.showToast('Campaign draft saved!', 'success');
        this.renderMarketingCampaigns();
        this.renderMarketingOverview();
      }
    }
  } catch (err) {
    this.showToast(`Failed to save campaign: ${err.message}`, 'error');
  }
}

export function openPosterModal() {
  const modal = document.getElementById('modal-poster-preview');
  modal?.classList.remove('hidden');

  const biz = this.data.business?.name || 'FlowPilot Mini Store';
  const offer = document.getElementById('promote-offer')?.value || 'FLAT 25% OFF';
  const prod = document.getElementById('promote-product')?.value || 'Cute Stationery & Gifts';
  const phone = this.data.whatsapp?.phoneNumber || '+1 555-640-4830';
  const web = this.data.business?.website || 'flowpilot.ai';

  const setT = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setT('poster-card-biz-name', biz);
  setT('poster-card-offer-badge', offer.toUpperCase());
  setT('poster-card-product-name', prod);
  setT('poster-card-phone', phone);
  setT('poster-card-web', web.replace(/^https?:\/\//, ''));
}

// ============================================================================
// SHARING & DOWNLOAD UTILITIES
// ============================================================================

export function handleShareOnWhatsApp(text, targetPhone = null) {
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

export function handleCopyMarketingText(text, label = 'Message') {
  if (!text || !text.trim()) return;
  navigator.clipboard.writeText(text.trim()).then(() => {
    this.showToast(`${label} copied to clipboard!`, 'success');
  }).catch(() => {
    this.showToast('Could not copy to clipboard', 'warning');
  });
}

export function handleDownloadPosterCard() {
  const biz = document.getElementById('poster-card-biz-name')?.innerText || 'FlowPilot Mini Store';
  const offer = document.getElementById('poster-card-offer-badge')?.innerText || 'FLAT 25% OFF';
  const prod = document.getElementById('poster-card-product-name')?.innerText || 'Cute Stationery & Gifts';
  const phone = document.getElementById('poster-card-phone')?.innerText || '+1 555-640-4830';
  const web = document.getElementById('poster-card-web')?.innerText || 'flowpilot.ai';

  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background Gradient
  const grad = ctx.createLinearGradient(0, 0, 800, 800);
  grad.addColorStop(0, '#064e3b');
  grad.addColorStop(0.5, '#134e4a');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 800, 800);

  // Border
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 12;
  ctx.strokeRect(20, 20, 760, 760);

  // Eyebrow
  ctx.fillStyle = '#6ee7b7';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⭐ EXCLUSIVE WHATSAPP OFFER ⭐', 400, 120);

  // Business Name
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px sans-serif';
  ctx.fillText(biz.toUpperCase(), 400, 210);

  // Offer Box
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.roundRect(100, 280, 600, 240, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Offer Amount
  ctx.fillStyle = '#fde047';
  ctx.font = '900 64px sans-serif';
  ctx.fillText(offer, 400, 390);

  // Product
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(prod, 400, 460);

  // Call to Action
  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'italic 26px sans-serif';
  ctx.fillText('Order directly via WhatsApp or visit online store', 400, 580);

  // Footer bar
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`📞 ${phone}`, 100, 700);
  ctx.textAlign = 'right';
  ctx.fillText(`🌐 ${web}`, 700, 700);

  // Trigger Download
  const link = document.createElement('a');
  link.download = `${biz.toLowerCase().replace(/\s+/g, '-')}-whatsapp-offer.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();

  this.showToast('Promotional poster downloaded successfully!', 'success');
}

export function handleDownloadBrochure() {
  const biz = this.data.business || {};
  const phone = this.data.whatsapp?.phoneNumber || '+1 555-640-4830';
  const web = biz.website || 'https://flowpilot.ai';

  const brochureText = `=====================================================
${(biz.name || 'FLOWPILOT MINI STORE').toUpperCase()} - PRODUCT BROCHURE
=====================================================
Official WhatsApp Catalog & Information Sheet

ABOUT US:
${biz.description || 'We provide beautiful home decor gifts and cute mini stationery items.'}

LOCATION & CONTACT:
Address: ${biz.address || 'Central District'}
WhatsApp Helpline: ${phone}
Website / Catalog: ${web}
Business Hours: ${biz.businessHours || 'Monday - Saturday: 9:00 AM - 7:00 PM'}

CURRENT PROMOTIONAL SPECIALS:
1. Festive Gift Packages (Flat 20% Off)
2. Cute Mini Stationery & Desk Organizers
3. Custom Handcrafted Lamps & Keepsakes
4. Free Gift Wrapping & Fast Delivery on orders above $25 / ₹1,000

HOW TO ORDER ON WHATSAPP:
1. Message us at ${phone}
2. Send the name of the product or item you would like
3. We will instantly confirm stock availability and send payment link!
=====================================================
Generated by FlowPilot AI WhatsApp Growth Platform`;

  const blob = new Blob([brochureText], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(biz.name || 'business').toLowerCase().replace(/\s+/g, '-')}-catalog.txt`;
  a.click();
  URL.revokeObjectURL(url);

  this.showToast('Digital catalog brochure downloaded!', 'success');
}

// WhatsApp Text Parser to HTML (*bold*, _italic_, ~strike~)
export function renderWhatsAppFormattedText(text) {
  if (!text) return '';
  let escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Bolding: *bold* -> <strong>bold</strong>
  escaped = escaped.replace(/\*([^*\n]+)\*/g, '<strong class="font-bold text-slate-950">$1</strong>');
  // Italics: _italic_ -> <em>italic</em>
  escaped = escaped.replace(/_([^_\n]+)_/g, '<em class="italic">$1</em>');
  // Strikethrough: ~strike~ -> <del>strike</del>
  escaped = escaped.replace(/~([^~\n]+)~/g, '<del class="line-through text-slate-400">$1</del>');
  // Links: https://... -> <a>...</a>
  escaped = escaped.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-emerald-700 underline font-medium hover:text-emerald-800">$1</a>');

  return escaped;
}

// ============================================================================
// FIRST-TIME LOGIN ONBOARDING & DUAL CONNECTION METHODS
// ============================================================================

export function isOnboardingRequired() {
  if (!this.isAuthenticated) return false;
  try {
    if (sessionStorage.getItem('flowpilot_onboarding_skipped')) return false;
  } catch (e) {}

  const u = this.data.user || {};
  if (u.onboardingSkipped || u.onboarding_skipped) return false;
  if (u.onboardingCompleted || u.onboarding_completed) return false;

  const status = u.onboardingStatus || u.onboarding_status;
  if (status === 'meta_connected' || status === 'whatsapp_sharing_setup_completed') return false;

  return true;
}

export function mountOnboardingLayout() {
  const appRoot = document.getElementById('app-root');
  if (!appRoot) return;

  this.currentView = 'onboarding';

  if (!this.onboardingLayoutEl) {
    const tpl = document.getElementById('onboarding-layout-template');
    if (tpl && tpl.content) {
      this.onboardingLayoutEl = tpl.content.firstElementChild.cloneNode(true);
    }
  }

  if (this.onboardingLayoutEl && appRoot.firstElementChild !== this.onboardingLayoutEl) {
    appRoot.replaceChildren(this.onboardingLayoutEl);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  this.initMarketing();
  this.applyLanguage(this.currentLanguage);
}

export function openOnboardingMetaModal() {
  const modal = document.getElementById('modal-onboarding-meta');
  modal?.classList.remove('hidden');

  const bizNameInput = document.getElementById('onb-meta-biz-name');
  if (bizNameInput) {
    bizNameInput.value = this.data.business?.name || (this.data.user?.fullName ? `${this.data.user.fullName}'s Business` : 'FlowPilot Business');
  }
}

let linkedDevicePollTimer = null;

export function switchOnboardingLinkTab(tab) {
  if (tab === 'manual') return;
  this.startLinkedDevicePolling();
}

export function stopLinkedDevicePolling() {
  if (linkedDevicePollTimer) {
    clearInterval(linkedDevicePollTimer);
    linkedDevicePollTimer = null;
  }
}

export async function refreshLinkedDeviceQr() {
  const loading = document.getElementById('onb-qr-loading');
  const img = document.getElementById('onb-qr-image');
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
    await fetchLinkedDeviceStatusOnce.call(this);
  } catch (err) {
    console.error('Failed to refresh QR:', err);
    if (loading) loading.classList.add('hidden');
    if (status) {
      status.innerHTML = `<span class="w-2 h-2 rounded-full bg-red-500"></span><span class="text-red-600 text-[11px]">Network error: ${err.message}</span>`;
    }
  }
}

let isAutoRefreshingQr = false;

export async function fetchLinkedDeviceStatusOnce() {
  const userId = this.data.user?.id || 'default';
  try {
    const res = await fetch(`/api/whatsapp/device/qr?userId=${encodeURIComponent(userId)}`);
    const img = document.getElementById('onb-qr-image');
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
      stopLinkedDevicePolling.call(this);
      if (loading) loading.classList.add('hidden');
      if (img) img.classList.add('hidden');
      if (timer) timer.textContent = '';
      if (status) {
        status.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-500"></span><span class="text-emerald-700 font-bold">Connected successfully!</span>';
      }
      await handleLinkedDeviceAutoConnect.call(this, data);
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
      if (data.qrExpiresInSeconds <= 1 && !isAutoRefreshingQr) {
        isAutoRefreshingQr = true;
        setTimeout(async () => {
          try {
            await refreshLinkedDeviceQr.call(this);
          } finally {
            isAutoRefreshingQr = false;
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
    if (status && !document.getElementById('onb-qr-image')?.src) {
      status.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span><span>Connecting to WhatsApp gateway...</span>`;
    }
  }
}

export function startLinkedDevicePolling() {
  stopLinkedDevicePolling.call(this);

  const userId = this.data.user?.id || 'default';
  fetch('/api/whatsapp/device/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ forceNew: false, userId })
  }).then(() => {
    fetchLinkedDeviceStatusOnce.call(this);
  }).catch(() => {});

  linkedDevicePollTimer = setInterval(() => {
    const modal = document.getElementById('modal-onboarding-link');
    const viewQr = document.getElementById('view-onb-link-qr');
    if (!modal || modal.classList.contains('hidden') || viewQr?.classList.contains('hidden')) {
      stopLinkedDevicePolling.call(this);
      return;
    }
    fetchLinkedDeviceStatusOnce.call(this);
  }, 2000);
}

export async function handleLinkedDeviceAutoConnect(deviceData) {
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
        this.data.user.onboardingStatus = 'linked_device_connected';
        this.data.user.onboarding_status = 'linked_device_connected';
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

export async function handleRequestPairingCode() {
  const phoneInput = document.getElementById('onb-pairing-phone');
  const codeBox = document.getElementById('onb-pairing-code-box');
  const codeDisplay = document.getElementById('onb-pairing-code-display');
  const submitBtn = document.getElementById('onb-pairing-submit-btn');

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
    this.showToast('Network error generating pairing code: ' + err.message, 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Get Code';
    }
  }
}

export async function handleVerifyMetaCredentials(prefix = 'onb') {
  const phoneId = document.getElementById(prefix === 'onb' ? 'onb-meta-phone-id' : 'conn-input-phone-id')?.value?.trim();
  const wabaId = document.getElementById(prefix === 'onb' ? 'onb-meta-waba-id' : 'conn-input-waba-id')?.value?.trim();
  const token = document.getElementById(prefix === 'onb' ? 'onb-meta-token' : 'conn-input-token')?.value?.trim();
  const btn = document.getElementById(prefix === 'onb' ? 'onb-meta-verify-btn' : 'conn-verify-btn');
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
    this.showToast('Verification network error: ' + err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Test Credentials Live →';
    }
  }
}

export function openOnboardingLinkModal() {
  const modal = document.getElementById('modal-onboarding-link');
  modal?.classList.remove('hidden');

  // Reset pairing code display and input
  const pairingBox = document.getElementById('onb-pairing-code-box');
  if (pairingBox) pairingBox.classList.add('hidden');
  const pairingInput = document.getElementById('onb-pairing-phone');
  if (pairingInput) pairingInput.value = '';

  // Start polling Baileys Linked Device QR & Connection status
  this.startLinkedDevicePolling();
}

export async function handleOnboardingMetaSubmit() {
  const bizName = document.getElementById('onb-meta-biz-name')?.value || '';
  const phone = document.getElementById('onb-meta-phone')?.value || '';
  const phoneId = document.getElementById('onb-meta-phone-id')?.value || '';
  const wabaId = document.getElementById('onb-meta-waba-id')?.value || '';
  const token = document.getElementById('onb-meta-token')?.value || '';

  const submitBtn = document.getElementById('onb-meta-submit-btn');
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
    this.showToast(`Network error: ${err.message}`, 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Save & Complete Setup';
    }
  }
}

export async function handleOnboardingLinkSubmit() {
  // Legacy manual share link submission removed in favor of Baileys Linked Device
  this.startLinkedDevicePolling();
}

export async function handleOnboardingSkip() {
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
