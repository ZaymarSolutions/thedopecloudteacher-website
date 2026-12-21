'use strict';

const mailbox=/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

function setupCourseDeliveryEmail({env=process.env,transporter,fetchImpl=globalThis.fetch}={}){
 const from=env.DCT_COURSE_EMAIL_FROM?.trim();
 const key=env.DCT_COURSE_EMAIL_RESEND_KEY?.trim();
 const reply='thedopecloudteacher@gmail.com';
 const smtpFrom=env.EMAIL_FROM||env.SMTP_USER;
 const apiReady=()=>typeof fetchImpl==='function'&&key?.startsWith('re_')&&mailbox.test(from||'');
 const smtpReady=()=>!!(transporter&&smtpFrom&&env.SMTP_USER&&env.SMTP_PASSWORD);
 const ready=()=>!!(apiReady()||smtpReady());
 async function send({to,text,orderId,subject='Open your DCT course'}){
  if(!mailbox.test(to||'')||!/^[-a-zA-Z0-9]{16,64}$/.test(orderId||''))throw new Error('Invalid course email request.');
  if(/[\r\n]/.test(subject))throw Error('Invalid subject');
  if(apiReady()){
   const response=await fetchImpl('https://api.resend.com/emails',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'dct-guest-course/'+orderId},
    body:JSON.stringify({from:'The Dope Cloud TeacHer <'+from+'>',to:[to],reply_to:reply,subject,text})
   });
   if(!response.ok)throw new Error('Course email provider did not accept delivery.');
   const data=await response.json();
   if(typeof data.id!=='string'||!data.id.length)throw new Error('Course email provider did not confirm acceptance.');
   return true;
  }
  if(smtpReady()){
   const result=await transporter.sendMail({from:smtpFrom,to,replyTo:reply,subject,text});
   if(result.accepted?.some(address=>address.toLowerCase()===to.toLowerCase()))return true;
  }
  throw new Error('Course email provider did not accept delivery.');
 }
 return {ready,send};
}
module.exports={setupCourseDeliveryEmail};
