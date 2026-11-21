// One refresh path for startup and polling: knowledge changes must not depend
// on whether a conversation or WhatsApp connection also changed.
const requests = new WeakMap();

export function syncWithBackend() {
  if (requests.has(this)) return requests.get(this);
  const email = this.data.user?.email || localStorage.getItem('flowpilot_user_email') || '';
  if (this.kbLoadState !== 'ready') this.kbLoadState = 'loading';
  this.renderKnowledgeBase();
  const request = (async () => {
    try {
      const baseUrl = (typeof window !== 'undefined' && window.location?.origin) ? window.location.origin : 'http://127.0.0.1:3000';
      const endpoint = email ? `${baseUrl}/api/data?email=${encodeURIComponent(email)}` : `${baseUrl}/api/data`;
      const response = await fetch(endpoint, {
        cache: 'no-store', signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) throw new Error(`Data request failed (${response.status})`);
      const data = await response.json();
      if (!data?.business || !Array.isArray(data.knowledgeBase)) throw new Error('Incomplete dashboard data');
      // Ignore a response belonging to a session that has since changed.
      if ((this.data.user?.email || '') !== email) return;
      const changed = JSON.stringify(this.data) !== JSON.stringify(data);
      this.data = data;
      this.kbLoadState = 'ready';
      this.saveDataLocally();
      if (this.currentView === 'dashboard' && changed) this.renderAll();
    } catch (error) {
      this.kbLoadState = 'error';
      console.warn('Dashboard refresh failed; keeping cached information.', error);
    } finally {
      requests.delete(this);
      this.renderKnowledgeBase();
    }
  })();
  requests.set(this, request);
  return request;
}
