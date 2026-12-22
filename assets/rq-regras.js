/* RQ — regras próprias: vencimento dos honorários e reajuste dos contratos.
   Usado pelo painel (Contratos, Financeiro, Painel, Agenda) e pelo portal. */
(function(){
var R=window.RQR={};
function pad(n){return String(n).padStart(2,'0');}
function iso(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function ultimoDia(y,m){return new Date(y,m,0).getDate();} /* m = 1..12 */
function shift(ym,n){var y=+ym.slice(0,4),m=+ym.slice(5,7)-1+n;return new Date(y,m,1).getFullYear()+'-'+pad(new Date(y,m,1).getMonth()+1);}
R.shift=shift;

/* Páscoa (algoritmo de Meeus) → Sexta-feira Santa */
function pascoa(y){var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mes=Math.floor((h+l-7*m+114)/31),dia=((h+l-7*m+114)%31)+1;return new Date(y,mes-1,dia);}

/* Feriados que contam para o 5º dia útil: nacionais, estadual do Amazonas e municipal de Manaus.
   Carnaval e Corpus Christi são ponto facultativo e não entram. Datas extras: RQR.extras = ['AAAA-MM-DD', ...] */
R.extras=[];
R.feriados=function(y){
  var f={};
  [['01-01','Confraternização Universal'],['04-21','Tiradentes'],['05-01','Dia do Trabalho'],['09-07','Independência do Brasil'],
   ['10-12','Nossa Senhora Aparecida'],['11-02','Finados'],['11-15','Proclamação da República'],['11-20','Dia Nacional de Zumbi e da Consciência Negra'],['12-25','Natal'],
   ['09-05','Elevação do Amazonas à Categoria de Província (AM)'],['10-24','Aniversário de Manaus']].forEach(function(x){f[y+'-'+x[0]]=x[1];});
  var sx=pascoa(y);sx.setDate(sx.getDate()-2);f[iso(sx)]='Sexta-feira Santa';
  (R.extras||[]).forEach(function(d){if(String(d).slice(0,4)===String(y))f[d]='Feriado extra';});
  return f;
};
R.diaUtil=function(d){var w=d.getDay();if(w===0||w===6)return false;return !R.feriados(d.getFullYear())[iso(d)];};
R.quintoDiaUtil=function(ym){var y=+ym.slice(0,4),m=+ym.slice(5,7)-1,d=new Date(y,m,1),n=0;
  while(true){if(R.diaUtil(d)){n++;if(n===5)return iso(d);}d.setDate(d.getDate()+1);}};

/* Regras de vencimento: '25', '30', 'ultimo' (último dia do mês) e '5du' (5º dia útil do mês seguinte).
   Contratos antigos só com dia_venc numérico continuam funcionando. */
R.REGRAS=[['25','Dia 25'],['30','Dia 30'],['ultimo','Último dia do mês'],['5du','5º dia útil do mês seguinte']];
R.regra=function(k){if(!k)return '30';var r=k.venc_regra;if(r)return String(r);var d=+k.dia_venc;if(d===25)return '25';if(d>=31)return 'ultimo';return d?String(d):'30';};
R.label=function(k){var r=typeof k==='object'?R.regra(k):String(k);var x=R.REGRAS.filter(function(a){return a[0]===r;})[0];return x?x[1]:'Dia '+r;};
/* comp = 'AAAA-MM' (competência da fatura) → data de vencimento */
R.vencimento=function(comp,k){var r=typeof k==='object'?R.regra(k):String(k||'30'),y=+comp.slice(0,4),m=+comp.slice(5,7),ult=ultimoDia(y,m);
  if(r==='5du')return R.quintoDiaUtil(shift(comp,1));
  if(r==='ultimo')return comp+'-'+pad(ult);
  return comp+'-'+pad(Math.min(+r||30,ult));};
/* número usado na coluna dia_venc (1..31), para compatibilidade com telas antigas */
R.diaCompat=function(r){return r==='25'?25:r==='ultimo'?31:r==='5du'?5:30;};

/* ---------- Reajuste ---------- */
R.INDICES=[['IPCA','IPCA (IBGE)'],['IGP-M','IGP-M (FGV)'],['INPC','INPC (IBGE)'],['fixo','Percentual fixo'],['negociado','Negociado']];
R.valorVigente=function(k){return +(k.valor_vigente!=null&&k.valor_vigente!==''?k.valor_vigente:k.valor)||0;};
/* valor que vale para a competência comp: aplica as alterações com vigência até ela */
R.valorEm=function(k,comp){var v=+k.valor||0,l=(k.alteracoes||[]).slice().sort(function(a,b){return String(a.em).localeCompare(String(b.em));});
  if(!l.length)return R.valorVigente(k);l.forEach(function(a){if(!a.vigencia||String(a.vigencia).slice(0,7)<=comp)v=+a.para;});return v;};
R.mesBase=function(k){return +k.mes_base||(k.inicio?+k.inicio.slice(5,7):0);};
/* contratos ativos que fazem aniversário de reajuste no mês ym */
R.doMes=function(lista,ym){var m=+ym.slice(5,7);return (lista||[]).filter(function(k){
  if(k.status!=='assinado')return false;if(R.indice(k)==='negociado'&&!k.mes_base)return false;
  if(R.mesBase(k)!==m)return false;if(k.inicio&&k.inicio.slice(0,7)>shift(ym,-12))return false; /* só depois de 12 meses */
  return !(k.alteracoes||[]).some(function(a){return a.tipo==='reajuste'&&String(a.vigencia||'').slice(0,4)===ym.slice(0,4);});});};
R.indice=function(k){var i=k.indice||'';if(i)return i;var t=String(k.reajuste||'').toUpperCase();if(/IGP/.test(t))return 'IGP-M';if(/INPC/.test(t))return 'INPC';if(/IPCA/.test(t))return 'IPCA';return '';};
R.sugerido=function(k,pct){var v=R.valorVigente(k);return Math.round(v*(1+(+pct||0)/100)*100)/100;};
/* contratos com término ou renovação nos próximos N dias */
R.vencendo=function(lista,dias,hoje){hoje=hoje||iso(new Date());var lim=new Date(hoje+'T12:00:00');lim.setDate(lim.getDate()+(dias||60));var L=iso(lim);
  return (lista||[]).filter(function(k){return k.status==='assinado'&&k.fim&&k.fim>=hoje&&k.fim<=L;});};
R.semIndice=function(lista){return (lista||[]).filter(function(k){return k.status==='assinado'&&(!R.indice(k)||!R.mesBase(k));});};
})();
