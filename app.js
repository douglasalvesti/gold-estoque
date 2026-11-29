import { inventory } from './db.js';

const $ = (selector) => document.querySelector(selector);
const main = $('#main');
let items = [];
let query = '';
let filter = 'todos';
let pendingDelete;
let toastTimer;
let installPrompt;
let lastFocused;
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('gold-estoque') : null;
const money = (value) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value / 100);
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icons = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/><path d="M9 21v-8h6v8"/>',
  stock: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4m-3 14h2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  edit: '<path d="m16 3 5 5-12 12-6 1 1-6Z"/><path d="m13 6 5 5"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  shield: '<path d="m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6Z"/><path d="m8 12 3 3 5-6"/>',
  trend: '<path d="m3 17 6-6 4 4 8-11M15 4h6v6"/>',
  box: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="M3 8v9l9 5 9-5V8M12 13v9"/>'
};
function icon(name, className = '') { return `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.phone}</svg>`; }

const links = [ ['inicio','home','Início'], ['estoque','stock','Estoque'], ['cadastro','plus','Novo aparelho'] ];
function renderNav() {
  const current = location.hash.slice(1).split('/')[0] || 'inicio';
  const markup = links.map(([href, image, label]) => `<a href="#${href}" ${current === href ? 'aria-current="page"' : ''}>${icon(image)}<span>${label}</span></a>`).join('') + `<button type="button" data-about>${icon('info')}<span>Sobre o app</span></button>`;
  $('#desktop-nav').innerHTML = markup;
  $('#mobile-nav').innerHTML = markup;
}

function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').classList.add('show');
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 4500);
}

function countLabel(n, one, many) { return `${n} ${n === 1 ? one : many}`; }
function title(eyebrow, heading, description, action = '') {
  return `<div class="page-heading"><div><p class="eyebrow">${eyebrow}</p><h1 tabindex="-1">${heading}</h1><p class="page-description">${description}</p></div>${action}</div>`;
}
function badge(item) { return `<span class="badge ${item.status === 'vendido' ? 'sold' : ''}"><i></i>${item.status === 'vendido' ? 'Vendido' : 'Disponível'}</span>`; }
function phoneArt(item, large = false) {
  const colors = { preto:'#3e4341', branco:'#e3e5df', azul:'#8dabc5', rosa:'#d9bbc4', verde:'#acba9c', roxo:'#b4a7c4', natural:'#c4bcae', dourado:'#d7c29b', desert:'#c9b59b', silver:'#d6dbda', prata:'#d6dbda', laranja:'#d8986f' };
  const color = Object.entries(colors).find(([key]) => item.cor.toLowerCase().includes(key))?.[1] || '#b8c0b8';
  return `<div class="phone-art ${large ? 'large' : ''}" style="--phone:${color}" aria-hidden="true"><span class="phone-body"><span class="phone-lens one"></span><span class="phone-lens two"></span><span class="phone-lens three"></span><span class="phone-logo">g.</span></span><span class="phone-shadow"></span></div>`;
}

