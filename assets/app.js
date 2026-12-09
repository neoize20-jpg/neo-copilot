'use strict';
(function () {
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const LS_SET = 'neoCopilot.settings.v1';
const LS_HIST = 'neoCopilot.sessions.v1';
const OPENAI = 'https://api.openai.com/v1';
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta';
const LANGS = { ko: '한국어', en: 'English', ja: '日本語', zh: '中文', es: 'Español', fr: 'Français', de: 'Deutsch', vi: 'Tiếng Việt' };
const LANG_EN = { ko: 'Korean', en: 'English', ja: 'Japanese', zh: 'Chinese', es: 'Spanish', fr: 'French', de: 'German', vi: 'Vietnamese' };
const SPEECH_LOCALE = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zh: 'zh-CN', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', vi: 'vi-VN' };
const DEFAULTS = { provider: 'openai', openaiKey: '', geminiKey: '', openaiModel: 'gpt-4o-mini', sttModel: 'gpt-4o-mini-transcribe', geminiModel: 'gemini-2.5-flash', srcLang: 'ko', myLang: 'ko', targetLang: 'en', translate: true, autoSuggest: true, autoSummary: true, mode: 'consult', knowledge: '', goal: '', segSec: 4, noticeHidden: false };
// Common Whisper hallucinations on near-silent audio
const HALLU = ['시청해 주셔서 감사합니다', '시청해주셔서 감사합니다', '구독과 좋아요', '구독 좋아요', 'MBC 뉴스', '자막 제공', '자막 by', 'Thanks for watching', 'Thank you for watching'];

let S = loadSettings();
let session = newSession();
const sources = { mic: null, display: null };
let overlayWin = null;
let demoTimers = [];
let demoRunning = false;
let summaryTimer = null;
let lastSummaryCount = 0;
let suggestDebounce = null;
const busy = { summary: false, suggest: false };
let persistTimer = null;

function loadSettings() { try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(LS_SET) || '{}')); } catch (e) { return Object.assign({}, DEFAULTS); } }
function saveSettings() { try { localStorage.setItem(LS_SET, JSON.stringify(S)); } catch (e) {} }
function apiKey() { return String(S.provider === 'gemini' ? S.geminiKey : S.openaiKey).trim(); }
function hasKey() { return !!apiKey(); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function hms(t) { const d = new Date(t); const p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); }
function whoLabel(w) { return w === 'me' ? '나' : '상대방'; }
function toast(msg, kind) { const el = $('#toast'); el.textContent = msg; el.className = 'toast show ' + (kind || ''); clearTimeout(toast.t); toast.t = setTimeout(() => { el.className = 'toast'; }, 4200); }
function newSession() { return { id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: '', startedAt: Date.now(), mode: S.mode, items: [], summary: null, suggest: null, demo: false }; }
function arr(x) { return Array.isArray(x) ? x.map(v => typeof v === 'string' ? v : (v && (v.text || v.item || v.content)) || '').map(s => String(s).trim()).filter(Boolean) : []; }

