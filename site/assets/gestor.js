// ════════════════════════════════════════════════════════════
// TRILHA FOMENTO · painel do gestor
// Acompanhamento, perguntas que mais erram, devolutivas, feedbacks,
// editor de conteúdo, biblioteca, selos/níveis e acessos.
// ════════════════════════════════════════════════════════════
const G = { perfis: [], trilhas: [], etapas: [], questoes: [], casos: [], selos: [], niveis: [], materiais: [],
  prog: [], respostas: [], casosResp: [], feedbacks: [], ganhos: [], eu: '' }

;(async function iniciar() {
  const link = lerLinkDoEmail()
  if (link || !SESSAO) return telaLogin({ titulo: 'Painel do gestor', subtitulo: 'Acompanhe as trilhas, corrija os casos e edite o conteúdo.', aoEntrar: carregar, link })
  carregar()
})()

async function carregar(recarregar) {
  if (!recarregar) $('raiz').innerHTML = '<div class="vazio" style="padding-top:30vh">📊 Carregando o painel…</div>'
  let perfil
  try { perfil = await rpc('tr_perfil') }
  catch (e) {
    if (/sess/i.test(e.message)) return
    $('raiz').innerHTML = `<div class="pagina"><div class="cartao"><h2>Não consegui abrir</h2><p class="sub">${esc(/tr_perfil|PGRST202|404/.test(e.message) ? 'O banco ainda não foi preparado: rode o treinamento.sql no Supabase.' : e.message)}</p><div class="acoes"><button class="btn" onclick="sair()">Sair</button></div></div></div>`
    return
  }
  if (perfil !== 'gestor') {
    $('raiz').innerHTML = `<div class="pagina"><div class="cartao" style="max-width:560px;margin:10vh auto;text-align:center"><div style="font-size:54px">🔒</div><h2>Área do gestor</h2>
      <p class="sub">O e-mail <b>${esc(SESSAO.email)}</b> não é gestor do treinamento.${perfil === 'estagiario' ? ' As suas trilhas estão no <a href="index.html">app do estagiário</a>.' : ''}</p>
      <div class="acoes" style="justify-content:center"><button class="btn" onclick="sair()">Sair</button></div></div></div>`
    return
  }
  const todas = (t, sel = '*', ord = 'id') => api(`${t}?select=${sel}&order=${ord}`)
  try {
    const r = await Promise.all([todas('tr_perfis', '*', 'nome'), todas('tr_trilhas', '*', 'ordem,id'), todas('tr_etapas', '*', 'ordem,id'), todas('tr_questoes', '*', 'ordem,id'),
      todas('tr_casos', '*', 'ordem,id'), todas('tr_selos', '*', 'ordem,id'), todas('tr_niveis', '*', 'etapas_min'), todas('tr_materiais', '*', 'ordem,id'),
      todas('tr_progresso'), todas('tr_respostas', 'id,email,questao_id,etapa_id,alternativa,correta,tentativa,criado_em'), todas('tr_casos_respostas', '*', 'criado_em.desc'),
      todas('tr_feedbacks', '*', 'criado_em.desc'), todas('tr_selos_ganhos', '*', 'ganho_em')])
    ;[G.perfis, G.trilhas, G.etapas, G.questoes, G.casos, G.selos, G.niveis, G.materiais, G.prog, G.respostas, G.casosResp, G.feedbacks, G.ganhos] = r
  } catch (e) { $('raiz').innerHTML = `<div class="pagina"><div class="msg erro">${esc(e.message)}</div></div>`; return }
  G.eu = SESSAO.email
  const meu = G.perfis.find(p => p.email === G.eu)
  if (meu && meu.trocar_senha) return telaSenhaNova(carregar)
  window.onhashchange = rota
  rota()
}

// ── contas ──
const estagiarios = () => G.perfis.filter(p => p.perfil === 'estagiario' && p.ativo)
const nomeDe = email => (G.perfis.find(p => p.email === email) || {}).nome || email.split('@')[0]
const etapasDaT = tid => G.etapas.filter(e => e.trilha_id === tid).sort((a, b) => a.ordem - b.ordem || a.id - b.id)
const etapasAtivas = () => G.etapas.filter(e => e.ativo !== false && (G.trilhas.find(t => t.id === e.trilha_id) || {}).ativo !== false)
const progDe = (email, eid) => G.prog.find(p => p.email === email && p.etapa_id === eid)
const feitasDe = email => G.prog.filter(p => p.email === email && p.concluida_em).length
function acertoPrimeira(email) {   // % de acerto na 1ª tentativa de cada etapa
  const r = G.respostas.filter(x => (!email || x.email === email) && (x.tentativa || 1) === 1)
  return r.length ? Math.round(r.filter(x => x.correta).length / r.length * 100) : null
}
function ultimaAtividade(email) {
  const d = [...G.prog.filter(p => p.email === email).map(p => p.atualizado_em), ...G.respostas.filter(r => r.email === email).map(r => r.criado_em)].filter(Boolean).sort()
  return d[d.length - 1] || null
}
const pendentes = () => G.casosResp.filter(r => !r.devolutiva)
const tituloEtapa = id => { const e = G.etapas.find(x => x.id === id); return e ? e.titulo : '(etapa removida)' }
const trilhaDaEtapa = id => { const e = G.etapas.find(x => x.id === id); return e && G.trilhas.find(t => t.id === e.trilha_id) }
const corPct = p => p === null ? '' : p >= 80 ? 'ok' : p >= 60 ? 'alerta' : 'ruim'

// ── moldura ──
const NAV = [['painel', '📊', 'Painel'], ['erros', '❗', 'Perguntas que mais erram'], ['casos', '🧩', 'Casos para comentar'], ['feedbacks', '🗣️', 'Feedbacks'],
  ['conteudo', '✏️', 'Conteúdo'], ['biblioteca', '📚', 'Biblioteca'], ['selos', '🏅', 'Selos e níveis'], ['acessos', '🔐', 'Acessos']]
function moldura(ativo, html) {
  const np = pendentes().length
  $('raiz').innerHTML = `<div class="layout-g"><aside class="lateral">
      <a class="marca" href="#/painel"><span class="marca-xicara">☕</span><span>Trilha<b>Fomento</b></span></a>
      ${NAV.map(([r, ic, t]) => `<button class="nav ${ativo === r ? 'ativo' : ''}" onclick="location.hash='#/${r}'"><span>${ic}</span>${t}${r === 'casos' && np ? `<span class="bolha">${np}</span>` : ''}</button>`).join('')}
      <div class="pe">${esc(G.eu)}<br><button onclick="location.href='index.html'">Ver como estagiário ↗</button><button onclick="modalTrocarSenha()">🔑 Trocar senha</button><button onclick="sair()">Sair</button></div>
    </aside><main class="conteudo-g">${html}</main></div>`
  window.scrollTo(0, 0)
}
function rota() {
  const [, pag, ...resto] = (location.hash || '#/painel').split('/')
  const id = decodeURIComponent(resto.join('/'))
  const f = { estagiario: () => telaEstagiario(id), erros: telaErros, casos: telaCasos, feedbacks: telaFeedbacks, conteudo: telaConteudo, etapa: () => telaEditarEtapa(+id),
    biblioteca: telaBiblioteca, selos: telaSelos, acessos: telaAcessos }[pag] || telaPainel
  f()
}
async function recarregar(depois) { await carregar(true); if (depois) depois() }

