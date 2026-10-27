import { DEMO_SCENARIOS, INITIAL_LEADS, INITIAL_ANALYTICS } from '../data/demoData';
import { Lead, LeadStatus, SampleScenario, AnalyticsSummary } from '../types';

export class DemoManager {
  private scenarios: SampleScenario[] = DEMO_SCENARIOS;
  private currentScenarioIndex: number = 0;
  private leads: Lead[] = JSON.parse(JSON.stringify(INITIAL_LEADS));
  private analytics: AnalyticsSummary = JSON.parse(JSON.stringify(INITIAL_ANALYTICS));
  private isAiReplyApproved: boolean = false;
  private isTypingCustom: boolean = false;
  private currentFilter: 'all' | LeadStatus = 'all';

  constructor() {
    this.init();
  }

  public init(): void {
    this.renderScenarioSelectors();
    this.renderCurrentScenario();
    this.renderLeadsList();
    this.renderAnalytics();
    this.setupEventListeners();
  }

  public getCurrentScenario(): SampleScenario {
    return this.scenarios[this.currentScenarioIndex];
  }

  public selectScenarioById(id: string): void {
    const index = this.scenarios.findIndex((s) => s.id === id);
    if (index !== -1) {
      this.currentScenarioIndex = index;
      this.isAiReplyApproved = false;
      this.renderScenarioSelectors();
      this.renderCurrentScenario();
      this.highlightCorrespondingLead(this.scenarios[index].customerName);
    }
  }

