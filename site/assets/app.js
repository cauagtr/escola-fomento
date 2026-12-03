// ════════════════════════════════════════════════════════════
// TRILHA FOMENTO · app do estagiário
// Trilhas → etapas → leitura (cartões) · quiz · caso prático · feedback
// ════════════════════════════════════════════════════════════
const S = { perfil: null, eu: { email: '', nome: '' }, trilhas: [], etapas: [], selos: [], niveis: [], materiais: [],
  prog: {}, ganhos: new Map(), respostasCaso: [], novosSelos: [], etapa: null }

// ── início ──
;(async function iniciar() {
  const link = lerLinkDoEmail()
  if (link || !SESSAO) return telaLogin({ titulo: 'Bora aprender?', subtitulo: 'Treinamento do Microcrédito e Giro Fácil da Fomento Paraná.', aoEntrar: carregarTudo, link })
  carregarTudo()
})()

async function carregarTudo() {
  $('raiz').innerHTML = '<div class="vazio" style="padding-top:30vh">☕ Passando o café…</div>'
  try { S.perfil = await rpc('tr_perfil') }
  catch (e) {
    if (/sess/i.test(e.message)) return
    $('raiz').innerHTML = `<div class="pagina"><div class="cartao"><h2>Não consegui entrar</h2><p class="sub">${esc(/tr_perfil|PGRST202|404/.test(e.message) ? 'O banco do treinamento ainda não foi preparado (falta rodar o treinamento.sql no Supabase).' : e.message)}</p><div class="acoes"><button class="btn" onclick="sair()">Sair</button></div></div></div>`
    return
  }
  if (!S.perfil) {
    $('raiz').innerHTML = `<div class="pagina"><div class="cartao" style="max-width:560px;margin:10vh auto;text-align:center"><div style="font-size:54px">🔒</div><h2>Ainda sem acesso</h2>
      <p class="sub">O e-mail <b>${esc(SESSAO.email)}</b> tem login, mas ainda não foi liberado no treinamento. Fale com o seu gestor.</p><div class="acoes" style="justify-content:center"><button class="btn" onclick="sair()">Sair</button></div></div></div>`
    return
  }
  const eu = encodeURIComponent(SESSAO.email)
  const meu = await api(`tr_perfis?select=trocar_senha&email=eq.${eu}`).catch(() => [])
  if (meu[0] && meu[0].trocar_senha) return telaSenhaNova(carregarTudo)
  const [trilhas, etapas, selos, niveis, prog, ganhos, casosResp, perfis, materiais] = await Promise.all([
    api('tr_trilhas?select=*&ativo=eq.true&order=ordem,id'),
    api('tr_etapas?select=id,trilha_id,titulo,resumo,cards,pdf,fonte,nota_minima,ordem&ativo=eq.true&order=ordem,id'),
    api('tr_selos?select=*&ativo=eq.true&order=ordem,id'),
    api('tr_niveis?select=*&order=etapas_min'),
    api(`tr_progresso?select=*&email=eq.${eu}`),
    api(`tr_selos_ganhos?select=*&email=eq.${eu}`),
    api(`tr_casos_respostas?select=*&email=eq.${eu}&order=criado_em.desc`),
    api(`tr_perfis?select=nome&email=eq.${eu}`).catch(() => []),
    api('tr_materiais?select=*&ativo=eq.true&order=ordem,id').catch(() => []),
  ])
  Object.assign(S, { trilhas, etapas, selos, niveis, materiais, respostasCaso: casosResp })
  S.prog = Object.fromEntries(prog.map(p => [p.etapa_id, p]))
  S.ganhos = new Map(ganhos.map(g => [g.selo_id, g.ganho_em]))
  S.eu = { email: SESSAO.email, nome: (perfis[0] && perfis[0].nome) || SESSAO.email.split('@')[0] }
  window.onhashchange = rota
  rota()
}

// ── contas ──
const etapasDa = tid => S.etapas.filter(e => e.trilha_id === tid).sort((a, b) => a.ordem - b.ordem || a.id - b.id)
const concluida = eid => !!(S.prog[eid] && S.prog[eid].concluida_em)
const nFeitas = () => S.etapas.filter(e => concluida(e.id)).length
const liberada = e => { const l = etapasDa(e.trilha_id); const i = l.findIndex(x => x.id === e.id); return i <= 0 || concluida(l[i - 1].id) }
const pctTrilha = tid => { const l = etapasDa(tid); return l.length ? Math.round(l.filter(e => concluida(e.id)).length / l.length * 100) : 0 }
const naoLidas = () => S.respostasCaso.filter(r => r.devolutiva && !r.lida).length
function proximaEtapa() {
  for (const t of S.trilhas) { const e = etapasDa(t.id).find(e => !concluida(e.id)); if (e && S.prog[e.id]) return e }
  for (const t of S.trilhas) { const e = etapasDa(t.id).find(e => !concluida(e.id)); if (e) return e }
  return null
}

