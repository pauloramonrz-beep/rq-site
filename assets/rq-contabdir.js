/* RQ — Painel da diretoria do setor contábil: balanço por exercício, lançamentos, documentação e Open Finance.
   Dados por cliente em c.contabCtl = {ent, bal:{ano:{s:'F'|'J'|'A', n}}, lanAte, lanObs, docAte, docNA, docObs, of, ofMot, obs}
   e dados gerais em db.rqCfg.contabDir = {ref:'AAAA-MM', atencao:'...'} */
(function () {
  'use strict';
  var R = window.RQCD = {};
  var CSS = '.cdir{--az:#153157;--la:#FC8035;--ci:#777577;--l1:rgba(21,49,87,.12);--l2:rgba(21,49,87,.05);color:var(--az)}' +
    '.cdir .hd{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:12px}.cdir .ref{font-size:13px;background:var(--l2);border-radius:10px;padding:6px 10px}.cdir .ref input{border:0;background:transparent;font-weight:700;min-height:0;padding:0}' +
    '.cdir .pbtn{border:1px solid var(--l1);background:#fff;color:var(--az);border-radius:999px;padding:7px 15px;font-weight:600;font-size:13px;cursor:pointer}.cdir .pbtn.on{background:var(--az);border-color:var(--az);color:#fff}' +
    '.cdir .tb{display:flex;gap:4px;overflow-x:auto;border-bottom:3px solid var(--la);margin-bottom:16px}.cdir .tb button{border:0;background:transparent;padding:10px 18px;border-radius:12px 3px 0 0;font-weight:600;color:var(--ci);cursor:pointer;white-space:nowrap}.cdir .tb button[aria-selected=true]{background:var(--az);color:#fff}' +
    '.cdir .app{display:grid;gap:18px}.cdir .lead{margin:0;color:var(--ci);max-width:85ch}' +
    '.cdir .ks{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px}.cdir .k{border:1px solid var(--l1);border-radius:16px 4px 16px 4px;padding:15px 18px;background:#fff}' +
    '.cdir .k.hl{background:var(--az);border-color:var(--az);color:#fff}.cdir .k.hl .kl,.cdir .k.hl .kv span,.cdir .k.hl .kt{color:rgba(255,255,255,.78)}.cdir .k.hl .kv{color:#fff}.cdir .k.hl .bar{background:rgba(255,255,255,.2)}.cdir .k.hl .bar i{background:#9CC0F0}' +
    '.cdir .kl{font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--ci)}.cdir .kv{font:700 30px/1.1 Inter,system-ui,sans-serif;margin-top:6px}.cdir .kv span{font-size:16px;color:var(--ci);font-weight:600}.cdir .kt{font-size:12.5px;color:var(--ci)}' +
    '.cdir .bar{height:6px;background:var(--l2);border-radius:6px;margin:10px 0 6px;overflow:hidden}.cdir .bar i{display:block;height:100%;background:var(--az)}' +
    '.cdir .at{background:rgba(21,49,87,.06);border-left:4px solid var(--az);border-radius:10px;padding:12px 18px}.cdir .at h3{margin:0 0 4px;font-size:14px}.cdir .at ul{margin:0;padding-left:18px}.cdir .at textarea{width:100%;min-height:96px}' +
    '.cdir .tools{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.cdir .tools input[type=search]{flex:1 1 220px}' +
    '.cdir .f{display:inline-flex;flex-wrap:wrap;background:var(--l2);border-radius:999px;padding:3px}.cdir .f button{border:0;background:transparent;padding:6px 13px;border-radius:999px;font-weight:600;font-size:12.5px;color:var(--az);cursor:pointer}.cdir .f button[aria-pressed=true]{background:var(--az);color:#fff}' +
    '.cdir .leg{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12.5px;color:var(--ci)}.cdir .leg .st{min-width:0;padding:2px 8px}.cdir .note{background:rgba(21,49,87,.06);border-radius:10px;padding:8px 14px;font-size:13px}' +
    '.cdir table{width:100%;border-collapse:collapse}.cdir th{text-align:left;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--ci);font-weight:600;padding:8px 10px;border-bottom:2px solid var(--az);white-space:nowrap}.cdir td{padding:8px 10px;border-bottom:1px solid var(--l1);vertical-align:middle}' +
    '.cdir td.c{color:var(--ci);width:44px}.cdir td.n{font-weight:600;min-width:180px}.cdir td.n small{display:block;font-weight:400;font-size:11.5px;color:var(--ci)}.cdir td.b{font-weight:600;white-space:nowrap}.cdir td.o{font-size:12.5px;color:var(--ci)}' +
    '.cdir .st{display:inline-block;min-width:92px;text-align:center;font-size:12px;font-weight:600;padding:4px 10px;border-radius:10px 3px 10px 3px;white-space:nowrap}.cdir .st.ok{background:var(--az);color:#fff}.cdir .st.lo{background:#fff;color:var(--az);border:1.5px solid #5B8AC9}' +
    '.cdir .st.mid{background:rgba(252,128,53,.2);color:#8A400C}.cdir .st.hi{background:#C2410C;color:#fff}.cdir .st.na{color:var(--ci);border:1px dashed var(--l1)}' +
    '.cdir .ed{border:1px solid var(--l1);border-radius:8px;padding:4px 6px;background:#fff;font-size:12.5px;max-width:100%;min-height:0}.cdir input.ed.t{width:100%;min-width:160px}.cdir .per{display:block;font-size:11.5px;color:var(--ci);margin-top:3px;white-space:nowrap}' +
    '.cdir .del{border:0;background:transparent;color:var(--ci);cursor:pointer;font-size:16px}.cdir .add{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border:1px dashed var(--l1);border-radius:12px;padding:10px 12px}';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var MS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var OF = [['ATIVADO', 'Ativado'], ['EM ANDAMENTO', 'Em andamento'], ['NÃO ATIVADO', 'Não ativado'], ['ERRO NO BANCO', 'Erro no banco'], ['ABERTURA CONTA PJ', 'Abrindo conta PJ'], ['NÃO OPTOU', 'Cliente não optou'], ['NÃO SE APLICA', 'Não se aplica (BPO Conta Azul)'], ['', 'Sem registro']];
  var OFL = {}; OF.forEach(function (o) { OFL[o[0]] = o[1]; });
  var S = { tab: 'bal', edit: false, q: '', ly: 'all', f: { bal: 'all', lan: 'all', doc: 'all', of: 'all' } };
  R.S = S;

  /* o = {D:{ref, atencao, clientes:[{id,cod,nome,...contabCtl}]}, salvar(c|null), incluir(id), remover(id), candidatos:[[id,rotulo]], podeEditar} */
  R.montar = function (el, o) {
    if (!document.getElementById('cdircss')) { var st = document.createElement('style'); st.id = 'cdircss'; st.textContent = CSS + '@media print{.side,.page-h .row,.cdir .hd,.cdir .tb,.cdir .tools,.cdir .note,.cdir .add{display:none!important}.cdir *{-webkit-print-color-adjust:exact;print-color-adjust:exact}.cdir tr{break-inside:avoid}}'; document.head.appendChild(st); }
    var D = o.D;
    var ANOS = function () { var a = [], y0 = 2023, y1 = Math.max(+D.ref.slice(0, 4), 2026); for (var y = y0; y <= y1; y++) a.push(String(y)); return a; };
    var ym = function (s) { return s ? [+s.slice(0, 4), +s.slice(5, 7)] : null; };
    var lab = function (p) { return p ? MS[p[1] - 1] + '/' + String(p[0]).slice(2) : ''; };
    var nx = function (p) { return p[1] === 12 ? [p[0] + 1, 1] : [p[0], p[1] + 1]; };
    var le = function (a, b) { return a[0] < b[0] || (a[0] === b[0] && a[1] <= b[1]); };
    var cnt = function (a, b) { return (b[0] - a[0]) * 12 + (b[1] - a[1]) + 1; };
    var REF = function () { return ym(D.ref); };
    var ent = function (c) { return ym(c.ent || '2023-01-01'); };
    var falta = function (c, ate, ini) { var s = ate ? nx(ym(ate)) : ini; if (le(s, ini)) s = ini; var r = REF(); if (!le(s, r)) return { n: 0 }; return { n: cnt(s, r), de: s, ate: r }; };
    var fx = function (n) { return n === 0 ? ['ok', 'Em dia'] : n <= 3 ? ['lo', 'Até 3 meses'] : n <= 12 ? ['mid', '4 a 12 meses'] : ['hi', 'Mais de 12 meses']; };
    var pill = function (c, t, tip) { return '<span class="st ' + c + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + t + '</span>'; };
    var ed = S.edit && o.podeEditar;
    var nameTd = function (c) { return '<td class="c">' + (c.cod ? String(c.cod).padStart(2, '0') : '—') + '</td><td class="n">' + esc(c.nome) + (ed ? '<small>cliente desde <input class="ed" type="date" data-k="ent" data-id="' + c.id + '" value="' + esc(c.ent || '') + '"></small>' : '<small>cliente desde ' + String(c.ent || '—').slice(0, 4) + '</small>') + '</td>'; };
    var kpi = function (l, v, t, bar, hl) { return '<div class="k' + (hl ? ' hl' : '') + '"><div class="kl">' + l + '</div><div class="kv">' + v + '</div>' + (bar != null ? '<div class="bar"><i style="width:' + Math.round(bar * 100) + '%"></i></div>' : '') + '<div class="kt">' + t + '</div></div>'; };
    var filt = function (t, op) { return '<div class="f">' + op.map(function (x) { return '<button data-f="' + x[0] + '" aria-pressed="' + (S.f[t] === x[0]) + '">' + x[1] + ' (' + x[2] + ')</button>'; }).join('') + '</div>'; };
    var list = function () { return D.clientes.filter(function (c) { return !S.q || (c.nome + ' ' + c.cod).toLowerCase().indexOf(S.q.toLowerCase()) > -1; }); };
    var tools = function (t) { return '<div class="tools"><input type="search" id="cdq" placeholder="Buscar cliente…" value="' + esc(S.q) + '" aria-label="Buscar cliente">' + t + '</div>'; };
    var inp = function (c, k, ph, w) { return ed ? '<input class="ed t" data-k="' + k + '" data-id="' + c.id + '" value="' + esc(c[k]) + '" placeholder="' + (ph || '') + '"' + (w ? ' style="min-width:' + w + 'px"' : '') + '>' : esc(c[k]); };
    var BL = { F: ['ok', 'Fechado'], J: ['hi', 'Ajustar'], A: ['lo', 'Em aberto'] };
    var anoAtual = function () { return String(+D.ref.slice(0, 4)); };

    function vBal() {
      var AN = ANOS(), aa = anoAtual();
      var k = AN.map(function (y) { var f = 0, j = 0, a = 0, t = 0; D.clientes.forEach(function (c) { var b = (c.bal || {})[y]; if (!b) return; t++; b.s === 'F' ? f++ : b.s === 'J' ? j++ : a++; }); return [y, f, j, a, t]; });
      var cls = function (c) { var v = Object.keys(c.bal || {}).filter(function (y) { return y < aa; }).map(function (y) { return c.bal[y].s; }); return v.indexOf('J') > -1 ? 'J' : v.indexOf('A') > -1 ? 'A' : 'F'; };
      var L = list(), n = { J: 0, A: 0, F: 0 }; L.forEach(function (c) { n[cls(c)]++; });
      var rows = L.filter(function (c) { return S.f.bal === 'all' || cls(c) === S.f.bal; }).map(function (c) {
        return '<tr>' + nameTd(c) + AN.map(function (y) { var b = (c.bal || {})[y];
          if (!b) return '<td>' + (ed ? '<button class="pbtn" data-addyr="' + y + '" data-id="' + c.id + '" style="padding:2px 10px">+</button>' : '<span class="st na">—</span>') + '</td>';
          if (ed) return '<td><select class="ed" data-bal="' + y + '" data-id="' + c.id + '">' + Object.keys(BL).map(function (v) { return '<option value="' + v + '"' + (b.s === v ? ' selected' : '') + '>' + BL[v][1] + '</option>'; }).join('') + '</select>' + (b.s === 'J' ? '<br><input class="ed" style="margin-top:3px;width:150px" data-baln="' + y + '" data-id="' + c.id + '" value="' + esc(b.n) + '" placeholder="Qual o problema?">' : '') + '</td>';
          var x = BL[b.s] || BL.A; return '<td>' + pill(x[0], x[1], b.n) + (b.s === 'J' && b.n ? '<small class="per">' + esc(b.n) + '</small>' : '') + '</td>'; }).join('') +
          '<td class="o">' + inp(c, 'obs', 'Observação') + '</td>' + (ed ? '<td><button class="del" data-del="' + c.id + '" title="Tirar do painel" aria-label="Tirar do painel">✕</button></td>' : '') + '</tr>'; }).join('');
      return '<p class="lead">Situação do balanço de cada exercício. Fechado = zeramento feito e ativo igual ao passivo. O balanço de ' + aa + ' só fecha depois de dezembro.</p>' +
        '<div class="ks">' + k.map(function (x) { return kpi('Balanço ' + x[0], x[1] + '<span>/' + x[4] + '</span>', x[2] + ' a ajustar · ' + x[3] + ' em aberto', x[4] ? x[1] / x[4] : 0, x[0] === aa); }).join('') + '</div>' +
        '<div class="at"><h3>Pontos de atenção</h3>' + (ed ? '<textarea id="cdat" class="ed">' + esc(D.atencao) + '</textarea>' : '<ul>' + String(D.atencao || '').split('\n').filter(function (x) { return x.trim(); }).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>') + '</div>' +
        (ed ? '<div class="note">Escolha a situação de cada ano. Use “+” para incluir um ano em que o cliente ainda não aparecia. Em “Ajustar”, escreva qual é o problema.</div>' : '') +
        tools(filt('bal', [['all', 'Todos', L.length], ['J', 'A ajustar', n.J], ['A', 'Em aberto (anos anteriores)', n.A], ['F', 'Em dia', n.F]])) +
        '<div class="leg">' + pill('ok', 'Fechado') + ' ' + pill('hi', 'Ajustar') + ' fechado com problema ' + pill('lo', 'Em aberto') + ' ainda não fechado ' + pill('na', '—') + ' não era cliente</div>' +
        '<div class="tbl"><table><thead><tr><th>Cód.</th><th>Cliente</th>' + AN.map(function (y) { return '<th>' + y + '</th>'; }).join('') + '<th>Observação</th>' + (ed ? '<th></th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' + addForm();
    }
    var LANOS = function () { var r = []; for (var y = 2023; y <= REF()[0]; y++) r.push(String(y)); return r; };
    function lanAno(c, y) { y = +y; var e = ent(c), r = REF(), ini = le(e, [y, 1]) ? [y, 1] : e, fim = le([y, 12], r) ? [y, 12] : r;
      if (e[0] > y) return { k: 'na', n: 0 }; if (!le(ini, fim)) return { k: 'fut', n: 0, de: ini };
      var t = cnt(ini, fim), f = falta(c, c.lanAte, ini), s = f.n ? f.de : null, n = s && le(s, fim) ? cnt(s, fim) : 0;
      return { k: n === 0 ? 'ok' : n === t ? 'hi' : 'lo', n: n, t: t, de: s, ini: ini, ate: fim }; }
    var LP = { ok: ['ok', 'Completo'], lo: ['lo', 'Falta parte'], hi: ['hi', 'Falta tudo'] };
    var meses = function (n) { return n + ' ' + (n === 1 ? 'mês' : 'meses'); };
    function lanCel(i) { if (i.k === 'na') return '<span class="st na">—</span>'; if (i.k === 'fut') return '<span class="st na">Começa ' + lab(i.de) + '</span>';
      var m = function (p) { return MS[p[1] - 1]; }, de = i.n ? i.de : i.ini, per = m(de) === m(i.ate) ? m(de) : m(de) + ' a ' + m(i.ate);
      return pill(LP[i.k][0], LP[i.k][1]) + '<small class="per">' + (i.n ? per + ' (' + meses(i.n) + ')' : per) + '</small>'; }
    function vLan() {
      var YS = LANOS(); if (S.ly !== 'all' && YS.indexOf(S.ly) < 0) S.ly = 'all'; var V = S.ly === 'all' ? YS : [S.ly], ult = YS[YS.length - 1];
      var cards = YS.map(function (y) { var n = { ok: 0, lo: 0, hi: 0, na: 0, fut: 0 }; D.clientes.forEach(function (c) { n[lanAno(c, y).k]++; }); var t = n.ok + n.lo + n.hi;
        return kpi('Lançamentos ' + y, n.ok + '<span>/' + t + '</span>', 'completos' + (y === ult && REF()[1] < 12 ? ' até ' + lab(REF()) : '') + '<br>' + n.lo + ' falta parte · ' + n.hi + ' falta tudo', t ? n.ok / t : 0, S.ly === 'all' ? y === ult : y === S.ly); }).join('');
      var info = list().map(function (c) { var a = V.map(function (y) { return lanAno(c, y); }), at = a.filter(function (i) { return i.t; }), n = at.reduce(function (x, i) { return x + i.n; }, 0); return { c: c, a: a, n: n, k: !at.length ? 'na' : n ? 'pen' : 'ok' }; }).filter(function (x) { return S.ly === 'all' || x.a[0].k !== 'na'; });
      var q = function (k) { return info.filter(function (x) { return x.k === k; }).length; };
      info.sort(function (x, y) { return y.n - x.n || x.c.cod - y.c.cod; });
      var rows = info.filter(function (x) { return S.f.lan === 'all' || x.k === S.f.lan; }).map(function (x) { var c = x.c;
        return '<tr>' + nameTd(c) + (ed ? '<td><input class="ed" type="month" data-k="lanAte" data-id="' + c.id + '" value="' + esc(c.lanAte || '') + '"></td>' : '') + x.a.map(function (i) { return '<td>' + lanCel(i) + '</td>'; }).join('') + (S.ly === 'all' ? '<td class="b">' + (x.n ? meses(x.n) : x.k === 'na' ? '—' : 'nada') + '</td>' : '') + '<td class="o">' + inp(c, 'lanObs', 'Observação') + '</td></tr>'; }).join('');
      var anos = '<div class="f">' + [['all', 'Todos os anos']].concat(YS.map(function (y) { return [y, y]; })).map(function (x) { return '<button data-ly="' + x[0] + '" aria-pressed="' + (S.ly === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
      return '<p class="lead">Situação dos lançamentos em cada ano. Cada coluna mostra se o ano está completo ou quais meses faltam lançar. ' + ult + ' é contado só até ' + lab(REF()) + ', o mês de referência.</p><div class="ks">' + cards + '</div>' +
        (ed ? '<div class="note">Em “Lançado até”, escolha o último mês lançado sem falhas. A situação de cada ano é calculada sozinha.</div>' : '') +
        tools(anos + filt('lan', [['all', 'Todos', info.length], ['pen', 'Com meses faltando', q('pen')], ['ok', 'Completo', q('ok')]])) +
        '<div class="leg">' + pill('ok', 'Completo') + ' todos os meses lançados ' + pill('lo', 'Falta parte') + ' alguns meses faltando ' + pill('hi', 'Falta tudo') + ' nenhum mês completo no ano ' + pill('na', '—') + ' não era cliente</div>' +
        '<div class="tbl" style="overflow-x:auto"><table><thead><tr><th>Cód.</th><th>Cliente</th>' + (ed ? '<th>Lançado até</th>' : '') + V.map(function (y) { return '<th>' + y + '</th>'; }).join('') + (S.ly === 'all' ? '<th>Total<br>que falta</th>' : '') + '<th>Observação</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    function docInfo(c) { if (c.docNA) return [{ n: 0 }, ['na', 'Não controla']]; var e = ent(c), y = +D.ref.slice(0, 4), ini = le(e, [y, 1]) ? [y, 1] : e; var f = falta(c, c.docAte, ini); var x = fx(f.n); return [f, f.n === 0 ? ['ok', 'Completa'] : x]; }
    function vDoc() {
      var L = list(), n = { ok: 0, lo: 0, mid: 0, hi: 0, na: 0 }, info = L.map(function (c) { var d = docInfo(c); n[d[1][0]]++; return [c, d[0], d[1]]; });
      info.sort(function (a, b) { return b[1].n - a[1].n || a[0].cod - b[0].cod; });
      var rows = info.filter(function (x) { return S.f.doc === 'all' || x[2][0] === S.f.doc || (S.f.doc === 'pen' && ['lo', 'mid', 'hi'].indexOf(x[2][0]) > -1); }).map(function (x) { var c = x[0], f = x[1];
        return '<tr>' + nameTd(c) + '<td class="b">' + (ed ? '<input class="ed" type="month" data-k="docAte" data-id="' + c.id + '" value="' + esc(c.docAte || '') + '"><br><label style="font-size:11.5px;font-weight:400;flex-direction:row;gap:4px;align-items:center"><input type="checkbox" data-na="' + c.id + '"' + (c.docNA ? ' checked' : '') + ' style="width:auto;min-height:0"> não controla</label>' : (c.docNA ? '—' : c.docAte ? lab(ym(c.docAte)) : 'nada recebido')) + '</td><td>' + pill(x[2][0], x[2][1]) + '</td><td class="o">' + (f.n ? f.n + ' ' + (f.n === 1 ? 'mês' : 'meses') + ' · ' + (f.n === 1 ? lab(f.de) : 'de ' + lab(f.de) + ' a ' + lab(f.ate)) : '') + '</td><td class="o">' + inp(c, 'docObs', 'O que falta cobrar') + '</td></tr>'; }).join('');
      var t = L.length - n.na, pen = n.lo + n.mid + n.hi;
      return '<p class="lead">Documentação recebida dos clientes em ' + D.ref.slice(0, 4) + ', de janeiro (ou do mês de entrada) até o mês de referência (' + lab(REF()) + ').</p>' +
        '<div class="ks">' + kpi('Completa', n.ok + '<span>/' + t + '</span>', 'todos os meses recebidos', t ? n.ok / t : 0, true) + kpi('Faltando até 3 meses', n.lo, 'cobrar logo') + kpi('Faltando 4 meses ou mais', n.mid + n.hi, 'cobrança urgente') + kpi('Não controla', n.na, 'sem controle de documentos') + '</div>' +
        (ed ? '<div class="note">Em “Recebido até”, escolha o último mês com documentação completa. Escreva em “O que falta” o que precisa ser cobrado.</div>' : '') +
        tools(filt('doc', [['all', 'Todos', L.length], ['pen', 'Faltando', pen], ['ok', 'Completa', n.ok], ['na', 'Não controla', n.na]])) +
        '<div class="tbl"><table><thead><tr><th>Cód.</th><th>Cliente</th><th>Recebido até</th><th>Situação</th><th>Meses faltando</th><th>O que falta / observação</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    var OG = function (v) { return v === 'ATIVADO' ? 'ok' : v === 'EM ANDAMENTO' ? 'and' : ['ERRO NO BANCO', 'ABERTURA CONTA PJ', 'NÃO OPTOU'].indexOf(v) > -1 ? 'trav' : v === 'NÃO SE APLICA' ? 'na' : 'no'; };
    var OGP = { ok: ['ok', 'Ativado'], and: ['lo', 'Em andamento'], trav: ['hi', 'Travado'], no: ['mid', 'Não ativado'], na: ['na', 'Não se aplica'] };
    function vOF() {
      var L = list(), n = { ok: 0, and: 0, trav: 0, no: 0, na: 0 }; L.forEach(function (c) { n[OG(c.of || '')]++; }); var need = L.length - n.na, ord = { trav: 0, no: 1, and: 2, ok: 3, na: 4 };
      var rows = L.slice().sort(function (a, b) { return ord[OG(a.of || '')] - ord[OG(b.of || '')] || a.cod - b.cod; }).filter(function (c) { return S.f.of === 'all' || OG(c.of || '') === S.f.of; }).map(function (c) { var g = OG(c.of || '');
        return '<tr>' + nameTd(c) + '<td>' + (ed ? '<select class="ed" data-k="of" data-id="' + c.id + '">' + OF.map(function (x) { return '<option value="' + x[0] + '"' + ((c.of || '') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' : pill(OGP[g][0], OGP[g][1])) + '</td><td class="o">' + (ed ? inp(c, 'ofMot', 'Banco ou motivo') : esc([g === 'trav' || !c.of ? OFL[c.of || ''] : '', c.ofMot].filter(Boolean).join(' · '))) + '</td></tr>'; }).join('');
      var erro = L.filter(function (c) { return c.of === 'ERRO NO BANCO'; });
      return '<p class="lead">Open Finance da Contabilidade Digital Domínio: com ele os extratos bancários chegam sozinhos, sem o cliente enviar. Clientes de BPO no Conta Azul não precisam.</p>' +
        '<div class="ks">' + kpi('Ativado', n.ok + '<span>/' + need + '</span>', 'extratos chegam sozinhos', need ? n.ok / need : 0, true) + kpi('Em andamento', n.and, 'ativação começou') + kpi('Travado', n.trav, 'erro no banco, conta PJ ou não optou') + kpi('Não ativado', n.no, 'inclui sem registro') + '</div>' +
        (erro.length ? '<div class="at"><h3>Erro no banco</h3>' + erro.map(function (c) { return String(c.cod).padStart(2, '0') + ' ' + esc(c.nome) + (c.ofMot ? ' (' + esc(c.ofMot) + ')' : ''); }).join(' · ') + '. Retestar a conexão uma vez por mês; enquanto isso, importar o extrato manualmente.</div>' : '') +
        tools(filt('of', [['all', 'Todos', L.length], ['ok', 'Ativado', n.ok], ['and', 'Em andamento', n.and], ['trav', 'Travado', n.trav], ['no', 'Não ativado', n.no], ['na', 'Não se aplica', n.na]])) +
        '<div class="tbl"><table><thead><tr><th>Cód.</th><th>Cliente</th><th>Situação</th><th>Banco / motivo</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    function addForm() { if (!ed || !(o.candidatos || []).length) return ''; return '<div class="add"><b>Incluir cliente no painel:</b> <select class="ed" id="cdnc"><option value="">— escolha —</option>' + o.candidatos.map(function (x) { return '<option value="' + x[0] + '">' + esc(x[1]) + '</option>'; }).join('') + '</select> desde <input class="ed" id="cdne" type="date"> <button class="pbtn" id="cdnadd">Incluir</button></div>'; }
    var TABS = [['bal', 'Balanço', vBal], ['lan', 'Lançamentos', vLan], ['doc', 'Documentação', vDoc], ['of', 'Open Finance', vOF]];
    var byId = function (id) { return D.clientes.filter(function (c) { return c.id === id; })[0]; };
    function render() {
      ed = S.edit && o.podeEditar;
      var a = document.activeElement, wq = a && a.id === 'cdq', p = wq ? a.selectionStart : 0;
      el.innerHTML = '<div class="cdir"><div class="hd"><span class="ref">' + (ed ? 'Mês de referência <input type="month" id="cdref" value="' + D.ref + '">' : 'Mês de referência: <b>' + lab(REF()) + '</b>') + '</span>' + (o.podeEditar ? '<button class="pbtn' + (ed ? ' on' : '') + '" id="cded">' + (ed ? 'Concluir edição' : 'Modo de edição') + '</button>' : '') + '<button class="pbtn" id="cdpr">Imprimir / PDF</button></div>' +
        (o.semAbas ? '' : '<div class="tb" role="tablist">' + TABS.map(function (t) { return '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (S.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div>') + '<div class="app">' + TABS.filter(function (t) { return t[0] === S.tab; })[0][2]() + '</div></div>';
      if (wq) { var q = el.querySelector('#cdq'); if (q) { q.focus(); try { q.setSelectionRange(p, p); } catch (x) {} } }
    }
    el.onclick = function (ev) { var t = ev.target, c;
      var tb = t.closest('[data-tab]'); if (tb) { S.tab = tb.getAttribute('data-tab'); render(); return; }
      var f = t.closest('[data-f]'); if (f) { S.f[S.tab] = f.getAttribute('data-f'); render(); return; }
      var ly = t.closest('[data-ly]'); if (ly) { S.ly = ly.getAttribute('data-ly'); render(); return; }
      if (t.id === 'cded') { S.edit = !S.edit; render(); return; }
      if (t.id === 'cdpr') { window.print(); return; }
      var ay = t.closest('[data-addyr]'); if (ay) { c = byId(ay.getAttribute('data-id')); c.bal = c.bal || {}; c.bal[ay.getAttribute('data-addyr')] = { s: 'A', n: '' }; o.salvar(c); render(); return; }
      var dl = t.closest('[data-del]'); if (dl) { c = byId(dl.getAttribute('data-del')); if (confirm('Tirar ' + c.nome + ' do painel contábil?')) { D.clientes = D.clientes.filter(function (x) { return x !== c; }); o.remover(c.id); render(); } return; }
      if (t.id === 'cdnadd') { var id = el.querySelector('#cdnc').value, e2 = el.querySelector('#cdne').value; if (!id || !e2) { alert('Escolha o cliente e a data de entrada.'); return; }
        var y = +e2.slice(0, 4), bal = {}; ANOS().forEach(function (a2) { if (+a2 >= y) bal[a2] = { s: 'A', n: '' }; }); var nc = o.incluir(id, { ent: e2, bal: bal, lanAte: '', lanObs: '', docAte: '', docNA: false, docObs: '', of: '', ofMot: '', obs: '' }); if (nc) { D.clientes.push(nc); D.clientes.sort(function (a3, b3) { return a3.cod - b3.cod; }); } render(); } };
    var tq = null;
    el.oninput = function (ev) { var t = ev.target, c;
      if (t.id === 'cdq') { S.q = t.value; clearTimeout(tq); tq = setTimeout(render, 250); return; }
      if (t.id === 'cdat') { D.atencao = t.value; clearTimeout(tq); tq = setTimeout(function () { o.salvar(null); }, 600); return; }
      if (t.getAttribute('data-k') && t.tagName === 'INPUT' && t.type !== 'month' && t.type !== 'date') { c = byId(t.getAttribute('data-id')); c[t.getAttribute('data-k')] = t.value; clearTimeout(tq); tq = setTimeout(function () { o.salvar(c); }, 600); return; }
      if (t.getAttribute('data-baln')) { c = byId(t.getAttribute('data-id')); c.bal[t.getAttribute('data-baln')].n = t.value; clearTimeout(tq); tq = setTimeout(function () { o.salvar(c); }, 600); } };
    el.onchange = function (ev) { var t = ev.target, c;
      if (t.id === 'cdref' && t.value) { D.ref = t.value; o.salvar(null); render(); return; }
      if (t.getAttribute('data-bal')) { c = byId(t.getAttribute('data-id')); c.bal[t.getAttribute('data-bal')].s = t.value; o.salvar(c); render(); return; }
      if (t.getAttribute('data-na')) { c = byId(t.getAttribute('data-na')); c.docNA = t.checked; o.salvar(c); render(); return; }
      var k = t.getAttribute('data-k'); if (k && (t.tagName === 'SELECT' || t.type === 'month' || t.type === 'date')) { c = byId(t.getAttribute('data-id')); c[k] = t.value;
        if (k === 'ent' && t.value) { var y = +t.value.slice(0, 4); c.bal = c.bal || {}; ANOS().forEach(function (a) { if (+a >= y && !c.bal[a]) c.bal[a] = { s: 'A', n: '' }; if (+a < y) delete c.bal[a]; }); }
        o.salvar(c); render(); } };
    render();
  };
})();
