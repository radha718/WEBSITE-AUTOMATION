import assert from 'node:assert/strict';
import { syncWithBackend } from '../src/dataSync.js';

globalThis.localStorage = { getItem: () => 'owner@example.com' };
const data = { business: { id: 'business' }, user: { email: 'owner@example.com' }, conversations: [], knowledgeBase: [], whatsapp: { status: 'not_connected' } };
const app = {
  data: structuredClone(data), currentView: 'dashboard', renders: 0,
  saveDataLocally() {}, renderAll() { this.renders++; }, renderKnowledgeBase() {}
};
let calls = 0;
globalThis.fetch = async () => { calls++; return new Response('unavailable', { status: 503 }); };
await syncWithBackend.call(app);
assert.equal(app.kbLoadState, 'error');
assert.deepEqual(app.data.knowledgeBase, []);

const entry = { id: 'legacy', title: 'Hours', content: 'Open at 9', category: 'working_hours' };
globalThis.fetch = async () => { calls++; return Response.json({ ...data, knowledgeBase: [entry] }); };
await syncWithBackend.call(app);
assert.equal(app.kbLoadState, 'ready');
assert.equal(app.data.knowledgeBase[0].id, 'legacy');
assert.equal(app.renders, 1, 'KB-only updates must render without conversation changes');

globalThis.fetch = async () => Response.json({ ...data, knowledgeBase: [{ ...entry, content: 'Open at 10' }] });
await syncWithBackend.call(app);
assert.equal(app.data.knowledgeBase[0].content, 'Open at 10');
assert.equal(app.renders, 2);

globalThis.fetch = async () => { throw new TypeError('Offline'); };
await syncWithBackend.call(app);
assert.equal(app.data.knowledgeBase.length, 1, 'Offline failures must retain cache');

let resolve;
globalThis.fetch = () => { calls++; return new Promise(done => { resolve = done; }); };
const before = calls;
const first = syncWithBackend.call(app);
const second = syncWithBackend.call(app);
assert.equal(first, second, 'Concurrent refreshes must share a request');
resolve(Response.json(data));
await first;
assert.equal(calls, before + 1);
assert.equal(app.data.knowledgeBase.length, 0, 'Successful deletion must be reflected');
console.log('Data sync tests passed: initial failure recovery, KB-only changes, edits, deletions, cached data, overlapping requests.');