/* ================= AI providers ================= */
async function readError(res) {
  let msg = res.status + ' ' + (res.statusText || '');
  try { const j = await res.json(); if (j && j.error) msg = j.error.message || j.error.status || msg; } catch (e) {}
  if (res.status === 401 || res.status === 403) msg = '키가 올바르지 않거나 권한이 없습니다 (' + msg + ')';
  if (res.status === 429) msg = '요청 한도 초과 또는 크레딧 부족 (' + msg + ')';
  return msg;
}
function geminiText(j) {
  const c = j && j.candidates && j.candidates[0];
  if (!c || !c.content || !c.content.parts) return '';
  return c.content.parts.map(p => p.text || '').join('');
}
async function geminiGenerate(body) {
  const res = await fetch(GEMINI + '/models/' + encodeURIComponent(S.geminiModel.trim()) + ':generateContent', {
    method: 'POST', headers: { 'x-goog-api-key': apiKey(), 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(await readError(res));
  return geminiText(await res.json());
}
async function llm(system, user, json) {
  if (!hasKey()) throw new Error('API 키가 없습니다');
  if (S.provider === 'openai') {
    const body = { model: S.openaiModel.trim(), temperature: 0.3, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] };
    if (json) body.response_format = { type: 'json_object' };
    const res = await fetch(OPENAI + '/chat/completions', {
      method: 'POST', headers: { 'Authorization': 'Bearer ' + apiKey(), 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(await readError(res));
    const j = await res.json();
    return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
  }
  const gc = { temperature: 0.3 };
  if (json) gc.responseMimeType = 'application/json';
  return geminiGenerate({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: gc });
}
function parseJSON(s) {
  let t = String(s || '').trim().replace(new RegExp('^\\x60{3}(?:json)?\\s*|\\s*\\x60{3}$', 'g'), '');
  try { return JSON.parse(t); } catch (e) { const m = t.match(/\{[\s\S]*\}/); if (m) return JSON.parse(m[0]); throw new Error('AI 응답을 해석하지 못했어요'); }
}
function blobToBase64(blob) {
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
}
async function transcribe(blob) {
  if (S.provider === 'openai') {
    const type = blob.type || 'audio/webm';
    const ext = type.indexOf('ogg') >= 0 ? 'ogg' : (type.indexOf('mp4') >= 0 ? 'mp4' : 'webm');
    const fd = new FormData();
    fd.append('file', blob, 'segment.' + ext);
    fd.append('model', S.sttModel);
    if (S.srcLang !== 'auto') fd.append('language', S.srcLang);
    fd.append('response_format', 'json');
    const res = await fetch(OPENAI + '/audio/transcriptions', { method: 'POST', headers: { 'Authorization': 'Bearer ' + apiKey() }, body: fd });
    if (!res.ok) throw new Error(await readError(res));
    const j = await res.json();
    return j.text || '';
  }
  const data = await blobToBase64(blob);
  const mime = (blob.type || 'audio/webm').split(';')[0];
  const hint = S.srcLang === 'auto' ? '' : ' The speech is most likely in ' + LANG_EN[S.srcLang] + '.';
  const out = await geminiGenerate({
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType: mime, data: data } }, { text: 'Transcribe this audio clip verbatim.' + hint + ' Output only the spoken words, with no labels, timestamps or commentary. If there is no intelligible speech, output an empty string.' }] }],
    generationConfig: { temperature: 0 }
  });
  return out.replace(/^["“]|["”]$/g, '').trim();
}
async function testKey() {
  if (!hasKey()) throw new Error('키를 먼저 입력하세요');
  let res;
  if (S.provider === 'openai') res = await fetch(OPENAI + '/models', { headers: { 'Authorization': 'Bearer ' + apiKey() } });
  else res = await fetch(GEMINI + '/models?pageSize=50', { headers: { 'x-goog-api-key': apiKey() } });
  if (!res.ok) throw new Error(await readError(res));
  const j = await res.json();
  const ids = S.provider === 'openai' ? (j.data || []).map(m => m.id) : (j.models || []).map(m => String(m.name).replace('models/', ''));
  const model = S.provider === 'openai' ? S.openaiModel.trim() : S.geminiModel.trim();
  return ids.length && ids.indexOf(model) < 0 ? '연결됨 (단, 모델 ' + model + '을(를) 목록에서 찾지 못했어요)' : '연결됨';
}

