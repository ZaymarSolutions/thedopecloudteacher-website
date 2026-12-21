// Self-contained homepage practice. Only lesson IDs and progress are stored.
(() => {
  const host = document.getElementById('skill-sprint');
  if (!host) return;
  const root = host.attachShadow({mode:'open'});
  const paths = [
    ['Build a website','cloud-fundamentals-101','Cloud Fundamentals 101','Build a public website and a virtual computer. Cloud usage can cost extra.','Website launch list',[
      ['A client wants a simple portfolio with photos and a bio. Where would you start?','Rent a server and maintain its operating system','Use static hosting for the finished files',1,'A static site serves ready-made pages. A contact form that processes messages would need a separate service.'],
      ['Which files belong in the public folder?','Only the finished page and approved images','The whole project, including private notes',0,'Make a clean publish folder. Anything served publicly can be copied.'],
      ['How do you know a visitor can see the result?','Check the file on your desktop','Open the published URL in a signed-out window',1,'Check the live URL on a phone too. Look for broken images and links before you share it.']]],
    ['Use AI at work','ai-fundamentals-everyday-ai','Everyday AI','Practice prompting, checking answers and choosing what to share.','A reusable writing prompt',[
      ['You have 30 seconds to brief your team. Which request gives AI a clearer job?','Make this better','Write three bullets for my team. Include the owner and deadline, and flag missing details.',1,'Give the reader, format and limits. A good prompt also says what to do when information is missing.'],
      ['What should you use for a practice run?','A fictional project with made-up names','An internal client file',0,'Practice with invented details. Follow your employer’s policy before using any real work material.'],
      ['The draft adds a Friday deadline that the notes never mentioned. What now?','Keep it because it sounds right','Mark the date as unconfirmed and check with the owner',1,'Compare every date and commitment with your source before sending.']]],
    ['Spot a scam','cyber-basics-stay-safer-online','Cyber Basics','Practice recognizing scams and protecting everyday accounts.','Family callback plan',[
      ['A familiar voice asks for emergency cash and says to keep it secret. First move?','Hang up and call the person on a number you already have','Ask the caller where to send money',0,'A familiar voice is not proof of identity. Pause and verify independently.'],
      ['The caller sends a new number to verify the story. Which do you use?','The new number','A saved number for a trusted relative',1,'Use a trusted contact outside the original conversation.'],
      ['A caller claiming to be your bank wants your sign-in code. What do you do?','End the call and contact the bank through its official app','Read the code aloud',0,'Keep sign-in codes private. Report the request to the bank using a trusted channel.']]],
    ['Prepare for AZ-900','az-900-azure-fundamentals','Azure Fundamentals','Build a foundation for AZ-900. Exam fees are separate.','Cloud study card',[
      ['Which service gives you the most control over the operating system?','A hosted email inbox','An infrastructure virtual machine',1,'With infrastructure as a service (IaaS), you manage the guest operating system.'],
      ['You want to deploy code without maintaining the host operating system. Which model fits?','Platform as a service','A self-managed virtual machine',0,'Platform as a service (PaaS) lets you focus on your app and its configuration.'],
      ['Your team uses a finished online email application. What is that?','IaaS','Software as a service',1,'SaaS delivers the application. The customer still manages access and how data is shared.']]]
  ];
  const cards = [
    'Create a clean publish folder. Add only approved files. Publish the site. Test the live link signed out on desktop and mobile.',
    'Use only my approved notes. Write three concise bullets for [audience]. Give each action an owner and deadline. Mark missing details as unconfirmed. List what I need to verify.',
    'Pause. End the call. Call back using a saved number. If unreachable, check with a second trusted person. Never share a sign-in code or send money under pressure.',
    'IaaS: manage the guest OS. PaaS: deploy your code on a managed platform. SaaS: use a finished app. For each model, name one access decision you still own.'
  ];
  const key='dct-sprint-v1';
  let state={};
  try {state=JSON.parse(localStorage.getItem(key))||{};} catch {}
  const topic=new URLSearchParams(location.search).get('skill');
  let i=['website','ai','scams','azure'].indexOf(topic);
  if(i<0)i=Number.isInteger(state.last)&&paths[state.last]?state.last:0;
  const progress=paths.map((p,j)=>[0,1,2,3].includes(state.done?.[j])?state.done[j]:0);
  function save(){try{localStorage.setItem(key,JSON.stringify({last:i,done:progress}));}catch{}}
  function track(event){window.DCTTrackEvent?.(event,{course_id:paths[i][1]});}
  function draw(focus=false){
    const [label,id,name,outcome,card,questions]=paths[i], n=progress[i], q=questions[n];
    const offer=Date.now()<Date.parse('2027-01-01T05:00:00Z');
    root.innerHTML=`<style>:host{--ink:#112d50;--line:#a7bed6;--wash:#eff6fc;--pop:#ffcf66;--text:#142940}${css}</style>
    <section><header><small>The Dope Cloud TeacHer · Free practice</small><h2>What do you want to do today?</h2>
    Three quick decisions. A take-home tool. No sign-in.
    <nav aria-label="Choose a skill">${paths.map((p,j)=>`<button aria-pressed="${j===i}" data-i="${j}">${p[0]}${progress[j]===3?' ✓':''}</button>`).join('')}</nav></header>
    <article><main><small>${n===3?'Practice complete':label+' · '+(n+1)+' of 3'}</small>
    <h3 tabindex="-1">${q?q[0]:card}</h3>
    ${q?`<button class="check">${q[1]}</button><button class="check">${q[2]}</button><div role="status"></div>`:`<p>${cards[i]}</p><button id="download">Save my tool (.txt)</button> <button id="again">Practice again</button>`}
    <p class="note">Progress stays in this browser when storage is available.</p></main>
    <aside><small>Your next course</small><h3>${name}</h3><p>${outcome}</p>
    <a href="/hub/courses/${id}.html">Preview the course free</a>
    <a class="buy" href="/hub/enroll.html?course=${id}">${offer?'Enroll for $6':'View price & enroll'}</a>
    <p class="note">Self-paced · One payment${offer?' · Offer ends Dec 31, 2026 (ET)':''}</p>
    <a href="/discovery.html">More free practice →</a></aside></article></section>`;
    if(focus)root.querySelector('h3').focus();
    root.querySelectorAll('nav button').forEach((b,j)=>b.onclick=()=>{i=j;save();draw(true);track('practice_choose')});
    root.querySelectorAll('a').forEach((a,j)=>a.onclick=()=>track(['practice_preview','practice_enroll','practice_explore'][j]));
    root.querySelectorAll('.check').forEach((b,j)=>b.onclick=()=>{
      const ok=j===q[3],status=root.querySelector('[role=status]');
      status.innerHTML='<p class="result">'+(ok?'Correct. ':'Try again. ')+q[4]+'</p>';
      track('practice_answer');
      if(ok){
        root.querySelectorAll('.check').forEach(el=>el.disabled=true);
        progress[i]++;save();
        if(progress[i]===3)track('practice_complete');
        const next=document.createElement('button');
        next.textContent=n===2?'Get my '+card.toLowerCase():'Next question →';
        next.onclick=()=>draw(true);status.after(next);next.focus();
      }
    });
    if(!q){
      root.getElementById('again').onclick=()=>{progress[i]=0;save();draw(true)};
      root.getElementById('download').onclick=()=>{
        const link=document.createElement('a');
        link.href='data:text/plain;charset=utf-8,'+encodeURIComponent(card+'\n\n'+cards[i]+'\n\nThe Dope Cloud TeacHer\nhttps://thedopecloudteacher.org/hub/courses/'+id+'.html');
        link.download=id+'.txt';link.click();track('practice_download');
      };
    }
  }
  const css=`:host{display:block;max-width:1120px;margin:1.35rem auto;padding:0 16px;color:var(--ink);font:16px/1.5 system-ui,sans-serif;scroll-margin-top:100px}*{box-sizing:border-box}section{border:1px solid var(--line);border-radius:22px;overflow:hidden;background:white}header{background:var(--ink);color:white;padding:clamp(18px,3vw,34px)}small{display:block;font-weight:750;font-size:12px;text-transform:uppercase;letter-spacing:.13em}h2,h3,p{margin:0 0 .55em}h2{font-size:clamp(24px,3.4vw,38px);line-height:1.14;margin:.24em 0;letter-spacing:-.035em}h3{font-size:1.3rem;line-height:1.3}nav,.row{display:flex;gap:9px;flex-wrap:wrap;margin-top:14px}button,a{font:inherit;line-height:1.35;cursor:pointer;font-weight:700;display:inline-flex;align-items:center;justify-content:center;min-height:46px;border-radius:10px;border:1px solid var(--line);background:white;color:var(--ink);text-decoration:none;padding:11px 15px;text-align:center;overflow-wrap:anywhere}nav button{flex:1 1 154px}button[aria-pressed=true],.buy{background:var(--pop);color:var(--text);border-color:var(--pop)}button:hover,a:hover{box-shadow:inset 0 0 0 2px currentColor}button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #ad5200;outline-offset:3px;box-shadow:0 0 0 3px white}article{display:grid;grid-template-columns:1.35fr 1fr}main,aside{padding:clamp(18px,3vw,32px);min-width:0}aside{background:var(--wash)}article small{margin-bottom:9px}aside a{width:100%;margin:6px 0}.note{font-size:.88rem;margin-top:9px}.check{display:block;width:100%;text-align:left;margin-top:8px}.result{border-left:4px solid var(--ink);padding:8px 12px;margin:12px 0;background:var(--wash)}@media(max-width:670px){article{display:block}nav button{flex-basis:44%;padding:8px;font-size:14px}}`;
  draw();
})();