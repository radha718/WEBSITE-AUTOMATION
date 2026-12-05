/**
 * Comprehensive verification of FlowPilot AI routing, layouts, and auth state.
 */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('--- Starting FlowPilot AI Routing & Layout Verification ---');

// 1. Verify index.html template and root outlet structure
const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');

assert(indexHtml.includes('id="app-root"'), 'Root layout must have #app-root outlet');
assert(indexHtml.includes('id="public-marketing-layout-template"'), 'Must have public marketing layout template');
assert(indexHtml.includes('id="authenticated-dashboard-layout-template"'), 'Must have authenticated dashboard layout template');
assert(indexHtml.includes('id="public-policy-layout-template"'), 'Must have public policy layout template');
assert(indexHtml.includes('id="auth-loading-state"'), 'Must have auth loading state');
assert(indexHtml.includes('id="nav-dashboard-btn"'), 'Landing page header must contain Dashboard button');
assert(indexHtml.includes('id="mobile-nav-dashboard-btn"'), 'Mobile landing page header must contain Dashboard button');
assert(indexHtml.includes('id="nav-privacy-btn"'), 'Landing page header must contain privacy policy link');
assert(indexHtml.includes('id="footer-legal-btn"'), 'Footer must contain unified legal link');
assert(!indexHtml.includes('Verified Project Configuration'), 'Configuration section removed');
assert(indexHtml.includes('id="auth-legal-notice"'), 'Signup screen must contain terms and privacy notice');

// Ensure dashboard-view inside template does NOT have 'hidden' class
const dashTplMatch = indexHtml.match(/<template id="authenticated-dashboard-layout-template">([\s\S]*?)<\/template>/);
assert(dashTplMatch, 'Dashboard template found');
assert(!dashTplMatch[1].includes('<div id="dashboard-view" class="hidden'), 'Dashboard view must not be concealed with hidden class');

console.log('✓ 1. index.html structure verified: distinct templates, root outlet, auth loading state, no CSS concealment.');