function renderHome() {
  const available = items.filter((item) => item.status === 'disponivel');
  const sold = items.length - available.length;
  main.innerHTML = title('VISÃO GERAL', 'Seu estoque,<br><span>sob controle.</span>', 'Mais clareza para cuidar de cada aparelho.', `<a class="button primary" href="#cadastro">${icon('plus')} Novo aparelho</a>`) + `
    <section class="metrics" aria-label="Resumo do estoque"><article class="metric"><span class="metric-icon">${icon('phone')}</span><p>Aparelhos disponíveis</p><strong>${String(available.length).padStart(2,'0')}</strong><small>Prontos para a próxima venda</small></article><article class="metric"><span class="metric-icon">${icon('check')}</span><p>Aparelhos vendidos</p><strong>${String(sold).padStart(2,'0')}</strong><small>Registros marcados como vendidos</small></article><article class="metric metric-value"><span class="metric-icon">${icon('trend')}</span><p>Valor do estoque disponível</p><strong>${money(available.reduce((sum,item) => sum + item.precoCentavos, 0))}</strong><small>Soma dos preços dos aparelhos disponíveis</small></article></section>
    <div class="home-columns"><section class="recent panel"><div class="section-heading"><div><p class="eyebrow">TUDO EM ORDEM</p><h2>Últimos aparelhos</h2></div><a class="text-link" href="#estoque">Ver estoque ${icon('arrow')}</a></div>${items.length ? `<div class="recent-items">${items.slice(0,3).map((item)=>`<a class="recent-item" href="#edicao/${encodeURIComponent(item.id)}">${phoneArt(item)}<div class="recent-detail"><strong>${escape(item.modelo)}</strong><span>${escape(item.armazenamento)} GB · ${escape(item.cor)}</span>${badge(item)}</div><span class="recent-price">${money(item.precoCentavos)}${icon('arrow')}</span></a>`).join('')}</div>` : `<div class="empty-state"><span class="empty-icon">${icon('box')}</span><h3>Seu estoque começa aqui.</h3><p>Cadastre o primeiro aparelho e mantenha<br>as informações sempre à mão.</p><a class="button secondary" href="#cadastro">Adicionar primeiro aparelho ${icon('arrow')}</a></div>`}</section>
    <aside class="welcome-card"><span class="welcome-number">01 / SIMPLIFIQUE</span><div class="welcome-art" aria-hidden="true"><span></span><span></span><span></span></div><h2>Um lugar para<br>cada aparelho.</h2><p>Cadastre, acompanhe e atualize seu estoque em poucos toques.</p><div class="welcome-foot">${icon('shield')} Salvo no seu estoque</div></aside></div>
    <div class="offline-note">${icon('check')} <span id="offline-state">Preparando o uso offline…</span></div>`;
  updateOfflineState();
}

function renderStock() {
  main.innerHTML = title('SEU INVENTÁRIO', 'Estoque de aparelhos', 'Encontre as informações certas, na hora de vender.', `<a class="button primary" href="#cadastro">${icon('plus')} Novo aparelho</a>`) + `
  <section class="stock-section"><div class="stock-toolbar"><label class="search"><span class="sr-only">Buscar por modelo ou cor</span>${icon('search')}<input id="search" type="search" placeholder="Buscar por modelo ou cor…" value="${escape(query)}" autocomplete="off"></label><div class="filters" role="group" aria-label="Filtrar por disponibilidade">${[['todos','Todos'],['disponivel','Disponíveis'],['vendido','Vendidos']].map(([key,label])=>`<button type="button" data-filter="${key}" aria-pressed="${filter===key}">${label}</button>`).join('')}</div></div><div class="stock-count" id="stock-count" aria-live="polite"></div><div id="stock-items" class="stock-grid"></div></section>`;
  renderStockItems();
  $('#search').addEventListener('input', (event) => { query = event.target.value; renderStockItems(); });
}

