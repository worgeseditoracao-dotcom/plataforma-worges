import {createClient} from 'npm:@supabase/supabase-js@2';
const host = Deno.env.get('SUPABASE_URL')!;
const db = createClient(host, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const handle = 'worges_2723bank';
const site = 'https://plataforma-worges.vercel.app';
const headers = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type,apikey','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply = (data:unknown, status=200) => Response.json(data,{headers,status});
const uuid = (value:unknown) => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const isOpen = (value:string|null) => value && Date.parse(value) > Date.now();
const clean = (value:unknown) => typeof value === 'string' ? value.trim() : '';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const axes = ['Neurodesenvolvimento e aprendizagem','Saúde mental e cognição','Neurologia clínica e neurociências translacionais','Neuroreabilitação e cuidado interprofissional','Neurociências básicas e métodos de pesquisa'];
const collections = ['A definir com a equipe','Perspectivas em Pesquisa: Saúde e Ciências Biológicas','Perspectivas em Pesquisa: Educação'];

async function provider(path:string, payload:unknown) {
 const key = Deno.env.get('INFINITEPAY_API_KEY');
 const result = await fetch('https://api.checkout.infinitepay.io/'+path,{
  method:'POST',headers:{'Content-Type':'application/json',...(key?{'X-Api-Key':key}:{})},
  body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)
 });
 if (!result.ok) throw Error('InfinitePay');
 return result.json();
}

async function paymentCheck(body:Record<string,unknown>, owner?:string) {
 const transaction = clean(body.transaction_nsu);
 const invoice = clean(body.invoice_slug ?? body.slug);
 if (!uuid(body.order_nsu) || !transaction || transaction.length > 200 || !invoice || invoice.length > 200) return reply({error:'Referência inválida.'},400);
 const {data:order,error} = await db.from('eventos_pedidos').select('*').eq('id',body.order_nsu).maybeSingle();
 if (error) throw error;
 if (!order || (owner && order.titular !== owner)) return reply({error:'Pedido não encontrado.'},404);
 if (order.transacao) return order.transacao === transaction ? reply({success:true}) : reply({error:'Pedido conciliado com outra transação.'},409);
 const check = await provider('payment_check',{handle,order_nsu:order.id,transaction_nsu:transaction,slug:invoice});
 if (check.success !== true || check.paid !== true || check.amount !== order.valor) return reply({error:'Pagamento ainda não confirmado.'},409);
 const {error:save} = await db.from('eventos_pedidos').update({transacao:transaction,pago_em:new Date().toISOString()}).eq('id',order.id).is('transacao',null);
 if (save) throw save;
 return reply({success:true});
}

