'use strict';
(() => {
const admin = document.body.dataset.area === 'admin';
if (!admin && new URLSearchParams(location.search).get('area') === 'admin') {
 location.replace('/administracao.html' + location.hash);
 return;
}
const host='https://rraitizanntzdurqdqkm.supabase.co';
const key='sb_publishable_VvOy5B3haLBPS7sIyfZ9gg_bHiBRbiy';
const sessionKey = admin ? 'worges-admin-login' : 'worges-login';
const $=id=>document.getElementById(id);
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const element=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const tell=text=>{
 const status = admin && $('project-details')?.open ? $('project-details-status') : $('msg');
 status.textContent=text;
};
const onError=e=>tell(e.message||'Confira sua conexão e tente novamente.');
let session=JSON.parse(sessionStorage.getItem(sessionKey)||'null'), projects=[], editing=null;
function remember(data){session=data;sessionStorage.setItem(sessionKey,JSON.stringify(data));}
async function request(path,method='GET',body,raw=false,extra={}){
 const headers={apikey:key,...extra};
 if(session?.access_token && !headers.Authorization)headers.Authorization='Bearer '+session.access_token;
 if(body && !raw)headers['Content-Type']='application/json';
 const r=await fetch(host+path,{method,headers,body:raw?body:body?JSON.stringify(body):undefined,cache:'no-store'});
 if(!r.ok && path.startsWith('/auth/')){
  const detail=await r.json().catch(()=>({}));
  if(detail.error_code==='email_not_confirmed' && $('reenviarAntigo'))$('reenviarAntigo').hidden=false;
  const reasons={email_not_confirmed:'Confirme o e-mail antes de entrar. Você pode reenviar o link abaixo.',invalid_credentials:'Confira o e-mail e a senha.',weak_password:'Escolha uma senha mais forte, com pelo menos 8 caracteres.',signup_disabled:'O cadastro está temporariamente indisponível.'};
  throw Error(reasons[detail.error_code]||(r.status===429?'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.':'Não foi possível concluir o acesso. Confira os dados e tente novamente.'));
 }
 if(!r.ok)throw Error(r.status===401?'Entre novamente para continuar.':r.status===403?'Sua conta não tem permissão para esta ação.':'Não foi possível concluir. Confira os dados e tente novamente.');
 return r;
}
async function login(signup){
 const f=$('login');if(!f.reportValidity())return;
 const payload=Object.fromEntries(new FormData(f));
 const r=await request(signup?'/auth/v1/signup?redirect_to='+encodeURIComponent(location.origin+'/gestao.html'):'/auth/v1/token?grant_type=password','POST',payload);
 const result=await r.json();f.elements.password.value="";
 if(!result.access_token){tell('Verifique a caixa de entrada e o spam de '+payload.email+'. Abra o link de confirmação e depois entre com sua senha.');return}
 remember(result);await openDesk();
}
$('heading').textContent=admin?'Painel administrativo':'Meus projetos';
$('login').onsubmit=e=>{e.preventDefault();login(false).catch(onError)};
if ($('signup')) $('signup').onclick=()=>login(true).catch(onError);
$('logout').onclick=async()=>{try{await request('/auth/v1/logout','POST')}finally{sessionStorage.removeItem(sessionKey);location.reload()}};
const stages = {
 aguardando_original:'Aguardando original', triagem:'Em triagem', correcao:'Em correção',
 revisao:'Em revisão', diagramacao:'Em diagramação', capa:'Em produção de capa',
 aguardando_autor:'Aguardando retorno do autor', ajustes_finais:'Em ajustes finais',
 finalizada:'Finalizada', publicada:'Publicada', pausada:'Pausada'
};
const sends = [
 ['capa_enviada_em','Capa enviada'],
 ['revisao_enviada_em','Revisão enviada'],
 ['prova_enviada_em','Prova diagramada enviada'],
 ['arquivos_finais_enviados_em','Arquivos finais enviados']
];
const groups = [
 ['Dados da obra',[
  ['obra','Título da obra ou capítulo','text'], ['autor','Nome do autor','text'],
  ['email','E-mail de acesso do autor','email'], ['whatsapp','WhatsApp com DDD','tel',true],
  ['tipo_projeto','Tipo de publicação','select'], ['data_projeto','Data de registro','date'],
  ['referencia_origem','Referência da informação','text',true]
 ]],
 ['Acompanhamento editorial',[
  ['etapa_editorial','Etapa da obra','select',true], ['andamento','Observações do andamento','text'],
  ['original_final_em','Recebimento do original final','date',true], ['finalizacao_prevista_em','Finalização prevista','date',true],
  ['prazo','Publicação prevista pela equipe','date',true], ['revisao_adicional','Revisão adicional contratada','checkbox',true]
 ]],
 ['Envios ao autor',[
  ...sends.map(([name,label]) => [name,label+(name==='revisao_enviada_em'?' (inicia a pausa)':''),'date',true]),
  ['revisao_devolvida_em','Resposta da revisão (retoma o prazo)','date',true]
 ]],
 ['Comercial',[
  ['pacote','Pacote ou modalidade','text'], ['situacao_comercial','Situação comercial','select'],
  ['valor','Valor pago confirmado (R$)','number'], ['orcado','Valor da proposta (R$)','number',true]
 ]]
];
const fields = groups.flatMap(([,entries])=>entries);
const choices = {
 tipo_projeto:[['livro','Livro'],['capitulo','Capítulo de livro']],
 situacao_comercial:[['a_conferir','Dados a conferir'],['proposta','Proposta sem pagamento confirmado'],['pago','Pagamento confirmado'],['em_andamento_anterior','Projeto anterior em andamento']],
 etapa_editorial:[['','A definir'],...Object.entries(stages)]
};
if (admin) {
 for (const [heading,entries] of groups) {
  const group = element('fieldset','');
  group.className = 'editor-group';
  group.append(element('legend',heading));
  const grid = element('div','');
  grid.className = 'grid';
  for (const [name,title,type,optional] of entries) {
   const label = element('label',title);
   const input = document.createElement(type === 'select' ? 'select' : 'input');
   input.name = name;
   if (choices[name]) for (const [value,text] of choices[name]) input.add(new Option(text,value));
   else input.type = type;
   input.required = !optional;
   if (type === 'number') { input.min = '0'; input.step = '0.01'; }
   label.append(input);
   grid.append(label);
  }
  group.append(grid);
  $('fields').append(group);
 }
 for (const [key,label] of choices.etapa_editorial) $('filter-stage').add(new Option(label,key || 'a_definir'));
}
function reset(){editing=null;if(admin)$('project').elements.email.required=true;if(admin)$('editor-title').textContent='Cadastrar projeto';HTMLFormElement.prototype.reset.call($('project'));$('project').elements.valor.value='0';$('project').elements.orcado.value='';$('project').elements.andamento.value='Recebido';$('project').elements.data_projeto.value=new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});}
$('reset').onclick=reset;
$('project').onsubmit=async e=>{
 e.preventDefault();const f=e.target,data=Object.fromEntries(new FormData(f));
 data.email=data.email.trim().toLowerCase();data.pago_centavos=Math.round(Number(data.valor)*100);delete data.valor;
 if (admin && data.pago_centavos > 0 && data.situacao_comercial !== 'pago') {
  tell('Selecione Pagamento confirmado para registrar um valor recebido.');
  return;
 }
 data.valor_orcado_centavos=data.orcado===''?null:Math.round(Number(data.orcado)*100);delete data.orcado;
 for(const key of ['etapa_editorial','finalizacao_prevista_em','revisao_devolvida_em',...sends.map(([name])=>name)])data[key]=data[key]||null;
 if(!data.prazo)data.prazo=null;if(!data.original_final_em)data.original_final_em=null;data.revisao_adicional=f.elements.revisao_adicional.checked;
 try{await request('/rest/v1/projetos_painel'+(editing?'?id=eq.'+editing:''),editing?'PATCH':'POST',data);reset();$('editor').open=false;await loadProjects();tell('Projeto salvo.')}catch(err){onError(err)}
};
async function allRows(path){
 const result=[];for(let offset=0;;offset+=500){const rows=await(await request(path+'&limit=500&offset='+offset)).json();result.push(...rows);if(rows.length<500)return result;}
}
async function formacao(list){
 const box=element('section',''),temas={escrita:'Escrita científica',pesquisa:'Metodologia de pesquisa',publicacao:'Do artigo ao capítulo'};
 box.append(element('h2','Minha formação'),element('h3','Cursos · temas de interesse'),element('p','Salve os temas que deseja estudar. As turmas estão em preparação. Marcar um tema não gera inscrição ou cobrança.'));
 list.append(box);
 const note=element('p','Carregando preferências…');note.setAttribute('role','status');box.append(note);
 const links=element('div','');links.className='portal-nav';
 for(const [href,label] of [['/cursos.html','Conhecer os cursos'],['/meus-eventos.html','Inscrições e certificados de eventos'],['/checkout-capitulo.html','Publicar capítulo'],['#certificados','Certificados de publicação']]){
  const a=element('a',label);a.href=href;links.append(a)
 }
 box.append(element('h3','Atividades e certificados'),links);
 try{
  const saved=await(await request('/rest/v1/interesses_cursos?select=tema&titular=eq.'+accountId)).json();
  note.textContent='';
  for(const [tema,label] of Object.entries(temas)){
   const line=element('p',''),button=element('button','');
   let selected=saved.some(v=>v.tema===tema);
   function paint(){button.textContent=selected?'✓ Salvo · remover':'Salvar interesse';button.setAttribute('aria-pressed',String(selected))}
   paint();line.append(element('strong',label+' '),button);box.insertBefore(line,note);
   if(tema===sessionStorage.getItem('tema-curso')){line.style.borderLeft='4px solid #ae2566';line.style.paddingLeft='12px';sessionStorage.removeItem('tema-curso')}
   button.onclick=async()=>{
    button.disabled=true;
    try{
     if(selected)await request('/rest/v1/interesses_cursos?tema=eq.'+tema+'&titular=eq.'+accountId,'DELETE');
     else await request('/rest/v1/interesses_cursos','POST',{tema});
     selected=!selected;paint();note.textContent=selected?'Interesse salvo.':'Interesse removido.';
    }catch{note.textContent='Não foi possível salvar. Atualize a página e tente novamente.'}finally{button.disabled=false}
   };
  }
 }catch{note.textContent='Não foi possível carregar os interesses. Atualize a página.'}
}