function renderStockItems() {
  const normalized = query.toLocaleLowerCase('pt-BR').trim();
  const visible = items.filter((item) => (filter==='todos' || item.status===filter) && `${item.modelo} ${item.cor}`.toLocaleLowerCase('pt-BR').includes(normalized));
  $('#stock-count').textContent = countLabel(visible.length, 'aparelho encontrado', 'aparelhos encontrados');
  $('#stock-items').innerHTML = visible.length ? visible.map((item)=>`<article class="stock-card"><div class="product-visual">${badge(item)}<span class="condition">${escape(item.condicao)}</span>${phoneArt(item,true)}</div><div class="product-content"><p class="product-storage">${escape(item.armazenamento)} GB · ${escape(item.cor)}</p><h2>${escape(item.modelo)}</h2><strong class="product-price">${money(item.precoCentavos)}</strong><div class="product-actions"><a class="button secondary" href="#edicao/${encodeURIComponent(item.id)}" aria-label="Editar ${escape(item.modelo)}">${icon('edit')} Editar</a><button class="icon-button delete-button" data-delete="${escape(item.id)}" aria-label="Excluir ${escape(item.modelo)}">${icon('trash')}</button></div></div></article>`).join('') : `<div class="empty-state stock-empty"><span class="empty-icon">${icon('search')}</span><h2>${items.length ? 'Nenhum aparelho encontrado.' : 'Seu estoque está vazio.'}</h2><p>${items.length ? 'Tente outro modelo, cor ou filtro.' : 'Comece cadastrando seu primeiro aparelho.'}</p>${items.length ? '<button class="button secondary" id="reset-search">Limpar busca e filtros</button>' : '<a class="button primary" href="#cadastro">Novo aparelho</a>'}</div>`;
  $('#reset-search')?.addEventListener('click', () => { query='';filter='todos';renderStock(); });
}

function field(name, label, content, hint = '') { return `<div class="field"><label for="${name}">${label} <span aria-hidden="true">*</span></label>${content}${hint ? `<small>${hint}</small>` : ''}</div>`; }
function renderForm(item) {
  const editing = !!item;
  const data = item || { modelo:'',armazenamento:'128',cor:'',condicao:'Lacrado',precoCentavos:0,status:'disponivel' };
  main.innerHTML = `<a href="#estoque" class="back-link">${icon('back')} Voltar para o estoque</a>` + title(editing?'ATUALIZE SEU ESTOQUE':'UM NOVO COMEÇO',editing?'Editar aparelho':'Novo aparelho',editing?'Mantenha as informações deste aparelho em dia.':'As informações essenciais, em um só lugar.') + `
  <div class="form-layout"><form id="device-form" class="panel device-form"><div class="form-section-title"><span>01</span><div><h2>Informações do aparelho</h2><p>Todos os campos abaixo são obrigatórios.</p></div></div><div class="form-fields">
  ${field('modelo','Modelo',`<input id="modelo" name="modelo" type="text" maxlength="60" placeholder="Ex.: iPhone 16" value="${escape(data.modelo)}" required autocomplete="off">`)}
  <div class="field-row">${field('armazenamento','Armazenamento',`<select id="armazenamento" name="armazenamento" required>${['64','128','256','512','1024','2048'].map((v)=>`<option value="${v}" ${data.armazenamento===v?'selected':''}>${v==='1024'?'1 TB':v==='2048'?'2 TB':v+' GB'}</option>`).join('')}</select>`)}${field('cor','Cor',`<input id="cor" name="cor" type="text" maxlength="30" placeholder="Ex.: Preto" value="${escape(data.cor)}" required autocomplete="off">`)}</div>
  <div class="field-row">${field('condicao','Condição',`<select id="condicao" name="condicao" required>${['Lacrado','Seminovo'].map((v)=>`<option ${data.condicao===v?'selected':''}>${v}</option>`).join('')}</select>`)}${field('preco','Preço de venda',`<div class="price-input"><span>R$</span><input id="preco" name="preco" type="text" inputmode="decimal" placeholder="0,00" maxlength="15" value="${data.precoCentavos?(data.precoCentavos/100).toFixed(2).replace('.',','):''}" required></div>`)}</div>
  ${field('status','Disponibilidade',`<select id="status" name="status" required><option value="disponivel" ${data.status==='disponivel'?'selected':''}>Disponível para venda</option><option value="vendido" ${data.status==='vendido'?'selected':''}>Vendido</option></select>`)}
  </div><p class="form-error" id="form-error" role="alert" hidden></p><div class="form-actions"><a class="button secondary" href="#estoque">Cancelar</a><button class="button primary" type="submit">${icon('check')} ${editing?'Salvar alterações':'Salvar aparelho'}</button></div></form>
  <aside class="form-note"><span class="note-icon">${icon('phone')}</span><p class="eyebrow">CADA DETALHE CONTA</p><h2>Informação certa.<br>Venda mais simples.</h2><p>Modelo, cor e armazenamento ajudam você a encontrar o aparelho ideal para cada cliente.</p><div class="note-divider"></div><p>${icon('shield')} Os dados são salvos no banco do estoque após a confirmação do envio.</p><small>Este navegador mantém a identificação do seu estoque. Em outro navegador, será criado um estoque separado.</small></aside></div>`;
  $('#preco').addEventListener('input', (event) => event.target.setCustomValidity(''));
  $('#preco').addEventListener('blur', () => { const cents=parsePrice($('#preco').value); if(Number.isInteger(cents)&&cents>0) $('#preco').value=(cents/100).toFixed(2).replace('.',','); });
  $('#device-form').addEventListener('submit', (event) => saveForm(event,item));
}

