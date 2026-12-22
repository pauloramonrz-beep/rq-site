// ===== CONFIGURAÇÕES DO SITE (edite aqui) =====
const CONFIG = {
  whatsapp: '5592981798779',
  cnpj: '18.999.929/0001-31', // informar o CNPJ da RQ antes de publicar
};

// Planos — contabilidade sob consulta (honorário fixo por cliente)
const PLANOS = {
  contab: [
    { nome: 'Simples Nacional', para: 'Comércio, serviços e clínicas no Simples', preco: null,
      itens: ['Contabilidade, fiscal e DP completos', 'Monitor de faixa, sublimite e Fator R', 'Números do mês com comentário do contador', 'Reuniões periódicas com ata e plano de ação', 'Portal com guias, documentos e notas'] },
    { nome: 'Lucro Presumido', para: 'Empresas em crescimento e equiparação hospitalar', preco: null, destaque: true,
      itens: ['Contabilidade, fiscal e DP completos', 'Apuração de IRPJ, CSLL, PIS e COFINS', 'Relatórios gerenciais mensais', 'Estudo anual de regime e pró-labore × lucros', 'Contador responsável dedicado'] },
    { nome: 'Lucro Real', para: 'Operações maiores e incentivos da ZFM', preco: null,
      itens: ['Tudo do Lucro Presumido', 'Apuração de IRPJ/CSLL e LALUR', 'PIS/COFINS não cumulativo e créditos', 'ECD, ECF e EFDs completas', 'Planejamento tributário contínuo'] },
  ],
  bpo: [
    { nome: 'Prata', para: 'Rotina financeira organizada', preco: 990,
      itens: ['Contas a pagar e a receber', 'Fluxo de caixa', 'Conciliação bancária', 'Relatórios financeiros'] },
    { nome: 'Ouro', para: 'Financeiro e faturamento', preco: 1290,
      itens: ['Tudo do plano Prata', 'Emissão e gestão de boletos', 'Emissão e gestão de notas fiscais'] },
    { nome: 'Diamante', para: 'O financeiro inteiro com a RQ', preco: 1590, destaque: true,
      itens: ['Tudo do plano Ouro', 'Agendamento de pagamentos', 'Rotina financeira completa sob gestão da RQ'] },
  ],
  cert: [
    { nome: 'e-CNPJ A1', para: 'Certificado digital da empresa', preco: 199, unico: true,
      itens: ['Validade de 12 meses', 'Emissão de NF-e e NFS-e', 'Acesso ao e-CAC, eSocial e SEFAZ', 'Instalação com suporte da RQ'] },
    { nome: 'e-CPF A1', para: 'Certificado digital da pessoa física', preco: 142.5, unico: true,
      itens: ['Validade de 12 meses', 'Declaração de IRPF e e-CAC', 'Assinatura digital de documentos', 'Instalação com suporte da RQ'] },
  ],
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const waLink = (msg) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg || 'Olá, RQ!')}`;
document.querySelectorAll('.js-wa').forEach((a) => { a.href = waLink(a.dataset.msg); a.target = '_blank'; a.rel = 'noopener'; });

// ===== Planos =====
const fmt = (v) => v.toLocaleString('pt-BR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
function renderPlanos(tab) {
  const box = document.getElementById('plans');
  box.classList.toggle('two-cols', PLANOS[tab].length === 2);
  box.setAttribute('aria-labelledby', 't-' + tab);
  box.innerHTML = PLANOS[tab].map((p) => {
    const msg = tab === 'cert' ? `Olá, RQ! Quero emitir um certificado digital ${p.nome}.`
      : tab === 'bpo' ? `Olá, RQ! Tenho interesse no BPO financeiro ${p.nome}.`
      : `Olá, RQ! Quero uma proposta de contabilidade (${p.nome}).`;
    return `<article class="plan ${p.destaque ? 'feat' : ''}">
      ${p.destaque && tab === 'bpo' ? '<span class="tag">Mais contratado</span>' : ''}
      <h3>${esc(p.nome)}</h3><p class="for">${esc(p.para)}</p>
      ${p.preco ? `<div class="price">R$ ${fmt(p.preco)}<small>${p.unico ? ' por emissão' : ' /mês'}</small></div>` : '<div class="price cons">Sob proposta</div>'}
      <ul>${p.itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
      <a class="btn ${p.destaque ? 'btn-navy' : 'btn-line'}" target="_blank" rel="noopener" href="${waLink(msg)}">${tab === 'cert' ? 'Quero o certificado' : tab === 'bpo' ? 'Quero este pacote' : 'Pedir proposta'}</a>
    </article>`;
  }).join('');
}
const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
tabs.forEach((b, i) => {
  b.addEventListener('click', () => { tabs.forEach((x) => x.setAttribute('aria-selected', x === b)); renderPlanos(b.dataset.tab); });
  b.addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
    const n = tabs[(i + (ev.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]; n.focus(); n.click();
  });
});
renderPlanos('contab');

// ===== Formulário → WhatsApp (nada é guardado no site) =====
document.getElementById('form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const f = ev.target, st = document.getElementById('form-st');
  let ok = true;
  ['nome', 'msg'].forEach((k) => { const el = f.elements[k], v = el.value.trim(); el.setAttribute('aria-invalid', !v); if (!v) ok = false; });
  if (!ok) { st.textContent = 'Preencha nome e mensagem para enviar.'; f.querySelector('[aria-invalid=true]').focus(); return; }
  const txt = `Olá, RQ! Sou ${f.nome.value.trim()}${f.empresa.value.trim() ? ', da ' + f.empresa.value.trim() : ''}.\nAssunto: ${f.assunto.value}\n\n${f.msg.value.trim()}`;
  window.open(waLink(txt), '_blank', 'noopener');
  st.textContent = 'Abrimos o WhatsApp com a sua mensagem. É só tocar em enviar.';
});

// ===== Rodapé =====
document.getElementById('ano').textContent = new Date().getFullYear();
document.getElementById('cnpj').textContent = CONFIG.cnpj;

// ===== Menu =====
const hdr = document.getElementById('hdr'), nav = document.getElementById('nav'), burger = document.getElementById('burger');
const onScroll = () => hdr.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true }); onScroll();
const fecha = () => { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); burger.setAttribute('aria-label', 'Abrir menu'); };
burger.addEventListener('click', () => {
  const ab = !nav.classList.contains('open'); nav.classList.toggle('open', ab);
  burger.setAttribute('aria-expanded', ab); burger.setAttribute('aria-label', ab ? 'Fechar menu' : 'Abrir menu');
});
nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', fecha));
addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fecha(); });

// ===== Aparecer ao rolar =====
document.querySelectorAll('.sec-head, .compare, .cycle li, .svc li, .team li, .report').forEach((el) => el.classList.add('rv'));
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.1 });
document.querySelectorAll('.rv').forEach((el) => io.observe(el));