// 2. Test FlowPilotApp logic in a simulated browser environment
class MockLocalStorage {
  constructor() {
    this.store = {};
  }
  getItem(key) {
    return this.store[key] || null;
  }
  setItem(key, value) {
    this.store[key] = String(value);
  }
  removeItem(key) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

// Set up minimal DOM simulation
class MockClassList {
  constructor(owner) {
    this.classes = new Set();
    this.owner = owner;
  }
  add(...cls) {
    let changed = false;
    for (const c of cls) {
      if (!this.classes.has(c)) {
        this.classes.add(c);
        changed = true;
      }
    }
    if (changed) {
      if (this.owner?._origin) {
        this.owner._origin.classList.add(...cls);
      }
      if (this.owner?._clones) {
        this.owner._clones.forEach(c => c.classList.add(...cls));
      }
    }
  }
  remove(...cls) {
    let changed = false;
    for (const c of cls) {
      if (this.classes.has(c)) {
        this.classes.delete(c);
        changed = true;
      }
    }
    if (changed) {
      if (this.owner?._origin) {
        this.owner._origin.classList.remove(...cls);
      }
      if (this.owner?._clones) {
        this.owner._clones.forEach(c => c.classList.remove(...cls));
      }
    }
  }
  contains(c) {
    return this.classes.has(c);
  }
  toggle(c) {
    if (this.classes.has(c)) this.remove(c);
    else this.add(c);
  }
}

class MockElement {
  constructor(id, tagName = 'div') {
    this.id = id;
    this.tagName = tagName;
    this.classList = new MockClassList(this);
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this._textContent = '';
    this.innerHTML = '';
    this.value = '';
    this.disabled = false;
  }
  set textContent(val) {
    if (this._textContent === val) return;
    this._textContent = val;
    if (this._origin) this._origin.textContent = val;
    if (this._clones) this._clones.forEach(c => c.textContent = val);
  }
  get textContent() {
    return this._textContent || '';
  }
  setAttribute(k, v) {
    this.attributes[k] = v;
  }
  getAttribute(k) {
    return (k in this.attributes) ? this.attributes[k] : null;
  }
  addEventListener(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
    if (this._origin) {
      this._origin.addEventListener(event, fn);
    }
  }
  dispatchEvent(event) {
    if (this.listeners[event.type]) {
      this.listeners[event.type].forEach(fn => fn(event));
    }
    if (this._clones) {
      this._clones.forEach(c => c.dispatchEvent(event));
    }
  }
  click() {
    this.dispatchEvent({ type: 'click', preventDefault: () => {} });
  }
  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
  querySelectorAll(selector) {
    const res = [];
    if (selector.startsWith('.')) {
      const cls = selector.slice(1);
      if (this.classList.contains(cls)) res.push(this);
    } else if (selector.startsWith('[') && selector.endsWith(']')) {
      const inside = selector.slice(1, -1);
      if (inside.includes('=')) {
        const [attr, val] = inside.split('=').map(s => s.replace(/['"]/g, '').trim());
        if (this.getAttribute(attr) === val) res.push(this);
      } else {
        if (this.getAttribute(inside) !== null) res.push(this);
      }
    } else if (selector.startsWith('#')) {
      const targetId = selector.slice(1);
      if (this.id === targetId) res.push(this);
    }
    for (const child of this.children) {
      res.push(...child.querySelectorAll(selector));
    }
    return res;
  }
  replaceChildren(...newChildren) {
    this.children = [...newChildren];
  }
  get firstElementChild() {
    return this.children[0] || null;
  }
  cloneNode(deep = true) {
    const clone = new MockElement(this.id, this.tagName);
    this.classList.classes.forEach(c => clone.classList.classes.add(c));
    Object.assign(clone.attributes, this.attributes);
    clone._textContent = this._textContent;
    clone.innerHTML = this.innerHTML;
    clone._origin = this;
    if (!this._clones) this._clones = [];
    this._clones.push(clone);
    for (const [evt, fns] of Object.entries(this.listeners)) {
      clone.listeners[evt] = [...fns];
    }
    if (deep) {
      clone.children = this.children.map(c => c.cloneNode(true));
    }
    return clone;
  }
}

// Load and test app.js directly
const { FlowPilotApp } = await import('../src/app.js');

// Helper to build document mock
function setupMockEnvironment(initialPath = '/', initialAuth = false) {
  const localStorage = new MockLocalStorage();
  if (initialAuth) {
    localStorage.setItem('flowpilot_auth', 'true');
  }

  const appRoot = new MockElement('app-root');
  const loadingState = new MockElement('auth-loading-state');
  appRoot.children.push(loadingState);

  // Marketing Layout
  const landingPage = new MockElement('landing-page-view');
  const navSigninBtn = new MockElement('nav-signin-btn', 'button');
  const navDashBtn = new MockElement('nav-dashboard-btn', 'button');
  navDashBtn.classList.add('hidden');
  const navPrivacyBtn = new MockElement('nav-privacy-btn', 'a');
  const mobileNavSigninBtn = new MockElement('mobile-nav-signin-btn', 'button');
  const mobileNavDashBtn = new MockElement('mobile-nav-dashboard-btn', 'button');
  mobileNavDashBtn.classList.add('hidden');
  const mobileNavPrivacyBtn = new MockElement('mobile-nav-privacy-btn', 'a');
  const heroConnectBtn = new MockElement('hero-connect-btn', 'button');
  const footer = new MockElement('landing-footer', 'footer');

  landingPage.children.push(navSigninBtn, navDashBtn, navPrivacyBtn, mobileNavSigninBtn, mobileNavDashBtn, mobileNavPrivacyBtn, heroConnectBtn, footer);

  // Dashboard Layout
  const dashboardView = new MockElement('dashboard-view');
  const dashLogoLink = new MockElement('dash-logo-link', 'a');
  const dashViewWebBtn = new MockElement('dash-view-website-btn', 'button');
  const dashSignoutBtn = new MockElement('dash-signout-btn', 'button');
  const settingsSignoutBtn = new MockElement('settings-signout-btn', 'button');
  const dashTitleEl = new MockElement('dash-current-section-title', 'h1');

  // Sidebar navigation buttons
  const navTabs = [
    'overview', 'customers', 'inbox', 'campaigns', 
    'message-creator', 'ai-assistant', 'knowledge-base', 
    'automation', 'settings'
  ];
  const sidebarButtons = {};
  for (const tab of navTabs) {
    const btn = new MockElement(`nav-btn-${tab}`, 'button');
    btn.classList.add('dash-nav-btn', 'text-slate-600');
    btn.setAttribute('data-dash-tab', tab);
    sidebarButtons[tab] = btn;
    dashboardView.children.push(btn);
  }

  // Dashboard sections
  const sectionIds = [
    'overview', 'customers', 'inbox', 'campaigns', 
    'message-creator', 'ai-assistant', 'knowledge-base', 
    'automation', 'settings', 'marketing'
  ];
  const sections = {};
  for (const sec of sectionIds) {
    const secEl = new MockElement(`section-${sec}`, 'section');
    secEl.classList.add('dash-section');
    if (sec !== 'overview') {
      secEl.classList.add('hidden');
    }
    sections[sec] = secEl;
    dashboardView.children.push(secEl);
  }

  // Quick action buttons in section-overview
  const actionCustomerBtn = new MockElement('btn-act-customer', 'button');
  actionCustomerBtn.setAttribute('data-overview-action', 'customer');
  const actionCreatorBtn = new MockElement('btn-act-creator', 'button');
  actionCreatorBtn.setAttribute('data-overview-action', 'creator');
  const actionCampaignBtn = new MockElement('btn-act-campaign', 'button');
  actionCampaignBtn.setAttribute('data-overview-action', 'campaign');
  const actionAiBtn = new MockElement('btn-act-ai', 'button');
  actionAiBtn.setAttribute('data-overview-action', 'ai');
  sections['overview'].children.push(actionCustomerBtn, actionCreatorBtn, actionCampaignBtn, actionAiBtn);

  dashboardView.children.push(dashLogoLink, dashViewWebBtn, dashSignoutBtn, settingsSignoutBtn, dashTitleEl);

  // Policy Layout
  const policyPage = new MockElement('policy-page-view');
  const policyPrivacyArticle = new MockElement('policy-view-privacy', 'article');
  const policyTermsArticle = new MockElement('policy-view-terms', 'article');
  policyTermsArticle.classList.add('hidden');
  const policyDeletionArticle = new MockElement('policy-view-data-deletion', 'article');
  policyDeletionArticle.classList.add('hidden');
  const policyBreadcrumbCurrent = new MockElement('policy-breadcrumb-current', 'span');
  const policyTabPrivacyBtn = new MockElement('policy-tab-privacy-btn', 'button');
  const policyTabTermsBtn = new MockElement('policy-tab-terms-btn', 'button');
  const policyTabDeletionBtn = new MockElement('policy-tab-deletion-btn', 'button');
  const policyHeaderSigninBtn = new MockElement('policy-header-signin-btn', 'button');
  const policyHeaderDashBtn = new MockElement('policy-header-dash-btn', 'button');
  policyHeaderDashBtn.classList.add('hidden');

  policyPage.children.push(
    policyPrivacyArticle,
    policyTermsArticle,
    policyDeletionArticle,
    policyBreadcrumbCurrent,
    policyTabPrivacyBtn,
    policyTabTermsBtn,
    policyTabDeletionBtn,
    policyHeaderSigninBtn,
    policyHeaderDashBtn
  );

  // Templates
  const mktTemplate = new MockElement('public-marketing-layout-template', 'template');
  mktTemplate.content = { firstElementChild: landingPage };
  const dashTemplate = new MockElement('authenticated-dashboard-layout-template', 'template');
  dashTemplate.content = { firstElementChild: dashboardView };
  const policyTemplate = new MockElement('public-policy-layout-template', 'template');
  policyTemplate.content = { firstElementChild: policyPage };

  // Modals & toast
  const authModal = new MockElement('auth-modal');
  authModal.classList.add('hidden');
  const authForm = new MockElement('auth-form', 'form');
  const authEmailInput = new MockElement('auth-email-input', 'input');
  authEmailInput.value = 'user@example.com';
  const authLegalNotice = new MockElement('auth-legal-notice');
  authLegalNotice.classList.add('hidden');
  const authModalTitle = new MockElement('auth-modal-title');
  const authNameContainer = new MockElement('auth-name-container');
  authNameContainer.classList.add('hidden');
  const authSubmitBtn = new MockElement('auth-submit-btn', 'button');
  const authToggleLabel = new MockElement('auth-toggle-label');
  const authToggleBtn = new MockElement('auth-toggle-btn', 'button');
  const toast = new MockElement('toast');
  const modalAddCustomer = new MockElement('modal-add-customer');
  modalAddCustomer.classList.add('hidden');
  const modalCreateCampaign = new MockElement('modal-create-campaign');
  modalCreateCampaign.classList.add('hidden');

  const elementsById = {
    'app-root': appRoot,
    'public-marketing-layout-template': mktTemplate,
    'authenticated-dashboard-layout-template': dashTemplate,
    'public-policy-layout-template': policyTemplate,
    'policy-page-view': policyPage,
    'policy-view-privacy': policyPrivacyArticle,
    'policy-view-terms': policyTermsArticle,
    'policy-view-data-deletion': policyDeletionArticle,
    'policy-breadcrumb-current': policyBreadcrumbCurrent,
    'policy-tab-privacy-btn': policyTabPrivacyBtn,
    'policy-tab-terms-btn': policyTabTermsBtn,
    'policy-tab-deletion-btn': policyTabDeletionBtn,
    'policy-header-signin-btn': policyHeaderSigninBtn,
    'policy-header-dash-btn': policyHeaderDashBtn,
    'auth-modal': authModal,
    'auth-modal-title': authModalTitle,
    'auth-name-container': authNameContainer,
    'auth-submit-btn': authSubmitBtn,
    'auth-toggle-label': authToggleLabel,
    'auth-toggle-btn': authToggleBtn,
    'auth-legal-notice': authLegalNotice,
    'auth-form': authForm,
    'auth-email-input': authEmailInput,
    'toast': toast,
    'dash-logo-link': dashLogoLink,
    'dash-view-website-btn': dashViewWebBtn,
    'dash-signout-btn': dashSignoutBtn,
    'settings-signout-btn': settingsSignoutBtn,
    'dash-current-section-title': dashTitleEl,
    'nav-signin-btn': navSigninBtn,
    'nav-dashboard-btn': navDashBtn,
    'nav-privacy-btn': navPrivacyBtn,
    'mobile-nav-signin-btn': mobileNavSigninBtn,
    'mobile-nav-dashboard-btn': mobileNavDashBtn,
    'mobile-nav-privacy-btn': mobileNavPrivacyBtn,
    'section-overview': sections['overview'],
    'section-customers': sections['customers'],
    'section-inbox': sections['inbox'],
    'section-campaigns': sections['campaigns'],
    'section-message-creator': sections['message-creator'],
    'section-ai-assistant': sections['ai-assistant'],
    'section-knowledge-base': sections['knowledge-base'],
    'section-automation': sections['automation'],
    'section-settings': sections['settings'],
    'section-marketing': sections['marketing'],
    'modal-add-customer': modalAddCustomer,
    'modal-create-campaign': modalCreateCampaign
  };

  const documentMock = {
    getElementById: (id) => elementsById[id] || appRoot.querySelector(`#${id}`) || null,
    querySelectorAll: (sel) => appRoot.querySelectorAll(sel),
    querySelector: (sel) => appRoot.querySelector(sel),
    addEventListener: () => {},
    documentElement: { lang: 'en' },
    body: { classList: new MockClassList() }
  };

  let currentPath = initialPath;
  let historyStack = [initialPath];
  let historyIndex = 0;

  const windowMock = {
    location: {
      get pathname() { return currentPath.split('#')[0].split('?')[0]; },
      get search() { return currentPath.includes('?') ? '?' + currentPath.split('?')[1].split('#')[0] : ''; },
      get hash() { return currentPath.includes('#') ? '#' + currentPath.split('#')[1] : ''; }
    },
    history: {
      pushState: (state, title, url) => {
        currentPath = url;
        historyIndex++;
        historyStack = historyStack.slice(0, historyIndex);
        historyStack.push(url);
      },
      replaceState: (state, title, url) => {
        currentPath = url;
        historyStack[historyIndex] = url;
      }
    },
    addEventListener: () => {},
    scrollTo: () => {}
  };

  globalThis.document = documentMock;
  globalThis.window = windowMock;
  globalThis.localStorage = localStorage;

  return {
    appRoot,
    landingPage,
    dashboardView,
    navSigninBtn,
    navDashBtn,
    navPrivacyBtn,
    mobileNavPrivacyBtn,
    dashViewWebBtn,
    dashSignoutBtn,
    localStorage,
    elementsById,
    sidebarButtons,
    sections,
    dashTitleEl,
    actionCustomerBtn,
    actionCreatorBtn,
    actionCampaignBtn,
    actionAiBtn,
    modalAddCustomer,
    modalCreateCampaign,
    getPath: () => currentPath,
    setPath: (p) => { currentPath = p; },
    back: () => {
      if (historyIndex > 0) {
        historyIndex--;
        currentPath = historyStack[historyIndex];
      }
    },
    forward: () => {
      if (historyIndex < historyStack.length - 1) {
        historyIndex++;
        currentPath = historyStack[historyIndex];
      }
    }
  };
}

// TEST 1: Signed-out landing page, scrolling to bottom
{
  const env = setupMockEnvironment('/', false);
  const app = new FlowPilotApp();

  assert.strictEqual(app.isAuthenticated, false, 'Initial state must be unauthenticated');
  assert.strictEqual(app.currentView, 'landing', 'View must be landing page');
  assert.strictEqual(env.appRoot.children.length, 1, 'Only one view mounted in app-root');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'landing-page-view', 'Only landing-page-view mounted');
  assert(!env.navSigninBtn.classList.contains('hidden'), 'Sign In button visible');
  assert(env.navDashBtn.classList.contains('hidden'), 'Dashboard button hidden for signed out');

  // Verify dashboard is NOT mounted in the DOM
  assert(!env.appRoot.children.some(c => c.id === 'dashboard-view'), 'Dashboard must not be mounted underneath footer');
  console.log('✓ 2. Signed-out landing page renders ONLY landing page, footer is bottom, dashboard not mounted.');
}

// TEST 2: Successful sign-in and dashboard redirect
{
  const env = setupMockEnvironment('/', false);
  const app = new FlowPilotApp();

  // Simulate OTP verification success
  app.pendingVerificationEmail = 'user@example.com';
  app.pendingVerificationPurpose = 'signin';
  app.isAuthenticated = true;
  env.localStorage.setItem('flowpilot_auth', 'true');
  const targetUrl = app.validateInternalReturnUrl(app.returnUrl) || '/dashboard';
  app.navigateTo(targetUrl);

  assert.strictEqual(app.isAuthenticated, true, 'User is authenticated');
  assert.strictEqual(env.getPath(), '/dashboard', 'Redirected to /dashboard');
  assert.strictEqual(app.currentView, 'dashboard', 'Current view is dashboard');
  assert.strictEqual(env.appRoot.children.length, 1, 'Only one view mounted in app-root');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'dashboard-view', 'Only dashboard-view mounted');
  assert(!env.appRoot.children.some(c => c.id === 'landing-page-view'), 'Landing page unmounted when on dashboard');
  console.log('✓ 3. Successful sign-in redirects to /dashboard, mounts only dashboard.');
}

// TEST 3: Direct dashboard navigation and refresh while authenticated
{
  const env = setupMockEnvironment('/dashboard', true);
  const app = new FlowPilotApp();

  assert.strictEqual(app.isAuthenticated, true, 'Session resolved as authenticated');
  assert.strictEqual(env.getPath(), '/dashboard', 'URL stays /dashboard');
  assert.strictEqual(app.currentView, 'dashboard', 'Direct load renders dashboard');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'dashboard-view', 'Dashboard mounted directly with zero landing flash');
  console.log('✓ 4. Direct navigation to /dashboard with active session renders dashboard directly.');
}

// TEST 4: "View Website" while signed in
{
  const env = setupMockEnvironment('/dashboard', true);
  const app = new FlowPilotApp();

  // User clicks "View Website"
  env.dashViewWebBtn.click();

  assert.strictEqual(env.getPath(), '/', 'URL changes to /');
  assert.strictEqual(app.currentView, 'landing', 'View changes to landing');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'landing-page-view', 'Landing page mounted');
  assert(!env.appRoot.children.some(c => c.id === 'dashboard-view'), 'Dashboard completely detached; no content below footer');