export function parsePrice(input) {
  let raw=input.trim().replace(/R\$|\s/g,'');
  if(!raw || !/^[\d.,]+$/.test(raw)) return NaN;
  if(raw.includes(',')) {
    if((raw.match(/,/g)||[]).length!==1) return NaN;
    raw=raw.replace(/\./g,'').replace(',','.');
  } else if(/^\d{1,3}(\.\d{3})+$/.test(raw)) raw=raw.replace(/\./g,'');
  if(!/^\d+(\.\d{1,2})?$/.test(raw)) return NaN;
  const cents=Math.round(Number(raw)*100);
  return Number.isSafeInteger(cents)&&cents<=1000000000?cents:NaN;
}

async function saveForm(event,item) {
  event.preventDefault();
  const form=event.currentTarget;
  const modelo=$('#modelo').value.trim();
  const cor=$('#cor').value.trim();
  const precoCentavos=parsePrice($('#preco').value);
  if(!modelo || !cor) { $('#form-error').hidden=false;$('#form-error').textContent='Preencha o modelo e a cor do aparelho.';return; }
  if(!Number.isInteger(precoCentavos)||precoCentavos<=0) { $('#preco').setCustomValidity('Informe um preço válido maior que zero. Ex.: 4500,00');$('#preco').reportValidity();return; }
  const fields={ modelo,cor,precoCentavos,armazenamento:$('#armazenamento').value,condicao:$('#condicao').value,status:$('#status').value };
  const button=form.querySelector('[type="submit"]');button.disabled=true;
  try {
    const saved=item?await inventory.update(item.id,fields):await inventory.create(fields);
    items=[saved,...items.filter(entry=>entry.id!==saved.id)];query='';filter='todos';
    let refreshed=true;
    try { items=await inventory.list(); } catch { refreshed=false; }
    channel?.postMessage('changed');
    const message=item?'Alterações salvas com sucesso.':'Aparelho cadastrado com sucesso.';
    toast(refreshed?message:message+' Recarregue para atualizar a lista completa.');
    location.hash='estoque';
  } catch(error) {
    $('#form-error').hidden=false;$('#form-error').textContent='Não foi possível salvar. '+error.message;button.disabled=false;
  }
}

async function renderRoute() {
  renderNav();
  const route=location.hash.slice(1) || 'inicio';
  if(route==='inicio') renderHome();
  else if(route==='estoque') renderStock();
  else if(route==='cadastro') renderForm();
  else if(route.startsWith('edicao/')) {
    const item=await inventory.get(decodeURIComponent(route.slice(7)));
    if(item) renderForm(item);else {toast('Este aparelho não foi encontrado.');location.hash='estoque';return;}
  } else { location.hash='inicio';return; }
  main.setAttribute('aria-busy','false');
  document.title=`${route.startsWith('edicao/')?'Editar aparelho':route==='cadastro'?'Novo aparelho':route==='estoque'?'Estoque':'Início'} · Gold Estoque`;
  window.scrollTo({top:0,behavior:'instant'});
}

