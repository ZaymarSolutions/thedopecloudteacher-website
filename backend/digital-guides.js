'use strict';
const {gunzipSync}=require('node:zlib');
const {randomBytes,createHash}=require('node:crypto');
const items={
 glow:['30-Day Tech Glow-Up',3900,30,'thedopecloudteacher.org',['Reopen your project brief and check your file permissions.','Review your test log and choose a portfolio improvement.']],
 meals:['Four Weeks of Real Food on a Real Budget',1900,20,'askdogood.com',['Check your pantry before completing your shopping list.','Pick your next five dinners and compare your weekly totals.']],
 journal:['Starting From Scratch • Companion Journal',1200,29,'askdogood.com',['Choose a chapter that feels right for today. A single sentence is enough.','Revisit one reflection or simply take a quiet pause.']]
};
function unpack(env){
 const result={};
 for(const [id,item] of Object.entries(items)){
  try{
   const rows=JSON.parse(gunzipSync(Buffer.from(env['GUIDE_'+id.toUpperCase()+'_V1'],'base64')).toString());
   if(rows.length===item[2]&&rows.every(r=>Array.isArray(r)&&r.length===(id==='glow'?4:5)&&r.every(v=>typeof v==='string'&&v.trim())))result[id]=rows;
  }catch{ /* A missing edition must not take other services offline. */ }
 }
 return result;
}
function setupGuides(app,db,stripe,mail,env=process.env){
 const content=unpack(env);
 const get=id=>typeof id==='string'&&Object.hasOwn(items,id)?items[id]:null;
 const ready=id=>!!(get(id)&&content[id]&&stripe&&mail.ready()&&env.STRIPE_WEBHOOK_SECRET&&/^sk_live_/.test(env.STRIPE_SECRET_KEY||''));
 db.exec(`CREATE TABLE IF NOT EXISTS guide_orders_v1(
 sid TEXT PRIMARY KEY, sku TEXT NOT NULL, cents INTEGER NOT NULL, created INTEGER NOT NULL,
 optin INTEGER NOT NULL, stopcode TEXT UNIQUE NOT NULL, delivered INTEGER DEFAULT 0,
 reminders INTEGER DEFAULT 0, retry INTEGER DEFAULT 0, state TEXT DEFAULT 'paid')`);
 const one=sid=>db.prepare('SELECT * FROM guide_orders_v1 WHERE sid=?').get(sid);
 const url=id=>'https://'+get(id)[3]+'/workbooks.html?guide='+id;
 const key=(sid,step)=>createHash('sha256').update(sid+'-'+step).digest('hex').slice(0,48);
 async function paid(sid){
   if(typeof sid!=='string'||!/^cs_live_[A-Za-z0-9]{16,240}$/.test(sid)||!stripe)throw Error('Invalid receipt');
   const s=await stripe.checkout.sessions.retrieve(sid,{expand:['payment_intent.latest_charge','line_items']});
   const id=s.metadata?.guideV1,p=get(id),pi=s.payment_intent,c=pi?.latest_charge,line=s.line_items?.data?.[0];
   if(!p||!content[id]||s.id!==sid||!s.livemode||s.status!=='complete'||s.mode!=='payment'||s.payment_status!=='paid'||
     s.currency!=='usd'||s.amount_total!==p[1]||s.line_items?.has_more||s.line_items?.data?.length!==1||line?.quantity!==1||
     line.amount_total!==p[1]||pi?.status!=='succeeded'||pi.amount_received!==p[1]||pi.currency!=='usd'||!c?.paid||c.refunded||c.disputed||c.amount_refunded!==0||!s.customer_details?.email){
     if(c?.refunded||c?.disputed||c?.amount_refunded>0)db.prepare("UPDATE guide_orders_v1 SET state='reversed',optin=0 WHERE sid=?").run(sid);
     throw Error('Receipt not verified');
   }
   db.prepare('INSERT OR IGNORE INTO guide_orders_v1 (sid,sku,cents,created,optin,stopcode) VALUES (?,?,?,?,?,?)')
    .run(sid,id,p[1],Date.now(),s.metadata.remind==='yes'?1:0,randomBytes(24).toString('hex'));
   const order=one(sid);
   if(order.sku!==id||order.state!=='paid')throw Error('Order inactive');
   return {order,to:s.customer_details.email};
 }
 const pending=new Map();
 function send(record,step=0){
   const {order:{sid},to}=record;
   if(pending.has(sid))return pending.get(sid);
   const task=Promise.resolve().then(async()=>{
    const o=one(sid),id=o.sku,p=get(id);
    if(o.state!=='paid'||(step?(!o.optin||o.reminders!==step-1||!o.delivered):o.delivered))return;
    const text=[step?p[4][step-1]:'Thank you for purchasing '+p[0]+'. Your personal workbook is ready.',
     'Open your workbook on any device. Keep this private link for future access. Do not forward it.',
     url(id)+'#receipt='+sid,
     'Print or save as PDF from the workbook. Progress stays on each device.',
     o.optin?'Stop optional reminders at any time: '+url(id)+'#stop='+o.stopcode:'',
     'Sold by The Dope Cloud TeacHer. For help, reply to this email.'].filter(Boolean).join('\n\n');
    await mail.send({to,text,orderId:key(sid,step),subject:(step?'Your optional check-in • ':'Your workbook • ')+p[0]});
    db.prepare(step?'UPDATE guide_orders_v1 SET reminders=reminders+1 WHERE sid=?':'UPDATE guide_orders_v1 SET delivered=1 WHERE sid=?').run(sid);
   }).finally(()=>pending.delete(sid));
   pending.set(sid,task);return task;
 }
 const fulfill=async sid=>send(await paid(sid));
 app.get('/api/guides/available',(req,res)=>res.set('Cache-Control','no-store').json(Object.keys(items).filter(ready)));
 app.post('/api/guides/checkout',async(req,res)=>{
  const id=req.body?.guide,p=get(id);
  if(!ready(id))return res.status(503).json({unavailable:true});
  try{
   const session=await stripe.checkout.sessions.create({mode:'payment',payment_method_types:['card'],
    line_items:[{quantity:1,price_data:{currency:'usd',unit_amount:p[1],product_data:{name:p[0],description:'Interactive and printable digital workbook • Sold by The Dope Cloud TeacHer'}}}],
    metadata:{guideV1:id,remind:req.body.remind===true?'yes':'no'},
    success_url:url(id)+'#receipt={CHECKOUT_SESSION_ID}',cancel_url:url(id)+'&cancel=1'});
   if(!session.livemode||!session.url?.startsWith('https://checkout.stripe.com/'))throw Error();
   res.json({url:session.url});
  }catch{res.status(503).json({unavailable:true})}
 });
 app.post('/api/guides/open',async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  try{
    const record=await paid(req.body?.receipt);
    send(record).catch(()=>console.warn('Guide delivery queued for retry'));
    res.json({id:record.order.sku,rows:content[record.order.sku]});
  }catch{res.status(403).json({verified:false})}
 });
 app.post('/api/guides/stop',(req,res)=>{
   const code=req.body?.code;
   if(typeof code==='string'&&/^[a-f0-9]{48}$/.test(code))db.prepare('UPDATE guide_orders_v1 SET optin=0 WHERE stopcode=?').run(code);
   res.json({ok:true});
 });
 async function tick(){
  const now=Date.now(),day=86400000;
  const rows=db.prepare("SELECT * FROM guide_orders_v1 WHERE state='paid' AND retry<? AND (delivered=0 OR (optin=1 AND reminders<2 AND created<=? - CASE reminders WHEN 0 THEN 3 ELSE 10 END * 86400000)) LIMIT 25").all(now,now);
  for(const row of rows){
    const step=row.delivered?row.reminders+1:0;
    if(!db.prepare('UPDATE guide_orders_v1 SET retry=? WHERE sid=? AND retry<?').run(now+(step?day:1800000),row.sid,now).changes)continue;
    try{await send(await paid(row.sid),step)}catch{console.warn('Workbook receipt or email check failed')}
  }
 }
 return {fulfill,tick,ready};
}
module.exports={setupGuides,unpack};