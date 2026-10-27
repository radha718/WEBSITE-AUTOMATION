import './style.css';
import { FlowPilotApp } from './app';

declare global {
  interface Window {
    flowPilotApp?: FlowPilotApp;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!window.flowPilotApp) {
    window.flowPilotApp = new FlowPilotApp();
  }
});

export { FlowPilotApp };
