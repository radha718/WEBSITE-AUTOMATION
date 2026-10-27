export class ConnectionModal {
  private modalEl: HTMLElement | null = null;
  private isSandboxConnected: boolean = false;

  constructor() {
    this.init();
  }

  private init(): void {
    this.modalEl = document.getElementById('whatsapp-connection-modal');
    this.setupListeners();
  }

  private setupListeners(): void {
    // Buttons that open connection modal
    document.querySelectorAll('[data-open-connection-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this.openModal());
    });

    // Close buttons
    if (this.modalEl) {
      this.modalEl.querySelectorAll('[data-close-connection-modal]').forEach((btn) => {
        btn.addEventListener('click', () => this.closeModal());
      });

      // Close on backdrop click
      this.modalEl.addEventListener('click', (e) => {
        if (e.target === this.modalEl) {
          this.closeModal();
        }
      });
    }

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.modalEl && !this.modalEl.classList.contains('hidden')) {
        this.closeModal();
      }
    });

    // Sandbox Toggle Action
    const sandboxToggleBtn = document.getElementById('modal-sandbox-toggle-btn');
    if (sandboxToggleBtn) {
      sandboxToggleBtn.addEventListener('click', () => this.toggleSandboxConnection());
    }
  }

  public openModal(): void {
    if (!this.modalEl) return;
    this.modalEl.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');

    // Accessibility focus management
    const focusTarget = this.modalEl.querySelector('button, [href], input') as HTMLElement;
    if (focusTarget) focusTarget.focus();
  }

  public closeModal(): void {
    if (!this.modalEl) return;
    this.modalEl.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  public toggleSandboxConnection(): void {
    this.isSandboxConnected = !this.isSandboxConnected;
    this.updateConnectionUI();
    this.closeModal();

    // Show toast
    const msg = this.isSandboxConnected
      ? 'Demo Sandbox activated: Virtual WhatsApp number connected for prototyping.'
      : 'Demo Sandbox disconnected: Returned to unlinked state.';
    this.showConnectionToast(msg);
  }

  private updateConnectionUI(): void {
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

  private showConnectionToast(message: string): void {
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
