// Shared by the JavaScript runtime and TypeScript application mirror.
export function renderKnowledgeBase() {
  const all = this.data.knowledgeBase || [];
  const query = this.kbSearchQuery.trim().toLowerCase();
  const items = all.filter(item => `${item.title}\n${item.content}`.toLowerCase().includes(query));
  const container = this.findInLayout('kb-items-container');
  const empty = this.findInLayout('kb-empty-state');
  if (!container) return;
  const loading = this.kbLoadState === 'loading' || !this.kbLoadState;
  const failed = this.kbLoadState === 'error';
  const status = this.findInLayout('kb-load-status');
  if (status) {
    status.textContent = failed ? 'Could not refresh information. Showing saved information, if available. Retrying automatically…'
      : loading ? 'Loading business information…' : '';
  }
  empty?.classList.toggle('hidden', items.length > 0);
  if (!all.length && (loading || failed)) empty?.classList.add('hidden');
  if (empty) {
    empty.querySelector('p').textContent = all.length
      ? 'No information matches your search. Try another word or clear the search field.'
      : 'Your knowledge base is empty. Add business details or import a document to get started.';
    empty.querySelector('button').classList.toggle('hidden', all.length > 0);
  }
  container.innerHTML = items.map(item => `
    <li class="flex flex-col sm:flex-row sm:items-start gap-3 py-5 border-b border-slate-200 last:border-b-0">
      <div class="min-w-0 flex-1">
        <h4 class="font-semibold text-sm text-slate-900 break-words">${this.escapeHtml(item.title)}</h4>
        <p class="mt-1 text-sm text-slate-600 leading-relaxed break-words line-clamp-2">${this.escapeHtml(item.content.slice(0, 240))}${item.content.length > 240 ? '…' : ''}</p>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        <button type="button" data-kb-edit="${this.escapeHtml(item.id)}" aria-label="Edit ${this.escapeHtml(item.title)}" class="btn-secondary text-xs px-3 py-2">Edit</button>
        <button type="button" data-kb-delete="${this.escapeHtml(item.id)}" aria-label="Delete ${this.escapeHtml(item.title)}" class="text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg px-3 py-2">Delete</button>
      </div>
    </li>`).join('');
  container.querySelectorAll('[data-kb-edit]').forEach(button => button.addEventListener('click', () => this.openKbModal(button.dataset.kbEdit)));
  container.querySelectorAll('[data-kb-delete]').forEach(button => button.addEventListener('click', () => this.confirmDeleteKbItem(button.dataset.kbDelete)));
}

export function openKbModal(id = null, unusedCategory = null, mode = 'single') {
  const item = id ? this.data.knowledgeBase.find(entry => entry.id === id) : null;
  if (id && !item) return;
  const find = name => this.findInLayout(name);
  find('kb-item-id').value = item?.id || '';
  find('kb-title-input').value = item?.title || '';
  find('kb-content-input').value = item?.content || '';
  find('kb-import-title-input').value = '';
  find('kb-import-text-input').value = '';
  find('kb-form-error').textContent = '';
  find('kb-modal-title').textContent = item ? 'Edit Information' : mode === 'import' ? 'Import Document' : 'Add Information';
  this.setKbModalMode(item ? 'single' : mode);
  find('kb-modal-save-btn').textContent = mode === 'import' && !item ? 'Import' : 'Save';
  this.kbReturnFocus = document.activeElement;
  find('kb-item-modal').classList.remove('hidden');
  const modal = find('kb-item-modal');
  if (!modal.dataset.keyboardBound) {
    modal.dataset.keyboardBound = 'true';
    modal.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !find('kb-modal-save-btn').disabled) {
        this.closeModal('kb-item-modal');
        this.kbReturnFocus?.focus();
      }
      if (event.key === 'Tab') {
        const controls = [...modal.querySelectorAll('button, input, textarea')].filter(control => !control.disabled && control.getClientRects().length);
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
  }
  find(mode === 'import' && !item ? 'kb-import-title-input' : 'kb-title-input').focus();
}

export async function saveKbItemFromForm() {
  const find = name => this.findInLayout(name);
  const button = find('kb-modal-save-btn');
  if (button.disabled) return;
  const importing = find('kb-item-mode').value === 'import';
  const id = find('kb-item-id').value;
  const title = find(importing ? 'kb-import-title-input' : 'kb-title-input').value.trim();
  const content = find(importing ? 'kb-import-text-input' : 'kb-content-input').value.trim();
  const error = find('kb-form-error');
  error.textContent = '';
  if ((!importing && !title) || !content) {
    error.textContent = importing ? 'Paste document text before importing.' : 'Enter a title and information before saving.';
    find(!title && !importing ? 'kb-title-input' : importing ? 'kb-import-text-input' : 'kb-content-input').focus();
    return;
  }
  button.disabled = true;
  const original = button.textContent;
  button.textContent = importing ? 'Importing…' : 'Saving…';
  find('kb-item-form').setAttribute('aria-busy', 'true');
  try {
    // Omit category when editing so legacy metadata stays intact.
    const payload = importing ? { title: title || 'Imported Business Document', text: content }
      : { title, content, ...(!id ? { category: 'business_info' } : {}) };
    const response = await fetch(importing ? '/api/kb/document' : id ? `/api/kb/${encodeURIComponent(id)}` : '/api/kb', {
      method: !importing && id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'The server could not save your information. Please try again.');
    if (importing && Array.isArray(result.items)) this.data.knowledgeBase.unshift(...result.items);
    else if (result.item) {
      if (id) this.data.knowledgeBase = this.data.knowledgeBase.map(item => item.id === id ? result.item : item);
      else this.data.knowledgeBase.unshift(result.item);
    } else throw new Error('The server returned an incomplete response. Reload to check whether your information was saved.');
    this.saveDataLocally();
    this.kbSearchQuery = '';
    find('kb-search-input').value = '';
    this.renderKnowledgeBase();
    this.closeModal('kb-item-modal');
    this.kbReturnFocus?.focus();
    this.showToast(importing ? `Imported ${result.items.length} information ${result.items.length === 1 ? 'entry' : 'entries'}.` : 'Information saved.', 'success');
  } catch (failure) {
    error.textContent = failure instanceof TypeError ? 'Could not connect. Your text is still here. Check your connection and try again.' : failure.message;
  } finally {
    button.disabled = false;
    button.textContent = original;
    find('kb-item-form').setAttribute('aria-busy', 'false');
  }
}