let accountId='';
function agreedDates(p){
 if(p.tipo_projeto!=='capitulo'&&!p.original_final_em&&p.cronograma?.provisorio===true)p.cronograma=null;
 const note=p.andamento?.split('Agenda combinada: ')[1];
 if(!note||p.cronograma?.pausado||p.revisao_devolvida_em)return p;
 const dates={};
 for(const [,label,day,month,year] of note.matchAll(/(Capa|Miolo|Revisão) (\d{2})\/(\d{2})\/(\d{4})/g)){
  const key=label==='Capa'?(dates.capa?'segunda_capa':'capa'):label==='Miolo'?'diagramacao':'revisao';
  dates[key]=year+'-'+month+'-'+day;
 }
 if(Object.keys(dates).length)p.cronograma={...dates,publicacao:p.prazo,combinado:true};
 return p;
}
async function loadProjects(){
 projects=(await allRows('/rest/v1/projetos_painel?select=*&order=data_projeto.desc,id')).map(agreedDates);
 if(admin)updateMonthOptions();render();
}
async function certificateAPI(body){
 const r=await fetch(host+'/functions/v1/certificado-obra',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,apikey:key,'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!r.ok){const e=await r.json().catch(()=>({}));throw Error(e.mensagem||e.error||'Falha na emissão. Tente novamente.')}
 return r;
}
function botaoCertificado(p){
 const b=element('button','Consultar certificado');
 async function refresh(){
  b.disabled=true;
  try{
   const {estado}=await (await certificateAPI({projeto:p.id,acao:'estado'})).json();
   b.textContent=admin?'Baixar PDF da equipe':estado==='pagar'?'Reemitir por R$ 39,90 · InfinitePay':estado==='pago'?'Baixar reemissão paga':'Baixar certificado gratuito';
   b.onclick=async()=>{
    b.disabled=true;
    try{
     if(estado==='pagar'){
      const {url}=await(await certificateAPI({projeto:p.id,acao:'checkout'})).json();
      location.assign(url);return;
     }
     const pdf=await certificateAPI({projeto:p.id,acao:'emitir'});
     saveFile(await pdf.blob(),'Certificado Worges - '+p.obra+'.pdf');
     tell('Certificado gerado. Guarde o PDF.');
     await refresh();
    }catch(e){onError(e)}finally{b.disabled=false}
   };
  }catch(e){b.textContent='Consultar certificado novamente';b.onclick=refresh;onError(e)}
  finally{b.disabled=false}
 }
 refresh();return b;
}
function saveFile(blob,name){
 const url=URL.createObjectURL(blob),a=element('a','');
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function documents(p,kind){
 const box=element('div',''),items=element('div','Carregando…');
 const prefix=p.id+'/'+kind;
 box.append(element('h3',kind==='nota'?'Notas fiscais':'Orçamentos'),items);
 async function load(){
  const files=await(await request('/storage/v1/object/list/documentos-editoriais','POST',{prefix,limit:100,sortBy:{column:'created_at',order:'desc'}})).json();
  items.textContent=files.length?'':'Nenhum documento anexado.';
  for(const file of files){
   const name=file.name.slice(37),b=element('button','Baixar '+name);b.type='button';
   b.onclick=async()=>{try{saveFile(await(await request('/storage/v1/object/authenticated/documentos-editoriais/'+prefix+'/'+encodeURIComponent(file.name))).blob(),name)}catch(e){onError(e)}};
   items.append(b);
  }
 }
 load().catch(()=>items.textContent='Não foi possível consultar os documentos.');
 if(admin){
  const label=element('label',kind==='nota'?'Anexar nota fiscal (PDF ou XML)':'Anexar orçamento (PDF)');
  const input=element('input','');input.type='file';input.accept=kind==='nota'?'.xml,.pdf':'.pdf';input.multiple=true;
  input.onchange=async()=>{
   input.disabled=true;
   try{
    for(const file of input.files){
     if(!(kind==='nota'?/\.(xml|pdf)$/i:/\.pdf$/i).test(file.name))throw Error('Confira o formato do documento.');
     const name=crypto.randomUUID()+'_'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
     await request('/storage/v1/object/documentos-editoriais/'+prefix+'/'+name,'POST',file,true,{'Content-Type':file.type||'application/octet-stream'});
    }
    await load();tell('Documentos anexados.');
   }catch(e){onError(e)}finally{input.disabled=false;input.value=''}
  };
  label.append(input);box.append(label);
 }
 return box;
}
function editorDocumento(p,orc){
 const chapter=p.tipo_projeto==='capitulo',pack=p.pacote||'';
 const prata=/prata|ouro/i.test(pack),ouro=/ouro/i.test(pack),standard=prata||/bronze/i.test(pack);
 const services=standard?['Diagramação profissional do e-book em PDF','Duas propostas de capa para a edição digital','Ficha catalográfica preparada pela Worges Editoração','Registro de ISBN digital','Identificação da editora e conselho editorial','Padronização editorial, sumário e paginação',
 ...(prata?['PDF para impressão e capa física com orelhas','ISBN físico, QR Code e código de barras']:[]),
 ...(ouro||p.revisao_adicional?['Revisão ortográfica e gramatical']:[]),...(ouro?['E-book Kindle em EPUB refluível']:[])].join('\n'):'';
 const box=element('details',''),form=element('form',''),msg=element('p','');
 box.className='doc-editor';
 box.append(element('summary',orc?'Criar orçamento e termo de publicação':'Ficha do certificado de publicação'),form);
 form.append(element('p',orc?'Confira os serviços e as condições da contratação. O PDF só ficará disponível ao autor quando você o anexar em Orçamentos.':'Confira os créditos e os registros da edição publicada. Deixe em branco os identificadores que não se aplicam. A ficha salva vale para as próximas emissões.'));
 const fields=orc?[
 ['nome','Contato',p.autor,true],['telefone','WhatsApp',p.whatsapp],['email','E-mail',p.email],
 ['obra','Obra',p.obra,true],['pacote','Pacote',/^(ouro|prata|bronze)$/i.test(pack)?'Pacote '+pack:pack,true],
 ['organizacao','Organização da coletânea, se houver','',false,'area'],
 ['servicos','Serviços e entregas, um por linha',services,true,'area'],
 ['base','Preço de referência (R$), se houver desconto','',false,'number'],
 ['total','Total proposto (R$)',p.valor_orcado_centavos==null?'':(p.valor_orcado_centavos/100).toFixed(2),true,'number'],
 ['pagamento','Condições de pagamento',standard?'Pix ou cartão em até 5 vezes sem juros.':'',true],
 ['prazo','Prazo e início da contagem',p.finalizacao_prevista_em?'Previsão de finalização em '+dateLabel(p.finalizacao_prevista_em)+'.':'',true]
 ]:[
 ['titulo',chapter?'Título do capítulo':'Título do livro',p.obra,true],
 ['autoria','Nome completo para o certificado',p.autor,true],
 ['credito','Crédito antes do título (opcional)',''],
 ...(chapter?[['coletanea','Título da coletânea e volume','',true],['numero','Número do capítulo',''],['paginas','Páginas','']]:[]),
 ['edicao','Edição, formato e ano',chapter||/bronze/i.test(pack)?'Edição digital':prata?'Edição digital e física':'',true],
 ['isbn',chapter?'ISBN da coletânea':'ISBN da edição ou das edições',''],
 ['doi',chapter?'DOI do capítulo':'DOI do livro','']
 ];
 for(const [name,label,value,required,type] of fields){
  const l=element('label',label),input=document.createElement(type==='area'?'textarea':'input');
  input.name=name;input.required=!!required;
  if(type==='area')input.rows=name==='servicos'?9:2;
  else input.type=type||'text';
  if(type==='number'){input.min='0';input.step='0.01'}
  if(name==='doi'){input.pattern='10[.][0-9]{4,9}/\\S+';input.placeholder='10.xxxx/identificador'}
  input.value=value||'';l.append(input);form.append(l);
 }
 const submit=element('button',orc?'Baixar orçamento e termo em PDF':'Salvar ficha do certificado');
 submit.type='submit';msg.setAttribute('role','status');form.append(submit,msg);
 const folder=p.id+'/ficha-certificado';
 if(!orc){
  form.hidden=true;
  box.ontoggle=async()=>{
   if(!box.open||!form.hidden)return;
   try{
    const list=await(await request('/storage/v1/object/list/documentos-editoriais','POST',{prefix:folder,limit:1,sortBy:{column:'created_at',order:'desc'}})).json();
    if(list.length){
     const d=await(await request('/storage/v1/object/authenticated/documentos-editoriais/'+folder+'/'+encodeURIComponent(list[0].name))).json();
     for(const [key] of fields)if(d[key]!=null)form.elements[key].value=d[key];
    }
    form.hidden=false;
   }catch{box.open=false;tell('Não foi possível carregar a ficha. Abra novamente.')}
  };
 }
 form.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();submit.disabled=true;msg.textContent='';
  try{
   const dados=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]));
   if(orc){
    if(dados.base&&Number(dados.base)<Number(dados.total))throw Error('O preço de referência é menor que o total.');
    const r=await certificateAPI({projeto:p.id,acao:'orcamento',dados});
    saveFile(await r.blob(),'Orçamento e termo '+dados.obra.slice(0,75)+'.pdf');
    msg.textContent='PDF gerado. Confira as duas páginas antes de anexar.';
   }else{
    await request('/storage/v1/object/documentos-editoriais/'+folder+'/'+crypto.randomUUID()+'.json','POST',dados);
    msg.textContent='Ficha salva. Confira o PDF da equipe sem consumir a emissão do autor.';
   }
  }catch(err){msg.textContent=err.message}finally{submit.disabled=false}
 };
 return box;
}
function avisosDaObra(p){
 const box=element('details','');box.className='doc-editor';
 box.append(element('summary','Prévia dos e-mails da obra'),element('p','Modelos para conferência. Envio automático ainda não ativado.'));
 const book=p.tipo_projeto!=='capitulo',review=/ouro|revisão ortográfica/i.test(p.pacote)||p.revisao_adicional;
 const pack=p.pacote;
 const start=book?'Envie os materiais pelo painel ou peça explicitamente que o atendimento salve o arquivo do WhatsApp. Confira os anexos e autorize a versão final. Após autorizar, você não poderá anexar outros arquivos. O cronograma começa com o pagamento e o original autorizado.':'Acompanhe a edição da coletânea na área do autor.';
 const textos={
  pagamento:['Pagamento confirmado','Confirmamos o pagamento'+(p.pago_centavos>0?' de '+money(p.pago_centavos):'')+'. '+(book&&p.original_final_em?'Seu original já foi recebido. Consulte o cronograma no painel.':start)],
  triagem:['Original recebido','O original está em conferência. '+(book?'Preencha o questionário editorial em até dois dias após o envio.':'Confira os dados de autoria.')],
  ...(book?{capa:['Produção de capa','A equipe iniciou a preparação da capa.'],capa_enviada_em:['Capa enviada','Confira a proposta e informe sua escolha.']}:{}),
  ...(review?{correcao:['Correção do texto','Iniciamos a correção prevista na contratação.'],revisao:['Revisão em andamento','Seu texto está em revisão.'],revisao_enviada_em:['Revisão enviada','Confira o texto revisado. O prazo fica pausado até a sua resposta.'],revisao_devolvida_em:['Retorno da revisão','Recebemos sua resposta. O cronograma retoma os dias úteis restantes.']}:{}),
  diagramacao:['Diagramação','A equipe iniciou a diagramação do seu texto.'],
  prova_enviada_em:['Prova enviada','Confira a diagramação, os créditos e os dados da obra.'],
  aguardando_autor:['Aguardando sua análise','A equipe aguarda seu retorno sobre os materiais enviados.'],
  ajustes_finais:['Ajustes finais','A equipe está fazendo os ajustes finais.'],
  pausada:['Produção pausada','Confira a pendência registrada no painel.'],
  finalizada:['Produção concluída','A produção editorial foi concluída. Acompanhe a publicação no painel.'],
  arquivos_finais_enviados_em:['Arquivos finais enviados','Confira os arquivos finais da sua contratação.'],
  publicada:['Publicação concluída','Seu certificado está disponível no painel. A primeira emissão é gratuita. Guarde o PDF. Cada reemissão custa R$ 39,90.']
 };
 const select=element('select',''),preview=element('p','');select.setAttribute('aria-label','Mensagem por etapa');
 for(const [key,[title]] of Object.entries(textos))select.add(new Option(title,key));
 if(textos[p.etapa_editorial])select.value=p.etapa_editorial;
 preview.style.whiteSpace='pre-line';
 select.onchange=()=>{const [subject,body]=textos[select.value];preview.textContent=['Worges Editoração · '+subject,'Olá, '+p.autor+'!',p.obra+' · '+pack,body,'https://plataforma-worges.vercel.app/gestao.html#livros','Equipe Worges Editoração'].join('\n\n')};
 select.onchange();box.append(select,preview);return box;
}
function commercial(p){
 const el=element('div','');el.className='commercial';
 el.append(element('strong',p.pacote+' · '+(situacaoLabel[p.situacao_comercial]||'A conferir')),
 element('p','Orçamento: '+(p.valor_orcado_centavos==null?'a conferir':money(p.valor_orcado_centavos))+' · Recebido: '+(p.pago_centavos>0?money(p.pago_centavos):'sem valor registrado')));
 if(p.valor_orcado_centavos!=null&&p.pago_centavos>0&&p.valor_orcado_centavos!==p.pago_centavos)el.append(element('p','Diferença a conferir entre proposta e pagamento: '+money(p.valor_orcado_centavos-p.pago_centavos)));
 if(admin){
  if(p.tipo_projeto==='livro')el.append(editorDocumento(p,true));
  el.append(editorDocumento(p,false),avisosDaObra(p));
 }
 el.append(documents(p,'orcamento'),documents(p,'nota'));return el;
}
let active='todos',grid=false;
function group(p){
 if(isPublished(p))return 'publicada';
 if(p.etapa_editorial)return p.etapa_editorial;
 if(p.situacao_comercial==='proposta')return 'pagamento';
 return p.situacao_comercial==='pago'&&!p.original_final_em?'aguardando_original':'triagem';
}
const labels={todos:'Total de obras',triagem:'Em avaliação',pagamento:'Pagamento pendente',aguardando_original:'Aguardando original',correcao:'Em correção',revisao:'Em revisão',capa:'Produção de capa',diagramacao:'Em diagramação',aguardando_autor:'Em prova com o autor',ajustes_finais:'Ajustes finais',pausada:'Pausadas',finalizada:'Finalizadas',publicada:'Publicadas'};
function dashboard(list,view){
 const area=element('div','');area.className='metrics';
 const paths=['M5 3h10l4 4v14H5z M9 11h6m-6 5h6','M12 7v5l4 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0','M2 5h20v14H2z M2 10h20 M6 15h4','M3 6h7l2 2h9v12H3z','M4 16 17 3l4 4-13 13-5 1z M14 6l4 4','M9 12l2 2 4-5M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0'];
 for(const [i,[key,label]] of Object.entries(labels).entries()){
  const b=element('button','');b.setAttribute('aria-pressed',String(view==='livros'&&active===key));
  b.style.setProperty('--accent',['#304c78','#2267bc','#926011','#126786','#9e2962','#663bb4','#0d7360'][i%7]);
  b.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[key==='publicada'?5:i%5]+'"/></svg>';
  b.append(element('strong',String(key==='todos'?projects.length:projects.filter(p=>group(p)===key).length)),element('span',label));
  b.onclick=()=>{active=key;$('search').value='';if(location.hash!=='#livros')location.hash='livros';else render()};
  area.append(b);
 }
 list.append(area);
}
function workPanel(p){
 const card=element('article','');card.id='obra-'+p.id;
 card.append(element('strong',projectType(p)+' · '+labels[group(p)]),element('h2',p.obra),element('p',p.autor+' · '+p.pacote));
 const tabs=element('div','');let body=element('div','');tabs.className='work-tabs';
 const views={
  'Andamento':()=>{
   body.append(element('p',p.andamento),element('p','Registro em '+dateLabel(p.data_projeto)),calendario([p]));
   for(const [key,label] of sends)if(p[key])body.append(element('p',label+' · '+dateLabel(p[key])));
  },
  'Arquivos e histórico':()=>{body.textContent='Carregando…';details(p,body).catch(()=>body.textContent='Não foi possível abrir os arquivos.')},
  'Financeiro':()=>body.append(commercial(p)),
  'Certificado':()=>{body.append(element('p',isPublished(p)?'A primeira emissão é gratuita. Cada reemissão custa R$ 39,90. Guarde o PDF.':'Disponível após a publicação da obra.'));if(isPublished(p))body.append(botaoCertificado(p))}
 };
 for(const [name,show] of Object.entries(views)){
  const b=element('button',name);
  b.onclick=()=>{for(const btn of tabs.children)btn.setAttribute('aria-pressed',String(btn===b));body=element('div','');card.lastChild.replaceWith(body);show()};
  tabs.append(b);
 }
 card.append(tabs,body);tabs.firstChild.click();return card;
}
window.addEventListener('hashchange',()=>{if(session&&!admin)render()});
function calendario(rows){
 const section=element('section','');section.append(element('h2',admin?'Cronograma editorial da equipe':'Meu cronograma editorial'));
 const eventos=[];
 for(const p of rows){const c=p.cronograma;
 if(p.finalizacao_prevista_em)eventos.push({data:p.finalizacao_prevista_em,obra:p.obra,nome:'Finalização prevista'});
 if(!c){
  if(p.tipo_projeto!=='capitulo'&&!p.original_final_em&&p.situacao_comercial==='pago'&&!isPublished(p))section.append(element('p',p.obra+' · Aguardando o original final. O pagamento reserva o pacote. O cronograma começa após o envio do livro em Word ou PDF.'));
  if(p.tipo_projeto==='capitulo'&&!p.prazo)section.append(element('p',p.obra+' · Data da coletânea a definir.'));
  if(p.prazo)eventos.push({data:p.prazo,obra:p.obra,nome:'Publicação prevista'});
  continue;
 }
 if(c.pausado)section.append(element('p',p.obra+' · Aguardando análise do autor. Prazo pausado. Saldo para a diagramação: '+c.saldo_diagramacao+' dia(s) útil(eis).'));
 for(const [campo,nome] of [['capa',c.segunda_capa?'Primeira proposta de capa':'Duas propostas de capa'],['segunda_capa','Segunda proposta de capa'],['revisao','Entrega do texto revisado'],['diagramacao','Entrega do livro diagramado'],['publicacao','Publicação prevista']])if(c[campo])eventos.push({data:c[campo],obra:p.obra,nome,provisorio:c.provisorio});
 }
 if(!eventos.length){if(section.children.length===1)section.append(element('p','O cronograma de produção começa com o pagamento confirmado e o recebimento do original final.'))}
 else{
 const counts=new Map();
 for(const event of eventos)counts.set(event.data,(counts.get(event.data)||0)+1);
 if(admin)for(const [date,count] of [...counts].sort())if(count>1)section.append(element('strong',dateLabel(date)+' · '+count+' entregas no mesmo dia. '));
 const ol=element('ol','');for(const e of eventos.sort((a,b)=>a.data.localeCompare(b.data))){const li=element('li','');li.append(element('strong',e.data.split('-').reverse().join('/')+' · '+e.nome),element('p',e.obra+(e.provisorio?' · Previsão inicial, aguardando original final.':'')));ol.append(li)}section.append(ol)}
 return section;
}
let adminView = 'projetos';
const situacaoLabel = {
 pago:'Pagamento confirmado',
 proposta:'Proposta · pagamento não confirmado',
 em_andamento_anterior:'Projeto anterior · ativo no mês',
 a_conferir:'Dados a conferir'
};
const projectType = p => p.tipo_projeto === 'capitulo' ? 'Capítulo de livro' : 'Livro';
const dateLabel = date => date ? date.split('-').reverse().join('/') : '—';