  public updateLeadStatus(leadId: string, newStatus: LeadStatus): void {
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

  public approveAiReply(): void {
    this.isAiReplyApproved = true;
    const current = this.getCurrentScenario();

    // Check if this lead is in the leads list, if it was 'new', suggest updating to 'interested'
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

  public handleCustomEnquiry(userMessage: string): void {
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

    // Append simulated AI typing indicator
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

    // Simulate AI grounded response generation
    setTimeout(() => {
      typingBubble.remove();
      this.isTypingCustom = false;

      // Smart heuristic response based on input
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

      // Update analytics
      this.analytics.totalEnquiries += 1;
      this.renderAnalytics();
      this.showStatusToast('AI dynamic reply generated from Knowledge Base match!');
    }, 1200);
  }

  private recalculateAnalytics(): void {
    const counts = {
      new: 0,
      interested: 0,
      follow_up: 0,
      converted: 0,
    };

    for (const lead of this.leads) {
      if (counts[lead.status] !== undefined) {
        counts[lead.status]++;
      }
    }

    this.analytics.statusCounts = counts;
    this.analytics.activeLeadsCount = this.leads.length;
  }

  private renderScenarioSelectors(): void {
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

    // Attach click handlers
    container.querySelectorAll('.scenario-selector-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-scenario-id');
        if (id) this.selectScenarioById(id);
      });
    });
  }

  private renderCurrentScenario(): void {
    const s = this.getCurrentScenario();
    const correspondingLead = this.leads.find((l) => l.contactName === s.customerName);
    const activeStatus = correspondingLead ? correspondingLead.status : s.initialLeadStatus;

    // Contact info header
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

    // Lead Status Selector Pills
    this.renderLeadStatusControl(correspondingLead ? correspondingLead.id : 'lead-1', activeStatus);

    // Chat messages
    const chatContainer = document.getElementById('demo-chat-messages');
    if (chatContainer) {
      chatContainer.innerHTML = `
        <div class="text-center my-2">
          <span class="badge-demo text-[10px] tracking-wider font-mono">Simulated WhatsApp Session · 24h Window Active</span>
        </div>

        <!-- Inbound Customer Enquiry -->
        <div class="chat-bubble-inbound animate-fade-in my-2">
          <div class="flex items-center justify-between mb-1">
            <span class="font-semibold text-charcoal-900 text-xs">${this.escapeHtml(s.customerName)}</span>
            <span class="text-[10px] text-charcoal-400">10:14 AM</span>
          </div>
          <p class="text-charcoal-800 text-sm leading-relaxed">${this.escapeHtml(s.enquiryText)}</p>
          <div class="mt-1 text-right text-[10px] text-charcoal-400">Received via WhatsApp Cloud API</div>
        </div>

        <!-- AI Assistant Suggested / Sent Reply -->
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

              <!-- Knowledge base grounding source -->
              <div class="mt-2.5 p-2 bg-white/90 rounded-lg border border-brand-200/90 text-xs text-charcoal-700">
                <div class="flex items-center justify-between text-[11px] text-charcoal-500 mb-1">
                  <span class="font-medium text-brand-800">Knowledge Base Citation:</span>
                  <span class="text-[10px] px-1.5 py-0.2 bg-slate-100 rounded text-slate-700">${s.kbCategory}</span>
                </div>
                <div class="text-[11px] text-charcoal-600 italic">"${this.escapeHtml(s.kbMatchTitle)}"</div>
              </div>

              <!-- Action button inside draft -->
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

      // Re-attach approve button listener
      const approveBtn = document.getElementById('demo-approve-btn');
      if (approveBtn) {
        approveBtn.addEventListener('click', () => this.approveAiReply());
      }
    }

    // Update metadata panel
    const kbMatchEl = document.getElementById('demo-kb-match');
    const confidenceEl = document.getElementById('demo-confidence-score');
    const followupEl = document.getElementById('demo-suggested-followup');

    if (kbMatchEl) kbMatchEl.textContent = s.kbMatchTitle;
    if (confidenceEl) confidenceEl.textContent = `${Math.round(s.confidenceScore * 100)}%`;
    if (followupEl) followupEl.textContent = s.suggestedFollowup;
  }

  private renderLeadStatusControl(leadId: string, currentStatus: LeadStatus): void {
    const container = document.getElementById('demo-status-controller');
    if (!container) return;

    const statuses: { key: LeadStatus; label: string; activeClass: string }[] = [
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

    // Attach listeners
    container.querySelectorAll('[data-status-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const newStatus = btn.getAttribute('data-status-btn') as LeadStatus;
        const id = btn.getAttribute('data-lead-id') || leadId;
        if (newStatus) {
          this.updateLeadStatus(id, newStatus);
        }
      });
    });
  }

  private renderCurrentScenarioStatusBadge(status: LeadStatus): void {
    const s = this.getCurrentScenario();
    const lead = this.leads.find((l) => l.contactName === s.customerName);
    if (lead) {
      this.renderLeadStatusControl(lead.id, status);
    }
  }

  private renderLeadsList(): void {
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

    // Attach row select & dropdown change listeners
    container.querySelectorAll('[data-change-lead-status]').forEach((select) => {
      select.addEventListener('change', (e) => {
        const target = e.target as HTMLSelectElement;
        const leadId = target.getAttribute('data-change-lead-status');
        const newStatus = target.value as LeadStatus;
        if (leadId && newStatus) {
          this.updateLeadStatus(leadId, newStatus);
        }
      });
    });

    container.querySelectorAll('[data-lead-row]').forEach((row) => {
      row.addEventListener('click', (e) => {
        // Don't trigger if clicked directly on the select dropdown
        if ((e.target as HTMLElement).tagName === 'SELECT') return;
        const leadId = row.getAttribute('data-lead-row');
        const lead = this.leads.find((l) => l.id === leadId);
        if (lead) {
          // Check if this lead matches one of our demo scenarios
          const scenario = this.scenarios.find((s) => s.customerName === lead.contactName);
          if (scenario) {
            this.selectScenarioById(scenario.id);
          }
        }
      });
    });
  }

  private renderAnalytics(): void {
    const totalEl = document.getElementById('analytics-total-enquiries');
    const respTimeEl = document.getElementById('analytics-resp-time');
    const convRateEl = document.getElementById('analytics-conversion-rate');
    const activeLeadsEl = document.getElementById('analytics-active-leads');

    if (totalEl) totalEl.textContent = this.analytics.totalEnquiries.toLocaleString();
    if (respTimeEl) respTimeEl.textContent = `${this.analytics.avgResponseTimeSeconds}s`;

    // Calculate live conversion rate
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

    // Pipeline status progress bars
    this.renderPipelineDistribution(totalStatused);
  }

  private renderPipelineDistribution(total: number): void {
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

  private setupEventListeners(): void {
    // Lead table filter tabs
    document.querySelectorAll('[data-lead-filter]').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('[data-lead-filter]').forEach((t) => {
          t.classList.remove('bg-white', 'text-charcoal-900', 'shadow-soft-sm');
          t.classList.add('text-charcoal-500');
        });
        tab.classList.remove('text-charcoal-500');
        tab.classList.add('bg-white', 'text-charcoal-900', 'shadow-soft-sm');

        this.currentFilter = tab.getAttribute('data-lead-filter') as 'all' | LeadStatus;
        this.renderLeadsList();
      });
    });

    // Custom chat message input form
    const form = document.getElementById('demo-custom-enquiry-form');
    const input = document.getElementById('demo-custom-enquiry-input') as HTMLInputElement;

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

    // Connect Use Case Cards to Demo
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

  private highlightCorrespondingLead(customerName: string): void {
    const rows = document.querySelectorAll('[data-lead-row]');
    rows.forEach((r) => {
      if (r.textContent?.includes(customerName)) {
        r.classList.add('bg-brand-50/70');
        setTimeout(() => r.classList.remove('bg-brand-50/70'), 1500);
      }
    });
  }

  private getStatusBadgeClass(status: LeadStatus): string {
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

  private formatStatus(status: string): string {
    switch (status) {
      case 'follow_up':
        return 'Follow-up';
      default:
        return status.charAt(0).toUpperCase() + status.slice(1);
    }
  }

  private showStatusToast(message: string): void {
    const existingToast = document.getElementById('demo-status-toast');
    if (existingToast) existingToast.remove();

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

  private escapeHtml(str: string): string {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
}
