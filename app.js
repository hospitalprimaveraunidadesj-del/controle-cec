const $=id=>document.getElementById(id);
let sb=null, session=null, products=[], modalMode=null;
function toast(msg,bad=false){$('toast').textContent=msg;$('toast').classList.remove('hidden','bad');if(bad)$('toast').classList.add('bad');setTimeout(()=>$('toast').classList.add('hidden'),3500)}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function configured(){const c=window.CEC_CONFIG||{};return c.SUPABASE_URL&&c.SUPABASE_ANON_KEY&&!c.SUPABASE_URL.includes('COLE_AQUI')&&!c.SUPABASE_ANON_KEY.includes('COLE_AQUI')}
let recoveryMode=false;
function hideAuthScreens(){
 ['login','recovery','forgot','setup'].forEach(id=>$(id).classList.add('hidden'));
}
function showLogin(){
 recoveryMode=false;
 $('dashboard').classList.add('hidden');$('userbox').classList.add('hidden');
 $('recovery').classList.add('hidden');$('forgot').classList.add('hidden');
 $('login').classList.remove('hidden');
}
function showRecovery(){
 recoveryMode=true;
 $('dashboard').classList.add('hidden');$('userbox').classList.add('hidden');
 $('login').classList.add('hidden');$('forgot').classList.add('hidden');
 $('recovery').classList.remove('hidden');
}
async function init(){
 if(!configured()){$('setup').classList.remove('hidden');return}
 sb=window.supabase.createClient(CEC_CONFIG.SUPABASE_URL,CEC_CONFIG.SUPABASE_ANON_KEY);
 // O Supabase emite PASSWORD_RECOVERY quando o usuário abre o link enviado por e-mail.
 sb.auth.onAuthStateChange((event,s)=>{
   session=s;
   if(event==='PASSWORD_RECOVERY'){showRecovery();return}
   if(recoveryMode)return;
   if(s)showApp();else showLogin();
 });
 const {data,error}=await sb.auth.getSession();
 if(error){$('loginerror').textContent=error.message;$('loginerror').classList.remove('hidden');}
 session=data?.session||null;
 // Não substituir a tela de recuperação se o link acabou de abrir.
 if(!recoveryMode && !location.hash.includes('type=recovery')){
   if(session)showApp();else showLogin();
 }
}
async function requestPasswordRecovery(){
 const email=$('recoveryemail').value.trim();
 $('forgoterror').classList.add('hidden');
 if(!email){$('forgoterror').textContent='Informe seu e-mail.';$('forgoterror').classList.remove('hidden');return}
 const b=$('sendrecoverybtn');b.disabled=true;b.textContent='Enviando...';
 try{
   const redirectTo=location.origin+location.pathname;
   const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo});
   if(error)throw error;
   $('forgoterror').textContent='Se o endereço estiver cadastrado, você receberá um link de recuperação. Verifique também o spam.';
   $('forgoterror').classList.remove('hidden');
 }catch(e){$('forgoterror').textContent=e.message;$('forgoterror').classList.remove('hidden')}
 finally{b.disabled=false;b.textContent='Enviar link de recuperação'}
}
async function saveNewPassword(){
 const p=$('newpassword').value, c=$('confirmpassword').value;
 $('recoveryerror').classList.add('hidden');
 if(p.length<8){$('recoveryerror').textContent='A senha deve ter pelo menos 8 caracteres.';$('recoveryerror').classList.remove('hidden');return}
 if(p!==c){$('recoveryerror').textContent='As senhas não conferem.';$('recoveryerror').classList.remove('hidden');return}
 const b=$('savepasswordbtn');b.disabled=true;b.textContent='Salvando...';
 try{
   const {error}=await sb.auth.updateUser({password:p});
   if(error)throw error;
   await sb.auth.signOut();
   history.replaceState(null,document.title,location.pathname+location.search);
   $('newpassword').value='';$('confirmpassword').value='';
   recoveryMode=false;showLogin();
   $('loginerror').textContent='Senha atualizada. Entre com sua nova senha.';
   $('loginerror').classList.remove('hidden');
 }catch(e){$('recoveryerror').textContent=e.message;$('recoveryerror').classList.remove('hidden')}
 finally{b.disabled=false;b.textContent='Salvar nova senha'}
}
async function showApp(){$('login').classList.add('hidden');$('setup').classList.add('hidden');$('dashboard').classList.remove('hidden');$('userbox').classList.remove('hidden');$('useremail').textContent=session?.user?.email||'';await loadProducts()}
async function signIn(){const b=$('loginbtn');b.disabled=true;b.textContent='Entrando...';$('loginerror').classList.add('hidden');try{const {error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)throw error}catch(e){$('loginerror').textContent=e.message;$('loginerror').classList.remove('hidden')}finally{b.disabled=false;b.textContent='Entrar'}}
async function loadProducts(){try{const {data,error}=await sb.from('products').select('*').eq('active',true).order('name');if(error)throw error;products=data||[];renderProducts()}catch(e){toast(e.message,true)}}
function renderProducts(){const q=$('search').value.toLowerCase();const list=products.filter(p=>(p.name+' '+(p.code||'')).toLowerCase().includes(q));$('count').textContent=products.length;$('lowcount').textContent=products.filter(p=>Number(p.quantity)<=Number(p.min_stock)).length;$('totalqty').textContent=products.reduce((a,p)=>a+Number(p.quantity),0);$('tabletitle').textContent='Materiais';$('thead').innerHTML='<tr><th>Código</th><th>Material</th><th>Saldo</th><th>Unidade</th><th>Mínimo</th><th>Setor / Local</th><th>Situação</th></tr>';$('tbody').innerHTML=list.map(p=>`<tr><td>${esc(p.code||'—')}</td><td><b>${esc(p.name)}</b></td><td>${p.quantity}</td><td>${esc(p.unit)}</td><td>${p.min_stock}</td><td>${esc(p.location||'—')}</td><td class="${Number(p.quantity)<=Number(p.min_stock)?'low':'normal'}">${Number(p.quantity)<=Number(p.min_stock)?'Estoque baixo':'Normal'}</td></tr>`).join('')||'<tr><td colspan="7">Nenhum material encontrado.</td></tr>'}
function openModal(title,html,mode){modalMode=mode;$('modal-title').textContent=title;$('modal-content').innerHTML=html;$('modal').classList.remove('hidden')}
function closeModal(){$('modal').classList.add('hidden')}
function productModal(){openModal('Cadastrar material',`<label>Código</label><input class="field" id="fcode"><label>Nome do material *</label><input class="field" id="fname"><label>Unidade</label><input class="field" id="funit" value="UN"><label>Estoque mínimo</label><input class="field" id="fmin" type="number" min="0" step="0.01" value="0"><label>Setor / localização</label><input class="field" id="floc">`,'product')}
function movementModal(kind){if(!products.length){toast('Cadastre um material primeiro.',true);return}openModal(kind==='ENTRADA'?'Registrar entrada':'Registrar saída',`<label>Material</label><select class="field" id="fproduct">${products.map(p=>`<option value="${p.id}">${esc(p.name)} — saldo ${p.quantity}</option>`).join('')}</select><label>Quantidade *</label><input class="field" id="fqty" type="number" min="0.01" step="0.01"><label>Observação</label><input class="field" id="fnote">`,kind)}
async function saveModal(){try{if(modalMode==='product'){const payload={code:$('fcode').value.trim()||null,name:$('fname').value.trim(),unit:$('funit').value.trim()||'UN',min_stock:Number($('fmin').value),location:$('floc').value.trim()};if(!payload.name)throw Error('Informe o nome do material.');const {error}=await sb.from('products').insert(payload);if(error)throw error;toast('Material cadastrado.')}else{const {data,error}=await sb.rpc('register_stock_movement',{p_product_id:Number($('fproduct').value),p_kind:modalMode,p_quantity:Number($('fqty').value),p_note:$('fnote').value});if(error)throw error;toast('Movimentação registrada.')}closeModal();await loadProducts()}catch(e){toast(e.message,true)}}
async function showHistory(){try{const {data,error}=await sb.from('movements').select('id,kind,quantity,balance_after,note,created_at,products(name),profiles(email)').order('id',{ascending:false}).limit(300);if(error)throw error;renderReport('Histórico',['Data','Material','Tipo','Quantidade','Saldo após','Usuário','Observação'],(data||[]).map(x=>[x.created_at,x.products?.name,x.kind,x.quantity,x.balance_after,x.profiles?.email,x.note]))}catch(e){toast(e.message,true)}}
async function showAudit(){try{const {data,error}=await sb.from('audit_logs').select('action,details,created_at,profiles(email)').order('id',{ascending:false}).limit(300);if(error)throw error;renderReport('Auditoria',['Data','Usuário','Ação','Detalhes'],(data||[]).map(x=>[x.created_at,x.profiles?.email,x.action,x.details]))}catch(e){toast(e.message,true)}}
function renderReport(title,heads,rows){$('tabletitle').textContent=title;$('search').value='';$('thead').innerHTML='<tr>'+heads.map(h=>`<th>${esc(h)}</th>`).join('')+'</tr>';$('tbody').innerHTML=rows.map(r=>'<tr>'+r.map(v=>`<td>${esc(v)}</td>`).join('')+'</tr>').join('')||'<tr><td>Sem registros.</td></tr>'}
$('loginbtn').addEventListener('click',signIn);
$('forgotbtn').addEventListener('click',()=>{$('login').classList.add('hidden');$('forgot').classList.remove('hidden');$('forgoterror').classList.add('hidden')});
$('backloginbtn').addEventListener('click',showLogin);
$('sendrecoverybtn').addEventListener('click',requestPasswordRecovery);
$('savepasswordbtn').addEventListener('click',saveNewPassword);$('password').addEventListener('keydown',e=>{if(e.key==='Enter')signIn()});$('logout').addEventListener('click',()=>sb.auth.signOut());$('newproduct').addEventListener('click',productModal);$('entry').addEventListener('click',()=>movementModal('ENTRADA'));$('exit').addEventListener('click',()=>movementModal('SAIDA'));$('history').addEventListener('click',showHistory);$('audit').addEventListener('click',showAudit);$('refresh').addEventListener('click',loadProducts);$('search').addEventListener('input',renderProducts);$('closemodal').addEventListener('click',closeModal);$('cancelmodal').addEventListener('click',closeModal);$('savemodal').addEventListener('click',saveModal);
init();