/* ================= Transcript ================= */
function addItem(who, text, t) {
  text = String(text || '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  if (text.length < 40 && HALLU.some(h => text.indexOf(h) >= 0)) return null;
  if (session.viewOnly) { session = newSession(); }
  const it = { id: 'u' + Math.random().toString(36).slice(2, 10), who: who, text: text, t: t || Date.now(), tr: null, trLang: null, fresh: true };
  session.items.push(it);
  session.items.sort((a, b) => a.t - b.t);
  if (!session.title) session.title = text.slice(0, 34);
  renderTranscript(); renderOverlay(); persist();
  onUtterance(it);
  return it;
}
function onUtterance(it) {
  if (session.demo) return;
  if (S.translate && hasKey() && S.targetLang !== S.srcLang) translateItem(it);
  if (S.autoSuggest && hasKey() && (it.who === 'them' || !sources.display)) {
    clearTimeout(suggestDebounce);
    suggestDebounce = setTimeout(() => suggest(false), 1800);
  }
}
async function translateItem(it) {
  it.tr = '…'; renderTranscript();
  const target = S.targetLang;
  try {
    const out = await llm('You are a professional interpreter. Translate the user message into ' + LANG_EN[target] + '. Output only the translation, without quotes or notes. If it is already in ' + LANG_EN[target] + ', return it unchanged.', it.text, false);
    it.tr = out.trim(); it.trLang = target;
  } catch (e) { it.tr = null; toast('번역 실패: ' + e.message, 'err'); }
  renderTranscript(); renderOverlay(); persist();
}
function transcriptText(limit) {
  const items = limit ? session.items.slice(-limit) : session.items;
  return items.map(i => '[' + hms(i.t) + '] ' + whoLabel(i.who) + ': ' + i.text).join('\n');
}
function uttHTML(i, compact) {
  return '<div class="utt ' + i.who + (i.fresh && !compact ? ' fresh' : '') + '"><div class="meta"><b>' + whoLabel(i.who) + '</b><span>' + hms(i.t) + '</span></div>' + esc(i.text) +
    (i.tr ? '<div class="tr">' + esc(i.tr) + '</div>' : '') + '</div>';
}
function renderTranscript() {
  const box = $('#transcript');
  if (!session.items.length) {
    box.innerHTML = '<div class="empty">' + (hasKey()
      ? '<b>마이크</b>나 <b>회의 오디오</b>를 켜면 대화가 여기에 실시간으로 표시됩니다.'
      : 'API 키가 아직 없어요.<br><b>▶ 데모 보기</b>로 화면을 미리 보거나, <b>설정</b>에서 OpenAI·Gemini 키를 넣어 주세요.<br><span class="faint">키 없이 마이크를 켜면 브라우저 음성 인식으로 내 목소리만 전사합니다.</span>') + '</div>';
    return;
  }
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  box.innerHTML = session.items.map(i => uttHTML(i)).join('');
  session.items.forEach(i => { i.fresh = false; });
  if (nearBottom) box.scrollTop = box.scrollHeight;
}
function setInterim(t) { $('#interim').textContent = t ? '… ' + t : ''; }

/* ================= Summary ================= */
async function summarize(manual) {
  if (session.demo) { if (manual) toast('데모에서는 미리 준비된 요약이 표시돼요'); return; }
  if (!hasKey()) { if (manual) toast('요약은 API 키가 필요해요. 설정에서 키를 넣거나 데모로 미리 보세요.'); return; }
  if (!session.items.length) { if (manual) toast('아직 대화 내용이 없어요'); return; }
  if (busy.summary) return;
  busy.summary = true; renderSummary();
  const sys = 'You take notes for a live ' + (session.mode === 'consult' ? 'customer consultation' : 'meeting') + '. "나" is the user and "상대방" is the other party. Write in ' + LANG_EN[S.myLang] + '. Be concise and factual and never invent facts. Return JSON: {"key":[string],"decisions":[string],"todos":[string]} with at most 6 short items each (key = key points, decisions = decisions or agreements, todos = action items with owner if known). Use empty arrays when nothing applies.';
  try {
    const j = parseJSON(await llm(sys, transcriptText(200), true));
    session.summary = { key: arr(j.key), decisions: arr(j.decisions), todos: arr(j.todos), at: Date.now() };
    lastSummaryCount = session.items.length; persist();
  } catch (e) { toast('요약 실패: ' + e.message, 'err'); }
  busy.summary = false; renderSummary();
}
function listHTML(title, items) {
  return '<div class="group"><h4>' + title + '</h4>' + (items && items.length ? '<ul class="sum-list">' + items.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<div class="faint">없음</div>') + '</div>';
}
function renderSummary() {
  const s = session.summary;
  $('#sumTime').textContent = busy.summary ? '요약하는 중…' : (s ? hms(s.at) + ' 기준 요약' + (S.autoSummary && !session.demo ? ' · 45초마다 자동 갱신' : '') : '아직 요약이 없어요');
  $('#summary').innerHTML = busy.summary && !s ? '<div class="loading">요약하는 중</div>' :
    (s ? listHTML('핵심', s.key) + listHTML('결정사항', s.decisions) + listHTML('할 일', s.todos)
       : '<div class="empty">대화가 쌓이면 핵심, 결정사항, 할 일을 정리해 드려요.' + (hasKey() ? '' : '<br><span class="faint">요약에는 API 키가 필요합니다.</span>') + '</div>');
}

/* ================= Copilot ================= */
async function suggest(manual) {
  if (session.demo) { if (manual) toast('데모에서는 미리 준비된 추천이 표시돼요'); return; }
  if (!hasKey()) { if (manual) toast('답변 추천은 API 키가 필요해요. 데모로 미리 볼 수 있어요.'); return; }
  if (!session.items.length) { if (manual) toast('아직 대화 내용이 없어요'); return; }
  if (busy.suggest) return;
  busy.suggest = true; renderSuggest();
  const consult = session.mode === 'consult';
  let sys = 'You are a real-time ' + (consult ? 'consultation assistant helping a counselor or sales representative ("나") talk with a customer ("상대방")' : 'meeting copilot helping the user ("나") in a meeting with others ("상대방")') +
    '. Based on the latest conversation, help "나" respond well right now. Write all output in ' + LANG_EN[S.myLang] + '. Replies must be natural spoken sentences "나" can say immediately, 1-2 sentences each, responding to the most recent point. Use only facts from the reference material or the conversation; when information is missing, suggest asking or promising to check instead of inventing numbers, prices or policies.';
  if (consult) sys += ' Return JSON: {"replies":[3 strings],"questions":[up to 3 next questions to ask the customer],"checklist":[{"item":string,"done":boolean}],"tips":[up to 2 short cautions]}. The checklist lists the information to collect or steps toward the consultation goal; mark done=true for items already covered in the conversation and include the known value in parentheses.';
  else sys += ' Return JSON: {"replies":[3 strings],"questions":[up to 2 clarifying questions],"checklist":[],"tips":[up to 2 short points worth raising]}.';
  let user = '';
  if (consult && S.goal.trim()) user += '## 상담 목표\n' + S.goal.trim().slice(0, 1000) + '\n\n';
  if (S.knowledge.trim()) user += '## 참고 자료\n' + S.knowledge.trim().slice(0, 12000) + '\n\n';
  user += '## 최근 대화\n' + transcriptText(40);
  try {
    const j = parseJSON(await llm(sys, user, true));
    const cl = Array.isArray(j.checklist) ? j.checklist.map(c => typeof c === 'string' ? { item: c, done: false } : { item: String((c && (c.item || c.text)) || ''), done: !!(c && c.done) }).filter(c => c.item) : [];
    session.suggest = { replies: arr(j.replies), questions: arr(j.questions), checklist: cl, tips: arr(j.tips), at: Date.now() };
    persist();
  } catch (e) { toast('답변 추천 실패: ' + e.message, 'err'); }
  busy.suggest = false; renderSuggest(); renderOverlay();
}
function suggestHTML(sg, compact) {
  const consult = session.mode === 'consult';
  let h = '';
  if (sg.tips && sg.tips.length && !compact) h += '<div class="group">' + sg.tips.map(t => '<div class="tip">' + esc(t) + '</div>').join('') + '</div>';
  h += '<div class="group"><h4><span>추천 답변</span><span>클릭하면 복사</span></h4>' + (sg.replies || []).slice(0, compact ? 2 : 5).map(r => '<button class="sg reply" data-copy="' + esc(r) + '">' + esc(r) + '</button>').join('') + '</div>';
  if (sg.questions && sg.questions.length) h += '<div class="group"><h4>' + (consult ? '다음에 물어볼 질문' : '확인해 볼 질문') + '</h4>' + sg.questions.slice(0, compact ? 1 : 5).map(r => '<button class="sg" data-copy="' + esc(r) + '">' + esc(r) + '</button>').join('') + '</div>';
  if (!compact && sg.checklist && sg.checklist.length) h += '<div class="group"><h4>상담 체크리스트</h4>' + sg.checklist.map(c => '<div class="check' + (c.done ? ' done' : '') + '"><i>' + (c.done ? '✓' : '') + '</i><span>' + esc(c.item) + '</span></div>').join('') + '</div>';
  return h;
}
function renderSuggest() {
  const sg = session.suggest;
  let h = busy.suggest ? '<div class="loading">대화를 읽고 답변을 고르는 중</div>' : '';
  if (sg) h += suggestHTML(sg, false) + '<div class="faint">' + hms(sg.at) + ' 기준</div>';
  else if (!busy.suggest) h += '<div class="empty">' + (session.mode === 'consult'
    ? '상대방이 말하면 <b>추천 답변</b>, <b>다음 질문</b>, <b>체크리스트</b>를 제안해요.<br><span class="faint">‘상담 설정’ 탭에 목표와 참고 자료를 넣으면 더 정확해집니다.</span>'
    : '상대방이 말하면 바로 쓸 수 있는 <b>답변 후보</b>를 제안해요.') + (hasKey() ? '' : '<br><span class="faint">답변 추천에는 API 키가 필요합니다.</span>') + '</div>';
  $('#suggest').innerHTML = h;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-copy]');
  if (!b) return;
  const text = b.getAttribute('data-copy');
  (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('복사했어요'), () => toast('복사하지 못했어요'));
});

