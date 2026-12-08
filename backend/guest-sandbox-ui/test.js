'use strict';
const q=id=>document.getElementById(id);
const form=q('checkout-form');
(async()=>{
 if(form){
  const invite=q('invite');
  const fragment=new URLSearchParams(location.hash.slice(1));
  if(fragment.has('invite')){invite.value=fragment.get('invite');sessionStorage.setItem('dct-test-invite',invite.value);history.replaceState(null,'',location.pathname+location.search);}
  else invite.value=sessionStorage.getItem('dct-test-invite')||'';
  if(new URLSearchParams(location.search).get('canceled'))q('status').textContent='Checkout was canceled. No payment was taken.';
  form.addEventListener('submit',async e=>{
   e.preventDefault();const button=form.querySelector('button');button.disabled=true;q('status').textContent='Opening Stripe test checkout…';
   try{
    sessionStorage.setItem('dct-test-invite',invite.value.trim());
    const r=await fetch('/api/hub/guest-checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({courseId:'cloud-fundamentals-101',expectedCents:600,testInvite:invite.value.trim()})});
    const d=await r.json();if(!r.ok)throw new Error(d.error||'Checkout could not open.');
    if(d.amount!==6||d.currency!=='USD'||new URL(d.url).origin!=='https://checkout.stripe.com'||!new URL(d.url).pathname.includes('/cs_test_'))throw new Error('A $6 Stripe test checkout could not be confirmed.');
    location.href=d.url;
   }catch(e){q('status').textContent=e.message;button.disabled=false;}
  });return;
 }
 try{
  const token=localStorage.getItem('dct_token');if(!token)throw new Error('Return to your private course link and sign in.');
  const r=await fetch('/api/hub/courses/cloud-fundamentals-101/content',{headers:{Authorization:'Bearer '+token}});
  const d=await r.json();if(!r.ok||d.source!=='paid')throw new Error(d.error||'No verified purchase found.');
  q('status').textContent='Stripe test payment verified. Your sandbox classroom is unlocked.';
  for(const s of d.guide.sections){const h=document.createElement('h2');h.textContent=s.title;q('lesson').append(h);}
 }catch(e){q('status').textContent=e.message;}
})();
