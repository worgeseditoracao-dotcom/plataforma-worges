import {createClient} from 'npm:@supabase/supabase-js@2';
const host = Deno.env.get('SUPABASE_URL')!;
const db = createClient(host, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const handle = 'worges_2723bank';
const site = 'https://plataforma-worges.vercel.app';
const headers = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type,apikey','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply = (data:unknown, status=200) => Response.json(data,{headers,status});
const uuid = (value:unknown) => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const clean = (value:unknown) => typeof value === 'string' ? value.trim() : '';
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
 const {data:order,error} = await db.from('reemissoes_worges').select('*').eq('id',body.order_nsu).maybeSingle();
 if (error) throw error;
 if (!order || (owner && order.titular !== owner)) return reply({error:'Pedido não encontrado.'},404);
 if (order.transacao) return order.transacao === transaction ? reply({success:true}) : reply({error:'Pedido conciliado com outra transação.'},409);
 const check = await provider('payment_check',{handle,order_nsu:order.id,transaction_nsu:transaction,slug:invoice});
 if (check.success !== true || check.paid !== true || check.amount !== order.valor) return reply({error:'Pagamento ainda não confirmado.'},409);
 const {error:save} = await db.from('reemissoes_worges').update({transacao:transaction,pago_em:new Date().toISOString()}).eq('id',order.id).is('transacao',null);
 if (save) throw save;
 return reply({success:true});
}
import {quote,certificate} from './documentos.js';
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 try{
 const body=await req.json();
 if(new URL(req.url).searchParams.has('webhook'))return await paymentCheck(body);
 const auth=req.headers.get('authorization')||'';
 if(!auth.startsWith('Bearer '))return reply({},401);
 const {data:{user}}=await db.auth.getUser(auth.slice(7));
 if(!user)return reply({},401);
 if(body.acao==='verificar')return await paymentCheck(body,user.id);
 if(!uuid(body.projeto))return reply({},400);
 const staff=user.app_metadata?.worges_role==='admin';
 if(body.acao==='orcamento'){
  if(!staff)return reply({},403);
  const {data:p}=await db.from('projetos_painel').select('tipo_projeto,pacote').eq('id',body.projeto).single();
  if(p?.tipo_projeto!=='livro')return reply({},400);
  return new Response(await quote(body.dados),{headers:{...headers,'Content-Type':'application/pdf'}});
 }
 const access=(consumir:boolean)=>fetch(host+'/rest/v1/rpc/certificado_editorial',{method:'POST',
 headers:{apikey:Deno.env.get('SUPABASE_ANON_KEY')!,Authorization:auth,'Content-Type':'application/json'},
 body:JSON.stringify({obra_id:body.projeto,consumir})});
 const r=await access(false);
 if(!r.ok)return reply({mensagem:'Publicação indisponível para esta conta.'},409);
 const c=await r.json();
 if(body.acao==='estado')return reply({estado:c.estado});
 if(c.estado==='pagar'){
  if(body.acao!=='checkout')return reply({mensagem:'A reemissão custa R$ 39,90.',estado:'pagar'},409);
  const table='reemissoes_worges';
  const {data:prior,error}=await db.from(table).select('*').eq('projeto',body.projeto).eq('titular',user.id).is('usado_em',null).maybeSingle();
  if(error||prior?.pago_em)return reply({mensagem:'Atualize a página para conferir o pagamento.'},409);
  const order=prior??(await db.from(table).insert({projeto:body.projeto,titular:user.id}).select().single()).data;
  if(!order)throw Error();
  if(order.link)return reply({url:order.link});
  const link=await provider('links',{handle,order_nsu:order.id,
   items:[{description:'Worges · Reemissão de certificado de publicação',quantity:1,price:3990}],
   redirect_url:site+'/gestao.html?reemissao=1',webhook_url:host+'/functions/v1/certificado-obra?webhook=1'});
  const url=new URL(link.url);
  if(url.protocol!=='https:'||!/(^|\.)infinitepay\.io$/.test(url.hostname))throw Error();
  const {error:save}=await db.from(table).update({link:url.href}).eq('id',order.id);
  if(save)throw save;
  return reply({url:url.href});
 }
 if(body.acao==='checkout')return reply({mensagem:'Seu PDF já está liberado. Atualize a página.'},409);
 if(body.acao!=='emitir')return reply({},400);
 const {data:p,error}=await db.from('projetos_painel').select('tipo_projeto,pacote').eq('id',body.projeto).single();
 if(error||!p)throw Error();
 const storage=db.storage.from('documentos-editoriais');
 const folder=body.projeto+'/ficha-certificado';
 const list=await storage.list(folder,{limit:1,sortBy:{column:'created_at',order:'desc'}});
 if(list.error)throw list.error;
 let details:Record<string,string>={};
 if(list.data.length){
  const file=await storage.download(folder+'/'+list.data[0].name);
  if(!file.data)throw Error();
  details=JSON.parse(await file.data.text());
 }
 if(!details.edicao){
  const format=p.tipo_projeto==='capitulo'||/bronze/i.test(p.pacote)?'Edição digital':/prata|ouro/i.test(p.pacote)?'Edição digital e física':'';
  details.edicao=[format,p.tipo_projeto==='livro'&&c.data?String(c.data).slice(0,4):''].filter(Boolean).join(' · ');
 }
 const bytes=await certificate(c,details,p.tipo_projeto==='capitulo');
 if(!(await access(true)).ok)return reply({mensagem:'Confira o estado do certificado antes de tentar novamente.'},409);
 return new Response(bytes,{headers:{...headers,'Content-Type':'application/pdf'}});
  }catch(e){
 if(e instanceof Error && (e.message==='layout'||e.message.includes('encode')))return reply({mensagem:'Confira os campos. O texto excede o espaço do modelo ou contém um caractere incompatível. Peça à equipe para revisar a ficha.'},422);
 return reply({mensagem:'Serviço indisponível. Tente novamente.'},503)}
});
