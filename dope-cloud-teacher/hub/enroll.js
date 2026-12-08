(()=>{'use strict';
const api='https://energetic-endurance-production.up.railway.app/api', $=id=>document.getElementById(id);let courses=[],promotion={},busy=false,guestEnabled=false,guestCourseIds=new Set(),guestBusy=false;
const token=()=>localStorage.getItem('dct_token');
const queryOnArrival = new URLSearchParams(location.search);
if(new URLSearchParams(location.search).get('sponsor')==='1')document.querySelector('input[name="path"][value="sponsor"]').checked=true;
if(new URLSearchParams(location.search).get('access')==='community')document.querySelector('input[name="path"][value="community"]').checked=true;
if(queryOnArrival.get('sponsor')==='1'||queryOnArrival.get('access')==='community')$('other-enrollment-options').open=true;
if(queryOnArrival.get('sponsor')==='1'&&['1','5','10','20'].includes(queryOnArrival.get('seats')))$('seats').value=queryOnArrival.get('seats');
function status(message,error=false){$('enrollment-status').textContent=message;$('enrollment-status').classList.toggle('error',error);}
function expireLearnerSession(){
  let lastEmail='';
  try{lastEmail=JSON.parse(localStorage.getItem('dct_user')||'null')?.email||'';}catch(_){}
  localStorage.removeItem('dct_token');
  localStorage.removeItem('dct_user');
  const login=document.querySelector('input[name="auth-mode"][value="login"]');
  if(login)login.checked=true;
  $('name-field').hidden=true;
  $('name').required=false;
  $('password').autocomplete='current-password';
  $('password').minLength=1;
  $('password').value='';
  $('account-button').textContent='Sign in';
  if(lastEmail&&!$('email').value)$('email').value=lastEmail;
  $('account-form').hidden=false;
  $('account-state').textContent='Your previous session expired. Sign in to continue with your selected course.';
  $('my-courses').textContent='Sign in to see your courses.';
  status('Your learner session has expired. Please sign in again below to continue to secure checkout.',true);
  update();
}
async function request(path,body){
  const currentToken=token();
  const headers={};
  if(currentToken)headers.Authorization=`Bearer ${currentToken}`;
  if(body)headers['Content-Type']='application/json';
  const response=await fetch(api+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store'});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){
    if(currentToken&&(response.status===401||response.status===403)&&/^(Invalid or expired token|Access token required)$/i.test(data.error||'')){
      expireLearnerSession();
      const error=new Error('Your session expired. Sign in again below to continue.');
      error.sessionExpired=true;
      throw error;
    }
    throw new Error(data.error||data.message||'This step is temporarily unavailable. Please try again.');
  }
  return data;
}
function track(event, details = {}) {
 if (typeof window.DCTTrackEvent === 'function') window.DCTTrackEvent(event, details);
}
function trackCourse(event) {
 const selected = course();
 if (selected) track(event, {currency: 'USD', value: selected.price, items: [{item_id: selected.id, item_name: selected.title, price: selected.price, quantity: 1}]});
}
function path(){return document.querySelector('input[name="path"]:checked').value;}
function course(){return courses.find(c=>c.id===$('course').value);}

const pathDescriptions={"cloud-fundamentals-101":["Start with the basics","For learners who want cloud explained without assuming a technical background.","Understand what cloud services do, how they differ from keeping everything on your device, and how to make sensible choices about online tools.","A practical starting point before a certification-focused course."],"az-900-azure-fundamentals":["Build your Azure foundation","For beginners exploring Microsoft Azure or preparing to study AZ-900 topics.","Explore cloud concepts, Azure services, and the management and governance ideas that help you understand an Azure environment.","A foundations course, not an exam voucher or a guarantee of certification."],"az-104-azure-administrator":["Practice thinking like an Azure administrator","For learners with cloud fundamentals who want to understand day-to-day Azure administration.","Work through identity and access, storage, computing, networking and monitoring concepts using structured lessons and practical activities.","A technical path. Some optional exercises may require an Azure account or paid resources."],"az-305-azure-solutions-architect":["Move from services to design decisions","For learners with Azure experience who want to reason about solution architecture.","Explore how to choose and connect identity, governance, data, infrastructure and continuity approaches for a business need.","Best after fundamentals and administration knowledge; not a promise of an architect job."],"ai-901-azure-ai-fundamentals":["Get grounded in Azure AI","For learners exploring AI concepts and Microsoft’s AI services.","Learn the language of AI, examine common use cases, and connect capabilities with responsible use and security considerations.","A learning path for AI fundamentals. Check the vendor’s current exam requirements separately."],"ai-fundamentals-everyday-ai":["Make AI useful in everyday life","For beginners who want to understand AI and use it with more confidence.","Explore everyday AI tools, clearer instructions, reviewing outputs and keeping private information safe.","You stay in charge of the decisions. AI responses still need your judgment."],"cloud-security":["Protect cloud information and access","For learners who want a stronger understanding of cloud security.","Explore identity, access, protecting data, and security responsibilities across cloud services.","Useful security education; it does not replace a security assessment of your own environment."],"cyber-basics-stay-safer-online":["Build safer online habits","For learners of every age who want practical confidence with everyday technology.","Learn to slow down suspicious requests, recognize common scam patterns, protect sign-ins and think carefully about what you share.","Plain-language learning you can bring into everyday phone and computer use."],"ai-security-responsible-governance":["Use AI with care and accountability","For learners and teams exploring the risks and responsibilities of AI.","Connect AI security, responsible use and governance ideas with decisions about information, access and oversight.","An educational foundation, not legal advice or a compliance certification."]};
function describeSelection(c,p){
 const body=$('selected-path-body');body.replaceChildren();if(!c)return;
 const d=pathDescriptions[c.id]||['Explore your next step','For learners interested in this course.','Follow the structured lessons and activities in this learning path.','Review the course preview for its topic outline.'];
 $('selected-path-title').textContent=d[0];
 const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;body.append(el);return el;};
 add('h4','Who this is for');add('p',d[1]);
 add('h4','What you will work on');add('p',d[2]);add('p',d[3]);
 add('h4','What your enrollment includes');
 const list=add('ul','');['Access to this one complete self-paced online course','Structured written lessons and curated official videos','Practice activities and knowledge checks','Saved lesson progress in your learner account','A DCT completion record after completing the required steps'].forEach(text=>{const li=document.createElement('li');li.textContent=text;list.append(li);});
 add('h4','How learning works');add('p',guestEligible(c,p)?'Pay on Stripe first. Once your payment is verified, use the email from checkout to create a learner account or sign in and open your classroom. Watch, read, practice and check what you know at your own pace.':'Choose your course, create or sign in to your account, then complete secure checkout or request eligible fee assistance. Once confirmed, open your classroom and work through watch, read, practice and check steps at your pace. Return through the same account to continue. Remote learners can enroll and study without scheduling an appointment.');
 add('h4',p==='sponsor'?'What your sponsorship pays for':p==='community'?'How fee assistance works':'What you pay for');
 add('p',p==='sponsor'?'You are purchasing community course seats, not enrolling yourself in the selected course. Each seat covers one learner’s enrollment. Available verified seats are allocated to eligible learners. This is not represented as a tax-deductible donation.':p==='community'?'Eligible residents of DC Wards 7 and 8 or Prince George’s County who need assistance can request access to the selected course without paying the fee. Confirm your residency and need below. The funding source is DCT’s bridge program or a confirmed sponsor.':`The current price is ${c.price??6} for this selected course—not the full catalog. The $6 year-end offer runs through December 31, 2026, Eastern time. Your enrollment continues after the offer ends.`);
 add('h4','What is separate');add('p','Vendor certification exams, exam vouchers, cloud resource charges, software subscriptions and live group instruction are separate. This purchase does not include personal coaching or a guaranteed job, exam pass or vendor credential. The DCT completion record is not a Microsoft certification.');
 const a=add('a','Read the full course preview →');a.href='/hub/courses/'+c.id+'.html';
}

function guestEligible(c,p){return guestEnabled&&p==='paid'&&guestCourseIds.has(c?.id)&&c?.checkoutReady&&c.price===6;}
function update(){
 const c=course(),p=path();
 describeSelection(c,p);
 if(p!=='paid')$('other-enrollment-options').open=true;
 $('community-fields').hidden=p!=='community';
 $('sponsor-fields').hidden=p!=='sponsor';
 $('course-detail').textContent=c?`${c.lessonCount||'Structured'} learning sections · Online · Self-paced · One course per purchase`:'';
 const price=c?.price??promotion.price??null;
 const guestReady=guestEligible(c,p);
 $('guest-checkout-panel').hidden=!guestReady;
 $('learner-account').hidden=guestReady;
 if(guestReady){
  const formatted=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c.price);
  $('guest-checkout-total').textContent=c.title+' · '+formatted+' one-time';
  $('guest-pay').textContent='Continue to Stripe · '+formatted;
  $('guest-pay').disabled=guestBusy;
 }
 $('paid-label').textContent=typeof price==='number' ? `Enroll online · ${price} one-time` : 'Enroll online · select a course for pricing';
 let ready=false,text='Choose a course to begin.',label='Choose your course';
 if(p==='sponsor'){
  ready=!!promotion.active&&courses.some(item=>item.checkoutReady);
  label=token()?'Review sponsored learning seats':'Create account or sign in to sponsor seats';
  text=ready?'Sponsor community learning seats without choosing a course for yourself.':'Sponsorship checkout is currently unavailable.';
 }else if(c){
  if(p==='paid'){
   ready=!!c.checkoutReady;
   label=token()?`Review your $${price} course →`:`Create account or sign in · Then pay $${price}`;
   text=ready?(token()?'Continue to your course-specific payment review.':'Your course is selected. Create an account or sign in below, then complete secure checkout.'):'This course is temporarily unavailable for purchase.';
  }else if(p==='community'){
   ready=!!c.communityAccessReady;
   label=token()?'Request fee assistance':'Create account or sign in for fee assistance';
   text=ready?'Eligible local learners can request tuition assistance after signing in.':'Fee assistance is temporarily unavailable.';
  }
 }
 $('reset-help').href = '/login.html?redirect=' + encodeURIComponent('/hub/enroll.html' + location.search);
 $('action-detail').textContent=text;
 $('enroll-action').textContent=label;
 $('enroll-action').disabled=busy||!ready;
}
async function confirmSponsorReturn(){const query=new URLSearchParams(location.search);if(query.get('sponsored')!=='1'||!query.get('session_id'))return;if(!token()){status('Sign in to verify your sponsorship payment.');return;}status('Verifying your sponsorship payment…');try{const data=await request('/hub/confirm-checkout',{sessionId:query.get('session_id')});if(data.confirmed!==true||data.source!=='sponsorship')throw new Error('Sponsorship payment has not been confirmed. Please try again.');status(`Thank you. Payment is verified for ${Number(data.seats)||1} sponsored community seat${Number(data.seats)===1?'':'s'}.`);query.delete('sponsored');query.delete('session_id');history.replaceState(null,'',location.pathname+(query.size?'?'+query.toString():''));}catch(e){status(e.message,true);}}
async function account(){const signed=!!token();$('account-form').hidden=signed;$('account-state').textContent=signed?'You are signed in. Your enrollment will be saved to this account.':'';if(signed){const b=document.createElement('button');b.type='button';b.textContent='Use a different account';b.onclick=()=>{localStorage.removeItem('dct_token');localStorage.removeItem('dct_user');account();update();};$('account-state').append(document.createElement('br'),b);try{const data=await request('/hub/enrollments');$('my-courses').textContent='';const list=data.courses||data.enrollments||[];if(!list.length)$('my-courses').textContent='No enrolled courses yet.';for(const c of list){const a=document.createElement('a');a.href='/hub/classroom.html?course='+encodeURIComponent(c.id||c.courseId);a.textContent=c.title||c.id||c.courseId;$('my-courses').append(a);}}catch(e){if(!e.sessionExpired)$('my-courses').textContent='Your enrollments could not be loaded. Please retry or sign in again.';}}else $('my-courses').textContent='Sign in to see your courses.';}
document.querySelectorAll('input[name="path"]').forEach(r=>r.addEventListener('change',update));$('course').addEventListener('change', () => {
 const query = new URLSearchParams(location.search);
 if ($('course').value) query.set('course', $('course').value);
 else query.delete('course');
 history.replaceState(null, '', location.pathname + (query.size ? '?' + query : ''));
 update();
 trackCourse('select_item');
});
document.querySelectorAll('input[name="auth-mode"]').forEach(r=>r.addEventListener('change',()=>{const register=document.querySelector('input[name="auth-mode"]:checked').value==='register';$('name-field').hidden=!register;$('name').required=register;$('password').autocomplete=register?'new-password':'current-password';$('password').minLength=register?8:1;$('account-button').textContent=register?'Create learner account':'Sign in';}));$('name').required=true;
if(queryOnArrival.get('resume')==='review'){
 const login=document.querySelector('input[name="auth-mode"][value="login"]');
 if(login){login.checked=true;login.dispatchEvent(new Event('change'));}
}
$('account-form').addEventListener('submit',async e=>{e.preventDefault();const mode=document.querySelector('input[name="auth-mode"]:checked').value;
 const attribution={course_id:course()?.id,enrollment_path:path(),mode};
 track('enrollment_auth_submit', attribution);
 $('account-button').disabled=true;status('Connecting your learner account…');try{const data=await request('/auth/'+mode,{email:$('email').value.trim(),password:$('password').value,name:$('name').value.trim()});if(!data.token)throw new Error('Account access could not be confirmed. Please sign in again.');localStorage.setItem('dct_token',data.token);localStorage.setItem('dct_user',JSON.stringify(data.user));$('password').value='';track(mode === 'register' ? 'sign_up' : 'login', {method: 'email', ...attribution});status('You are signed in. Continue with your enrollment.');
 await account();await confirmSponsorReturn();update();
 if(queryOnArrival.get('resume')==='review'){
  const selectedCourse=course();
  if(path()==='sponsor'){
   const seats=$('seats').value;
   if(['1','5','10','20'].includes(seats)){location.assign('/hub/checkout-review.html?sponsor=1&seats='+encodeURIComponent(seats));return;}
  }else if(path()==='paid'&&selectedCourse?.checkoutReady){
   location.assign('/hub/checkout-review.html?course='+encodeURIComponent(selectedCourse.id));return;
  }
 }}catch(e){
 if(mode==='register' && /User already exists/i.test(e.message||'')){
  const login=document.querySelector('input[name="auth-mode"][value="login"]');
  if(login){login.checked=true;login.dispatchEvent(new Event('change'));}
  $('password').value='';
  $('password').focus();
  status('You already have a DCT learner account. Please sign in with your password. If you cannot remember it, contact DCT for account support.',true);
  track('enrollment_account_exists',{step:'account',...attribution});
 }else{
  status(e.message,true);
  track('enrollment_auth_error',{step:'account',...attribution});
 }
}finally{$('account-button').disabled=false;}});
$('enroll-action').addEventListener('click',async()=>{
 const c=course(),p=path();
 if(!c&&p!=='sponsor'){status('Select a course first.');$('course').focus();return;}
 if(!token()){
  $('learner-account').scrollIntoView({behavior:'smooth',block:'start'});
  $('email').focus({preventScroll:true});
  status('Your course selection is saved. Create a learner account or sign in to continue.');
  track('enrollment_account_needed',{course_id:c?.id,enrollment_path:p});
  return;
 }if(p==='paid'){if(!c.checkoutReady){status('This course is not currently available for secure checkout.',true);return;}location.assign('/hub/checkout-review.html?course='+encodeURIComponent(c.id));return;}if(p==='sponsor'){if(!promotion.active||!courses.some(item=>item.checkoutReady)){status('Sponsorship checkout is not currently available.',true);return;}location.assign('/hub/checkout-review.html?sponsor=1&seats='+encodeURIComponent($('seats').value));return;}if(p==='community'&&(!/^[0-9]{5}$/.test($('zip').value)||!$('attestation').checked)){status('Enter a five-digit home ZIP code and confirm your residency and need for assistance.',true);return;}busy=true;update();status('Preparing your enrollment…');try{if(p==='community'){const data=await request('/hub/community-enroll',{courseId:c.id,community:$('community').value,zipCode:$('zip').value,needsAssistance:true,attestation:true});if(!data.enrolled)throw new Error('Enrollment was not confirmed. Please try again.');status(data.source==='sponsor'?'Your seat is sponsor-funded. Your classroom is ready.':'Your fee waiver is covered by DCT’s bridge program. Your classroom is ready.');const a=document.createElement('a');a.href='/hub/classroom.html?course='+encodeURIComponent(c.id);a.textContent=' Open your classroom →';$('enrollment-status').append(a);await account();}else{const data=await request(p==='sponsor'?'/hub/sponsor-checkout':'/create-checkout',p==='sponsor'?{seats:Number($('seats').value)}:{courseId:c.id});const url=new URL(data.url);if(url.origin!=='https://checkout.stripe.com')throw new Error('Secure checkout could not be verified. Please try again.');trackCourse('begin_checkout');location.assign(url.href);}}catch(e){track('checkout_error', {course_id: c.id, enrollment_path: p});status(e.message,true);}finally{busy=false;update();}});