  // Verify landing-page header shows "Dashboard"
  assert(env.navSigninBtn.classList.contains('hidden'), 'Sign In button hidden for authenticated user');
  assert(!env.navDashBtn.classList.contains('hidden'), 'Dashboard button shown for authenticated user');

  // Clicking "Dashboard" in header returns to /dashboard
  env.navDashBtn.click();
  assert.strictEqual(env.getPath(), '/dashboard', 'Clicking Dashboard in header navigates to /dashboard');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'dashboard-view', 'Dashboard re-mounted');
  console.log('✓ 5. "View Website" returns to / without dashboard underneath, header shows "Dashboard" link.');
}

// TEST 5: Browser back/forward navigation
{
  const env = setupMockEnvironment('/', true);
  const app = new FlowPilotApp();

  // 1. Visit /dashboard
  app.navigateTo('/dashboard');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'dashboard-view', 'On /dashboard: dashboard mounted');

  // 2. Click "View Website" -> /
  env.dashViewWebBtn.click();
  assert.strictEqual(env.appRoot.firstElementChild.id, 'landing-page-view', 'On /: landing page mounted');

  // 3. Browser Back -> should be /dashboard
  env.back();
  app.handleRouting();
  assert.strictEqual(env.getPath(), '/dashboard', 'Back button navigates to /dashboard');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'dashboard-view', 'Dashboard layout mounted on back navigation');

  // 4. Browser Forward -> should be /
  env.forward();
  app.handleRouting();
  assert.strictEqual(env.getPath(), '/', 'Forward button navigates to /');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'landing-page-view', 'Landing layout mounted on forward navigation');
  console.log('✓ 6. Browser back/forward navigation correctly switches layouts.');
}