// ── moldura ──
function moldura(ativo, html) {
  const nl = naoLidas()
  $('raiz').innerHTML = `<header class="topo"><div class="topo-in">
      <a class="marca" href="#/inicio"><span class="marca-xicara">☕</span><span>Trilha<b>Fomento</b></span></a>
      <nav class="menu">
        ${[['inicio', 'Início'], ['trilhas', 'Trilhas'], ['selos', 'Selos'], ['biblioteca', 'Biblioteca'], ['devolutivas', 'Devolutivas']].map(([r, t]) =>
          `<button class="${ativo === r ? 'ativo' : ''}" onclick="location.hash='#/${r}'">${t}${r === 'devolutivas' && nl ? `<span class="bolha">${nl}</span>` : ''}</button>`).join('')}
        ${S.perfil === 'gestor' ? `<button onclick="location.href='gestor.html'">Painel do gestor ↗</button>` : ''}
      </nav>
      <div class="eu"><button class="avatar" title="${esc(S.eu.email)}" onclick="menuEu()">${esc(primeiroNome(S.eu.nome).slice(0, 1).toUpperCase())}</button></div>
    </div></header><main class="pagina">${html}</main>`
  window.scrollTo(0, 0)
}
function menuEu() {
  abrirModal(`<h2>${esc(S.eu.nome)}</h2><p class="sub">${esc(S.eu.email)}</p>
    <div class="acoes" style="justify-content:flex-start"><button class="btn" onclick="fecharModal(); modalTrocarSenha()">🔑 Trocar senha</button><button class="btn perigo" onclick="sair()">Sair</button></div>`)
}

function rota() {
  const [, pag, id] = (location.hash || '#/inicio').split('/')
  if (pag === 'trilha') return telaTrilha(+id)
  if (pag === 'etapa') return telaEtapa(+id)
  if (pag === 'trilhas') return telaTrilhas()
  if (pag === 'selos') return telaSelos()
  if (pag === 'biblioteca') return telaBiblioteca()
  if (pag === 'devolutivas') return telaDevolutivas()
  telaInicio()
}

// ════════════ INÍCIO ════════════
function cartaoTrilha(t) {
  const l = etapasDa(t.id), feitas = l.filter(e => concluida(e.id)).length, pct = pctTrilha(t.id)
  return `<button class="trilha-card" style="--c:${esc(t.cor)}" onclick="location.hash='#/trilha/${t.id}'">
    <div class="trilha-topo"><span class="trilha-emoji">${esc(t.emoji)}</span></div>
    <div class="trilha-corpo"><h3>${esc(t.titulo)}</h3><p>${esc(t.descricao)}</p>
      <div class="trilha-rodape"><div class="barra"><i style="width:${pct}%"></i></div>${pct === 100 ? '✓ concluída' : `${feitas}/${l.length}`}</div></div></button>`
}
function blocoNivel() {
  const feitas = nFeitas(), { atual, prox } = nivelDe(S.niveis, feitas)
  const pct = prox ? Math.round((feitas - atual.etapas_min) / Math.max(1, prox.etapas_min - atual.etapas_min) * 100) : 100
  return `<div class="nivel"><div class="nivel-emoji">${esc(atual.emoji)}</div>
    <div><div class="nivel-nome">${esc(atual.nome)}</div><div class="nivel-frase">${esc(atual.frase || '')}</div></div>
    <div class="barra"><i style="width:${pct}%;background:var(--cafe)"></i></div>
    <small>${prox ? `Faltam <b>${prox.etapas_min - feitas}</b> etapa${prox.etapas_min - feitas !== 1 ? 's' : ''} para <b>${esc(prox.emoji)} ${esc(prox.nome)}</b>` : 'Nível máximo. Agora é ensinar os outros.'} · ${feitas} de ${S.etapas.length} etapas</small></div>`
}
function telaInicio() {
  const prox = proximaEtapa(), tp = prox && S.trilhas.find(t => t.id === prox.trilha_id)
  const meus = S.selos.filter(s => S.ganhos.has(s.id))
  moldura('inicio', `
    <section class="boas">
      <div class="boas-ola"><h1>${saudacao()}, ${esc(primeiroNome(S.eu.nome))}!</h1>
        <p>${prox ? `Próxima parada: <b style="color:#fff">${esc(prox.titulo)}</b>, na trilha ${esc(tp ? tp.emoji + ' ' + tp.titulo : '')}.` : 'Você concluiu todas as etapas. Que tal revisar o que mais errou?'}</p>
        ${prox ? `<button class="btn grande" style="width:auto" onclick="location.hash='#/etapa/${prox.id}'">${S.prog[prox.id] ? 'Continuar de onde parei' : 'Começar'} →</button>` : ''}</div>
      ${blocoNivel()}
    </section>
    ${naoLidas() ? `<div class="aviso" style="margin-bottom:18px">💬 Você tem <b>${naoLidas()}</b> devolutiva${naoLidas() > 1 ? 's' : ''} nova${naoLidas() > 1 ? 's' : ''} do gestor. <a href="#/devolutivas">Ver agora</a></div>` : ''}
    <div class="secao-tit"><h2>Suas trilhas</h2><span class="sub">Faça na ordem que quiser; dentro de cada trilha, as etapas vão liberando.</span></div>
    <div class="trilhas">${S.trilhas.map(cartaoTrilha).join('') || '<div class="vazio">Nenhuma trilha publicada ainda.</div>'}</div>
    <div class="secao-tit"><h2>Seus selos</h2><span class="sub">${meus.length} de ${S.selos.length}</span><a class="sub" href="#/selos" style="margin-left:auto">ver todos →</a></div>
    <div class="selos-faixa">${meus.length ? meus.map(s => cartaoSelo(s)).join('') : '<div class="sub">Conclua a primeira etapa para ganhar o seu primeiro selo. Spoiler: é um café.</div>'}</div>`)
}
function telaTrilhas() {
  moldura('trilhas', `<div class="cab"><div><h1>Trilhas</h1><p class="sub">Leitura curta, quiz, caso prático e feedback em cada etapa.</p></div></div>
    <div class="trilhas">${S.trilhas.map(cartaoTrilha).join('')}</div>`)
}