function updateMonthOptions() {
 const months = $('filter-month');
 const previous = months.value;
 months.replaceChildren(new Option('Todos os meses','todos'));
 for (const month of [...new Set(projects.map(p => p.data_projeto.slice(0,7)))].sort().reverse()) {
  const date = new Date(month + '-02T12:00:00');
  months.add(new Option(date.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}),month));
 }
 if ([...months.options].some(option => option.value === previous)) months.value = previous;
}

function renderMetrics(rows) {
 const paid = rows.filter(p => p.situacao_comercial === 'pago');
 const received = paid.reduce((sum,p) => sum + p.pago_centavos,0);
 const metrics = [
  [rows.length,'Projetos'],
  [rows.filter(p => !p.original_final_em && p.situacao_comercial === 'pago' && !isPublished(p)).length,'Pagos sem original final registrado'],
  [paid.length,'Pagamentos confirmados'],
  [money(received),'Total recebido identificado']
 ];
 $('report').replaceChildren(...metrics.map(([value,label]) => {
  const card = element('div','');
  card.className = 'metric';
  card.append(element('strong',String(value)),element('span',label));
  return card;
 }));
}

function editProject(project) {
 editing = project.id;
 $('editor-title').textContent = 'Editar projeto: ' + project.obra;
 const form = $('project');
 form.elements.email.required=Boolean(project.email);
 for (const [name] of fields) {
  const input = form.elements[name];
  if (name === 'revisao_adicional') input.checked = project.revisao_adicional;
  else if (name === 'valor') input.value = project.pago_centavos / 100;
  else if (name === 'orcado') input.value = project.valor_orcado_centavos == null ? '' : project.valor_orcado_centavos / 100;
  else input.value = project[name] ?? '';
 }
 $('editor').open = true;
 form.elements.obra.focus();
}

