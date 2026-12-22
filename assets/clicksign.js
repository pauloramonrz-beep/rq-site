/* RQ · contratos pelo Clicksign (o serviço fica em api.rqcontabilidade.com.br) */
(function () {
  var C = window.NXC = { URL: 'https://api.rqcontabilidade.com.br/clicksign/clicksign.php', conf: null };
  function token() {
    if (!(window.NXA && NXA.sb)) return Promise.reject(new Error('Faça login novamente.'));
    return NXA.sb.auth.getSession().then(function (r) { var t = r.data && r.data.session && r.data.session.access_token; if (!t) throw new Error('Sessão expirada. Faça login novamente.'); return t; });
  }
  function chamar(acao, corpo, bin) {
    return token().then(function (t) {
      return fetch(C.URL + '?acao=' + acao, { method: 'POST', headers: { 'Authorization': 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo || {}) });
    }).then(function (r) {
      if (bin && r.ok) return r.blob();
      return r.json().catch(function () { return { ok: false, erro: 'Resposta inválida do serviço (' + r.status + ').' }; }).then(function (j) { if (!j.ok) throw new Error(j.erro || 'Falha no Clicksign.'); return j; });
    });
  }
  /* true quando o serviço está publicado e com a chave do Clicksign */
  C.ativo = function () {
    if (C.conf !== null) return Promise.resolve(C.conf);
    return fetch(C.URL + '?acao=status').then(function (r) { return r.json(); }).then(function (j) { C.conf = !!(j && j.configurado); C.ambiente = j && j.ambiente; return C.conf; }).catch(function () { C.conf = false; return false; });
  };
  C.enviar = function (contrato, nome, email) { return chamar('enviar', { contrato: contrato, nome: nome, email: email }); };
  C.consultar = function (envelope) { return chamar('consultar', { envelope: envelope }); };
  C.baixar = function (envelope, nomeArq) {
    return chamar('baixar', { envelope: envelope }, true).then(function (b) {
      var u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = nomeArq || 'Contrato_RQ_assinado.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
    });
  };
})();