/* ================= Audio capture ================= */
function pickMime() {
  if (!window.MediaRecorder) return '';
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find(m => MediaRecorder.isTypeSupported(m)) || '';
}
// Records the stream in self-contained N-second files (stop/restart) so every segment is a valid audio file.
class Segmenter {
  constructor(stream, who) {
    this.stream = stream; this.who = who; this.on = true; this.mime = pickMime(); this.voiced = 0;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = this.ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
      this.an = this.ctx.createAnalyser(); this.an.fftSize = 1024; src.connect(this.an);
      this.buf = new Float32Array(this.an.fftSize);
      this.meter = setInterval(() => {
        this.an.getFloatTimeDomainData(this.buf);
        let s = 0; for (let k = 0; k < this.buf.length; k++) s += this.buf[k] * this.buf[k];
        const rms = Math.sqrt(s / this.buf.length);
        if (rms > 0.012) this.voiced++;
        setLevel(this.who, Math.min(1, rms * 8));
      }, 100);
    } catch (e) { this.voiced = 999; }
    this.next();
  }
  next() {
    if (!this.on) return;
    const tracks = this.stream.getAudioTracks().filter(t => t.readyState === 'live');
    if (!tracks.length) { stopSource(this.who === 'me' ? 'mic' : 'display'); return; }
    const rec = new MediaRecorder(new MediaStream(tracks), this.mime ? { mimeType: this.mime } : undefined);
    const chunks = []; const t0 = Date.now();
    if (this.meter) this.voiced = 0;
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const voiced = this.voiced;
      if (this.on) this.next();
      if (voiced >= 3 && chunks.length) sendSegment(new Blob(chunks, { type: rec.mimeType || this.mime || 'audio/webm' }), this.who, t0);
    };
    rec.start();
    this.rec = rec;
    this.timer = setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, Math.max(3, Math.min(10, +S.segSec || 4)) * 1000);
  }
  stop() {
    this.on = false; clearTimeout(this.timer); clearInterval(this.meter);
    if (this.rec && this.rec.state !== 'inactive') this.rec.stop();
    if (this.ctx) this.ctx.close().catch(() => {});
    setLevel(this.who, 0);
  }
}
let pendingSTT = 0;
function sendSegment(blob, who, t0) {
  if (blob.size < 1500) return;
  pendingSTT++; updateUI();
  transcribe(blob).then(text => { addItem(who, text, t0); }).catch(e => { toast('전사 실패: ' + e.message, 'err'); })
    .finally(() => { pendingSTT--; updateUI(); });
}
function setLevel(who, v) { const b = who === 'me' ? $('#btnMic') : $('#btnTab'); if (b) b.style.setProperty('--lvl', v.toFixed(2)); }

