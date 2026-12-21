// Run with Node 22.13+ from backend. Fixture content only.
const {DatabaseSync}=require('node:sqlite'),{gzipSync}=require('node:zlib'),assert=require('node:assert/strict');
const {setupGuides}=require('../digital-guides');
async function test(){
 const db=new DatabaseSync(':memory:'),routes={},mail=[],orders={};
 const app={get(){},post:(path,fn)=>routes[path.slice(12)]=fn};
 const env={STRIPE_SECRET_KEY:'sk_live_fixture',STRIPE_WEBHOOK_SECRET:'fixture'};
 let last,fail=false;
 const stripe={checkout:{sessions:{retrieve:async id=>orders[id],create:async form=>{
   last=form;return {livemode:true,url:'https://checkout.stripe.com/fixture'};
 }}}};
 const fixtures=[['glow',3900,30],['journal',1200,29],['meals',1900,20]];
 for(const [sku,price,n] of fixtures)env['GUIDE_'+sku.toUpperCase()+'_V1']=gzipSync(JSON.stringify(Array(n).fill(Array(sku==='glow'?4:5).fill('A')))).toString('base64');
 const guides=setupGuides(app,db,stripe,{ready:()=>true,send:async obj=>{if(fail)throw Error();mail.push(obj)}},env);
 async function post(path,body){let out;await routes[path]({body},{set(){return this},status(){return this},json:r=>out=r});return out}
 assert((await post('checkout',{guide:'constructor'})).unavailable);
 for(const [sku,price,n] of fixtures){
  assert(guides.ready(sku));await post('checkout',{guide:sku,price:1,remind:sku!=='journal'});
  assert.equal(last.line_items[0].price_data.unit_amount,price);
  const id='cs_live_0123456789abcdefgh'+sku;
  const s=orders[id]={id,metadata:last.metadata,payment_status:'unpaid',customer_details:{email:'reader@example.com'},currency:'usd',status:'complete',mode:'payment',livemode:true,amount_total:price,line_items:{data:[{quantity:1,amount_total:price}]},payment_intent:{status:'succeeded',currency:'usd',amount_received:price,latest_charge:{paid:true,amount_refunded:0}}};
  assert.equal((await post('open',{receipt:id})).verified,false);
  s.payment_status='paid';s.amount_total=2;await assert.rejects(guides.fulfill(id));s.amount_total=price;
  fail=true;await assert.rejects(guides.fulfill(id));fail=false;
  await Promise.all([guides.fulfill(id),guides.fulfill(id)]);
  assert.equal((await post('open',{receipt:id})).rows.length,n);
  assert(mail.at(-1).text.includes('#receipt='+id));
  if(sku==='glow'){s.payment_intent.latest_charge.refunded=true;await assert.rejects(guides.fulfill(id))}
 }
 assert.equal(mail.length,3);db.exec('UPDATE guide_orders_v1 SET created=0');await guides.tick();assert.equal(mail.length,4);
 const code=mail.at(-1).text.split('#stop=')[1].slice(0,48);await post('stop',{code});
 db.exec('UPDATE guide_orders_v1 SET retry=0');await guides.tick();assert.equal(mail.length,4);
 console.log('PASS prices, grants, failures, retry, duplicates, refunds, opt-in, opt-out');
}
test().catch(e=>{console.error(e);process.exitCode=1});