$('guest-pay').addEventListener('click',async()=>{
 const selected=course();
 if(guestBusy||!guestEligible(selected,path()))return;
 const message=$('guest-payment-status');
 const meta={course_id:selected.id,checkout_type:'course',enrollment_path:'guest'};
 guestBusy=true;update();message.textContent='Opening secure payment…';
 try{
  track('checkout_submit',meta);
  const res=await request('/hub/guest-checkout',{courseId:selected.id,expectedCents:Math.round(selected.price*100)});
  const url=new URL(res.url);
  if(url.origin!=='https://checkout.stripe.com'||res.amount!==selected.price)throw new Error('Unable to verify the checkout price. No payment has been taken.');
  track('begin_checkout',{...meta,value:res.amount,currency:'USD',transport_type:'beacon',items:[{item_id:selected.id,item_name:selected.title,price:res.amount,quantity:1}]});
  location.assign(url.href);
 }catch(error){track('checkout_error',{...meta,step:'stripe_redirect'});message.textContent=error.message;guestBusy=false;update();}
});
(async()=>{request('/hub/guest-checkout').then(d=>{guestEnabled=d.enabled===true;guestCourseIds=new Set(Array.isArray(d.courseIds)?d.courseIds:[]);update();}).catch(()=>{});
 await account();await confirmSponsorReturn();try{const data=await request('/hub/catalog');courses=data.courses||[];promotion=data.promotion||{};$('course').textContent='';if(!courses.length)throw new Error('Enrollment is temporarily unavailable. Please check back soon.');const placeholder = document.createElement('option');placeholder.value = '';placeholder.textContent = 'Choose your course';$('course').append(placeholder);for(const c of courses){const o=document.createElement('option');o.value=c.id;o.textContent=c.title;$('course').append(o);}const selected=new URLSearchParams(location.search).get('course');if(courses.some(c=>c.id===selected))$('course').value=selected;$('course').disabled=false;$('promotion-copy').textContent=promotion.active?'Year-end blowout: $6 per course through December 31, 2026, Eastern time.':'Current course prices are shown below.';update();track('enrollment_view',{course_id:course()?.id,enrollment_path:path()});trackCourse('view_item');}catch(e){track('enrollment_load_error',{enrollment_path:path()});$('promotion-copy').textContent='We could not load current enrollment options. No payment has been taken.';const select=$('course');select.replaceChildren(new Option('Courses unavailable — please retry',''));select.disabled=true;$('enroll-action').disabled=true;status('Unable to load enrollment options. Please retry or contact DCT for assistance.',true);const retry=document.createElement('a');retry.href=location.href;retry.textContent=' Retry enrollment';$('enrollment-status').append(retry);}})();
})();