function startWebSpeech() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('이 브라우저는 내장 음성 인식을 지원하지 않아요. Chrome·Edge를 쓰거나 API 키를 설정해 주세요.', 'err'); return false; }
  const r = new SR();
  r.lang = SPEECH_LOCALE[S.srcLang] || 'ko-KR';
  r.continuous = true; r.interimResults = true;
  r.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      if (res.isFinal) addItem('me', res[0].transcript); else interim += res[0].transcript;
    }
    setInterim(interim);
  };
  r.onerror = e => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { toast('마이크 권한이 거부됐어요', 'err'); stopSource('mic'); }
  };
  r.onend = () => { setInterim(''); if (sources.mic && sources.mic.sr === r) { try { r.start(); } catch (e) {} } };
  sources.mic = { sr: r };
  try { r.start(); } catch (e) { sources.mic = null; toast('음성 인식을 시작하지 못했어요', 'err'); return false; }
  return true;
}
function leaveDemoOrView() {
  if (demoRunning) stopDemo();
  if (session.demo || session.viewOnly) { session = newSession(); renderAll(); }
}
async function toggleMic() {
  if (sources.mic) { stopSource('mic'); return; }
  leaveDemoOrView();
  if (hasKey()) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { toast('이 브라우저는 마이크 녹음을 지원하지 않아요', 'err'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      sources.mic = { stream: stream, seg: new Segmenter(stream, 'me') };
    } catch (e) { toast('마이크를 사용할 수 없어요: ' + (e.message || e.name), 'err'); return; }
  } else {
    if (!startWebSpeech()) return;
    toast('API 키가 없어 브라우저 음성 인식으로 내 목소리만 전사합니다');
  }
  started();
}
async function toggleDisplay() {
  if (sources.display) { stopSource('display'); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { toast('이 브라우저는 회의 오디오 캡처를 지원하지 않아요 (Chrome·Edge 데스크톱 권장)', 'err'); return; }
  if (!hasKey()) { toast('회의 오디오 전사에는 API 키가 필요해요. 설정에서 키를 넣어 주세요.', 'err'); openModal('settingsModal'); return; }
  leaveDemoOrView();
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, systemAudio: 'include', selfBrowserSurface: 'exclude', surfaceSwitching: 'include' });
  } catch (e) { if (e.name !== 'NotAllowedError') toast('공유를 시작하지 못했어요: ' + e.message, 'err'); return; }
  if (!stream.getAudioTracks().length) {
    stream.getTracks().forEach(t => t.stop());
    toast('오디오가 공유되지 않았어요. ‘탭 오디오도 공유’ 또는 ‘시스템 오디오도 공유’를 켜 주세요.', 'err');
    openModal('audioModal'); return;
  }
  stream.getTracks().forEach(t => { t.addEventListener('ended', () => { if (sources.display && sources.display.stream === stream) stopSource('display'); }); });
  sources.display = { stream: stream, seg: new Segmenter(stream, 'them') };
  started();
}
function stopSource(kind) {
  const s = sources[kind]; if (!s) return;
  sources[kind] = null;
  if (s.seg) s.seg.stop();
  if (s.sr) { try { s.sr.stop(); } catch (e) {} setInterim(''); }
  if (s.stream) setTimeout(() => s.stream.getTracks().forEach(t => t.stop()), 200);
  if (!sources.mic && !sources.display) stopped();
  updateUI();
}
function started() {
  if (!summaryTimer) summaryTimer = setInterval(() => {
    if (S.autoSummary && hasKey() && !session.demo && session.items.length - lastSummaryCount >= 3) summarize(false);
  }, 45000);
  updateUI(); renderTranscript();
}
function stopped() {
  clearInterval(summaryTimer); summaryTimer = null;
  if (S.autoSummary && hasKey() && !session.demo && session.items.length && session.items.length !== lastSummaryCount) summarize(false);
  persist(true);
}
function stopAll() { stopSource('mic'); stopSource('display'); if (demoRunning) stopDemo(); }

