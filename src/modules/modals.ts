export class ModalsManager {
  private signupModal: HTMLElement | null = null;
  private signinModal: HTMLElement | null = null;
  private salesModal: HTMLElement | null = null;

  constructor() {
    this.init();
  }

  private init(): void {
    this.signupModal = document.getElementById('signup-modal');
    this.signinModal = document.getElementById('signin-modal');
    this.salesModal = document.getElementById('sales-modal');

    this.setupSignupListeners();
    this.setupSigninListeners();
    this.setupSalesListeners();
    this.setupGlobalModalListeners();
  }

  private setupSignupListeners(): void {
    // Open signup modal triggers
    document.querySelectorAll('[data-open-signup]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const plan = btn.getAttribute('data-plan') || 'starter';
        this.openSignupModal(plan);
      });
    });

    // Signup form submit
    const form = document.getElementById('signup-form') as HTMLFormElement;
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSignupSubmit(form);
      });
    }
  }

  private setupSigninListeners(): void {
    document.querySelectorAll('[data-open-signin]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.openSigninModal();
      });
    });

    const form = document.getElementById('signin-form') as HTMLFormElement;
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSigninSubmit(form);
      });
    }
  }

  private setupSalesListeners(): void {
    document.querySelectorAll('[data-open-sales]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        this.openSalesModal();
      });
    });

    const form = document.getElementById('sales-form') as HTMLFormElement;
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSalesSubmit(form);
      });
    }
  }

  private setupGlobalModalListeners(): void {
    // Close triggers with data-close-modal
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.closeAllModals();
      });
    });

    // Backdrop clicks
    [this.signupModal, this.signinModal, this.salesModal].forEach((modal) => {
      if (modal) {
        modal.addEventListener('click', (e) => {
          if (e.target === modal) {
            this.closeAllModals();
          }
        });
      }
    });

    // Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeAllModals();
      }
    });
  }

  public openSignupModal(planId: string = 'growth'): void {
    if (!this.signupModal) return;
    const planSelect = document.getElementById('signup-plan-select') as HTMLSelectElement;
    if (planSelect) {
      planSelect.value = planId;
    }
    // Reset view to form
    const formContainer = document.getElementById('signup-form-container');
    const successContainer = document.getElementById('signup-success-container');
    if (formContainer) formContainer.classList.remove('hidden');
    if (successContainer) successContainer.classList.add('hidden');

    this.signupModal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  public openSigninModal(): void {
    if (!this.signinModal) return;
    const formContainer = document.getElementById('signin-form-container');
    const successContainer = document.getElementById('signin-success-container');
    if (formContainer) formContainer.classList.remove('hidden');
    if (successContainer) successContainer.classList.add('hidden');

    this.signinModal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  public openSalesModal(): void {
    if (!this.salesModal) return;
    const formContainer = document.getElementById('sales-form-container');
    const successContainer = document.getElementById('sales-success-container');
    if (formContainer) formContainer.classList.remove('hidden');
    if (successContainer) successContainer.classList.add('hidden');

    this.salesModal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  public closeAllModals(): void {
    [this.signupModal, this.signinModal, this.salesModal].forEach((modal) => {
      if (modal) modal.classList.add('hidden');
    });
    document.body.classList.remove('overflow-hidden');
  }

  private handleSignupSubmit(form: HTMLFormElement): void {
    const errorBox = document.getElementById('signup-error-box');
    const submitBtn = form.querySelector('button[type="submit"]') as HTMLButtonElement;

    // Reset error
    if (errorBox) {
      errorBox.classList.add('hidden');
      errorBox.textContent = '';
    }

    const email = (form.querySelector('#signup-email') as HTMLInputElement)?.value.trim();
    const name = (form.querySelector('#signup-name') as HTMLInputElement)?.value.trim();
    const business = (form.querySelector('#signup-business') as HTMLInputElement)?.value.trim();
    const phone = (form.querySelector('#signup-phone') as HTMLInputElement)?.value.trim();

    // Validation
    if (!name || !email || !business || !phone) {
      this.showFormError(errorBox, 'Please complete all required fields.');
      return;
    }

    if (!this.isValidEmail(email)) {
      this.showFormError(errorBox, 'Please enter a valid business email address.');
      return;
    }

    if (phone.length < 8) {
      this.showFormError(errorBox, 'Please provide a valid WhatsApp phone number with country code.');
      return;
    }

    // Show loading state
    const originalBtnText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = `
      <svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-white inline" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
      </svg>
      Provisioning Workspace...
    `;

    setTimeout(() => {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnText;

      // Switch to success view
      const formContainer = document.getElementById('signup-form-container');
      const successContainer = document.getElementById('signup-success-container');
      const userEmailDisplay = document.getElementById('signup-success-email');

      if (userEmailDisplay) userEmailDisplay.textContent = email;
      if (formContainer) formContainer.classList.add('hidden');
      if (successContainer) successContainer.classList.remove('hidden');

      form.reset();
    }, 1200);
  }

  private handleSigninSubmit(form: HTMLFormElement): void {
    const errorBox = document.getElementById('signin-error-box');
    const submitBtn = form.querySelector('button[type="submit"]') as HTMLButtonElement;

    if (errorBox) {
      errorBox.classList.add('hidden');
      errorBox.textContent = '';
    }

    const email = (form.querySelector('#signin-email') as HTMLInputElement)?.value.trim();
    if (!email || !this.isValidEmail(email)) {
      this.showFormError(errorBox, 'Please provide a registered account email.');
      return;
    }

    // Loading state
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = 'Verifying credentials...';

    setTimeout(() => {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText;

      const formContainer = document.getElementById('signin-form-container');
      const successContainer = document.getElementById('signin-success-container');
      if (formContainer) formContainer.classList.add('hidden');
      if (successContainer) successContainer.classList.remove('hidden');
      form.reset();
    }, 1000);
  }

  private handleSalesSubmit(form: HTMLFormElement): void {
    const errorBox = document.getElementById('sales-error-box');
    const submitBtn = form.querySelector('button[type="submit"]') as HTMLButtonElement;

    if (errorBox) {
      errorBox.classList.add('hidden');
      errorBox.textContent = '';
    }

    const email = (form.querySelector('#sales-email') as HTMLInputElement)?.value.trim();
    const name = (form.querySelector('#sales-name') as HTMLInputElement)?.value.trim();

    if (!name || !email || !this.isValidEmail(email)) {
      this.showFormError(errorBox, 'Please fill in your name and a valid corporate email.');
      return;
    }

    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = 'Sending Consultation Request...';

    setTimeout(() => {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalText;

      const formContainer = document.getElementById('sales-form-container');
      const successContainer = document.getElementById('sales-success-container');
      if (formContainer) formContainer.classList.add('hidden');
      if (successContainer) successContainer.classList.remove('hidden');
      form.reset();
    }, 1000);
  }

  private showFormError(el: HTMLElement | null, msg: string): void {
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }
}