// TEST 6: Sign-out and protected-route access afterward
{
  const env = setupMockEnvironment('/dashboard', true);
  const app = new FlowPilotApp();

  // User clicks Sign Out
  env.dashSignoutBtn.click();

  assert.strictEqual(app.isAuthenticated, false, 'Authenticated session cleared');
  assert.strictEqual(env.localStorage.getItem('flowpilot_auth'), null, 'Local auth storage cleared');
  assert.strictEqual(env.getPath(), '/', 'User returned to public website');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'landing-page-view', 'Landing page mounted');
  assert(!env.navSigninBtn.classList.contains('hidden'), 'Header shows Sign In after sign-out');
  assert(env.navDashBtn.classList.contains('hidden'), 'Header hides Dashboard button after sign-out');

  // Now, try accessing /dashboard while signed out
  env.setPath('/dashboard');
  app.handleRouting();

  assert.strictEqual(env.getPath(), '/', 'Signed-out access to /dashboard redirected to /');
  assert.strictEqual(app.returnUrl, '/dashboard', 'Saved return URL for post-login redirect');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'landing-page-view', 'Landing page displayed with signin modal');
  console.log('✓ 7. Sign-out clears session, returns to public site; protected /dashboard redirects to signin with return URL.');
}

// TEST 7: Open redirect validation
{
  const env = setupMockEnvironment('/', false);
  const app = new FlowPilotApp();

  assert.strictEqual(app.validateInternalReturnUrl('/dashboard'), '/dashboard', 'Valid internal path allowed');
  assert.strictEqual(app.validateInternalReturnUrl('/dashboard#inbox'), '/dashboard#inbox', 'Valid internal hash path allowed');
  assert.strictEqual(app.validateInternalReturnUrl('https://malicious.com'), null, 'External URL rejected');
  assert.strictEqual(app.validateInternalReturnUrl('//malicious.com'), null, 'Protocol-relative URL rejected');
  assert.strictEqual(app.validateInternalReturnUrl('/\\malicious.com'), null, 'Backslash path rejected');
  console.log('✓ 8. Return URL validator prevents open redirects.');
}

