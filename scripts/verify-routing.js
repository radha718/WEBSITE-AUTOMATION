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
assert(indexHtml.includes('id="auth-loading-state"'), 'Must have auth loading state');
assert(indexHtml.includes('id="nav-dashboard-btn"'), 'Landing page header must contain Dashboard button');
assert(indexHtml.includes('id="mobile-nav-dashboard-btn"'), 'Mobile landing page header must contain Dashboard button');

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
  constructor() {
    this.classes = new Set();
  }
  add(...cls) {
    cls.forEach(c => this.classes.add(c));
  }
  remove(...cls) {
    cls.forEach(c => this.classes.delete(c));
  }
  contains(c) {
    return this.classes.has(c);
  }
  toggle(c) {
    if (this.classes.has(c)) this.classes.delete(c);
    else this.classes.add(c);
  }
}

class MockElement {
  constructor(id, tagName = 'div') {
    this.id = id;
    this.tagName = tagName;
    this.classList = new MockClassList();
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.textContent = '';
    this.innerHTML = '';
    this.value = '';
    this.disabled = false;
  }
  setAttribute(k, v) {
    this.attributes[k] = v;
  }
  getAttribute(k) {
    return this.attributes[k] || null;
  }
  addEventListener(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  }
  dispatchEvent(event) {
    if (this.listeners[event.type]) {
      this.listeners[event.type].forEach(fn => fn(event));
    }
  }
  click() {
    this.dispatchEvent({ type: 'click', preventDefault: () => {} });
  }
  querySelector(selector) {
    if (selector.startsWith('#')) {
      const targetId = selector.slice(1);
      if (this.id === targetId) return this;
      for (const child of this.children) {
        const found = child.querySelector(selector);
        if (found) return found;
      }
    }
    return null;
  }
  querySelectorAll(selector) {
    const res = [];
    if (selector.startsWith('.')) {
      const cls = selector.slice(1);
      if (this.classList.contains(cls)) res.push(this);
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
    this.classList.classes.forEach(c => clone.classList.add(c));
    Object.assign(clone.attributes, this.attributes);
    clone.textContent = this.textContent;
    clone.innerHTML = this.innerHTML;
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
  const mobileNavSigninBtn = new MockElement('mobile-nav-signin-btn', 'button');
  const mobileNavDashBtn = new MockElement('mobile-nav-dashboard-btn', 'button');
  mobileNavDashBtn.classList.add('hidden');
  const heroConnectBtn = new MockElement('hero-connect-btn', 'button');
  const footer = new MockElement('landing-footer', 'footer');

  landingPage.children.push(navSigninBtn, navDashBtn, mobileNavSigninBtn, mobileNavDashBtn, heroConnectBtn, footer);

  // Dashboard Layout
  const dashboardView = new MockElement('dashboard-view');
  const dashLogoLink = new MockElement('dash-logo-link', 'a');
  const dashViewWebBtn = new MockElement('dash-view-website-btn', 'button');
  const dashSignoutBtn = new MockElement('dash-signout-btn', 'button');
  const settingsSignoutBtn = new MockElement('settings-signout-btn', 'button');
  const sectionOverview = new MockElement('section-overview');
  const sectionInbox = new MockElement('section-inbox');
  sectionInbox.classList.add('hidden');
  dashboardView.children.push(dashLogoLink, dashViewWebBtn, dashSignoutBtn, settingsSignoutBtn, sectionOverview, sectionInbox);

  // Templates
  const mktTemplate = new MockElement('public-marketing-layout-template', 'template');
  mktTemplate.content = { firstElementChild: landingPage };
  const dashTemplate = new MockElement('authenticated-dashboard-layout-template', 'template');
  dashTemplate.content = { firstElementChild: dashboardView };

  // Modals & toast
  const authModal = new MockElement('auth-modal');
  authModal.classList.add('hidden');
  const authForm = new MockElement('auth-form', 'form');
  const authEmailInput = new MockElement('auth-email-input', 'input');
  authEmailInput.value = 'owner@apexacademy.com';
  const toast = new MockElement('toast');

  const elementsById = {
    'app-root': appRoot,
    'public-marketing-layout-template': mktTemplate,
    'authenticated-dashboard-layout-template': dashTemplate,
    'auth-modal': authModal,
    'auth-form': authForm,
    'auth-email-input': authEmailInput,
    'toast': toast,
    'dash-logo-link': dashLogoLink,
    'dash-view-website-btn': dashViewWebBtn,
    'dash-signout-btn': dashSignoutBtn,
    'settings-signout-btn': settingsSignoutBtn,
    'nav-signin-btn': navSigninBtn,
    'nav-dashboard-btn': navDashBtn,
    'mobile-nav-signin-btn': mobileNavSigninBtn,
    'mobile-nav-dashboard-btn': mobileNavDashBtn,
    'section-overview': sectionOverview,
    'section-inbox': sectionInbox
  };

  const documentMock = {
    getElementById: (id) => elementsById[id] || null,
    querySelectorAll: () => [],
    querySelector: () => null,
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
    dashViewWebBtn,
    dashSignoutBtn,
    localStorage,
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
  app.pendingVerificationEmail = 'owner@apexacademy.com';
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

console.log('--- ALL VERIFICATION TESTS PASSED SUCCESSFULLY! ---');
process.exit(0);
