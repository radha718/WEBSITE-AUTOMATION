import { PRICING_PLANS } from '../data/demoData';

export class PricingToggle {
  private isAnnual: boolean = false;
  private toggleBtn: HTMLButtonElement | null = null;

  constructor() {
    this.init();
  }

  private init(): void {
    this.toggleBtn = document.getElementById('pricing-billing-toggle') as HTMLButtonElement;
    if (this.toggleBtn) {
      this.toggleBtn.addEventListener('click', () => this.toggleBilling());
    }
    this.renderPrices();
  }

  public toggleBilling(): void {
    this.isAnnual = !this.isAnnual;
    this.updateToggleUI();
    this.renderPrices();
  }

  private updateToggleUI(): void {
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

  private renderPrices(): void {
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
