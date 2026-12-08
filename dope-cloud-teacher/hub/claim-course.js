(() => {
 'use strict';
 const api='https://energetic-endurance-production.up.railway.app/api';
 const $=id=>document.getElementById(id);
 const fragment=new URLSearchParams(location.hash.slice(1));
 const order=fragment.get('order')||new URLSearchParams(location.search).get('order');
 const storage='dct-guest-claim';
 let proof=null;
 try{
  if(order&&fragment.get('key')){
   proof={order,key:fragment.get('key')};
   sessionStorage.setItem(storage,JSON.stringify(proof));
  }else proof=JSON.parse(sessionStorage.getItem(storage)||'null');
 }catch(_){}
 history.replaceState(null,'',location.pathname);
 $('recover').href='/login.html?redirect='+encodeURIComponent(location.pathname);
 const set=text=>{$('status').textContent=text;};
 const mode=()=>document.querySelector('input[name="mode"]:checked').value;
 function changeMode(){
  const login=mode()==='login';
  $('name-field').hidden=login;$('name').required=!login;
  $('password').minLength=login?1:8;$('password').autocomplete=login?'current-password':'new-password';
  $('submit').textContent=login?'Sign in and open class':'Create account and open class';
 }
 function selectLogin(){document.querySelector('input[name="mode"][value="login"]').checked=true;changeMode();}
 async function call(route,body,token){
  const response=await fetch(api+route,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),cache:'no-store'});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){const error=new Error(data.error||'We could not complete this step. Please retry.');error.status=response.status;throw error;}
  return data;
 }
 async function claim(token){
  const result=await call('/hub/guest-claim',proof,token);
  if(result.confirmed!==true||!/^[-a-z0-9]+$/.test(result.courseId))throw new Error('Course access could not be confirmed.');
  try{sessionStorage.removeItem(storage);}catch(_){}
  location.replace('/hub/classroom.html?course='+encodeURIComponent(result.courseId));
 }
 async function load(){
  if(!proof?.key||!proof?.order){set('Open the private course link that appeared after your payment or was sent to your email.');return;}
  $('retry').hidden=true;$('claim-form').hidden=true;set('Checking your payment…');
  try{
   const info=await call('/hub/guest-status',proof);
   if(info.confirmed!==true)throw new Error('Your payment is not verified yet.');
   $('email').value=info.email;
   if(info.claimed)selectLogin();
   const token=localStorage.getItem('dct_token');
   let user;try{user=JSON.parse(localStorage.getItem('dct_user')||'null');}catch(_){}
   if(token&&user?.email?.toLowerCase()===info.email.toLowerCase()){
    try{await claim(token);return;}catch(error){if(error.status!==401&&error.status!==403)throw error;selectLogin();}
   }
   $('claim-form').hidden=false;
   set('Payment verified for '+info.title+'. Create an account or sign in with the email used at checkout to open it.');
  }catch(error){set(error.message);$('retry').hidden=false;}
 }
 $('retry').addEventListener('click',load);
 document.querySelectorAll('input[name="mode"]').forEach(input=>input.addEventListener('change',changeMode));
 $('claim-form').addEventListener('submit',async event=>{
  event.preventDefault();$('submit').disabled=true;
  try{
   const operation=mode();
   const data=await call('/auth/'+operation,{email:$('email').value,password:$('password').value,name:$('name').value.trim()});
   if(!data.token)throw new Error('Your account could not be confirmed.');
   localStorage.setItem('dct_token',data.token);localStorage.setItem('dct_user',JSON.stringify(data.user));
   $('password').value='';set('Opening your classroom…');
   try{await claim(data.token);}catch(error){selectLogin();throw error;}
  }catch(error){
   if(error.status===409&&/already exists/i.test(error.message)){selectLogin();set('You already have an account with this email. Sign in to open the class.');$('password').value='';$('password').focus();}
   else set(error.message);
  }finally{$('submit').disabled=false;}
 });
 load();
})();
