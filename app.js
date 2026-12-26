const $=id=>document.getElementById(id);
let sb=null,session=null,products=[],modalMode=null,isAdmin=false;
function toast(msg,bad=false){$('toast').textContent=msg;$('toast').classList.remove('hidden','bad');if(bad)$('toast').classList.add('bad');setTimeout(()=>$('toast').classList.add('hidden'),4000)}
function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function configured(){const c=window.CEC_CONFIG||{};return c.SUPABASE_URL&&c.SUPABASE_ANON_KEY&&!c.SUPABASE_URL.includes('COLE_AQUI')&&!c.SUPABASE_ANON_KEY.includes('COLE_AQUI')}
let recoveryMode=false;
function showLogin(){
 recoveryMode=false;
 ['dashboard','userbox','recovery','forgot'].forEach(id=>$(id).classList.add('hidden'));
 $('login').classList.remove('hidden');
}
function showRecovery(){
 recoveryMode=true;
 ['dashboard','userbox','login','forgot'].forEach(id=>$(id).classList.add('hidden'));
 $('recovery').classList.remove('hidden');
}
async function init(){
 if(!configured()){$('setup').classList.remove('hidden');return}
 sb=window.supabase.createClient(CEC_CONFIG.SUPABASE_URL,CEC_CONFIG.SUPABASE_ANON_KEY);
 // Captura explicitamente o retorno de recuperação (fragmento do URL).
 const hash=new URLSearchParams(location.hash.replace(/^#/,''));
 const access_token=hash.get('access_token'),refresh_token=hash.get('refresh_token'),type=hash.get('type');
 if(type==='recovery' && access_token && refresh_token){
   const {error}=await sb.auth.setSession({access_token,refresh_token});
   if(error){$('recoveryerror').textContent='Link inválido ou expirado. Solicite outro link.';$('recoveryerror').classList.remove('hidden');showRecovery();}
   else showRecovery();
 }
 sb.auth.onAuthStateChange((event,s)=>{
   session=s;
   if(event==='PASSWORD_RECOVERY'){showRecovery();return}
   if(recoveryMode)return;
   if(s)showApp();else showLogin();
 });
 const {data}=await sb.auth.getSession();session=data?.session||null;
 if(type==='recovery'){showRecovery();return}
 if(session)await showApp();else showLogin();
}
async function requestPasswordRecovery(){
 const email=$('recoveryemail').value.trim();$('forgoterror').classList.add('hidden');
 if(!email){$('forgoterror').textContent='Informe seu e-mail.';$('forgoterror').classList.remove('hidden');return}
 const b=$('sendrecoverybtn');b.disabled=true;b.textContent='Enviando...';
 try{
   const redirectTo=location.origin+location.pathname;
   const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo});
   if(error)throw error;
   $('forgoterror').textContent='Solicitação enviada. Verifique sua caixa de entrada e a pasta de spam.';$('forgoterror').classList.remove('hidden');
 }catch(e){$('forgoterror').textContent=e.message;$('forgoterror').classList.remove('hidden')}
 finally{b.disabled=false;b.textContent='Enviar link de recuperação'}
}
async function saveNewPassword(){
 const p=$('newpassword').value,c=$('confirmpassword').value;$('recoveryerror').classList.add('hidden');
 if(p.length<8){$('recoveryerror').textContent='A senha deve ter pelo menos 8 caracteres.';$('recoveryerror').classList.remove('hidden');return}
 if(p!==c){$('recoveryerror').textContent='As senhas não conferem.';$('recoveryerror').classList.remove('hidden');return}
 const b=$('savepasswordbtn');b.disabled=true;b.textContent='Salvando...';
 try{
   const {error}=await sb.auth.updateUser({password:p});if(error)throw error;
   await sb.auth.signOut();history.replaceState(null,document.title,location.pathname+location.search);
   $('newpassword').value='';$('confirmpassword').value='';recoveryMode=false;showLogin();
   $('loginerror').textContent='Senha atualizada. Entre com sua nova senha.';$('loginerror').classList.remove('hidden');
 }catch(e){$('recoveryerror').textContent=e.message;$('recoveryerror').classList.remove('hidden')}
 finally{b.disabled=false;b.textContent='Salvar nova senha'}
}
async function showApp(){
 ['login','setup','forgot','recovery'].forEach(id=>$(id).classList.add('hidden'));
 $('dashboard').classList.remove('hidden');$('userbox').classList.remove('hidden');$('useremail').textContent=session?.user?.email||'';
 await loadProfile();await loadProducts();await loadCharts();
}
async function loadProfile(){
 try{const {data,error}=await sb.from('profiles').select('role').eq('id',session.user.id).maybeSingle();if(error)throw error;const roles=[data?.role,session?.user?.app_metadata?.role].map(v=>String(v||'').trim().toUpperCase());isAdmin=roles.some(v=>['ADMIN','ADM','ADMINISTRADOR'].includes(v));}
 catch(e){isAdmin=false;console.warn('Perfil/permissão:',e.message)}
 $('adminbadge').classList.toggle('hidden',!isAdmin);
}
async function signIn(){const b=$('loginbtn');b.disabled=true;b.textContent='Entrando...';$('loginerror').classList.add('hidden');try{const {error}=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error)throw error}catch(e){$('loginerror').textContent=e.message;$('loginerror').classList.remove('hidden')}finally{b.disabled=false;b.textContent='Entrar'}}
async function loadProducts(){try{const {data,error}=await sb.from('products').select('*').eq('active',true).order('name');if(error)throw error;products=data||[];renderProducts()}catch(e){toast(e.message,true)}}
function renderProducts(){
 const q=$('search').value.toLowerCase(),list=products.filter(p=>(p.name+' '+(p.code||'')).toLowerCase().includes(q));
 $('count').textContent=products.length;$('lowcount').textContent=products.filter(p=>Number(p.quantity)<=Number(p.min_stock)).length;$('totalqty').textContent=products.reduce((a,p)=>a+Number(p.quantity),0);
 $('tabletitle').textContent='Materiais';$('actionshead').classList.toggle('hidden',!isAdmin);
 $('thead').innerHTML=`<tr><th>Código</th><th>Material</th><th>Saldo</th><th>Unidade</th><th>Mínimo</th><th>Setor / Local</th><th>Situação</th>${isAdmin?'<th>Ações</th>':''}</tr>`;
 $('tbody').innerHTML=list.map(p=>`<tr><td>${esc(p.code||'—')}</td><td><b>${esc(p.name)}</b></td><td>${p.quantity}</td><td>${esc(p.unit)}</td><td>${p.min_stock}</td><td>${esc(p.location||'—')}</td><td class="${Number(p.quantity)<=Number(p.min_stock)?'low':'normal'}">${Number(p.quantity)<=Number(p.min_stock)?'Estoque baixo':'Normal'}</td>${isAdmin?`<td><div class="row-actions"><button class="btn btn-light btn-small" onclick="editProduct(${p.id})">Editar</button><button class="btn btn-light btn-small" onclick="deactivateProduct(${p.id})">Excluir</button></div></td>`:''}</tr>`).join('')||`<tr><td colspan="${isAdmin?8:7}">Nenhum material encontrado.</td></tr>`;
}
function drawCharts(movements=[]){
 const low=products.filter(p=>Number(p.quantity)<=Number(p.min_stock)).length,normal=products.length-low,max=Math.max(products.length,1);
 $('stockchart').innerHTML=[['Dentro do mínimo',low,'low'],['Estoque normal',normal,'']].map(([n,v,c])=>`<div class="chart-row"><span>${n}</span><div class="chart-track"><div class="chart-fill ${c}" style="width:${v/max*100}%"></div></div><b>${v}</b></div>`).join('');
 const ent=movements.filter(m=>m.kind==='ENTRADA').length,sai=movements.filter(m=>m.kind==='SAIDA').length,mx=Math.max(ent,sai,1);
 $('movementchart').innerHTML=[['Entradas',ent,''],['Saídas',sai,'out']].map(([n,v,c])=>`<div class="chart-row"><span>${n}</span><div class="chart-track"><div class="chart-fill ${c}" style="width:${v/mx*100}%"></div></div><b>${v}</b></div>`).join('');
}
async function loadCharts(){try{const {data,error}=await sb.from('movements').select('kind').order('created_at',{ascending:false}).limit(100);if(error)throw error;drawCharts(data||[])}catch(e){drawCharts([])}}
function openModal(title,html,mode){modalMode=mode;$('modal-title').textContent=title;$('modal-content').innerHTML=html;$('modal').classList.remove('hidden')}
function closeModal(){$('modal').classList.add('hidden')}
function productModal(){openModal('Cadastrar material',`<label>Código</label><input class="field" id="fcode"><label>Nome do material *</label><input class="field" id="fname"><label>Unidade</label><input class="field" id="funit" value="UN"><label>Estoque mínimo</label><input class="field" id="fmin" type="number" min="0" step="0.01" value="0"><label>Setor / localização</label><input class="field" id="floc">`,'product')}
window.editProduct=id=>{const p=products.find(x=>x.id===id);if(!p)return;openModal('Editar material',`<input id="fid" type="hidden" value="${p.id}"><label>Código</label><input class="field" id="fcode" value="${esc(p.code||'')}"><label>Nome do material *</label><input class="field" id="fname" value="${esc(p.name)}"><label>Unidade</label><input class="field" id="funit" value="${esc(p.unit)}"><label>Estoque mínimo</label><input class="field" id="fmin" type="number" min="0" step="0.01" value="${p.min_stock}"><label>Setor / localização</label><input class="field" id="floc" value="${esc(p.location||'')}">`,'editproduct')}
window.deactivateProduct=async id=>{if(!confirm('Excluir este material da lista? O registro será inativado para preservar o histórico.'))return;try{const {error}=await sb.from('products').update({active:false}).eq('id',id);if(error)throw error;toast('Material inativado.');await loadProducts()}catch(e){toast(e.message,true)}}
function movementModal(kind){if(!products.length){toast('Cadastre um material primeiro.',true);return}openModal(kind==='ENTRADA'?'Registrar entrada':'Registrar saída',`<label>Código do material *</label><input class="field" id="fcodeMove" inputmode="text" autocomplete="off" placeholder="Digite ou leia o código de barras"><div id="codehint" class="muted" style="font-size:12px;margin-top:7px">Informe o código para localizar o material.</div><input id="fproduct" type="hidden"><label>Quantidade *</label><input class="field" id="fqty" type="number" min="0.001" step="0.001"><label>Observação</label><input class="field" id="fnote" placeholder="Opcional">`,kind);$('fcodeMove').addEventListener('input',resolveMovementCode);$('fcodeMove').focus()}
function resolveMovementCode(){const code=$('fcodeMove').value.trim().toLocaleLowerCase('pt-BR');const p=products.find(x=>String(x.code||'').trim().toLocaleLowerCase('pt-BR')===code);$('fproduct').value=p?String(p.id):'';$('codehint').textContent=p?`${p.name} | Saldo atual: ${p.quantity} ${p.unit}`:(code?'Código não encontrado. Confira ou cadastre o código do material.':'Informe o código para localizar o material.');$('codehint').style.color=p?'#168052':'#718096'}
async function saveModal(){
 try{
  const name=$('fname')?.value.trim();
  if(modalMode==='product'||modalMode==='editproduct'){
   const payload={code:$('fcode').value.trim()||null,name,unit:$('funit').value.trim()||'UN',min_stock:Number($('fmin').value),location:$('floc').value.trim()};
   if(!payload.name)throw Error('Informe o nome do material.');
   let result;
   if(modalMode==='product')result=await sb.from('products').insert(payload);
   else result=await sb.from('products').update(payload).eq('id',Number($('fid').value));
   if(result.error)throw result.error;
   toast(modalMode==='product'?'Material cadastrado.':'Material atualizado.');
  }else{
   if(!$('fproduct').value)throw Error('Informe um código de material válido.');if(!Number($('fqty').value)||Number($('fqty').value)<=0)throw Error('Informe uma quantidade maior que zero.');const {error}=await sb.rpc('register_stock_movement',{p_product_id:Number($('fproduct').value),p_kind:modalMode,p_quantity:Number($('fqty').value),p_note:$('fnote').value});if(error)throw error;toast('Movimentação registrada e vinculada ao seu usuário.');
  }
  closeModal();await loadProducts();await loadCharts();
 }catch(e){toast(e.message,true)}
}
async function showHistory(){try{const {data,error}=await sb.from('movements').select('id,kind,quantity,balance_after,note,created_at,products(name),profiles(email)').order('id',{ascending:false}).limit(300);if(error)throw error;renderReport('Histórico',['Data','Material','Tipo','Quantidade','Saldo após','Usuário','Observação'],(data||[]).map(x=>[new Date(x.created_at).toLocaleString('pt-BR'),x.products?.name,x.kind,x.quantity,x.balance_after,x.profiles?.email||'Usuário não identificado',x.note]))}catch(e){toast('Falha ao carregar histórico: '+e.message,true)}}
async function showAudit(){try{const {data,error}=await sb.from('audit_logs').select('action,details,created_at,user_id,profiles(email)').order('id',{ascending:false}).limit(300);if(error)throw error;renderReport('Auditoria',['Data','Usuário','Ação','Detalhes'],(data||[]).map(x=>[new Date(x.created_at).toLocaleString('pt-BR'),x.profiles?.email||x.user_id,x.action,x.details]))}catch(e){toast('Falha ao carregar auditoria: '+e.message,true)}}
function renderReport(title,heads,rows){$('tabletitle').textContent=title;$('search').value='';$('thead').innerHTML='<tr>'+heads.map(h=>`<th>${esc(h)}</th>`).join('')+'</tr>';$('tbody').innerHTML=rows.map(r=>'<tr>'+r.map(v=>`<td>${esc(v)}</td>`).join('')+'</tr>').join('')||'<tr><td>Sem registros.</td></tr>'}
$('loginbtn').addEventListener('click',signIn);
$('forgotbtn').addEventListener('click',()=>{$('login').classList.add('hidden');$('forgot').classList.remove('hidden');$('forgoterror').classList.add('hidden')});
$('backloginbtn').addEventListener('click',showLogin);$('sendrecoverybtn').addEventListener('click',requestPasswordRecovery);$('savepasswordbtn').addEventListener('click',saveNewPassword);
$('password').addEventListener('keydown',e=>{if(e.key==='Enter')signIn()});$('logout').addEventListener('click',()=>sb.auth.signOut());
$('newproduct').addEventListener('click',productModal);$('entry').addEventListener('click',()=>movementModal('ENTRADA'));$('exit').addEventListener('click',()=>movementModal('SAIDA'));$('history').addEventListener('click',showHistory);$('audit').addEventListener('click',showAudit);
$('refresh').addEventListener('click',async()=>{await loadProducts();await loadCharts()});$('search').addEventListener('input',renderProducts);$('closemodal').addEventListener('click',closeModal);$('cancelmodal').addEventListener('click',closeModal);$('savemodal').addEventListener('click',saveModal);
init();
