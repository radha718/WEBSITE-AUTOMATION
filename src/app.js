/**
 * FlowPilot AI - Core Application Logic
 * Transpiled vanilla ES module for zero-build execution & browser compatibility
 */

// --- 1. DEMO DATA ---
export const DEMO_SCENARIOS = [
  {
    id: 'scenario-coaching',
    businessType: 'coaching',
    badgeLabel: 'Coaching Institute',
    customerName: 'Aarav Patel',
    phone: '+91 98201 44521',
    avatarBg: 'bg-emerald-500',
    enquiryText: 'Hello! My sister is preparing for NEET 2026. What are your weekend batch timings and fee structure for the Two-Year Comprehensive Medical Program?',
    initialLeadStatus: 'interested',
    aiReplyDraft: 'Hi Aarav! Thanks for reaching out to Apex Academy. Our NEET 2026 2-Year Weekend Batch runs Saturdays (3 PM – 7 PM) and Sundays (9 AM – 2 PM). The program fee is $950 per year (or 3 quarterly installments of $330) with all physical study modules, weekly mock tests, and 1-on-1 doubt clearing included. Would you like me to reserve a free offline diagnostic trial class for her this Saturday?',
    kbMatchTitle: 'NEET 2025/2026 Weekend Curriculum & Fee Schedule (Verified 2026)',
    kbCategory: 'Courses & Fees',
    confidenceScore: 0.96,
    suggestedFollowup: 'Send diagnostic test booking link if no response in 4 hours.',
    estimatedValue: '$950',
  },
  {
    id: 'scenario-salon',
    businessType: 'salon',
    badgeLabel: 'Salon & Spa',
    customerName: 'Priya Sharma',
    phone: '+91 94451 88203',
    avatarBg: 'bg-teal-500',
    enquiryText: 'Hi there! Do you have any open slots this Saturday afternoon for a Hair Balayage with a senior stylist? What is the pricing estimate?',
    initialLeadStatus: 'new',
    aiReplyDraft: 'Hello Priya! Welcome to Glow & Grace Salon. Yes! We have two openings this Saturday with Master Colorist Elena at 1:30 PM or 4:00 PM. Our Full Balayage + Gloss treatment starts at $145 (including private consultation & blow dry finish). Would you like me to hold the 1:30 PM slot for you under this number?',
    kbMatchTitle: 'Balayage & Hair Colour Menu - Weekend Stylist Schedules',
    kbCategory: 'Services & Booking',
    confidenceScore: 0.94,
    suggestedFollowup: 'Hold slot for 30 minutes; prompt for confirmation.',
    estimatedValue: '$145',
  },
  {
    id: 'scenario-retail',
    businessType: 'retail',
    badgeLabel: 'Boutique & Retail',
    customerName: 'Rohan Deshmukh',
    phone: '+91 91234 56789',
    avatarBg: 'bg-indigo-500',
    enquiryText: 'Hi, I saw your Terracotta Handcrafted Dinner Set (16-piece) on your catalog. Is it in stock and can you deliver to Bandra, Mumbai by Thursday?',
    initialLeadStatus: 'follow_up',
    aiReplyDraft: 'Hi Rohan! Thanks for messaging ClayCraft Studios. Yes, the 16-piece Terracotta Dinner Set is in stock! We offer express delivery across Mumbai within 24–48 hours ($8 courier fee, or free over $120). Orders confirmed today by 5 PM arrive Wednesday afternoon. Would you like me to send a secure payment link to reserve the set?',
    kbMatchTitle: 'Terracotta Dinnerware Inventory & Mumbai Dispatch SLAs',
    kbCategory: 'Stock & Logistics',
    confidenceScore: 0.98,
    suggestedFollowup: 'Send payment link with order summary.',
    estimatedValue: '$135',
  },
];

export const INITIAL_LEADS = [
  {
    id: 'lead-1',
    contactName: 'Aarav Patel',
    phone: '+91 98201 44521',
    businessType: 'coaching',
    interest: 'NEET 2026 2-Yr Weekend Batch',
    source: 'WhatsApp Inbound',
    status: 'interested',
    confidenceScore: 0.96,
    timestamp: '10 mins ago',
    lastMessagePreview: 'Requested fee structure and batch timings for weekend medical batch.',
    estimatedValue: '$950',
    assignedStaff: 'Admissions Desk',
  },
  {
    id: 'lead-2',
    contactName: 'Priya Sharma',
    phone: '+91 94451 88203',
    businessType: 'salon',
    interest: 'Balayage + Gloss Weekend Slot',
    source: 'Instagram WA Button',
    status: 'new',
    confidenceScore: 0.94,
    timestamp: '24 mins ago',
    lastMessagePreview: 'Asked for Saturday appointment availability and pricing.',
    estimatedValue: '$145',
    assignedStaff: 'Front Desk',
  },
  {
    id: 'lead-3',
    contactName: 'Rohan Deshmukh',
    phone: '+91 91234 56789',
    businessType: 'retail',
    interest: 'Terracotta 16pc Dinner Set',
    source: 'Website QR Code',
    status: 'follow_up',
    confidenceScore: 0.98,
    timestamp: '1 hour ago',
    lastMessagePreview: 'Checking stock and Thursday delivery SLA to Mumbai.',
    estimatedValue: '$135',
    assignedStaff: 'Order Ops',
  },
  {
    id: 'lead-4',
    contactName: 'Dr. Ananya Roy',
    phone: '+91 97712 33456',
    businessType: 'coaching',
    interest: 'Class 10 CBSE Foundation',
    source: 'Referral',
    status: 'converted',
    confidenceScore: 0.99,
    timestamp: 'Yesterday',
    lastMessagePreview: 'Enrolled student for annual foundation batch. Payment confirmed.',
    estimatedValue: '$820',
    assignedStaff: 'Admissions Desk',
  },
  {
    id: 'lead-5',
    contactName: 'Vikram Sethi',
    phone: '+91 96623 88910',
    businessType: 'coaching',
    interest: 'JEE Advanced Crash Course',
    source: 'WhatsApp Inbound',
    status: 'new',
    confidenceScore: 0.91,
    timestamp: '2 hours ago',
    lastMessagePreview: 'Inquired about batch schedule and mock test series.',
    estimatedValue: '$650',
    assignedStaff: 'Academic Counselor',
  },
];

