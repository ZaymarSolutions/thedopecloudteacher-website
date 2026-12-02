'use strict';
// Community is opt-in for production. All member content is premoderated.
// Existing DCT JWT authentication and DB-backed admin role checks are reused.
const rateLimit = require('express-rate-limit');
const categories = ['no-dumb-questions','senior-tech','cloud-confessions','remember-when','ask-instructor','weekly-challenge'];
module.exports = function setupCommunity(app, db, authenticateToken, requireAdmin) {
  db.exec(`CREATE TABLE IF NOT EXISTS dct_community_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category TEXT NOT NULL,
    parent_id INTEGER REFERENCES dct_community_posts(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','hidden')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS dct_community_status_idx ON dct_community_posts(status,category,parent_id);
  CREATE TABLE IF NOT EXISTS dct_community_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL REFERENCES dct_community_posts(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved INTEGER NOT NULL DEFAULT 0,
    UNIQUE(post_id,user_id)
  );`);
  const open = () => process.env.DCT_COMMUNITY_ENABLED === 'true';
  const gate = (req,res,next) => open() ? next() : res.status(503).json({error:'Community submissions are not open yet.'});
  const account = (req,res,next) => db.prepare('SELECT id FROM users WHERE id=?').get(req.user.userId) ? next() : res.status(401).json({error:'Sign in again.'});
  const writes = rateLimit({windowMs:15*60*1000,max:12,standardHeaders:true,legacyHeaders:false});
  const readText = (v,max) => typeof v==='string' && v.trim().length<=max ? v.trim() : '';
  const validId = v => Number.isSafeInteger(Number(v)) && Number(v)>0;
  const publicFields = 'p.id,p.category,p.parent_id,p.title,p.body,p.created_at';
  const noLinks = v => !/(https?:\/\/|www\.|\b[^\s@]+@[^\s@]+\.[a-z]{2,}|\b\d{3}[- .]?\d{3}[- .]?\d{4}\b)/i.test(v);
  app.get('/api/community/status',(req,res)=>res.json({submissionsOpen:open(),premoderated:true}));
  app.get('/api/community/posts',(req,res)=>{
    const c=String(req.query.category||'');
    if(!categories.includes(c))return res.status(400).json({error:'Choose a discussion room.'});
    const rows=db.prepare(`SELECT ${publicFields} FROM dct_community_posts p
      LEFT JOIN dct_community_posts parent ON parent.id=p.parent_id
      WHERE p.category=? AND p.status='approved' AND (p.parent_id IS NULL OR parent.status='approved')
      ORDER BY p.id DESC LIMIT 200`).all(c);
    res.json({posts:rows});
  });
  app.post('/api/community/posts',gate,authenticateToken,account,writes,(req,res)=>{
    const b=req.body||{}, category=String(b.category||''), title=readText(b.title,120), body=readText(b.body,1800);
    if(b.adultAndRules!==true||!categories.includes(category)||!body||body.length<10||!noLinks(body)||!noLinks(title))return res.status(400).json({error:'Confirm the adult participation rules and enter 10–1800 characters without links or contact details.'});
    let parent=null;
    if(b.parentId!=null){
      if(!validId(b.parentId))return res.status(400).json({error:'Invalid topic.'});
      parent=db.prepare("SELECT id FROM dct_community_posts WHERE id=? AND category=? AND parent_id IS NULL AND status='approved'").get(Number(b.parentId),category);
      if(!parent)return res.status(404).json({error:'Topic not available.'});
    } else if(!title)return res.status(400).json({error:'Enter a topic title.'});
    const recent=db.prepare("SELECT COUNT(*) AS n FROM dct_community_posts WHERE user_id=? AND created_at>datetime('now','-1 day')").get(req.user.userId).n;
    if(recent>=8)return res.status(429).json({error:'Daily submission limit reached.'});
    const r=db.prepare('INSERT INTO dct_community_posts(user_id,category,parent_id,title,body) VALUES(?,?,?,?,?)').run(req.user.userId,category,parent?parent.id:null,parent?'':title,body);
    res.status(201).json({id:Number(r.lastInsertRowid),status:'pending'});
  });
  app.post('/api/community/reports',gate,authenticateToken,account,writes,(req,res)=>{
    const b=req.body||{}, reason=String(b.reason||'');
    if(!validId(b.postId)||!['spam','privacy','harassment','unsafe','other'].includes(reason))return res.status(400).json({error:'Choose a valid post and reason.'});
    if(!db.prepare("SELECT id FROM dct_community_posts WHERE id=? AND status='approved'").get(Number(b.postId)))return res.status(404).json({error:'Post not available.'});
    db.prepare('INSERT OR IGNORE INTO dct_community_reports(post_id,user_id,reason) VALUES(?,?,?)').run(Number(b.postId),req.user.userId,reason);
    res.status(201).json({received:true});
  });
  app.get('/api/community/admin/queue',authenticateToken,requireAdmin,(req,res)=>{
    const pending=db.prepare("SELECT id,category,parent_id,title,body,created_at FROM dct_community_posts WHERE status='pending' ORDER BY id LIMIT 100").all();
    const reports=db.prepare("SELECT r.id,r.post_id,r.reason,p.title,p.body FROM dct_community_reports r JOIN dct_community_posts p ON p.id=r.post_id WHERE r.resolved=0 ORDER BY r.id LIMIT 100").all();
    res.json({pending,reports});
  });
  app.post('/api/community/admin/moderate',authenticateToken,requireAdmin,(req,res)=>{
    const b=req.body||{}, action=String(b.action||'');
    if(!validId(b.postId)||!['approved','rejected','hidden'].includes(action))return res.status(400).json({error:'Invalid moderation decision.'});
    const post=db.prepare('SELECT id,parent_id,status FROM dct_community_posts WHERE id=?').get(Number(b.postId));
    if(!post)return res.status(404).json({error:'Post not found.'});
    if(action==='approved'&&post.status!=='pending')return res.status(409).json({error:'Only pending posts can be approved.'});
    if(action==='approved'&&post.parent_id&&!db.prepare("SELECT id FROM dct_community_posts WHERE id=? AND status='approved'").get(post.parent_id))return res.status(409).json({error:'Parent topic is not public.'});
    db.transaction(()=>{db.prepare('UPDATE dct_community_posts SET status=? WHERE id=?').run(action,post.id);if(action==='hidden'||action==='rejected')db.prepare('UPDATE dct_community_reports SET resolved=1 WHERE post_id=?').run(post.id)})();
    res.json({updated:true});
  });
  app.post('/api/community/admin/resolve-report',authenticateToken,requireAdmin,(req,res)=>{
    if(!validId(req.body&&req.body.reportId))return res.status(400).json({error:'Invalid report.'});
    db.prepare('UPDATE dct_community_reports SET resolved=1 WHERE id=?').run(Number(req.body.reportId));
    res.json({updated:true});
  });
};