// TEST 8: Public Policy Routes (/privacy-policy, /terms, /data-deletion) accessible without auth
{
  const testRoutes = [
    { path: '/privacy-policy', expectedTab: 'privacy-policy', expectedBreadcrumb: 'Privacy Policy' },
    { path: '/terms', expectedTab: 'terms', expectedBreadcrumb: 'Terms of Service' },
    { path: '/data-deletion', expectedTab: 'data-deletion', expectedBreadcrumb: 'Data Deletion' }
  ];

  for (const { path, expectedTab, expectedBreadcrumb } of testRoutes) {
    const env = setupMockEnvironment(path, false);
    const app = new FlowPilotApp();

    assert.strictEqual(app.isAuthenticated, false, 'User is signed out');
    assert.strictEqual(env.getPath(), `/legal#${expectedTab === 'terms' ? 'terms-of-service' : expectedTab}`, `Legacy route redirected: ${path}`);
    assert.strictEqual(env.appRoot.children.length, 1, 'Only one root layout mounted');
    assert.strictEqual(env.appRoot.firstElementChild.id, 'policy-page-view', `Policy layout mounted for ${path}`);
    assert.strictEqual(app.currentView, 'policy', `Active view is policy for ${path}`);

    // Verify dashboard content is NOT in the DOM outlet
    assert(!env.appRoot.children.some(c => c.id === 'dashboard-view'), `Dashboard view NEVER present beneath ${path}`);
    assert(!env.appRoot.children.some(c => c.id === 'landing-page-view'), `Marketing view NEVER present beneath ${path}`);

  }
  console.log('✓ 9. Public policy routes (/privacy-policy, /terms, /data-deletion) load directly without auth, mounting ONLY policy layout.');
}