export const INITIAL_ANALYTICS = {
  totalEnquiries: 342,
  responseRatePercent: 99.4,
  avgResponseTimeSeconds: 1.8,
  activeLeadsCount: 5,
  statusCounts: {
    new: 2,
    interested: 1,
    follow_up: 1,
    converted: 1,
  },
};

export const PRICING_PLANS = [
  { id: 'plan-starter', monthlyPrice: 29, annualMonthlyPrice: 24 },
  { id: 'plan-growth', monthlyPrice: 79, annualMonthlyPrice: 64 },
  { id: 'plan-business', monthlyPrice: 199, annualMonthlyPrice: 159 },
];

// --- 2. DEMO MANAGER CLASS ---
export class DemoManager {
  constructor() {
    this.scenarios = DEMO_SCENARIOS;
    this.currentScenarioIndex = 0;
    this.leads = JSON.parse(JSON.stringify(INITIAL_LEADS));
    this.analytics = JSON.parse(JSON.stringify(INITIAL_ANALYTICS));
    this.isAiReplyApproved = false;
    this.isTypingCustom = false;
    this.currentFilter = 'all';

    this.init();
  }

  init() {
    this.renderScenarioSelectors();
    this.renderCurrentScenario();
    this.renderLeadsList();
    this.renderAnalytics();
    this.setupEventListeners();
  }

  getCurrentScenario() {
    return this.scenarios[this.currentScenarioIndex];
  }

  selectScenarioById(id) {
    const index = this.scenarios.findIndex((s) => s.id === id);
    if (index !== -1) {
      this.currentScenarioIndex = index;
      this.isAiReplyApproved = false;
      this.renderScenarioSelectors();
      this.renderCurrentScenario();
      this.highlightCorrespondingLead(this.scenarios[index].customerName);
    }
  }

  updateLeadStatus(leadId, newStatus) {
    const lead = this.leads.find((l) => l.id === leadId);
    if (lead) {
      lead.status = newStatus;
      this.recalculateAnalytics();
      this.renderLeadsList();
      this.renderAnalytics();
      this.renderCurrentScenarioStatusBadge(newStatus);
      this.showStatusToast(`Lead status updated to "${this.formatStatus(newStatus)}"`);
    }
  }

  approveAiReply() {
    this.isAiReplyApproved = true;
    const current = this.getCurrentScenario();

    const lead = this.leads.find((l) => l.contactName === current.customerName);
    if (lead && lead.status === 'new') {
      lead.status = 'interested';
      this.recalculateAnalytics();
      this.renderLeadsList();
      this.renderAnalytics();
    }

    this.renderCurrentScenario();
    this.showStatusToast('AI Reply approved & dispatched to demo simulator!');
  }

  handleCustomEnquiry(userMessage) {
    if (!userMessage.trim() || this.isTypingCustom) return;

    this.isTypingCustom = true;
    const current = this.getCurrentScenario();
    const chatContainer = document.getElementById('demo-chat-messages');
    if (!chatContainer) return;

    // Append customer message
    const customerBubble = document.createElement('div');
    customerBubble.className = 'chat-bubble-inbound animate-fade-in my-2';
    customerBubble.innerHTML = `
      <div class="flex items-center justify-between mb-1">
        <span class="font-semibold text-charcoal-900 text-xs">${this.escapeHtml(current.customerName)}</span>
        <span class="text-[10px] text-charcoal-400">Just now</span>
      </div>
      <p class="text-charcoal-800 text-sm leading-relaxed">${this.escapeHtml(userMessage)}</p>
    `;
    chatContainer.appendChild(customerBubble);

    // Typing indicator
    const typingBubble = document.createElement('div');
    typingBubble.id = 'demo-ai-typing-indicator';
    typingBubble.className = 'chat-bubble-outbound-ai animate-fade-in my-2 bg-emerald-50/60 border border-emerald-100';
    typingBubble.innerHTML = `
      <div class="flex items-center gap-2 text-xs text-brand-700">
        <span class="flex h-2 w-2 relative">
          <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span class="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
        </span>
        <span>FlowPilot AI is analyzing business knowledge base...</span>
      </div>
    `;
    chatContainer.appendChild(typingBubble);
    chatContainer.scrollTop = chatContainer.scrollHeight;

    setTimeout(() => {
      typingBubble.remove();
      this.isTypingCustom = false;

      let generatedReply = `Thank you for your enquiry regarding "${userMessage.slice(0, 40)}...". Based on our verified business catalog, our team has logged this request and our counselor will confirm slot availability immediately.`;
      const lower = userMessage.toLowerCase();
      if (lower.includes('fee') || lower.includes('price') || lower.includes('cost')) {
        generatedReply = `Regarding fees: Our verified pricing schedule is structured transparently with flexible installment plans. A complete course prospectus and breakdown has been prepared for you. Would you like to receive the PDF copy?`;
      } else if (lower.includes('timing') || lower.includes('time') || lower.includes('batch') || lower.includes('slot')) {
        generatedReply = `Regarding schedule: We have both morning (9 AM - 12 PM) and evening (4 PM - 7 PM) slots available on weekdays, plus an intensive weekend batch. Which schedule works best for your routine?`;
      } else if (lower.includes('discount') || lower.includes('offer')) {
        generatedReply = `We currently offer an early-bird academic waiver of 10% on one-time annual enrollments completed before the 1st of next month. Shall I apply this waiver code to your profile?`;
      }

      const aiResponseBubble = document.createElement('div');
      aiResponseBubble.className = 'chat-bubble-outbound-ai animate-fade-in my-2 border-emerald-200';
      aiResponseBubble.innerHTML = `
        <div class="flex items-center justify-between mb-1 pb-1 border-b border-emerald-100">
          <div class="flex items-center gap-1.5">
            <span class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-brand-600 text-white text-[9px] font-bold">AI</span>
            <span class="font-medium text-brand-900 text-xs">FlowPilot Assistant</span>
            <span class="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-medium">97% Match</span>
          </div>
          <span class="text-[10px] text-charcoal-400">Just now</span>
        </div>
        <p class="text-charcoal-900 text-sm leading-relaxed">${this.escapeHtml(generatedReply)}</p>
        <div class="mt-2 pt-1.5 border-t border-emerald-100 flex items-center justify-between text-[11px] text-emerald-800">
          <span>Source: Approved Catalog Knowledge</span>
          <span class="text-emerald-600 flex items-center gap-0.5">✓✓ Delivered</span>
        </div>
      `;
      chatContainer.appendChild(aiResponseBubble);
      chatContainer.scrollTop = chatContainer.scrollHeight;

      this.analytics.totalEnquiries += 1;
      this.renderAnalytics();
      this.showStatusToast('AI dynamic reply generated from Knowledge Base match!');
    }, 1100);
  }

