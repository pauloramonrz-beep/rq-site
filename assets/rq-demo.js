/* RQ · Consultoria — balancete e DRE: importação (Excel, CSV ou PDF exportados do Domínio),
   indicadores, gráficos analíticos e relatório gerencial em PDF.
   Dados em db.consult[cliente].demo[AAAA-MM] = {dre:{…}, bal:{…}, linhas, arq, em, autor}. */
(function () {
  var D = window.RQD = {};
  var e = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var brl = function (n) { return (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  var brl0 = function (n) { return (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }); };
  var pct = function (v) { return isFinite(v) ? (v * 100).toFixed(1).replace('.', ',') + '%' : '—'; };
  var dec = function (v) { return isFinite(v) ? v.toFixed(2).replace('.', ',') : '—'; };
  var fcomp = function (m) { return m ? m.slice(5, 7) + '/' + m.slice(0, 4) : ''; };
  var mesLbl = function (m) { var M = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']; return M[+m.slice(5) - 1] + '/' + m.slice(2, 4); };
  var norm = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/^[\s(=+\-–)]*(\(?[=+\-–]\)?)?\s*/, '').replace(/\s+/g, ' ').trim(); };
  var AZUL = '#153157', CINZA = '#777578', LAR = '#FC8036', VERDE = '#0F7A4D', VERM = '#B42318', CLARO = '#C9D6E8';

  D.de = function (db, cid) { var C = RQC.de(db, cid); C.demo = C.demo || {}; return C; };
  D.comps = function (db, cid) { return Object.keys(D.de(db, cid).demo).sort(); };

  /* ---------- leitura de arquivos ---------- */
  var carregar = function (src, glob) { return new Promise(function (ok, no) { if (window[glob]) return ok(window[glob]); var s = document.createElement('script'); s.src = src; s.onload = function () { ok(window[glob]); }; s.onerror = function () { no(new Error('Não consegui carregar o leitor de arquivos. Verifique a internet.')); }; document.head.appendChild(s); }); };
  var numBR = function (t) {
    if (typeof t === 'number') return { v: t, dc: '' };
    var s = String(t || '').trim(); var m = s.match(/^(\(?)\s*(-?)\s*R?\$?\s*(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})\s*(\)?)\s*([DC])?$/i);
    if (!m) return null; var v = parseFloat(m[3].replace(/\./g, '') + '.' + m[4]); if (m[1] === '(' || m[2] === '-') v = -v; return { v: v, dc: (m[6] || '').toUpperCase() };
  };
  /* linhas (array de células) → [{cod, desc, nums:[{v,dc}]}] */
  var estruturar = function (rows) {
    var out = [];
    rows.forEach(function (r) {
      var cod = '', desc = [], nums = [];
      r.forEach(function (c) {
        if (c == null || c === '') return; var n = numBR(c);
        if (n && !(typeof c === 'number' && !desc.length && !cod && Number.isInteger(c) && c < 100000 && !nums.length && false)) { nums.push(n); return; }
        var s = String(c).trim(); if (!s) return;
        if (/^\d+([.\-]\d+)*$/.test(s) && !desc.length) { cod = cod || s; return; }
        if (/[A-Za-zÀ-ú]/.test(s)) desc.push(s);
      });
      if (desc.length && nums.length) out.push({ cod: cod, desc: desc.join(' '), nums: nums });
    });
    return out;
  };
  var lerPlanilha = function (file) {
    return carregar('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js', 'XLSX').then(function (X) {
      return file.arrayBuffer().then(function (buf) { var wb = X.read(buf, { type: 'array' }), rows = [];
        wb.SheetNames.forEach(function (n) { rows = rows.concat(X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' })); }); return rows; });
    });
  };
  var lerCSV = function (file) {
    return file.text().then(function (t) { var sep = (t.split(';').length > t.split(',').length) ? ';' : (t.indexOf('\t') > -1 ? '\t' : ',');
      return t.split(/\r?\n/).map(function (l) { return l.split(sep).map(function (c) { return c.replace(/^"|"$/g, '').trim(); }); }); });
  };
  var lerPDF = function (file) {
    return carregar('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js', 'pdfjsLib').then(function (P) {
      P.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
      return file.arrayBuffer().then(function (buf) { return P.getDocument({ data: buf }).promise; }).then(function (pdf) {
        var ps = []; for (var i = 1; i <= pdf.numPages; i++) ps.push(pdf.getPage(i).then(function (pg) { return pg.getTextContent(); }));
        return Promise.all(ps).then(function (cs) { var rows = [];
          cs.forEach(function (c) { var L = {}; c.items.forEach(function (it) { if (!it.str.trim()) return; var y = Math.round(it.transform[5] / 3); (L[y] = L[y] || []).push({ x: it.transform[4], s: it.str.trim() }); });
            Object.keys(L).sort(function (a, b) { return b - a; }).forEach(function (y) { rows.push(L[y].sort(function (a, b) { return a.x - b.x; }).map(function (i) { return i.s; })); }); });
          /* junta "1.234,56" + "D" que vierem separados */
          return rows.map(function (r) { var o = []; r.forEach(function (s) { if (/^[DC]$/.test(s) && o.length && numBR(o[o.length - 1])) o[o.length - 1] += ' ' + s; else o.push(s); }); return o; });
        });
      });
    });
  };
  D.ler = function (file) {
    var n = (file.name || '').toLowerCase();
    var p = /\.pdf$/.test(n) ? lerPDF(file) : /\.(csv|txt)$/.test(n) ? lerCSV(file) : lerPlanilha(file);
    return p.then(estruturar);
  };

  /* ---------- identificação das linhas ---------- */
  var PAD = {
    dre: [
      ['receitaBruta', 'Receita bruta', /^(RECEITA (OPERACIONAL )?BRUTA|RECEITAS? BRUTAS?|FATURAMENTO BRUTO|RECEITAS? (DE|COM) (VENDAS?|SERVICOS|PRESTACAO))/],
      ['deducoes', 'Deduções da receita (impostos sobre vendas)', /^(DEDUCOES|DEDUCAO|IMPOSTOS (INCIDENTES )?SOBRE (VENDAS|A RECEITA|SERVICOS))/],
      ['receitaLiquida', 'Receita líquida', /^RECEITA (OPERACIONAL )?LIQUIDA/],
      ['custos', 'Custos (mercadorias, produtos ou serviços)', /^CUSTOS?( DAS| DOS| DE)? (MERCADORIAS|PRODUTOS|SERVICOS|VENDAS|OPERACIONA)/],
      ['lucroBruto', 'Lucro bruto', /^(LUCRO|RESULTADO|PREJUIZO) (OPERACIONAL )?BRUTO/],
      ['despPessoal', 'Despesas com pessoal', /^DESPESAS? (COM |DE )?(PESSOAL|FOLHA)/],
      ['despAdm', 'Despesas administrativas e gerais', /^DESPESAS? (ADMINISTRATIVAS?|GERAIS)/],
      ['despVendas', 'Despesas comerciais', /^DESPESAS? (COM VENDAS|COMERCIAIS)/],
      ['despTrib', 'Despesas tributárias', /^DESPESAS? TRIBUTARIAS?/],
      ['despFin', 'Despesas financeiras', /^DESPESAS? FINANCEIRAS?/],
      ['recFin', 'Receitas financeiras', /^RECEITAS? FINANCEIRAS?/],
      ['irCsll', 'IRPJ e CSLL', /^(PROVISAO (PARA |DE |DO )?(O )?(IR|IRPJ|IMPOSTO DE RENDA)|IMPOSTO DE RENDA E CONTRIBUICAO|IRPJ E CSLL|PROVISOES? PARA IR)/],
      ['lucroLiquido', 'Lucro (ou prejuízo) líquido', /^((LUCRO|PREJUIZO|RESULTADO)( OU PREJUIZO| \/ ?PREJUIZO)? LIQUIDO|RESULTADO (LIQUIDO )?DO (EXERCICIO|PERIODO|MES)|LUCRO \/ ?PREJUIZO DO)/]
    ],
    bal: [
      ['ativoTotal', 'Ativo total', /^(ATIVO|TOTAL DO ATIVO|ATIVO TOTAL)$/],
      ['ativoCirc', 'Ativo circulante', /^ATIVO CIRCULANTE/],
      ['disponivel', 'Disponível (caixa e bancos)', /^(DISPONIVEL|DISPONIBILIDADES|CAIXA E EQUIVALENTES)/],
      ['clientes', 'Clientes / contas a receber', /^(CLIENTES|DUPLICATAS A RECEBER|CONTAS A RECEBER)/],
      ['estoques', 'Estoques', /^ESTOQUES?$/],
      ['ativoNaoCirc', 'Ativo não circulante', /^(ATIVO NAO CIRCULANTE|ATIVO REALIZAVEL A LONGO|ATIVO PERMANENTE)/],
      ['passivoCirc', 'Passivo circulante', /^PASSIVO CIRCULANTE/],
      ['fornecedores', 'Fornecedores', /^FORNECEDORES/],
      ['emprestimos', 'Empréstimos e financiamentos', /^(EMPRESTIMOS|FINANCIAMENTOS)/],
      ['passivoNaoCirc', 'Passivo não circulante', /^(PASSIVO NAO CIRCULANTE|EXIGIVEL A LONGO)/],
      ['pl', 'Patrimônio líquido', /^PATRIMONIO LIQUIDO/]
    ]
  };
  D.CAMPOS = PAD;
  /* col: 'ult' (última coluna de valores, ex.: saldo atual / acumulado) ou 'pri' (primeira) */
  D.identificar = function (linhas, col) {
    var r = { dre: {}, bal: {}, origem: {} };
    ['dre', 'bal'].forEach(function (g) {
      PAD[g].forEach(function (p) {
        var hit = linhas.filter(function (l) { return p[2].test(norm(l.desc)); })[0]; if (!hit) return;
        var n = col === 'pri' ? hit.nums[0] : hit.nums[hit.nums.length - 1], v = Math.abs(n.v);
        if (p[0] === 'lucroLiquido' && (n.v < 0 || n.dc === 'D' || (/PREJUIZO/.test(norm(hit.desc)) && !/LUCRO/.test(norm(hit.desc))))) v = -v;
        if (p[0] === 'lucroBruto' && (n.v < 0 || /^PREJUIZO/.test(norm(hit.desc)))) v = -v;
        r[g][p[0]] = Math.round(v * 100) / 100; r.origem[p[0]] = hit.desc;
      });
    });
    return D.completar(r);
  };
  D.completar = function (r) {
    var d = r.dre, b = r.bal, z = function (x) { return +x || 0; };
    if (d.receitaLiquida == null && d.receitaBruta != null) d.receitaLiquida = z(d.receitaBruta) - z(d.deducoes);
    if (d.lucroBruto == null && d.receitaLiquida != null) d.lucroBruto = z(d.receitaLiquida) - z(d.custos);
    if (d.lucroLiquido == null && d.lucroBruto != null) d.lucroLiquido = z(d.lucroBruto) - z(d.despPessoal) - z(d.despAdm) - z(d.despVendas) - z(d.despTrib) - z(d.despFin) + z(d.recFin) - z(d.irCsll);
    if (b.ativoTotal == null && (b.ativoCirc != null || b.ativoNaoCirc != null)) b.ativoTotal = z(b.ativoCirc) + z(b.ativoNaoCirc);
    return r;
  };

  /* ---------- indicadores ---------- */
  D.ind = function (x) {
    var d = x.dre || {}, b = x.bal || {}, z = function (v) { return +v || 0; }, rl = z(d.receitaLiquida) || z(d.receitaBruta);
    var desp = z(d.despPessoal) + z(d.despAdm) + z(d.despVendas) + z(d.despTrib);
    var outras = Math.max(0, z(d.lucroBruto) - desp + z(d.recFin) - z(d.despFin) - z(d.irCsll) - z(d.lucroLiquido));
    var dividas = z(b.passivoCirc) + z(b.passivoNaoCirc);
    return {
      rb: z(d.receitaBruta), rl: rl, lb: z(d.lucroBruto), ll: z(d.lucroLiquido), desp: desp, outras: outras,
      ebit: z(d.lucroBruto) - desp,
      mb: rl ? z(d.lucroBruto) / rl : NaN, ml: rl ? z(d.lucroLiquido) / rl : NaN, mo: rl ? (z(d.lucroBruto) - desp) / rl : NaN,
      carga: z(d.receitaBruta) ? (z(d.deducoes) + z(d.irCsll) + z(d.despTrib)) / z(d.receitaBruta) : NaN,
      lc: z(b.passivoCirc) ? z(b.ativoCirc) / z(b.passivoCirc) : NaN,
      ls: z(b.passivoCirc) ? (z(b.ativoCirc) - z(b.estoques)) / z(b.passivoCirc) : NaN,
      li: z(b.passivoCirc) ? z(b.disponivel) / z(b.passivoCirc) : NaN,
      end: z(b.ativoTotal) ? dividas / z(b.ativoTotal) : NaN,
      roe: z(b.pl) > 0 ? z(d.lucroLiquido) / z(b.pl) : NaN,
      cg: z(b.ativoCirc) - z(b.passivoCirc), temBal: !!(b.ativoCirc || b.ativoTotal || b.passivoCirc), temDre: !!rl
    };
  };
  var sem = function (v, bom, ruim, inv) { if (!isFinite(v)) return ['', '—']; var ok = inv ? v <= bom : v >= bom, mal = inv ? v >= ruim : v < ruim; return ok ? ['ok', 'Saudável'] : mal ? ['bad', 'Atenção'] : ['warn', 'Acompanhar']; };
  D.leitura = function (x, ant) {
    var i = D.ind(x), L = [];
    if (i.temDre) {
      L.push('A empresa faturou ' + brl(i.rb || i.rl) + ' e ficou com ' + (i.ll >= 0 ? 'lucro' : 'prejuízo') + ' de ' + brl(Math.abs(i.ll)) + ' (margem líquida de ' + pct(i.ml) + ').');
      if (isFinite(i.mb)) L.push('De cada R$ 100 vendidos, sobram R$ ' + dec(i.mb * 100) + ' depois dos custos diretos (margem bruta).');
      if (isFinite(i.carga) && i.carga > 0) L.push('Os impostos consumiram ' + pct(i.carga) + ' do faturamento bruto.');
      if (ant) { var a = D.ind(ant); if (a.rl) { var v = (i.rl - a.rl) / a.rl; L.push('A receita ' + (v >= 0 ? 'cresceu ' : 'caiu ') + pct(Math.abs(v)) + ' em relação à competência anterior lançada.'); }
        if (isFinite(a.ml) && isFinite(i.ml) && Math.abs(i.ml - a.ml) > 0.02) L.push('A margem líquida ' + (i.ml > a.ml ? 'melhorou' : 'piorou') + ' de ' + pct(a.ml) + ' para ' + pct(i.ml) + '.'); }
    }
    if (i.temBal) {
      if (isFinite(i.lc)) L.push('Liquidez corrente de ' + dec(i.lc) + ': para cada R$ 1,00 de dívida de curto prazo, a empresa tem R$ ' + dec(i.lc) + ' em bens e direitos de curto prazo' + (i.lc < 1 ? ', o que pede atenção ao caixa.' : '.'));
      if (isFinite(i.end)) L.push(pct(i.end) + ' do ativo é financiado por terceiros (endividamento geral)' + (i.end > 0.7 ? ', nível alto.' : '.'));
      L.push('Capital de giro (ativo circulante menos passivo circulante): ' + brl(i.cg) + '.');
    }
    return L;
  };

  /* ---------- gráficos (SVG) ---------- */
  var svgCascata = function (x) {
    var d = x.dre || {}, z = function (v) { return +v || 0; }, i = D.ind(x);
    var passos = [['Receita bruta', z(d.receitaBruta) || i.rl, 'tot'], ['Deduções', -z(d.deducoes)], ['Custos', -z(d.custos)], ['Pessoal', -z(d.despPessoal)], ['Administrativas', -z(d.despAdm)], ['Comerciais', -z(d.despVendas)], ['Tributárias', -z(d.despTrib)], ['Financeiro', z(d.recFin) - z(d.despFin)], ['IRPJ/CSLL', -z(d.irCsll)], ['Outras', -i.outras]].filter(function (p, k) { return k === 0 || Math.abs(p[1]) >= 0.01; });
    passos.push(['Resultado', i.ll, 'tot']);
    var acc = 0, bars = passos.map(function (p) { var ini, fim; if (p[2]) { ini = 0; fim = p[1]; acc = p[1]; } else { ini = acc; fim = acc + p[1]; acc = fim; } return { n: p[0], ini: ini, fim: fim, v: p[1], tot: !!p[2] }; });
    var mx = Math.max.apply(null, bars.map(function (b) { return Math.max(b.ini, b.fim); }).concat([1])), mn = Math.min.apply(null, bars.map(function (b) { return Math.min(b.ini, b.fim); }).concat([0]));
    var W = 680, H = 220, T = 18, bw = W / bars.length, Y = function (v) { return T + (mx - v) / (mx - mn) * H; };
    return '<svg viewBox="0 0 ' + W + ' ' + (H + T + 34) + '" style="width:100%;height:auto" role="img" aria-label="DRE em cascata: da receita bruta ao resultado"><line x1="0" x2="' + W + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="#D5DCE6"/>' +
      bars.map(function (b, k) { var y1 = Y(Math.max(b.ini, b.fim)), h = Math.max(1.5, Math.abs(Y(b.ini) - Y(b.fim))), cor = b.tot ? (b.v >= 0 ? AZUL : VERM) : (b.v >= 0 ? VERDE : LAR);
        return '<rect x="' + (k * bw + 6) + '" y="' + y1 + '" width="' + (bw - 12) + '" height="' + h + '" rx="3" fill="' + cor + '"><title>' + e(b.n) + ': ' + brl(b.v) + '</title></rect><text x="' + (k * bw + bw / 2) + '" y="' + (y1 - 5) + '" text-anchor="middle" font-size="9.5" fill="#33404F">' + brl0(b.v).replace('R$', '').trim() + '</text><text x="' + (k * bw + bw / 2) + '" y="' + (H + T + 16) + '" text-anchor="middle" font-size="10" fill="#5B687C">' + e(b.n) + '</text>'; }).join('') + '</svg>';
  };
  var barrasH = function (itens, total, cor) {
    var mx = Math.max.apply(null, itens.map(function (x) { return x[1]; }).concat([1]));
    return itens.length ? '<div class="bars">' + itens.map(function (x) { return '<div class="bar-row"><span><b>' + e(x[0]) + '</b>' + (total ? '<small style="display:block;color:var(--muted)">' + pct(x[1] / total) + ' da receita</small>' : '') + '</span><div class="bar-track"><i style="width:' + (x[1] / mx * 100) + '%;background:' + (cor || AZUL) + '"></i></div><b>' + brl(x[1]) + '</b></div>'; }).join('') + '</div>' : '<p class="empty">Sem despesas identificadas.</p>';
  };
  var svgEvolucao = function (lista) {
    if (lista.length < 2) return '<p class="help">O gráfico de evolução aparece a partir de duas competências lançadas.</p>';
    var W = 680, H = 180, T = 14, vals = []; lista.forEach(function (x) { var i = D.ind(x.v); vals.push(i.rl, i.ll); });
    var mx = Math.max.apply(null, vals.concat([1])), mn = Math.min.apply(null, vals.concat([0])), st = W / (lista.length - 1 || 1), Y = function (v) { return T + (mx - v) / (mx - mn) * H; };
    var linha = function (f, cor) { var pts = lista.map(function (x, k) { return (k * st) + ',' + Y(f(D.ind(x.v))); }); return '<polyline fill="none" stroke="' + cor + '" stroke-width="2.5" points="' + pts.join(' ') + '"/>' + lista.map(function (x, k) { var v = f(D.ind(x.v)); return '<circle cx="' + (k * st) + '" cy="' + Y(v) + '" r="3.5" fill="' + cor + '"><title>' + fcomp(x.c) + ': ' + brl(v) + '</title></circle>'; }).join(''); };
    return '<svg viewBox="-10 0 ' + (W + 20) + ' ' + (H + T + 26) + '" style="width:100%;height:auto" role="img" aria-label="Evolução da receita líquida e do lucro líquido"><line x1="0" x2="' + W + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="#D5DCE6"/>' + linha(function (i) { return i.rl; }, AZUL) + linha(function (i) { return i.ll; }, VERDE) +
      lista.map(function (x, k) { return '<text x="' + (k * st) + '" y="' + (H + T + 18) + '" text-anchor="middle" font-size="10" fill="#5B687C">' + mesLbl(x.c) + '</text>'; }).join('') + '</svg>';
  };
  var svgBalanco = function (b) {
    var z = function (v) { return +v || 0; }, at = z(b.ativoTotal) || (z(b.ativoCirc) + z(b.ativoNaoCirc)), lado = z(b.passivoCirc) + z(b.passivoNaoCirc) + z(b.pl), mx = Math.max(at, lado, 1), H = 200, W = 120;
    var pilha = function (x, partes) { var y = H + 10; return partes.map(function (p) { var h = p[1] / mx * H; y -= h; return h > 0 ? '<rect x="' + x + '" y="' + y + '" width="' + W + '" height="' + h + '" fill="' + p[2] + '"><title>' + e(p[0]) + ': ' + brl(p[1]) + '</title></rect>' + (h > 16 ? '<text x="' + (x + W / 2) + '" y="' + (y + h / 2 + 4) + '" text-anchor="middle" font-size="10" fill="#fff">' + e(p[0]) + '</text>' : '') : ''; }).join(''); };
    return '<svg viewBox="0 0 420 ' + (H + 40) + '" style="width:100%;max-width:440px;height:auto" role="img" aria-label="Estrutura do balanço">' +
      pilha(50, [['Não circulante', z(b.ativoNaoCirc), CINZA], ['Circulante', z(b.ativoCirc), AZUL]]) + pilha(250, [['Patrim. líquido', z(b.pl), VERDE], ['Passivo LP', z(b.passivoNaoCirc), '#9A6B2F'], ['Passivo CP', z(b.passivoCirc), LAR]]) +
      '<text x="110" y="' + (H + 28) + '" text-anchor="middle" font-size="11" fill="#33404F">Ativo ' + brl0(at) + '</text><text x="310" y="' + (H + 28) + '" text-anchor="middle" font-size="11" fill="#33404F">Passivo + PL ' + brl0(lado) + '</text></svg>';
  };
  var indTabela = function (i) {
    var L = [];
    if (i.temDre) L.push(['Margem bruta', pct(i.mb), sem(i.mb, 0.3, 0.15), 'Quanto sobra da receita depois dos custos diretos.'], ['Margem operacional', pct(i.mo), sem(i.mo, 0.1, 0), 'Resultado das operações antes do financeiro e dos tributos sobre o lucro.'], ['Margem líquida', pct(i.ml), sem(i.ml, 0.08, 0), 'Lucro final de cada R$ 100 de receita.'], ['Carga tributária', pct(i.carga), sem(i.carga, 0.12, 0.2, true), 'Impostos sobre a receita bruta.']);
    if (i.temBal) L.push(['Liquidez corrente', dec(i.lc), sem(i.lc, 1.2, 1), 'Ativo circulante ÷ passivo circulante.'], ['Liquidez seca', dec(i.ls), sem(i.ls, 1, 0.7), 'Igual à corrente, sem contar os estoques.'], ['Liquidez imediata', dec(i.li), sem(i.li, 0.3, 0.1), 'Caixa e bancos ÷ passivo circulante.'], ['Endividamento geral', pct(i.end), sem(i.end, 0.5, 0.7, true), 'Dívidas totais ÷ ativo total.'], ['Retorno sobre o PL', pct(i.roe), sem(i.roe, 0.015, 0), 'Lucro do período ÷ patrimônio líquido.']);
    return '<div class="tbl"><table><thead><tr><th>Indicador</th><th>Valor</th><th>Situação</th><th>O que mostra</th></tr></thead><tbody>' + L.map(function (r) { return '<tr><td><b>' + r[0] + '</b></td><td>' + r[1] + '</td><td>' + (r[2][0] ? '<span class="tag ' + r[2][0] + '">' + r[2][1] + '</span>' : '—') + '</td><td><small>' + r[3] + '</small></td></tr>'; }).join('') + '</tbody></table></div>';
  };
  var despesas = function (d) { return [['Custos', d.custos], ['Pessoal', d.despPessoal], ['Administrativas e gerais', d.despAdm], ['Comerciais', d.despVendas], ['Tributárias', d.despTrib], ['Financeiras', d.despFin], ['IRPJ e CSLL', d.irCsll]].filter(function (x) { return +x[1] > 0; }).map(function (x) { return [x[0], +x[1]]; }).sort(function (a, b) { return b[1] - a[1]; }); };

  /* ---------- tela ---------- */
  D.html = function (db, cid, comp, admin) {
    var C = D.de(db, cid), cs = D.comps(db, cid);
    if (!cs.length) return '<p class="empty">' + (admin ? 'Nenhum balancete ou DRE importado. Use “Importar balancete/DRE” para gerar a análise e o relatório.' : 'A RQ ainda não publicou a análise do balancete e da DRE.') + '</p>';
    var c = cs.indexOf(comp) > -1 ? comp : cs[cs.length - 1], x = C.demo[c], ant = C.demo[cs[cs.indexOf(c) - 1]], i = D.ind(x);
    var ev = cs.slice(Math.max(0, cs.indexOf(c) - 11), cs.indexOf(c) + 1).map(function (k) { return { c: k, v: C.demo[k] }; });
    var kpi = function (t, v, s) { return '<div class="kpi"><span>' + t + '</span><strong>' + v + '</strong>' + (s ? '<small style="display:block;color:var(--muted)">' + s + '</small>' : '') + '</div>'; };
    return '<div class="row between" style="margin-bottom:12px;align-items:flex-end;flex-wrap:wrap;gap:10px"><label>Competência<select data-dcomp>' + cs.slice().reverse().map(function (k) { return '<option value="' + k + '"' + (k === c ? ' selected' : '') + '>' + fcomp(k) + '</option>'; }).join('') + '</select></label><div class="row" style="gap:8px">' +
      (admin ? '<button class="btn b-line" data-ddel="' + c + '">Excluir balancete/DRE de ' + fcomp(c) + '</button>' : '') + '<button class="btn b-blue" data-drel="' + c + '">Baixar relatório em PDF</button></div></div>' +
      '<div class="kpis">' + (i.temDre ? kpi('Receita líquida', brl(i.rl), 'bruta ' + brl(i.rb)) + kpi('Lucro bruto', brl(i.lb), 'margem ' + pct(i.mb)) + kpi('Resultado do período', '<span style="color:' + (i.ll >= 0 ? 'var(--ok)' : 'var(--bad)') + '">' + brl(i.ll) + '</span>', 'margem líquida ' + pct(i.ml)) : '') + (i.temBal ? kpi('Liquidez corrente', dec(i.lc), 'capital de giro ' + brl(i.cg)) + kpi('Endividamento', pct(i.end), 'PL ' + brl((x.bal || {}).pl)) : '') + '</div>' +
      (i.temDre ? '<section class="card"><h2>Da receita ao resultado</h2><p class="help"><span style="color:' + AZUL + '"><i class="lg"></i></span> totais · <span style="color:' + LAR + '"><i class="lg"></i></span> o que reduziu o resultado · <span style="color:' + VERDE + '"><i class="lg"></i></span> o que somou</p>' + svgCascata(x) + '</section>' : '') +
      '<div class="cols">' + (i.temDre ? '<section class="card" style="flex:1 1 380px"><h2>Para onde foi o dinheiro</h2>' + barrasH(despesas(x.dre || {}), i.rl, LAR) + '</section>' : '') + (i.temBal ? '<section class="card" style="flex:1 1 320px"><h2>Estrutura do balanço</h2>' + svgBalanco(x.bal || {}) + '</section>' : '') + '</div>' +
      '<section class="card"><h2>Evolução</h2><p class="help"><span style="color:' + AZUL + '"><i class="lg"></i></span> receita líquida · <span style="color:' + VERDE + '"><i class="lg"></i></span> resultado</p>' + svgEvolucao(ev) + '</section>' +
      '<section class="card"><h2>Indicadores</h2>' + indTabela(i) + '</section>' +
      '<section class="card" style="background:#153157;color:#fff;border-color:#153157"><h2 style="color:#fff">Leitura dos números</h2><ul style="line-height:1.7;color:#E3EAF5;margin:0;padding-left:18px">' + D.leitura(x, ant).map(function (t) { return '<li>' + e(t) + '</li>'; }).join('') + '</ul></section>' +
      '<p class="help">Fonte: ' + e([x.arq && x.arq.dre, x.arq && x.arq.bal].filter(Boolean).join(' · ') || 'lançamento manual') + '. Indicadores calculados pela RQ a partir do balancete e da DRE da competência.</p>';
  };
  D.bind = function (box, db, cl, onComp, onDel) {
    var s = box.querySelector('[data-dcomp]'); if (s) s.onchange = function () { onComp(s.value); };
    var r = box.querySelector('[data-drel]'); if (r) r.onclick = function () { D.relatorio(db, cl, r.getAttribute('data-drel')); };
    var d = box.querySelector('[data-ddel]'); if (d && onDel) d.onclick = function () { onDel(d.getAttribute('data-ddel')); };
  };

  /* ---------- relatório em PDF (janela de impressão timbrada) ---------- */
  D.relatorio = function (db, cl, comp) {
    var C = D.de(db, cl.id), cs = D.comps(db, cl.id), x = C.demo[comp], ant = C.demo[cs[cs.indexOf(comp) - 1]], i = D.ind(x), com = (C.coment || {})[comp];
    var ev = cs.slice(Math.max(0, cs.indexOf(comp) - 11), cs.indexOf(comp) + 1).map(function (k) { return { c: k, v: C.demo[k] }; });
    var logo = location.origin + '/assets/logo-rq.png?v=20261222', dd = x.dre || {}, bb = x.bal || {};
    var linha = function (t, v, forte) { return v == null || v === '' ? '' : '<tr' + (forte ? ' class="f"' : '') + '><td>' + t + '</td><td class="r">' + brl(v) + '</td><td class="r">' + (i.rl ? pct((+v) / i.rl) : '') + '</td></tr>'; };
    var dreT = '<table><thead><tr><th>Demonstração do resultado</th><th class="r">Valor</th><th class="r">% receita líq.</th></tr></thead><tbody>' + linha('Receita bruta', dd.receitaBruta) + linha('(-) Deduções', dd.deducoes) + linha('Receita líquida', i.rl, 1) + linha('(-) Custos', dd.custos) + linha('Lucro bruto', dd.lucroBruto, 1) + linha('(-) Despesas com pessoal', dd.despPessoal) + linha('(-) Despesas administrativas', dd.despAdm) + linha('(-) Despesas comerciais', dd.despVendas) + linha('(-) Despesas tributárias', dd.despTrib) + linha('(-) Despesas financeiras', dd.despFin) + linha('(+) Receitas financeiras', dd.recFin) + linha('(-) IRPJ e CSLL', dd.irCsll) + linha('Resultado do período', dd.lucroLiquido, 1) + '</tbody></table>';
    var balT = i.temBal ? '<table><thead><tr><th>Balanço patrimonial (resumo)</th><th class="r">Saldo</th></tr></thead><tbody>' + [['Ativo circulante', bb.ativoCirc], ['  Disponível', bb.disponivel], ['  Clientes', bb.clientes], ['  Estoques', bb.estoques], ['Ativo não circulante', bb.ativoNaoCirc], ['Ativo total', bb.ativoTotal, 1], ['Passivo circulante', bb.passivoCirc], ['  Fornecedores', bb.fornecedores], ['  Empréstimos', bb.emprestimos], ['Passivo não circulante', bb.passivoNaoCirc], ['Patrimônio líquido', bb.pl, 1]].filter(function (r) { return r[1] != null && r[1] !== ''; }).map(function (r) { return '<tr' + (r[2] ? ' class="f"' : '') + '><td>' + r[0].replace(/^  /, '&nbsp;&nbsp;&nbsp;') + '</td><td class="r">' + brl(r[1]) + '</td></tr>'; }).join('') + '</tbody></table>' : '';
    var h = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório gerencial ' + e(fcomp(comp)) + ' — ' + e(cl.nome) + '</title><style>@page{size:A4;margin:14mm 12mm 16mm}*{box-sizing:border-box}body{font:12px/1.5 "DM Sans",Arial,sans-serif;color:#1F2A37;margin:0}h1{font:800 20px Montserrat,Arial,sans-serif;color:#153157;margin:0}h2{font:700 14px Montserrat,Arial,sans-serif;color:#153157;margin:18px 0 8px;border-bottom:2px solid #FC8036;padding-bottom:4px}.top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #153157;padding-bottom:10px;margin-bottom:14px}.top img{height:46px}.muted{color:#777578}.kp{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.kp div{border:1px solid #D5DCE6;border-radius:8px;padding:8px}.kp span{display:block;color:#777578;font-size:10.5px}.kp b{font-size:15px;color:#153157}table{width:100%;border-collapse:collapse;margin:6px 0}th,td{padding:5px 7px;border-bottom:1px solid #E5EAF0;text-align:left}th{background:#153157;color:#fff;font-weight:600}.r{text-align:right}tr.f td{font-weight:700;background:#F2F5F9}.tag{padding:1px 8px;border-radius:99px;font-size:10.5px;font-weight:700}.tag.ok{background:#DDF3E8;color:#0F7A4D}.tag.warn{background:#FFEBD9;color:#9A4A0F}.tag.bad{background:#FBE1DF;color:#B42318}.box{background:#153157;color:#fff;border-radius:10px;padding:12px 16px}.box h2{color:#fff;border-color:#FC8036}.pb{page-break-inside:avoid}.bars .bar-row{display:grid;grid-template-columns:170px 1fr 110px;gap:8px;align-items:center;margin:4px 0}.bar-track{height:10px;background:#EEF2F7;border-radius:99px;overflow:hidden}.bar-track i{display:block;height:100%}small{font-size:10px}footer{margin-top:18px;font-size:10px;color:#777578;border-top:1px solid #D5DCE6;padding-top:6px}</style></head><body>' +
      '<div class="top"><div><h1>Relatório gerencial</h1><div class="muted">' + e(cl.nome) + ' · competência ' + e(fcomp(comp)) + '</div></div><img src="' + logo + '" alt="RQ Contabilidade"></div>' +
      '<div class="kp">' + (i.temDre ? '<div><span>Receita líquida</span><b>' + brl0(i.rl) + '</b></div><div><span>Margem bruta</span><b>' + pct(i.mb) + '</b></div><div><span>Resultado</span><b style="color:' + (i.ll >= 0 ? '#0F7A4D' : '#B42318') + '">' + brl0(i.ll) + '</b></div><div><span>Margem líquida</span><b>' + pct(i.ml) + '</b></div>' : '') + (i.temBal ? '<div><span>Liquidez corrente</span><b>' + dec(i.lc) + '</b></div><div><span>Endividamento</span><b>' + pct(i.end) + '</b></div><div><span>Capital de giro</span><b>' + brl0(i.cg) + '</b></div><div><span>Patrimônio líquido</span><b>' + brl0(bb.pl) + '</b></div>' : '') + '</div>' +
      '<div class="box pb" style="margin-top:12px"><h2>Leitura dos números</h2><ul style="margin:0;padding-left:16px">' + D.leitura(x, ant).map(function (t) { return '<li>' + e(t) + '</li>'; }).join('') + '</ul></div>' +
      (com && com.texto ? '<div class="pb"><h2>Comentário do contador</h2><p>' + e(com.texto).replace(/\n/g, '<br>') + '</p></div>' : '') +
      (i.temDre ? '<div class="pb"><h2>Da receita ao resultado</h2>' + svgCascata(x) + '</div><div class="pb"><h2>Para onde foi o dinheiro</h2>' + barrasH(despesas(dd), i.rl, LAR) + '</div>' : '') +
      (ev.length > 1 ? '<div class="pb"><h2>Evolução</h2><p class="muted"><span style="color:#153157"><i class="lg"></i></span> receita líquida · <span style="color:#0F7A4D"><i class="lg"></i></span> resultado</p>' + svgEvolucao(ev) + '</div>' : '') +
      '<div class="pb"><h2>Indicadores</h2>' + indTabela(i).replace(/<div class="tbl">|<\/div>$/g, '') + '</div>' +
      (i.temDre ? '<div class="pb"><h2>DRE resumida</h2>' + dreT + '</div>' : '') + (i.temBal ? '<div class="pb"><h2>Balanço</h2>' + svgBalanco(bb) + balT + '</div>' : '') +
      '<footer>RQ Contabilidade Empresarial · CNPJ 18.999.929/0001-31 · Manaus/AM · Relatório gerado em ' + new Date().toLocaleDateString('pt-BR') + ' a partir do balancete e da DRE da competência. Indicadores para apoio à gestão.</footer>' +
      '<script>window.onload=function(){setTimeout(function(){window.print();},400);};<\/script></body></html>';
    var w = window.open('', '_blank'); if (!w) { (NX.toast || alert)('Libere as janelas pop-up deste site para baixar o relatório.'); return; }
    w.document.open(); w.document.write(h); w.document.close();
  };

  /* ---------- importação (painel da equipe) ---------- */
  /* abre o diálogo; ao confirmar chama salvar(comp, registro) */
  D.importar = function (openDlg, df, compPadrao, salvar) {
    var estado = { linhas: [], col: 'ult', arq: {} };
    var campos = function (r) {
      return ['dre', 'bal'].map(function (g) { return '<h3 style="margin:14px 0 6px">' + (g === 'dre' ? 'DRE' : 'Balancete / balanço') + '</h3><div class="grid">' + PAD[g].map(function (p) { var v = r[g][p[0]]; return '<label>' + p[1] + '<input name="' + g + '.' + p[0] + '" inputmode="decimal" value="' + (v == null ? '' : String(v).replace('.', ',')) + '" placeholder="não encontrado">' + (r.origem[p[0]] ? '<small style="color:var(--muted);font-weight:400">linha: ' + e(r.origem[p[0]]).slice(0, 60) + '</small>' : '') + '</label>'; }).join('') + '</div>'; }).join('');
    };
    openDlg('<h2>Importar balancete e DRE</h2><p class="help">Envie os relatórios exportados do Domínio (Excel, CSV ou PDF). Pode enviar os dois juntos ou só um. Confira os valores encontrados antes de salvar: você pode corrigir qualquer campo.</p>' +
      '<div class="grid"><label>Competência<input name="comp" type="month" required value="' + compPadrao + '"></label><label>Arquivos (balancete e/ou DRE)<input type="file" id="ddarq" multiple accept=".xlsx,.xls,.csv,.txt,.pdf"></label><label>Coluna de valores<select id="ddcol"><option value="ult">Última coluna (saldo atual / valor do período)</option><option value="pri">Primeira coluna de valores</option></select></label></div><p class="help" id="ddst"></p><div id="ddcampos"></div>',
      function (fd) {
        var r = { dre: {}, bal: {} }, tem = 0;
        ['dre', 'bal'].forEach(function (g) { PAD[g].forEach(function (p) { var s = String(fd.get(g + '.' + p[0]) || '').trim(); if (!s) return; var n = numBR(s) || numBR(s + ',00'); var v = n ? n.v : parseFloat(s.replace(/\./g, '').replace(',', '.')); if (isFinite(v)) { r[g][p[0]] = v; tem++; } }); });
        if (!tem) { (NX.toast || alert)('Envie um arquivo ou preencha ao menos a receita.'); return false; }
        D.completar(r);
        return salvar(fd.get('comp'), { dre: r.dre, bal: r.bal, arq: estado.arq, linhas: estado.linhas.slice(0, 400).map(function (l) { return [l.desc, l.nums[l.nums.length - 1].v]; }) });
      });
    var sub = df.querySelector('[type=submit]'); if (sub) sub.textContent = 'Salvar e gerar análise';
    var st = df.querySelector('#ddst'), box = df.querySelector('#ddcampos');
    var redesenhar = function () { box.innerHTML = campos(D.identificar(estado.linhas, estado.col)); };
    box.innerHTML = campos({ dre: {}, bal: {}, origem: {} });
    df.querySelector('#ddcol').onchange = function (ev) { estado.col = ev.target.value; if (estado.linhas.length) redesenhar(); };
    df.querySelector('#ddarq').onchange = function (ev) {
      var fs = [].slice.call(ev.target.files || []); if (!fs.length) return; st.textContent = 'Lendo ' + fs.length + ' arquivo(s)…';
      Promise.all(fs.map(function (f) { return D.ler(f).then(function (l) { var dre = l.some(function (x) { return /RECEITA (OPERACIONAL )?(BRUTA|LIQUIDA)|LUCRO BRUTO/.test(norm(x.desc)); }) && !l.some(function (x) { return /^ATIVO CIRCULANTE/.test(norm(x.desc)); }); estado.arq[dre ? 'dre' : 'bal'] = f.name; return l; }); }))
        .then(function (ls) { estado.linhas = [].concat.apply([], ls); st.textContent = estado.linhas.length + ' linhas com valores lidas. Confira os campos abaixo.'; redesenhar(); })
        .catch(function (err) { st.textContent = 'Não consegui ler: ' + (err && err.message || err) + '. Tente exportar do Domínio em Excel.'; });
    };
  };
})();