function compactText(tag, value) {
 const text = element(tag,value);
 text.className = 'cell-text';
 text.title = value;
 return text;
}

function latestSend(project) {
 return sends.filter(([name])=>project[name]).sort(([a],[b])=>project[b].localeCompare(project[a]))[0];
}

function showProjectDetails(project) {
 const dialog = $('project-details');
 const root = $('project-details-content');
 $('project-details-title').textContent = project.obra;
 $('project-details-status').textContent = '';

 const content = element('div','Carregando arquivos e etapas…');
 const dates = element('dl','');
 dates.className = 'project-dates';
 const items = [
  ['Etapa editorial',stages[project.etapa_editorial] || 'A definir'],
  ['Finalização prevista',dateLabel(project.finalizacao_prevista_em||project.cronograma?.publicacao||project.prazo)],
  ...sends.map(([name,label])=>[label,dateLabel(project[name])])
 ];
 for (const [name,value] of items) {
  const item = element('div','');
  item.append(element('dt',name),element('dd',value));
  dates.append(item);
 }
 root.replaceChildren(dates,element('p',project.andamento));
 root.prepend(element('h3',project.autor),contactInfo(project));
 root.append(commercial(project),calendario([project]));
 if (project.referencia_origem) root.append(element('p','Origem: ' + project.referencia_origem));
 if (isPublished(project)) root.append(botaoCertificado(project));
 root.append(content);
 dialog.showModal();
 details(project,content).catch(() => {
  content.textContent = 'Não foi possível carregar os arquivos e as etapas. Reabra os detalhes para tentar novamente.';
 });
}