  recalculateAnalytics() {
    const counts = { new: 0, interested: 0, follow_up: 0, converted: 0 };
    for (const lead of this.leads) {
      if (counts[lead.status] !== undefined) {
        counts[lead.status]++;
      }
    }
    this.analytics.statusCounts = counts;
    this.analytics.activeLeadsCount = this.leads.length;
  }

  renderScenarioSelectors() {
    const container = document.getElementById('demo-scenario-selectors');
    if (!container) return;

    container.innerHTML = this.scenarios
      .map((s, idx) => {
        const isSelected = idx === this.currentScenarioIndex;
        return `
          <button
            type="button"
            data-scenario-id="${s.id}"
            class="scenario-selector-btn text-left px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all flex items-center justify-between border ${
              isSelected
                ? 'bg-brand-50/90 text-brand-900 border-brand-300 ring-1 ring-brand-400/40 shadow-soft-sm'
                : 'bg-white text-charcoal-700 border-slate-200 hover:border-brand-200 hover:bg-slate-50'
            }"
          >
            <div class="flex items-center gap-2.5 truncate">
              <span class="w-2.5 h-2.5 rounded-full ${s.avatarBg}"></span>
              <span class="truncate font-semibold text-charcoal-900">${this.escapeHtml(s.customerName)}</span>
              <span class="hidden sm:inline-block text-[11px] px-1.5 py-0.5 bg-slate-100 text-charcoal-600 rounded border border-slate-200">${s.badgeLabel}</span>
            </div>
            <span class="text-[11px] font-semibold text-brand-700 ml-2 whitespace-nowrap">${s.estimatedValue}</span>
          </button>
        `;
      })
      .join('');

    container.querySelectorAll('.scenario-selector-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-scenario-id');
        if (id) this.selectScenarioById(id);
      });
    });
  }

  renderCurrentScenario() {
    const s = this.getCurrentScenario();
    const correspondingLead = this.leads.find((l) => l.contactName === s.customerName);
    const activeStatus = correspondingLead ? correspondingLead.status : s.initialLeadStatus;

    const nameEl = document.getElementById('demo-contact-name');
    const phoneEl = document.getElementById('demo-contact-phone');
    const badgeEl = document.getElementById('demo-industry-badge');
    const avatarEl = document.getElementById('demo-contact-avatar');

    if (nameEl) nameEl.textContent = s.customerName;
    if (phoneEl) phoneEl.textContent = s.phone;
    if (badgeEl) badgeEl.textContent = s.badgeLabel;
    if (avatarEl) {
      avatarEl.className = `w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm shadow-soft-sm ${s.avatarBg}`;
      avatarEl.textContent = s.customerName
        .split(' ')
        .map((n) => n[0])
        .join('');
    }

    this.renderLeadStatusControl(correspondingLead ? correspondingLead.id : 'lead-1', activeStatus);

    const chatContainer = document.getElementById('demo-chat-messages');
    if (chatContainer) {
      chatContainer.innerHTML = `
        <div class="text-center my-2">
          <span class="badge-demo text-[10px] tracking-wider font-mono">Simulated WhatsApp Session · 24h Window Active</span>
        </div>

        <div class="chat-bubble-inbound animate-fade-in my-2">
          <div class="flex items-center justify-between mb-1">
            <span class="font-semibold text-charcoal-900 text-xs">${this.escapeHtml(s.customerName)}</span>
            <span class="text-[10px] text-charcoal-400">10:14 AM</span>
          </div>
          <p class="text-charcoal-800 text-sm leading-relaxed">${this.escapeHtml(s.enquiryText)}</p>
          <div class="mt-1 text-right text-[10px] text-charcoal-400">Received via WhatsApp Cloud API</div>
        </div>

        ${
          this.isAiReplyApproved
            ? `
            <div class="chat-bubble-outbound-ai animate-fade-in my-2 border-emerald-300 bg-emerald-50">
              <div class="flex items-center justify-between mb-1 pb-1 border-b border-emerald-200/80">
                <div class="flex items-center gap-1.5">
                  <span class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-brand-600 text-white text-[9px] font-bold">AI</span>
                  <span class="font-semibold text-brand-900 text-xs">Sent by FlowPilot AI</span>
                  <span class="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-medium">${Math.round(s.confidenceScore * 100)}% Confidence</span>
                </div>
                <span class="text-[10px] text-charcoal-400">10:14 AM</span>
              </div>
              <p class="text-charcoal-900 text-sm leading-relaxed">${this.escapeHtml(s.aiReplyDraft)}</p>
              <div class="mt-2 pt-1 border-t border-emerald-200/60 flex items-center justify-between text-[11px] text-emerald-800">
                <span class="truncate">Grounded in: ${this.escapeHtml(s.kbMatchTitle)}</span>
                <span class="text-brand-600 font-semibold flex items-center gap-0.5">✓✓ Read</span>
              </div>
            </div>
            `
            : `
            <div class="chat-bubble-outbound-ai animate-fade-in my-2 border-brand-200 bg-brand-50/70 ring-1 ring-brand-300">
              <div class="flex items-center justify-between mb-1.5 pb-1 border-b border-brand-200">
                <div class="flex items-center gap-1.5">
                  <span class="inline-flex items-center justify-center w-4 h-4 rounded-full bg-brand-600 text-white text-[9px] font-bold">AI</span>
                  <span class="font-semibold text-brand-900 text-xs">AI Suggested Reply (Pending Review)</span>
                  <span class="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-medium">${Math.round(s.confidenceScore * 100)}% Match</span>
                </div>
                <span class="text-[10px] text-charcoal-400">Just now</span>
              </div>
              <p class="text-charcoal-900 text-sm leading-relaxed">${this.escapeHtml(s.aiReplyDraft)}</p>

              <div class="mt-2.5 p-2 bg-white/90 rounded-lg border border-brand-200/90 text-xs text-charcoal-700">
                <div class="flex items-center justify-between text-[11px] text-charcoal-500 mb-1">
                  <span class="font-medium text-brand-800">Knowledge Base Citation:</span>
                  <span class="text-[10px] px-1.5 py-0.2 bg-slate-100 rounded text-slate-700">${s.kbCategory}</span>
                </div>
                <div class="text-[11px] text-charcoal-600 italic">"${this.escapeHtml(s.kbMatchTitle)}"</div>
              </div>

              <div class="mt-3 pt-2 border-t border-brand-200 flex flex-wrap items-center justify-between gap-2">
                <span class="text-[11px] text-charcoal-500">Autonomous sending mode can be enabled in settings</span>
                <button
                  type="button"
                  id="demo-approve-btn"
                  class="px-3.5 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 transition-colors"
                >
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
                  Approve & Dispatch Reply
                </button>
              </div>
            </div>
            `
        }
      `;

      const approveBtn = document.getElementById('demo-approve-btn');
      if (approveBtn) {
        approveBtn.addEventListener('click', () => this.approveAiReply());
      }
    }

    const kbMatchEl = document.getElementById('demo-kb-match');
    const confidenceEl = document.getElementById('demo-confidence-score');
    const followupEl = document.getElementById('demo-suggested-followup');

    if (kbMatchEl) kbMatchEl.textContent = s.kbMatchTitle;
    if (confidenceEl) confidenceEl.textContent = `${Math.round(s.confidenceScore * 100)}%`;
    if (followupEl) followupEl.textContent = s.suggestedFollowup;
  }

  renderLeadStatusControl(leadId, currentStatus) {
    const container = document.getElementById('demo-status-controller');
    if (!container) return;

    const statuses = [
      { key: 'new', label: 'New', activeClass: 'bg-blue-600 text-white ring-blue-400' },
      { key: 'interested', label: 'Interested', activeClass: 'bg-amber-600 text-white ring-amber-400' },
      { key: 'follow_up', label: 'Follow-up', activeClass: 'bg-purple-600 text-white ring-purple-400' },
      { key: 'converted', label: 'Converted', activeClass: 'bg-emerald-600 text-white ring-emerald-400' },
    ];

    container.innerHTML = `
      <div class="flex items-center gap-1.5">
        <span class="text-xs font-medium text-charcoal-500 mr-1">Lead Stage:</span>
        <div class="inline-flex p-0.5 bg-slate-100 rounded-lg border border-slate-200">
          ${statuses
            .map((st) => {
              const isSelected = st.key === currentStatus;
              return `
                <button
                  type="button"
                  data-status-btn="${st.key}"
                  data-lead-id="${leadId}"
                  class="px-2.5 py-1 text-xs font-medium rounded-md transition-all ${
                    isSelected
                      ? `${st.activeClass} shadow-sm`
                      : 'text-charcoal-600 hover:text-charcoal-900 hover:bg-white/80'
                  }"
                >
                  ${st.label}
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-status-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const newStatus = btn.getAttribute('data-status-btn');
        const id = btn.getAttribute('data-lead-id') || leadId;
        if (newStatus) {
          this.updateLeadStatus(id, newStatus);
        }
      });
    });
  }

  renderCurrentScenarioStatusBadge(status) {
    const s = this.getCurrentScenario();
    const lead = this.leads.find((l) => l.contactName === s.customerName);
    if (lead) {
      this.renderLeadStatusControl(lead.id, status);
    }
  }

  renderLeadsList() {
    const container = document.getElementById('demo-leads-table-body');
    if (!container) return;

    const filteredLeads =
      this.currentFilter === 'all'
        ? this.leads
        : this.leads.filter((l) => l.status === this.currentFilter);

    if (filteredLeads.length === 0) {
      container.innerHTML = `
        <tr>
          <td colspan="5" class="py-8 text-center text-charcoal-400 text-xs">
            No leads found for status "${this.formatStatus(this.currentFilter)}"
          </td>
        </tr>
      `;
      return;
    }

    container.innerHTML = filteredLeads
      .map((lead) => {
        return `
          <tr class="border-b border-slate-100 hover:bg-slate-50/80 transition-colors text-xs cursor-pointer group" data-lead-row="${lead.id}">
            <td class="py-3 px-3">
              <div class="font-semibold text-charcoal-900 group-hover:text-brand-700 transition-colors">${this.escapeHtml(lead.contactName)}</div>
              <div class="text-[11px] text-charcoal-400 font-mono">${this.escapeHtml(lead.phone)}</div>
            </td>
            <td class="py-3 px-3">
              <div class="text-charcoal-800 truncate max-w-[170px]" title="${this.escapeHtml(lead.interest)}">${this.escapeHtml(lead.interest)}</div>
              <div class="text-[10px] text-charcoal-400">${lead.source}</div>
            </td>
            <td class="py-3 px-3 whitespace-nowrap">
              <select
                data-change-lead-status="${lead.id}"
                class="text-xs rounded-md border-slate-200 py-1 px-2 font-medium focus:ring-brand-500 focus:border-brand-500 ${this.getStatusBadgeClass(lead.status)}"
              >
                <option value="new" ${lead.status === 'new' ? 'selected' : ''}>New</option>
                <option value="interested" ${lead.status === 'interested' ? 'selected' : ''}>Interested</option>
                <option value="follow_up" ${lead.status === 'follow_up' ? 'selected' : ''}>Follow-up</option>
                <option value="converted" ${lead.status === 'converted' ? 'selected' : ''}>Converted</option>
              </select>
            </td>
            <td class="py-3 px-3 text-right font-medium text-charcoal-900 whitespace-nowrap">
              ${lead.estimatedValue || '—'}
            </td>
            <td class="py-3 px-3 text-right text-charcoal-400 text-[11px] whitespace-nowrap">
              ${lead.timestamp}
            </td>
          </tr>
        `;
      })
      .join('');

    container.querySelectorAll('[data-change-lead-status]').forEach((select) => {
      select.addEventListener('change', (e) => {
        const target = e.target;
        const leadId = target.getAttribute('data-change-lead-status');
        const newStatus = target.value;
        if (leadId && newStatus) {
          this.updateLeadStatus(leadId, newStatus);
        }
      });
    });

    container.querySelectorAll('[data-lead-row]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.tagName === 'SELECT') return;
        const leadId = row.getAttribute('data-lead-row');
        const lead = this.leads.find((l) => l.id === leadId);
        if (lead) {
          const scenario = this.scenarios.find((s) => s.customerName === lead.contactName);
          if (scenario) {
            this.selectScenarioById(scenario.id);
          }
        }
      });
    });
  }

  renderAnalytics() {
    const totalEl = document.getElementById('analytics-total-enquiries');
    const respTimeEl = document.getElementById('analytics-resp-time');
    const convRateEl = document.getElementById('analytics-conversion-rate');
    const activeLeadsEl = document.getElementById('analytics-active-leads');

    if (totalEl) totalEl.textContent = this.analytics.totalEnquiries.toLocaleString();
    if (respTimeEl) respTimeEl.textContent = `${this.analytics.avgResponseTimeSeconds}s`;

    const totalStatused =
      this.analytics.statusCounts.new +
      this.analytics.statusCounts.interested +
      this.analytics.statusCounts.follow_up +
      this.analytics.statusCounts.converted;
    const conversionPct =
      totalStatused > 0
        ? Math.round((this.analytics.statusCounts.converted / totalStatused) * 100)
        : 20;

    if (convRateEl) convRateEl.textContent = `${conversionPct}%`;
    if (activeLeadsEl) activeLeadsEl.textContent = this.analytics.activeLeadsCount.toString();

    this.renderPipelineDistribution(totalStatused);
  }

  renderPipelineDistribution(total) {
    const counts = this.analytics.statusCounts;
    const safeTotal = total || 1;

    const newPct = Math.round((counts.new / safeTotal) * 100);
    const intPct = Math.round((counts.interested / safeTotal) * 100);
    const folPct = Math.round((counts.follow_up / safeTotal) * 100);
    const convPct = Math.round((counts.converted / safeTotal) * 100);

    const barEl = document.getElementById('analytics-pipeline-bar');
    if (barEl) {
      barEl.innerHTML = `
        <div style="width: ${newPct}%" class="bg-blue-500 h-2 rounded-l transition-all" title="New: ${counts.new}"></div>
        <div style="width: ${intPct}%" class="bg-amber-500 h-2 transition-all" title="Interested: ${counts.interested}"></div>
        <div style="width: ${folPct}%" class="bg-purple-500 h-2 transition-all" title="Follow-up: ${counts.follow_up}"></div>
        <div style="width: ${convPct}%" class="bg-emerald-500 h-2 rounded-r transition-all" title="Converted: ${counts.converted}"></div>
      `;
    }

    const legendEl = document.getElementById('analytics-pipeline-legend');
    if (legendEl) {
      legendEl.innerHTML = `
        <span class="inline-flex items-center gap-1 text-[11px] text-charcoal-600"><span class="w-2 h-2 rounded-full bg-blue-500"></span> New (${counts.new})</span>
        <span class="inline-flex items-center gap-1 text-[11px] text-charcoal-600"><span class="w-2 h-2 rounded-full bg-amber-500"></span> Interested (${counts.interested})</span>
        <span class="inline-flex items-center gap-1 text-[11px] text-charcoal-600"><span class="w-2 h-2 rounded-full bg-purple-500"></span> Follow-up (${counts.follow_up})</span>
        <span class="inline-flex items-center gap-1 text-[11px] text-charcoal-600"><span class="w-2 h-2 rounded-full bg-emerald-500"></span> Converted (${counts.converted})</span>
      `;
    }
  }

  setupEventListeners() {
    document.querySelectorAll('[data-lead-filter]').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('[data-lead-filter]').forEach((t) => {
          t.classList.remove('bg-white', 'text-charcoal-900', 'shadow-soft-sm');
          t.classList.add('text-charcoal-500');
        });
        tab.classList.remove('text-charcoal-500');
        tab.classList.add('bg-white', 'text-charcoal-900', 'shadow-soft-sm');

        this.currentFilter = tab.getAttribute('data-lead-filter');
        this.renderLeadsList();
      });
    });

    const form = document.getElementById('demo-custom-enquiry-form');
    const input = document.getElementById('demo-custom-enquiry-input');

    if (form && input) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (text) {
          this.handleCustomEnquiry(text);
          input.value = '';
        }
      });
    }

    document.querySelectorAll('[data-switch-use-case]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetType = btn.getAttribute('data-switch-use-case');
        const matchedScenario = this.scenarios.find((s) => s.businessType === targetType);
        if (matchedScenario) {
          this.selectScenarioById(matchedScenario.id);
          const demoSection = document.getElementById('interactive-demo');
          if (demoSection) {
            demoSection.scrollIntoView({ behavior: 'smooth' });
          }
        }
      });
    });
  }

  highlightCorrespondingLead(customerName) {
    const rows = document.querySelectorAll('[data-lead-row]');
    rows.forEach((r) => {
      if (r.textContent && r.textContent.includes(customerName)) {
        r.classList.add('bg-brand-50/70');
        setTimeout(() => r.classList.remove('bg-brand-50/70'), 1500);
      }
    });
  }

  getStatusBadgeClass(status) {
    switch (status) {
      case 'new':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'interested':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'follow_up':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'converted':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  }

  formatStatus(status) {
    switch (status) {
      case 'follow_up':
        return 'Follow-up';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  }

  showStatusToast(message) {
    const existing = document.getElementById('demo-status-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'demo-status-toast';
    toast.className =
      'fixed bottom-6 right-6 z-50 bg-charcoal-900 text-white px-4 py-2.5 rounded-xl text-xs font-medium shadow-soft-xl flex items-center gap-2 border border-charcoal-700 animate-fade-in';
    toast.innerHTML = `
      <span class="w-2 h-2 rounded-full bg-brand-400"></span>
      <span>${this.escapeHtml(message)}</span>
    `;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 2800);
  }

  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}

// --- 3. CONNECTION MODAL CLASS ---
export class ConnectionModal {
  constructor() {
    this.modalEl = document.getElementById('whatsapp-connection-modal');
    this.isSandboxConnected = false;
    this.setupListeners();
  }

  setupListeners() {
    document.querySelectorAll('[data-open-connection-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this.openModal());
    });

    if (this.modalEl) {
      this.modalEl.querySelectorAll('[data-close-connection-modal]').forEach((btn) => {
        btn.addEventListener('click', () => this.closeModal());
      });

      this.modalEl.addEventListener('click', (e) => {
        if (e.target === this.modalEl) {
          this.closeModal();
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modalEl && !this.modalEl.classList.contains('hidden')) {
        this.closeModal();
      }
    });

    const sandboxToggleBtn = document.getElementById('modal-sandbox-toggle-btn');
    if (sandboxToggleBtn) {
      sandboxToggleBtn.addEventListener('click', () => this.toggleSandboxConnection());
    }
  }

  openModal() {
    if (!this.modalEl) return;
    this.modalEl.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  closeModal() {
    if (!this.modalEl) return;
    this.modalEl.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  toggleSandboxConnection() {
    this.isSandboxConnected = !this.isSandboxConnected;
    this.updateConnectionUI();
    this.closeModal();

    const msg = this.isSandboxConnected
      ? 'Demo Sandbox activated: Virtual WhatsApp number connected for prototyping.'
      : 'Demo Sandbox disconnected: Returned to unlinked state.';
    this.showConnectionToast(msg);
  }

  updateConnectionUI() {
    const statusBadges = document.querySelectorAll('.whatsapp-status-badge');
    const statusTextEls = document.querySelectorAll('.whatsapp-status-text');
    const connectBtns = document.querySelectorAll('[data-open-connection-modal]');

    if (this.isSandboxConnected) {
      statusBadges.forEach((badge) => {
        badge.className = 'whatsapp-status-badge inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300';
        badge.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> Sandbox Active (+1 555-019-DEMO)';
      });
      statusTextEls.forEach((txt) => {
        txt.textContent = 'Simulated sandbox session connected. Ready for sample workflows.';
      });
      connectBtns.forEach((btn) => {
        if (btn.classList.contains('btn-connect-primary')) {
          btn.textContent = 'Manage Integration & Settings';
        }
      });
    } else {
      statusBadges.forEach((badge) => {
        badge.className = 'whatsapp-status-badge inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-charcoal-600 border border-slate-300';
        badge.innerHTML = '<span class="w-2 h-2 rounded-full bg-slate-400"></span> Not Connected';
      });
      statusTextEls.forEach((txt) => {
        txt.textContent = 'No messaging integration active. Complete official Meta onboarding to enable live inbound messaging.';
      });
      connectBtns.forEach((btn) => {
        if (btn.classList.contains('btn-connect-primary')) {
          btn.textContent = 'Connect WhatsApp Business';
        }
      });
    }
  }

  showConnectionToast(message) {
    const existing = document.getElementById('connection-status-toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.id = 'connection-status-toast';
    toast.className =
      'fixed bottom-6 left-6 z-50 bg-charcoal-900 text-white px-4 py-3 rounded-xl text-xs font-medium shadow-soft-xl border border-charcoal-700 animate-fade-in max-w-sm';
    toast.innerHTML = `
      <div class="flex items-start gap-2.5">
        <span class="w-2 h-2 rounded-full bg-brand-400 mt-1 shrink-0"></span>
        <div class="leading-relaxed">${message}</div>
      </div>
    `;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }
}

// --- 4. FAQ ACCORDION CLASS ---
export class FaqAccordion {
  constructor() {
    const container = document.getElementById('faq-accordion-container');
    if (!container) return;
    this.accordions = Array.from(container.querySelectorAll('.faq-accordion-item'));
    this.setupListeners();
  }

  setupListeners() {
    this.accordions.forEach((item, index) => {
      const button = item.querySelector('.faq-accordion-trigger');
      const content = item.querySelector('.faq-accordion-content');
      const icon = item.querySelector('.faq-accordion-icon');

      if (!button || !content) return;

      button.addEventListener('click', () => {
        this.toggleAccordion(button, content, icon);
      });

      button.addEventListener('keydown', (e) => {
        switch (e.key) {
          case 'ArrowDown':
            e.preventDefault();
            this.focusNext(index, 1);
            break;
          case 'ArrowUp':
            e.preventDefault();
            this.focusNext(index, -1);
            break;
          case 'Home':
            e.preventDefault();
            this.focus(0);
            break;
          case 'End':
            e.preventDefault();
            this.focus(this.accordions.length - 1);
            break;
        }
      });
    });
  }

  toggleAccordion(button, content, icon) {
    const isExpanded = button.getAttribute('aria-expanded') === 'true';
    const nextState = !isExpanded;

    button.setAttribute('aria-expanded', String(nextState));

    if (nextState) {
      content.classList.remove('hidden');
      if (icon) icon.classList.add('rotate-180');
    } else {
      content.classList.add('hidden');
      if (icon) icon.classList.remove('rotate-180');
    }
  }

  focusNext(currentIndex, offset) {
    const nextIndex = (currentIndex + offset + this.accordions.length) % this.accordions.length;
    this.focus(nextIndex);
  }

  focus(index) {
    const target = this.accordions[index]?.querySelector('.faq-accordion-trigger');
    if (target) target.focus();
  }
}

// --- 5. NAVIGATION CLASS ---
export class Navigation {
  constructor() {
    this.navEl = document.getElementById('main-navbar');
    this.mobileMenuBtn = document.getElementById('mobile-menu-toggle-btn');
    this.mobileMenuDrawer = document.getElementById('mobile-menu-drawer');
    this.mobileMenuBackdrop = document.getElementById('mobile-menu-backdrop');
    this.isMobileMenuOpen = false;

    this.setupScrollListener();
    this.setupMobileMenu();
    this.setupAnchorScroll();
  }

  setupScrollListener() {
    if (!this.navEl) return;
    window.addEventListener('scroll', () => {
      if (window.scrollY > 20) {
        this.navEl?.classList.add('bg-white/95', 'shadow-soft-sm', 'border-slate-200');
        this.navEl?.classList.remove('bg-white/80', 'border-transparent');
      } else {
        this.navEl?.classList.remove('bg-white/95', 'shadow-soft-sm', 'border-slate-200');
        this.navEl?.classList.add('bg-white/80', 'border-transparent');
      }
    });
  }

  setupMobileMenu() {
    if (!this.mobileMenuBtn || !this.mobileMenuDrawer) return;

    this.mobileMenuBtn.addEventListener('click', () => {
      this.isMobileMenuOpen ? this.closeMobileMenu() : this.openMobileMenu();
    });

    if (this.mobileMenuBackdrop) {
      this.mobileMenuBackdrop.addEventListener('click', () => this.closeMobileMenu());
    }

    this.mobileMenuDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => this.closeMobileMenu());
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isMobileMenuOpen) {
        this.closeMobileMenu();
      }
    });
  }

  openMobileMenu() {
    this.isMobileMenuOpen = true;
    this.mobileMenuBtn?.setAttribute('aria-expanded', 'true');
    this.mobileMenuDrawer?.classList.remove('hidden');
    this.mobileMenuBackdrop?.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  closeMobileMenu() {
    this.isMobileMenuOpen = false;
    this.mobileMenuBtn?.setAttribute('aria-expanded', 'false');
    this.mobileMenuDrawer?.classList.add('hidden');
    this.mobileMenuBackdrop?.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  setupAnchorScroll() {
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', (e) => {
        const href = anchor.getAttribute('href');
        if (href && href !== '#' && href.startsWith('#')) {
          const target = document.querySelector(href);
          if (target) {
            e.preventDefault();
            const navHeight = this.navEl?.clientHeight || 70;
            const targetPosition = target.getBoundingClientRect().top + window.pageYOffset - navHeight - 16;
            window.scrollTo({
              top: targetPosition,
              behavior: 'smooth',
            });
          }
        }
      });
    });
  }
}