document.addEventListener('click', (event) => {
  if(event.target.closest('[data-about]')||event.target.closest('#about-shortcut')) {lastFocused=document.activeElement;$('#about-dialog').showModal();}
  const target=event.target.closest('[data-delete]');
  if(target) {
    pendingDelete=items.find((item)=>item.id===target.dataset.delete);
    if(!pendingDelete)return;
    lastFocused=target;
    $('#delete-description').textContent=`${pendingDelete.modelo} · ${pendingDelete.armazenamento} GB · ${pendingDelete.cor}`;
    $('#delete-dialog').showModal();$('#cancel-delete').focus();
  }
  const targetFilter=event.target.closest('[data-filter]');
  if(targetFilter) {
    filter=targetFilter.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((button)=>button.setAttribute('aria-pressed',button.dataset.filter===filter));
    renderStockItems();
  }
});
$('#cancel-delete').addEventListener('click',()=>$('#delete-dialog').close());
$('#close-about').addEventListener('click',()=>$('#about-dialog').close());
[$('#delete-dialog'),$('#about-dialog')].forEach((dialog)=>dialog.addEventListener('close',()=>{ if(lastFocused?.isConnected)lastFocused.focus(); }));
$('#confirm-delete').addEventListener('click',async()=>{
  if(!pendingDelete)return;
  const button=$('#confirm-delete');button.disabled=true;
  try {
    await inventory.delete(pendingDelete.id);
    items=items.filter(item=>item.id!==pendingDelete.id);pendingDelete=null;
    let refreshed=true;
    try { items=await inventory.list(); } catch { refreshed=false; }
    channel?.postMessage('changed');
    $('#delete-dialog').close();await renderRoute();
    toast(refreshed?'Aparelho excluído com sucesso.':'Aparelho excluído. Recarregue para atualizar a lista completa.');
  } catch(error) {toast('Não foi possível excluir o aparelho. '+error.message);}
  finally {button.disabled=false;}
});

function updateConnection() {
  const online=navigator.onLine;
  $('#connection').classList.toggle('offline',!online);
  $('#connection').innerHTML=`<i></i> ${online?'Online':'Offline'}`;
}
window.addEventListener('online',updateConnection);window.addEventListener('offline',updateConnection);updateConnection();

async function updateOfflineState() {
  const element=$('#offline-state');
  if(!element)return;
  element.textContent='Conectado ao seu estoque. Use internet para consultar e salvar os aparelhos.';
}
if('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(updateOfflineState).catch(updateOfflineState);
  navigator.serviceWorker.addEventListener('controllerchange',updateOfflineState);
}
window.addEventListener('beforeinstallprompt',(event)=>{event.preventDefault();installPrompt=event;$('#install-button').hidden=false;});
$('#install-button').addEventListener('click',async()=>{if(!installPrompt)return;await installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('#install-button').hidden=true;});
window.addEventListener('hashchange',()=>{renderRoute().then(()=>main.querySelector('h1')?.focus({preventScroll:true})).catch(showError);});
channel?.addEventListener('message',async()=>{
  try { items=await inventory.list();if(!location.hash.startsWith('#edicao')&&location.hash!=='#cadastro')await renderRoute(); }
  catch { toast('Não foi possível atualizar o estoque. Verifique a conexão.'); }
});
function showError(error) {
  main.setAttribute('aria-busy','false');
  main.innerHTML=`<section class="panel error-panel"><h1>Não foi possível abrir o estoque.</h1><p>Verifique a conexão com a internet e tente novamente.</p><p>${escape(error.message)}</p><button class="button primary" id="retry">Tentar novamente</button></section>`;
  $('#retry').addEventListener('click',()=>location.reload());
}
try { items=await inventory.list();await renderRoute(); } catch(error) { showError(error); }