function whatsapp(phone){
 const digits=phone.replace(/\D/g,'');
 const a=compactText('a','WhatsApp: '+phone);
 a.href='https://wa.me/'+(digits.length<=11?'55':'')+digits;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function editPhone(p){
 const dialog=$('phone-dialog'), form=$('phone-form'), input=form.elements.phone;
 $('phone-context').textContent=p.autor+' · '+p.obra;
 input.value=p.whatsapp||'';
 $('phone-status').textContent='';
 form.onsubmit=async e=>{
  e.preventDefault();
  const digits=input.value.replace(/\D/g,'');
  if(/[^+0-9 ().-]/.test(input.value)||!/^(55)?[1-9]\d{9,10}$/.test(digits)){
   $('phone-status').textContent='Informe o DDD e o número, com 10 ou 11 dígitos no total.';
   input.focus();return;
  }
  const button=form.querySelector('[type=submit]');
  button.disabled=true;
  try{
   const resp=await request('/rest/v1/projetos_painel?id=eq.'+p.id+'&select=id,whatsapp','PATCH',{whatsapp:input.value.trim()},false,{Prefer:'return=representation'});
   const [saved]=await resp.json();
   if(!saved)throw Error('Não foi possível salvar o WhatsApp.');
   p.whatsapp=saved.whatsapp;
   if(editing===p.id)$('project').elements.whatsapp.value=saved.whatsapp;
   if($('project-details').open)$('project-details-content').querySelector('.contact-info').replaceWith(contactInfo(p));
   dialog.close();render();tell('WhatsApp atualizado para '+p.obra+'.');
  }catch(error){$('phone-status').textContent=error.message}
  finally{button.disabled=false}
 };
 dialog.showModal();input.focus();
}
function contactInfo(p){
 const box=element('div','');box.className='contact-info';
 const email=p.email?.trim(), phone=p.whatsapp?.trim();
 const mail=compactText(email?'a':'span',email||'E-mail não informado');
 if(email)mail.href='mailto:'+encodeURIComponent(email).replace('%40','@');
 mail.classList.add('mail');
 const add=element('button',phone?'Editar WhatsApp':'+ Adicionar WhatsApp');
 add.type='button';add.className='phone-edit';
 add.onclick=()=>editPhone(p);
 if(phone)box.append(whatsapp(phone));
 box.append(add,mail);
 return box;
}
function teamRow(p,title,state,tone){
 const line=element('div','');line.className='agenda-row';
 const phase=element('div',''),work=element('div',''),actions=element('div','');
 phase.append(element('strong',title));
 const badge=element('span',state);badge.className='agenda-tag '+tone;phase.append(badge);
 const name=compactText('button',p.obra);name.classList.add('work-link');name.onclick=()=>showProjectDetails(p);
 work.append(name,compactText('span',p.autor));
 const open=element('button','Arquivos'),edit=element('button','Editar');
 open.onclick=()=>showProjectDetails(p);edit.onclick=()=>editProject(p);
 edit.className='secondary';actions.className='agenda-actions';actions.append(open,edit);
 line.append(phase,work,contactInfo(p),actions);return line;
}
let missingOnly=false;
function teamSchedule(rows,directory=false){
 const root=element('section','');root.className='agenda';
 const title=element('div','');title.className='agenda-head';
 title.append(element('h2',directory?'Contatos dos autores':'Cronograma editorial'));
 const count=rows.filter(p=>!p.whatsapp?.trim()).length;
 const missing=element('button','Sem WhatsApp · '+count);
 missing.setAttribute('aria-pressed',String(missingOnly));
 title.append(missing);root.append(title);
 const body=element('div','');root.append(body);
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
 function draw(){
  body.replaceChildren();
  const selected=rows.filter(p=>missing.getAttribute('aria-pressed')==='false'||!p.whatsapp?.trim());
  const dates=new Map(),pending=[];
  for(const p of selected){
   if(directory){
    pending.push([p,projectType(p),dateLabel(p.data_projeto),'neutral']);continue;
   }
   const c=p.cronograma||{};
   const milestones=[
    [c.capa,c.segunda_capa?'Primeira proposta de capa':'Propostas de capa',p.capa_enviada_em],
    [c.segunda_capa,'Segunda proposta de capa',p.capa_enviada_em],
    [c.revisao,'Revisão do texto',p.revisao_enviada_em],
    [c.diagramacao,'Diagramação',p.prova_enviada_em],
    [p.finalizacao_prevista_em,'Finalização',p.arquivos_finais_enviados_em],
    [c.publicacao||(!c.pausado&&p.prazo),'Publicação',null]
   ];
   if(c.pausado)pending.push([p,'Análise do autor','Pausado · '+(c.saldo_diagramacao??0)+' dias úteis restantes para diagramar','wait']);
   else if(!milestones.some(([date])=>date))pending.push([p,p.tipo_projeto==='capitulo'?'Data da coletânea a definir':!p.original_final_em&&p.situacao_comercial==='pago'?'Aguardando original final':'Sem previsão',situacaoLabel[p.situacao_comercial]||'A conferir','neutral']);
   for(const [date,label,sent] of milestones){
    if(!date)continue;
    const [state,tone]=sent?['Enviado em '+dateLabel(sent),'done']:isPublished(p)?['Obra publicada','done']:c.pausado?['Pausado','wait']:c.provisorio?['Aguardando original','wait']:date<today?['Conferir entrega','late']:date===today?['Hoje','today']:c.combinado?['Combinado','done']:['Previsto','neutral'];
    if(!dates.has(date))dates.set(date,[]);
    dates.get(date).push([p,label,state,tone]);
   }
  }
  function groupRows(label,items,dated){
   const group=element('div','');group.className='agenda-group';
   const head=element('h3',label);
   const total=element('span',items.length+(dated?(items.length===1?' entrega':' entregas'):(items.length===1?' projeto':' projetos')));
   if(dated&&items.length>1)total.className='busy';
   head.append(total);group.append(head);
   const columns=element('div','');columns.className='agenda-row agenda-columns';
   for(const name of [directory?'Tipo e registro':'Entrega e situação','Obra e autor','WhatsApp e e-mail','Ações'])columns.append(element('span',name));
   group.append(columns);
   for(const args of items)group.append(teamRow(...args));
   return group;
  }
  if(!selected.length){body.append(element('p','Nenhum projeto corresponde ao filtro.'));return}
  if(directory){body.append(groupRows('Por autor',pending.sort((a,b)=>a[0].autor.localeCompare(b[0].autor,'pt-BR')),false));return}
  const sorted=[...dates.keys()].sort();
  const past=sorted.filter(d=>d<today).reverse(),future=sorted.filter(d=>d>=today);
  for(const d of [...future,...past]){
   const weekday=new Date(d+'T12:00:00').toLocaleDateString('pt-BR',{weekday:'long'});
   const day=weekday[0].toUpperCase()+weekday.slice(1);
   body.append(groupRows((d===today?'Hoje':day)+' · '+dateLabel(d),dates.get(d),true));
  }
  if(pending.length){
   const rest=element('details','');rest.open=!dates.size;
   rest.append(element('summary','Sem data ou em pausa ('+pending.length+')'),groupRows('Pendências de calendário',pending,false));body.append(rest);
  }
 }
 missing.onclick=()=>{missingOnly=!missingOnly;missing.setAttribute('aria-pressed',String(missingOnly));draw()};
 draw();return root;
}

function projectsTable(rows) {
 const section = element('section','');
 section.append(element('h2','Projetos editoriais'),element('p','Ordem de registro: mais recentes primeiro.'));
 const scroll = element('div','');
 scroll.className = 'table-scroll';
 scroll.tabIndex = 0;
 scroll.setAttribute('role','region');
 scroll.setAttribute('aria-label','Lista de projetos com rolagem horizontal');
 const table = element('table','');
 table.className = 'projects-table';
 table.setAttribute('aria-label','Projetos editoriais');
 const columns = [
  ['Ações',10],['Registro',7],['Obra',16],['Autor',11],['WhatsApp e e-mail',19],['Etapa editorial',12],['Finalização prevista',10],
  ['Último envio ao autor',12],['Tipo',9],['Pacote',13],
  ['Situação comercial',13],['Publicação prevista',11],['Proposta',7],['Recebido',7]
 ];
 table.style.width = columns.reduce((total,[,width])=>total+width,0) + 'rem';
 const colgroup = element('colgroup','');
 const header = table.createTHead().insertRow();
 for (const [title,width] of columns) {
  const col = element('col','');
  col.style.width = width + 'rem';
  colgroup.append(col);
  const cell = element('th',title);
  cell.scope = 'col';
  if (title === 'Registro') cell.setAttribute('aria-sort','descending');
  header.append(cell);
 }
 table.prepend(colgroup);
 const body = table.createTBody();
 for (const project of [...rows].sort((a,b)=>b.data_projeto.localeCompare(a.data_projeto))) {
  const row = body.insertRow();
  const buttons = element('div','');
  buttons.className = 'row-actions';
  const files = element('button','Arquivos');
  files.setAttribute('aria-label','Arquivos e detalhes de ' + project.obra);
  files.setAttribute('aria-haspopup','dialog');
  files.onclick = () => showProjectDetails(project);
  const edit = element('button','Editar');
  edit.className = 'secondary';
  edit.setAttribute('aria-label','Editar ' + project.obra);
  edit.onclick = () => editProject(project);
  buttons.append(files,edit);
  row.insertCell().append(buttons);
  row.insertCell().textContent = dateLabel(project.data_projeto);
  const title = element('th','');
  title.scope = 'row';
  title.append(compactText('span',project.obra));
  row.append(title);
  row.insertCell().append(compactText('span',project.autor));
  row.insertCell().append(contactInfo(project));
  row.insertCell().append(compactText('span',stages[project.etapa_editorial] || 'A definir'));
  row.insertCell().textContent = dateLabel(project.finalizacao_prevista_em||project.cronograma?.publicacao||project.prazo);
  const sent = latestSend(project);
  const last = sent ? dateLabel(project[sent[0]]) + ' · ' + sent[1] : '—';
  row.insertCell().append(compactText('span',last));
  row.insertCell().textContent = projectType(project);
  row.insertCell().append(compactText('span',project.pacote));
  const status = compactText('span',situacaoLabel[project.situacao_comercial] || 'Dados a conferir');
  status.classList.add('project-status');
  status.dataset.status = project.situacao_comercial || 'a_conferir';
  row.insertCell().append(status);
  const publication = project.cronograma?.publicacao || project.prazo;
  row.insertCell().textContent = project.cronograma?.pausado ? 'Pausada' : dateLabel(publication);
  row.insertCell().textContent = project.valor_orcado_centavos == null ? '—' : money(project.valor_orcado_centavos);
  row.insertCell().textContent = project.situacao_comercial === 'pago'
   ? (project.pago_centavos > 0 ? money(project.pago_centavos) : 'A informar')
   : '—';
 }
 scroll.append(table);
 section.append(scroll);
 return section;
}

function barChart(title, data, format = String) {
 const figure = element('figure','');
 figure.className = 'admin-chart';
 figure.append(element('figcaption',title));
 const peak = Math.max(1,...data.map(([,value]) => value));
 const list = element('ul','');
 for (const [label,value] of data) {
  const row = element('li','');
  const caption = element('div','');
  caption.className = 'chart-caption';
  caption.append(element('span',label),element('strong',format(value)));
  const track = element('div','');
  track.className = 'chart-track';
  track.setAttribute('aria-hidden','true');
  const bar = element('div','');
  bar.className = 'chart-bar';
  bar.style.width = (value / peak * 100) + '%';
  track.append(bar);
  row.append(caption,track);
  list.append(row);
 }
 figure.append(list);
 return figure;
}

function projectCharts(rows) {
 const section = element('section','');
 section.append(element('h2','Gráficos dos projetos'));
 const grid = element('div','');
 grid.className = 'chart-grid';
 const status = new Map(Object.keys(situacaoLabel).map(key => [key,0]));
 const months = new Map();
 let chapters = 0;
 for (const project of rows) {
  if (project.tipo_projeto === 'capitulo') chapters++;
  const state = status.has(project.situacao_comercial) ? project.situacao_comercial : 'a_conferir';
  status.set(state,status.get(state) + 1);
  const month = project.data_projeto.slice(0,7);
  const paid = state === 'pago' ? project.pago_centavos : 0;
  months.set(month,(months.get(month) || 0) + paid);
 }
 const valuesByMonth = [...months.entries()].sort().map(([month,value]) => {
  const label = new Date(month + '-02T12:00:00').toLocaleDateString('pt-BR',{month:'short',year:'numeric'});
  return [label,value];
 });
 grid.append(
  barChart('Livros e capítulos',[['Livros',rows.length - chapters],['Capítulos',chapters]]),
  barChart('Situação comercial',[...status].map(([key,value]) => [situacaoLabel[key],value])),
  barChart('Valor recebido identificado por mês de registro',valuesByMonth,money)
 );
 section.append(grid);
 return section;
}

function financialReport(rows) {
 const section = element('section','');
 section.append(element('h2','Financeiro'));
 const scroll = element('div','');
 scroll.className = 'table-scroll';
 const table = element('table','');
 table.setAttribute('aria-label','Valores dos projetos filtrados');
 const header = table.createTHead().insertRow();
 for (const label of ['Projeto','Situação','Proposta','Recebido']) {
  const cell = element('th',label);
  cell.scope = 'col';
  header.append(cell);
 }
 const body = table.createTBody();
 for (const p of rows) {
  const row = body.insertRow();
  const project = element('th',p.obra);
  project.scope = 'row';
  project.append(element('p',p.autor + ' · ' + projectType(p)));
  row.append(project);
  row.insertCell().textContent = situacaoLabel[p.situacao_comercial] || 'A conferir';
  row.insertCell().textContent = p.valor_orcado_centavos == null ? '—' : money(p.valor_orcado_centavos);
  row.insertCell().textContent = p.situacao_comercial === 'pago'
   ? (p.pago_centavos > 0 ? money(p.pago_centavos) : 'Valor não informado')
   : '—';
 }
 scroll.append(table);
 section.append(scroll);
 return section;
}
const isPublished = p => p.etapa_editorial==='publicada'||(!p.etapa_editorial && /^(publicad[oa]|obra publicada|livro publicado|capítulo publicado)$/i.test((p.andamento||"").trim()));

function render(){
 const list=$('list');list.replaceChildren();
 if(!admin){
  const view=['formacao','livros','certificados','pacotes','cronograma','notas'].includes(location.hash.slice(1))?location.hash.slice(1):'livros';
  dashboard(list,view);
  const style=document.createElement('style');style.textContent='.portal-nav,.portal-ofertas{display:flex;gap:12px;flex-wrap:wrap;margin:22px 0}.portal-nav a,.portal-ofertas a{padding:14px 18px;border-radius:12px;text-decoration:none;font-weight:700}.portal-nav a{background:white;color:#4a205c;border:1px solid #d5bddb}.portal-nav a[aria-current=page]{background:#52245e;color:white}.portal-ofertas a{flex:1 1 150px;display:grid;gap:10px;color:white!important;background:linear-gradient(125deg,#80432a,#64324d);box-shadow:0 9px 22px #36133420}.portal-ofertas a:nth-child(2){background:linear-gradient(125deg,#374a74,#21637b)}.portal-ofertas a:nth-child(3){background:linear-gradient(125deg,#75450a,#805325)}.portal-ofertas strong{font:600 26px Georgia}.portal-ofertas span{font-size:14px}';list.append(style);
  const nav=document.createElement('nav');nav.className='portal-nav';nav.setAttribute('aria-label','Área do autor');
  for(const [key,label] of [['livros','Minhas obras'],['pacotes','Meus pacotes'],['notas','Notas fiscais'],['certificados','Meus certificados'],['cronograma','Meu cronograma'],['formacao','Minha formação']]){
   const a=element('a',label);a.href='#'+key;if(key===view)a.setAttribute('aria-current','page');nav.append(a);
  }
  list.append(nav);$('search').parentElement.hidden=view!=='livros'||!projects.length;
  if(view==='formacao'){formacao(list);return}
  if(view==='notas'){
   list.append(element('h2','Minhas notas fiscais'));
   if(!projects.length)list.append(element('p','As notas ficarão disponíveis quando a equipe anexar os documentos.'));
   for(const p of projects){const section=element('section','');section.append(element('strong',p.obra),documents(p,'nota'));list.append(section)}
   return;
  }
  if(view==='cronograma'){list.append(calendario(projects));return}
  if(view==='pacotes'){
   const section=element('section','');section.append(element('h2','Meus pacotes'));
   const purchases=projects.filter(p=>p.checkout_id||(p.situacao_comercial==='pago'&&p.pago_centavos>0));
   if(!purchases.length)section.append(element('p','Escolha o pacote para a sua próxima obra.'));
   for(const p of purchases){section.append(element('p',p.pacote+' · '+p.obra+' · Pago '+money(p.pago_centavos)))}
   const offers=element('div','');offers.className='portal-ofertas';
   for(const [name,desc] of [['Bronze','Publicação digital'],['Prata','Digital e impressão'],['Ouro','Revisão e Kindle incluídos']]){
    const a=element('a','');a.href='/pedido.html?pacote='+name;a.append(element('strong',name),element('span',desc),element('span','Escolher pacote →'));offers.append(a)
   }
   section.append(offers);
   const coletaneas=element('section','');
   coletaneas.append(element('h2','Coletâneas'),element('h3','Publicar um capítulo de livro'),element('p','Nesta modalidade, seu capítulo integra um livro com trabalhos de outros autores. Envie seu capítulo em Word ou PDF.'));
   const acervo=element('a','Publicar um capítulo →');acervo.href='/checkout-capitulo.html';coletaneas.append(acervo);
   list.append(section,coletaneas);if(purchases.length)list.append(calendario(purchases));return;
  }
  if(view==='certificados'){
   const section=element('section','');section.append(element('h2','Certificados de publicação'),element('p','Primeira emissão gratuita por obra. Reemissão: R$ 39,90.'));
   const obras=projects.filter(isPublished);
   if(!obras.length)section.append(element('p','Quando sua obra estiver publicada e vinculada ao catálogo, você poderá gerar o PDF aqui.'));
   for(const p of obras){section.append(element('h3',p.obra),botaoCertificado(p))}
   list.append(section);return;
  }
  const tools=element('div','');tools.className='work-tabs';
  tools.append(element('h2',active==='todos'?'Minhas obras':labels[active]));
  for(const [label,mode] of [['Lista',false],['Grade',true]]){const b=element('button',label);b.setAttribute('aria-pressed',String(grid===mode));b.onclick=()=>{grid=mode;render()};tools.append(b)}
  list.append(tools);
 }
 const term = $('search').value.trim().toLocaleLowerCase();
 const phoneTerm = /^[+0-9 ().-]+$/.test(term)?term.replace(/\D/g,''):'';
 const month = admin ? $('filter-month').value : 'todos';
 const kind = admin ? $('filter-kind').value : 'todos';
 const status = admin ? $('filter-status').value : 'todos';
 const stage = admin ? $('filter-stage').value : 'todos';
 const rows = projects.filter(p =>
  (admin || active==='todos'||group(p)===active) &&
  (month === 'todos' || p.data_projeto.startsWith(month)) &&
  (kind === 'todos' || (p.tipo_projeto || 'livro') === kind) &&
  (status === 'todos' || p.situacao_comercial === status) &&
  (stage === 'todos' || (p.etapa_editorial || 'a_definir') === stage) &&
  ([p.obra,p.autor,p.email,p.whatsapp,p.pacote,p.andamento,p.referencia_origem].join(' ').toLocaleLowerCase().includes(term) || (phoneTerm && (p.whatsapp||'').replace(/\D/g,'').includes(phoneTerm)))
 );
 if (admin) renderMetrics(rows);
 if (!rows.length) {
  const empty=element('section','');empty.className='empty';
  empty.append(element('h3',projects.length?'Nenhuma obra corresponde aos filtros.':'Você ainda não tem obras cadastradas.'));
  if(!admin){const a=element('a','Escolher pacote de publicação →');a.href='#pacotes';empty.append(a)}
  list.append(empty);
  return;
 }
 if (admin && ['cronograma','contatos'].includes(adminView)) { list.append(teamSchedule(rows,adminView==='contatos')); return; }
 if (admin && adminView === 'financeiro') { list.append(financialReport(rows)); return; }
 if (admin && adminView === 'graficos') { list.append(projectCharts(rows)); return; }
 if (admin) { list.append(projectsTable(rows)); return; }
 const works=element('div','');works.className=grid?'work-grid':'works';
 for(const p of rows)works.append(workPanel(p));
 list.append(works);
}
$('search').oninput=render;
if (admin) {
 const views = [...$('admin-nav').querySelectorAll('[data-view]')];
 $('cancel-phone').onclick=()=>$('phone-dialog').close();
 const selected=views.find(button=>button.dataset.view===location.hash.slice(1));
 if(selected){
  adminView=selected.dataset.view;
  for(const button of views)button.setAttribute('aria-pressed',String(button===selected));
 }
 for (const button of views) button.onclick = () => {
  adminView = button.dataset.view;
  history.replaceState(null,'','#'+adminView);
  for (const item of views) item.setAttribute('aria-pressed', String(item === button));
  render();
 };
 for (const id of ['filter-month','filter-kind','filter-status','filter-stage']) $(id).onchange = render;
 $('new-project').onclick = () => {
  reset();
  $('editor').open = true;
  $('project').elements.obra.focus();
 };
}
async function details(p,content){
 const notesPath = '/rest/v1/relato_projeto?select=texto,criado_em&projeto_id=eq.'+p.id+'&order=criado_em,id';
 const files=[];for(let offset=0;;offset+=100){const batch=await(await request('/storage/v1/object/list/originais-worges','POST',{prefix:p.id,limit:100,offset,sortBy:{column:'name',order:'asc'}})).json();files.push(...batch);if(batch.length<100)break;}
 const historyPath = '/rest/v1/historico_projeto?select=andamento,registrado_em&projeto_id=eq.'+p.id+'&order=registrado_em,id';
 const [notesResult,historyResult] = await Promise.allSettled([allRows(notesPath),allRows(historyPath)]);
 const notes = notesResult.status === 'fulfilled' ? notesResult.value : [];
 const history = historyResult.status === 'fulfilled' ? historyResult.value : [];
 content.replaceChildren();
 const timeline=document.createElement('ol');
 for(const event of history)timeline.append(element('li',new Date(event.registrado_em).toLocaleString('pt-BR')+' · '+event.andamento));
 if (admin) content.append(element('h3','Arquivos para download'));
 else content.append(element('h3','Histórico de etapas'),timeline,element('h3','Arquivos para download'));
 for(const file of files){const name=file.name.replace(/^[0-9a-f-]{36}_/,'');const b=element('button','Baixar '+name);b.onclick=async()=>{try{const r=await request('/storage/v1/object/authenticated/originais-worges/'+p.id+'/'+encodeURIComponent(file.name));const url=URL.createObjectURL(await r.blob());const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}catch(err){onError(err)}};const row=document.createElement('p');row.append(b);content.append(row);}
 let hasChapterOriginal = false;
 if (admin && p.pedido_capitulo_id) {
  const [order] = await allRows('/rest/v1/pedidos_capitulo?select=arquivo,paginas,abnt,revisao&id=eq.' + p.pedido_capitulo_id);
  if (order?.arquivo) {
   hasChapterOriginal = true;
   const extras = [order.abnt && 'Normalização ABNT',order.revisao && 'Correção ortográfica'].filter(Boolean);
   content.append(element('p',order.paginas + ' páginas · ' + (extras.join(' · ') || 'Sem serviços adicionais')));
   const download = element('button','Baixar original da submissão');
   download.onclick = async () => {
    download.disabled = true;
    try {
     const path = order.arquivo.split('/').map(encodeURIComponent).join('/');
     const response = await request('/storage/v1/object/authenticated/originais-coletaneas/' + path);
     const link = element('a','');
     const url = URL.createObjectURL(await response.blob());
     link.href = url;
     link.download = 'Original do capítulo.' + order.arquivo.split('.').at(-1);
     link.click();
     setTimeout(() => URL.revokeObjectURL(url),30000);
    } catch (error) { onError(error); }
    finally { download.disabled = false; }
   };
   content.append(download);
  }
 }
 if (!files.length && !hasChapterOriginal) content.append(element('p','Nenhum arquivo enviado à plataforma para este projeto.'));
 if (admin) content.append(element('h3','Histórico de etapas'),timeline);
 if (historyResult.status === 'rejected') content.append(element('p','Histórico indisponível no momento.'));
 if (!admin) content.append(element('p','Envie o original final em Word ou PDF em até um ano após a contratação. Você também pode anexar a capa. Depois de enviar o original final, entregue o questionário editorial em até dois dias.'));
 if((p.situacao_comercial==='pago'||p.checkout_id||p.pago_centavos>0)&&!admin){
 const pack=p.pacote.match(/Bronze|Prata|Ouro/i)?.[0]?.toLowerCase().replace(/^./,c=>c.toUpperCase());
 if(['Bronze','Prata','Ouro'].includes(pack)){const ficha=element('a','Preencher ficha editorial desta obra');ficha.href='/ficha.html?pacote='+encodeURIComponent(pack)+'&projeto='+encodeURIComponent(p.id);content.append(ficha)}
 }
 const book=p.tipo_projeto!=='capitulo';
 let authorization=null,checked=true;
 if(book){
  try{[authorization]=await allRows('/rest/v1/autorizacoes_original?select=arquivo,autorizado_em,canal&projeto_id=eq.'+p.id)}
  catch{checked=false;content.append(element('p','Não foi possível conferir a versão autorizada. Reabra a obra.'))}
 }
 if(authorization){
  content.append(element('h3','Versão autorizada · '+new Date(authorization.autorizado_em).toLocaleDateString('pt-BR')),
   element('p',authorization.arquivo.slice(37)+' · '+(authorization.canal==='site'?'Site':'WhatsApp')),
   element('p','Envio de novos arquivos pelo autor encerrado. Você ainda pode preencher o questionário e registrar observações.'));
 }else if(book){
  content.append(element('h3','Entrega do livro'),element('p','Anexe todos os materiais antes de autorizar. No WhatsApp, peça expressamente que o arquivo seja salvo na obra. Só considere o envio concluído quando ele aparecer nesta lista.'));
 }
 if(checked&&(!authorization||admin)){
  const upload=element('label',admin?'Anexar material da editora':'Anexar original, capa ou questionário preenchido');
  const input=document.createElement('input');input.type='file';input.multiple=true;
  upload.append(input);content.append(upload);
  if(admin&&book&&!authorization){
   const fromChat=element('input');fromChat.type='checkbox';
   const origin=element('label','Anexar em nome do autor a pedido dele no WhatsApp');origin.prepend(fromChat);content.append(origin);
   fromChat.onchange=()=>input.dataset.chat=fromChat.checked?'sim':'';
  }
  input.onchange=async()=>{
   input.disabled=true;
   try{
    if(input.dataset.chat==='sim'&&!confirm('O autor pediu explicitamente para salvar estes arquivos nesta obra?'))return;
    for(const file of input.files){
     const clean=file.name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]/g,'_');
     const path=p.id+'/'+crypto.randomUUID()+'_'+(input.dataset.chat==='sim'?'WhatsApp_':'')+clean;
     await request('/storage/v1/object/originais-worges/'+path,'POST',file,true,{'Content-Type':file.type||'application/octet-stream'});
    }
    tell(book&&!authorization&&!p.original_final_em?'Arquivos salvos. Confira o livro e autorize a versão final separadamente.':'Arquivos enviados.');
   }catch(err){onError(err)}finally{input.disabled=false;details(p,content).catch(onError)}
  };
 }
 if(book&&checked&&!authorization&&!p.original_final_em&&!isPublished(p)&&p.etapa_editorial!=='finalizada'){
  const choices=files.filter(f=>/^[a-f0-9-]{36}_[a-z0-9._-]+\.(docx?|pdf)$/i.test(f.name));
  const select=element('select','');
  select.add(new Option('Escolha o arquivo final em Word ou PDF',''));
  for(const f of choices)select.add(new Option(f.name.slice(37)+' · '+new Date(f.created_at).toLocaleString('pt-BR'),f.name));
  const label=element('label','Original para produção');label.append(select);
  const confirmButton=element('button',admin?'Registrar autorização do autor via WhatsApp':'Autorizar versão final');
  confirmButton.type='button';confirmButton.disabled=true;
  select.onchange=()=>confirmButton.disabled=!select.value;
  content.append(label,element('p','Depois da autorização, o autor não poderá substituir a obra nem anexar outros arquivos. O questionário em texto continua disponível. O cronograma começa com a versão final autorizada e o pagamento confirmado.'),confirmButton);
  confirmButton.onclick=async()=>{
   if(!select.value||!confirm((admin?'O autor autorizou expressamente pelo WhatsApp a produção deste arquivo?':'Você autoriza a produção deste arquivo?')+'\n\n'+select.selectedOptions[0].text+'\n\nEsta ação bloqueia novos anexos do autor nesta obra.'))return;
   confirmButton.disabled=true;
   try{
    await request('/rest/v1/rpc/autorizar_versao','POST',{projeto:p.id,arquivo_final:select.value,confirmacao:true});
    await loadProjects();
    const current=projects.find(x=>x.id===p.id);
    if(admin&&current)await details(current,content);
    tell('Versão autorizada. Novos anexos do autor estão bloqueados.');
   }catch{tell('Confira a autorização na obra antes de tentar novamente.');await details(p,content)}
  };
 }
 content.append(element('h3','Orientações e informações da obra'));
 if (notesResult.status === 'rejected') content.append(element('p','Orientações indisponíveis no momento.'));
 for(const n of notes){
  const line=element('p',new Date(n.criado_em).toLocaleString('pt-BR')+' · '+n.texto);line.style.whiteSpace='pre-line';content.append(line);
 }
 const form=document.createElement('form'),label=element('label',admin?'Registrar orientação visível ao autor':'Adicionar orientação ou completar o questionário editorial'),area=document.createElement('textarea');area.required=true;area.maxLength=15900;label.append(area);const save=element('button','Registrar orientação');form.append(label,save);content.append(form);
 const assunto=element('select','');assunto.setAttribute('aria-label','Tipo de anotação');
 for(const texto of ['Observação','Questionário editorial','Envio posterior do original',...(admin?['Atendimento pelo WhatsApp']:[])])assunto.add(new Option(texto,texto));
 form.prepend(assunto);
 form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await request('/rest/v1/relato_projeto','POST',{projeto_id:p.id,texto:assunto.value+' · '+area.value.trim()});await details(p,content);tell('Orientação registrada.')}catch(err){onError(err);save.disabled=false}};
}
async function openDesk(){
 const user=await(await request('/auth/v1/user')).json();
 accountId=user.id;
 if(!admin&&sessionStorage.getItem('abrir-formacao')){
  sessionStorage.removeItem('abrir-formacao');history.replaceState(null,'','/gestao.html#formacao');
 }
 const modalidadeEvento = sessionStorage.getItem('worges-evento-login');
 if (!admin && ['individual','dupla','capitulo'].includes(modalidadeEvento)) {
  sessionStorage.removeItem('worges-evento-login');
  location.replace('/meus-eventos.html?modalidade='+modalidadeEvento);
  return;
 }
 const comprar=new URLSearchParams(location.search).get('comprar');if(!admin&&['Bronze','Prata','Ouro'].includes(comprar)){location.replace('/pedido.html?pacote='+comprar);return}
 $('auth').hidden=true;$('desk').hidden=false;
 if (admin && user.app_metadata?.worges_role !== 'admin') {
  $('auth').hidden = false;
  $('desk').hidden = true;
  session = null;
  sessionStorage.removeItem(sessionKey);
  tell('Use uma conta da equipe com acesso administrativo.');
  return;
 }
 if (admin) $('logout').hidden = false;
 if(!admin){
  document.body.classList.add('signed');
  $('heading').textContent='Painel do autor';
  $('account').textContent=user.user_metadata?.full_name||user.email;
  const params=new URLSearchParams(location.search);
  if(params.has('reemissao')){
   history.replaceState(null,'','/gestao.html#certificados');
   try{await certificateAPI({...Object.fromEntries(params),acao:'verificar'})}
   catch{alert('Pagamento em conferência. Aguarde a confirmação antes de tentar novamente.')}
  }
 }
 $('manager').hidden=!admin;if(admin)reset();tell('');await loadProjects();
 if(!admin && new URLSearchParams(location.search).has('orcamento')){
  const pending=JSON.parse(sessionStorage.getItem('worges-orcamento')||'null');
  if(!pending)return;
  const {email,...pedido}=pending;
  if(email!==user.email.toLowerCase()){tell('Entre com o mesmo e-mail informado no orçamento.');return}
  const send=element('button','Enviar orçamento de '+pedido.titulo);
  $('desk').prepend(send);
  send.onclick=async()=>{send.disabled=true;try{await request('/rest/v1/rpc/registrar_orcamento','POST',pedido);sessionStorage.removeItem('worges-orcamento');sessionStorage.removeItem('worges-questionario-'+pedido.modalidade);send.remove();await loadProjects();tell('Orçamento enviado. Abra os arquivos da obra para anexar seu Word, PDF ou proposta de capa.')}catch(err){onError(err);send.disabled=false}};
 }
}

