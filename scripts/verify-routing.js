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
    'overview', 'inbox', 'ai-assistant', 'knowledge-base',
    'automation', 'settings', 'diagnostics'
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
  const sectionIds = ['overview', 'inbox', 'ai-assistant', 'knowledge-base', 'automation', 'settings', 'diagnostics'];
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
    'section-inbox': sections['inbox'],
    'section-ai-assistant': sections['ai-assistant'],
    'section-knowledge-base': sections['knowledge-base'],
    'section-automation': sections['automation'],
    'section-settings': sections['settings'],
    'section-diagnostics': sections['diagnostics']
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

// TEST 13: Dashboard URLs and sidebar navigation only expose retained operational tabs
{
  const dashboardTabs = ['overview', 'inbox', 'ai-assistant', 'knowledge-base', 'automation', 'settings', 'diagnostics'];
  for (const tab of dashboardTabs) {
    const env = setupMockEnvironment(`/dashboard/${tab}`, true);
    const app = new FlowPilotApp();
    assert.strictEqual(env.appRoot.firstElementChild.id, 'dashboard-view');
    assert.strictEqual(app.activeDashTab, tab);
    assert(!env.sections[tab].classList.contains('hidden'));
    assert(env.sidebarButtons[tab].classList.contains('bg-slate-100'));
  }
  for (const retiredTab of ['customers', 'campaigns', 'message-creator', 'marketing']) {
    const env = setupMockEnvironment(`/dashboard/${retiredTab}`, true);
    const app = new FlowPilotApp();
    assert.strictEqual(app.activeDashTab, 'overview', `${retiredTab} route falls back to overview`);
  }
  console.log('✓ 13. Dashboard routes expose retained operational tabs; retired marketing routes safely fall back.');
}

// TEST 14: Sidebar navigation updates retained dashboard tabs
{
  const env = setupMockEnvironment('/dashboard', true);
  const app = new FlowPilotApp();
  for (const tab of ['inbox', 'ai-assistant', 'knowledge-base', 'automation', 'settings', 'overview']) {
    env.sidebarButtons[tab].click();
    assert.strictEqual(env.getPath(), `/dashboard#${tab}`);
    assert.strictEqual(app.activeDashTab, tab);
    assert(!env.sections[tab].classList.contains('hidden'));
  }
  console.log('✓ 14. Sidebar navigation works for the retained operational tabs.');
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