// ════════════ TRILHA ════════════
function telaTrilha(tid) {
  const t = S.trilhas.find(x => x.id === tid); if (!t) return (location.hash = '#/inicio')
  const l = etapasDa(tid)
  let achouAtual = false
  moldura('trilhas', `<button class="voltar" onclick="location.hash='#/trilhas'">← Trilhas</button>
    <div class="trilha-cab" style="--c:${esc(t.cor)}"><span class="grande-emoji">${esc(t.emoji)}</span><h1>${esc(t.titulo)}</h1><p>${esc(t.descricao)}</p>
      <div style="display:flex;gap:10px;align-items:center;margin-top:16px;max-width:360px"><div class="barra" style="flex:1;background:rgba(255,255,255,.25)"><i style="width:${pctTrilha(tid)}%;background:#fff"></i></div><b>${pctTrilha(tid)}%</b></div></div>
    <div class="caminho">${l.map((e, i) => {
      const ok = concluida(e.id), lib = liberada(e), atual = lib && !ok && !achouAtual
      if (atual) achouAtual = true
      const p = S.prog[e.id] || {}
      return `<div class="passo ${ok ? 'feito' : atual ? 'atual' : lib ? '' : 'trancado'}">
        <div class="no">${ok ? '✓' : lib ? i + 1 : '🔒'}</div>
        <button class="passo-card" ${lib ? `onclick="location.hash='#/etapa/${e.id}'"` : 'disabled title="Conclua a etapa anterior para liberar"'}>
          <h3>${esc(e.titulo)}</h3><p>${esc(e.resumo)}</p>
          <div class="chips">${ok ? `<span class="chip ok">Concluída · ${p.quiz_total ? Math.round(p.quiz_acertos / p.quiz_total * 100) + '% no quiz' : ''}</span>`
            : p.leitura_ok ? '<span class="chip alerta">Em andamento</span>' : lib ? '<span class="chip azul">Disponível</span>' : '<span class="chip">Trancada</span>'}
            <span class="chip">📖 ${(e.cards || []).length} cartões</span>${e.pdf ? '<span class="chip">📄 PDF</span>' : ''}</div>
        </button></div>`
    }).join('')}</div>`)
}