// TEST 9: The unified markup contains all sections, without a tab visibility model.
{
  const env = setupMockEnvironment('/privacy-policy', false);
  const app = new FlowPilotApp();

  const { legalMarkup } = await import('../src/legal.js');
  const markup = legalMarkup();
  for (const section of ['privacy-policy', 'terms-of-service', 'data-deletion']) {
    assert(markup.includes(`<section id="${section}"`));
    assert(markup.includes(`href="#${section}"`));
  }
  assert(!markup.includes('Verified Project Configuration'));

  // Ensure root layout is strictly policy-page-view throughout
  assert.strictEqual(env.appRoot.firstElementChild.id, 'policy-page-view', 'Dashboard view never mounted during policy tab switches');
  console.log('✓ 10. Unified legal markup contains all three sections and anchor links without mounting other layouts.');
}

// TEST 10: Signup screen displays terms and privacy policy legal notice
{
  const env = setupMockEnvironment('/', false);
  const app = new FlowPilotApp();

  const legalNotice = env.elementsById['auth-legal-notice'];
  assert(legalNotice.classList.contains('hidden'), 'Legal notice hidden by default in signin mode');

  // Switch auth modal to signup mode
  app.openAuthModal('signup');
  assert(!legalNotice.classList.contains('hidden'), 'Legal notice visible in signup mode');

  // Switch back to signin mode
  app.openAuthModal('signin');
  assert(legalNotice.classList.contains('hidden'), 'Legal notice hidden in signin mode');

  console.log('✓ 11. Signup screen displays terms and privacy notice.');
}

// TEST 11: Navigation between policy pages and home
{
  const env = setupMockEnvironment('/', false);
  const app = new FlowPilotApp();

  assert.strictEqual(env.appRoot.firstElementChild.id, 'landing-page-view', 'Starts on landing page');

  // Navigate to privacy policy via header link
  env.navPrivacyBtn.click();
  assert.strictEqual(env.getPath(), '/legal#privacy-policy', 'Header navigates to unified privacy section');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'policy-page-view', 'Mounts policy page view');
  assert.strictEqual(app.activePolicyTab, 'privacy-policy', 'Active policy tab is privacy-policy');

  // Navigate to terms
  app.navigateTo('/terms');
  assert.strictEqual(env.getPath(), '/legal#terms-of-service');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'policy-page-view');

  // Navigate to data deletion
  app.navigateTo('/data-deletion');
  assert.strictEqual(env.getPath(), '/legal#data-deletion');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'policy-page-view');

  // Return home
  app.navigateTo('/');
  assert.strictEqual(env.getPath(), '/');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'landing-page-view');

  console.log('✓ 12. Full navigation lifecycle between landing page and policy pages verified.');
}

// TEST 13: Direct URL navigation (/dashboard/<tab> and /dashboard#<tab>) for all operational views
{
  const dashboardTabs = [
    'overview',
    'customers',
    'inbox',
    'campaigns',
    'message-creator',
    'ai-assistant',
    'knowledge-base',
    'automation',
    'settings'
  ];

  // 1. Direct pathname navigation (/dashboard/<tab>)
  for (const tab of dashboardTabs) {
    const env = setupMockEnvironment(`/dashboard/${tab}`, true);
    const app = new FlowPilotApp();

    assert.strictEqual(env.appRoot.firstElementChild.id, 'dashboard-view', `Direct load /dashboard/${tab} mounts dashboard-view`);
    assert.strictEqual(app.activeDashTab, tab, `Active tab is ${tab} on /dashboard/${tab}`);

    // Verify active section is visible and other sections are hidden
    assert(!env.sections[tab].classList.contains('hidden'), `Section #section-${tab} is visible on /dashboard/${tab}`);
    for (const other of dashboardTabs.filter(t => t !== tab)) {
      assert(env.sections[other].classList.contains('hidden'), `Section #section-${other} is hidden when active tab is ${tab}`);
    }

    // Verify sidebar navigation button highlighting
    assert(env.sidebarButtons[tab].classList.contains('bg-slate-100'), `Sidebar button for ${tab} has active highlight`);
    assert(env.sidebarButtons[tab].classList.contains('font-semibold'), `Sidebar button for ${tab} has font-semibold`);
    for (const other of dashboardTabs.filter(t => t !== tab)) {
      assert(!env.sidebarButtons[other].classList.contains('bg-slate-100'), `Sidebar button for ${other} is not highlighted`);
    }

    // Verify header title is updated
    assert(env.dashTitleEl.textContent.trim().length > 0, `Header title for ${tab} must not be empty`);
  }

  // 2. Direct hash navigation (/dashboard#<tab>)
  for (const tab of dashboardTabs) {
    const env = setupMockEnvironment(`/dashboard#${tab}`, true);
    const app = new FlowPilotApp();

    assert.strictEqual(env.appRoot.firstElementChild.id, 'dashboard-view', `Direct load /dashboard#${tab} mounts dashboard-view`);
    assert.strictEqual(app.activeDashTab, tab, `Active tab is ${tab} on /dashboard#${tab}`);
    assert(!env.sections[tab].classList.contains('hidden'), `Section #section-${tab} is visible on /dashboard#${tab}`);
    assert(env.sidebarButtons[tab].classList.contains('bg-slate-100'), `Sidebar button for ${tab} is highlighted on /dashboard#${tab}`);
  }

  console.log('✓ 13. Direct URL navigation (/dashboard/<tab> and /dashboard#<tab>) verified across all operational tabs without blank screens.');
}

