export class FaqAccordion {
  private accordions: HTMLElement[] = [];

  constructor() {
    this.init();
  }

  private init(): void {
    const container = document.getElementById('faq-accordion-container');
    if (!container) return;

    this.accordions = Array.from(container.querySelectorAll('.faq-accordion-item'));
    this.setupListeners();
  }

  private setupListeners(): void {
    this.accordions.forEach((item, index) => {
      const button = item.querySelector('.faq-accordion-trigger') as HTMLButtonElement;
      const content = item.querySelector('.faq-accordion-content') as HTMLElement;
      const icon = item.querySelector('.faq-accordion-icon') as HTMLElement;

      if (!button || !content) return;

      button.addEventListener('click', () => {
        this.toggleAccordion(button, content, icon);
      });

      button.addEventListener('keydown', (e: KeyboardEvent) => {
        switch (e.key) {
          case 'ArrowDown':
            e.preventDefault();
            this.focusNextAccordion(index, 1);
            break;
          case 'ArrowUp':
            e.preventDefault();
            this.focusNextAccordion(index, -1);
            break;
          case 'Home':
            e.preventDefault();
            this.focusAccordion(0);
            break;
          case 'End':
            e.preventDefault();
            this.focusAccordion(this.accordions.length - 1);
            break;
        }
      });
    });
  }

  private toggleAccordion(button: HTMLButtonElement, content: HTMLElement, icon?: HTMLElement | null): void {
    const isExpanded = button.getAttribute('aria-expanded') === 'true';
    const nextState = !isExpanded;

    button.setAttribute('aria-expanded', String(nextState));

    if (nextState) {
      content.classList.remove('hidden');
      content.style.maxHeight = content.scrollHeight + 'px';
      if (icon) icon.classList.add('rotate-180');
    } else {
      content.classList.add('hidden');
      content.style.maxHeight = '0px';
      if (icon) icon.classList.remove('rotate-180');
    }
  }

  private focusNextAccordion(currentIndex: number, offset: number): void {
    const nextIndex = (currentIndex + offset + this.accordions.length) % this.accordions.length;
    this.focusAccordion(nextIndex);
  }

  private focusAccordion(index: number): void {
    const target = this.accordions[index]?.querySelector('.faq-accordion-trigger') as HTMLButtonElement;
    if (target) {
      target.focus();
    }
  }
}
