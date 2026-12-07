let C = {}, sb;
const $ = s => document.querySelector(s), view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let user = null, profile = null;

// ---- Roblox OAuth (PKCE) ----
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
async function loginRoblox() {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(32))), state = b64(crypto.getRandomValues(new Uint8Array(16)));
  const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  sessionStorage.setItem('pkce', verifier); sessionStorage.setItem('state', state);
  location.href = 'https://apis.roblox.com/oauth/v1/authorize?' + new URLSearchParams({ client_id: C.ROBLOX_CLIENT_ID,
    redirect_uri: C.REDIRECT_URI, scope: 'openid profile', response_type: 'code', code_challenge: challenge, code_challenge_method: 'S256', state });
}
async function handleCallback() {
  const p = new URLSearchParams(location.search); if (!p.get('code')) return;
  const ok = p.get('state') === sessionStorage.getItem('state'), verifier = sessionStorage.getItem('pkce');
  history.replaceState({}, '', C.REDIRECT_URI); sessionStorage.clear();
  if (!ok) return alert('Login failed: invalid state.');
  const r = await sb.functions.invoke('roblox-auth', { body: { code: p.get('code'), code_verifier: verifier } });
  if (r.error) return alert('Login failed.');
  const { error } = await sb.auth.verifyOtp({ type: 'magiclink', token_hash: r.data.token_hash });
  if (error) alert('Login failed.');
}
async function refreshAuth() {
  const { data } = await sb.auth.getSession(); user = data.session?.user ?? null;
  profile = user ? (await sb.from('profiles').select('*').eq('id', user.id).single()).data : null;
  $('#auth').innerHTML = profile ? `${esc(profile.display_name || profile.username)} <button class="alt" id="lo">Logout</button>` : `<button id="li">Login with Roblox</button>`;
  $('#li')?.addEventListener('click', loginRoblox);
  $('#lo')?.addEventListener('click', async () => { await sb.auth.signOut(); location.reload(); });
}
const needLogin = () => view.innerHTML = '<div class="card">Please log in with Roblox to continue.</div>';
const rpcMsg = e => e?.message?.replace(/^.*?: /, '') || 'Something went wrong';