async function googleLogin(){
 const bytes=crypto.getRandomValues(new Uint8Array(48));
 const encode=b=>btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
 const verifier=encode(bytes);
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
 sessionStorage.setItem('worges-verifier',verifier);
 sessionStorage.setItem('worges-retorno',location.search);
 const url=new URL(host+'/auth/v1/authorize');
 url.search=new URLSearchParams({provider:'google',redirect_to:location.origin+'/gestao.html',code_challenge:encode(new Uint8Array(digest)),code_challenge_method:'s256'});
 location.assign(url.href);
}
function offerRecovery(){
 const button=element('button','Esqueci minha senha');button.type='button';
 $('login').append(button);
 button.onclick=()=>{
  sessionStorage.setItem('worges-recovery-email',$('login').elements.email.value.trim());
  location.assign('/recuperar-senha.html'+(admin?'?area=admin':''));
 };
}
async function startDesk(){
 const tema=new URLSearchParams(location.search).get('formacao');
 if(!admin&&tema){sessionStorage.setItem('abrir-formacao','1');sessionStorage.setItem('tema-curso',tema)}
 const modalidadeEvento=new URLSearchParams(location.search).get('evento_modalidade');
 if(!admin&&['individual','dupla','capitulo'].includes(modalidadeEvento)) sessionStorage.setItem('worges-evento-login',modalidadeEvento);
 offerRecovery();
 if (admin && new URLSearchParams(location.search).get('senha') === 'atualizada') {
  tell('Senha atualizada. Entre com seu e-mail e a nova senha.');
 }
 const resend=element('button','Reenviar e-mail de confirmação');resend.type='button';resend.id='reenviarAntigo';resend.hidden=true;$('login').append(resend);
 resend.onclick=async()=>{
  const email=$('login').elements.email;if(!email.reportValidity())return;
  resend.disabled=true;
  try{await request('/auth/v1/resend?redirect_to='+encodeURIComponent(location.origin+'/gestao.html'),'POST',{type:'signup',email:email.value.trim()});tell('Se houver confirmação pendente, confira a caixa de entrada e o spam.')}catch(err){onError(err)}finally{resend.disabled=false}
 };
 const fragment=new URLSearchParams(location.hash.slice(1));
 if(fragment.get('type')==='signup'&&!fragment.has('error')){history.replaceState(null,'',location.pathname+location.search);tell('E-mail confirmado. Entre com seu e-mail e senha.');}
 if(fragment.has('error')||fragment.get('type')==='recovery'){
  sessionStorage.removeItem(sessionKey);
  location.replace('/recuperar-senha.html'+(admin?'?area=admin':'')+location.hash);
  return;
 }
 const code=new URLSearchParams(location.search).get('code');
 if(code){
  const verifier=sessionStorage.getItem('worges-verifier');
  const previous=sessionStorage.getItem('worges-retorno')||'';
  history.replaceState(null,'','/gestao.html');
  if(!verifier)throw Error('Inicie novamente o acesso com Google nesta aba.');
  remember(await(await request('/auth/v1/token?grant_type=pkce','POST',{auth_code:code,code_verifier:verifier})).json());
  sessionStorage.removeItem('worges-verifier');sessionStorage.removeItem('worges-retorno');
  location.replace('/gestao.html'+(previous.startsWith('?')?previous:''));return;
 }
 if(session){
  remember(await(await request('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.refresh_token})).json());
  await openDesk();return;
 }
 if (admin) return;
 const config=await(await request('/auth/v1/settings')).json();
 if(!admin && config.external?.google){
  const google=element('button','Continuar com Google');google.type='button';
  google.onclick=()=>googleLogin().catch(onError);$('auth').prepend(google);
 }
}
startDesk().catch(onError);
})();
