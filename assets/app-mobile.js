/* RQ — modo app no celular: barra superior, menu deslizante, atalhos embaixo e instalação (PWA). Sem dados em cache. */
(function(){
  var MQ=window.matchMedia('(max-width:760px)');
  var EQ=location.pathname.indexOf('/admin')===0;
  var PREF=EQ?['painel','clientes','processos','mensagens']:['inicio','arquivos','notas','mensagens'];
  var ICM='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  var deferred=null;
  function esc(s){return String(s||'').replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function fechar(app){(app||document.querySelector('.app'))&&(app||document.querySelector('.app')).classList.remove('mopen');document.documentElement.classList.remove('mlock');}
  function titulo(){var a=document.querySelector('.side a.nav[aria-current="page"] .lbl')||document.querySelector('.side a.nav[aria-current="page"]');if(a)return a.textContent.replace(/\d+$/,'').trim();var h=document.querySelector('.main .page-h h1');return h?h.textContent.trim():(EQ?'Painel da equipe':'Portal do cliente');}
  function montar(app){
    if(app.getAttribute('data-m'))return;app.setAttribute('data-m','1');
    var top=document.createElement('header');top.className='mtop';
    top.innerHTML='<button class="mbtn" type="button" aria-label="Abrir menu">'+ICM+'</button><img src="/assets/icone-rq-t.png" alt="" class="mlogo"><b class="mtit"></b>';
    var back=document.createElement('div');back.className='mback';
    var bot=document.createElement('nav');bot.className='mbot';bot.setAttribute('aria-label','Atalhos');
    app.insertBefore(top,app.firstChild);app.appendChild(back);app.appendChild(bot);
    top.querySelector('.mbtn').onclick=function(){app.classList.add('mopen');document.documentElement.classList.add('mlock');};
    back.onclick=function(){fechar(app);};
    app.addEventListener('click',function(ev){var a=ev.target.closest&&ev.target.closest('.side a');if(a)fechar(app);});
    var side=app.querySelector('.side');
    if(side&&!side.querySelector('.minst')){var ft=side.querySelector('.foot')||side;var b=document.createElement('a');b.href='#';b.className='minst';b.textContent='Instalar como app';b.onclick=function(ev){ev.preventDefault();instalar();};ft.insertBefore(b,ft.firstChild);}
    atualizar(app);
  }
  function atualizar(app){
    var t=app.querySelector('.mtit');if(t){var tx=titulo();if(t.textContent!==tx)t.textContent=tx;}
    var bot=app.querySelector('.mbot');if(!bot)return;
    var links=[].slice.call(app.querySelectorAll('.side a.nav'));if(!links.length)return;
    var key=function(a){return (a.getAttribute('href')||'').replace(/^#\//,'').split(/[\/?]/)[0];};
    var esc4=PREF.map(function(k){return links.filter(function(a){return key(a)===k;})[0];}).filter(Boolean);
    links.forEach(function(a){if(esc4.length<4&&esc4.indexOf(a)<0)esc4.push(a);});
    var html=esc4.slice(0,4).map(function(a){var ic=a.querySelector('.ni'),lb=a.querySelector('.lbl'),cn=a.querySelector('.cnt');
      return '<a href="'+esc(a.getAttribute('href'))+'"'+(a.getAttribute('aria-current')?' aria-current="page"':'')+'>'+(ic?ic.innerHTML:'')+'<span>'+esc((lb?lb.textContent:a.textContent).replace(/\d+$/,'').trim())+'</span>'+(cn&&cn.textContent.trim()?'<i>'+esc(cn.textContent.trim())+'</i>':'')+'</a>';}).join('')+
      '<button type="button" class="mmenu">'+ICM+'<span>Menu</span></button>';
    if(bot.getAttribute('data-h')!==html){bot.innerHTML=html;bot.setAttribute('data-h',html);bot.querySelector('.mmenu').onclick=function(){app.classList.add('mopen');document.documentElement.classList.add('mlock');};}
  }
  var pend=false;
  function varrer(){pend=false;var app=document.querySelector('.app');if(!app||!app.querySelector('.side'))return;montar(app);atualizar(app);}
  new MutationObserver(function(){if(!pend){pend=true;requestAnimationFrame(varrer);}}).observe(document.documentElement,{childList:true,subtree:true});
  window.addEventListener('hashchange',function(){fechar();});
  MQ.addEventListener&&MQ.addEventListener('change',function(){fechar();});
  document.addEventListener('keydown',function(ev){if(ev.key==='Escape')fechar();});
  /* instalação */
  window.addEventListener('beforeinstallprompt',function(ev){ev.preventDefault();deferred=ev;});
  function instalar(){
    if(deferred){deferred.prompt();deferred.userChoice.finally(function(){deferred=null;});return;}
    var ios=/iphone|ipad|ipod/i.test(navigator.userAgent),pronto=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone;
    var msg=pronto?'O app já está instalado neste aparelho.':ios?'No iPhone: abra no Safari, toque em Compartilhar (quadrado com seta) e depois em "Adicionar à Tela de Início".':'No Android: abra no Chrome, toque nos três pontos e depois em "Instalar app" ou "Adicionar à tela inicial".';
    if(window.NX&&NX.toast)NX.toast(msg);else alert(msg);
  }
  if('serviceWorker' in navigator)window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js',{scope:EQ?'/admin/':'/portal/'}).catch(function(){});});
})();
