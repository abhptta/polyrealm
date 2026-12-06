'use strict';
/* exported onlineEnabled, onlineInit, openAuth, openLeaderboard, openFeedback, submitOnlineScore, onlineUser */
// ==========================================
// 9g. ACCOUNTS & LEADERBOARD (optional; hidden when config keys are empty)
// ==========================================
// Guest play stays fully offline. When SUPABASE_URL and SUPABASE_ANON_KEY are
// set, players can sign in with a magic link or a one-time email code (no
// passwords) and post Chronicle / Daily Realm scores. Pending scores queue on
// this device until the player is online and signed in.
const SCORE_QUEUE_KEY = () => APP_CONFIG.SAVE_KEY + '.scoreQueue';
let sb = null, onlineSession = null, onlineProfile = null;

const onlineEnabled = () => !!(APP_CONFIG.SUPABASE_URL && APP_CONFIG.SUPABASE_ANON_KEY);
const onlineUser = () => onlineProfile;

function scoreQueue() {
  try { const v = JSON.parse(localStorage.getItem(SCORE_QUEUE_KEY()) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
function saveScoreQueue(rows) {
  try { localStorage.setItem(SCORE_QUEUE_KEY(), JSON.stringify(rows.slice(-20))); } catch (e) { /* storage full */ }
}

async function loadVendor() {
  if (window.supabase) return window.supabase;
  await new Promise((res, rej) => {
    const el = document.createElement('script');
    el.src = 'vendor/supabase.js';
    el.onload = res;
    el.onerror = () => rej(new Error('supabase vendor'));
    document.head.appendChild(el);
  });
  return window.supabase;
}

function showOnlineButtons(on) {
  document.querySelectorAll('.online-only').forEach(el => { el.hidden = !on; });
}

async function onlineInit() {
  showOnlineButtons(false);
  if (!onlineEnabled()) return;
  try {
    const lib = await loadVendor();
    const create = (window.__supabaseCreateClient || lib.createClient);
    sb = create(APP_CONFIG.SUPABASE_URL, APP_CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    sb.auth.onAuthStateChange(async (_ev, sess) => { onlineSession = sess; await afterSession(); });
    const { data } = await sb.auth.getSession();
    onlineSession = data && data.session;
    await afterSession();
    showOnlineButtons(true);
    refreshAuthButton();
  } catch (e) {
    console.warn('Online features unavailable:', e && e.message);
    showOnlineButtons(false);
  }
}

async function afterSession() {
  onlineProfile = null;
  if (onlineSession && onlineSession.user) {
    const { data } = await sb.from('profiles').select('id, display_name').eq('id', onlineSession.user.id).maybeSingle();
    onlineProfile = data || null;
    if (!onlineProfile) openAuth('name');
    else await flushScoreQueue();
  }
  refreshAuthButton();
  if (typeof refreshLauncher === 'function') refreshLauncher();
}

function refreshAuthButton() {
  const label = document.getElementById('btn-launcher-auth-label');
  if (!label) return;
  if (onlineProfile) { label.setAttribute('data-i18n', 'launcher.signout'); label.textContent = t('launcher.signout'); }
  else { label.setAttribute('data-i18n', 'launcher.signin'); label.textContent = t('launcher.signin'); }
}

function openSheet(id, on) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.display = on ? 'flex' : 'none';
}

function openAuth(step) {
  if (!onlineEnabled()) return;
  document.getElementById('auth-step-email').hidden = step === 'name';
  document.getElementById('auth-step-name').hidden = step !== 'name';
  document.getElementById('auth-err').hidden = true;
  document.getElementById('auth-name-err').hidden = true;
  openSheet('auth-screen', true);
}
function closeAuth() { openSheet('auth-screen', false); }

async function sendAuth() {
  const email = (document.getElementById('auth-email').value || '').trim();
  const err = document.getElementById('auth-err');
  err.hidden = true;
  if (!email || !sb) return;
  const redirectTo = location.href.split('#')[0];
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo, shouldCreateUser: true } });
  if (error) { err.hidden = false; err.textContent = t('auth.err'); return; }
  document.getElementById('auth-sent').hidden = false;
}

async function verifyAuth() {
  const email = (document.getElementById('auth-email').value || '').trim();
  const token = (document.getElementById('auth-code').value || '').trim();
  const err = document.getElementById('auth-err');
  err.hidden = true;
  if (!email || !token || !sb) return;
  const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
  if (error) { err.hidden = false; err.textContent = t('auth.err'); return; }
}

async function saveDisplayName() {
  const name = (document.getElementById('auth-name').value || '').trim();
  const err = document.getElementById('auth-name-err');
  err.hidden = true;
  if (!onlineSession || !sb) return;
  if (name.length < 2 || name.length > 24) { err.hidden = false; err.textContent = t('auth.err'); return; }
  const { error } = await sb.from('profiles').insert({ id: onlineSession.user.id, display_name: name });
  if (error) {
    err.hidden = false;
    err.textContent = /unique|duplicate|already/i.test(error.message || '') ? t('auth.nameTaken') : t('auth.err');
    return;
  }
  onlineProfile = { id: onlineSession.user.id, display_name: name };
  closeAuth();
  refreshAuthButton();
  await flushScoreQueue();
}

async function signOut() {
  if (sb) await sb.auth.signOut();
  onlineSession = null; onlineProfile = null;
  refreshAuthButton();
}

