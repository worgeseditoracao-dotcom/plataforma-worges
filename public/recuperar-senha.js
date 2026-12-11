'use strict';
(() => {
 const $ = id => document.getElementById(id);
 const auth = 'https://rraitizanntzdurqdqkm.supabase.co/auth/v1';
 const apikey = 'sb_publishable_VvOy5B3haLBPS7sIyfZ9gg_bHiBRbiy';
 const admin = new URLSearchParams(location.search).get('area') === 'admin';
 const fragment = new URLSearchParams(location.hash.slice(1));
 const token = fragment.get('type') === 'recovery' && fragment.get('access_token');
 history.replaceState(null, '', location.pathname + (admin ? '?area=admin' : ''));
 if (admin) {
  $('loginLink').href = $('request').querySelector('a').href = '/administracao.html';
  $('again').href = $('change').querySelector('a').href = '/recuperar-senha.html?area=admin';
 }
 const email = sessionStorage.getItem('worges-recovery-email');
 sessionStorage.removeItem('worges-recovery-email');
 function screen(title, description, retry = false) {
  $('request').hidden = $('change').hidden = true;
  $('message').textContent = '';
  $('again').hidden = !retry;
  document.title = title + ' · Worges Editoração';
  const heading = document.querySelector('h1');
  heading.textContent = title;
  $('description').textContent = description;
  heading.focus({preventScroll:true});
 }
 function expired() {
  $('change').reset();
  screen('Link inválido ou expirado', 'Solicite outro link e abra a mensagem mais recente da Worges.', true);
 }
 if (fragment.has('error') || fragment.has('error_code') || (fragment.size && !token)) {
  expired();
  return;
 }
 if (token) {
  screen('Nova senha', 'Defina sua nova senha de acesso com pelo menos 8 caracteres.');
  $('change').hidden = false;
  for (const input of $('change').querySelectorAll('input')) {
   const button = document.createElement('button');
   button.type = 'button';
   button.className = 'eye';
   button.setAttribute('aria-label', input.id === 'password' ? 'Mostrar nova senha' : 'Mostrar confirmação da senha');
   button.setAttribute('aria-pressed', 'false');
   button.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="M3 3L21 21"/></svg>';
   button.onclick = () => {
    input.type = input.type === 'password' ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(input.type === 'text'));
   };
   input.after(button);
  }
 } else {
  $('request').hidden = false;
  $('email').value = email || '';
 }
 const form = token ? $('change') : $('request');
 form.oninput = () => { $('message').textContent = ''; };
 form.onsubmit = async event => {
  event.preventDefault();
  const submit = form.querySelector('.primary');
  if (submit.disabled || form.hidden) return;
  if (token && $('password').value !== $('confirm').value) {
   $('message').textContent = 'As senhas não coincidem. Confira a confirmação.';
   $('confirm').focus();
   return;
  }
  submit.disabled = true;
  const label = submit.textContent;
  submit.textContent = token ? 'Atualizando…' : 'Enviando…';
  $('message').textContent = '';
  try {
   const path = token ? '/user' : '/recover?redirect_to=' + encodeURIComponent(location.origin + '/gestao.html');
   const headers = {apikey, 'Content-Type':'application/json'};
   if (token) headers.Authorization = 'Bearer ' + token;
   const response = await fetch(auth + path, {
    method: token ? 'PUT' : 'POST', headers, cache:'no-store',
    body: JSON.stringify(token ? {password:$('password').value} : {email:$('email').value.trim()})
   });
   const data = await response.json().catch(() => ({}));
   if (!response.ok) {
    if (token && [401,403].includes(response.status)) return expired();
    const errors = {same_password:'Escolha uma senha diferente da anterior.',weak_password:'Escolha uma senha mais forte, com pelo menos 8 caracteres.'};
    $('message').textContent = response.status === 429 ? 'Aguarde alguns minutos antes de tentar novamente.' :
      errors[data.error_code] || 'Não foi possível concluir. Tente novamente ou solicite outro link.';
    $('again').hidden = !token;
    return;
   }
   form.reset();
   if (token) {
    sessionStorage.removeItem('worges-login');
    sessionStorage.removeItem('worges-admin-login');
    if (data.app_metadata?.worges_role === 'admin') $('loginLink').href = '/administracao.html';
    screen('Senha atualizada', 'Entre com seu e-mail e a nova senha para continuar.');
    $('loginLink').className = 'primary';
   } else {
    screen('Confira seu e-mail', 'Se esse endereço estiver cadastrado, você receberá um link para criar a nova senha. Confira também a pasta de spam.', true);
   }
  } catch {
   $('message').textContent = 'Confira sua conexão e tente novamente.';
  } finally {
   submit.disabled = false;
   submit.textContent = label;
  }
 };
})();
