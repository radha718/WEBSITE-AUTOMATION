export class Navigation {
  private navEl: HTMLElement | null = null;
  private mobileMenuBtn: HTMLButtonElement | null = null;
  private mobileMenuDrawer: HTMLElement | null = null;
  private mobileMenuBackdrop: HTMLElement | null = null;
  private isMobileMenuOpen: boolean = false;

  constructor() {
    this.init();
  }

  private init(): void {
    this.navEl = document.getElementById('main-navbar');
    this.mobileMenuBtn = document.getElementById('mobile-menu-toggle-btn') as HTMLButtonElement;
    this.mobileMenuDrawer = document.getElementById('mobile-menu-drawer');
    this.mobileMenuBackdrop = document.getElementById('mobile-menu-backdrop');

    this.setupScrollListener();
    this.setupMobileMenu();
    this.setupAnchorScroll();
  }

  private setupScrollListener(): void {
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

  private setupMobileMenu(): void {
    if (!this.mobileMenuBtn || !this.mobileMenuDrawer) return;

    this.mobileMenuBtn.addEventListener('click', () => {
      this.toggleMobileMenu();
    });

    if (this.mobileMenuBackdrop) {
      this.mobileMenuBackdrop.addEventListener('click', () => {
        this.closeMobileMenu();
      });
    }

    // Close when a link inside drawer is clicked
    this.mobileMenuDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        this.closeMobileMenu();
      });
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isMobileMenuOpen) {
        this.closeMobileMenu();
      }
    });
  }

  private toggleMobileMenu(): void {
    if (this.isMobileMenuOpen) {
      this.closeMobileMenu();
    } else {
      this.openMobileMenu();
    }
  }

  private openMobileMenu(): void {
    this.isMobileMenuOpen = true;
    this.mobileMenuBtn?.setAttribute('aria-expanded', 'true');
    this.mobileMenuDrawer?.classList.remove('hidden');
    this.mobileMenuBackdrop?.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  private closeMobileMenu(): void {
    this.isMobileMenuOpen = false;
    this.mobileMenuBtn?.setAttribute('aria-expanded', 'false');
    this.mobileMenuDrawer?.classList.add('hidden');
    this.mobileMenuBackdrop?.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  private setupAnchorScroll(): void {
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