// ---- Views ----
const views = {
  async store() {
    view.innerHTML = '<p class="mu">Loading…</p>';
    const { data, error } = await sb.from('products').select('*').eq('status','active').order('created_at',{ascending:false});
    if (error) return view.innerHTML = '<p class="err">Could not load products.</p>';
    if (!data.length) return view.innerHTML = '<div class="card mu">No products yet.</div>';
    view.innerHTML = `<input id="q" placeholder="Search products"><div class="grid" id="g"></div>`;
    const draw = t => $('#g').innerHTML = data.filter(p => p.name.toLowerCase().includes(t)).map(p => `<div class="card"><h3>${esc(p.name)}</h3>
      <p class="mu">${esc(p.description)}</p><p><b>${esc(p.price)} ${esc(p.currency)}</b></p><button data-buy="${p.id}">Order</button></div>`).join('') || '<p class="mu">No matches.</p>';
    draw(''); $('#q').oninput = e => draw(e.target.value.toLowerCase());
    $('#g').onclick = async e => { const id = e.target.dataset.buy; if (!id) return; if (!user) return alert('Log in first.');
      const { error } = await sb.rpc('place_order', { p_product: id }); alert(error ? rpcMsg(error) : 'Order placed. Pay, then wait for owner verification.'); };
  },
  commission() {
    if (!user) return needLogin();
    view.innerHTML = `<form class="card" id="f"><h2>Request a custom system</h2>
      <label>Title<input name="t" required minlength="3" maxlength="120"></label>
      <label>Description<textarea name="d" required maxlength="5000" rows="5"></textarea></label>
      <label>Features / requirements<textarea name="f" rows="3"></textarea></label>
      <label>Reference links<input name="l"></label>
      <label>Payment method<select name="m"><option value="paypal">PayPal (USD)</option><option value="gcash">GCash (PHP)</option></select></label>
      <label>Notes<textarea name="n" rows="2"></textarea></label><button>Submit</button> <span id="s"></span></form>`;
    $('#f').onsubmit = async e => { e.preventDefault(); const f = e.target;
      const { error } = await sb.rpc('submit_commission', { p_title: f.t.value, p_desc: f.d.value, p_features: f.f.value, p_links: f.l.value, p_method: f.m.value, p_notes: f.n.value });
      $('#s').innerHTML = error ? `<span class="err">${esc(rpcMsg(error))}</span>` : '<span class="ok">Submitted!</span>'; if (!error) setTimeout(() => views.mine(), 800); };
  },
  async mine() {
    if (!user) return needLogin();
    const { data } = await sb.from('commissions').select('*').order('created_at',{ascending:false});
    view.innerHTML = !data?.length ? '<div class="card mu">No commissions yet.</div>' : data.map(c => `<div class="card" style="margin-bottom:10px"><b>${esc(c.title)}</b>
      <span class="mu"> — ${esc(c.status)}</span>${c.agreed_price ? ` — ${esc(c.agreed_price)} ${esc(c.currency)}` : ''}<br><button data-c="${c.id}">Open chat</button></div>`).join('');
    view.onclick = e => e.target.dataset.c && chat(e.target.dataset.c);
  },
  async orders() {
    if (!user) return needLogin();
    const { data } = await sb.from('orders').select('id,status,created_at,products(name)').order('created_at',{ascending:false});
    view.innerHTML = !data?.length ? '<div class="card mu">No orders yet.</div>' : data.map(o => `<div class="card" style="margin-bottom:10px">${esc(o.products?.name)} — ${esc(o.status)}</div>`).join('');
  },
  async notes() {
    if (!user) return needLogin();
    const { data } = await sb.from('notifications').select('*').order('created_at',{ascending:false}).limit(50);
    view.innerHTML = !data?.length ? '<div class="card mu">No notifications.</div>' : data.map(n => `<div class="card" style="margin-bottom:8px">${esc(n.title)}</div>`).join('');
  },
  policies() { view.innerHTML = `<div class="card"><h2>Policies &amp; Support</h2><p class="mu">TEMPLATE: replace with your Privacy Policy, Terms of Service, Refund Policy and support contact (<code>[YOUR EMAIL]</code>), then have them reviewed against the laws that apply to you.</p></div>`; }
};

async function chat(id) {
  const { data: msgs } = await sb.from('commission_messages').select('*').eq('commission_id', id).order('created_at');
  const { data: files } = await sb.from('delivered_files').select('id'); // empty for customers by RLS
  view.innerHTML = `<button class="alt" id="b">← Back</button><div id="m">${(msgs||[]).map(m => `<div class="msg ${m.sender_id===user.id?'me':''}">${esc(m.body)}<div class="mu" style="font-size:12px">${new Date(m.created_at).toLocaleString()}</div></div>`).join('') || '<p class="mu">No messages yet.</p>'}</div>
    <form id="f"><input name="b" maxlength="2000" required placeholder="Type a message"><button>Send</button> <span id="e" class="err"></span></form>`;
  $('#b').onclick = views.mine;
  $('#f').onsubmit = async e => { e.preventDefault(); const { error } = await sb.rpc('send_message', { p_commission: id, p_body: e.target.b.value });
    error ? $('#e').textContent = rpcMsg(error) : chat(id); };
}
// Download (call after owner delivers a file): sb.functions.invoke('secure-download',{body:{file_id}}) -> {url}
window.downloadFile = async id => { const r = await sb.functions.invoke('secure-download', { body: { file_id: id } }); r.data?.url ? location.href = r.data.url : alert('Not available yet.'); };

document.querySelectorAll('nav a').forEach(a => a.onclick = () => views[a.dataset.v]());
(async () => {
  // Read public settings from the single .env file
  const txt = await (await fetch('.env', { cache: 'no-store' })).text();
  const env = Object.fromEntries(txt.split('\n').filter(l => /^PUBLIC_\w+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
  C = { SUPABASE_URL: env.PUBLIC_SUPABASE_URL, SUPABASE_ANON_KEY: env.PUBLIC_SUPABASE_ANON_KEY, ROBLOX_CLIENT_ID: env.PUBLIC_ROBLOX_CLIENT_ID, REDIRECT_URI: env.PUBLIC_REDIRECT_URI };
  sb = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
  await handleCallback(); await refreshAuth(); views.store(); })();
