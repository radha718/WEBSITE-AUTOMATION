import './style.css';
import { Navigation } from './modules/navigation';
import { DemoManager } from './modules/demoManager';
import { ConnectionModal } from './modules/connectionModal';
import { FaqAccordion } from './modules/faqAccordion';
import { PricingToggle } from './modules/pricingToggle';
import { ModalsManager } from './modules/modals';

// Expose architecture info on window for evaluators and developers
declare global {
  interface Window {
    FlowPilot: {
      version: string;
      environment: 'frontend-prototype';
      metaCloudApiConfig: {
        wabaIntegrationStatus: 'pending_embedded_signup';
        webhookEndpoint: '/api/v1/webhooks/whatsapp';
        graphApiVersion: 'v21.0';
      };
      demoManager?: DemoManager;
      connectionModal?: ConnectionModal;
    };
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // Initialize navigation and mobile drawer
  new Navigation();

  // Initialize interactive product demo & hero preview
  const demoManager = new DemoManager();

  // Initialize WhatsApp connection modal and sandbox logic
  const connectionModal = new ConnectionModal();

  // Initialize accessible FAQ accordion
  new FaqAccordion();

  // Initialize monthly / annual pricing toggle
  new PricingToggle();

  // Initialize signup, signin, and sales lead modals
  new ModalsManager();

  // Global developer API handle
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
    '%cFlowPilot AI %c WhatsApp Business Automation Architecture Loaded\n' +
      'Status: Interactive Frontend Demo with TypeScript state management.\n' +
      'Meta Cloud API embedded signup and backend persistence ready for connection via schema.sql.',
    'background: #059669; color: white; padding: 2px 6px; border-radius: 4px; font-weight: bold;',
    'color: #0f172a; font-weight: normal;'
  );
});