/* ================= Demo ================= */
function runDemo() {
  stopAll();
  const D = window.NEO_DEMO;
  session = newSession(); session.demo = true; session.title = D.title; session.mode = 'consult';
  lastSummaryCount = 0; demoRunning = true;
  if (!S.goal.trim()) S.goal = D.goal;
  if (!S.knowledge.trim()) S.knowledge = D.knowledge;
  saveSettings(); bindValues();
  renderAll();
  let i = 0;
  const step = () => {
    if (!demoRunning) return;
    if (i >= D.lines.length) { demoRunning = false; persist(true); updateUI(); toast('데모가 끝났어요. ‘기록’에서 다시 보거나 내보낼 수 있어요.'); return; }
    const L = D.lines[i]; const idx = i;
    const it = addItem(L.who, L.text);
    demoTimers.push(setTimeout(() => { if (it) { it.tr = L.tr; it.trLang = 'en'; renderTranscript(); renderOverlay(); } }, 700));
    const snap = D.after[idx];
    if (snap) {
      if (snap.suggest) { busy.suggest = true; renderSuggest(); }
      demoTimers.push(setTimeout(() => {
        busy.suggest = false;
        if (snap.suggest) session.suggest = Object.assign({ at: Date.now() }, JSON.parse(JSON.stringify(snap.suggest)));
        if (snap.summary) session.summary = Object.assign({ at: Date.now() }, JSON.parse(JSON.stringify(snap.summary)));
        renderSuggest(); renderSummary(); renderOverlay(); persist();
      }, 1300));
    }
    i++;
    demoTimers.push(setTimeout(step, 2600));
  };
  step();
  updateUI();
}
function stopDemo() { demoRunning = false; demoTimers.forEach(clearTimeout); demoTimers = []; busy.suggest = false; renderSuggest(); updateUI(); }

/* ================= History ================= */
function loadHistory() { try { return JSON.parse(localStorage.getItem(LS_HIST) || '[]'); } catch (e) { return []; } }
function saveHistory(list) {
  try { localStorage.setItem(LS_HIST, JSON.stringify(list)); }
  catch (e) { toast('저장 공간이 부족해요. 오래된 기록을 삭제해 주세요.', 'err'); }
}
function persist(now) {
  if (session.viewOnly || !session.items.length) return;
  clearTimeout(persistTimer);
  const go = () => {
    const list = loadHistory().filter(s => s.id !== session.id);
    const copy = JSON.parse(JSON.stringify(session)); delete copy.viewOnly;
    copy.items.forEach(i => { delete i.fresh; });
    copy.endedAt = Date.now();
    list.unshift(copy);
    saveHistory(list.slice(0, 200));
  };
  if (now) go(); else persistTimer = setTimeout(go, 600);
}
function fmtDate(t) { return new Date(t).toLocaleString('ko-KR', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }); }
function toMarkdown(s) {
  const out = ['# ' + (s.title || '세션'), '', '- 일시: ' + fmtDate(s.startedAt), '- 모드: ' + (s.mode === 'consult' ? '상담 어시스트' : '회의 코파일럿'), '- 발화 수: ' + s.items.length, ''];
  if (s.summary) {
    out.push('## 요약', '', '### 핵심'); (s.summary.key || []).forEach(x => out.push('- ' + x));
    out.push('', '### 결정사항'); (s.summary.decisions || []).forEach(x => out.push('- ' + x));
    out.push('', '### 할 일'); (s.summary.todos || []).forEach(x => out.push('- [ ] ' + x));
    out.push('');
  }
  out.push('## 대화 기록', '');
  s.items.forEach(i => { out.push('**[' + hms(i.t) + '] ' + whoLabel(i.who) + '**: ' + i.text); if (i.tr) out.push('> ' + i.tr); out.push(''); });
  return out.join('\n');
}
function toText(s) {
  const out = [(s.title || '세션'), fmtDate(s.startedAt), ''];
  if (s.summary) {
    out.push('[핵심]'); (s.summary.key || []).forEach(x => out.push('- ' + x));
    out.push('[결정사항]'); (s.summary.decisions || []).forEach(x => out.push('- ' + x));
    out.push('[할 일]'); (s.summary.todos || []).forEach(x => out.push('- ' + x));
    out.push('');
  }
  out.push('[대화 기록]');
  s.items.forEach(i => { out.push('[' + hms(i.t) + '] ' + whoLabel(i.who) + ': ' + i.text); if (i.tr) out.push('    → ' + i.tr); });
  return out.join('\n');
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function fileBase(s) { const d = new Date(s.startedAt); const p = n => String(n).padStart(2, '0'); return 'neo-copilot_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '_' + p(d.getHours()) + p(d.getMinutes()); }
function renderHistory() {
  const list = loadHistory();
  $('#historyList').innerHTML = list.length ? list.map(s => '<div class="hist-item" data-id="' + esc(s.id) + '"><div><div class="t">' + esc(s.title || '제목 없음') + (s.demo ? ' <span class="pill">데모</span>' : '') + '</div><div class="d">' + fmtDate(s.startedAt) + ' · 발화 ' + s.items.length + '개 · ' + (s.mode === 'consult' ? '상담' : '회의') + '</div></div>' +
    '<div class="acts"><button class="btn small ghost" data-h="view">보기</button><button class="btn small ghost" data-h="md">MD</button><button class="btn small ghost" data-h="txt">TXT</button><button class="btn small ghost danger" data-h="del">삭제</button></div></div>').join('')
    : '<div class="empty" style="padding:30px 0">저장된 기록이 없어요.</div>';
}
function onHistoryClick(e) {
  const b = e.target.closest('[data-h]'); if (!b) return;
  const id = b.closest('[data-id]').getAttribute('data-id');
  const list = loadHistory(); const s = list.find(x => x.id === id); if (!s) return;
  const act = b.getAttribute('data-h');
  if (act === 'md') download(fileBase(s) + '.md', toMarkdown(s), 'text/markdown');
  else if (act === 'txt') download(fileBase(s) + '.txt', toText(s), 'text/plain');
  else if (act === 'del') { if (confirm('이 기록을 삭제할까요?')) { saveHistory(list.filter(x => x.id !== id)); if (session.id === id) { session = newSession(); renderAll(); } renderHistory(); } }
  else if (act === 'view') { stopAll(); session = Object.assign(JSON.parse(JSON.stringify(s)), { viewOnly: true }); renderAll(); closeModals(); toast('저장된 기록을 보고 있어요. 마이크를 켜면 새 세션이 시작됩니다.'); }
}

/* ================= Overlay (Document PiP / popup) ================= */
async function toggleOverlay() {
  if (overlayWin && !overlayWin.closed) { overlayWin.close(); overlayWin = null; updateUI(); return; }
  let w = null;
  if ('documentPictureInPicture' in window) {
    try { w = await window.documentPictureInPicture.requestWindow({ width: 380, height: 520 }); } catch (e) { w = null; }
  }
  if (!w) {
    w = window.open('', 'neoCopilotOverlay', 'popup=yes,width=380,height=540');
    if (!w) { toast('팝업이 차단됐어요. 주소창에서 팝업을 허용해 주세요.', 'err'); return; }
    w.document.open(); w.document.write('<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>NEO Copilot · 오버레이</title></head><body></body></html>'); w.document.close();
  }
  const d = w.document;
  d.documentElement.setAttribute('data-theme', document.documentElement.getAttribute('data-theme'));
  Array.from(document.styleSheets).forEach(ss => {
    try { const st = d.createElement('style'); st.textContent = Array.from(ss.cssRules).map(r => r.cssText).join('\n'); d.head.appendChild(st); }
    catch (e) { if (ss.href) { const l = d.createElement('link'); l.rel = 'stylesheet'; l.href = ss.href; d.head.appendChild(l); } }
  });
  d.body.className = 'overlay-body';
  d.body.innerHTML = '<div class="ov"><div class="ov-head"><b>NEO Copilot</b><span id="ovStatus"></span></div><div class="ov-scroll" id="ovBody"></div></div>';
  d.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-copy]'); if (!b) return;
    const t = b.getAttribute('data-copy');
    (w.navigator.clipboard || navigator.clipboard).writeText(t).then(() => { b.style.borderColor = 'var(--ok)'; }, () => {});
  });
  w.addEventListener('pagehide', () => { if (overlayWin === w) { overlayWin = null; updateUI(); } });
  overlayWin = w; renderOverlay(); updateUI();
}
function renderOverlay() {
  if (!overlayWin || overlayWin.closed) return;
  const d = overlayWin.document; const body = d.getElementById('ovBody'); if (!body) return;
  const st = d.getElementById('ovStatus'); if (st) st.textContent = statusText();
  let h = '<div class="ov-sec">최근 대화</div>' + (session.items.length ? session.items.slice(-4).map(i => uttHTML(i, true)).join('') : '<div class="faint">아직 대화가 없어요</div>');
  if (session.suggest) h += '<div class="ov-sec">추천</div>' + suggestHTML(session.suggest, true);
  body.innerHTML = h; body.scrollTop = body.scrollHeight;
}
document.addEventListener('themechange', e => { if (overlayWin && !overlayWin.closed) overlayWin.document.documentElement.setAttribute('data-theme', e.detail); });