// ════════════ ETAPA ════════════
async function telaEtapa(eid) {
  const e = S.etapas.find(x => x.id === eid); if (!e) return (location.hash = '#/inicio')
  if (!liberada(e)) { toast('Conclua a etapa anterior para liberar esta.', true); location.hash = '#/trilha/' + e.trilha_id; return }
  moldura('trilhas', '<div class="vazio">Carregando a etapa…</div>')
  try {
    const [questoes, casos] = await Promise.all([
      api(`tr_questoes?select=*&etapa_id=eq.${eid}&ativo=eq.true&order=ordem,id`),
      api(`tr_casos?select=*&etapa_id=eq.${eid}&ativo=eq.true&order=ordem,id`)])
    S.etapa = { e, questoes, casos, passo: null }
  } catch (er) { moldura('trilhas', `<div class="msg erro">${esc(er.message)}</div>`); return }
  irPasso(primeiroPassoPendente())
}
function passosDaEtapa() {
  const { questoes, casos } = S.etapa
  return [['leitura', 'Leitura'], ...(questoes.length ? [['quiz', 'Quiz']] : []), ...(casos.length ? [['caso', 'Caso prático']] : []), ['feedback', 'Feedback']]
}
function passoOk(p) {
  const pr = S.prog[S.etapa.e.id] || {}
  return { leitura: pr.leitura_ok, quiz: pr.quiz_ok, caso: pr.caso_ok, feedback: pr.feedback_ok }[p]
}
function primeiroPassoPendente() { const ps = passosDaEtapa(); return (ps.find(([p]) => !passoOk(p)) || ps[0])[0] }
function cabEtapa() {
  const { e } = S.etapa, t = S.trilhas.find(x => x.id === e.trilha_id), ps = passosDaEtapa()
  let anteriorOk = true
  return `<button class="voltar" onclick="location.hash='#/trilha/${e.trilha_id}'">← ${esc(t ? t.emoji + ' ' + t.titulo : 'Trilha')}</button>
    <div class="cab"><div><h1>${esc(e.titulo)}</h1><p class="sub">${esc(e.resumo)}</p></div>
      <div class="dir">${e.pdf ? `<button class="btn" onclick="abrirArquivo(S.etapa.e.pdf)">📄 Material completo (PDF)</button>` : ''}</div></div>
    <nav class="etapas-nav">${ps.map(([p, nome], i) => {
      const ok = passoOk(p), pode = anteriorOk || ok
      anteriorOk = anteriorOk && ok
      return `<button class="${ok ? 'ok' : ''} ${S.etapa.passo === p ? 'ativo' : ''}" ${pode ? `onclick="irPasso('${p}')"` : 'disabled'}><span class="n">${ok ? '✓' : i + 1}</span>${nome}</button>`
    }).join('')}</nav>`
}
function irPasso(p) {
  S.etapa.passo = p
  if (p === 'leitura') return passoLeitura()
  if (p === 'quiz') return passoQuiz()
  if (p === 'caso') return passoCaso()
  return passoFeedback()
}
async function salvarProgresso(campos) {
  const eid = S.etapa.e.id
  const atual = S.prog[eid] || { email: S.eu.email, etapa_id: eid }
  const novo = { ...atual, ...campos, email: S.eu.email, etapa_id: eid, atualizado_em: new Date().toISOString() }
  delete novo.id
  await api('tr_progresso?on_conflict=email,etapa_id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: novo })
  S.prog[eid] = { ...S.prog[eid], ...novo }
}
function proximoPasso(depois) {
  const ps = passosDaEtapa().map(x => x[0]), i = ps.indexOf(depois)
  const pend = ps.slice(i + 1).find(p => !passoOk(p))
  if (pend) irPasso(pend); else concluirSePronto()
}

// ── 1. Leitura: cartões passando ──
let cartaAtual = 0
function passoLeitura() {
  const { e } = S.etapa
  const cards = [...(e.cards || []), { fim: true }]
  cartaAtual = 0
  moldura('trilhas', `${cabEtapa()}
    <div class="deck" id="deck">${cards.map((c, i) => c.fim
      ? `<article class="carta fim" data-i="${i}"><div style="font-size:54px">🎯</div><h2>Leitura concluída!</h2>
          <div class="txt">Agora é hora de ver se ficou: ${S.etapa.questoes.length ? `${S.etapa.questoes.length} perguntas no quiz, com explicação de cada resposta.` : 'siga para o próximo passo.'}</div>
          <div style="display:flex;gap:10px;margin-top:22px;flex-wrap:wrap;justify-content:center">
            ${e.pdf ? `<button class="btn" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.4)" onclick="abrirArquivo(S.etapa.e.pdf)">📄 Ler o PDF completo</button>` : ''}
            <button class="btn" style="background:#fff;color:var(--tinta);border-color:#fff" onclick="fimLeitura()">${S.etapa.questoes.length ? 'Ir para o quiz →' : 'Continuar →'}</button></div></article>`
      : `<article class="carta" data-i="${i}"><span class="num">${String(i + 1).padStart(2, '0')} / ${String(cards.length - 1).padStart(2, '0')}</span>
          <h2>${esc(c.titulo)}</h2><div class="txt">${md(c.texto)}</div></article>`).join('')}</div>
    <div class="deck-ctrl"><button class="redondo" id="d-ant" onclick="moverCarta(-1)" aria-label="Anterior">←</button>
      <div class="pontos">${cards.map((_, i) => `<i data-i="${i}"></i>`).join('')}</div>
      <button class="redondo" id="d-prox" onclick="moverCarta(1)" aria-label="Próximo">→</button></div>
    <div class="dica-teclado">Use as setas ← → do teclado ou arraste o cartão${e.fonte ? ` · Fonte: ${esc(e.fonte)}` : ''}</div>`)
  arrumarDeck()
  // arrastar (mouse e toque)
  const deck = $('deck'); let x0 = null
  deck.onpointerdown = ev => { if (ev.target.closest('button,a')) return; x0 = ev.clientX }
  deck.onpointerup = ev => { if (x0 === null) return; const dx = ev.clientX - x0; x0 = null; if (Math.abs(dx) > 50) moverCarta(dx < 0 ? 1 : -1) }
}
function arrumarDeck() {
  const cartas = [...document.querySelectorAll('.carta')], n = cartas.length
  cartas.forEach((c, i) => {
    c.className = c.className.replace(/ (frente|atras-1|atras-2|escondida|saiu)/g, '')
    c.classList.add(i < cartaAtual ? 'saiu' : i === cartaAtual ? 'frente' : i === cartaAtual + 1 ? 'atras-1' : i === cartaAtual + 2 ? 'atras-2' : 'escondida')
  })
  document.querySelectorAll('.pontos i').forEach((p, i) => p.classList.toggle('on', i === cartaAtual))
  if ($('d-ant')) $('d-ant').disabled = cartaAtual === 0
  if ($('d-prox')) $('d-prox').disabled = cartaAtual === n - 1
}
function moverCarta(d) {
  const n = document.querySelectorAll('.carta').length
  cartaAtual = Math.max(0, Math.min(n - 1, cartaAtual + d)); arrumarDeck()
}
document.addEventListener('keydown', ev => {
  if (!$('deck') || $('modal-fundo') || /input|textarea/i.test(document.activeElement.tagName)) return
  if (ev.key === 'ArrowRight') moverCarta(1); if (ev.key === 'ArrowLeft') moverCarta(-1)
})
async function fimLeitura() {
  try { if (!passoOk('leitura')) await salvarProgresso({ leitura_ok: true }) } catch (er) { return toast(er.message, true) }
  proximoPasso('leitura')
}

// ── 2. Quiz ──
let Q = null
function passoQuiz() {
  const pr = S.prog[S.etapa.e.id] || {}
  Q = { lista: S.etapa.questoes.map(q => ({ ...q, alts: embaralhar(q.alternativas || []) })), i: 0, acertos: 0, respondida: false, tentativa: (pr.quiz_tentativas || 0) + 1 }
  if (pr.quiz_ok && !Q.refazer) return placarQuiz(pr.quiz_acertos, pr.quiz_total, true)
  desenharQuestao()
}
function desenharQuestao() {
  const q = Q.lista[Q.i], total = Q.lista.length
  moldura('trilhas', `${cabEtapa()}<div class="quiz">
    <div class="quiz-topo"><span>Pergunta ${Q.i + 1} de ${total}</span><div class="barra"><i style="width:${Q.i / total * 100}%;background:var(--azul)"></i></div><span>✓ ${Q.acertos}</span></div>
    <div class="pergunta">${esc(q.enunciado)}</div>
    <div class="alts">${q.alts.map((a, k) => `<button class="alt" data-l="${'ABCDEFG'[k]}" data-k="${k}" onclick="responder(${k})">${esc(a.texto)}</button>`).join('')}</div>
    <div id="veredito"></div></div>`)
}
async function responder(k) {
  if (Q.respondida) return
  Q.respondida = true
  const q = Q.lista[Q.i], a = q.alts[k], certa = q.alts.findIndex(x => x.correta)
  if (a.correta) Q.acertos++
  document.querySelectorAll('.alt').forEach((b, j) => {
    b.disabled = true
    const alt = q.alts[j]
    if (j === certa) b.classList.add('certa')
    else if (j === k) b.classList.add('errada')
    else b.classList.add('apagada')
    if (alt.explicacao && (j === k || j === certa || !a.correta)) b.insertAdjacentHTML('beforeend', `<span class="porque">${esc(alt.explicacao)}</span>`)
  })
  const ultima = Q.i === Q.lista.length - 1
  $('veredito').innerHTML = `<div class="veredito ${a.correta ? 'ok' : 'nao'}"><div class="ic">${a.correta ? '🎉' : '🤔'}</div><div style="flex:1">
    <b>${a.correta ? ['Isso aí!', 'Na mosca!', 'Mandou bem!', 'Exatamente.'][Math.floor(Math.random() * 4)] : 'Não foi dessa vez.'}</b>
    <p>${esc(a.correta ? a.explicacao : (q.alts[certa] ? 'Certo: ' + q.alts[certa].texto + '. ' + (q.alts[certa].explicacao || '') : ''))}</p>
    ${q.fonte ? `<div class="fonte">Fonte: ${esc(q.fonte)}</div>` : ''}</div>
    <button class="btn pri" id="q-prox" onclick="${ultima ? 'fimQuiz()' : 'proximaQuestao()'}">${ultima ? 'Ver resultado' : 'Próxima'} →</button></div>`
  $('q-prox').focus()
  api('tr_respostas', { method: 'POST', prefer: 'return=minimal', body: { email: S.eu.email, questao_id: q.id, etapa_id: S.etapa.e.id, alternativa: a.texto, correta: !!a.correta, tentativa: Q.tentativa } })
    .catch(er => console.warn('resposta não gravada', er))
}
function proximaQuestao() { Q.i++; Q.respondida = false; desenharQuestao() }
async function fimQuiz() {
  const total = Q.lista.length, pct = Math.round(Q.acertos / total * 100), passou = pct >= (S.etapa.e.nota_minima || 70)
  const pr = S.prog[S.etapa.e.id] || {}
  try {
    await salvarProgresso({ quiz_acertos: Q.acertos, quiz_total: total, quiz_tentativas: Q.tentativa, quiz_ok: !!(pr.quiz_ok || passou) })
    if (Q.acertos === total) await ganharSelo('quiz_perfeito')
  } catch (er) { toast(er.message, true) }
  placarQuiz(Q.acertos, total, passou)
}
function placarQuiz(acertos, total, passou) {
  const pct = Math.round(acertos / Math.max(1, total) * 100), min = S.etapa.e.nota_minima || 70
  moldura('trilhas', `${cabEtapa()}<div class="quiz cartao placar">
    <div style="font-size:48px">${pct === 100 ? '🏆' : passou ? '✅' : '☕'}</div>
    <div class="grande-num">${acertos}<small>/${total}</small></div>
    <h2 style="margin-top:10px">${pct === 100 ? 'Gabaritou!' : passou ? 'Passou no quiz!' : 'Quase lá — bora de novo?'}</h2>
    <p class="sub">${passou ? `Você acertou ${pct}%. O mínimo é ${min}%.` : `Você acertou ${pct}% e precisa de ${min}%. Releia os cartões e tente de novo: as alternativas mudam de lugar.`}</p>
    <div class="acoes" style="justify-content:center">
      ${passou ? '' : `<button class="btn" onclick="irPasso('leitura')">📖 Rever a leitura</button>`}
      <button class="btn" onclick="Q.refazer=true; refazerQuiz()">↻ Refazer o quiz</button>
      ${passou ? `<button class="btn pri" onclick="proximoPasso('quiz')">Continuar →</button>` : ''}</div></div>`)
}
function refazerQuiz() {
  const pr = S.prog[S.etapa.e.id] || {}
  Q = { lista: S.etapa.questoes.map(q => ({ ...q, alts: embaralhar(q.alternativas || []) })), i: 0, acertos: 0, respondida: false, tentativa: (pr.quiz_tentativas || 0) + 1 }
  desenharQuestao()
}

// ── 3. Caso prático ──
function passoCaso() {
  const { casos } = S.etapa
  moldura('trilhas', `${cabEtapa()}<div class="caso">${casos.map(c => {
    const r = S.respostasCaso.find(x => x.caso_id === c.id)
    return `<div class="cartao" style="margin-bottom:18px"><span class="chip azul">🧩 Caso prático</span><h2 style="margin-top:10px">${esc(c.titulo)}</h2>
      <div class="caso-sit"><p>${md(c.situacao)}</p></div>
      <div class="caso-perg">${esc(c.pergunta)}</div>
      ${r ? `<p class="sub">Sua resposta (${dataHoraBR(r.criado_em)}):</p><div class="minha-resp">${esc(r.texto)}</div>
          ${c.orientacao ? `<div class="esperado"><b>O que se esperava:</b><br>${md(c.orientacao)}</div>` : ''}
          ${r.devolutiva ? `<div class="devolutiva"><b>💬 Devolutiva de ${esc(r.devolutiva_por || 'gestor')}:</b><br>${md(r.devolutiva)}</div>` : '<p class="sub">⏳ O gestor ainda vai comentar a sua resposta.</p>'}`
        : `<textarea id="caso-${c.id}" placeholder="Escreva como você faria/responderia. Não precisa ser perfeito: é para pensar." oninput="contarCaso(${c.id})"></textarea>
          <div style="display:flex;align-items:center;gap:10px;margin-top:10px"><span class="sub" id="cont-${c.id}">mínimo de 40 caracteres</span>
          <button class="btn pri" style="margin-left:auto" id="env-${c.id}" disabled onclick="enviarCaso(${c.id})">Enviar para o gestor</button></div>`}
    </div>`
  }).join('')}
  ${casos.every(c => S.respostasCaso.some(x => x.caso_id === c.id)) ? `<div class="acoes"><button class="btn pri" onclick="proximoPasso('caso')">Continuar →</button></div>` : ''}</div>`)
}
function contarCaso(id) { const n = $('caso-' + id).value.trim().length; $('cont-' + id).textContent = n < 40 ? `mínimo de 40 caracteres (${n})` : `${n} caracteres`; $('env-' + id).disabled = n < 40 }
async function enviarCaso(id) {
  const texto = $('caso-' + id).value.trim(); $('env-' + id).disabled = true
  try {
    const [r] = await api('tr_casos_respostas', { method: 'POST', prefer: 'return=representation', body: { email: S.eu.email, caso_id: id, etapa_id: S.etapa.e.id, texto } })
    S.respostasCaso.unshift(r || { caso_id: id, texto, criado_em: new Date().toISOString() })
    if (S.etapa.casos.every(c => S.respostasCaso.some(x => x.caso_id === c.id))) await salvarProgresso({ caso_ok: true })
    await ganharSelo('caso_enviado')
    toast('✓ Resposta enviada para o gestor'); passoCaso()
  } catch (er) { toast(er.message, true); $('env-' + id).disabled = false }
}

// ── 4. Feedback ──
let notaFb = 0
function passoFeedback() {
  notaFb = 0
  const feito = passoOk('feedback')
  moldura('trilhas', `${cabEtapa()}<div class="caso cartao">
    <h2>${feito ? 'Feedback enviado ✓' : 'Como foi esta etapa?'}</h2>
    <p class="sub">Sua opinião vai direto para o gestor e ajuda a melhorar o treinamento para a próxima turma.</p>
    ${feito ? `<div class="acoes"><button class="btn pri" onclick="location.hash='#/trilha/${S.etapa.e.trilha_id}'">Voltar à trilha</button></div>` : `
    <div class="estrelas" id="estrelas">${[1, 2, 3, 4, 5].map(n => `<button aria-label="${n} de 5" onclick="marcarNota(${n})">⭐</button>`).join('')}</div>
    <div class="sub" id="nota-txt">Dê uma nota de 1 a 5</div>
    <label>O que ficou confuso, faltou ou poderia ser melhor? (opcional)<textarea id="fb-txt" placeholder="Ex.: não entendi a diferença entre…"></textarea></label>
    <div class="acoes"><button class="btn pri" id="fb-ok" disabled onclick="enviarFeedback()">Enviar e concluir a etapa</button></div>`}</div>`)
}
function marcarNota(n) {
  notaFb = n
  document.querySelectorAll('#estrelas button').forEach((b, i) => b.classList.toggle('on', i < n))
  $('nota-txt').textContent = ['', 'Fraca', 'Pode melhorar', 'Boa', 'Muito boa', 'Excelente!'][n]
  $('fb-ok').disabled = false
}
async function enviarFeedback() {
  $('fb-ok').disabled = true
  try {
    await api('tr_feedbacks', { method: 'POST', prefer: 'return=minimal', body: { email: S.eu.email, etapa_id: S.etapa.e.id, nota: notaFb, texto: $('fb-txt').value.trim() } })
    await salvarProgresso({ feedback_ok: true })
    await ganharSelo('feedback')
    concluirSePronto()
  } catch (er) { toast(er.message, true); $('fb-ok').disabled = false }
}

// ── conclusão, selos e nível ──
async function ganharSelo(gatilho) {
  const s = S.selos.find(x => x.gatilho === gatilho)
  if (!s || S.ganhos.has(s.id)) return
  await api('tr_selos_ganhos?on_conflict=email,selo_id', { method: 'POST', prefer: 'resolution=ignore-duplicates,return=minimal', body: { email: S.eu.email, selo_id: s.id } })
  S.ganhos.set(s.id, new Date().toISOString()); S.novosSelos.push(s)
}
async function concluirSePronto() {
  const e = S.etapa.e
  if (!passosDaEtapa().every(([p]) => passoOk(p))) return irPasso(primeiroPassoPendente())
  const antes = nivelDe(S.niveis, nFeitas()).atual
  if (!concluida(e.id)) {
    try {
      await salvarProgresso({ concluida_em: new Date().toISOString() })
      if (nFeitas() === 1) await ganharSelo('primeira_etapa')
      const t = S.trilhas.find(x => x.id === e.trilha_id)
      if (t && etapasDa(t.id).every(x => concluida(x.id))) await ganharSelo('trilha:' + t.ordem)
      if (S.etapas.every(x => concluida(x.id))) await ganharSelo('todas_trilhas')
    } catch (er) { return toast(er.message, true) }
  }
  const depois = nivelDe(S.niveis, nFeitas()).atual
  comemorar(e, antes.nome !== depois.nome ? depois : null)
}
function cartaoSelo(s, i = 0, trancado = false) {
  return `<div class="selo ${trancado ? 'trancado' : ''}" style="--i:${i}"><span class="selo-emoji">${trancado ? '❔' : esc(s.emoji)}</span><h3>${esc(trancado ? '???' : s.titulo)}</h3>
    <p>${esc(trancado ? dicaSelo(s) : s.frase)}</p>${!trancado && S.ganhos.get(s.id) ? `<small>ganho em ${dataBR(S.ganhos.get(s.id))}</small>` : ''}</div>`
}
function dicaSelo(s) {
  const g = s.gatilho
  if (g === 'primeira_etapa') return 'Conclua a sua primeira etapa.'
  if (g === 'quiz_perfeito') return 'Gabarite um quiz.'
  if (g === 'caso_enviado') return 'Envie um caso prático.'
  if (g === 'feedback') return 'Dê um feedback de etapa.'
  if (g === 'todas_trilhas') return 'Conclua todas as trilhas.'
  const m = g.match(/^trilha:(\d+)/); if (m) { const t = S.trilhas.find(x => String(x.ordem) === m[1]); return t ? `Conclua a trilha ${t.emoji} ${t.titulo}.` : 'Conclua uma trilha.' }
  return 'Continue estudando.'
}
function comemorar(e, novoNivel) {
  const novos = S.novosSelos.splice(0)
  confete()
  const t = S.trilhas.find(x => x.id === e.trilha_id), prox = etapasDa(e.trilha_id).find(x => !concluida(x.id))
  abrirModal(`<div class="festa"><div style="font-size:56px">🎉</div><h2>Etapa concluída!</h2><p class="sub">${esc(e.titulo)}</p>
    ${novos.length ? `<div class="ganhos">${novos.map((s, i) => cartaoSelo(s, i)).join('')}</div>` : ''}
    ${novoNivel ? `<div class="aviso" style="margin-top:14px">⬆️ Subiu de nível: <b>${esc(novoNivel.emoji)} ${esc(novoNivel.nome)}</b> — ${esc(novoNivel.frase || '')}</div>` : ''}
    <div class="acoes" style="justify-content:center">
      <button class="btn" onclick="fecharModal(); location.hash='#/inicio'">Início</button>
      ${prox ? `<button class="btn pri" onclick="fecharModal(); location.hash='#/etapa/${prox.id}'">Próxima etapa →</button>`
        : `<button class="btn pri" onclick="fecharModal(); location.hash='#/trilha/${e.trilha_id}'">Ver a trilha ${esc(t ? t.emoji : '')}</button>`}</div></div>`, { largo: novos.length > 2 })
}
function confete() {
  const cores = ['#1F4FD8', '#0F8A5F', '#C99A1E', '#C2362B', '#7A4A26', '#7C3AED']
  for (let i = 0; i < 90; i++) {
    const c = document.createElement('i'); c.className = 'confete'
    c.style.left = Math.random() * 100 + 'vw'; c.style.background = cores[i % cores.length]
    c.style.animationDuration = 1.8 + Math.random() * 1.8 + 's'; c.style.animationDelay = Math.random() * .4 + 's'
    document.body.appendChild(c); setTimeout(() => c.remove(), 4200)
  }
}

// ════════════ SELOS ════════════
function telaSelos() {
  const n = S.selos.filter(s => S.ganhos.has(s.id)).length
  moldura('selos', `<div class="cab"><div><h1>Seus selos</h1><p class="sub">${n} de ${S.selos.length}. Nenhum vale dinheiro. Todos valem a glória.</p></div></div>
    <div class="selos">${S.selos.map((s, i) => cartaoSelo(s, i, !S.ganhos.has(s.id))).join('')}</div>
    <div class="secao-tit"><h2>Níveis</h2></div>
    <div class="lista">${[...S.niveis].sort((a, b) => a.etapas_min - b.etapas_min).map(nv => {
      const ok = nFeitas() >= nv.etapas_min
      return `<div class="item" style="${ok ? '' : 'opacity:.55'}"><div class="ic" style="background:var(--creme);font-size:24px">${esc(nv.emoji)}</div>
        <div><h3>${esc(nv.nome)}</h3><p>${esc(nv.frase || '')} · a partir de ${nv.etapas_min} etapa${nv.etapas_min !== 1 ? 's' : ''}</p></div>
        <div class="dir">${ok ? '<span class="chip ok">alcançado</span>' : ''}</div></div>`
    }).join('')}</div>`)
}

// ════════════ BIBLIOTECA ════════════
function telaBiblioteca() {
  const pdfsEtapas = S.etapas.filter(e => e.pdf)
  moldura('biblioteca', `<div class="cab"><div><h1>Biblioteca</h1><p class="sub">Política de crédito, manuais e os materiais completos de cada etapa.</p></div></div>
    <div class="lista">${S.materiais.map(m => `<div class="item"><div class="ic">📄</div><div><h3>${esc(m.titulo)}</h3><p>${esc(m.descricao || '')}</p></div>
        <div class="dir"><button class="btn p" onclick='abrirArquivo(${JSON.stringify(m.arquivo)})'>Abrir</button></div></div>`).join('')}
      ${pdfsEtapas.map(e => { const t = S.trilhas.find(x => x.id === e.trilha_id); return `<div class="item"><div class="ic" style="background:var(--azul-claro);color:var(--azul)">📘</div>
        <div><h3>${esc(e.titulo)}</h3><p>${esc(t ? t.emoji + ' ' + t.titulo : '')}</p></div><div class="dir"><button class="btn p" onclick='abrirArquivo(${JSON.stringify(e.pdf)})'>Abrir</button></div></div>` }).join('')}
      ${!S.materiais.length && !pdfsEtapas.length ? '<div class="vazio">📚 Nenhum material publicado ainda.</div>' : ''}</div>`)
}

// ════════════ DEVOLUTIVAS ════════════
async function telaDevolutivas() {
  let casos = []
  try { const ids = [...new Set(S.respostasCaso.map(r => r.caso_id))]; if (ids.length) casos = await api(`tr_casos?select=id,titulo,etapa_id,orientacao&id=in.(${ids.join(',')})`) } catch (e) {}
  const nome = id => (casos.find(c => c.id === id) || {}).titulo || 'Caso prático'
  moldura('devolutivas', `<div class="cab"><div><h1>Devolutivas</h1><p class="sub">Suas respostas dos casos práticos e o que o gestor comentou.</p></div></div>
    <div class="lista">${S.respostasCaso.map(r => `<div class="cartao">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><h3>${esc(nome(r.caso_id))}</h3>${r.devolutiva ? (r.lida ? '<span class="chip ok">comentado</span>' : '<span class="chip alerta">nova devolutiva</span>') : '<span class="chip">aguardando</span>'}<span class="sub" style="margin:0 0 0 auto">${dataHoraBR(r.criado_em)}</span></div>
        <p class="sub">Sua resposta:</p><div class="minha-resp">${esc(r.texto)}</div>
        ${r.devolutiva ? `<div class="devolutiva"><b>💬 ${esc(r.devolutiva_por || 'Gestor')}</b> · ${dataHoraBR(r.devolutiva_em)}<br>${md(r.devolutiva)}</div>` : ''}</div>`).join('')
      || '<div class="vazio">Você ainda não enviou nenhum caso prático.</div>'}</div>`)
  const lerAgora = S.respostasCaso.filter(r => r.devolutiva && !r.lida)
  if (lerAgora.length) {
    try { await api(`tr_casos_respostas?id=in.(${lerAgora.map(r => r.id).join(',')})`, { method: 'PATCH', prefer: 'return=minimal', body: { lida: true } }); lerAgora.forEach(r => r.lida = true) } catch (e) {}
  }
}