function openLeaderboard() {
  if (!onlineEnabled()) return;
  if (!onlineSession) { openAuth(); const n = document.getElementById('lb-note'); n.textContent = t('lb.needSignin'); n.hidden = false; }
  document.getElementById('lb-daily-label').textContent = t('lb.daily', { date: (typeof dailyKey === 'function' ? dailyKey() : '') });
  openSheet('lb-screen', true);
  renderLeaderboard(document.querySelector('#lb-mode-seg .selected') ? document.querySelector('#lb-mode-seg .selected').dataset.lb : 'chronicle');
}

async function renderLeaderboard(mode) {
  const list = document.getElementById('lb-list'), note = document.getElementById('lb-note');
  list.innerHTML = '';
  if (!sb || !onlineSession) { note.textContent = t('lb.needSignin'); note.hidden = false; return; }
  const args = mode === 'daily' ? { p_mode: 'daily', p_daily: (typeof dailyKey === 'function' ? dailyKey() : null) } : { p_mode: 'chronicle', p_daily: null };
  const { data, error } = await sb.rpc('leaderboard', args);
  if (error || !data) { note.textContent = t('auth.err'); note.hidden = false; return; }
  if (!data.length) { note.textContent = t('lb.empty'); note.hidden = false; return; }
  const you = data.find(r => r.is_you);
  note.textContent = you ? t('lb.yourRank', { rank: you.rank }) : '';
  note.hidden = !note.textContent;
  list.innerHTML = data.slice(0, 50).map(r => `<li class="${r.is_you ? 'me' : ''}"><span class="lb-rank">${r.rank}</span><span>${r.display_name}</span><span class="lb-score">${r.score}</span></li>`).join('');
  if (you && you.rank > 50) list.insertAdjacentHTML('beforeend', `<li class="me"><span class="lb-rank">${you.rank}</span><span>${you.display_name}</span><span class="lb-score">${you.score}</span></li>`);
}

function submitOnlineScore(payload) {
  if (!onlineEnabled()) return;
  const row = {
    mode: payload.mode,
    map: payload.map,
    difficulty: payload.difficulty,
    score: payload.score,
    turns: payload.turns,
    daily_date: payload.daily_date || null,
    version: (APP_CONFIG && APP_CONFIG.VERSION) || ''
  };
  const q = scoreQueue(); q.push(row); saveScoreQueue(q);
  flushScoreQueue().then(ok => {
    if (typeof showToast === 'function') showToast(ok ? t('lb.submitted') : t('lb.queued'), 'star');
  });
}

async function flushScoreQueue() {
  if (!sb || !onlineProfile || !navigator.onLine) return false;
  const q = scoreQueue();
  if (!q.length) return true;
  const kept = [];
  let any = false;
  for (const row of q) {
    const { error } = await sb.from('scores').insert({ ...row, user_id: onlineProfile.id });
    if (error) kept.push(row);
    else any = true;
  }
  saveScoreQueue(kept);
  return any && !kept.length;
}

function openFeedback() {
  const missing = !APP_CONFIG.FEEDBACK_TO;
  document.getElementById('fb-missing').hidden = !missing;
  document.getElementById('btn-fb-send').disabled = missing;
  openSheet('feedback-screen', true);
}
function sendFeedback() {
  const body = (document.getElementById('fb-msg').value || '').trim();
  const to = APP_CONFIG.FEEDBACK_TO;
  if (!to) {
    if (navigator.clipboard && body) navigator.clipboard.writeText(body).then(() => { if (typeof showToast === 'function') showToast(t('fb.copied')); });
    return;
  }
  const sub = encodeURIComponent(t('fb.subject'));
  const b = encodeURIComponent(body + '\n\n--\nPolyRealm ' + (APP_CONFIG.VERSION || '') + ' · ' + (typeof currentLang === 'function' ? currentLang() : ''));
  location.href = 'mailto:' + to + '?subject=' + sub + '&body=' + b;
}

function bindOnlineUi() {
  const $ = id => document.getElementById(id);
  if ($('btn-launcher-auth')) $('btn-launcher-auth').onclick = () => { if (onlineProfile) signOut(); else openAuth(); };
  if ($('btn-launcher-lb')) $('btn-launcher-lb').onclick = openLeaderboard;
  if ($('btn-auth-close')) $('btn-auth-close').onclick = closeAuth;
  if ($('btn-auth-send')) $('btn-auth-send').onclick = () => { sendAuth(); };
  if ($('btn-auth-verify')) $('btn-auth-verify').onclick = () => { verifyAuth(); };
  if ($('btn-auth-name')) $('btn-auth-name').onclick = () => { saveDisplayName(); };
  if ($('btn-lb-close')) $('btn-lb-close').onclick = () => openSheet('lb-screen', false);
  document.querySelectorAll('#lb-mode-seg .seg-btn').forEach(b => {
    b.onclick = () => {
      document.querySelectorAll('#lb-mode-seg .seg-btn').forEach(x => { x.classList.toggle('selected', x === b); x.setAttribute('aria-checked', String(x === b)); });
      renderLeaderboard(b.dataset.lb);
    };
  });
  if ($('btn-feedback')) $('btn-feedback').onclick = () => { if (typeof closeMenu === 'function') closeMenu(); openFeedback(); };
  if ($('btn-fb-close')) $('btn-fb-close').onclick = () => openSheet('feedback-screen', false);
  if ($('btn-fb-send')) $('btn-fb-send').onclick = sendFeedback;
  window.addEventListener('online', () => { flushScoreQueue(); });
}

bindOnlineUi();