// --- 6. PRICING TOGGLE CLASS ---
export class PricingToggle {
  constructor() {
    this.isAnnual = false;
    this.toggleBtn = document.getElementById('pricing-billing-toggle');
    if (this.toggleBtn) {
      this.toggleBtn.addEventListener('click', () => this.toggleBilling());
    }
    this.renderPrices();
  }

  toggleBilling() {
    this.isAnnual = !this.isAnnual;
    this.updateToggleUI();
    this.renderPrices();
  }

  updateToggleUI() {
    const monthlyLabel = document.getElementById('billing-label-monthly');
    const annualLabel = document.getElementById('billing-label-annual');
    const togglePill = document.getElementById('billing-toggle-pill');

    if (this.isAnnual) {
      togglePill?.classList.add('translate-x-6');
      togglePill?.classList.remove('translate-x-0');
      monthlyLabel?.classList.replace('text-charcoal-900', 'text-charcoal-500');
      annualLabel?.classList.replace('text-charcoal-500', 'text-charcoal-900');
    } else {
      togglePill?.classList.remove('translate-x-6');
      togglePill?.classList.add('translate-x-0');
      monthlyLabel?.classList.replace('text-charcoal-500', 'text-charcoal-900');
      annualLabel?.classList.replace('text-charcoal-900', 'text-charcoal-500');
    }
  }