// ════════════ PAINEL ════════════
function telaPainel() {
  const est = estagiarios(), total = etapasAtivas().length
  const notas = G.feedbacks.map(f => f.nota).filter(Boolean)
  const media = notas.length ? (notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(1).replace('.', ',') : '—'
  const ac = acertoPrimeira()
  const parados = est.filter(p => { const u = ultimaAtividade(p.email); return !u || (Date.now() - new Date(u)) / 864e5 > 7 })
  moldura('painel', `<div class="cab"><div><h1>Painel</h1><p class="sub">Como a turma está indo nas trilhas.</p></div>
      <div class="dir"><button class="btn" onclick="recarregar()">↻ Atualizar</button></div></div>
    <div class="kpis">
      <div class="kpi destaque"><div class="v">${est.length}</div><div class="r">estagiários ativos</div></div>
      <div class="kpi"><div class="v">${G.prog.filter(p => p.concluida_em).length}</div><div class="r">etapas concluídas (de ${total} por pessoa)</div></div>
      <div class="kpi"><div class="v">${ac === null ? '—' : ac + '%'}</div><div class="r">acerto na 1ª tentativa</div></div>
      <div class="kpi"><div class="v">${pendentes().length}</div><div class="r">casos esperando devolutiva</div></div>
      <div class="kpi"><div class="v">${media}</div><div class="r">nota média das etapas (1 a 5)</div></div>
    </div>
    ${pendentes().length ? `<div class="aviso" style="margin-bottom:16px">🧩 Há <b>${pendentes().length}</b> caso${pendentes().length > 1 ? 's' : ''} prático${pendentes().length > 1 ? 's' : ''} esperando o seu comentário. <a href="#/casos">Comentar agora</a></div>` : ''}
    ${parados.length && est.length ? `<div class="aviso" style="margin-bottom:16px;background:var(--papel-2);border-color:var(--linha-2);color:var(--tinta-2)">💤 Sem atividade há mais de 7 dias: ${parados.map(p => `<b>${esc(p.nome || p.email)}</b>`).join(', ')}</div>` : ''}
    <div class="tabela-wrap"><table class="t"><thead><tr><th>Estagiário</th><th>Nível</th><th>Progresso</th><th>Acerto 1ª tentativa</th><th>Casos</th><th>Última atividade</th></tr></thead><tbody>
    ${est.map(p => {
      const f = feitasDe(p.email), { atual } = nivelDe(G.niveis, f), a = acertoPrimeira(p.email)
      const cs = G.casosResp.filter(r => r.email === p.email), cp = cs.filter(r => !r.devolutiva).length
      return `<tr class="clica" onclick="location.hash='#/estagiario/${encodeURIComponent(p.email)}'">
        <td><div class="pessoa"><span class="avatar">${esc((p.nome || p.email).slice(0, 1).toUpperCase())}</span><div><b>${esc(p.nome || p.email)}</b><div class="sub" style="margin:0">${esc(p.turma || p.email)}</div></div></div></td>
        <td>${esc(atual.emoji)} ${esc(atual.nome)}</td>
        <td><div class="mini-barra"><div class="barra"><i style="width:${total ? f / total * 100 : 0}%"></i></div><b>${f}/${total}</b></div></td>
        <td>${a === null ? '<span class="sub">—</span>' : `<span class="chip ${corPct(a)}">${a}%</span>`}</td>
        <td>${cs.length} enviado${cs.length !== 1 ? 's' : ''}${cp ? ` · <span class="chip alerta">${cp} sem devolutiva</span>` : ''}</td>
        <td>${tempoAtras(ultimaAtividade(p.email))}</td></tr>`
    }).join('') || `<tr><td colspan="6" class="vazio">Nenhum estagiário cadastrado. Cadastre em <a href="#/acessos">🔐 Acessos</a>.</td></tr>`}
    </tbody></table></div>`)
}

// ── um estagiário ──
function telaEstagiario(email) {
  const p = G.perfis.find(x => x.email === email); if (!p) return (location.hash = '#/painel')
  const f = feitasDe(email), { atual } = nivelDe(G.niveis, f)
  const cs = G.casosResp.filter(r => r.email === email), fbs = G.feedbacks.filter(x => x.email === email)
  const selos = G.ganhos.filter(g => g.email === email).map(g => G.selos.find(s => s.id === g.selo_id)).filter(Boolean)
  const st = (v, txt) => v ? `<span class="st" style="color:var(--verde)">${txt || '✓'}</span>` : '<span class="st" style="color:var(--linha-2)">—</span>'
  moldura('painel', `<button class="voltar" onclick="location.hash='#/painel'">← Painel</button>
    <div class="cab"><div class="pessoa"><span class="avatar" style="width:56px;height:56px;font-size:22px">${esc((p.nome || email).slice(0, 1).toUpperCase())}</span>
      <div><h1>${esc(p.nome || email)}</h1><p class="sub">${esc(email)}${p.turma ? ' · ' + esc(p.turma) : ''} · ${esc(atual.emoji)} ${esc(atual.nome)} · ${f} etapa${f !== 1 ? 's' : ''} concluída${f !== 1 ? 's' : ''}</p></div></div></div>
    <div class="cartao"><h2>Etapas</h2><div class="mapa-etapas">
      ${G.trilhas.filter(t => t.ativo !== false).map(t => `<div class="mapa-trilha"><h3>${esc(t.emoji)} ${esc(t.titulo)}</h3>
        <div class="mapa-linha cab"><span>Etapa</span><span class="st">Leitura</span><span class="st">Quiz</span><span class="st">Caso</span><span class="st">Feedback</span><span class="st">Concluída</span></div>
        ${etapasDaT(t.id).filter(e => e.ativo !== false).map(e => {
          const pr = progDe(email, e.id) || {}
          const q = pr.quiz_total ? `${pr.quiz_acertos}/${pr.quiz_total}${pr.quiz_tentativas > 1 ? ` <small>(${pr.quiz_tentativas}×)</small>` : ''}` : ''
          return `<div class="mapa-linha"><span>${esc(e.titulo)}</span>${st(pr.leitura_ok)}<span class="st" style="color:${pr.quiz_ok ? 'var(--verde)' : pr.quiz_total ? 'var(--vermelho)' : 'var(--linha-2)'}">${q || '—'}</span>${st(pr.caso_ok)}${st(pr.feedback_ok)}${st(pr.concluida_em, pr.concluida_em ? dataBR(pr.concluida_em) : '')}</div>`
        }).join('')}</div>`).join('')}</div></div>
    <div class="secao-tit"><h2>Casos práticos</h2><span class="sub">${cs.length}</span></div>
    <div class="lista">${cs.map(r => blocoCaso(r, true)).join('') || '<div class="vazio">Nenhum caso enviado ainda.</div>'}</div>
    <div class="secao-tit"><h2>Feedbacks</h2></div>
    <div class="lista">${fbs.map(x => `<div class="item"><div class="ic" style="background:var(--ouro-claro);color:var(--ouro)">${'★'.repeat(x.nota || 0)}</div><div><h3>${esc(tituloEtapa(x.etapa_id))}</h3><p>${esc(x.texto || '(sem comentário)')}</p></div><div class="dir sub">${dataHoraBR(x.criado_em)}</div></div>`).join('') || '<div class="vazio">Nenhum feedback ainda.</div>'}</div>
    <div class="secao-tit"><h2>Selos</h2></div>
    <div class="selos-faixa">${selos.map(s => `<div class="selo"><span class="selo-emoji">${esc(s.emoji)}</span><h3>${esc(s.titulo)}</h3></div>`).join('') || '<div class="sub">Nenhum selo ainda.</div>'}</div>`)
}

// ════════════ PERGUNTAS QUE MAIS ERRAM ════════════
function telaErros() {
  const porQ = {}
  G.respostas.forEach(r => { const o = porQ[r.questao_id] ||= { n: 0, erros: 0, errou: {} }; o.n++; if (!r.correta) { o.erros++; o.errou[r.alternativa] = (o.errou[r.alternativa] || 0) + 1 } })
  const linhas = Object.entries(porQ).map(([qid, o]) => ({ q: G.questoes.find(x => x.id === +qid), ...o, pct: Math.round(o.erros / o.n * 100) }))
    .filter(x => x.q && x.n >= 1).sort((a, b) => b.pct - a.pct || b.n - a.n)
  moldura('erros', `<div class="cab"><div><h1>Perguntas que mais erram</h1><p class="sub">Se muita gente erra a mesma pergunta, ou a leitura não explicou bem, ou a pergunta está confusa — ou o próprio processo está mal entendido na casa.</p></div></div>
    <div class="tabela-wrap"><table class="t"><thead><tr><th>Pergunta</th><th>Etapa</th><th>Respostas</th><th>Erro</th><th>Resposta errada mais marcada</th><th></th></tr></thead><tbody>
    ${linhas.map(x => { const top = Object.entries(x.errou).sort((a, b) => b[1] - a[1])[0]; const t = trilhaDaEtapa(x.q.etapa_id)
      return `<tr><td style="max-width:380px"><b>${esc(x.q.enunciado)}</b></td><td class="sub">${esc(t ? t.emoji : '')} ${esc(tituloEtapa(x.q.etapa_id))}</td><td>${x.n}</td>
        <td><div class="mini-barra" style="min-width:150px"><div class="erro-barra" style="flex:1"><i style="width:${x.pct}%"></i></div><b>${x.pct}%</b></div></td>
        <td class="sub">${top ? `“${esc(top[0])}” <b>(${top[1]}×)</b>` : '—'}</td>
        <td><button class="btn p" onclick="location.hash='#/etapa/${x.q.etapa_id}'; setTimeout(() => abaEtapa('questoes', ${x.q.id}), 50)">Editar</button></td></tr>` }).join('')
      || '<tr><td colspan="6" class="vazio">Ainda não há respostas de quiz.</td></tr>'}</tbody></table></div>`)
}

// ════════════ CASOS PARA COMENTAR ════════════
let filtroCasos = 'pendentes'
function blocoCaso(r, compacto) {
  const c = G.casos.find(x => x.id === r.caso_id) || {}
  return `<div class="cartao" id="cr-${r.id}">
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${compacto ? '' : `<div class="pessoa"><span class="avatar">${esc(nomeDe(r.email).slice(0, 1).toUpperCase())}</span><b>${esc(nomeDe(r.email))}</b></div>`}
      <span class="chip azul">🧩 ${esc(c.titulo || 'Caso')}</span><span class="sub" style="margin:0">${esc(tituloEtapa(r.etapa_id))} · ${dataHoraBR(r.criado_em)}</span>
      ${r.devolutiva ? '<span class="chip ok" style="margin-left:auto">comentado</span>' : '<span class="chip alerta" style="margin-left:auto">esperando</span>'}</div>
    ${c.situacao ? `<details style="margin-top:10px"><summary class="sub" style="cursor:pointer">Ver a situação e o que se esperava</summary><div class="caso-sit"><p>${md(c.situacao)}</p></div><p><b>${esc(c.pergunta || '')}</b></p>${c.orientacao ? `<div class="esperado"><b>O que se esperava:</b><br>${md(c.orientacao)}</div>` : ''}</details>` : ''}
    <p class="sub" style="margin-top:12px">Resposta:</p><div class="minha-resp">${esc(r.texto)}</div>
    ${r.devolutiva ? `<div class="devolutiva"><b>💬 ${esc(r.devolutiva_por || '')}</b> · ${dataHoraBR(r.devolutiva_em)}${r.lida ? ' · <span class="sub">lida</span>' : ''}<br>${md(r.devolutiva)}</div>
      <div class="acoes" style="margin-top:8px"><button class="btn p" onclick="editarDevolutiva(${r.id})">Editar comentário</button></div>`
      : `<label>Seu comentário para ${esc(primeiroNome(nomeDe(r.email)))}<textarea id="dv-${r.id}" placeholder="O que acertou, o que faltou, a dica para a próxima…"></textarea></label>
      <div class="acoes" style="margin-top:10px"><button class="btn pri" onclick="enviarDevolutiva(${r.id})">Enviar comentário</button></div>`}</div>`
}
function telaCasos() {
  const lista = filtroCasos === 'pendentes' ? pendentes() : G.casosResp.filter(r => r.devolutiva)
  moldura('casos', `<div class="cab"><div><h1>Casos para comentar</h1><p class="sub">A resposta escrita de cada estagiário. O seu comentário aparece para ele em "Devolutivas".</p></div></div>
    <div class="abas-mini"><button class="${filtroCasos === 'pendentes' ? 'ativo' : ''}" onclick="filtroCasos='pendentes'; telaCasos()">Esperando (${pendentes().length})</button>
      <button class="${filtroCasos === 'feitos' ? 'ativo' : ''}" onclick="filtroCasos='feitos'; telaCasos()">Comentados (${G.casosResp.length - pendentes().length})</button></div>
    <div class="lista">${lista.map(r => blocoCaso(r)).join('') || `<div class="vazio">${filtroCasos === 'pendentes' ? '🎉 Nenhum caso esperando comentário.' : 'Nenhum comentado ainda.'}</div>`}</div>`)
}
async function enviarDevolutiva(id) {
  const txt = ($('dv-' + id).value || '').trim(); if (!txt) return toast('Escreva o comentário.', true)
  try {
    await api(`tr_casos_respostas?id=eq.${id}`, { method: 'PATCH', prefer: 'return=minimal', body: { devolutiva: txt, devolutiva_por: nomeDe(G.eu), devolutiva_em: new Date().toISOString(), lida: false } })
    Object.assign(G.casosResp.find(r => r.id === id), { devolutiva: txt, devolutiva_por: nomeDe(G.eu), devolutiva_em: new Date().toISOString(), lida: false })
    toast('✓ Comentário enviado'); rota()
  } catch (e) { toast(e.message, true) }
}
function editarDevolutiva(id) {
  const r = G.casosResp.find(x => x.id === id)
  abrirModal(`<h2>Editar comentário</h2><label>Comentário<textarea id="dv-ed">${esc(r.devolutiva)}</textarea></label>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" onclick="salvarDevolutivaEditada(${id})">Salvar</button></div>`)
}
async function salvarDevolutivaEditada(id) {
  const txt = $('dv-ed').value.trim(); if (!txt) return toast('Escreva o comentário.', true)
  try {
    await api(`tr_casos_respostas?id=eq.${id}`, { method: 'PATCH', prefer: 'return=minimal', body: { devolutiva: txt, devolutiva_em: new Date().toISOString(), lida: false } })
    Object.assign(G.casosResp.find(r => r.id === id), { devolutiva: txt, devolutiva_em: new Date().toISOString(), lida: false })
    fecharModal(); toast('✓ Comentário atualizado'); rota()
  } catch (e) { toast(e.message, true) }
}

// ════════════ FEEDBACKS ════════════
function telaFeedbacks() {
  const porE = {}
  G.feedbacks.forEach(f => { const o = porE[f.etapa_id] ||= { n: 0, soma: 0 }; o.n++; o.soma += f.nota || 0 })
  const ranking = Object.entries(porE).map(([eid, o]) => ({ eid: +eid, n: o.n, media: o.soma / o.n })).sort((a, b) => a.media - b.media)
  moldura('feedbacks', `<div class="cab"><div><h1>Feedbacks</h1><p class="sub">O que os estagiários acharam de cada etapa. As piores notas aparecem primeiro: é por onde melhorar.</p></div></div>
    <div class="tabela-wrap" style="margin-bottom:22px"><table class="t"><thead><tr><th>Etapa</th><th>Trilha</th><th>Respostas</th><th>Nota média</th></tr></thead><tbody>
      ${ranking.map(x => { const t = trilhaDaEtapa(x.eid); return `<tr><td><b>${esc(tituloEtapa(x.eid))}</b></td><td>${esc(t ? t.emoji + ' ' + t.titulo : '')}</td><td>${x.n}</td>
        <td><span class="chip ${x.media >= 4 ? 'ok' : x.media >= 3 ? 'alerta' : 'ruim'}">${'★'.repeat(Math.round(x.media))} ${x.media.toFixed(1).replace('.', ',')}</span></td></tr>` }).join('') || '<tr><td colspan="4" class="vazio">Nenhum feedback ainda.</td></tr>'}
    </tbody></table></div>
    <h2 style="margin-bottom:12px">Comentários</h2>
    <div class="lista">${G.feedbacks.filter(f => f.texto).map(f => `<div class="item"><div class="ic" style="background:var(--ouro-claro);color:var(--ouro);font-size:13px">${f.nota}★</div>
      <div><h3>${esc(nomeDe(f.email))} · <span class="sub">${esc(tituloEtapa(f.etapa_id))}</span></h3><p>${esc(f.texto)}</p></div><div class="dir sub">${dataHoraBR(f.criado_em)}</div></div>`).join('') || '<div class="vazio">Nenhum comentário escrito ainda.</div>'}</div>`)
}

// ════════════ CONTEÚDO ════════════
function telaConteudo() {
  const ts = [...G.trilhas].sort((a, b) => a.ordem - b.ordem || a.id - b.id)
  moldura('conteudo', `<div class="cab"><div><h1>Conteúdo</h1><p class="sub">Trilhas, etapas, cartões de leitura, perguntas e casos. Tudo que mudar aqui aparece na hora para os estagiários.</p></div>
      <div class="dir"><button class="btn" onclick="modalImportar()">📥 Importar JSON</button><button class="btn" onclick="exportarJSON()">📤 Baixar cópia</button><button class="btn pri" onclick="modalTrilha()">+ Nova trilha</button></div></div>
    ${ts.map(t => { const es = etapasDaT(t.id); return `<div class="trilha-ed" style="--c:${esc(t.cor)};${t.ativo === false ? 'opacity:.55' : ''}">
      <div class="trilha-ed-cab"><span style="font-size:28px">${esc(t.emoji)}</span><div><h3>${esc(t.titulo)}</h3><div class="sub" style="margin:0">${esc(t.descricao)}</div></div>
        ${t.ativo === false ? '<span class="chip">oculta</span>' : ''}
        <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap"><button class="btn p" onclick="moverTrilha(${t.id},-1)" title="Subir">↑</button><button class="btn p" onclick="moverTrilha(${t.id},1)" title="Descer">↓</button>
          <button class="btn p" onclick="modalTrilha(${t.id})">Editar</button><button class="btn p" onclick="novaEtapa(${t.id})">+ Etapa</button><button class="btn p perigo" onclick="excluirTrilha(${t.id})">Excluir</button></div></div>
      <div class="editor-lista" style="margin-top:12px">${es.map((e, i) => { const nq = G.questoes.filter(q => q.etapa_id === e.id).length, nc = G.casos.filter(c => c.etapa_id === e.id).length
        return `<div class="linha-ed" style="${e.ativo === false ? 'opacity:.55' : ''}"><span class="ord">${i + 1}</span><div class="meio"><b>${esc(e.titulo)}</b>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><span class="chip">📖 ${(e.cards || []).length} cartões</span><span class="chip ${nq ? '' : 'alerta'}">❓ ${nq} perguntas</span><span class="chip">🧩 ${nc} casos</span>${e.pdf ? '<span class="chip azul">📄 PDF</span>' : ''}${e.ativo === false ? '<span class="chip">oculta</span>' : ''}${e.fonte ? `<span class="chip" title="Fonte">📌 ${esc(e.fonte.slice(0, 40))}</span>` : ''}</div></div>
          <div class="bt"><button class="btn p" onclick="moverEtapa(${e.id},-1)">↑</button><button class="btn p" onclick="moverEtapa(${e.id},1)">↓</button><button class="btn p azul" onclick="location.hash='#/etapa/${e.id}'">Editar</button></div></div>` }).join('') || '<div class="sub">Nenhuma etapa. Clique em "+ Etapa".</div>'}</div></div>` }).join('') || '<div class="vazio">Nenhuma trilha. Crie uma ou importe o JSON.</div>'}`)
}
function modalTrilha(id) {
  const t = id ? G.trilhas.find(x => x.id === id) : { titulo: '', descricao: '', emoji: '📘', cor: '#1F4FD8', ativo: true }
  abrirModal(`<h2>${id ? 'Editar trilha' : 'Nova trilha'}</h2>
    <div class="duas"><label>Título<input id="tt-tit" value="${esc(t.titulo)}"></label><div class="duas"><label>Emoji<input id="tt-emo" value="${esc(t.emoji)}" maxlength="4"></label><label>Cor<input id="tt-cor" type="color" value="${esc(t.cor)}" style="height:46px;padding:4px"></label></div></div>
    <label>Descrição<textarea id="tt-desc" style="min-height:70px">${esc(t.descricao)}</textarea></label>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="tt-ativo" style="width:auto" ${t.ativo !== false ? 'checked' : ''}> Visível para os estagiários</label>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" onclick="salvarTrilha(${id || 0})">Salvar</button></div>`)
}
async function salvarTrilha(id) {
  const corpo = { titulo: $('tt-tit').value.trim(), descricao: $('tt-desc').value.trim(), emoji: $('tt-emo').value.trim() || '📘', cor: $('tt-cor').value, ativo: $('tt-ativo').checked, atualizado_em: new Date().toISOString() }
  if (!corpo.titulo) return toast('Dê um título.', true)
  try {
    if (id) await api(`tr_trilhas?id=eq.${id}`, { method: 'PATCH', prefer: 'return=minimal', body: corpo })
    else await api('tr_trilhas', { method: 'POST', prefer: 'return=minimal', body: { ...corpo, ordem: Math.max(0, ...G.trilhas.map(t => t.ordem || 0)) + 1 } })
    fecharModal(); toast('✓ Trilha salva'); recarregar()
  } catch (e) { toast(e.message, true) }
}
async function excluirTrilha(id) {
  const t = G.trilhas.find(x => x.id === id), n = etapasDaT(id).length
  if (!confirm(`Excluir a trilha "${t.titulo}" com ${n} etapa(s), perguntas, casos e o progresso dos estagiários nela?\n\nSe for só por um tempo, edite e desmarque "Visível".`)) return
  try { await api(`tr_trilhas?id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' }); toast('✓ Excluída'); recarregar() } catch (e) { toast(e.message, true) }
}
async function trocarOrdem(tabela, lista, id, d) {
  const i = lista.findIndex(x => x.id === id), j = i + d
  if (j < 0 || j >= lista.length) return
  const novo = [...lista]; [novo[i], novo[j]] = [novo[j], novo[i]]
  try { await Promise.all(novo.map((x, k) => x.ordem !== k + 1 ? api(`${tabela}?id=eq.${x.id}`, { method: 'PATCH', prefer: 'return=minimal', body: { ordem: k + 1 } }) : null)); recarregar() }
  catch (e) { toast(e.message, true) }
}
const moverTrilha = (id, d) => trocarOrdem('tr_trilhas', [...G.trilhas].sort((a, b) => a.ordem - b.ordem || a.id - b.id), id, d)
const moverEtapa = (id, d) => { const e = G.etapas.find(x => x.id === id); trocarOrdem('tr_etapas', etapasDaT(e.trilha_id), id, d) }
async function novaEtapa(tid) {
  try {
    const [e] = await api('tr_etapas', { method: 'POST', prefer: 'return=representation', body: { trilha_id: tid, titulo: 'Nova etapa', resumo: '', cards: [], ordem: etapasDaT(tid).length + 1 } })
    await recarregar(); location.hash = '#/etapa/' + e.id
  } catch (er) { toast(er.message, true) }
}

// ── editar uma etapa (página com abas) ──
let ABA_ETAPA = 'dados', ED = null
function telaEditarEtapa(id) {
  const e = G.etapas.find(x => x.id === id); if (!e) return (location.hash = '#/conteudo')
  if (!ED || ED.id !== id) { ED = { id, cards: JSON.parse(JSON.stringify(e.cards || [])), sujo: false }; ABA_ETAPA = 'dados' }
  const t = G.trilhas.find(x => x.id === e.trilha_id)
  const nq = G.questoes.filter(q => q.etapa_id === id).length, nc = G.casos.filter(c => c.etapa_id === id).length
  moldura('conteudo', `<button class="voltar" onclick="location.hash='#/conteudo'">← Conteúdo</button>
    <div class="cab"><div><span class="chip" style="background:${esc(t.cor)};color:#fff">${esc(t.emoji)} ${esc(t.titulo)}</span><h1 style="margin-top:8px">${esc(e.titulo)}</h1></div>
      <div class="dir"><a class="btn" href="index.html#/etapa/${id}" target="_blank">👁 Ver como estagiário</a><button class="btn perigo" onclick="excluirEtapa(${id})">Excluir etapa</button></div></div>
    <div class="abas-mini">${[['dados', 'Dados e PDF'], ['cards', `Cartões (${ED.cards.length})`], ['questoes', `Perguntas (${nq})`], ['casos', `Casos (${nc})`]].map(([a, t]) =>
      `<button class="${ABA_ETAPA === a ? 'ativo' : ''}" onclick="abaEtapa('${a}')">${t}</button>`).join('')}</div>
    <div id="aba-etapa"></div>`)
  desenharAbaEtapa()
}
function abaEtapa(a, foco) { ABA_ETAPA = a; telaEditarEtapa(ED.id); if (foco) setTimeout(() => { const el = $('q-' + foco); if (el) { el.scrollIntoView({ block: 'center' }); el.open = true } }, 60) }
function desenharAbaEtapa() {
  const e = G.etapas.find(x => x.id === ED.id), el = $('aba-etapa')
  if (ABA_ETAPA === 'dados') {
    el.innerHTML = `<div class="cartao">
      <label>Título<input id="ee-tit" value="${esc(e.titulo)}"></label>
      <label>Resumo (aparece na trilha)<input id="ee-res" value="${esc(e.resumo)}"></label>
      <div class="duas"><label>Fonte (de onde veio a regra)<input id="ee-fonte" value="${esc(e.fonte || '')}" placeholder="Ex.: Política de Crédito, item 4.2 (versão 2026)"></label>
        <label>Nota mínima no quiz (%)<input id="ee-nota" type="number" min="0" max="100" value="${e.nota_minima ?? 70}"></label></div>
      <label>Material completo (PDF)</label>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px">
        ${e.pdf ? `<span class="chip azul">📄 ${esc(ehArquivo(e.pdf) ? e.pdf.split('/').pop().replace(/^\d+-/, '') : e.pdf)}</span><button class="btn p" onclick="abrirArquivo(G.etapas.find(x => x.id === ${e.id}).pdf)">Abrir</button><button class="btn p perigo" onclick="salvarEtapa({ pdf: '' })">Tirar</button>` : '<span class="sub" style="margin:0">Nenhum PDF.</span>'}
        <label class="btn p" style="margin:0">📤 Enviar PDF<input type="file" accept="application/pdf" hidden onchange="subirPdfEtapa(this.files[0])"></label>
        <button class="btn p" onclick="const u = prompt('Cole o link do material:'); if (u) salvarEtapa({ pdf: u.trim() })">🔗 Usar um link</button></div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:16px"><input type="checkbox" id="ee-ativo" style="width:auto" ${e.ativo !== false ? 'checked' : ''}> Visível para os estagiários</label>
      <div class="acoes"><button class="btn pri" onclick="salvarEtapa({ titulo: $('ee-tit').value.trim(), resumo: $('ee-res').value.trim(), fonte: $('ee-fonte').value.trim(), nota_minima: +$('ee-nota').value || 70, ativo: $('ee-ativo').checked })">Salvar</button></div></div>`
  } else if (ABA_ETAPA === 'cards') {
    el.innerHTML = `<p class="sub" style="margin-bottom:12px">Uma ideia por cartão, texto curto. Use <b>**negrito**</b> para destacar (fica marcado de amarelo). Links viram clicáveis.</p>
      <div id="cards-ed">${ED.cards.map((c, i) => `<div class="cartao" style="margin-bottom:10px;padding:16px">
        <div style="display:flex;gap:8px;align-items:center"><b class="sub" style="margin:0">Cartão ${i + 1}</b><div style="margin-left:auto;display:flex;gap:4px">
          <button class="btn p" onclick="moverCard(${i},-1)">↑</button><button class="btn p" onclick="moverCard(${i},1)">↓</button><button class="btn p perigo" onclick="tirarCard(${i})">✕</button></div></div>
        <label>Título<input value="${esc(c.titulo)}" oninput="ED.cards[${i}].titulo=this.value; ED.sujo=true"></label>
        <label>Texto<textarea style="min-height:90px" oninput="ED.cards[${i}].texto=this.value; ED.sujo=true">${esc(c.texto)}</textarea></label></div>`).join('')}</div>
      <div class="acoes" style="justify-content:space-between"><button class="btn" onclick="ED.cards.push({ titulo: '', texto: '' }); ED.sujo=true; desenharAbaEtapa()">+ Cartão</button>
        <button class="btn pri" onclick="salvarEtapa({ cards: ED.cards.filter(c => c.titulo.trim() || c.texto.trim()) })">Salvar cartões</button></div>`
  } else if (ABA_ETAPA === 'questoes') {
    const qs = G.questoes.filter(q => q.etapa_id === ED.id).sort((a, b) => a.ordem - b.ordem || a.id - b.id)
    el.innerHTML = `<p class="sub" style="margin-bottom:12px">Cada alternativa tem a sua explicação: ela aparece quando o estagiário responde (por que está certa ou errada). As alternativas são embaralhadas para cada pessoa.</p>
      ${qs.map((q, i) => formQuestao(q, i)).join('')}
      <div class="acoes" style="justify-content:flex-start"><button class="btn" onclick="novaQuestao()">+ Pergunta</button></div>`
  } else {
    const cs = G.casos.filter(c => c.etapa_id === ED.id).sort((a, b) => a.ordem - b.ordem || a.id - b.id)
    el.innerHTML = `<p class="sub" style="margin-bottom:12px">Uma situação real para o estagiário escrever o que faria. Ele vê "o que se esperava" depois de enviar, e você comenta em "Casos para comentar".</p>
      ${cs.map(c => `<div class="cartao" style="margin-bottom:12px">
        <label>Título<input id="c-tit-${c.id}" value="${esc(c.titulo)}"></label>
        <label>Situação<textarea id="c-sit-${c.id}">${esc(c.situacao)}</textarea></label>
        <label>Pergunta<input id="c-per-${c.id}" value="${esc(c.pergunta)}"></label>
        <label>O que se esperava (aparece depois que ele envia)<textarea id="c-ori-${c.id}">${esc(c.orientacao)}</textarea></label>
        <div class="acoes"><button class="btn perigo" onclick="excluirItem('tr_casos', ${c.id}, 'caso')">Excluir</button><button class="btn pri" onclick="salvarCaso(${c.id})">Salvar caso</button></div></div>`).join('')}
      <div class="acoes" style="justify-content:flex-start"><button class="btn" onclick="novoCaso()">+ Caso prático</button></div>`
  }
}
function formQuestao(q, i) {
  const alts = q.alternativas || []
  const erros = G.respostas.filter(r => r.questao_id === q.id), pct = erros.length ? Math.round(erros.filter(r => !r.correta).length / erros.length * 100) : null
  return `<details class="cartao" id="q-${q.id}" style="margin-bottom:10px;padding:16px" ${!q.enunciado ? 'open' : ''}>
    <summary style="cursor:pointer;display:flex;gap:10px;align-items:center"><b class="sub" style="margin:0">${i + 1}.</b><b style="flex:1">${esc(q.enunciado || '(nova pergunta)')}</b>
      ${pct !== null ? `<span class="chip ${pct > 40 ? 'ruim' : pct > 20 ? 'alerta' : 'ok'}">${pct}% erram</span>` : ''}${q.ativo === false ? '<span class="chip">oculta</span>' : ''}</summary>
    <label>Pergunta<textarea id="q-enun-${q.id}" style="min-height:60px">${esc(q.enunciado)}</textarea></label>
    <div id="q-alts-${q.id}">${alts.map((a, k) => altEd(q.id, k, a)).join('')}</div>
    <button class="btn p" style="margin-top:8px" onclick="maisAlt(${q.id})">+ Alternativa</button>
    <div class="duas"><label>Fonte<input id="q-fonte-${q.id}" value="${esc(q.fonte || '')}"></label>
      <label style="display:flex;gap:8px;align-items:center;margin-top:34px"><input type="checkbox" id="q-ativo-${q.id}" style="width:auto" ${q.ativo !== false ? 'checked' : ''}> Visível</label></div>
    <div class="acoes"><button class="btn perigo" onclick="excluirItem('tr_questoes', ${q.id}, 'pergunta')">Excluir</button><button class="btn pri" onclick="salvarQuestao(${q.id})">Salvar pergunta</button></div></details>`
}
const altEd = (qid, k, a) => `<div class="alt-ed"><input type="radio" name="certa-${qid}" ${a.correta ? 'checked' : ''} title="Esta é a certa">
  <div><input class="alt-txt" value="${esc(a.texto)}" placeholder="Alternativa ${k + 1}"><textarea class="alt-exp" placeholder="Por que está ${a.correta ? 'certa' : 'certa ou errada'}?" style="margin-top:6px">${esc(a.explicacao || '')}</textarea>
  <button class="link" style="color:var(--vermelho);padding:2px 0" onclick="this.closest('.alt-ed').remove()">tirar alternativa</button></div></div>`
function maisAlt(qid) { const box = $('q-alts-' + qid); box.insertAdjacentHTML('beforeend', altEd(qid, box.children.length, { texto: '', correta: false, explicacao: '' })) }
async function salvarQuestao(id) {
  const alts = [...$('q-alts-' + id).querySelectorAll('.alt-ed')].map(d => ({ texto: d.querySelector('.alt-txt').value.trim(), correta: d.querySelector('input[type=radio]').checked, explicacao: d.querySelector('.alt-exp').value.trim() })).filter(a => a.texto)
  const enunciado = $('q-enun-' + id).value.trim()
  if (!enunciado) return toast('Escreva a pergunta.', true)
  if (alts.length < 2) return toast('Coloque pelo menos 2 alternativas.', true)
  if (alts.filter(a => a.correta).length !== 1) return toast('Marque exatamente 1 alternativa certa (bolinha).', true)
  if (alts.some(a => !a.explicacao) && !confirm('Há alternativas sem explicação. A explicação é o que ensina — salvar mesmo assim?')) return
  try { await api(`tr_questoes?id=eq.${id}`, { method: 'PATCH', prefer: 'return=minimal', body: { enunciado, alternativas: alts, fonte: $('q-fonte-' + id).value.trim(), ativo: $('q-ativo-' + id).checked, atualizado_em: new Date().toISOString() } })
    toast('✓ Pergunta salva'); recarregar(() => abaEtapa('questoes', id)) } catch (e) { toast(e.message, true) }
}
async function novaQuestao() {
  try {
    const [q] = await api('tr_questoes', { method: 'POST', prefer: 'return=representation', body: { etapa_id: ED.id, enunciado: '', ordem: G.questoes.filter(x => x.etapa_id === ED.id).length + 1,
      alternativas: [{ texto: '', correta: true, explicacao: '' }, { texto: '', correta: false, explicacao: '' }, { texto: '', correta: false, explicacao: '' }, { texto: '', correta: false, explicacao: '' }], fonte: (G.etapas.find(x => x.id === ED.id) || {}).fonte || '' } })
    recarregar(() => abaEtapa('questoes', q.id))
  } catch (e) { toast(e.message, true) }
}
async function novoCaso() {
  try { await api('tr_casos', { method: 'POST', prefer: 'return=minimal', body: { etapa_id: ED.id, titulo: 'Novo caso', ordem: G.casos.filter(x => x.etapa_id === ED.id).length + 1 } }); recarregar(() => abaEtapa('casos')) }
  catch (e) { toast(e.message, true) }
}
async function salvarCaso(id) {
  const g = k => $(`c-${k}-${id}`).value.trim()
  try { await api(`tr_casos?id=eq.${id}`, { method: 'PATCH', prefer: 'return=minimal', body: { titulo: g('tit'), situacao: g('sit'), pergunta: g('per'), orientacao: g('ori'), atualizado_em: new Date().toISOString() } })
    toast('✓ Caso salvo'); recarregar(() => abaEtapa('casos')) } catch (e) { toast(e.message, true) }
}
async function excluirItem(tabela, id, nome) {
  if (!confirm(`Excluir esta ${nome}? As respostas dos estagiários a ela também saem.`)) return
  try { await api(`${tabela}?id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' }); toast('✓ Excluída'); recarregar(() => abaEtapa(ABA_ETAPA)) } catch (e) { toast(e.message, true) }
}
function moverCard(i, d) { const j = i + d; if (j < 0 || j >= ED.cards.length) return; [ED.cards[i], ED.cards[j]] = [ED.cards[j], ED.cards[i]]; ED.sujo = true; desenharAbaEtapa() }
function tirarCard(i) { ED.cards.splice(i, 1); ED.sujo = true; desenharAbaEtapa() }
async function salvarEtapa(campos) {
  try {
    await api(`tr_etapas?id=eq.${ED.id}`, { method: 'PATCH', prefer: 'return=minimal', body: { ...campos, atualizado_em: new Date().toISOString() } })
    toast('✓ Salvo'); const aba = ABA_ETAPA; ED = null; await recarregar(); abaEtapa(aba)
  } catch (e) { toast(e.message, true) }
}
async function subirPdfEtapa(file) {
  if (!file) return
  toast('Enviando o PDF…')
  try { const v = await enviarArquivo('etapas/' + ED.id, file); await salvarEtapa({ pdf: v }) }
  catch (e) { toast(/bucket|not found/i.test(e.message) ? 'O espaço de arquivos ainda não existe: rode o treinamento.sql de novo no Supabase.' : e.message, true) }
}
async function excluirEtapa(id) {
  if (!confirm('Excluir esta etapa com cartões, perguntas, casos e o progresso dos estagiários nela?')) return
  try { await api(`tr_etapas?id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' }); ED = null; toast('✓ Excluída'); location.hash = '#/conteudo'; recarregar() } catch (e) { toast(e.message, true) }
}

// ── importar / exportar ──
function conteudoJSON() {
  return { trilhas: [...G.trilhas].sort((a, b) => a.ordem - b.ordem).map(t => ({ titulo: t.titulo, descricao: t.descricao, emoji: t.emoji, cor: t.cor,
    etapas: etapasDaT(t.id).map(e => ({ titulo: e.titulo, resumo: e.resumo, fonte: e.fonte, pdf: e.pdf, nota_minima: e.nota_minima, cards: e.cards,
      questoes: G.questoes.filter(q => q.etapa_id === e.id).map(q => ({ enunciado: q.enunciado, alternativas: q.alternativas, fonte: q.fonte })),
      casos: G.casos.filter(c => c.etapa_id === e.id).map(c => ({ titulo: c.titulo, situacao: c.situacao, pergunta: c.pergunta, orientacao: c.orientacao })) })) })),
    selos: G.selos.map(s => ({ emoji: s.emoji, titulo: s.titulo, frase: s.frase, gatilho: s.gatilho })), niveis: G.niveis.map(n => ({ emoji: n.emoji, nome: n.nome, etapas_min: n.etapas_min, frase: n.frase })) }
}
function exportarJSON() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(conteudoJSON(), null, 1)], { type: 'application/json' }))
  a.download = `trilha-conteudo-${new Date().toISOString().slice(0, 10)}.json`; a.click()
}
let IMPORT = null
function modalImportar() {
  IMPORT = null
  abrirModal(`<h2>📥 Importar conteúdo</h2><p class="sub">Cole o JSON (por exemplo, o que o Claude gerou a partir da política de crédito) ou escolha o arquivo.</p>
    <label>Arquivo<input type="file" accept=".json" onchange="this.files[0] && this.files[0].text().then(t => { $('imp-txt').value = t; lerImport() })"></label>
    <label>ou cole aqui<textarea id="imp-txt" class="mono" style="min-height:150px" oninput="lerImport()"></textarea></label>
    <div id="imp-res"></div>
    <label style="display:flex;gap:8px;align-items:center"><input type="radio" name="imp-modo" value="adicionar" checked style="width:auto"> Adicionar (trilha com o mesmo nome recebe as etapas novas no fim)</label>
    <label style="display:flex;gap:8px;align-items:center;margin-top:6px"><input type="radio" name="imp-modo" value="substituir" style="width:auto"> Substituir tudo (apaga as trilhas atuais e o progresso nelas)</label>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="imp-ok" disabled onclick="importar()">Importar</button></div>`, { largo: true })
}
function lerImport() {
  let t = $('imp-txt').value.trim(); IMPORT = null; $('imp-ok').disabled = true
  if (!t) return ($('imp-res').innerHTML = '')
  const m = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (m) t = m[1]
  const i = t.indexOf('{'), j = t.lastIndexOf('}'); if (i > 0 || j < t.length - 1) t = t.slice(i, j + 1)
  try {
    const d = JSON.parse(t); if (!Array.isArray(d.trilhas)) throw new Error('não achei a lista "trilhas"')
    const ne = d.trilhas.reduce((s, x) => s + (x.etapas || []).length, 0), nq = d.trilhas.reduce((s, x) => s + (x.etapas || []).reduce((a, e) => a + (e.questoes || []).length, 0), 0)
    const ruins = d.trilhas.flatMap(x => (x.etapas || []).flatMap(e => (e.questoes || []).filter(q => (q.alternativas || []).filter(a => a.correta).length !== 1).map(q => q.enunciado)))
    IMPORT = d
    $('imp-res').innerHTML = `<div class="msg info">Li <b>${d.trilhas.length}</b> trilha(s), <b>${ne}</b> etapa(s) e <b>${nq}</b> pergunta(s)${d.selos ? `, ${d.selos.length} selos` : ''}${d.niveis ? `, ${d.niveis.length} níveis` : ''}: ${d.trilhas.map(x => esc(x.titulo)).join(' · ')}</div>
      ${ruins.length ? `<div class="msg erro">${ruins.length} pergunta(s) sem exatamente 1 alternativa certa: ${ruins.slice(0, 3).map(esc).join(' · ')}</div>` : ''}`
    $('imp-ok').disabled = false
  } catch (e) { $('imp-res').innerHTML = `<div class="msg erro">Não consegui ler: ${esc(e.message)}</div>` }
}
async function importar() {
  const modo = document.querySelector('input[name=imp-modo]:checked').value
  if (modo === 'substituir' && !confirm('Apagar TODAS as trilhas atuais (e o progresso dos estagiários nelas) e colocar as do arquivo? Antes eu baixo uma cópia do que existe hoje.')) return
  if (modo === 'substituir') exportarJSON()
  $('imp-ok').disabled = true; $('imp-ok').textContent = 'Importando…'
  try { const r = await rpc('tr_importar', { dados: IMPORT, modo }); fecharModal(); toast(`✓ ${r.etapas} etapa(s), ${r.questoes} pergunta(s) e ${r.casos} caso(s) importados`); recarregar() }
  catch (e) { toast(e.message, true); $('imp-ok').disabled = false; $('imp-ok').textContent = 'Importar' }
}

// ════════════ BIBLIOTECA ════════════
function telaBiblioteca() {
  moldura('biblioteca', `<div class="cab"><div><h1>Biblioteca</h1><p class="sub">Política de crédito, manuais e outros PDFs para consulta. Ficam num espaço privado: só quem tem login vê.</p></div>
      <div class="dir"><button class="btn pri" onclick="modalMaterial()">+ Material</button></div></div>
    <div class="lista">${G.materiais.map(m => `<div class="item" style="${m.ativo === false ? 'opacity:.55' : ''}"><div class="ic">📄</div><div><h3>${esc(m.titulo)}</h3><p>${esc(m.descricao || '')}</p></div>
      <div class="dir" style="display:flex;gap:6px">${m.arquivo ? `<button class="btn p" onclick='abrirArquivo(${JSON.stringify(m.arquivo)})'>Abrir</button>` : ''}<button class="btn p" onclick="modalMaterial(${m.id})">Editar</button><button class="btn p perigo" onclick="excluirMaterial(${m.id})">Excluir</button></div></div>`).join('')
      || '<div class="vazio">📚 Nenhum material ainda. Comece pela política de crédito.</div>'}</div>`)
}
function modalMaterial(id) {
  const m = id ? G.materiais.find(x => x.id === id) : { titulo: '', descricao: '', arquivo: '', ativo: true }
  abrirModal(`<h2>${id ? 'Editar material' : 'Novo material'}</h2>
    <label>Título<input id="m-tit" value="${esc(m.titulo)}" placeholder="Ex.: Política de Crédito 2026"></label>
    <label>Descrição<input id="m-desc" value="${esc(m.descricao || '')}"></label>
    <label>Arquivo PDF ${m.arquivo ? `<span class="chip azul">já tem: ${esc(m.arquivo.split('/').pop().replace(/^\d+-/, ''))}</span>` : ''}<input type="file" id="m-arq" accept="application/pdf"></label>
    <label>ou um link<input id="m-link" value="${esc(ehArquivo(m.arquivo) ? '' : m.arquivo || '')}" placeholder="https://…"></label>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="m-ativo" style="width:auto" ${m.ativo !== false ? 'checked' : ''}> Visível</label>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="m-ok" onclick="salvarMaterial(${id || 0})">Salvar</button></div>`)
}
async function salvarMaterial(id) {
  const atual = id ? G.materiais.find(x => x.id === id) : {}
  const corpo = { titulo: $('m-tit').value.trim(), descricao: $('m-desc').value.trim(), ativo: $('m-ativo').checked, atualizado_em: new Date().toISOString() }
  if (!corpo.titulo) return toast('Dê um título.', true)
  $('m-ok').disabled = true
  try {
    const f = $('m-arq').files[0]
    corpo.arquivo = f ? await enviarArquivo('biblioteca', f) : ($('m-link').value.trim() || atual.arquivo || '')
    if (id) await api(`tr_materiais?id=eq.${id}`, { method: 'PATCH', prefer: 'return=minimal', body: corpo })
    else await api('tr_materiais', { method: 'POST', prefer: 'return=minimal', body: { ...corpo, ordem: G.materiais.length + 1 } })
    fecharModal(); toast('✓ Material salvo'); recarregar()
  } catch (e) { toast(/bucket|not found/i.test(e.message) ? 'O espaço de arquivos ainda não existe: rode o treinamento.sql de novo no Supabase.' : e.message, true); $('m-ok').disabled = false }
}
async function excluirMaterial(id) { if (!confirm('Excluir este material da biblioteca?')) return; try { await api(`tr_materiais?id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' }); recarregar() } catch (e) { toast(e.message, true) } }

// ════════════ SELOS E NÍVEIS ════════════
const GATILHOS = () => [['primeira_etapa', 'Concluir a primeira etapa'], ['quiz_perfeito', 'Gabaritar um quiz'], ['caso_enviado', 'Enviar um caso prático'], ['feedback', 'Dar um feedback'],
  ...[...G.trilhas].sort((a, b) => a.ordem - b.ordem).map(t => ['trilha:' + t.ordem, `Concluir a trilha ${t.emoji} ${t.titulo}`]), ['todas_trilhas', 'Concluir todas as trilhas']]
function telaSelos() {
  moldura('selos', `<div class="cab"><div><h1>Selos e níveis</h1><p class="sub">As recompensas irônicas. Nenhuma vale dinheiro; todas valem a glória.</p></div>
      <div class="dir"><button class="btn pri" onclick="modalSelo()">+ Selo</button></div></div>
    <div class="selos">${G.selos.map(s => `<div class="selo" style="${s.ativo === false ? 'opacity:.5' : ''}"><span class="selo-emoji">${esc(s.emoji)}</span><h3>${esc(s.titulo)}</h3><p>${esc(s.frase)}</p>
      <small>${esc((GATILHOS().find(g => g[0] === s.gatilho) || [, s.gatilho])[1])} · ${G.ganhos.filter(g => g.selo_id === s.id).length} ganharam</small>
      <div style="margin-top:10px"><button class="btn p" onclick="modalSelo(${s.id})">Editar</button></div></div>`).join('')}</div>
    <div class="secao-tit"><h2>Níveis</h2><span class="sub">pelo número de etapas concluídas</span><button class="btn p" style="margin-left:auto" onclick="modalNivel()">+ Nível</button></div>
    <div class="lista">${[...G.niveis].sort((a, b) => a.etapas_min - b.etapas_min).map(n => `<div class="item"><div class="ic" style="background:var(--creme);font-size:24px">${esc(n.emoji)}</div>
      <div><h3>${esc(n.nome)}</h3><p>${esc(n.frase || '')} · a partir de ${n.etapas_min} etapa(s)</p></div>
      <div class="dir" style="display:flex;gap:6px"><button class="btn p" onclick="modalNivel(${n.id})">Editar</button><button class="btn p perigo" onclick="excluirNivel(${n.id})">Excluir</button></div></div>`).join('')}</div>`)
}
function modalSelo(id) {
  const s = id ? G.selos.find(x => x.id === id) : { emoji: '🏅', titulo: '', frase: '', gatilho: '', ativo: true }
  const usados = G.selos.filter(x => x.id !== id).map(x => x.gatilho)
  abrirModal(`<h2>${id ? 'Editar selo' : 'Novo selo'}</h2>
    <div class="duas"><label>Título<input id="s-tit" value="${esc(s.titulo)}"></label><label>Emoji<input id="s-emo" value="${esc(s.emoji)}" maxlength="4"></label></div>
    <label>Frase irônica<input id="s-fr" value="${esc(s.frase)}" placeholder="Você ganhou um café da máquina! (é de graça)"></label>
    <label>Quando ganha<select id="s-gat">${GATILHOS().map(([v, t]) => `<option value="${v}" ${v === s.gatilho ? 'selected' : ''} ${usados.includes(v) ? 'disabled' : ''}>${esc(t)}${usados.includes(v) ? ' (já tem selo)' : ''}</option>`).join('')}</select></label>
    <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="s-ativo" style="width:auto" ${s.ativo !== false ? 'checked' : ''}> Ativo</label>
    <div class="acoes">${id ? `<button class="btn perigo" style="margin-right:auto" onclick="excluirSelo(${id})">Excluir</button>` : ''}<button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" onclick="salvarSelo(${id || 0})">Salvar</button></div>`)
}
async function salvarSelo(id) {
  const corpo = { titulo: $('s-tit').value.trim(), emoji: $('s-emo').value.trim() || '🏅', frase: $('s-fr').value.trim(), gatilho: $('s-gat').value, ativo: $('s-ativo').checked }
  if (!corpo.titulo) return toast('Dê um título.', true)
  try { if (id) await api(`tr_selos?id=eq.${id}`, { method: 'PATCH', prefer: 'return=minimal', body: corpo }); else await api('tr_selos', { method: 'POST', prefer: 'return=minimal', body: { ...corpo, ordem: G.selos.length + 1 } }); fecharModal(); recarregar() }
  catch (e) { toast(e.message, true) }
}
async function excluirSelo(id) { if (!confirm('Excluir este selo? Quem ganhou perde.')) return; try { await api(`tr_selos?id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' }); fecharModal(); recarregar() } catch (e) { toast(e.message, true) } }
function modalNivel(id) {
  const n = id ? G.niveis.find(x => x.id === id) : { emoji: '⭐', nome: '', etapas_min: 0, frase: '' }
  abrirModal(`<h2>${id ? 'Editar nível' : 'Novo nível'}</h2>
    <div class="duas"><label>Nome<input id="n-nome" value="${esc(n.nome)}"></label><div class="duas"><label>Emoji<input id="n-emo" value="${esc(n.emoji)}" maxlength="4"></label><label>A partir de (etapas)<input id="n-min" type="number" min="0" value="${n.etapas_min}"></label></div></div>
    <label>Frase<input id="n-fr" value="${esc(n.frase || '')}"></label>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" onclick="salvarNivel(${id || 0})">Salvar</button></div>`)
}
async function salvarNivel(id) {
  const corpo = { nome: $('n-nome').value.trim(), emoji: $('n-emo').value.trim() || '⭐', etapas_min: +$('n-min').value || 0, frase: $('n-fr').value.trim() }
  if (!corpo.nome) return toast('Dê um nome.', true)
  try { if (id) await api(`tr_niveis?id=eq.${id}`, { method: 'PATCH', prefer: 'return=minimal', body: corpo }); else await api('tr_niveis', { method: 'POST', prefer: 'return=minimal', body: corpo }); fecharModal(); recarregar() }
  catch (e) { toast(e.message, true) }
}
async function excluirNivel(id) { if (!confirm('Excluir este nível?')) return; try { await api(`tr_niveis?id=eq.${id}`, { method: 'DELETE', prefer: 'return=minimal' }); recarregar() } catch (e) { toast(e.message, true) } }

// ════════════ ACESSOS ════════════
// O gestor cria o login com senha provisória, redefine senha e exclui — tudo pelo painel.
async function telaAcessos() {
  const semGestor = !G.perfis.some(p => p.perfil === 'gestor' && p.ativo)
  let logins = null
  try { logins = Object.fromEntries((await rpc('tr_logins')).map(l => [l.email, l])) } catch (e) { logins = null }
  const situacaoLogin = p => {
    if (!logins) return '<span class="chip" title="Rode o acessos.sql no Supabase">?</span>'
    const l = logins[p.email]
    if (!l || !l.tem_login) return '<span class="chip ruim">sem login</span>'
    if (p.trocar_senha) return `<span class="chip" title="Ainda não criou a própria senha">senha provisória${l.ultimo_acesso ? '' : ' · nunca entrou'}</span>`
    return l.ultimo_acesso ? `<span class="chip ok" title="Último acesso">entrou ${tempoAtras(l.ultimo_acesso)}</span>` : '<span class="chip">nunca entrou</span>'
  }
  moldura('acessos', `<div class="cab"><div><h1>Acessos</h1><p class="sub"><b>Estagiário</b> faz as trilhas. <b>Gestor</b> vê tudo, comenta e edita o conteúdo. Você cria o login e a senha provisória aqui mesmo; no primeiro acesso a pessoa troca pela dela.</p></div>
      <div class="dir"><button class="btn pri" onclick="modalPessoa()">+ Pessoa</button></div></div>
    ${semGestor ? `<div class="aviso" style="margin-bottom:16px">⚠️ Ainda não há gestor cadastrado: enquanto isso, <b>qualquer login entra como gestor</b>. <button class="btn p pri" style="margin-left:8px" onclick="meCadastrar()">Me cadastrar como gestor</button></div>` : ''}
    ${logins ? '' : `<div class="aviso" style="margin-bottom:16px">⚠️ Falta preparar o banco para criar logins pelo painel: rode o <b>acessos.sql</b> uma vez no Supabase (SQL Editor).</div>`}
    <div class="tabela-wrap"><table class="t"><thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Turma</th><th>Login</th><th>Situação</th><th></th></tr></thead><tbody>
    ${[...G.perfis].sort((a, b) => a.perfil.localeCompare(b.perfil) || (a.nome || '').localeCompare(b.nome || '')).map(p => `<tr style="${p.ativo ? '' : 'opacity:.5'}">
      <td><b>${esc(p.nome)}</b>${p.email === G.eu ? ' <span class="chip ok">você</span>' : ''}</td><td class="mono">${esc(p.email)}</td>
      <td>${p.perfil === 'gestor' ? '<span class="chip azul">Gestor</span>' : '<span class="chip">Estagiário</span>'}</td><td>${esc(p.turma || '')}</td>
      <td>${situacaoLogin(p)}</td>
      <td>${p.ativo ? '<span class="chip ok">ativo</span>' : '<span class="chip">desativado</span>'}</td>
      <td style="white-space:nowrap;text-align:right"><button class="btn p" onclick="modalPessoa('${esc(p.email)}')">Editar</button>
        ${p.email === G.eu ? `<button class="btn p" onclick="modalTrocarSenha()">🔑 Minha senha</button>`
          : `<button class="btn p" onclick="modalSenha('${esc(p.email)}')" title="Gera uma senha provisória nova">🔑 Nova senha</button>
             <button class="btn p" onclick="excluirPessoa('${esc(p.email)}')" title="Excluir pessoa">🗑</button>`}</td></tr>`).join('') || '<tr><td colspan="7" class="vazio">Ninguém cadastrado.</td></tr>'}
    </tbody></table></div>
    <p class="sub" style="margin-top:14px">Esqueceu a senha? Clique em <b>🔑 Nova senha</b>, passe a senha provisória para a pessoa e ela cria a dela ao entrar. Para tirar o acesso sem apagar o histórico, use <b>Editar → desmarcar Ativo</b>.</p>`)
}
const unicoGestor = email => { const g = G.perfis.filter(p => p.perfil === 'gestor' && p.ativo); return g.length === 1 && g[0].email === email }
async function meCadastrar() {
  try { await api('tr_perfis?on_conflict=email', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { email: G.eu, nome: G.eu.split('@')[0], perfil: 'gestor', ativo: true } }); toast('✓ Você é gestor'); recarregar() }
  catch (e) { toast(e.message, true) }
}
function modalPessoa(email) {
  const p = email ? G.perfis.find(x => x.email === email) : { email: '', nome: '', perfil: 'estagiario', turma: '', ativo: true }
  abrirModal(`<h2>${email ? 'Editar pessoa' : 'Nova pessoa'}</h2>
    <div class="duas"><label>Nome<input id="p-nome" value="${esc(p.nome)}"></label><label>E-mail<input id="p-email" type="email" value="${esc(p.email)}" ${email ? 'disabled' : ''}></label></div>
    <div class="duas"><label>Perfil<select id="p-perfil"><option value="estagiario" ${p.perfil === 'estagiario' ? 'selected' : ''}>Estagiário</option><option value="gestor" ${p.perfil === 'gestor' ? 'selected' : ''}>Gestor</option></select></label>
      <label>Turma (opcional)<input id="p-turma" value="${esc(p.turma || '')}" placeholder="Ex.: Turma jan/2027"></label></div>
    ${email ? `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="p-ativo" style="width:auto" ${p.ativo ? 'checked' : ''}> Ativo (pode entrar)</label>`
      : `<label>Senha provisória<div style="display:flex;gap:8px"><input id="p-senha" class="mono" autocomplete="off" value="${gerarSenha()}"><button type="button" class="btn" onclick="$('p-senha').value=gerarSenha()" title="Gerar outra">↻</button></div></label>
         <p class="sub" style="margin:-4px 0 0">O login é criado na hora. No primeiro acesso a pessoa troca pela senha dela.</p>`}
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="p-ok" onclick="salvarPessoa(${email ? `'${esc(email)}'` : ''})">${email ? 'Salvar' : 'Criar acesso'}</button></div>`)
}
async function salvarPessoa(emailEd) {
  const email = (emailEd || $('p-email').value).trim().toLowerCase(), perfil = $('p-perfil').value, nome = $('p-nome').value.trim()
  const ativo = emailEd ? $('p-ativo').checked : true, senha = emailEd ? '' : $('p-senha').value.trim()
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return toast('E-mail inválido.', true)
  if (!nome) return toast('Coloque o nome.', true)
  if (!emailEd && senha.length < 8) return toast('A senha provisória precisa de 8 caracteres.', true)
  if (emailEd && unicoGestor(email) && (perfil !== 'gestor' || !ativo)) return toast('Este é o único gestor: cadastre outro antes.', true)
  if (!emailEd && G.perfis.some(p => p.email === email)) return toast('Esse e-mail já está cadastrado: use Editar.', true)
  $('p-ok').disabled = true
  try {
    await api('tr_perfis?on_conflict=email', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: { email, nome, perfil, turma: $('p-turma').value.trim(), ativo } })
    if (emailEd) { fecharModal(); toast('✓ Salvo'); return recarregar() }
    let r
    try { r = await rpc('tr_definir_login', { p_email: email, p_senha: senha }) }
    catch (e) { fecharModal(); toast('Acesso liberado, mas o login não foi criado: ' + (/tr_definir_login|PGRST202/.test(e.message) ? 'falta rodar o acessos.sql no Supabase.' : e.message), true); return recarregar() }
    await recarregar()
    if (r === 'outro_sistema') return abrirModal(`<h2>✓ Acesso liberado</h2><p><b>${esc(email)}</b> já tinha login em outro sistema da Fomento. É só entrar na trilha com a mesma senha de sempre.</p><div class="acoes"><button class="btn pri" onclick="fecharModal()">Ok</button></div>`)
    modalCredenciais(email, nome, senha, 'Acesso criado')
  } catch (e) { toast(e.message, true); if ($('p-ok')) $('p-ok').disabled = false }
}
function modalSenha(email) {
  const p = G.perfis.find(x => x.email === email) || { nome: email }
  abrirModal(`<h2>🔑 Nova senha provisória</h2><p class="sub">${esc(p.nome)} · ${esc(email)}</p>
    <label>Senha provisória<div style="display:flex;gap:8px"><input id="s-senha" class="mono" autocomplete="off" value="${gerarSenha()}"><button type="button" class="btn" onclick="$('s-senha').value=gerarSenha()" title="Gerar outra">↻</button></div></label>
    <p class="sub">A senha antiga para de funcionar na hora. Quando entrar, a pessoa cria a dela.</p>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Cancelar</button><button class="btn pri" id="s-ok">Definir senha</button></div>`)
  $('s-ok').onclick = async () => {
    const senha = $('s-senha').value.trim()
    if (senha.length < 8) return toast('Use pelo menos 8 caracteres.', true)
    $('s-ok').disabled = true
    try {
      const r = await rpc('tr_definir_login', { p_email: email, p_senha: senha })
      await recarregar()
      if (r === 'outro_sistema') return abrirModal(`<h2>Essa conta é de outro sistema</h2><p>O login de <b>${esc(email)}</b> foi criado em outro sistema da Fomento, então a senha não é trocada por aqui (para não mexer no acesso dele lá). Ele usa a mesma senha de sempre.</p><div class="acoes"><button class="btn pri" onclick="fecharModal()">Ok</button></div>`)
      modalCredenciais(email, p.nome, senha, r === 'criado' ? 'Login criado' : 'Senha redefinida')
    } catch (e) { toast(/tr_definir_login|PGRST202/.test(e.message) ? 'Falta rodar o acessos.sql no Supabase.' : e.message, true); $('s-ok').disabled = false }
  }
}
function modalCredenciais(email, nome, senha, titulo) {
  const site = URL_AQUI().replace(/gestor\.html.*$/, '').replace(/#.*$/, '')
  const texto = `Oi, ${(nome || '').split(' ')[0] || 'tudo bem'}! Seu acesso à Trilha Fomento:\n${site}\nE-mail: ${email}\nSenha provisória: ${senha}\nNo primeiro acesso você cria a sua própria senha.`
  abrirModal(`<h2>✓ ${esc(titulo)}</h2><p class="sub">Passe estes dados para a pessoa. A senha provisória não aparece de novo depois que você fechar.</p>
    <div class="cartao" style="background:var(--papel);margin:12px 0"><div class="mono" style="white-space:pre-wrap;line-height:1.7">${esc(texto)}</div></div>
    <div class="acoes"><button class="btn" onclick="fecharModal()">Fechar</button><button class="btn pri" id="c-copiar">📋 Copiar mensagem</button></div>`)
  $('c-copiar').onclick = async () => { try { await navigator.clipboard.writeText(texto); toast('✓ Copiado: é só colar no Teams ou WhatsApp') } catch (e) { toast('Não consegui copiar: selecione o texto e copie.', true) } }
}
async function excluirPessoa(email) {
  const p = G.perfis.find(x => x.email === email) || { nome: email }
  if (unicoGestor(email)) return toast('Este é o único gestor: cadastre outro antes.', true)
  if (!confirm(`Excluir ${p.nome} (${email})?\n\nO acesso à trilha é removido e, se o login foi criado por este painel, ele é apagado também. O histórico (respostas, casos) continua no painel.\n\nSó quer bloquear por um tempo? Use Editar → desmarcar Ativo.`)) return
  try { const r = await rpc('tr_excluir_pessoa', { p_email: email }); toast(r === 'login_apagado' ? '✓ Pessoa e login excluídos' : '✓ Acesso removido'); recarregar() }
  catch (e) { toast(/tr_excluir_pessoa|PGRST202/.test(e.message) ? 'Falta rodar o acessos.sql no Supabase.' : e.message, true) }
}