// TEST 14: Sidebar button click navigation updates URL, section visibility, and header title
{
  const env = setupMockEnvironment('/dashboard', true);
  const app = new FlowPilotApp();

  const clickTabs = [
    'customers',
    'inbox',
    'campaigns',
    'message-creator',
    'ai-assistant',
    'knowledge-base',
    'automation',
    'settings',
    'overview'
  ];

  for (const tab of clickTabs) {
    // Click the sidebar button for this tab
    env.sidebarButtons[tab].click();

    // Verify URL updated to hash
    assert.strictEqual(env.getPath(), `/dashboard#${tab}`, `URL updated to /dashboard#${tab} after sidebar click`);
    assert.strictEqual(app.activeDashTab, tab, `app.activeDashTab set to ${tab}`);

    // Verify active section visible, others hidden
    assert(!env.sections[tab].classList.contains('hidden'), `Section #section-${tab} is visible after click`);
    for (const other of clickTabs.filter(t => t !== tab)) {
      assert(env.sections[other].classList.contains('hidden'), `Section #section-${other} is hidden after switching to ${tab}`);
    }

    // Verify button styling
    assert(env.sidebarButtons[tab].classList.contains('bg-slate-100'), `Clicked button for ${tab} is highlighted`);
    for (const other of clickTabs.filter(t => t !== tab)) {
      assert(!env.sidebarButtons[other].classList.contains('bg-slate-100'), `Button for ${other} is not highlighted`);
    }

    // Header title updated
    assert(env.dashTitleEl.textContent.trim().length > 0, `Header title for ${tab} is set`);
  }

  console.log('✓ 14. Sidebar navigation correctly switches sections, highlights buttons, and updates titles.');
}

// TEST 15: Overview quick action buttons navigate to Customers, Message Creator, Campaigns, and AI Assistant
{
  const env = setupMockEnvironment('/dashboard', true);
  const app = new FlowPilotApp();

  // 1. Customer quick action
  env.actionCustomerBtn.click();
  assert.strictEqual(app.activeDashTab, 'customers', 'Customer quick action switches to customers tab');
  assert(!env.sections['customers'].classList.contains('hidden'), 'Customers section visible');
  assert(!env.modalAddCustomer.classList.contains('hidden'), 'Add customer modal opened');

  // Return to overview
  app.switchDashboardTab('overview');
  assert.strictEqual(app.activeDashTab, 'overview');

  // 2. Creator quick action
  env.actionCreatorBtn.click();
  assert.strictEqual(app.activeDashTab, 'message-creator', 'Creator quick action switches to message-creator tab');
  assert(!env.sections['message-creator'].classList.contains('hidden'), 'Message creator section visible');

  // Return to overview
  app.switchDashboardTab('overview');

  // 3. Campaign quick action
  env.actionCampaignBtn.click();
  assert.strictEqual(app.activeDashTab, 'campaigns', 'Campaign quick action switches to campaigns tab');
  assert(!env.sections['campaigns'].classList.contains('hidden'), 'Campaigns section visible');
  assert(!env.modalCreateCampaign.classList.contains('hidden'), 'Create campaign modal opened');

  // Return to overview
  app.switchDashboardTab('overview');

  // 4. AI quick action
  env.actionAiBtn.click();
  assert.strictEqual(app.activeDashTab, 'ai-assistant', 'AI quick action switches to ai-assistant tab');
  assert(!env.sections['ai-assistant'].classList.contains('hidden'), 'AI assistant section visible');

  console.log('✓ 15. Overview quick actions navigate to operational tabs and trigger workflows.');
}

// TEST 16: Dynamic dashboard header title updates and supports i18n
{
  const env = setupMockEnvironment('/dashboard/customers', true);
  const app = new FlowPilotApp();

  assert.strictEqual(env.dashTitleEl.textContent, 'Customers', 'English title for Customers');

  // Switch to Hindi
  app.applyLanguage('hi');
  assert.strictEqual(env.dashTitleEl.textContent, 'ग्राहक', 'Hindi title for Customers');

  // Switch tab while in Hindi
  app.switchDashboardTab('campaigns');
  assert.strictEqual(env.dashTitleEl.textContent, 'अभियान', 'Hindi title for Campaigns');

  app.switchDashboardTab('ai-assistant');
  assert.strictEqual(env.dashTitleEl.textContent, 'एआई सहायक', 'Hindi title for AI Assistant');

  app.switchDashboardTab('message-creator');
  assert.strictEqual(env.dashTitleEl.textContent, 'संदेश निर्माता', 'Hindi title for Message Creator');

  // Switch back to English
  app.applyLanguage('en');
  assert.strictEqual(env.dashTitleEl.textContent, 'Message Creator', 'English title for Message Creator');

  console.log('✓ 16. Dynamic section titles update correctly in both English and Hindi.');
}

