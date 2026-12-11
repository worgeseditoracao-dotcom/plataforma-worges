import {PDFDocument,StandardFonts,rgb} from 'npm:pdf-lib@1.17.1';
import QRCode from 'npm:qrcode@1.5.4';
const navy=rgb(.056,.16,.23),gold=rgb(.83,.5,.025),gray=rgb(.32,.35,.37),white=rgb(1,1,1);
const today=()=>new Date().toLocaleDateString('pt-BR',{dateStyle:'long',timeZone:'America/Belem'});
async function setup(){
 const pdf=await PDFDocument.create();
 pdf.setAuthor('Worges Editoração');
 const [normal,bold,serif,title]=await Promise.all(['Helvetica','HelveticaBold','TimesRoman','TimesRomanBold'].map(k=>pdf.embedFont(StandardFonts[k])));
 function render(page){
  const W=page.getWidth(),H=page.getHeight();
  function box(x,y,w,h,color,borderColor,borderWidth=1){
   page.drawRectangle({x,y:H-y-h,width:w,height:h,color,borderColor,borderWidth});
  }
  function write(text,top,size,font=normal,color=navy,x=W/2,align='center',limit=W-100,leading=1.25){
   const clean=String(text).normalize('NFC').replace(/\s+/g,' ').trim();
   const rows=[];let row='';
   for(const word of clean.split(' ')){
    if(font.widthOfTextAtSize(row+' '+word,size)>limit&&row){rows.push(row);row=''}
    if(font.widthOfTextAtSize(word,size)>limit)throw Error('layout');
    row+=(row?' ':'')+word;
   }
   if(row)rows.push(row);
   for(const text of rows){
    const width=font.widthOfTextAtSize(text,size);
    page.drawText(text,{x:x-(align==='center'?width/2:align==='right'?width:0),y:H-top-size,font,size,color});
    top+=size*leading;
   }
   return top;
  }
  return {box,write};
 }
 return {pdf,normal,bold,serif,title,render};
}
export async function quote(d){
 const {pdf,normal,bold,render}=await setup();
 pdf.setTitle('Orçamento editorial e termo de publicação');
 const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const total=Math.round(Number(d.total)*100),base=Math.round(Number(d.base)*100);
 if(!Number.isSafeInteger(total)||total<0||!d.total||!d.prazo||!d.servicos||!d.obra||!d.nome||!d.pacote||!d.pagamento||!Number.isSafeInteger(base)||base<0||(base&&base<total))throw Error('layout');
 const discount=base>total?'Preço de referência de '+money(base)+' com desconto de '+money(base-total)+' ('+Number(((base-total)*100/base).toFixed(2)).toLocaleString('pt-BR')+'%). ':'';
 const price=discount+d.pagamento;
 const term=d.prazo+' A contagem fica pausada durante a análise dos materiais pela pessoa contratante.';
 for(let n=1;n<=2;n++){
  const page=pdf.addPage([595,842]),{box,write}=render(page);
  const left=(t,y,s=10,f=normal,c=navy)=>write(t,y,s,f,c,48,'left',499,1.32);
  left('Proposta editorial  ·  '+today(),798,8,normal,gray);
  write(n+' / 2',798,8,normal,gray,547,'right');
  if(n===1){
   write('WORGES EDITORAÇÃO',24,24,bold);
   let y=write('ORÇAMENTO EDITORIAL  •  '+d.pacote.toUpperCase(),63,11,bold,gold)+20;
   for(const [label,val] of [['Contato',d.nome+(d.telefone?'  ·  '+d.telefone:'')],['Obra',d.obra],['E-mail',d.email||'Não informado']]){
    const bottom=write(val,y+9,9,normal,navy,181,'left',357)+10;
    box(48,y,125,bottom-y,rgb(.95,.95,.94),gray,.4);box(173,y,374,bottom-y,undefined,gray,.4);
    write(label,y+9,9,bold,navy,56,'left');y=bottom;
   }
   y=left('SERVIÇOS INCLUÍDOS',y+23,11,bold)+9;
   for(const item of d.servicos.split('\n').filter(t=>t.trim()))y=left('•  '+item,y)+5;
   if(d.organizacao)y=left(d.organizacao,left('ORGANIZAÇÃO DA OBRA',y+9,11,bold)+6,9);
   y=left('INVESTIMENTO TOTAL',y+16,11,bold)+8;
   y=left(money(total),y,26,bold,gold)+9;
   y=left(price,y)+10;
   if(left(term,y)>784)throw Error('layout');
  }else{
   let y=write('TERMO DE PUBLICAÇÃO  •  '+d.pacote.toUpperCase()+'  •  PROPOSTA',56,11,bold,gold)+27;
   const terms=[
    d.organizacao?'A pessoa contratante declara possuir as autorizações necessárias dos organizadores e autores para editar a coletânea. A atribuição dos capítulos seguirá os créditos do original conferido.':'A pessoa contratante declara possuir as autorizações necessárias para editar a obra e confirma os créditos de autoria do original.',
    'Os direitos autorais e patrimoniais permanecem com seus respectivos titulares. A contratação dos serviços editoriais não transfere titularidade, exclusividade ou percentual à Worges.',
    term,
    'A capa, o miolo e os dados editoriais contratados serão submetidos à aprovação da pessoa contratante. Alterações substanciais posteriores à aprovação poderão ser cobradas separadamente, mediante orçamento e aceite.',
    d.pacote+' abrange os itens da página 1 por '+money(total)+'. '+price,
    'Os registros contratados serão preparados com os dados conferidos da obra. '+(/ficha catalográfica/i.test(d.servicos)?'A Worges prepara a ficha catalográfica. A contratação da ficha junto à CBL não está incluída. ':'')+'Retificações posteriores poderão gerar custos adicionais, sujeitos a orçamento.',
    'A pessoa contratante confere os materiais antes da finalização. Os arquivos serão entregues nos formatos descritos na página 1. Os autores respondem pelo conteúdo de seus textos.',
    'A Worges Editoração utiliza ferramentas de inteligência artificial como apoio nos serviços editoriais, com análise, revisão e validação humana, respeitando a confidencialidade, a proteção de dados e a responsabilidade técnica.',
    'Serviços adicionais não previstos na página 1 dependem de orçamento separado e aprovação prévia.',
    'Qualquer publicação ou divulgação da obra no site ou Instagram da Worges Editoração, inclusive capa, trechos, imagens e materiais promocionais, dependerá de aprovação prévia e expressa do autor, por escrito, inclusive por e-mail ou mensagem. A aprovação da edição ou a assinatura deste termo não substitui essa autorização de divulgação.'
   ];
   terms.forEach((t,i)=>{y=left((i+1)+'. '+t,y,9.6)+11});
   if(y>685)throw Error('layout');
   y=left('Nome completo da pessoa contratante: ___________________________________',y+18,10,bold);
   left('Assinatura da pessoa contratante',y+9,9);
   box(48,y+48,315,1,navy);write('____ / ____ / ________',y+36,9,normal,navy,468);
  }
 }
 return pdf.save();
}
const logo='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';
export async function certificate(c,d,chapter){
 const {pdf,normal,bold,serif,title,render}=await setup();
 const page=pdf.addPage([842,595]),{box,write}=render(page);
 pdf.setTitle('Certificado de publicação de '+(chapter?'capítulo':'livro'));
 box(0,0,842,595,rgb(.984,.972,.94));
 for(const [m,col,w] of [[15,navy,1.6],[24,gold,4],[32,navy,.8]])box(m,m,842-2*m,595-2*m,undefined,col,w);
 for(const x of [39,803])for(const y of [39,556])write('•',y-11,18,bold,navy,x);
 box(53,45,736,56,navy);
 page.drawImage(await pdf.embedPng(logo),{x:75,y:501,width:106,height:42});
 write('Publicação científica e acadêmica',67,10,bold,gold,203,'left');
 const isbn=d.isbn||(!chapter&&c.isbn)||'';
 const doi=d.doi||(!chapter&&c.doi)||'';
 const edition=d.edicao||(!chapter&&c.data?String(c.data).slice(0,4):'');
 if(isbn&&write('ISBN '+isbn,55,10,bold,white,772,'right',340)>81)throw Error('layout');
 if(edition&&write(edition,80,10,normal,white,772,'right',340)>95)throw Error('layout');
 write('CERTIFICADO',105,35,title);
 write('DE PUBLICAÇÃO DE '+(chapter?'CAPÍTULO':'LIVRO'),147,12,bold,gold);
 box(295,171,252,1,gold);
 write('A Worges Editoração certifica, para fins de comprovação acadêmica, que',181,14,serif);
 let y=write(d.autoria||c.autor,201,21,title)+4;
 y=write(d.credito||('participou da autoria '+(chapter?'do capítulo'+(d.numero?' '+d.numero:''):'do livro')+' intitulado'),y,14,serif)+10;
 y=write(d.titulo||c.titulo,y,18,title,navy,421,'center',724)+9;
 if(chapter&&d.coletanea){
  y=write('integrante da coletânea',y,13,serif)+4;
  y=write(d.coletanea,y,17,title)+6;
 }
 y=write(['Worges Editoração, Belém, Pará',edition,chapter&&d.paginas?'páginas '+d.paginas:''].filter(Boolean).join('  ·  '),y,11);
 if(y>(doi?410:461))throw Error('layout');
 if(doi){
  box(211,417,420,43,rgb(.96,.93,.87),gold,.8);
  write('IDENTIFICADOR DO '+(chapter?'CAPÍTULO':'LIVRO')+' (DOI)',423,9,bold);
  if(write(doi,436,11,normal,navy,421,'center',400)>459)throw Error('layout');
 }
 write('Doc ID: '+c.codigo,469,8,bold);
 write('Belém, PA, '+today(),493,14,title);
 write('Data de emissão',512,8,normal,gray);
 box(81,522,155,1,gold);
 write('Pryscila Rosy Borges de Souza',527,9,bold,navy,159);
 write('Produtora Editorial',540,8,normal,navy,159);
 write('CNPJ 40.047.400/0001-77  |  (93) 98131-8012',532,8,normal,gray);
 write('Av. Augusto Montenegro, 4120, Parque Verde, Belém, PA, CEP 66635-110',545,8,normal,gray);
 const url=doi?'https://doi.org/'+doi:!chapter&&c.catalogo?'https://plataforma-worges.vercel.app/'+(c.kind==='coletanea'?'capitulos':'catalogo')+'?obra='+encodeURIComponent(c.catalogo):null;
 if(url){
  page.drawImage(await pdf.embedPng(await QRCode.toDataURL(url)),{x:672,y:57,width:67,height:67});
  write(doi?'CONSULTAR DOI':'CONSULTAR OBRA',542,8,bold,navy,705);
 }
 return pdf.save();
}
