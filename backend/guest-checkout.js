const {randomBytes,createHmac,timingSafeEqual}=require('node:crypto');
const rateLimit=require('express-rate-limit');
const {setupCourseDeliveryEmail}=require('./course-delivery-email');
const {sections,coursePrice,checkoutReady}=require('./learning-offer');
const {COURSE_CHECKOUT_COPY:COURSE}=require('./course-checkout-copy');

const idPattern=/^[a-f0-9]{48}$/;
const sessionPattern=/^cs_test_[A-Za-z0-9]{10,180}$/;
const normalizeEmail=value=>typeof value==='string'?value.trim().toLowerCase():'';
const goodEmail=value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)&&value.length<=254;
const processorId=value=>typeof value==='string'?value:value?.id;
function createClaimKey(secret,id) {return createHmac('sha256',secret).update('dct-guest-course:v1:'+id).digest('hex');}
function matchesClaim(secret,id,key){
 return idPattern.test(id||'') && typeof key==='string' && /^[a-f0-9]{64}$/.test(key) && timingSafeEqual(Buffer.from(key,'hex'),Buffer.from(createClaimKey(secret,id),'hex'));
}
function matchesPaymentBinding(payment,purchase,course,guest){
 if(payment.metadata?.courseId!==course.id)return false;
 if(payment.metadata?.guestCourseId){
  return guest?.guest_id===payment.metadata.guestCourseId &&
   String(guest.claimed_user_id)===String(purchase.user_id) &&
   guest.course_id===course.id && guest.intent_id===payment.id;
 }
 return String(payment.metadata?.userId)===String(purchase.user_id);
}
function checkSession(session,row){
 const email=normalizeEmail(session.customer_details?.email);
 if(session.id!==row.session_id || session.livemode!==false || session.mode!=='payment' ||
    session.status!=='complete' || session.payment_status!=='paid' || session.currency!=='usd' ||
    session.metadata?.guestCourseId!==row.guest_id || session.metadata?.courseId!==row.course_id ||
    session.amount_total!==row.amount_cents || session.metadata?.expectedAmountCents!==String(row.amount_cents) ||
    !goodEmail(email) || !processorId(session.payment_intent))throw new Error('Payment is not verified yet.');
 return email;
}
function checkIntent(payment,row){
 const charge=payment.latest_charge;
 if(payment.livemode!==false || payment.status!=='succeeded' || payment.currency!=='usd' ||
    payment.amount_received!==row.amount_cents || payment.metadata?.expectedAmountCents!==String(row.amount_cents) ||
    payment.metadata?.guestCourseId!==row.guest_id || payment.metadata?.courseId!==row.course_id ||
    charge?.livemode!==false || charge.paid!==true || charge.refunded || charge.disputed || charge.amount_refunded!==0){
  throw new Error('Payment is not currently eligible for course access.');
 }
}
function setupGuestCheckout(app,db,stripe,authenticateToken,slugs,{transporter,env=process.env}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS guest_course_orders (
  guest_id TEXT PRIMARY KEY, course_id TEXT NOT NULL, amount_cents INTEGER NOT NULL,
  session_id TEXT UNIQUE, intent_id TEXT UNIQUE, claimed_user_id INTEGER,
  delivery_state TEXT NOT NULL DEFAULT 'pending', delivery_attempt_at INTEGER
 )`);
 const origin='https://dct-stripe-test-backend-sandbox.up.railway.app';
 const frontendOrigins=new Set([origin]);
 const invitation=env.DCT_GUEST_TEST_INVITATION;
 const testMail=env.DCT_GUEST_TEST_RECIPIENT;
 const inviteOk=value=>typeof value==='string'&&typeof invitation==='string'&&/^[a-f0-9]{32}$/.test(value)&&/^[a-f0-9]{32}$/.test(invitation)&&timingSafeEqual(Buffer.from(value,'hex'),Buffer.from(invitation,'hex'));
 const secret=env.DCT_GUEST_CLAIM_SECRET;
 const delivery=setupCourseDeliveryEmail({env,transporter});
 const ready=()=>env.DCT_GUEST_CHECKOUT_ENABLED==='true'&&typeof secret==='string'&&secret.length>=32&&checkoutReady(stripe,env)&&inviteOk(invitation);
 const headers=(req,res,next)=>{res.set('Cache-Control','private, no-store');next();};
 const throttle=rateLimit({windowMs:10*60*1000,max:24,standardHeaders:true,legacyHeaders:false});
 const bySession=db.prepare('SELECT * FROM guest_course_orders WHERE session_id=?');
 const pageUrl=(site=origin)=>site+'/hub/claim-course.html';
 const reference=(sessionId,key,site)=>pageUrl(site)+'#order='+encodeURIComponent(sessionId)+'&key='+key;
 const paid=async row=>{
  if(!row)throw new Error('Payment could not be found.');
  const session=await stripe.checkout.sessions.retrieve(row.session_id);
  const email=checkSession(session,row);
  const intent=await stripe.paymentIntents.retrieve(processorId(session.payment_intent),{expand:['latest_charge']});
  checkIntent(intent,row);
  return {session,email,intent};
 };
 app.get('/api/hub/guest-checkout',headers,(_req,res)=>res.json({enabled:ready()}));
 app.post('/api/hub/guest-checkout',headers,throttle,async(req,res)=>{
  if(!ready())return res.status(503).json({error:'Guest checkout is temporarily unavailable.'});
  const site=req.get('origin'); if(!frontendOrigins.has(site))return res.status(403).json({error:'Open checkout from the DCT site.'});
  const {courseId,expectedCents,testInvite}=req.body||{};
  if(!inviteOk(testInvite))return res.status(403).json({error:'A valid checkout test invitation is required.'});
  if(courseId!=='cloud-fundamentals-101'||!slugs.has(courseId))return res.status(400).json({error:'Choose an available course.'});
  const course=db.prepare("SELECT c.title,p.html FROM courses c JOIN private_course_content p ON p.course_id=c.id WHERE c.id=? AND c.status='active'").get(courseId);
  const amount=Math.round(coursePrice(courseId)*100);
  if(!course||sections(course.html).length<2||!Number.isSafeInteger(amount)||amount<=0)return res.status(503).json({error:'This course is not ready for checkout.'});
  if(amount!==expectedCents)return res.status(409).json({error:'The price changed. Refresh the page to see the current price before checking out.'});
  const id=randomBytes(24).toString('hex');
  const key=createClaimKey(secret,id);
  const metadata={guestCourseId:id,courseId,expectedAmountCents:String(amount)};
  try{
   db.prepare('INSERT INTO guest_course_orders (guest_id,course_id,amount_cents) VALUES (?,?,?)').run(id,courseId,amount);
   const session=await stripe.checkout.sessions.create({
    mode:'payment',payment_method_types:['card'],...(goodEmail(testMail)&&delivery.ready()?{customer_email:testMail}:{}),
    line_items:[{quantity:1,price_data:{currency:'usd',unit_amount:amount,product_data:{name:course.title,description:COURSE[courseId]}}}],
    metadata,payment_intent_data:{metadata},
    success_url:pageUrl(site)+'?order={CHECKOUT_SESSION_ID}#key='+key,
    cancel_url:site+'/hub/enroll.html?course='+encodeURIComponent(courseId)+'&canceled=true',
   },{idempotencyKey:'dct-guest:'+id});
   db.prepare('UPDATE guest_course_orders SET session_id=? WHERE guest_id=?').run(session.id,id);
   if(session.livemode!==false || !sessionPattern.test(session.id) || new URL(session.url).origin!=='https://checkout.stripe.com')return res.status(503).json({error:'Stripe test checkout is unavailable. No payment has been taken.'});
   return res.json({url:session.url,currency:'USD',amount:amount/100});
  }catch(_){return res.status(503).json({error:'Could not open Stripe. No payment has been taken. Please try again.'});}
 });
 async function findProof(input){
  if(!secret||!sessionPattern.test(input?.order||''))return null;
  const row=bySession.get(input.order);
  return row&&matchesClaim(secret,row.guest_id,input.key)?row:null;
 }
 app.post('/api/hub/guest-status',headers,throttle,async(req,res)=>{
  const row=await findProof(req.body);
  if(!row)return res.status(403).json({error:'Use the private classroom link provided after checkout or in your email.'});
  try{
   const {email}=await paid(row);
   const course=db.prepare('SELECT title FROM courses WHERE id=?').get(row.course_id);
   res.json({confirmed:true,email,courseId:row.course_id,title:course?.title||'DCT course',claimed:!!row.claimed_user_id});
  }catch(_){res.status(409).json({error:'We could not verify your payment yet. Do not pay again. Retry or contact DCT with your receipt.'});}
 });
 app.post('/api/hub/guest-claim',headers,throttle,authenticateToken,async(req,res)=>{
  const row=await findProof(req.body);
  if(!row)return res.status(403).json({error:'Use the private classroom link provided after checkout or in your email.'});
  try{
   const {email,intent}=await paid(row);
   const account=db.prepare('SELECT id,email FROM users WHERE id=?').get(req.user.userId);
   if(!account||normalizeEmail(account.email)!==email)return res.status(403).json({error:'Use the same email address you entered at Stripe.'});
   const result=db.transaction(()=>{
    const current=bySession.get(row.session_id);
    if(current.claimed_user_id)return {first:false,ok:current.claimed_user_id===account.id&&current.intent_id===intent.id};
    const existing=db.prepare('SELECT id FROM purchases WHERE stripe_payment_id=?').get(intent.id);
    if(existing)return {first:false,ok:false};
    db.prepare('UPDATE guest_course_orders SET claimed_user_id=?,intent_id=? WHERE guest_id=?').run(account.id,intent.id,row.guest_id);
    db.prepare("INSERT INTO purchases (user_id,product_type,product_id,stripe_payment_id,amount,status) VALUES (?,'course',?,?,?,'active')").run(account.id,row.course_id,intent.id,row.amount_cents/100);
    return {first:true,ok:true};
   })();
   if(!result.ok)return res.status(409).json({error:'This purchase is already linked. Contact DCT if you need help.'});
   res.json({confirmed:true,courseId:row.course_id,paidNow:result.first,amount:row.amount_cents/100,currency:'USD',order:row.guest_id});
  }catch(_){res.status(409).json({error:'We could not link your purchase yet. Do not pay again. Retry or contact DCT with your receipt.'});}
 });
 async function sendClaimLink(session){
  if(!session?.metadata?.guestCourseId)return false;
  if(session.payment_status!=='paid')return true;
  const row=bySession.get(session.id);
  if(!row||!secret)throw new Error('Guest course delivery unavailable.');
  if(!delivery.ready()||!goodEmail(testMail))return true; // Explicitly browser-only until a protected Resend key and an approved recipient are configured.
  if(row.delivery_state==='sent')return true;
  const verified=await paid(row);
  if(verified.email!==normalizeEmail(testMail))return true;
  const now=Date.now();
  if(!db.prepare("UPDATE guest_course_orders SET delivery_state='working',delivery_attempt_at=? WHERE guest_id=? AND delivery_state!='sent' AND (delivery_state!='working' OR delivery_attempt_at<?)").run(now,row.guest_id,now-5*60*1000).changes)throw new Error('Guest delivery is already in progress.');
  try{
   const url=reference(row.session_id,createClaimKey(secret,row.guest_id),origin);
   await delivery.send({to:verified.email,orderId:row.guest_id,text:'Thank you for your DCT purchase. Open this private link to connect your payment to a learner account and open your classroom:\n\n'+url+'\n\nUse the same email address you entered at checkout. You do not need to pay again. Questions? Email thedopecloudteacher@gmail.com.'});
   db.prepare("UPDATE guest_course_orders SET delivery_state='sent' WHERE guest_id=?").run(row.guest_id);
  }catch(error){db.prepare("UPDATE guest_course_orders SET delivery_state='pending' WHERE guest_id=?").run(row.guest_id);throw error;}
  return true;
 }
 return {sendClaimLink};
}
module.exports={setupGuestCheckout,createClaimKey,matchesClaim,matchesPaymentBinding,checkSession,checkIntent};
