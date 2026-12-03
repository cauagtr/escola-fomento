// ════════════════════════════════════════════════════════════
// TRILHA FOMENTO · base comum (estagiário e gestor)
// Supabase (login, banco, arquivos), avisos, janelas e utilidades.
// ════════════════════════════════════════════════════════════
const SUPABASE_URL = 'https://byvqsjhslfdblmiymksf.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ5dnFzamhzbGZkYmxtaXlta3NmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzMTI1OTIsImV4cCI6MjA5MTg4ODU5Mn0.DcwRiV_CePS4KmOG9I7SmqMl83pLQthNvNYQClLdL_4'
const BUCKET = 'treinamento'
const CHAVE_SESSAO = 'trilha_sessao'

// ── utilidades ──
const $ = id => document.getElementById(id)
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
// texto com **negrito**, quebras de linha e links
const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>')
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const embaralhar = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
const dataBR = d => d ? new Date(d).toLocaleDateString('pt-BR') : '—'
const dataHoraBR = d => d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'
const tempoAtras = d => {
  if (!d) return 'nunca'
  const s = (Date.now() - new Date(d)) / 1000
  if (s < 3600) return 'agora há pouco'
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`
  const dias = Math.floor(s / 86400)
  return dias === 1 ? 'ontem' : `há ${dias} dias`
}
const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite' }
const primeiroNome = n => String(n || '').trim().split(/\s+/)[0] || ''
function guardar(k, v) { try { localStorage.setItem(k, v) } catch (e) {} }
function ler(k) { try { return localStorage.getItem(k) } catch (e) { return null } }
function apagar(k) { try { localStorage.removeItem(k) } catch (e) {} }

// ── avisos ──
function toast(msg, erro) {
  let el = $('toast')
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el) }
  el.textContent = msg
  el.className = 'mostrar' + (erro ? ' erro' : '')
  clearTimeout(el._t); el._t = setTimeout(() => el.className = '', erro ? 5200 : 2800)
}

// ── janela (modal) ──
function abrirModal(html, { largo = false, aoFechar } = {}) {
  fecharModal()
  const fundo = document.createElement('div')
  fundo.id = 'modal-fundo'
  fundo.innerHTML = `<div class="modal${largo ? ' largo' : ''}" role="dialog" aria-modal="true"><button class="modal-x" onclick="fecharModal()" aria-label="Fechar">✕</button>${html}</div>`
  fundo.addEventListener('mousedown', e => { if (e.target === fundo) fecharModal() })
  fundo._aoFechar = aoFechar
  document.body.appendChild(fundo)
  requestAnimationFrame(() => fundo.classList.add('aberto'))
  setTimeout(() => fundo.querySelector('input,textarea,select')?.focus(), 60)
}
function fecharModal() {
  const f = $('modal-fundo'); if (!f) return
  f.remove(); if (f._aoFechar) f._aoFechar()
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharModal() })

// ── sessão / login (Supabase Auth) ──
let SESSAO = null
try { SESSAO = JSON.parse(ler(CHAVE_SESSAO) || 'null') } catch (e) {}
async function authReq(metodo, caminho, corpo, token) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${caminho}`, {
    method: metodo,
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: metodo === 'GET' ? undefined : JSON.stringify(corpo || {}),
  })
  const txt = await res.text(); let j = null
  try { j = txt ? JSON.parse(txt) : null } catch (e) {}
  if (!res.ok) throw new Error((j && (j.error_description || j.msg || j.message || j.error)) || `Erro ${res.status}`)
  return j
}
function salvarSessao(j) {
  SESSAO = { access_token: j.access_token, refresh_token: j.refresh_token, expira: Date.now() + (j.expires_in || 3600) * 1000 - 60000, email: (j.user && j.user.email || '').toLowerCase() }
  guardar(CHAVE_SESSAO, JSON.stringify(SESSAO))
}
async function entrarComSenha(email, senha) {
  salvarSessao(await authReq('POST', 'token?grant_type=password', { email: email.trim(), password: senha }))
}
async function tokenValido() {
  if (!SESSAO) throw new Error('Sessão expirada: entre de novo.')
  if (Date.now() < SESSAO.expira) return SESSAO.access_token
  try { salvarSessao(await authReq('POST', 'token?grant_type=refresh_token', { refresh_token: SESSAO.refresh_token })) }
  catch (e) { sair(); throw new Error('Sessão expirada: entre de novo.') }
  return SESSAO.access_token
}
function sair() { SESSAO = null; apagar(CHAVE_SESSAO); location.href = location.pathname }
const URL_AQUI = () => location.origin + location.pathname
async function pedirLinkSenha(email) { await authReq('POST', `recover?redirect_to=${encodeURIComponent(URL_AQUI())}`, { email }) }
async function trocarSenha(nova) { await authReq('PUT', 'user', { password: nova }, await tokenValido()) }
// volta do link do e-mail (#access_token=…&type=recovery|invite|signup)
function lerLinkDoEmail() {
  const h = new URLSearchParams(location.hash.replace(/^#/, ''))
  if (!h.get('access_token') && !h.get('error_description')) return null
  history.replaceState(null, '', URL_AQUI())
  if (h.get('error_description')) return { erro: h.get('error_description').replace(/\+/g, ' ') }
  return { tipo: h.get('type'), access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in') || 3600 }
}
async function entrarComLink(link) {
  const u = await authReq('GET', 'user', null, link.access_token)
  salvarSessao({ ...link, user: { email: u.email } })
}

// ── banco (REST) ──
async function api(caminho, { method = 'GET', body, prefer } = {}) {
  const token = await tokenValido()
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${caminho}`, {
    method,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const txt = await res.text(); let j = null
  try { j = txt ? JSON.parse(txt) : null } catch (e) {}
  if (!res.ok) throw new Error((j && (j.message || j.hint || j.details)) || `Erro ${res.status}`)
  return j
}
const rpc = (nome, args = {}) => api(`rpc/${nome}`, { method: 'POST', body: args })

// ── arquivos (Storage, bucket privado) ──
const ehArquivo = v => /^arquivo:/.test(v || '')
async function urlDoArquivo(v) {
  if (!v) return ''
  if (!ehArquivo(v)) return v   // link comum
  const caminho = v.replace(/^arquivo:/, '')
  const token = await tokenValido()
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/sign/${BUCKET}/${caminho.split('/').map(encodeURIComponent).join('/')}`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600 }) })
  const j = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(j.message || j.error || 'Não consegui abrir o arquivo')
  const u = j.signedURL || j.signedUrl
  return /^https?:/.test(u) ? u : `${SUPABASE_URL}/storage/v1${u.startsWith('/') ? '' : '/'}${u}`
}
async function abrirArquivo(v) {
  const janela = window.open('', '_blank')
  try { const u = await urlDoArquivo(v); if (janela) janela.location = u; else location.href = u }
  catch (e) { if (janela) janela.close(); toast(e.message, true) }
}
async function enviarArquivo(pasta, file) {
  const nome = `${pasta}/${Date.now()}-${norm(file.name).replace(/[^a-z0-9.\-_]+/g, '-')}`
  const token = await tokenValido()
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${BUCKET}/${nome}`, {
    method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'true' }, body: file })
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.message || j.error || `Erro ${res.status} ao enviar o arquivo`) }
  return 'arquivo:' + nome
}

// ── tela de login (igual nos dois sistemas) ──
function telaLogin({ titulo, subtitulo, aoEntrar, link }) {
  document.body.classList.add('no-login')
  $('raiz').innerHTML = `<div class="login">
    <div class="login-arte" aria-hidden="true">${['☕', '📘', '💰', '🧭', '🏅', '💬', '🏢', '✨'].map((e, i) => `<span style="--i:${i}">${e}</span>`).join('')}</div>
    <div class="login-caixa">
      <div class="marca grande"><span class="marca-xicara">☕</span><span>Trilha<b>Fomento</b></span></div>
      <h1>${esc(titulo)}</h1><p class="login-sub">${esc(subtitulo)}</p>
      <form id="f-login">
        <label>E-mail<input type="email" id="l-email" autocomplete="username" required></label>
        <label>Senha<input type="password" id="l-senha" autocomplete="current-password" required></label>
        <div id="l-msg" class="msg"></div>
        <button class="btn pri grande" id="l-btn" type="submit">Entrar</button>
        <button class="link" type="button" id="l-esqueci">Esqueci minha senha</button>
      </form>
      <form id="f-nova" hidden>
        <p class="msg info" id="n-txt">Crie a sua senha para entrar.</p>
        <label>Nova senha (mínimo 8 caracteres)<input type="password" id="n-1" minlength="8" autocomplete="new-password" required></label>
        <label>Repita a senha<input type="password" id="n-2" minlength="8" autocomplete="new-password" required></label>
        <div id="n-msg" class="msg"></div>
        <button class="btn pri grande" type="submit">Salvar senha e entrar</button>
      </form>
    </div></div>`
  const msg = (t, tipo = 'erro') => { const m = $('l-msg'); m.textContent = t; m.className = 'msg ' + tipo }
  $('f-login').onsubmit = async e => {
    e.preventDefault(); $('l-btn').disabled = true; $('l-btn').textContent = 'Entrando…'
    try { await entrarComSenha($('l-email').value, $('l-senha').value); document.body.classList.remove('no-login'); aoEntrar() }
    catch (er) { msg(/invalid/i.test(er.message) ? 'E-mail ou senha incorretos.' : er.message); $('l-btn').disabled = false; $('l-btn').textContent = 'Entrar' }
  }
  $('l-esqueci').onclick = () => msg('Sem problema: peça ao seu gestor uma senha provisória nova. Ele gera na hora pelo painel e, quando você entrar, cria a sua.', 'info')
  if (link && link.erro) msg('O link do e-mail não funcionou (' + link.erro + '). Peça um novo em "Esqueci minha senha".')
  else if (link && ['recovery', 'invite'].includes(link.tipo)) {
    $('f-login').hidden = true; $('f-nova').hidden = false
    if (link.tipo === 'invite') $('n-txt').textContent = 'Bem-vindo(a)! Crie a sua senha para entrar.'
    $('f-nova').onsubmit = async e => {
      e.preventDefault()
      const a = $('n-1').value, b = $('n-2').value, m = $('n-msg')
      if (a !== b) { m.textContent = 'As duas senhas não são iguais.'; m.className = 'msg erro'; return }
      try { await authReq('PUT', 'user', { password: a }, link.access_token); await entrarComLink(link); document.body.classList.remove('no-login'); aoEntrar() }
      catch (er) { m.textContent = 'Não consegui salvar: ' + er.message; m.className = 'msg erro' }
    }
  } else if (link && link.access_token) { entrarComLink(link).then(() => { document.body.classList.remove('no-login'); aoEntrar() }).catch(er => msg(er.message)) }
}
// senha provisória fácil de ditar: palavra-palavra-0000
function gerarSenha() {
  const p = ['cafe', 'agua', 'selo', 'giro', 'micro', 'trilha', 'mapa', 'pinhao', 'capivara', 'curitiba', 'parana', 'lapis', 'caderno', 'janela', 'biscoito', 'cadeira']
  const r = new Uint32Array(3); crypto.getRandomValues(r)
  return `${p[r[0] % p.length]}-${p[r[1] % p.length]}-${String(r[2] % 10000).padStart(4, '0')}`
}
// primeiro acesso com senha provisória: a pessoa cria a dela antes de seguir
function telaSenhaNova(aoConcluir) {
  document.body.classList.add('no-login')
  $('raiz').innerHTML = `<div class="login"><div class="login-caixa">
      <div class="marca grande"><span class="marca-xicara">☕</span><span>Trilha<b>Fomento</b></span></div>
      <h1>Crie a sua senha</h1><p class="login-sub">Você entrou com uma senha provisória. Agora escolha uma só sua — ninguém mais vai saber.</p>
      <form id="f-nova">
        <label>Nova senha (mínimo 8 caracteres)<input type="password" id="n-1" minlength="8" autocomplete="new-password" required></label>
        <label>Repita a senha<input type="password" id="n-2" minlength="8" autocomplete="new-password" required></label>
        <div id="n-msg" class="msg"></div>
        <button class="btn pri grande" id="n-ok" type="submit">Salvar e continuar</button>
        <button class="link" type="button" onclick="sair()">Sair</button>
      </form></div></div>`
  $('f-nova').onsubmit = async e => {
    e.preventDefault()
    const a = $('n-1').value, b = $('n-2').value, m = $('n-msg')
    if (a.length < 8) { m.textContent = 'Use pelo menos 8 caracteres.'; m.className = 'msg erro'; return }
    if (a !== b) { m.textContent = 'As duas senhas não são iguais.'; m.className = 'msg erro'; return }
    $('n-ok').disabled = true
    try { await trocarSenha(a); await rpc('tr_senha_trocada'); document.body.classList.remove('no-login'); toast('✓ Senha criada'); aoConcluir() }
    catch (er) { m.textContent = 'Não consegui salvar: ' + (/different|same/i.test(er.message) ? 'escolha uma senha diferente da provisória.' : er.message); m.className = 'msg erro'; $('n-ok').disabled = false }
  }
}
function modalTrocarSenha() {
  abrirModal(`<h2>🔑 Trocar minha senha</h2><p class="sub">${esc(SESSAO && SESSAO.email)}</p>
    <label>Nova senha (mínimo 8 caracteres)<input type="password" id="ts-1" autocomplete="new-password"></label>
    <label>Repita a senha<input type="password" id="ts-2" autocomplete="new-password"></label>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="ts-ok">Salvar</button></div>`)
  $('ts-ok').onclick = async () => {
    const a = $('ts-1').value, b = $('ts-2').value
    if (a.length < 8) return toast('Use pelo menos 8 caracteres.', true)
    if (a !== b) return toast('As duas senhas não são iguais.', true)
    try { await trocarSenha(a); fecharModal(); toast('✓ Senha trocada') } catch (e) { toast('Erro: ' + e.message, true) }
  }
}

// ── nível pelo número de etapas concluídas ──
function nivelDe(niveis, feitas) {
  const ord = [...niveis].sort((a, b) => a.etapas_min - b.etapas_min)
  let atual = ord[0] || { emoji: '⭐', nome: 'Iniciante', etapas_min: 0, frase: '' }, prox = null
  for (const n of ord) { if (feitas >= n.etapas_min) atual = n; else { prox = n; break } }
  return { atual, prox }
}