async function upload(folder:string, file:FormDataEntryValue|null, tag:string, pdfOnly=false) {
 if (!(file instanceof File) || !file.size || file.size > 10485760) throw new TypeError('Envie um arquivo de até 10 MB.');
 const ext = file.name.toLowerCase().split('.').pop();
 const bytes = new Uint8Array(await file.arrayBuffer());
 const pdf = ext==='pdf' && new TextDecoder().decode(bytes.slice(0,5))==='%PDF-';
 const word = !pdfOnly && ext==='docx' && bytes[0]===80 && bytes[1]===75 && bytes[2]===3 && bytes[3]===4;
 if (!pdf && !word) throw new TypeError(pdfOnly?'Envie um PDF.':'Envie um PDF ou DOCX válido.');
 const path = folder + '/' + tag + '-' + crypto.randomUUID() + '.' + ext;
 const {error} = await db.storage.from('eventos-trabalhos').upload(path,bytes,{contentType:pdf?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
 if (error) throw error;
 return path;
}

async function attachToOrder(form:FormData, order:{id:string,titular:string,produto:string}, before:boolean) {
 const value = (name:string) => clean(form.get(name));
 const titulo=value('titulo'), autores=value('autores'), eixo=value('eixo'), modalidade=value('modalidade');
 const coletanea=value('coletanea');
 if (!titulo || titulo.length>240 || !autores || autores.length>500 || !axes.includes(eixo) ||
     !['simples','expandido','completo'].includes(modalidade) ||
     (order.produto==='capitulo' && modalidade!=='completo') ||
     (modalidade==='completo' && !collections.includes(coletanea)) || value('termos')!=='on') {
  throw new TypeError('Revise os dados do trabalho e o aceite.');
 }
 const uploaded:string[]=[];
 try {
  const folder=order.titular+'/'+order.id;
  uploaded.push(await upload(folder,form.get('arquivo'),'trabalho'));
  if (modalidade==='expandido') uploaded.push(await upload(folder,form.get('identificado'),'identificado'));
  const {data,error}=await db.rpc('evento_anexar_trabalho',{
   pedido_id:order.id,pessoa:order.titular,antes_do_pagamento:before,
   dados:{titulo,autores,eixo,modalidade,coletanea:modalidade==='completo'?coletanea:null,
     arquivo:uploaded[0],identificado:uploaded[1]??null}
  });
  if (error) throw error;
  if (!data) throw new TypeError('Este pedido já recebeu um trabalho ou o prazo de envio terminou.');
 } catch(error) {
  if(uploaded.length) await db.storage.from('eventos-trabalhos').remove(uploaded);
  throw error;
 }
}

Deno.serve(async req => {
 if (req.method==='OPTIONS') return new Response(null,{headers});
 if (req.method!=='POST') return reply({error:'Use POST.'},405);
 try {
  if (new URL(req.url).searchParams.has('webhook')) return await paymentCheck(await req.json());
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return reply({error:'Entre na Área do Autor.'},401);
  const {data:{user}} = await db.auth.getUser(token);
  if (!user?.email || !user.email_confirmed_at) return reply({error:'Entre com uma conta de e-mail confirmado.'},401);
  if (Number(req.headers.get('content-length')) > 22000000) return reply({error:'O limite é de 10 MB por arquivo.'},413);
  const form = req.headers.get('content-type')?.startsWith('multipart/form-data') ? await req.formData() : null;
  const body = form ? Object.fromEntries(form) : await req.json();
  if (body.acao==='verificar') return await paymentCheck(body,user.id);
  const slug = clean(body.evento);
  const {data:event,error} = await db.from('eventos_worges').select('*').eq('slug',slug).maybeSingle();
  if (error) throw error;
  if (!event) return reply({error:'Evento não encontrado.'},404);

  if (body.acao==='entrega') {
   if (!form || !uuid(body.id)) return reply({error:'Selecione um pedido válido.'},400);
   const {data:order,error:orderError}=await db.from('eventos_pedidos').select('id,titular,produto,submissao,pago_em')
    .eq('id',body.id).eq('evento',slug).eq('titular',user.id).maybeSingle();
   if (orderError) throw orderError;
   if (!order?.pago_em || order.submissao || Date.now()>Date.parse(order.pago_em)+864000000) {
    return reply({error:'O envio exige um pedido pago, sem trabalho vinculado e dentro do prazo de 10 dias.'},409);
   }
   await attachToOrder(form,order,false);
   return reply({success:true});
  }

  if (body.acao==='submeter' || body.acao==='banner') {
   if (body.acao==='banner'&&!isOpen(event.banner_ate)) return reply({error:'O prazo de envio de e-banner está fechado.'},409);
   if (!form || !uuid(body.id)) return reply({error:'Envio inválido.'},400);
   const {data:orders,error:ordersError} = await db.from('eventos_pedidos').select('id,pago_em,titular,produto').eq('evento',slug)
    .not('pago_em','is',null).in('produto',['individual','dupla']).or('titular.eq.'+user.id+',parceiro_email.eq.'+JSON.stringify(user.email.toLowerCase()));
   if (ordersError) throw ordersError;
   if (!orders?.length) return reply({error:'A submissão requer inscrição confirmada.'},403);
   const companion=orders.some(p=>p.produto==='dupla'&&p.titular!==user.id&&Date.now()<=Date.parse(p.pago_em)+864000000);
   if (body.acao==='submeter'&&!isOpen(event.submissoes_ate)&&!companion) return reply({error:'Submissões gerais fechadas. Para anexar a um pedido pago, use o botão do pedido.'},409);
   const {data:existing,error:lookup} = await db.from('eventos_trabalhos').select('*').eq('id',body.id).eq('evento',slug).eq('titular',user.id).maybeSingle();
   if (lookup) throw lookup;
   if (body.acao==='banner') {
    if (existing?.status!=='aprovado' || existing.modalidade==='completo') return reply({error:'O envio do e-banner requer um resumo aprovado.'},409);
    if (existing.banner) return reply({error:'Este trabalho já recebeu um e-banner.'},409);
    const path = await upload(user.id+'/'+body.id,form.get('arquivo'),'banner',true);
    const {data:saved,error:save} = await db.from('eventos_trabalhos').update({banner:path}).eq('id',body.id).is('banner',null).eq('status','aprovado').select('id');
    if (save || !saved?.length) { await db.storage.from('eventos-trabalhos').remove([path]); return reply({error:'Não foi possível registrar o e-banner.'},409); }
    return reply({success:true});
   }
   const titulo = clean(body.titulo), autores = clean(body.autores), eixo = clean(body.eixo), modalidade = clean(body.modalidade), coletanea = clean(body.coletanea);
   if (!titulo || titulo.length>240 || !autores || autores.length>500 || !axes.includes(eixo) || !['simples','expandido','completo'].includes(modalidade) ||
       (modalidade==='completo' && !collections.includes(coletanea)) || body.termos!=='on') return reply({error:'Revise os dados do trabalho e o aceite.'},400);
   if (existing && existing.status!=='ajustes') return reply({error:'O trabalho já foi submetido.'},409);
   const folder = user.id+'/'+body.id;
   const uploaded:string[] = [];
   try {
    uploaded.push(await upload(folder,form.get('arquivo'),'trabalho'));
    if (modalidade==='expandido') uploaded.push(await upload(folder,form.get('identificado'),'identificado'));
    const data = {titulo,autores,eixo,modalidade,coletanea:modalidade==='completo'?coletanea:null,arquivo:uploaded[0],identificado:uploaded[1]??null};
    if (existing && existing.modalidade!==modalidade) throw new TypeError('Mantenha a modalidade do trabalho.');
    const result = existing
     ? await db.from('eventos_trabalhos').update({...data,status:'recebido'}).eq('id',body.id).eq('status','ajustes').select('id')
     : await db.from('eventos_trabalhos').insert({...data,id:body.id,evento:slug,titular:user.id}).select('id');
    if (result.error || !result.data?.length) throw Error('submission');
   } catch (e) {
    if (uploaded.length) await db.storage.from('eventos-trabalhos').remove(uploaded);
    throw e;
   }
   return reply({success:true});
  }

  const product = clean(body.produto);
  if (!['individual','dupla','capitulo'].includes(product) || !['cotacao','checkout'].includes(body.acao)) return reply({error:'Pedido inválido.'},400);
  const doi = product==='capitulo' && (body.doi===true || body.doi==='on');
  const amount = product==='individual'?event.inscricao_centavos:product==='dupla'?event.dupla_centavos:event.capitulo_centavos+(doi?event.doi_centavos:0);
  const coupon = clean(body.cupom).toUpperCase();
  if (coupon && !/^[A-Z0-9-]{2,24}$/.test(coupon)) return reply({error:'Cupom inválido.'},400);
  let total = amount;
  if (coupon) {
   const {data:offer,error:discountError} = await db.from('eventos_cupons').select('percentual').eq('evento',slug).eq('codigo',coupon).gt('valido_ate',new Date().toISOString()).maybeSingle();
   if (discountError) throw discountError;
   if (!offer) return reply({error:'Cupom inválido ou vencido.'},400);
   total = Math.round(amount*(100-offer.percentual)/100);
  }
  if (body.acao==='cotacao') return reply({total});
  if (!isOpen(product==='capitulo'?event.publicacao_ate:event.inscricoes_ate)) return reply({error:'O pagamento desta modalidade ainda não está aberto.'},409);
  const nome = clean(body.nome), partnerName = clean(body.parceiro_nome), partnerEmail = clean(body.parceiro_email).toLowerCase();
  if (!uuid(body.id) || !nome || nome.length>160 || total<100 ||
      (product==='dupla' && (!partnerName || partnerName.length>160 || partnerEmail.length>254 || !emailPattern.test(partnerEmail) || partnerEmail===user.email.toLowerCase()))) {
   return reply({error:'Preencha os dados de cada participante.'},400);
  }
  const work = (product==='capitulo' && clean(body.submissao)) || null;
  const attach = body.envio==='agora';
  if (attach && !form) return reply({error:'Anexe o trabalho antes de continuar.'},400);
  if (product==='capitulo' && !work && body.aceite_publicacao!=='on') return reply({error:'Confirme as condições de publicação.'},400);
  if (work) {
   if (!uuid(work)) return reply({error:'Selecione um trabalho completo aprovado.'},400);
   const {data:approved,error:review} = await db.from('eventos_trabalhos').select('id').eq('id',work).eq('evento',slug).eq('titular',user.id).eq('modalidade','completo').eq('status','aprovado').maybeSingle();
   if (review) throw review;
   if (!approved) return reply({error:'A publicação requer aprovação editorial.'},409);
   const {data:paid,error:prior} = await db.from('eventos_pedidos').select('id,link,pago_em').eq('submissao',work).maybeSingle();
   if (prior) throw prior;
   if (paid?.pago_em) return reply({error:'Esta publicação já foi paga.'},409);
   if (paid?.link) return reply({error:'Já existe um pedido para este trabalho. Retome-o na lista de pagamentos.'},409);
   if (paid && paid.id!==body.id) return reply({error:'Já existe um pedido para este trabalho. Consulte a equipe editorial.'},409);
  }
  const order = {id:body.id,evento:slug,titular:user.id,produto:product,nome,parceiro_nome:product==='dupla'?partnerName:null,parceiro_email:product==='dupla'?partnerEmail:null,submissao:work,doi,cupom:coupon||null,valor:total};
  const {error:insert} = await db.from('eventos_pedidos').upsert(order,{onConflict:'id',ignoreDuplicates:true});
  if (insert) throw insert;
  const {data:saved,error:lookup} = await db.from('eventos_pedidos').select('*').eq('id',order.id).single();
  if (lookup || !saved) throw Error('order');
  if (saved.pago_em || Object.entries(order).some(([field,value])=>(field!=='submissao' || work) && saved[field]!==value)) return reply({error:'Inicie um novo pedido.'},409);
  if (attach && form && !saved.submissao) await attachToOrder(form,saved,true);
  if (saved.link) return reply({url:saved.link});
  const labels:Record<string,string> = {individual:'Inscrição individual',dupla:'Inscrição em dupla',capitulo:doi?'Capítulo com ISBN e DOI':'Capítulo com ISBN'};
  const link = await provider('links',{handle,order_nsu:order.id,customer:{email:user.email,name:nome},
   items:[{description:'Worges · '+labels[product],quantity:1,price:total}],
   redirect_url:site+'/meus-eventos.html?evento='+encodeURIComponent(slug),webhook_url:host+'/functions/v1/eventos-checkout?webhook=1'});
  const url = new URL(link.url);
  if (url.protocol!=='https:' || !/(^|\.)infinitepay\.io$/.test(url.hostname)) throw Error('checkout');
  const {error:save} = await db.from('eventos_pedidos').update({link:url.href}).eq('id',order.id);
  if (save) throw save;
  return reply({url:url.href});
 } catch (error) {
  return error instanceof TypeError ? reply({error:error.message},400) : reply({error:'Não foi possível concluir. Tente novamente.'},503);
 }
});