/* ================= UI wiring ================= */
function statusText() {
  if (demoRunning) return '데모 재생 중';
  if (session.viewOnly) return '기록 보기';
  const on = [];
  if (sources.mic) on.push(sources.mic.sr ? '마이크(브라우저 인식)' : '마이크');
  if (sources.display) on.push('회의 오디오');
  if (on.length) return '듣는 중 · ' + on.join(' + ') + (pendingSTT ? ' · 전사 ' + pendingSTT + '건 처리 중' : '');
  return pendingSTT ? '전사 처리 중' : '대기 중';
}
function updateUI() {
  const live = !!(sources.mic || sources.display || demoRunning);
  const sp = $('#statusPill'); sp.textContent = statusText(); sp.classList.toggle('live', live);
  $('#keyPill').textContent = hasKey() ? (S.provider === 'openai' ? 'OpenAI' : 'Gemini') + ' 키 사용' : 'API 키 없음 · 데모/브라우저 인식만';
  $('#btnMic').classList.toggle('on', !!sources.mic);
  $('#btnTab').classList.toggle('on', !!sources.display);
  $('#btnStop').disabled = !live;
  $('#btnDemo').textContent = demoRunning ? '데모 재생 중…' : '▶ 데모 보기';
  $('#btnOverlay').textContent = overlayWin && !overlayWin.closed ? '오버레이 닫기' : '오버레이';
  $$('#modeSeg button').forEach(b => b.classList.toggle('active', b.getAttribute('data-mode') === session.mode));
  $$('[data-provider]').forEach(el => el.classList.toggle('hidden', el.getAttribute('data-provider') !== S.provider));
  $('#kbCount').textContent = '(현재 ' + S.knowledge.length.toLocaleString() + '자)';
  $('#notice').classList.toggle('hidden', !!S.noticeHidden);
  const st = overlayWin && !overlayWin.closed && overlayWin.document.getElementById('ovStatus'); if (st) st.textContent = statusText();
}
function renderAll() { renderTranscript(); renderSummary(); renderSuggest(); renderOverlay(); updateUI(); }
function fillLangSelects() {
  $$('.lang-select').forEach(sel => {
    let h = sel.getAttribute('data-auto') ? '<option value="auto">자동 감지</option>' : '';
    Object.keys(LANGS).forEach(k => { h += '<option value="' + k + '">' + LANGS[k] + '</option>'; });
    sel.innerHTML = h;
  });
}
function bindValues() {
  $$('[data-set]').forEach(el => {
    const k = el.getAttribute('data-set');
    if (el.type === 'checkbox') el.checked = !!S[k]; else el.value = S[k] == null ? '' : S[k];
  });
}
function onSettingInput(e) {
  const el = e.target; const k = el.getAttribute && el.getAttribute('data-set'); if (!k) return;
  let v = el.type === 'checkbox' ? el.checked : el.value;
  if (el.type === 'number') v = Math.max(3, Math.min(10, parseInt(v, 10) || 4));
  S[k] = v; saveSettings();
  if (k === 'provider' || k === 'openaiKey' || k === 'geminiKey') { $('#keyStatus').textContent = ''; $('#keyStatus').className = 'key-status'; renderAll(); }
  else updateUI();
}
function openModal(id) { closeModals(); $('#' + id).classList.add('open'); if (id === 'historyModal') renderHistory(); }
function closeModals() { $$('.modal.open').forEach(m => m.classList.remove('open')); }
function setTab(name) {
  $$('.tab').forEach(t => t.classList.toggle('active', t.getAttribute('data-tab') === name));
  $$('[data-pane]').forEach(p => p.classList.toggle('hidden', p.getAttribute('data-pane') !== name));
}

