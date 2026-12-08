const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setupCourseDeliveryEmail}=require('../course-delivery-email');
const options={env:{DCT_COURSE_EMAIL_FROM:'classroom@mail.example.com',DCT_COURSE_EMAIL_RESEND_KEY:'re_fixture-not-a-key'}};
const message={to:'tester@example.com',text:'A private DCT link',orderId:'guest-order-123456789'};
test('HTTPS sends without SMTP, with a stable deduplication key and the DCT reply address',async()=>{
 let received;
 const mail=setupCourseDeliveryEmail({...options,fetchImpl:async(url,request)=>{
  received={url,request};
  return {ok:true,json:async()=>({id:'fixture-id'})};
 }});
 assert(mail.ready()); assert(await mail.send(message));
 assert.equal(received.url,'https://api.resend.com/emails');
 assert.equal(received.request.redirect,'error');
 assert.equal(received.request.headers['Idempotency-Key'],'dct-guest-course/'+message.orderId);
 const sent=JSON.parse(received.request.body);
 assert.deepEqual(sent.to,[message.to]);
 assert.equal(sent.reply_to,'thedopecloudteacher@gmail.com');
 assert.equal(sent.text,message.text);
});
test('does not claim successful email if sender is missing, provider denies, or response has no id',async()=>{
 const empty=setupCourseDeliveryEmail({env:{}});
 assert(!empty.ready());await assert.rejects(empty.send(message));
 for(const response of [{ok:false},{ok:true,json:async()=>({})}]){
  const mail=setupCourseDeliveryEmail({...options,fetchImpl:async()=>response});
  await assert.rejects(mail.send(message));
 }
});
