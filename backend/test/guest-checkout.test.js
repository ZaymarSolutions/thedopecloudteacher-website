const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createClaimKey,matchesClaim,matchesPaymentBinding,checkSession,checkIntent}=require('../guest-checkout');
const id='b'.repeat(48),secret='fake-test-secret-'+('9'.repeat(32)),course='cloud-fundamentals-101';
const row={guest_id:id,session_id:'cs_live_abcdefghijklmnopqrstuvwxyz',course_id:course,amount_cents:600};
const meta={guestCourseId:id,courseId:course,expectedAmountCents:'600'};
const session={id:row.session_id,livemode:true,mode:'payment',status:'complete',payment_status:'paid',currency:'usd',metadata:meta,amount_total:600,customer_details:{email:'QA@EXAMPLE.COM'},payment_intent:'pi_abcdefgh'};
const charge={livemode:true,paid:true,refunded:false,disputed:false,amount_refunded:0};
const intent={id:session.payment_intent,livemode:true,status:'succeeded',currency:'usd',amount_received:600,metadata:meta,latest_charge:charge};
test('guest claim requires the matching secret and order',()=>{
 const k=createClaimKey(secret,id);
 assert(matchesClaim(secret,id,k));
 for(const [wrongId,key] of [[id,'a'.repeat(64)],[id,'abc'],['a'.repeat(48),k],['',k],[id,null]])assert(!matchesClaim(secret,wrongId,key));
});
test('verified exactly $6 in live mode for the booked course',()=>{
 assert.equal(checkSession(session,row),'qa@example.com');
 assert.doesNotThrow(()=>checkIntent(intent,row));
 for(const change of [{livemode:false},{amount_total:599},{currency:'cad'},{payment_status:'unpaid'},{status:'open'},{metadata:{...meta,guestCourseId:'c'.repeat(48)}},{metadata:{...meta,courseId:'other'}}]){
  assert.throws(()=>checkSession({...session,...change},row));
 }
 for(const change of [{livemode:false},{amount_received:599},{status:'processing'},{latest_charge:{...charge,amount_refunded:1}},{latest_charge:{...charge,refunded:true}},{latest_charge:{...charge,disputed:true}},{latest_charge:{...charge,livemode:false}}]){
  assert.throws(()=>checkIntent({...intent,...change},row));
 }
});
test('guest intent unlocks only the single linked learner and leaves legacy buyers supported',()=>{
 const p={user_id:12}; const g={guest_id:id,claimed_user_id:12,course_id:course,intent_id:intent.id};
 assert(matchesPaymentBinding(intent,p,{id:course},g));
 assert(!matchesPaymentBinding(intent,p,{id:course},null));
 assert(!matchesPaymentBinding(intent,{user_id:16},{id:course},g));
 assert(!matchesPaymentBinding(intent,p,{id:'other'},g));
 assert(!matchesPaymentBinding(intent,p,{id:course},{...g,intent_id:'pi_other'}));
 assert(matchesPaymentBinding({metadata:{courseId:course,userId:'12'}},p,{id:course}));
});
test('guest checkout, paid claim, and delivery form one account-safe flow',async(t)=>{
 const express=require('express');
 let Database;
 try{
  const {DatabaseSync}=require('node:sqlite');
  Database=class extends DatabaseSync {
   transaction(operation){return ()=>{this.exec('BEGIN');try{const result=operation();this.exec('COMMIT');return result;}catch(error){this.exec('ROLLBACK');throw error;}};}
  };
 } catch(_){Database=require('better-sqlite3');}
  const {setupGuestCheckout}=require('../guest-checkout');
 const db=new Database(':memory:');
 db.exec(`CREATE TABLE courses(id TEXT PRIMARY KEY,title TEXT,status TEXT);
 CREATE TABLE private_course_content(course_id TEXT,html TEXT);
 CREATE TABLE users(id INTEGER PRIMARY KEY,email TEXT);
 CREATE TABLE purchases(id INTEGER PRIMARY KEY,user_id INTEGER,product_type TEXT,product_id TEXT,stripe_payment_id TEXT,amount REAL,status TEXT)`);
 db.prepare("INSERT INTO courses VALUES (?,?,'active')").run(course,'Cloud Fundamentals 101');
 db.prepare("INSERT INTO private_course_content VALUES (?,?)").run(course,'<h2 id="first">First</h2><h2 id="second">Second</h2>');
 db.exec("INSERT INTO users VALUES (1,'other@example.com'),(2,'buyer@example.com'),(3,'buyer@example.com')");
 let sessionCreated, emailMessages=[];
 const fakeStripe={checkout:{sessions:{
  create:async(params)=>{sessionCreated=params;return {livemode:true,id:row.session_id,url:'https://checkout.stripe.com/c/pay/qa'};},
  retrieve:async()=>({...session,amount_total:Number(sessionCreated.metadata.expectedAmountCents),customer_details:{email:'buyer@example.com'},metadata:sessionCreated.metadata})
 }},paymentIntents:{retrieve:async()=>({...intent,amount_received:Number(sessionCreated.metadata.expectedAmountCents),metadata:sessionCreated.metadata})}};
 const app=express();app.use(express.json());
 const guest=setupGuestCheckout(app,db,fakeStripe,(req,res,next)=>{
  const id=Number(req.get('X-Test-User'));
  if(!id)return res.sendStatus(401);
  req.user={userId:id};next();
 },new Set([course,'az-900-azure-fundamentals']),{transporter:{sendMail:async m=>{emailMessages.push(m);return {accepted:[m.to]};}},
 env:{DCT_GUEST_CHECKOUT_ENABLED:'true',DCT_GUEST_CLAIM_SECRET:secret,EMAIL_FROM:'tested@example.com',SMTP_USER:'tested@example.com',SMTP_PASSWORD:'fixture',STRIPE_WEBHOOK_SECRET:'fixture',JWT_SECRET:'fixture'}});
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 t.after(()=>{server.close();db.close();});
 const url='http://127.0.0.1:'+server.address().port+'/api/hub/';
 const post=(route,body,user,origin='https://thedopecloudteacher.org')=>fetch(url+route,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(user?{'X-Test-User':String(user)}:{})},body:JSON.stringify(body)});
 const {coursePrice}=require('../learning-offer');
 const quote={courseId:course,expectedCents:coursePrice(course)*100};
 if(quote.expectedCents!==600){
  assert.deepEqual(await (await fetch(url+'guest-checkout')).json(),{enabled:false,courseIds:[]});
  assert.equal((await post('guest-checkout',quote)).status,409);
  return;
 }
 assert.deepEqual(await (await fetch(url+'guest-checkout')).json(),{enabled:true,courseIds:[course]});
 assert.equal((await post('guest-checkout',{...quote,courseId:'az-900-azure-fundamentals'})).status,400);
 assert.equal((await post('guest-checkout',quote,null,'https://other.example')).status,403);
 assert.equal((await post('guest-checkout',{...quote,expectedCents:1})).status,409);
 assert.equal((await post('guest-checkout',quote)).status,200);
 assert.equal(sessionCreated.mode,'payment');assert(!sessionCreated.customer_email);
 const address=new URL(sessionCreated.success_url);
 const proof={order:row.session_id,key:new URLSearchParams(address.hash.slice(1)).get('key')};
 assert.equal((await post('guest-status',{...proof,key:'a'.repeat(64)})).status,403);
 assert.equal((await (await post('guest-status',proof)).json()).email,'buyer@example.com');
 assert.equal((await post('guest-claim',proof,1)).status,403);
 assert.equal((await (await post('guest-claim',proof,2)).json()).paidNow,true);
 assert.equal((await (await post('guest-claim',proof,2)).json()).paidNow,false);
 assert.equal((await post('guest-claim',proof,3)).status,409);
 assert.equal(db.prepare('SELECT count(*) AS n FROM purchases').get().n,1);
 const event={...session,metadata:sessionCreated.metadata};
 assert(await guest.sendClaimLink(event));
 assert(await guest.sendClaimLink(event));
 assert.equal(emailMessages.length,1);
 assert.equal(emailMessages[0].to,'buyer@example.com');
 assert(emailMessages[0].text.includes(proof.key));
});