function init() {
  fillLangSelects(); bindValues();
  document.addEventListener('input', onSettingInput);
  document.addEventListener('change', onSettingInput);
  $('#btnMic').onclick = toggleMic;
  $('#btnTab').onclick = toggleDisplay;
  $('#btnStop').onclick = stopAll;
  $('#btnDemo').onclick = () => { if (!demoRunning) { runDemo(); setTab('copilot'); } };
  $('#btnNew').onclick = () => { stopAll(); persist(true); session = newSession(); lastSummaryCount = 0; renderAll(); toast('새 세션을 시작했어요'); };
  $('#btnSuggest').onclick = () => suggest(true);
  $('#btnSummary').onclick = () => summarize(true);
  $('#btnSettings').onclick = () => openModal('settingsModal');
  $('#btnHistory').onclick = () => openModal('historyModal');
  $('#btnAudioHelp').onclick = () => openModal('audioModal');
  $('#btnOverlay').onclick = toggleOverlay;
  $('#noticeClose').onclick = () => { S.noticeHidden = true; saveSettings(); updateUI(); };
  $('#historyList').onclick = onHistoryClick;
  $('#btnClearHistory').onclick = () => { if (confirm('저장된 기록을 모두 삭제할까요? 되돌릴 수 없습니다.')) { saveHistory([]); renderHistory(); toast('기록을 모두 삭제했어요'); } };
  $('#btnClearKeys').onclick = () => { S.openaiKey = ''; S.geminiKey = ''; saveSettings(); bindValues(); renderAll(); toast('API 키를 삭제했어요'); };
  $('#btnTestKey').onclick = async () => {
    const ks = $('#keyStatus'); ks.className = 'key-status'; ks.textContent = '확인 중…';
    try { ks.textContent = '✓ ' + await testKey(); ks.className = 'key-status ok'; }
    catch (e) { ks.textContent = '✕ ' + e.message; ks.className = 'key-status bad'; }
  };
  $('#btnSampleKb').onclick = () => { S.goal = window.NEO_DEMO.goal; S.knowledge = window.NEO_DEMO.knowledge; saveSettings(); bindValues(); updateUI(); };
  $('#btnClearKb').onclick = () => { S.goal = ''; S.knowledge = ''; saveSettings(); bindValues(); updateUI(); };
  $$('#modeSeg button').forEach(b => b.onclick = () => { S.mode = b.getAttribute('data-mode'); session.mode = S.mode; saveSettings(); renderSuggest(); updateUI(); });
  $$('.tab').forEach(t => t.onclick = () => setTab(t.getAttribute('data-tab')));
  $$('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) closeModals(); }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModals(); });
  window.addEventListener('beforeunload', () => persist(true));
  renderAll();
  if (location.hash === '#demo') runDemo();
}
init();
})();