// TEST 17: Fallback on invalid tab paths/hashes defaults to Overview without blank screen
{
  // 1. Invalid pathname
  const env1 = setupMockEnvironment('/dashboard/nonexistent-tab-xyz', true);
  const app1 = new FlowPilotApp();

  assert.strictEqual(env1.appRoot.firstElementChild.id, 'dashboard-view', 'Dashboard mounted');
  assert.strictEqual(app1.activeDashTab, 'overview', 'Defaults to overview tab');
  assert(!env1.sections['overview'].classList.contains('hidden'), 'Overview section is visible');

  // 2. Invalid hash
  const env2 = setupMockEnvironment('/dashboard#unknown-hash-abc', true);
  const app2 = new FlowPilotApp();

  assert.strictEqual(env2.appRoot.firstElementChild.id, 'dashboard-view', 'Dashboard mounted');
  assert.strictEqual(app2.activeDashTab, 'overview', 'Defaults to overview tab');
  assert(!env2.sections['overview'].classList.contains('hidden'), 'Overview section is visible');

  console.log('✓ 17. Invalid or unknown tabs safely fall back to Overview without blank screens.');
}

// TEST 18: Browser history navigation across dashboard tabs
{
  const env = setupMockEnvironment('/dashboard', true);
  const app = new FlowPilotApp();

  assert.strictEqual(app.activeDashTab, 'overview');

  // 1. Navigate to /dashboard/customers
  app.navigateTo('/dashboard/customers');
  assert.strictEqual(app.activeDashTab, 'customers');
  assert(!env.sections['customers'].classList.contains('hidden'));

  // 2. Navigate to /dashboard/ai-assistant
  app.navigateTo('/dashboard/ai-assistant');
  assert.strictEqual(app.activeDashTab, 'ai-assistant');
  assert(!env.sections['ai-assistant'].classList.contains('hidden'));

  // 3. Browser Back -> /dashboard/customers
  env.back();
  app.handleRouting();
  assert.strictEqual(env.getPath(), '/dashboard/customers');
  assert.strictEqual(app.activeDashTab, 'customers');
  assert(!env.sections['customers'].classList.contains('hidden'));

  // 4. Browser Back -> /dashboard
  env.back();
  app.handleRouting();
  assert.strictEqual(env.getPath(), '/dashboard');
  assert.strictEqual(app.activeDashTab, 'overview');
  assert(!env.sections['overview'].classList.contains('hidden'));

  // 5. Browser Forward -> /dashboard/customers
  env.forward();
  app.handleRouting();
  assert.strictEqual(env.getPath(), '/dashboard/customers');
  assert.strictEqual(app.activeDashTab, 'customers');
  assert(!env.sections['customers'].classList.contains('hidden'));

  console.log('✓ 18. Browser history back/forward correctly updates dashboard tabs and active views.');
}

// TEST 19: Onboarding Step 2 template & React mount hook verification
{
  const onbTplMatch = indexHtml.match(/<template id="onboarding-layout-template">([\s\S]*?)<\/template>/);
  assert(onbTplMatch, 'Onboarding layout template exists in index.html');
  assert(onbTplMatch[1].includes('id="onboarding-step-root"'), 'Onboarding template contains #onboarding-step-root');
  assert(onbTplMatch[1].includes('id="onboarding-opt-meta-btn"'), 'Onboarding template preserves #onboarding-opt-meta-btn');
  assert(onbTplMatch[1].includes('id="onboarding-opt-link-btn"'), 'Onboarding template preserves #onboarding-opt-link-btn');
  assert(onbTplMatch[1].includes('id="onboarding-skip-btn"'), 'Onboarding template preserves #onboarding-skip-btn');
  assert(
    onbTplMatch[1].includes('Connect your WhatsApp to streamline student admissions, automate parent updates, and unlock powerful AI features.'),
    'Onboarding template has updated subcopy'
  );

  const env = setupMockEnvironment('/onboarding', true);
  const onboardingView = new MockElement('onboarding-view');
  const onboardingStepRoot = new MockElement('onboarding-step-root');
  onboardingView.children.push(onboardingStepRoot);
  const onboardingTemplate = new MockElement('onboarding-layout-template', 'template');
  onboardingTemplate.content = { firstElementChild: onboardingView };
  env.elementsById['onboarding-layout-template'] = onboardingTemplate;

  const renderCalls = [];
  globalThis.window.__renderFlowPilotOnboarding = (container, opts) => {
    renderCalls.push({ containerId: container?.id, lang: opts?.lang, hasHandlers: Boolean(opts?.onConnectMeta && opts?.onLinkWhatsApp) });
  };

  const app = new FlowPilotApp();
  assert.strictEqual(app.currentView, 'onboarding', 'Current view is onboarding');
  assert.strictEqual(env.appRoot.firstElementChild.id, 'onboarding-view', 'Mounts onboarding-view');
  assert.strictEqual(renderCalls.length >= 1, true, 'Invokes __renderFlowPilotOnboarding on mount');
  assert.strictEqual(renderCalls[0].containerId, 'onboarding-step-root', 'Mounts into #onboarding-step-root');
  assert.strictEqual(renderCalls[0].hasHandlers, true, 'Passes Meta and Link handlers');

  app.applyLanguage('hi');
  assert.strictEqual(renderCalls[renderCalls.length - 1].lang, 'hi', 'Re-renders onboarding React component on language switch');

  console.log('✓ 19. Onboarding Step 2 layout template, mount hook, handlers, and i18n updates verified.');
}

console.log('--- ALL VERIFICATION TESTS PASSED SUCCESSFULLY! ---');
process.exit(0);
