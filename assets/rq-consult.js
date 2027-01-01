/* RQ · Consultoria (exclusivo da RQ): contador responsável, números do mês com comentário,
   monitor do Simples (faixa, sublimite, Fator R), atas com plano de ação, estudos e recomendações.
   Usado pelo painel da equipe (/admin) e pelo portal do cliente (/portal). Dados em db.consult[cliente]. */
(function () {
  var R = window.RQC = {};
  var e = function (s) { return NX.esc ? NX.esc(s) : String(s == null ? '' : s); };
  var brl = function (n) { return (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  var pct = function (v, d) { return (v * 100).toFixed(d == null ? 1 : d).replace('.', ',') + '%'; };
  var fd = function (d) { return d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—'; };
  var addDays = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  var mesLbl = function (m) { var M = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']; return M[+m.slice(5) - 1] + '/' + m.slice(2, 4); };
  R.FAIXAS = [180000, 360000, 720000, 1800000, 3600000, 4800000];

  R.de = function (db, cid) { db.consult = db.consult || {}; var c = db.consult[cid] = db.consult[cid] || {}; c.numeros = c.numeros || []; c.coment = c.coment || {}; c.estudos = c.estudos || []; c.recs = c.recs || []; return c; };
  R.consultor = function (db, cid) { var c = R.de(db, cid), s = (db.staff || []).filter(function (x) { return x.id === c.consultor; })[0]; if (s) return s; /* sem consultor definido: Consultoria é do Ricardo */ var ric = (db.staff || []).filter(function (x) { return /^ricardo/i.test(x.nome || '') && x.ativo !== false; })[0]; return ric || (db.staff || [])[0] || null; };

  /* dados de exemplo só no protótipo */
  R.seed = function (db) {
    if (db.rqcV || (window.NX && NX.realMode)) return false; db.rqcV = 1;
    var hoje = NX.ym();
    (db.clients || []).forEach(function (cl, k) {
      var C = R.de(db, cl.id), T = cl.trib || {}, base = [118000, 96000, 410000][k] || 60000, fp = [0.31, 0.3, 0.12][k] || 0.25;
      C.consultor = (db.staff[k % 2 ? 2 : 0] || db.staff[0]).id;
      if (!cl.honorario) cl.honorario = [1890, 2650, 5400][k] || 1500;
      for (var i = 12; i >= 1; i--) { var m = NX.shiftMonth(hoje, -i), s = 1 + 0.07 * Math.sin(i) + (12 - i) * 0.012, rec = Math.round(base * s), fol = Math.round(rec * fp);
        var imp = T.regime === 'SN' ? Math.round(rec * 0.115) : T.regime === 'LP' ? Math.round(rec * 0.1133 + fol * 0.278) : Math.round(rec * 0.092 + fol * 0.278);
        C.numeros.push({ comp: m, receita: rec, folha: fol, impostos: imp, despesas: Math.round(rec * 0.31) }); }
      if (T.regime === 'SN') { T.rbt12 = C.numeros.reduce(function (a, n) { return a + n.receita; }, 0); T.folha12 = C.numeros.reduce(function (a, n) { return a + n.folha; }, 0); }
      var ult = C.numeros[C.numeros.length - 1].comp;
      if (k === 0) {
        C.coment[ult] = { texto: 'Faturamento cresceu em relação ao mês anterior, puxado pelos convênios. A carga tributária ficou estável porque o Fator R se manteve acima de 28%. Vale revisar os fornecedores de materiais na próxima reunião.', autor: C.consultor, em: new Date().toISOString() };
        C.estudos.push({ id: NX.uid(), tipo: 'regime', titulo: 'Planejamento tributário ' + (+hoje.slice(0, 4) + 1) + ' — Simples × Lucro Presumido', data: NX.today(), autor: C.consultor,
          cenarios: [{ nome: 'Simples Nacional — Anexo III', valor: Math.round(T.rbt12 * 0.1365), obs: 'CPP já incluída no DAS' }, { nome: 'Lucro Presumido com equiparação hospitalar', valor: Math.round(T.rbt12 * 0.0893 + T.folha12 * 0.278), obs: 'IRPJ/CSLL reduzidos + PIS/COFINS + ISS + INSS patronal' }],
          conclusao: 'Recomendação: permanecer no Simples Nacional (Anexo III), mantendo o Fator R acima de 28%.' });
        C.recs.push({ id: NX.uid(), titulo: 'Antecipe a compra de equipamentos para dezembro', texto: 'Se a clínica pretende comprar o novo ultrassom em 2027, antecipar pode ajudar o fluxo de caixa. Vamos conversar sobre financiamento × compra à vista.', prioridade: 'media', status: 'nova', em: new Date().toISOString(), autor: C.consultor });
      }
    });
    db.meetings = db.meetings || [];
    if (db.clients[0]) db.meetings.push({ id: NX.uid(), titulo: 'Reunião consultiva do trimestre', data: addDays(-20), ini: '10:00', fim: '11:00', cliente: db.clients[0].id, part: [db.staff[0].id], local: 'Google Meet',
      ata: { status: 'final', publicada: true, resumo: 'Analisamos os números do trimestre: faturamento crescendo e carga tributária estável. Combinamos revisar os contratos com convênios e preparar o planejamento tributário do próximo ano.', decisoes: ['Manter o Simples Nacional no próximo ano'], pendencias: [{ texto: 'Enviar os contratos dos convênios', resp: 'cliente', prazo: addDays(-5) }, { texto: 'Preparar o estudo tributário anual', resp: db.staff[0].id, prazo: addDays(10) }] } });
    return true;
  };

  /* monitor do Simples a partir dos números (ou dos dados fiscais da ficha) */
  R.simples = function (db, cl) {
    var T = cl.trib || {}; if (T.regime !== 'SN') return null;
    var ns = R.de(db, cl.id).numeros.slice(-12), rbt = ns.length ? ns.reduce(function (a, n) { return a + n.receita; }, 0) : +T.rbt12 || 0, fol = ns.length ? ns.reduce(function (a, n) { return a + n.folha; }, 0) : +T.folha12 || 0;
    if (!rbt) return null;
    var comercio = T.anexo === 'I' || T.anexo === 'II', usaFR = !comercio && T.fatorR !== false;
    var cur = NX.calcSimples({ regime: 'SN', anexo: T.anexo || 'III', fatorR: usaFR, rbt12: rbt, folha12: fol }) || {};
    var a3 = usaFR ? NX.calcSimples({ regime: 'SN', anexo: 'III', fatorR: false, rbt12: rbt, folha12: fol }) : null, a5 = usaFR ? NX.calcSimples({ regime: 'SN', anexo: 'V', fatorR: false, rbt12: rbt, folha12: fol }) : null;
    var fr = rbt ? fol / rbt : 0, m3 = ns.slice(-3), media = m3.length ? m3.reduce(function (a, n) { return a + n.receita; }, 0) / m3.length : rbt / 12, proj = media * 12;
    var falta = usaFR ? Math.max(0, rbt * 0.28 - fol) / 12 : 0, al = [];
    if (usaFR && fr < 0.28) al.push({ n: 'alta', t: 'Fator R em ' + pct(fr) + ': a empresa paga pelo Anexo V (' + pct(a5.aliq / 100, 2) + '). Com mais ' + brl(falta) + '/mês de folha ou pró-labore iria para o Anexo III (' + pct(a3.aliq / 100, 2) + ').' });
    else if (usaFR && fr < 0.31) al.push({ n: 'media', t: 'Fator R em ' + pct(fr) + ', perto do limite de 28%. Cuidado ao reduzir pró-labore ou folha.' });
    var fx = cur.faixa || 1; if (fx <= 5 && proj > R.FAIXAS[fx - 1]) al.push({ n: 'media', t: 'No ritmo atual (média de ' + brl(media) + '/mês) a receita de 12 meses passa de ' + brl(R.FAIXAS[fx - 1]) + ' e a empresa muda para a ' + (fx + 1) + 'ª faixa.' });
    if (rbt > 3060000) al.push({ n: 'alta', t: 'Receita perto do sublimite de R$ 3,6 milhões: acima dele ISS/ICMS saem do DAS.' });
    return { rbt: rbt, fol: fol, fr: fr, usaFR: usaFR, cur: cur, a3: a3, a5: a5, proj: proj, media: media, falta: falta, alertas: al };
  };

  R.recsAuto = function (db, cl) {
    var out = [], s = R.simples(db, cl), hoje = NX.today();
    if (s) s.alertas.forEach(function (a) { out.push({ auto: true, titulo: a.n === 'alta' ? 'Atenção ao Simples Nacional' : 'Fique de olho no Simples', texto: a.t, prioridade: a.n }); });
    var venc = (db.files || []).filter(function (f) { return f.cliente === cl.id && !f.deleted && f.tipo === 'Guia' && f.status === 'pendente' && f.venc && f.venc < hoje; });
    if (venc.length) out.push({ auto: true, titulo: 'Guias vencidas', texto: venc.length + ' guia(s) vencida(s). Pague o quanto antes para reduzir multa e juros, ou peça à RQ o recálculo.', prioridade: 'alta' });
    return out;
  };
  R.PRIO = { alta: ['bad', 'Alta'], media: ['warn', 'Média'], baixa: ['info', 'Baixa'] };

  /* ---------- HTML ---------- */
  R.numerosHTML = function (db, cid, comp) {
    var ns = R.de(db, cid).numeros; if (!ns.length) return '<p class="empty">A RQ ainda não publicou os números desta empresa.</p>';
    var i = comp ? Math.max(0, ns.map(function (n) { return n.comp; }).indexOf(comp)) : ns.length - 1, n = ns[i], ant = ns[i - 1], ano = ns.filter(function (x) { return x.comp === NX.shiftMonth(n.comp, -12); })[0];
    var res = function (x) { return x ? x.receita - x.impostos - x.folha - x.despesas : 0; }, dl = function (a, b) { if (!b) return ''; var v = (a - b) / Math.abs(b); return '<small style="display:block;color:' + (v >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + (v >= 0 ? '<svg class="ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg> ' : '<svg class="ico" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg> ') + pct(Math.abs(v)) + ' vs mês anterior</small>'; };
    var ult = ns.slice(Math.max(0, i - 11), i + 1), mx = Math.max.apply(null, ult.map(function (x) { return x.receita; })), W = 640, H = 170, bw = W / ult.length;
    var svg = '<svg viewBox="0 0 ' + W + ' ' + (H + 22) + '" style="width:100%;height:auto" role="img" aria-label="Faturamento, impostos e resultado dos últimos 12 meses">' + ult.map(function (x, k) { var h = x.receita / mx * H, hi = x.impostos / mx * H, hr = Math.max(0, res(x) / mx * H), w2 = (bw - 12) / 2;
      return '<rect x="' + (k * bw + 6) + '" y="' + (H - h) + '" width="' + (bw - 12) + '" height="' + h + '" rx="4" fill="' + (x.comp === n.comp ? '#153157' : '#C9D6E8') + '"><title>' + x.comp + ': ' + brl(x.receita) + '</title></rect><rect x="' + (k * bw + 6) + '" y="' + (H - hi) + '" width="' + w2 + '" height="' + hi + '" fill="#FC8036"><title>impostos ' + brl(x.impostos) + '</title></rect><rect x="' + (k * bw + 6 + w2) + '" y="' + (H - hr) + '" width="' + w2 + '" height="' + hr + '" fill="#0F7A4D"><title>resultado ' + brl(res(x)) + '</title></rect><text x="' + (k * bw + bw / 2) + '" y="' + (H + 15) + '" text-anchor="middle" font-size="10" fill="#5B687C">' + mesLbl(x.comp) + '</text>'; }).join('') + '</svg>';
    var c = R.de(db, cid).coment[n.comp], au = c && (db.staff || []).filter(function (s) { return s.id === c.autor; })[0];
    return '<div class="row" style="margin-bottom:12px;align-items:flex-end"><label>Competência<select data-ncomp>' + ns.slice().reverse().map(function (x) { return '<option value="' + x.comp + '"' + (x.comp === n.comp ? ' selected' : '') + '>' + NX.fcomp(x.comp) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="kpis"><div class="kpi"><span>Faturamento</span><strong>' + brl(n.receita) + '</strong>' + dl(n.receita, ant && ant.receita) + (ano ? '<small style="display:block;color:var(--muted)">ano anterior ' + brl(ano.receita) + '</small>' : '') + '</div>' +
      '<div class="kpi"><span>Impostos · carga tributária</span><strong>' + pct(n.impostos / n.receita) + '</strong><small style="display:block;color:var(--muted)">' + brl(n.impostos) + '</small></div>' +
      '<div class="kpi"><span>Folha e pró-labore</span><strong>' + brl(n.folha) + '</strong><small style="display:block;color:var(--muted)">' + pct(n.folha / n.receita) + ' do faturamento</small></div>' +
      '<div class="kpi"><span>Resultado</span><strong style="color:' + (res(n) >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + brl(res(n)) + '</strong><small style="display:block;color:var(--muted)">margem ' + pct(res(n) / n.receita) + '</small>' + dl(res(n), ant && res(ant)) + '</div></div>' +
      '<div class="cols"><section class="card" style="flex:2 1 420px"><h2>Últimos 12 meses</h2><p class="help"><span style="color:#153157"><i class="lg"></i></span> faturamento · <span style="color:#FC8036"><i class="lg"></i></span> impostos · <span style="color:#0F7A4D"><i class="lg"></i></span> resultado</p>' + svg + '</section>' +
      '<section class="card" style="flex:1 1 280px;background:#153157;color:#fff;border-color:#153157"><h2 style="color:#fff">Comentário do contador</h2>' + (c ? '<p style="line-height:1.65;color:#E3EAF5">' + e(c.texto) + '</p><p style="color:#FFB487;font-size:13px">' + e(au ? au.nome : '') + ' · ' + fd(c.em) + '</p>' : '<p style="color:#C3D1E4">O comentário deste mês ainda não foi publicado.</p>') + '</section></div>';
  };

  R.simplesHTML = function (db, cl) {
    var T = cl.trib || {}; if (T.regime !== 'SN') return '<p class="empty">' + e((NX.REGIMES || {})[T.regime] || 'Regime normal') + ': o monitor do Simples não se aplica. Veja os estudos de planejamento.</p>';
    var s = R.simples(db, cl); if (!s) return '<p class="empty">Sem números suficientes. A RQ precisa lançar a receita e a folha dos últimos meses.</p>';
    var barra = function (v, max, marca, cor) { return '<div style="position:relative;height:14px;background:var(--line);border-radius:99px;margin:10px 0 6px"><i style="position:absolute;left:0;top:0;bottom:0;width:' + Math.min(100, v / max * 100) + '%;background:' + cor + ';border-radius:99px"></i>' + (marca != null ? '<span style="position:absolute;left:' + (marca / max * 100) + '%;top:-5px;bottom:-5px;width:2px;background:var(--ink)"></span>' : '') + '</div>'; };
    var ok = !s.usaFR || s.fr >= 0.28;
    return s.alertas.map(function (a) { return '<p class="tag ' + (a.n === 'alta' ? 'bad' : 'warn') + '" style="display:block;padding:10px 14px;border-radius:12px;margin:0 0 10px;font-weight:600;white-space:normal">' + e(a.t) + '</p>'; }).join('') +
      '<div class="kpis"><div class="kpi"><span>Receita de 12 meses (RBT12)</span><strong>' + brl(s.rbt) + '</strong></div><div class="kpi"><span>Faixa</span><strong>' + (s.cur.faixa || '—') + 'ª</strong></div><div class="kpi"><span>Anexo ' + e(s.cur.anexo || '') + ' · alíquota efetiva</span><strong>' + (s.cur.aliq != null ? pct(s.cur.aliq / 100, 2) : '—') + '</strong></div><div class="kpi"><span>Projeção 12 meses</span><strong>' + brl(s.proj) + '</strong></div></div>' +
      '<div class="cols"><section class="card"><h2>Fator R</h2>' + (s.usaFR ? '<p class="help">Folha + pró-labore dos últimos 12 meses ÷ faturamento. Com <b>28% ou mais</b>, serviços como medicina, odontologia e fisioterapia pagam pelo <b>Anexo III</b>; abaixo disso, pelo <b>Anexo V</b>, mais caro.</p>' + barra(s.fr, 0.5, 0.28, ok ? 'var(--ok)' : 'var(--bad)') + '<p class="help">' + pct(s.fr) + ' · a linha marca 28%</p>' +
        '<div class="kv"><span>Anexo III</span><b>' + pct(s.a3.aliq / 100, 2) + ' · ' + brl(s.rbt * s.a3.aliq / 1200) + '/mês</b><span>Anexo V</span><b>' + pct(s.a5.aliq / 100, 2) + ' · ' + brl(s.rbt * s.a5.aliq / 1200) + '/mês</b></div>' + (!ok ? '<p class="tag warn" style="display:block;margin-top:10px;padding:10px;border-radius:10px;white-space:normal">Faltam cerca de <b>' + brl(s.falta) + '/mês</b> em folha ou pró-labore para chegar a 28%. Economia estimada: <b>' + brl(s.rbt * (s.a5.aliq - s.a3.aliq) / 1200) + '/mês</b>.</p>' : '') : '<p class="help">Atividade sem Fator R (comércio ou anexo fixo).</p>') + '</section>' +
      '<section class="card"><h2>Limites do Simples</h2><p class="help">Sublimite de R$ 3,6 milhões (acima dele ISS/ICMS saem do DAS) e limite de R$ 4,8 milhões.</p>' + barra(s.rbt, 4800000, 3600000, s.rbt > 3060000 ? '#FC8036' : '#153157') + '<p class="help">' + brl(s.rbt) + ' de ' + brl(4800000) + '</p></section></div><p class="help">Estimativa para orientação (LC 123/2006). O valor oficial é o da apuração do DAS.</p>';
  };

  R.estudoHTML = function (db, x) {
    var vs = x.cenarios.map(function (c) { return +c.valor || 0; }), mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs), au = (db.staff || []).filter(function (s) { return s.id === x.autor; })[0];
    return '<section class="card"><div class="row between"><h2 style="margin:0">' + e(x.titulo) + '</h2><span class="tag info">' + (x.tipo === 'regime' ? 'Regime tributário' : x.tipo === 'prolabore' ? 'Pró-labore × lucros' : 'Estudo') + '</span></div><p class="help">' + e(au ? au.nome : '') + ' · ' + fd(x.data) + '</p>' +
      '<div class="bars">' + x.cenarios.map(function (c) { return '<div class="bar-row"><span><b>' + e(c.nome) + '</b>' + (c.obs ? '<small style="display:block;color:var(--muted)">' + e(c.obs) + '</small>' : '') + '</span><div class="bar-track"><i style="width:' + (mx ? c.valor / mx * 100 : 0) + '%;background:' + (c.valor === mn ? 'var(--ok)' : 'var(--blue)') + '"></i></div><b>' + brl(c.valor) + '/ano</b></div>'; }).join('') + '</div>' +
      (x.cenarios.length > 1 ? '<p>Diferença entre o melhor e o pior cenário: <b style="color:var(--ok)">' + brl(mx - mn) + '/ano</b></p>' : '') + '<p class="tag info" style="display:block;padding:10px 14px;border-radius:12px;white-space:normal"><b>Recomendação da RQ:</b> ' + e(x.conclusao) + '</p></section>';
  };

  R.atasHTML = function (db, cid, souCliente) {
    var nm = function (r) { if (r === 'cliente') return souCliente ? 'Você' : 'Cliente'; var s = (db.staff || []).filter(function (x) { return x.id === r; })[0]; return s ? s.nome.split(' ')[0] + ' (RQ)' : 'RQ'; };
    var l = (db.meetings || []).filter(function (m) { return m.cliente === cid; }).sort(function (a, b) { return a.data < b.data ? 1 : -1; });
    if (!l.length) return '<p class="empty">Nenhuma reunião ainda.</p>';
    return l.map(function (m) { var A = m.ata, pub = A && A.status === 'final' && (A.publicada !== false || !souCliente);
      return '<section class="card"><div class="row between"><h2 style="margin:0">' + e(m.titulo) + '</h2><span class="tag ' + (m.data < NX.today() ? 'ok' : 'info') + '">' + fd(m.data) + ' · ' + e(m.ini || '') + '</span></div>' +
        (pub ? '<h3>Ata</h3><p style="line-height:1.65">' + e(A.resumo || '') + '</p>' + ((A.decisoes || []).length ? '<h3>Decisões</h3><ul>' + A.decisoes.map(function (d) { return '<li>' + e(d) + '</li>'; }).join('') + '</ul>' : '') +
          '<h3>Plano de ação</h3>' + ((A.pendencias || []).map(function (p, i) { var atr = !p.feito && p.prazo && p.prazo < NX.today(), pode = souCliente ? p.resp === 'cliente' : true;
            return '<div class="list-item"><label style="display:flex;flex-direction:row;align-items:center;gap:10px;flex:1;min-width:0;color:var(--ink);font-weight:500;margin:0"><input type="checkbox" data-acao="' + m.id + '|' + i + '"' + (p.feito ? ' checked' : '') + (pode ? '' : ' disabled') + ' style="width:18px;height:18px;min-height:0;flex:none;margin:0"><span style="' + (p.feito ? 'text-decoration:line-through;color:var(--muted)' : '') + '">' + e(p.texto) + '<small style="display:block;color:var(--muted)">Prazo ' + fd(p.prazo) + '</small></span></label><span class="row" style="flex:none;gap:6px"><span class="tag ' + (p.resp === 'cliente' ? 'warn' : 'info') + '">' + e(nm(p.resp)) + '</span>' + (atr ? '<span class="tag bad">Atrasada</span>' : '') + '</span></div>'; }).join('') || '<p class="help">Sem ações.</p>')
          : m.data < NX.today() ? '<p class="help">A ata ainda não foi publicada.</p>' : '<p class="help">Reunião agendada · ' + e(m.local || '') + ' · ' + e(m.ini || '') + '–' + e(m.fim || '') + '</p>') + '</section>'; }).join('');
  };
  R.bindAcoes = function (root, db, persist, rerender, quem) {
    root.querySelectorAll('[data-acao]').forEach(function (cb) { cb.onchange = function () { var p = cb.getAttribute('data-acao').split('|'), m = db.meetings.filter(function (x) { return x.id === p[0]; })[0], a = m.ata.pendencias[+p[1]]; a.feito = cb.checked; a.feitoEm = new Date().toISOString(); a.feitoPor = quem || ''; persist(); rerender(); }; });
  };

  R.recsHTML = function (db, cl, souCliente, podeExcluir) {
    var C = R.de(db, cl.id), l = R.recsAuto(db, cl).concat(C.recs.filter(function (r) { return r.status !== 'arquivada'; }).sort(function (a, b) { return a.em < b.em ? 1 : -1; }));
    if (!l.length) return '<p class="empty">Nenhuma recomendação no momento.</p>';
    return l.map(function (r) { var P = R.PRIO[r.prioridade || 'baixa'] || R.PRIO.baixa, au = (db.staff || []).filter(function (s) { return s.id === r.autor; })[0];
      return '<section class="card" style="border-left:4px solid ' + (P[0] === 'bad' ? 'var(--bad)' : P[0] === 'warn' ? '#FC8036' : 'var(--blue)') + '"><div class="row between"><h2 style="margin:0">' + e(r.titulo) + '</h2><span class="tag ' + P[0] + '">' + P[1] + '</span></div><p>' + e(r.texto) + '</p><div class="row between"><small class="help">' + (r.auto ? 'Alerta automático' : e(au ? au.nome : '') + ' · ' + fd(r.em)) + '</small>' +
        (r.auto ? '' : souCliente ? '<div class="row">' + (r.status === 'nova' ? '<button class="btn b-line" data-rok="' + r.id + '">Entendi</button>' : '<span class="tag ok">Lida</span>') + '<button class="btn b-blue" data-rconv="' + r.id + '">Quero conversar</button></div>' : '<div class="row" style="gap:8px"><span class="tag ' + (r.status === 'nova' ? 'warn' : 'ok') + '">' + (r.status === 'nova' ? 'Não lida pelo cliente' : 'Lida pelo cliente') + '</span>' + (podeExcluir ? '<button class="btn b-line" data-delrec="' + r.id + '">Excluir</button>' : '') + '</div>') + '</div></section>'; }).join('');
  };
})();
