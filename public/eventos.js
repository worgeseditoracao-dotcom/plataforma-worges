const $ = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
const staff = query.get('equipe') === '1';
const chosenMode = ['individual','dupla','capitulo'].includes(query.get('modalidade')) ? query.get('modalidade') : null;
const account = staff ? '/administracao.html' : '/gestao.html';
const loginPage = account + (chosenMode && !staff ? '?evento_modalidade='+chosenMode : '');
const sessionKey = staff ? 'worges-admin-login' : 'worges-login';
const host = 'https://rraitizanntzdurqdqkm.supabase.co';
const key = 'sb_publishable_VvOy5B3haLBPS7sIyfZ9gg_bHiBRbiy';
const payment = $('payment'), submission = $('submission'), issue = $('issue');
const axes = ['Neurodesenvolvimento e aprendizagem','Saúde mental e cognição','Neurologia clínica e neurociências translacionais','Neuroreabilitação e cuidado interprofissional','Neurociências básicas e métodos de pesquisa'];
const collections = ['A definir com a equipe','Perspectivas em Pesquisa: Saúde e Ciências Biológicas','Perspectivas em Pesquisa: Educação'];
const labels = {individual:'Inscrição individual',dupla:'Inscrição em dupla',capitulo:'Publicação de capítulo',simples:'Resumo simples',expandido:'Resumo expandido',completo:'Trabalho completo',recebido:'Recebido',ajustes:'Ajustes solicitados',aprovado:'Aprovado',recusado:'Recusado',participacao:'Participação',apresentacao:'Apresentação',publicacao:'Publicação'};
let session, user, events = [], event, orders = [], works = [], editing, delivery;
const message = value => { $('msg').textContent = value; };
const money = value => (value / 100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const date = value => new Date(value).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
const open = value => Boolean(value && Date.parse(value) > Date.now());
const deadline = order => Date.parse(order.pago_em)+864000000;
const canDeliver = order => order.titular===user.id && order.pago_em && !order.submissao && Date.now()<=deadline(order);
const eventFilter = () => 'evento=eq.' + encodeURIComponent(event.slug);
const formData = form => Object.fromEntries(new FormData(form));
const timestamp = value => value ? value + ':00-03:00' : null;
const localTime = value => value ? new Date(Date.parse(value)-10800000).toISOString().slice(0,16) : '';

async function request(path, method='GET', body, extra={}) {
 const headers = {apikey:key,...extra};
 if (session?.access_token) headers.Authorization = 'Bearer ' + session.access_token;
 if (body && !(body instanceof FormData) && !(body instanceof Blob)) {
  headers['Content-Type'] = 'application/json'; body = JSON.stringify(body);
 }
 const result = await fetch(host+path,{method,headers,body,cache:'no-store'});
 if (!result.ok) {
  const data = await result.json().catch(()=>({}));
  if (result.status===401 || result.status===403) throw Error(data.error || 'Entre com uma conta autorizada para continuar.');
  throw Error(path.startsWith('/functions/') ? data.error || 'O serviço está indisponível. Tente novamente.' : 'Não foi possível concluir. Confira os dados e tente novamente.');
 }
 return result;
}
async function json(path,method,body,headers) {
 const r = await request(path,method,body,headers);
 return r.status===204 || r.headers.get('content-length')==='0' ? null : r.json();
}
const edge = body => json('/functions/v1/eventos-checkout','POST',body);
const rows = (table, order='criado_em.desc') => json('/rest/v1/'+table+'?'+eventFilter()+'&order='+order);
const byId = (table, id) => '/rest/v1/'+table+'?id=eq.'+encodeURIComponent(id);
const storagePath = (bucket, filename) => '/storage/v1/object/'+bucket+'/'+filename.split('/').map(encodeURIComponent).join('/');
function element(tag, value) { return Object.assign(document.createElement(tag),{textContent:value}); }
function action(label, callback) {
 const button = element('button',label); button.type='button'; button.addEventListener('click',()=>run(button,callback)); return button;
}
function options(select, values) {
 select.replaceChildren(...values.map(([value,label])=>new Option(label,value)));
}
function list(id, records, empty, item) {
 $(id).replaceChildren(...(records.length ? records.map(item) : [element('li',empty)]));
}
async function run(control, callback) {
 control.disabled = true;
 try { message(''); await callback(); }
 catch (error) { message(error.message); $('msg').scrollIntoView({block:'nearest'}); }
 finally { control.disabled = false; if (event && !staff) syncPrice(); }
}
function submit(form, callback) {
 form.addEventListener('submit',e=>{e.preventDefault();run(e.submitter,callback);});
}
async function download(bucket, filename, name) {
 const path = storagePath(bucket,filename).replace('/object/','/object/authenticated/');
 const blob = await (await request(path)).blob();
 const url = URL.createObjectURL(blob);
 const link = Object.assign(document.createElement('a'),{href:url,download:name});
 link.click(); setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function paymentLink(url) {
 try { const target = new URL(url); if (target.protocol==='https:' && /(^|\.)infinitepay\.io$/.test(target.hostname)) return target.href; }
 catch { /* Ignore unavailable checkout links. */ }
 return null;
}
function currentCost() {
 const mode = payment.elements.produto.value;
 if (mode==='dupla') return event.dupla_centavos;
 if (mode==='capitulo') return event.capitulo_centavos+(payment.elements.doi.checked?event.doi_centavos:0);
 return event.inscricao_centavos;
}
function syncPrice(resetQuote=false) {
 const mode = payment.elements.produto.value;
 const duo = mode==='dupla', chapter = mode==='capitulo';
 $('duo').hidden=!duo; $('chapter').hidden=!chapter;
 payment.elements.parceiro_nome.required=duo;
 payment.elements.parceiro_email.required=duo;
 const existing=chapter&&Boolean(payment.elements.submissao.value);
 const method = payment.elements.envio;
 method.disabled=existing;
 if(existing) method.value='depois';
 method.querySelector('[value="nenhum"]').disabled=chapter;
 if(chapter && method.value==='nenhum') method.value='depois';
 payment.elements.aceite_publicacao.required=chapter;
 $('delivery-note').hidden=existing||method.value==='nenhum';
 $('pay').textContent=method.value==='agora'?'Preencher dados e anexar trabalho':'Pagar pela InfinitePay';
 $('pay').disabled=!(chapter?open(event.publicacao_ate):open(event.inscricoes_ate));
 if (resetQuote || !$('quote').textContent) {
  $('quote').textContent='Total '+money(currentCost())+(duo?' ('+money(event.dupla_centavos/2)+' por pessoa)':'');
 }
}
function submissionFields() {
 const mode = submission.elements.modalidade.value;
 $('collection').hidden=mode!=='completo';
 $('identified').hidden=mode!=='expandido';
 submission.elements.identificado.required=mode==='expandido';
 $('file-label').textContent=mode==='expandido'?'Versão sem identificação, em Word ou PDF':'Trabalho em Word ou PDF';
}
function resetSubmission() {
 editing=null; delivery=null; submission.reset(); submission.elements.modalidade.disabled=false;
 $('cancel-edit').hidden=true; $('submission-title').textContent='Enviar trabalho';
 $('submit-work').textContent='Enviar para avaliação';
 if(event) submission.hidden=!(orders.some(p=>p.produto!=='capitulo'&&p.pago_em)&&open(event.submissoes_ate));
 submissionFields();
}
function showDelivery(target) {
 resetSubmission(); delivery=target;
 const product=target==='checkout'?payment.elements.produto.value:target.produto;
 if(product==='capitulo'){submission.elements.modalidade.value='completo';submission.elements.modalidade.disabled=true;}
 submissionFields();
 $('submission-title').textContent=target==='checkout'?'Dados e arquivo do trabalho':'Enviar trabalho do pedido';
 $('submit-work').textContent=target==='checkout'?'Anexar e seguir para pagamento':'Enviar para avaliação';
 $('cancel-edit').textContent='Cancelar envio';$('cancel-edit').hidden=false;
 submission.hidden=false;submission.scrollIntoView({block:'start'});submission.elements.titulo.focus();
}
function workItem(work) {
 const item=element('li','');
 const pending=orders.some(p=>p.id===work.id&&p.submissao===work.id&&!p.pago_em);
 item.append(element('strong',work.titulo),element('div',labels[work.modalidade]+' · '+(pending?'Arquivo anexado · aguardando pagamento':labels[work.status])+' · '+work.eixo));
 if (staff) {item.className=work.status;item.append(element('div',work.autores));}
 if (work.coletanea) item.append(element('div','Coletânea de interesse · '+work.coletanea));
 if (work.parecer) item.append(element('p',work.parecer));
 for (const [field,label] of [['arquivo','Baixar trabalho'],['identificado','Baixar versão identificada'],['banner','Baixar e-banner']]) {
  if (work[field]) item.append(action(label,()=>download('eventos-trabalhos',work[field],work[field].split('/').at(-1))));
 }
 if (staff && !pending) {
  const status=element('select',''), feedback=element('textarea','');
  status.setAttribute('aria-label','Situação editorial de '+work.titulo);
  feedback.setAttribute('aria-label','Parecer para '+work.titulo);
  feedback.placeholder='Parecer para a pessoa responsável'; feedback.value=work.parecer||'';
  options(status,['recebido','ajustes','aprovado','recusado'].map(v=>[v,labels[v]]));status.value=work.status;
  item.append(status,feedback,action('Salvar parecer',async()=>{
   await request(byId('eventos_trabalhos',work.id),'PATCH',{status:status.value,parecer:feedback.value.trim()||null});
   await load(); message('Parecer salvo.');
  }));
 } else if (work.status==='ajustes' && open(event.submissoes_ate)) {
  item.append(action('Enviar versão ajustada',async()=>{
   resetSubmission(); editing=work.id;
   for (const field of ['titulo','autores','eixo','modalidade','coletanea']) if (work[field]) submission.elements[field].value=work[field];
   submission.elements.modalidade.disabled=true;
   $('submission-title').textContent='Ajustes · '+work.titulo; $('cancel-edit').textContent='Cancelar ajuste'; $('cancel-edit').hidden=false;submission.hidden=false;
   submissionFields(); submission.scrollIntoView({block:'start'}); submission.elements.titulo.focus();
  }));
 }
 if (!staff && work.status==='aprovado' && work.modalidade!=='completo' && !work.banner && open(event.banner_ate)) {
  const form=element('form',''), label=element('label','E-banner em PDF'), file=element('input','');
  file.type='file';file.name='arquivo';file.accept='.pdf';file.required=true;
  label.append(file); form.append(label,element('button','Enviar e-banner')); item.append(form);
  submit(form,async()=>{const data=new FormData(form); data.set('acao','banner');data.set('evento',event.slug);data.set('id',work.id);await edge(data);await load();message('E-banner enviado.');});
 }
 return item;
}
function orderItem(order) {
 const item=element('li','');
 item.append(element('strong',labels[order.produto]+' · '+money(order.valor)),element('div',(order.pago_em?'Pagamento confirmado em '+date(order.pago_em):'Aguardando pagamento')+' · Pedido de '+date(order.criado_em)));
 if (staff) {
  item.className=order.pago_em?'paid':'waiting';
  item.append(element('div',order.nome+(order.parceiro_nome?' + '+order.parceiro_nome+' ('+order.parceiro_email+')':'')));
  if (order.cupom) item.append(element('div','Cupom · '+order.cupom));
  if (order.pago_em && !order.submissao) item.append(element('div','Prazo para anexar, se aplicável · '+date(deadline(order))));
 } else if (!order.pago_em && paymentLink(order.link)) {
  const link=element('a','Retomar pagamento');link.href=paymentLink(order.link);item.append(link);
 }
 if(!staff && canDeliver(order)) {
  item.append(element('div','Envio disponível até '+date(deadline(order))),action('Anexar trabalho',async()=>showDelivery(order)));
 } else if(!staff && order.titular===user.id && order.pago_em && !order.submissao) {
  item.append(element('div','Prazo de envio encerrado em '+date(deadline(order))));
 }
 return item;
}
function certificateChoices() {
 const kind=issue.elements.tipo.value;
 const paid=orders.filter(p=>p.pago_em);
 const choices=kind==='participacao' ? paid.filter(p=>p.produto!=='capitulo') : works.filter(w=>w.status==='aprovado'&&(kind==='apresentacao'?w.modalidade!=='completo'&&w.banner:paid.some(p=>p.submissao===w.id)));
 options(issue.elements.referencia,[['','Selecione'],...choices.map(r=>[r.id,r.titulo||r.nome+(r.parceiro_nome?' + '+r.parceiro_nome:'')])]);
 partnerSwitch();
}
function partnerSwitch() {
 $('partner-label').hidden=issue.elements.tipo.value!=='participacao'||!orders.some(p=>p.id===issue.elements.referencia.value&&p.produto==='dupla');
 issue.elements.parceiro.checked=false;
}
let staffView='overview',staffEvent='';
function buildStaff(certificates,coupons){
 if(staffEvent!==event.slug){
  staffEvent=event.slug;staffView='overview';issue.reset();$('coupon').reset();
 }
 const paid=orders.filter(o=>o.pago_em),pending=orders.length-paid.length;
 const people=paid.reduce((n,o)=>n+(o.produto==='dupla'?2:o.produto==='individual'?1:0),0);
 const revenue=paid.reduce((n,o)=>n+o.valor,0);
 const groups={
  overview:['Visão geral',$('overview')],
  orders:['Inscrições e pedidos',$('orders').closest('section')],
  works:['Trabalhos',$('works').closest('section')],
  certificates:['Certificados',$('cert-section'),issue.closest('section')],
  dates:['Prazos',$('dates').closest('section')],
  coupons:['Cupons',$('coupons').closest('section')]
 };
 const bar=$('staff-nav'),summary=$('summary'),overview=$('overview');
 bar.replaceChildren();summary.replaceChildren();overview.replaceChildren();
 $('summary-date').textContent=event.inicio.split('-').reverse().join('/')+'  ·  '+event.horas+' horas';
 const tabs={};
 function show(key){
  staffView=key;
  for(const [name,[, ...sections]] of Object.entries(groups)){
   for(const section of sections)section.hidden=key!==name;
   tabs[name].setAttribute('aria-pressed',String(key===name));
  }
  $('event-tools').hidden=!['orders','works','certificates'].includes(key);
  $('event-search').value='';
  const statuses=key==='orders'?[['pago','Pagos'],['pendente','Aguardando pagamento'],['dupla','Em dupla'],['individual','Individuais'],['capitulo','Capítulos']]:key==='works'?['recebido','ajustes','aprovado','recusado'].map(k=>[k,labels[k]]):['participacao','apresentacao','publicacao'].map(k=>[k,labels[k]]);
  options($('event-filter'),[['','Todos'],...statuses]);
  if(!$('event-tools').hidden)filterList();
 }
 for(const [key,[label]] of Object.entries(groups)){
  tabs[key]=element('button',label);tabs[key].onclick=()=>show(key);bar.append(tabs[key]);
 }
 for(const [label,value,detail,key] of [
  ['Participantes',people,'Inscrições pagas','orders'],
  ['Recebido',money(revenue),paid.length+' pedidos pagos','orders'],
  ['Aguardando pagamento',pending,'Pedidos em aberto','orders'],
  ['Trabalhos',works.length,works.filter(w=>w.status==='recebido').length+' recebidos','works'],
  ['Certificados',certificates.length,'PDFs liberados','certificates']
 ]){
  const b=element('button','');b.append(element('span',label),element('strong',String(value)),element('small',detail));b.onclick=()=>show(key);summary.append(b);
 }
 function block(title,target){
  const panel=element('section','');panel.className='panel';
  const top=element('div',''),button=element('button','Gerenciar →');button.onclick=()=>show(target);
  top.append(element('h2',title),button);panel.append(top);overview.append(panel);return panel;
 }
 const stages=block('Calendário do evento','dates');
 for(const [key,label] of [['inscricoes_ate','Inscrições'],['submissoes_ate','Submissões'],['banner_ate','E-banner'],['publicacao_ate','Publicação']]){
  const row=element('div',''),badge=element('span',open(event[key])?'Aberto':event[key]?'Encerrado':'Fechado');
  badge.className=open(event[key])?'state enabled':'state';
  row.append(element('strong',label),element('small',event[key]?date(event[key]):'Sem prazo'),badge);stages.append(row);
 }
 stages.append(element('small','Horário de Brasília'));
 const review=block('Avaliação científica','works');
 for(const key of ['recebido','ajustes','aprovado','recusado']){
  const n=works.filter(w=>w.status===key).length, row=element('div',''),progress=element('progress','');
  progress.max=works.length||1;progress.value=n;progress.setAttribute('aria-label',labels[key]);
  row.append(element('span',labels[key]),progress,element('strong',String(n)));review.append(row);
 }
 const finance=block('Pagamentos por modalidade','orders');
 for(const key of ['individual','dupla','capitulo']){
  const group=paid.filter(o=>o.produto===key),row=element('div','');
  row.append(element('span',labels[key]+' ('+group.length+')'),element('strong',money(group.reduce((n,o)=>n+o.valor,0))));finance.append(row);
 }
 const promo=block('Cupons','coupons');
 promo.append(element('p',coupons.filter(c=>open(c.valido_ate)).length+' ativos · '+orders.filter(o=>o.cupom&&o.pago_em).length+' pedidos pagos com desconto'));
 const current={orders,works,certificates};
 function filterList(){
  const term=$('event-search').value.trim().toLowerCase(),status=$('event-filter').value;
  const entries=current[staffView];let hits=0;
  entries.forEach((record,i)=>{
   const row=$(staffView).children[i];
   const match=(!term||row.textContent.toLowerCase().includes(term))&&(!status||[record.produto,record.tipo,record.status,staffView==='orders'?(record.pago_em?'pago':'pendente'):''].includes(status));
   row.hidden=!match;if(match)hits++;
  });
  $('match-count').textContent=hits+' de '+entries.length;
 }
 $('event-search').oninput=filterList;$('event-filter').onchange=filterList;
 $('export-orders').onclick=()=>{
  const rows=[['Pedido','Nome','Modalidade','Participante 2','Situação','Valor (R$)','Pagamento','Cupom'],...orders.map(o=>[o.id,o.nome,labels[o.produto],o.parceiro_nome,o.pago_em?'Pago':'Pendente',(o.valor/100).toFixed(2).replace('.',','),o.pago_em?date(o.pago_em):'',o.cupom])];
  const cell=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=element('a','');a.href=url;a.download='pedidos-'+event.slug+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 $('export-orders').disabled=!orders.length;
 show(staffView);
}

async function load() {
 const safeSlug=$('event').value;
 event=events.find(e=>e.slug===safeSlug);
 const [nextOrders,nextWorks,certificates,coupons] = await Promise.all([
  rows('eventos_pedidos'),rows('eventos_trabalhos'),rows('eventos_certificados','emitido_em.desc'),
  staff ? rows('eventos_cupons','valido_ate.desc') : []
 ]);
 if ($('event').value!==safeSlug) return;
 orders=nextOrders;works=nextWorks;
 list('orders',orders,'Nenhum pedido para este evento.',orderItem);
 list('works',works,'Nenhum trabalho enviado.',workItem);
 list('certificates',certificates,'Nenhum certificado disponível.',record=>{
  const item=element('li',labels[record.tipo]+' · '+date(record.emitido_em));
  if(staff&&record.pedido){
   const order=orders.find(o=>o.id===record.pedido);
   if(order)item.append(element('strong',record.titular===order.titular?order.nome:order.parceiro_nome||'Participante'));
  }
  if (record.trabalho) item.append(element('div',works.find(w=>w.id===record.trabalho)?.titulo||''));
  item.append(action('Baixar PDF',()=>download('eventos-certificados',record.arquivo,'Certificado Worges - '+labels[record.tipo]+'.pdf')));
  return item;
 });
 if (staff) {
  $('dates').reset();
  for (const field of ['inscricoes_ate','submissoes_ate','banner_ate','publicacao_ate']) $('dates').elements[field].value=localTime(event[field]);
  $('dates').elements.fim.value=event.fim;
  list('coupons',coupons,'Nenhum cupom cadastrado.',c=>element('li',c.codigo+' · '+c.percentual+'% · até '+date(c.valido_ate)));
  certificateChoices();
  buildStaff(certificates,coupons);
 } else {
  const registered=orders.some(p=>p.produto!=='capitulo'&&p.pago_em);
  $('registration-note').textContent=open(event.inscricoes_ate)?'Inscrições até '+date(event.inscricoes_ate)+'.':'As inscrições estão fechadas. Acompanhe os comunicados na página do evento.';
  $('submission-note').textContent=!open(event.submissoes_ate)?'Submissões fechadas. As orientações e modelos estão na página do evento.':registered?'Submissões até '+date(event.submissoes_ate)+'.':'A submissão fica disponível após a confirmação da inscrição.';
  const approved=works.filter(w=>w.modalidade==='completo'&&w.status==='aprovado'&&!orders.some(p=>p.submissao===w.id));
  options(payment.elements.submissao,[['','Enviar outro trabalho'],...approved.map(w=>[w.id,w.titulo])]);
  $('existing-work').hidden=!approved.length;
  const companion=orders.some(p=>p.produto==='dupla'&&p.titular!==user.id&&p.pago_em&&Date.now()<=deadline(p));
  submission.hidden=!(delivery||companion||registered&&open(event.submissoes_ate));
  if(companion) $('submission-note').textContent='Inscrição em dupla confirmada. Envie seu trabalho em até 10 dias corridos após o pagamento.';
  syncPrice(true);
 }
}
async function start() {
 $('account').href=account; $('login-link').href=loginPage;
 if(chosenMode&&!staff) payment.elements.produto.value=chosenMode;
 $('account').textContent=staff?'Painel administrativo':'Área do Autor';
 if (staff) {
  document.body.classList.add('event-team');
  $('staff-dashboard').hidden=$('staff-tools').hidden=false;
  $('heading').textContent='Gestão de eventos';
  $('intro').textContent='Acompanhe inscrições, avalie trabalhos e libere certificados.';
 }
 session=JSON.parse(sessionStorage.getItem(sessionKey)||'null');
 if (!session?.access_token) { $('signin').hidden=false;return; }
 try { user=await json('/auth/v1/user'); }
 catch {
  if (session.refresh_token) {
   const refreshToken=session.refresh_token; session=null;
   try {
    session=await json('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:refreshToken});
    sessionStorage.setItem(sessionKey,JSON.stringify(session));user=session.user;
   } catch { /* Login prompt below handles expired or revoked sessions. */ }
  }
 }
 if (!user || (staff && user.app_metadata?.worges_role!=='admin')) { $('signin').hidden=false;return; }
 events=await json('/rest/v1/eventos_worges?order=inicio.asc');
 if (!events.length) {message('Nenhum evento cadastrado.');return;}
 options($('event'),events.map(e=>[e.slug,e.nome]));
 if (events.some(e=>e.slug===query.get('evento'))) $('event').value=query.get('evento');
 if (!staff && query.get('order_nsu') && query.get('transaction_nsu')) {
  try {
   await edge({acao:'verificar',order_nsu:query.get('order_nsu'),transaction_nsu:query.get('transaction_nsu'),invoice_slug:query.get('invoice_slug')||query.get('slug')});
   message('Pagamento confirmado.');
   history.replaceState(null,'','/meus-eventos.html?evento='+encodeURIComponent($('event').value));
  } catch { message('Pagamento em conciliação. Confira a situação abaixo.'); }
 }
 $('staff').hidden=!staff; $('enroll').hidden=staff;
 await load(); $('desk').hidden=false;
 if(chosenMode&&!staff) $('enroll').scrollIntoView({block:'start'});
 const paidOrder=!staff && orders.find(o=>o.id===query.get('order_nsu'));
 if(paidOrder && canDeliver(paidOrder)) $('orders').scrollIntoView({block:'start'});
}
const charge = acao => ({...formData(payment),evento:event.slug,acao,doi:payment.elements.doi.checked});
$('apply').addEventListener('click',()=>run($('apply'),async()=>{const quote=await edge(charge('cotacao'));$('quote').textContent='Total '+money(quote.total);}));
payment.addEventListener('input',()=>{if(event)syncPrice(true);});
payment.addEventListener('change',e=>{if(delivery==='checkout'&&['produto','envio','submissao'].includes(e.target.name))resetSubmission();});
async function checkout(workForm) {
 const order=charge('checkout');
 const fingerprint='worges-evento-pedido:'+JSON.stringify([user.id,order.evento,order.produto,order.nome.trim(),order.parceiro_nome.trim(),order.parceiro_email.trim().toLowerCase(),order.envio||'aprovado',order.submissao||'',order.doi,order.cupom.trim().toUpperCase()]);
 const previous=sessionStorage.getItem(fingerprint);
 order.id=previous&&!orders.some(p=>p.id===previous&&p.pago_em)?previous:crypto.randomUUID();
 sessionStorage.setItem(fingerprint,order.id);
 if(workForm) {
  for(const [name,value] of Object.entries(order)) workForm.set(name,name==='doi'?(value?'on':''):value);
 }
 const link=paymentLink((await edge(workForm||order)).url);
 if (!link) throw Error('O link de pagamento não está disponível.');
 location.assign(link);
}
submit(payment,async()=>{
 if (!payment.elements.envio.disabled && payment.elements.envio.value==='agora') {showDelivery('checkout');return;}
 await checkout();
});
options(submission.elements.eixo,axes.map(v=>[v,v]));
options(submission.elements.coletanea,collections.map(v=>[v,v]));
submission.elements.modalidade.addEventListener('change',submissionFields);
$('cancel-edit').addEventListener('click',resetSubmission);
submit(submission,async()=>{
 const body=new FormData(submission);
 body.set('modalidade',submission.elements.modalidade.value);
 if(delivery==='checkout'){
  if(!payment.reportValidity())return;
  await checkout(body);return;
 }
 body.set('evento',event.slug);body.set('acao',delivery?'entrega':'submeter');
 body.set('id',delivery?.id||editing||crypto.randomUUID());
 await edge(body);resetSubmission();await load();message('Trabalho enviado para avaliação.');
});
$('event').addEventListener('change',()=>run($('event'),async()=>{
 const previous=event;
 resetSubmission();payment.reset();
 if(staff)$('desk').inert=true;
 try{await load()}
 catch(error){event=previous;$('event').value=previous.slug;throw error}
 finally{if(staff)$('desk').inert=false}
}));
submit($('dates'),async()=>{
 const data=formData($('dates'));
 for(const field of ['inscricoes_ate','submissoes_ate','banner_ate','publicacao_ate']) data[field]=timestamp(data[field]);
 const updated=await json('/rest/v1/eventos_worges?slug=eq.'+encodeURIComponent(event.slug),'PATCH',data,{Prefer:'return=representation'});
 if (!updated?.length) throw Error('Não foi possível salvar os prazos.');
 events=events.map(e=>e.slug===event.slug?updated[0]:e);
 await load();message('Prazos atualizados.');
});
submit($('coupon'),async()=>{
 const data=formData($('coupon')), code=data.codigo.trim().toUpperCase();
 if (!/^[A-Z0-9-]{2,24}$/.test(code)||!open(timestamp(data.valido_ate))) throw Error('Informe um código válido e uma data futura.');
 await request('/rest/v1/eventos_cupons?on_conflict=evento,codigo','POST',
  {evento:event.slug,codigo:code,percentual:Number(data.percentual),valido_ate:timestamp(data.valido_ate)},{Prefer:'resolution=merge-duplicates'});
 $('coupon').reset();await load();message('Cupom salvo.');
});
issue.elements.tipo.addEventListener('change',certificateChoices);
issue.elements.referencia.addEventListener('change',partnerSwitch);
submit(issue,async()=>{
 const data=formData(issue), file=data.arquivo;
 const work=works.find(w=>w.id===data.referencia);
 const order=data.tipo==='participacao'?orders.find(p=>p.id===data.referencia):data.tipo==='publicacao'?orders.find(p=>p.submissao===work?.id&&p.pago_em):null;
 let recipient=work?.titular||order?.titular;
 if (order?.produto==='dupla'&&data.parceiro==='on') recipient=await json('/rest/v1/rpc/evento_destinatario_dupla','POST',{pedido_id:order.id});
 if (!recipient) throw Error('A pessoa precisa ter uma conta confirmada na Worges.');
 if (!file.size || file.size>10485760 || await file.slice(0,5).text()!=='%PDF-') throw Error('Envie um PDF válido de até 10 MB.');
 const filename=event.slug+'/'+crypto.randomUUID()+'.pdf';
 await request(storagePath('eventos-certificados',filename),'POST',file,{'Content-Type':'application/pdf'});
 try {
  await request('/rest/v1/eventos_certificados','POST',
   {evento:event.slug,titular:recipient,tipo:data.tipo,pedido:order?.id||null,trabalho:work?.id||null,arquivo:filename});
 } catch (error) {
  await request('/storage/v1/object/eventos-certificados','DELETE',{prefixes:[filename]}).catch(()=>{});
  throw error;
 }
 issue.reset();await load();message('Certificado disponibilizado na Área do Autor.');
});
start().catch(error=>message(error.message));
