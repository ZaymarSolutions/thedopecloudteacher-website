'use strict';
(()=>{
const api='https://energetic-endurance-production.up.railway.app/api/guides/';
const view=document.getElementById('view'),msg=document.getElementById('msg'),by=id=>document.getElementById(id);
const params=new URLSearchParams(location.search),frag=new URLSearchParams(location.hash.slice(1));
const brand=document.body.className==='d'?'dct':'adg';
const books={
 glow:['30-Day Tech Glow-Up',39,'Build a portfolio project you can explain.','Make a simple web page, practice safer AI use and turn your work into a case study. No coding experience needed.',
 ['Days 1–7 • Protect your accounts and plan a project','Days 8–14 • Draft with AI, verify claims and build a spreadsheet','Days 15–21 • Write, style and test a website','Days 22–30 • Document your work and practice the interview'],
 'Try Day 12','Enter 20, 15 and 10 in cells B2 to B4. In B5 type =SUM(B2:B4). Change 15 to 25. Did the total move from 45 to 55? If it stayed put, check whether the minutes were entered as text.',
 'Allow 15–30 minutes most days. You’ll need a computer, a plain-text editor and a spreadsheet for the builds. No paid cloud account required. Self-guided, with no live classes, exam voucher or vendor credential.'],
 meals:['Four Weeks of Real Food on a Real Budget',19,'Plan twenty dinners without starting from scratch every night.','Choose two or four servings. Get four combined shopping lists, pantry checkboxes, a price calculator and ingredient swaps.',
 ['Week 1 • Black beans, cabbage and skillet dinners','Week 2 • Lentils, potatoes and lemon chickpeas','Week 3 • Ginger, noodles and quick rice bowls','Week 4 • Sweet potatoes, greens and pantry staples'],
 'Try a shopping shortcut','Compare the total price of what you must buy, even when a recipe needs half a package. A $4 bag used over two dinners still takes $4 at checkout. Check your pantry first, then enter package totals.',
 'Five dinners per week. Most are plant-forward. Some recipes contain eggs, fish, dairy, wheat, peanuts or soy. Prices and savings depend on your store.'],
 journal:['Starting From Scratch • Companion Journal',12,'Make room for your own story.','Walk alongside all 29 chapters of RoSeé Murphy’s memoir. Each page has a scripture reference, a reflection, a writing practice, a prayer and room to write on paper.',
 ['Remember the girl before the basement','Name what survival taught you','Explore work, identity, boundaries and loss','Choose what you want to carry forward'],
 'A moment to try','Write two sentences beginning “For years I carried…” and “This month I can set down…” You can keep both answers private. No one else needs to read them.',
 'A standalone, faith-centered companion. The memoir is sold separately. Includes themes of grief and difficult relationships. Skip any page. This is a reflective resource, not counseling.']
};
const allowed=brand==='dct'?['glow']:['meals','journal'];
const id=allowed.includes(params.get('guide'))?params.get('guide'):allowed[0];
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const link=k=>'/workbooks.html?guide='+k;
async function request(path,body){
 const r=await fetch(api+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)});
 if(!r.ok)throw Error('Unavailable');return r.json();
}
function shop(){
 const [name,price,headline,desc,parts,sample,example,notes]=books[id];
 msg.textContent=params.has('cancel')?'Checkout canceled. You can return whenever you’re ready.':'';
 view.innerHTML=`<section class="hero"><small>${brand==='adg'?'AskDoGood':'The Dope Cloud TeacHer'} · Digital workbook</small><h1>${name}</h1><p>${desc}</p><a class="button primary" href="#order">See what’s included · $${price}</a></section>
 <div class="grid"><section class="panel"><small>Inside your workbook</small><h2>${headline}</h2><ul>${parts.map(x=>'<li>'+x+'</li>').join('')}</ul>
 <blockquote><b>${sample}</b><p>${example}</p></blockquote><p class="hint">${notes}</p></section>
 <section class="panel" id="order"><small>Personal digital edition</small><p><span class="price">$${price}</span> USD · one payment</p>
 <p>Read online, save a PDF or print at home. After payment, use the private link on screen or in your email. No subscription or account required.</p>
 <p class="hint">Sold and delivered by The Dope Cloud TeacHer${brand==='adg'?' for AskDoGood':''}. Payment by Stripe.</p>
 <label class="hint"><input type="checkbox" id="remind"> Email me two optional workbook reminders, around days 3 and 10. I can stop them at any time.</label>
 <button id="buy" class="primary" disabled>Checking availability…</button><p id="notice" role="status"></p>
 <details><summary>What gets saved?</summary>Completion marks stay on this device if browser storage is available. Print worksheets to write on them. We never ask for private journal entries.</details>
 <details><summary>Lost your access email?</summary>Check your spam folder, then contact order support below with the email used to pay. Please don’t send card numbers or order links.</details>
 ${id==='journal'?'<a href="https://a.co/d/0fmPHyiV">Find the original memoir on Amazon</a>':''}</section></div>
 <div class="panel"><small>Explore more</small>${allowed.filter(x=>x!==id).map(x=>'<p><a href="'+link(x)+'">'+books[x][0]+' · $'+books[x][1]+'</a></p>').join('')}<a href="${brand==='dct'?'/#skill-sprint':'/one-cart'}">Try a free activity first →</a></div>`;
 const buy=by('buy'),notice=by('notice');
 request('available').then(list=>{
   if(!list.includes(id))throw Error();
   buy.disabled=false;buy.textContent='Continue to Stripe · $'+price;
 }).catch(()=>{buy.textContent='Checkout unavailable';notice.textContent='Please try again later or contact order support.'});
 buy.onclick=async()=>{
   buy.disabled=true;notice.textContent='Opening secure checkout…';
   try{
    const r=await request('checkout',{guide:id,remind:by('remind').checked});
    if(new URL(r.url).origin!=='https://checkout.stripe.com')throw Error();
    location.assign(r.url);
   }catch{notice.textContent='Could not open checkout. Try again or contact support.';buy.disabled=false}
 };
}
const units={'black beans':'15 oz can','pinto beans':'15 oz can',chickpeas:'15 oz can','cooked rice':'8.8 oz ready rice pouch',corn:'cup drained canned corn',paprika:'tsp',cabbage:'cups shredded','soy sauce':'tbsp',tortillas:'small',cumin:'tsp',tomatoes:'14.5 oz can diced',pasta:'oz dry',spinach:'oz',garlic:'cloves',lentils:'cups dry red',oregano:'tsp dried',potatoes:'lb','peanut butter':'tbsp',ginger:'tsp grated',tuna:'5 oz can',oats:'tbsp quick',peas:'cups frozen',tofu:'14 oz block firm','sweet potatoes':'lb',cheese:'oz shredded','curry powder':'tsp'};
function ingredients(rows,scale){
 const totals=new Map();
 for(const r of rows)for(const x of r[2].split(',')){
   const [amount,...rest]=x.split(' '),k=rest.join(' ');
   totals.set(k,(totals.get(k)||0)+Number(amount)*scale);
 }
 return [...totals].map(([k,v])=>v+' '+(units[k]||'')+' '+k);
}
function reader(rows){
 const food=id==='meals',tech=id==='glow',key='book-v1-'+id;
 let done=new Set(),index=0,scale=1,pantry={},cached=true;
 try{
   const state=JSON.parse(localStorage.getItem(key)||'{}');
   done=new Set((state.done||[]).filter(n=>Number.isInteger(n)&&rows[n]));
   if(Number.isInteger(state.index)&&rows[state.index])index=state.index;
   scale=state.scale===2?2:1;pantry=state.pantry||{};
 }catch{cached=false}
 function save(){
   try{localStorage.setItem(key,JSON.stringify({done:[...done],index,scale,pantry}))}catch{cached=false}
   if(!cached)msg.textContent='Browser storage unavailable. Print a copy to keep your place.';
 }
 const unit=tech?'Day':food?'Dinner':'Chapter';
 const intro=tech?'Start with a fictional project. Work through one lesson a day, save your evidence in a private folder and repeat any exercise you need. Print the full set to keep a project log.':food?'Each week has five dinners. Use the remaining nights for a favorite meal or safely stored extras. Set servings, check what you already have and enter the price of all packages you still need. Each recipe uses up to 1 tbsp oil per two servings where called for, plus water. Check ingredient labels and adjust the list after substitutions.':'Read at your pace. Each chapter pairs a scripture reference with a prompt, a practice and a prayer. Use the translation you prefer. Skip anything you wish. For privacy, write on paper in a safe place. No personal writing is collected here.';
 const safety=food?'<p class="hint">Wash produce, separate raw eggs and cook thoroughly. Refrigerate perishables within two hours, or one hour above 90°F. Reheat leftovers to 165°F. <a href="https://www.foodsafety.gov/keep-food-safe/4-steps-to-food-safety">Food safety guide</a></p>':'';
 const part=n=>tech?['Digital foundations','Working with AI','Build a page','Show your work'][Math.min(3,Math.floor(n/7))]:food?'Week '+(1+Math.floor(n/5)):['The Girl Before the Basement','Learning to Survive','Building While Breaking','When Success Doesn’t Protect You','The Basement','Signs, Surrender, and Choosing to Live','Still Becoming'][[11,15,18,20,21,26,29].findIndex(limit=>n<limit)];
 function card(n){
   const [title,b,c,d,e]=rows[n].map(esc);
   const body=tech?`<p>${b}</p><h3>Do this today</h3><p>${c}</p><h3>Check your work</h3><p>${d}</p><h3>My evidence and next step</h3><div class="line"></div>`:
   food?`<p>${b} minutes · Serves ${scale*2}</p><h3>From your cart</h3><ul>${ingredients([rows[n]],scale).map(x=>'<li>'+esc(x)+'</li>').join('')}</ul><h3>At the stove</h3><p>${d}</p>${scale===2?'<p>For four, cook two batches using half the listed ingredients per batch and the stated water per batch.</p>':''}<div class="soft">${e}</div>`:
   `<small>Read · ${b}</small><h3>What God Showed Me</h3><p>${c}</p><div class="line"></div><h3>Basement Moment</h3><p>${d}</p><div class="line"></div><h3>Prayer</h3><p>${e}</p>`;
   return `<article class="sheet"><small>${part(n)} · ${unit} ${n+1} / ${rows.length}</small><h2 tabindex="-1">${title}</h2>${body}</article>`;
 }
 function list(w){
   const group=rows.slice(w*5,w*5+5);
   return `<article class="sheet"><small>Week ${w+1} · ${scale*2} people</small><h2>Shopping list</h2><p class="hint">Check items you have. Enter package totals in USD. Include cooking oil if needed. Estimates exclude tax.</p>
   ${[...ingredients(group,scale),'Cooking oil'].map((x,j)=>{
    const k=[scale,w,j].join('-'),v=pantry[k]||{};
    return `<div class="shoprow" data-key="${k}"><label><input type="checkbox" ${v.owned?'checked':''}> ${esc(x)}</label><input aria-label="Package price for ${esc(x)}" type="number" min="0" step=".01" placeholder="$" value="${esc(v.cost||'')}" ${v.owned?'disabled':''}></div>`;
   }).join('')}<p class="total" aria-live="polite"></p></article>`;
 }
 function bind(){
   view.querySelectorAll('.total').forEach(total=>{
     const lines=[...total.parentElement.querySelectorAll('.shoprow')];
     function sum(){
       let cents=0,missing=0;
       lines.forEach(l=>{
        const [owned,cost]=l.querySelectorAll('input');
        if(owned.checked)return;
        if(!cost.value||!cost.validity.valid||!Number.isSafeInteger(Math.round(cost.valueAsNumber*100)))missing++;
        else cents+=Math.round(cost.valueAsNumber*100);
       });
       total.textContent='Cart subtotal $'+(cents/100).toFixed(2)+(missing?' · '+missing+' still unpriced':' · $'+(cents/500).toFixed(2)+' per dinner');
     }
     lines.forEach(l=>l.oninput=()=>{
       const [a,b]=l.querySelectorAll('input');b.disabled=a.checked;
       pantry[l.dataset.key]={owned:a.checked,cost:b.value};save();sum();
     });sum();
   });
 }
 function draw(all=false,focus=false){
   const week=Math.floor(index/5);
   view.innerHTML=`<section class="hero"><small>Personal edition · ${done.size} of ${rows.length} complete</small><h1>${books[id][0]}</h1><p>${intro}</p><progress aria-label="Workbook progress" value="${done.size}" max="${rows.length}"></progress></section>
   ${safety}<div class="bar screen"><select id="pick" aria-label="Choose page">${rows.map((r,n)=>'<option value="'+n+'" '+(n===index?'selected':'')+'>'+(done.has(n)?'✓ ':'')+(n+1)+'. '+esc(r[0])+'</option>').join('')}</select>
   ${food?'<select id="size" aria-label="Servings"><option value="1">Serves 2</option><option value="2" '+(scale===2?'selected':'')+'>Serves 4</option></select>':''}
   <button id="print">Print / Save full PDF</button></div>
   ${all?rows.map((r,n)=>(food&&n%5===0?list(n/5):'')+card(n)).join(''):card(index)}
   <div class="row screen"><button id="prev">Previous</button><button id="done" class="primary">${done.has(index)?'Mark unfinished':'Mark complete'}</button><button id="next">Next</button></div>
   <p class="hint screen">Only this browser remembers your place. Keep the email link to return. Use Print / Save full PDF for an offline copy.</p>
   ${food&&!all?list(week):''}
   <div class="panel screen">${done.size===rows.length?'You finished this workbook. Save your copy and choose one practice to repeat.':'Pick up where you left off with your private access link.'}
   <p><a href="${tech?'/hub/index.html':link(food?'journal':'meals')}">${tech?'Explore the course catalog':esc(books[food?'journal':'meals'][0])}</a></p></div>`;
   function move(n){index=Math.max(0,Math.min(n,rows.length-1));save();draw(false,true)}
   by('pick').onchange=e=>move(Number(e.target.value));
   if(food)by('size').onchange=e=>{scale=Number(e.target.value);move(index)};
   by('prev').disabled=index===0;by('next').disabled=index===rows.length-1;
   by('prev').onclick=()=>move(index-1);by('next').onclick=()=>move(index+1);
   by('done').onclick=()=>{if(done.has(index)){done.delete(index);move(index)}else{done.add(index);move(index+1)}};
   by('print').onclick=()=>{draw(true);window.onafterprint=()=>{window.onafterprint=null;draw()};window.print()};
   bind();if(focus)view.querySelector('article h2').focus();
 }
 msg.textContent='';draw();
}
async function start(){
 if(frag.has('stop')){
   await request('stop',{code:frag.get('stop')});msg.textContent='Optional reminders for this order are off.';return;
 }
 if(!frag.has('receipt'))return shop();
 msg.textContent='Verifying your payment. Keep this page open…';
 const data=await request('open',{receipt:frag.get('receipt')});
 if(data.id!==id)throw Error();
 reader(data.rows);
}
start().catch(()=>{msg.textContent='Could not verify the link yet. Refresh in a moment or use the link in your email. Do not pay twice. For help, contact support below.'});
})();