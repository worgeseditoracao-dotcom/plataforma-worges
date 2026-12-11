const entregas={"Bronze": ["Diagramação digital — organização do texto e das páginas no PDF do e-book.", "Duas propostas de capa para escolha.", "ISBN digital para identificar a edição do e-book.", "Ficha catalográfica com os dados bibliográficos da obra.", "Conselho editorial."], "Prata": ["Diagramação do e-book e preparação do PDF para impressão.", "Duas propostas de capa e capa física com orelhas.", "ISBN para as edições digital e física.", "Ficha catalográfica e conselho editorial.", "QR Code e código de barras para a edição física."], "Ouro": ["Todos os itens do Prata, incluindo os arquivos para impressão.", "Revisão ortográfica e gramatical do texto.", "E-book para Amazon Kindle em EPUB refluível: o texto se adapta à tela e ao tamanho de letra escolhido pelo leitor.", "O serviço Kindle inclui a versão digital. A adaptação específica para o livro impresso na Amazon KDP é opcional e custa R$ 49,90 por obra."]};
const pack=new URLSearchParams(location.search).get('pacote');
const rates={Bronze:30900,Prata:33990,Ouro:49990};
const el=id=>document.getElementById(id);
const dinheiro=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
if(Object.hasOwn(rates,pack)){
 el('title').textContent='Pacote '+pack;
 for(const item of entregas[pack]){const li=document.createElement('li');li.textContent=item;el('itens').append(li)}
 const key='compra-worges-'+pack;
 const saved=JSON.parse(sessionStorage.getItem(key)||'{}');
 const ouro=pack==='Ouro';
 el('adicionais').querySelector('p').textContent=(ouro?'O e-book Kindle em EPUB já faz parte do Ouro. ':'')+'Todos os adicionais são opcionais e realizados com auxílio de IA e supervisão humana.';
 const sectionDoi=document.createElement('section');
 sectionDoi.className='entregas';
 sectionDoi.innerHTML=`<h2>Registro DOI via Crossref</h2><p>Escolha um registro para a obra completa, registros individuais para os capítulos ou ambos.</p>
 <fieldset><legend>DOI do livro</legend><label><input type="checkbox" id="doi" style="width:auto"> Registrar a obra completa · R$ 40,00</label><p>Até 10 autores incluídos. A partir do 11º, some R$ 9,90 por autor excedente.</p><label id="grupoAutores" hidden>Autores no registro do livro<input type="number" min="1" step="1" id="autoresLivro"></label></fieldset>
 <fieldset><legend>DOI por capítulo</legend><label><input type="checkbox" id="doiCap" style="width:auto"> Registrar capítulos · R$ 22,90 cada</label><p>Cada capítulo inclui até 10 autores. O excedente custa R$ 9,90 por autor naquele capítulo.</p>
 <div id="grupoCap" hidden><label>Quantidade de capítulos que receberão DOI<input type="number" min="1" step="1" id="capitulos"></label><details><summary>Algum capítulo tem mais de 10 autores?</summary><p>Indique apenas os capítulos com excedente e o número total de autores em cada um.</p><div id="excedentes"></div><button type="button" id="maisCap">Adicionar capítulo com excedente</button></details></div></fieldset>`;
 el('extras').before(sectionDoi);
 el('doi').checked=Boolean(saved.doi);el('doiCap').checked=Boolean(saved.doiCap);
 el('autoresLivro').value=saved.autoresLivro||1;el('capitulos').value=saved.capitulos||1;
 function linhaCap(numero='',autores=11){
  const row=document.createElement('div');
  row.innerHTML='<label>Número do capítulo<input type="number" min="1" step="1"></label><label>Total de autores neste capítulo<input type="number" min="11" step="1"></label><button type="button">Remover</button>';
  const [n,a]=row.querySelectorAll('input');n.value=numero;a.value=autores;
  row.querySelector('button').onclick=()=>{row.remove();atualizar()};
  el('excedentes').append(row);
 }
 for(const pair of saved.excedentes||[])linhaCap(...pair);
 el('maisCap').onclick=()=>{linhaCap();atualizar()};
 sectionDoi.addEventListener('input',()=>atualizar());
 const extras=[
  ['abnt','Normalização ABNT',12990,'Padronização da apresentação do texto, das citações e das referências.'],
  ['revisao','Revisão ortográfica e gramatical',ouro?0:12000,'Correção de ortografia, pontuação e concordância.'],
  ['copidesque','Copidesque',18990,'Preparação de texto com ajustes de clareza, fluidez e coerência. Valor único por obra.']
 ];
 for(const [id,nome,valor,descricao] of extras){
  if(valor===0)continue;
  const label=document.createElement('label'),box=document.createElement('input');
  box.type='checkbox';box.id=id;box.style.width='auto';box.style.marginRight='8px';
  box.checked=valor===0||Boolean(saved[id]);box.disabled=valor===0;
  label.append(box,nome+' · '+(valor?dinheiro(valor):'Incluído no Ouro'));
  const note=document.createElement('p');note.textContent=descricao;el('extras').append(label,note);
 }
 const formatos=ouro?[['0','E-book Kindle incluído',0],['4990','E-book incluído + adaptação para impresso',4990]]:
 [['0','Não quero arquivos para Amazon',0],['ebook','Somente e-book Kindle',9990],['fisico','Somente arquivo para livro físico',9990],['ambos','E-book + arquivo físico (economia de R$ 39,90)',15990]];
 for(const [id,nome,valor] of formatos)el('kdp').add(new Option(nome+(valor?' · '+dinheiro(valor):''),id));
 el('faixa').value=saved.faixa==='300'?'300':'150';el('kdp').value=formatos.some(f=>f[0]===saved.kdp)?saved.kdp:'0';
 let validoAgora=false;
 function atualizar(){
  const paginas=el('faixa').value==='300'?2990:0;
  const formato=formatos.find(f=>f[0]===el('kdp').value);
  const selecao={faixa:el('faixa').value,kdp:formato[0]};
  const linhas=['Pacote com 40% de desconto: '+dinheiro(rates[pack]),'Acréscimo por páginas: '+dinheiro(paginas)];
  let total=rates[pack]+paginas+formato[2];
  el('grupoAutores').hidden=!el('doi').checked;el('grupoCap').hidden=!el('doiCap').checked;
  const autores=Number(el('autoresLivro').value),caps=Number(el('capitulos').value);
  const excedentes=Array.from(el('excedentes').children,row=>Array.from(row.querySelectorAll('input'),i=>Number(i.value)));
  Object.assign(selecao,{doi:el('doi').checked,doiCap:el('doiCap').checked,autoresLivro:autores,capitulos:caps,excedentes});
  const inteiro=n=>Number.isSafeInteger(n)&&n>=1;
  const ids=new Set();let valido=true;
  if(selecao.doi){
   valido=inteiro(autores);const extra=Math.max(0,autores-10)*990;
   linhas.push('DOI do livro: '+dinheiro(4000));if(extra)linhas.push('Autores excedentes do livro: '+dinheiro(extra));total+=4000+extra;
  }
  if(selecao.doiCap){
   valido=valido&&inteiro(caps);linhas.push(caps+' DOI(s) de capítulos: '+dinheiro(caps*2290));total+=caps*2290;
   for(const [n,a] of excedentes){
    if(!inteiro(n)||n>caps||ids.has(n)||!inteiro(a)||a<11)valido=false;
    ids.add(n);const extra=(a-10)*990;linhas.push('Capítulo '+n+' · '+(a-10)+' autor(es) excedente(s): '+dinheiro(extra));total+=extra;
   }
  }
  validoAgora=valido;if(el('conversar'))el('conversar').disabled=!valido;
  if(!valido){el('memoria').textContent='Confira as quantidades. Informe capítulos distintos dentro da quantidade selecionada e pelo menos 11 autores em cada capítulo com excedente.';return}
  for(const [id,nome,valor] of extras){if(!valor)continue;selecao[id]=el(id).checked;if(selecao[id]&&valor){linhas.push(nome+': '+dinheiro(valor));total+=valor}}
  if(formato[2])linhas.push(formato[1]+': '+dinheiro(formato[2]));
  el('memoria').textContent=[...linhas,'Total: '+dinheiro(total)].join('\n');
  sessionStorage.setItem(key,JSON.stringify(selecao));
 }
 atualizar();el('faixa').onchange=el('adicionais').onchange=atualizar;
 const lead=document.createElement('section');lead.className='entregas';
 lead.innerHTML='<h2>Fechar pelo WhatsApp</h2><p>Leve a simulação para a equipe da Worges. Confirme o orçamento e solicite o link da InfinitePay na conversa. O envio da mensagem não gera cobrança.</p><label>Quando pretende enviar o livro?<select id="quando"><option>Vou enviar depois</option><option>Já tenho o original final</option></select></label><label>Previsão de envio (opcional)<input type="date" id="previsao"></label><p>Envie os arquivos pelo site ou peça expressamente que o atendimento salve cada arquivo do WhatsApp. Confira os anexos no painel antes de autorizar a versão final. Depois disso, novos anexos do autor ficam bloqueados. O pagamento reserva o pacote. O cronograma de produção começa com o original final em Word ou PDF e o pagamento confirmado. Informe à equipe o mesmo e-mail da sua conta. Nunca envie senhas ou códigos pelo WhatsApp.</p><button type="button" id="conversar" style="background:#10604f;color:white">Continuar pelo WhatsApp ↗</button>';
 el('comprar').before(lead);
 el('quando').onchange=()=>el('previsao').parentElement.hidden=el('quando').selectedIndex===1;
 el('conversar').onclick=()=>{
  if(!validoAgora){el('memoria').scrollIntoView();return}
  const quando=el('quando').value+(el('quando').selectedIndex===0&&el('previsao').value?' · previsão '+el('previsao').value.split('-').reverse().join('/'):'');
  const texto=['Olá, Worges! Quero contratar o pacote '+pack+'.',quando,el('faixa').selectedOptions[0].textContent,el('memoria').textContent,'Podem conferir esta simulação e me passar as condições de pagamento?'].join('\n');
  location.assign('https://wa.me/5593981318012?text='+encodeURIComponent(texto));
 };
 if(sessionStorage.getItem('worges-login')){
  el('comprar').textContent='Acessar minhas obras';el('comprar').onclick=()=>location.assign('/gestao.html#livros');
 }else{
  el('comprar').textContent='Entrar ou criar conta';el('comprar').onclick=()=>location.assign('/gestao.html?area=cliente&comprar='+encodeURIComponent(pack));
 }
}else{el('comprar').disabled=true;el('title').textContent='Selecione um pacote na página de publicação.'}