  renderPrices() {
    PRICING_PLANS.forEach((plan) => {
      const priceEl = document.getElementById(`price-val-${plan.id}`);
      const periodEl = document.getElementById(`price-period-${plan.id}`);
      const billingNoteEl = document.getElementById(`price-billing-note-${plan.id}`);

      if (priceEl) {
        const amount = this.isAnnual ? plan.annualMonthlyPrice : plan.monthlyPrice;
        priceEl.textContent = `$${amount}`;
      }

      if (periodEl) {
        periodEl.textContent = '/month';
      }

      if (billingNoteEl) {
        if (this.isAnnual) {
          billingNoteEl.textContent = `Billed annually ($${plan.annualMonthlyPrice * 12}/yr)`;
          billingNoteEl.classList.remove('opacity-0');
        } else {
          billingNoteEl.textContent = 'Billed monthly (cancel anytime)';
          billingNoteEl.classList.remove('opacity-0');
        }
      }
    });
  }
}

// --- 7. MODALS MANAGER CLASS ---
export class ModalsManager {
  constructor() {
    this.signupModal = document.getElementById('signup-modal');
    this.signinModal = document.getElementById('signin-modal');
    this.salesModal = document.getElementById('sales-modal');

    this.setupListeners();
  }

  setupListeners() {
    document.querySelectorAll('[data-open-signup]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const plan = btn.getAttribute('data-plan') || 'starter';
        this.openSignupModal(plan);
      });
    });

    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
      signupForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSignupSubmit(signupForm);
      });
    }

    document.querySelectorAll('[data-open-signin]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.openSigninModal();
      });
    });

    const signinForm = document.getElementById('signin-form');
    if (signinForm) {
      signinForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSigninSubmit(signinForm);
      });
    }

    document.querySelectorAll('[data-open-sales]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.openSalesModal();
      });
    });

    const salesForm = document.getElementById('sales-form');
    if (salesForm) {
      salesForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSalesSubmit(salesForm);
      });
    }

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeAllModals());
    });

    [this.signupModal, this.signinModal, this.salesModal].forEach((modal) => {
      if (modal) {
        modal.addEventListener('click', (e) => {
          if (e.target === modal) this.closeAllModals();
        });
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeAllModals();
    });
  }

  openSignupModal(planId = 'growth') {
    if (!this.signupModal) return;
    const planSelect = document.getElementById('signup-plan-select');
    if (planSelect) planSelect.value = planId;

    const formContainer = document.getElementById('signup-form-container');
    const successContainer = document.getElementById('signup-success-container');
    if (formContainer) formContainer.classList.remove('hidden');
    if (successContainer) successContainer.classList.add('hidden');

    this.signupModal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  openSigninModal() {
    if (!this.signinModal) return;
    const formContainer = document.getElementById('signin-form-container');
    const successContainer = document.getElementById('signin-success-container');
    if (formContainer) formContainer.classList.remove('hidden');
    if (successContainer) successContainer.classList.add('hidden');

    this.signinModal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  openSalesModal() {
    if (!this.salesModal) return;
    const formContainer = document.getElementById('sales-form-container');
    const successContainer = document.getElementById('sales-success-container');
    if (formContainer) formContainer.classList.remove('hidden');
    if (successContainer) successContainer.classList.add('hidden');

    this.salesModal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  closeAllModals() {
    [this.signupModal, this.signinModal, this.salesModal].forEach((modal) => {
      if (modal) modal.classList.add('hidden');
    });
    document.body.classList.remove('overflow-hidden');
  }

  handleSignupSubmit(form) {
    const errorBox = document.getElementById('signup-error-box');
    const submitBtn = form.querySelector('button[type="submit"]');

    if (errorBox) {
      errorBox.classList.add('hidden');
      errorBox.textContent = '';
    }

    const email = form.querySelector('#signup-email')?.value.trim();
    const name = form.querySelector('#signup-name')?.value.trim();
    const business = form.querySelector('#signup-business')?.value.trim();
    const phone = form.querySelector('#signup-phone')?.value.trim();

    if (!name || !email || !business || !phone) {
      this.showError(errorBox, 'Please complete all required fields.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.showError(errorBox, 'Please enter a valid business email address.');
      return;
    }

    if (phone.length < 8) {
      this.showError(errorBox, 'Please provide a valid WhatsApp phone number with country code.');
      return;
    }

    const orig = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = 'Provisioning Workspace...';

    setTimeout(() => {
      submitBtn.disabled = false;
      submitBtn.innerHTML = orig;

      const formContainer = document.getElementById('signup-form-container');
      const successContainer = document.getElementById('signup-success-container');
      const emailDisplay = document.getElementById('signup-success-email');

      if (emailDisplay) emailDisplay.textContent = email;
      if (formContainer) formContainer.classList.add('hidden');
      if (successContainer) successContainer.classList.remove('hidden');

      form.reset();
    }, 1100);
  }

  handleSigninSubmit(form) {
    const errorBox = document.getElementById('signin-error-box');
    const submitBtn = form.querySelector('button[type="submit"]');

    if (errorBox) {
      errorBox.classList.add('hidden');
      errorBox.textContent = '';
    }

    const email = form.querySelector('#signin-email')?.value.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.showError(errorBox, 'Please provide a registered account email.');
      return;
    }

    const orig = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = 'Verifying credentials...';

    setTimeout(() => {
      submitBtn.disabled = false;
      submitBtn.innerHTML = orig;

      const formContainer = document.getElementById('signin-form-container');
      const successContainer = document.getElementById('signin-success-container');
      if (formContainer) formContainer.classList.add('hidden');
      if (successContainer) successContainer.classList.remove('hidden');
      form.reset();
    }, 900);
  }

  handleSalesSubmit(form) {
    const errorBox = document.getElementById('sales-error-box');
    const submitBtn = form.querySelector('button[type="submit"]');

    if (errorBox) {
      errorBox.classList.add('hidden');
      errorBox.textContent = '';
    }

    const email = form.querySelector('#sales-email')?.value.trim();
    const name = form.querySelector('#sales-name')?.value.trim();

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.showError(errorBox, 'Please fill in your name and a valid corporate email.');
      return;
    }

    const orig = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = 'Sending Consultation Request...';

    setTimeout(() => {
      submitBtn.disabled = false;
      submitBtn.innerHTML = orig;

      const formContainer = document.getElementById('sales-form-container');
      const successContainer = document.getElementById('sales-success-container');
      if (formContainer) formContainer.classList.add('hidden');
      if (successContainer) successContainer.classList.remove('hidden');
      form.reset();
    }, 900);
  }

  showError(el, msg) {
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }
}

// --- 8. BOOTSTRAP ---
document.addEventListener('DOMContentLoaded', () => {
  const navigation = new Navigation();
  const demoManager = new DemoManager();
  const connectionModal = new ConnectionModal();
  const faqAccordion = new FaqAccordion();
  const pricingToggle = new PricingToggle();
  const modalsManager = new ModalsManager();

  window.FlowPilot = {
    version: '1.0.0-prototype',
    environment: 'frontend-prototype',
    metaCloudApiConfig: {
      wabaIntegrationStatus: 'pending_embedded_signup',
      webhookEndpoint: '/api/v1/webhooks/whatsapp',
      graphApiVersion: 'v21.0',
    },
    demoManager,
    connectionModal,
  };

  console.info(
    '%cFlowPilot AI %c WhatsApp Business Automation Architecture Ready\n' +
      'Status: Interactive Frontend Demo with TypeScript / ES Modules.\n' +
      'Meta Cloud API embedded signup and backend persistence ready via schema.sql.',
    'background: #059669; color: white; padding: 2px 6px; border-radius: 4px; font-weight: bold;',
    'color: #0f172a; font-weight: normal;'
  );
});
