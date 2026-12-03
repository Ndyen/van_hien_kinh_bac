// Cloudflare D1 + R2 APIs. Isolated from the Đại Trạch ơi project.
// All mutating endpoints require a same-origin request; permissions are checked server-side.
const json=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
const fail=(message,status=400)=>json({error:message},status);
const enc=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async v=>hex(await crypto.subtle.digest('SHA-256',enc.encode(v)));
const passwordHash=async (pass,salt)=>hex(await crypto.subtle.deriveBits(
  {name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},
  await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']),256));
const safeEqual=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0};
const q=(db,sql,...args)=>db.prepare(sql).bind(...args);
const trim=(v,max=1000)=>typeof v==='string'?v.trim().slice(0,max):'';
const now=()=>Math.floor(Date.now()/1000);
const id=()=>crypto.randomUUID();
const emailOk=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)&&v.length<=254;
const cookie=(token,age,secure)=>'vhkb_session='+token+'; Path=/; HttpOnly; SameSite=Strict; '+(secure?'Secure; ':'')+'Max-Age='+age;
const IMAGE_ID_RE=/^[0-9a-f-]{36}\/(?:avatar-)?[0-9a-f-]{36}\.(jpg|png|webp|gif)$/i;
const AVATAR_ID_RE=/^[0-9a-f-]{36}\/avatar-[0-9a-f-]{36}\.(jpg|png|webp|gif)$/i;
const IMAGE_URL_LOCAL_RE=/^\/api\/images\/[0-9a-f-]{36}\/(?:avatar-)?[0-9a-f-]{36}\.(jpg|png|webp|gif)$/i;
const MAX_IMAGE_BYTES=1048576;
const MAX_AVATAR_BYTES=524288;
const YOUTUBE_HOSTS=new Set(['youtube.com','www.youtube.com','m.youtube.com','youtu.be','youtube-nocookie.com','www.youtube-nocookie.com']);
const YOUTUBE_ID_RE=/^[A-Za-z0-9_-]{11}$/;
function toBase64(bytes){const u8=new Uint8Array(bytes);let bin='';for(let i=0;i<u8.length;i+=8192)bin+=String.fromCharCode(...u8.subarray(i,i+8192));return btoa(bin)}
function fromBase64(b64){const bin=atob(b64);const u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);return u8}
function validImageMagic(u8,mime){
  if(mime==='image/jpeg')return u8.length>=3&&u8[0]===0xff&&u8[1]===0xd8&&u8[2]===0xff;
  if(mime==='image/png')return u8.length>=8&&u8[0]===0x89&&u8[1]===0x50&&u8[2]===0x4e&&u8[3]===0x47&&u8[4]===0x0d&&u8[5]===0x0a&&u8[6]===0x1a&&u8[7]===0x0a;
  if(mime==='image/gif')return u8.length>=6&&u8[0]===0x47&&u8[1]===0x49&&u8[2]===0x46&&u8[3]===0x38&&(u8[4]===0x37||u8[4]===0x39)&&u8[5]===0x61;
  if(mime==='image/webp')return u8.length>=12&&u8[0]===0x52&&u8[1]===0x49&&u8[2]===0x46&&u8[3]===0x46&&u8[8]===0x57&&u8[9]===0x45&&u8[10]===0x42&&u8[11]===0x50;
  return false;
}
export function extractYouTubeId(raw){
  if(!raw||typeof raw!=='string')return '';
  const s=raw.trim();if(!s)return '';
  try{
    const u=new URL(s);
    if(!['https:','http:'].includes(u.protocol))return '';
    const host=u.hostname.toLowerCase();
    if(!YOUTUBE_HOSTS.has(host))return '';
    let vid='';
    if(host==='youtu.be')vid=u.pathname.replace(/^\/+/,'').split('/')[0];
    else if(u.pathname==='/watch')vid=u.searchParams.get('v')||'';
    else{const m=u.pathname.match(/^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})(?:[\/?#]|$)/);if(m)vid=m[1]}
    return YOUTUBE_ID_RE.test(vid)?vid:'';
  }catch{return ''}
}
function normalizeYouTubeUrl(raw){
  const s=trim(raw,500);
  if(!s)return '';
  const vid=extractYouTubeId(s);
  if(!vid)throw Object.assign(new Error('Link YouTube không hợp lệ. Vui lòng dán URL từ youtube.com hoặc youtu.be.'),{status:400});
  return 'https://www.youtube.com/watch?v='+vid;
}
function validImageUrl(v){
  if(!v)return true;
  if(IMAGE_URL_LOCAL_RE.test(v))return true;
  try{return new URL(v).protocol==='https:'}catch{return false}
}
function person(user,includeEmail=false){if(!user)return null;const out={id:user.id,display_name:user.display_name,role:user.role,status:user.status,avatar_url:user.avatar_url||'',bio:user.bio||'',hometown:user.hometown||'',created_at:user.created_at};if(includeEmail)out.email=user.email;return out}
async function parseJson(req,max=400000){
  const size=Number(req.headers.get('content-length')||0);
  if(size>max)throw Object.assign(new Error('Dữ liệu vượt giới hạn.'),{status:413});
  const raw=await req.text();
  if(raw.length>max)throw Object.assign(new Error('Dữ liệu vượt giới hạn.'),{status:413});
  try{return JSON.parse(raw)}catch{throw Object.assign(new Error('JSON không hợp lệ.'),{status:400})}
}
async function activeUser(req,db){
  const token=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)vhkb_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(!token)return null;
  return q(db,"SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.status='active'",await digest(token),now()).first();
}
async function setSession(user,db,isSecure){
  const raw=random(),expiration=now()+604800;
  await q(db,'INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)',await digest(raw),user.id,expiration).run();
  return json({user:person(user,true)},200,{'Set-Cookie':cookie(raw,604800,isSecure)});
}
async function rateLimit(db,key,quota=8,windowSecs=900){
  const t=now();
  const row=await q(db,
    'INSERT INTO request_limits(id,n,expires_at) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET n=CASE WHEN expires_at<=? THEN 1 ELSE n+1 END,expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING n',
    key,t+windowSecs,t,t).first();
  return Number(row?.n||0)<=quota;
}
const ownRole=(u,...roles)=>u&&roles.includes(u.role);
const validSlug=s=>/^[a-z0-9-]{2,120}$/.test(s);
const validStatus=s=>['draft','review','published','archived'].includes(s);
const sanitizeArticle=(v,old=null)=>{
  const title=trim(v.title,250),slug=trim(v.slug,120),summary=trim(v.summary,500),
    body=trim(v.body,100000),category_id=trim(v.category_id,60),
    place_id=trim(v.place_id,64)||null,author_credit=trim(v.author_credit,120),
    content_type=trim(v.content_type,40)||'editorial',
    source_status=trim(v.source_status,40)||'unverified',
    image_url=trim(v.image_url,2000),
    youtube_url=normalizeYouTubeUrl(v.youtube_url);
  if(!title||!body||!validSlug(slug)||!category_id)throw Object.assign(new Error('Thiếu tiêu đề, nội dung, chuyên mục hoặc slug không hợp lệ.'),{status:400});
  if(!['research','oral_history','legend','news','editorial'].includes(content_type))throw Object.assign(new Error('Loại bài viết không hợp lệ.'),{status:400});
  if(!['unverified','partly_verified','verified'].includes(source_status))throw Object.assign(new Error('Trạng thái nguồn không hợp lệ.'),{status:400});
  if(!validImageUrl(image_url))throw Object.assign(new Error('Đường dẫn ảnh bài viết không hợp lệ (chỉ chấp nhận ảnh tải lên hệ thống hoặc URL https://).'),{status:400});
  return {title,slug,summary,body,category_id,place_id,author_credit,content_type,source_status,image_url,youtube_url,status:old?.status||'draft'};
};
const articleSelect="SELECT a.id,a.slug,a.title,a.summary,a.body,a.category_id,a.place_id,a.author_credit,a.status,a.content_type,a.source_status,a.image_url,a.youtube_url,a.created_at,a.updated_at,a.published_at,c.title AS category_title FROM articles a JOIN categories c ON c.id=a.category_id";
async function audit(db,actor,action,type,key,metadata={}){
  await q(db,'INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id,metadata_json) VALUES(?,?,?,?,?,?)',
    id(),actor||null,action,type,key,JSON.stringify(metadata)).run();
}
async function revise(db,article,editor,note){
  const latest=await q(db,'SELECT COALESCE(MAX(version),0)+1 AS next FROM revisions WHERE article_id=?',article.id).first();
  await q(db,'INSERT INTO revisions(id,article_id,editor_id,version,snapshot_json,change_note) VALUES(?,?,?,?,?,?)',
    id(),article.id,editor,latest.next,JSON.stringify(article),note).run();
}
async function handler(req,env,url){
  const path=url.pathname,db=env.DB;
  if(path==='/api/health'&&req.method==='GET')return json({ok:true,service:'van-hien-kinh-bac',database:!!db,media:!!env.MEDIA});
  if(!db)return fail('Database riêng chưa được kết nối (binding DB).',503);
  const writes=['POST','PUT','PATCH','DELETE'];
  if(writes.includes(req.method)&&req.headers.get('Origin')!==url.origin)return fail('Yêu cầu không cùng nguồn gốc.',403);
  const user=await activeUser(req,db);
  const secure=url.protocol==='https:';
  if(path==='/api/session'&&req.method==='GET')return json({user:person(user,true)});
  if(path.startsWith('/api/images/')){
    let imgId;
    try{imgId=decodeURIComponent(path.slice(12))}catch{return fail('Đường dẫn ảnh không hợp lệ.',400)}
    if(req.method==='GET'){
      if(!imgId||imgId.length>200||imgId.includes('..')||imgId.includes('\0')||!IMAGE_ID_RE.test(imgId))return fail('Không tìm thấy ảnh.',404);
      const row=await q(db,'SELECT mime,data FROM images WHERE id=?',imgId).first();
      if(!row)return fail('Không tìm thấy ảnh.',404);
      const out=typeof row.data==='string'?fromBase64(row.data):new Uint8Array(row.data);
      return new Response(out,{headers:{'Content-Type':row.mime,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cache-Control':'public, max-age=86400'}});
    }
    if(req.method==='PUT'){
      if(!user)return fail('Cần đăng nhập để tải ảnh.',401);
      if(!imgId.startsWith(user.id+'/'))return fail('Không có quyền tải lên đường dẫn này.',403);
      const isAvatar=AVATAR_ID_RE.test(imgId);
      if(!isAvatar&&(!ownRole(user,'editor','admin')||!IMAGE_ID_RE.test(imgId)))return fail('Chỉ biên tập viên hoặc quản trị viên được tải ảnh bài viết.',403);
      const ip=await digest(req.headers.get('CF-Connecting-IP')||'local');
      if(isAvatar&&!await rateLimit(db,'avatar:'+ip,15,900))return fail('Tải ảnh đại diện quá nhiều lần. Vui lòng thử lại sau.',429);
      let mime=(req.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
      if(mime==='image/jpg'||mime==='image/pjpeg')mime='image/jpeg';
      if(!['image/jpeg','image/png','image/webp','image/gif'].includes(mime))return fail('Chỉ nhận ảnh JPG, PNG, WebP hoặc GIF.',415);
      const maxBytes=isAvatar?MAX_AVATAR_BYTES:MAX_IMAGE_BYTES;
      if(Number(req.headers.get('Content-Length')||0)>maxBytes)return fail(isAvatar?'Ảnh đại diện tối đa 512 KB.':'Ảnh bài viết tối đa 1 MB.',413);
      const bytes=new Uint8Array(await req.arrayBuffer());
      if(!bytes.length||bytes.length>maxBytes)return fail(isAvatar?'Ảnh đại diện tối đa 512 KB.':'Ảnh bài viết phải lớn hơn 0 byte và tối đa 1 MB.',413);
      if(!validImageMagic(bytes,mime))return fail('Nội dung tệp không khớp định dạng ảnh hợp lệ.',415);
      await q(db,'INSERT OR REPLACE INTO images(id,mime,data,uploaded_by) VALUES(?,?,?,?)',imgId,mime,toBase64(bytes),user.id).run();
      await audit(db,user.id,isAvatar?'upload-avatar':'upload-image','image',imgId,{bytes:bytes.length});
      return json({id:imgId,url:'/api/images/'+imgId},201);
    }
    return fail('Phương thức không hỗ trợ.',405);
  }
  if(path==='/api/profile'&&(req.method==='PATCH'||req.method==='POST')){
    if(!user)return fail('Cần đăng nhập.',401);
    const body=await parseJson(req);
    const display_name=trim(body.display_name,100),hometown=trim(body.hometown,120),bio=trim(body.bio,500),avatar_url=trim(body.avatar_url,200);
    if(!display_name)return fail('Họ và tên hiển thị không được để trống.',400);
    if(avatar_url){
      const expectedPrefix='/api/images/'+user.id+'/avatar-';
      if(!avatar_url.startsWith(expectedPrefix)||!IMAGE_URL_LOCAL_RE.test(avatar_url))return fail('Ảnh đại diện không hợp lệ.',400);
    }
    const oldAvatar=user.avatar_url||'';
    await q(db,'UPDATE users SET display_name=?,hometown=?,bio=?,avatar_url=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',display_name,hometown,bio,avatar_url,user.id).run();
    if(oldAvatar&&oldAvatar!==avatar_url&&oldAvatar.startsWith('/api/images/'+user.id+'/avatar-')){
      await q(db,'DELETE FROM images WHERE id=?',oldAvatar.slice(12)).run();
    }
    await audit(db,user.id,'update-profile','user',user.id);
    const updated=await q(db,'SELECT * FROM users WHERE id=?',user.id).first();
    return json({user:person(updated,true)});
  }
  if(path==='/api/profile/password'&&req.method==='POST'){
    if(!user)return fail('Cần đăng nhập.',401);
    const ip=await digest(req.headers.get('CF-Connecting-IP')||'local');
    if(!await rateLimit(db,'password:'+ip,8,900))return fail('Thử đổi mật khẩu quá nhiều lần. Vui lòng thử lại sau.',429);
    const body=await parseJson(req),cur=body.current_password,next=body.password;
    if(typeof cur!=='string'||!safeEqual(await passwordHash(cur,user.password_salt),user.password_hash))return fail('Mật khẩu hiện tại không đúng.',401);
    const minLen=user.role==='admin'?16:12;
    if(typeof next!=='string'||next.length<minLen||next.length>128)return fail('Mật khẩu mới cần tối thiểu '+minLen+' ký tự.',400);
    const salt=random();
    await q(db,'UPDATE users SET password_hash=?,password_salt=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',await passwordHash(next,salt),salt,user.id).run();
    await q(db,'DELETE FROM sessions WHERE user_id=?',user.id).run();
    await audit(db,user.id,'change-password','user',user.id);
    const updated=await q(db,'SELECT * FROM users WHERE id=?',user.id).first();
    return setSession(updated,db,secure);
  }
  if(path==='/api/categories'&&req.method==='GET'){
    const rows=await db.prepare('SELECT id,title,description,sort_order FROM categories ORDER BY sort_order,title').all();
    return json({items:rows.results});
  }
  if(path==='/api/places'&&req.method==='GET'){
    const rows=await q(db,"SELECT id,slug,title,kind,parent_id,traditional_name,modern_name,location_note,latitude,longitude FROM places WHERE editorial_status='published' ORDER BY title LIMIT 200").all();
    return json({items:rows.results});
  }
  if(path==='/api/articles'&&req.method==='GET'){
    const category=trim(url.searchParams.get('category'),60),limit=Math.min(50,Math.max(1,Number(url.searchParams.get('limit'))||20));
    const rows=category?
      await q(db,articleSelect+" WHERE a.status='published' AND a.category_id=? ORDER BY a.published_at DESC LIMIT ?",category,limit).all():
      await q(db,articleSelect+" WHERE a.status='published' ORDER BY a.published_at DESC LIMIT ?",limit).all();
    return json({items:rows.results});
  }
  const publicArticle=path.match(/^\/api\/articles\/([a-z0-9-]+)$/);
  if(publicArticle&&req.method==='GET'){
    const row=await q(db,articleSelect+" WHERE a.slug=? AND a.status='published'",publicArticle[1]).first();
    return row?json({article:row}):fail('Không tìm thấy bài viết.',404);
  }
  if(path==='/api/auth/register'&&req.method==='POST'){
    const body=await parseJson(req),email=trim(body.email,254).toLowerCase(),pass=body.password,display=trim(body.display_name,100);
    const ip=await digest(req.headers.get('CF-Connecting-IP')||'local');
    if(!await rateLimit(db,'register:'+ip,5,3600))return fail('Đã vượt giới hạn đăng ký.',429);
    if(!emailOk(email)||!display||typeof pass!=='string'||pass.length<12||pass.length>128)return fail('Email, họ tên hoặc mật khẩu không hợp lệ (mật khẩu tối thiểu 12 ký tự).',400);
    const salt=random();
    try{
      const userid=id();
      await q(db,"INSERT INTO users(id,email,display_name,password_hash,password_salt,role,status) VALUES(?,?,?,?,?,'member','active')",
        userid,email,display,await passwordHash(pass,salt),salt).run();
      await audit(db,userid,'register','user',userid);
      return json({ok:true},201);
    }catch(e){if(String(e).includes('UNIQUE'))return fail('Email đã được đăng ký.',409);throw e}
  }
  if(path==='/api/auth/bootstrap'&&req.method==='POST'){
    if(!env.ADMIN_BOOTSTRAP_TOKEN)return fail('Chưa cấu hình mã khởi tạo quản trị.',503);
    const ip=await digest(req.headers.get('CF-Connecting-IP')||'local');
    if(!await rateLimit(db,'bootstrap:'+ip,5,3600))return fail('Đã vượt giới hạn thử khởi tạo quản trị.',429);
    const token=trim(req.headers.get('X-Bootstrap-Token'),300);
    if(!safeEqual(token,env.ADMIN_BOOTSTRAP_TOKEN))return fail('Không có quyền.',403);
    const existing=await q(db,"SELECT id FROM users WHERE role='admin' LIMIT 1").first();
    if(existing)return fail('Đã có quản trị viên; chức năng khởi tạo bị khóa.',409);
    const body=await parseJson(req),email=trim(body.email,254).toLowerCase(),pass=body.password,display=trim(body.display_name,100);
    if(!emailOk(email)||!display||typeof pass!=='string'||pass.length<16||pass.length>128)return fail('Email hoặc mật khẩu quản trị không hợp lệ (tối thiểu 16 ký tự).',400);
    const salt=random(),userid=id();
    try{
      await q(db,"INSERT INTO users(id,email,display_name,password_hash,password_salt,role,status) VALUES(?,?,?,?,?,'admin','active')",
        userid,email,display,await passwordHash(pass,salt),salt).run();
    }catch(e){if(String(e).includes('UNIQUE'))return fail('Email đã được đăng ký.',409);throw e}
    await audit(db,userid,'bootstrap','user',userid);
    return json({ok:true},201);
  }
  if(path==='/api/auth/login'&&req.method==='POST'){
    const body=await parseJson(req),email=trim(body.email,254).toLowerCase(),pass=body.password;
    const ip=await digest(req.headers.get('CF-Connecting-IP')||'local');
    if(!await rateLimit(db,'login:'+ip,12,900))return fail('Đã vượt giới hạn đăng nhập. Thử lại sau.',429);
    if(!emailOk(email)||typeof pass!=='string')return fail('Thông tin đăng nhập không hợp lệ.',401);
    const row=await q(db,"SELECT * FROM users WHERE email=? AND status='active'",email).first();
    const actual=await passwordHash(pass,row?.password_salt||'invalid-salt');
    if(!row||!safeEqual(actual,row.password_hash))return fail('Email hoặc mật khẩu không đúng.',401);
    return setSession(row,db,secure);
  }
  if(path==='/api/auth/logout'&&req.method==='POST'){
    if(user){const token=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)vhkb_session=([a-f0-9]{64})(?:;|$)/)?.[1];if(token)await q(db,'DELETE FROM sessions WHERE token_hash=?',await digest(token)).run()}
    return json({ok:true},200,{'Set-Cookie':cookie('',0,secure)});
  }
  if(path==='/api/editor/articles'&&req.method==='GET'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền biên tập.',403);
    const rows=await db.prepare(articleSelect+' ORDER BY a.updated_at DESC LIMIT 200').all();
    return json({items:rows.results});
  }
  if(path==='/api/editor/articles'&&req.method==='POST'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền biên tập.',403);
    const data=sanitizeArticle(await parseJson(req)),articleId=id();
    try{
      await q(db,"INSERT INTO articles(id,slug,title,summary,body,category_id,place_id,author_id,author_credit,status,content_type,source_status,image_url,youtube_url) VALUES(?,?,?,?,?,?,?,?,?,'draft',?,?,?,?)",
        articleId,data.slug,data.title,data.summary,data.body,data.category_id,data.place_id,user.id,data.author_credit,data.content_type,data.source_status,data.image_url,data.youtube_url).run();
    }catch(e){
      if(String(e).includes('UNIQUE'))return fail('Đường dẫn (slug) bài viết đã tồn tại.',409);
      if(String(e).includes('FOREIGN KEY'))return fail('Chuyên mục hoặc địa danh không tồn tại.',400);
      throw e;
    }
    const article=await q(db,'SELECT * FROM articles WHERE id=?',articleId).first();
    await revise(db,article,user.id,'Khởi tạo bài');
    await audit(db,user.id,'create','article',articleId);
    return json({id:articleId},201);
  }
  const change=path.match(/^\/api\/editor\/articles\/([0-9a-f-]{36})$/);
  if(change&&req.method==='PATCH'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền biên tập.',403);
    const old=await q(db,'SELECT * FROM articles WHERE id=?',change[1]).first();
    if(!old)return fail('Không tìm thấy bài.',404);
    if(old.status==='published'&&user.role!=='admin')return fail('Chỉ quản trị viên được sửa bài đã xuất bản.',403);
    const data=sanitizeArticle(await parseJson(req),old);
    await revise(db,old,user.id,'Trước khi cập nhật');
    try{
      await q(db,"UPDATE articles SET slug=?,title=?,summary=?,body=?,category_id=?,place_id=?,author_credit=?,content_type=?,source_status=?,image_url=?,youtube_url=?,status='draft',published_at=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?",
        data.slug,data.title,data.summary,data.body,data.category_id,data.place_id,data.author_credit,data.content_type,data.source_status,data.image_url,data.youtube_url,old.id).run();
    }catch(e){
      if(String(e).includes('UNIQUE'))return fail('Đường dẫn (slug) bài viết đã tồn tại.',409);
      if(String(e).includes('FOREIGN KEY'))return fail('Chuyên mục hoặc địa danh không tồn tại.',400);
      throw e;
    }
    await audit(db,user.id,'edit','article',old.id);
    return json({ok:true});
  }
  const state=path.match(/^\/api\/editor\/articles\/([0-9a-f-]{36})\/(review|publish|archive)$/);
  if(state&&req.method==='POST'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền biên tập.',403);
    const a=await q(db,'SELECT * FROM articles WHERE id=?',state[1]).first();
    if(!a)return fail('Không tìm thấy bài.',404);
    const action=state[2];
    if(action!=='review'&&user.role!=='admin')return fail('Chỉ quản trị viên được xuất bản hoặc lưu trữ.',403);
    if(action==='publish'&&a.content_type==='research'){if(a.source_status==='unverified')return fail('Bài khảo cứu chưa kiểm chứng nguồn không được xuất bản.',409);const n=await q(db,'SELECT COUNT(*) AS n FROM article_references WHERE article_id=?',a.id).first();if(!Number(n?.n))return fail('Bài khảo cứu cần ít nhất một nguồn tham khảo được gắn vào bài.',409)}
    const status=action==='review'?'review':action==='publish'?'published':'archived';
    await revise(db,a,user.id,'Chuyển trạng thái '+status);
    await q(db,'UPDATE articles SET status=?,published_at=CASE WHEN ?=\'published\' THEN CURRENT_TIMESTAMP ELSE published_at END,updated_at=CURRENT_TIMESTAMP WHERE id=?',status,status,a.id).run();
    await audit(db,user.id,action,'article',a.id);
    return json({ok:true,status});
  }
  if(path==='/api/contributions'&&req.method==='POST'){
    if(!user)return fail('Đăng nhập để gửi tư liệu.',401);
    const body=await parseJson(req),title=trim(body.title,250),message=trim(body.description,12000),consent=body.contact_consent===true?1:0;
    if(!title||!message)return fail('Thiếu tiêu đề hoặc nội dung.',400);
    const ip=await digest(req.headers.get('CF-Connecting-IP')||'local');
    if(!await rateLimit(db,'contribution:'+ip,8,3600))return fail('Đã vượt giới hạn gửi tư liệu.',429);
    const key=id();
    await q(db,"INSERT INTO contributions(id,submitter_id,title,submission_json,contact_consent,status) VALUES(?,?,?,?,?,'pending')",
      key,user.id,title,JSON.stringify({description:message}),consent).run();
    await audit(db,user.id,'submit','contribution',key);
    return json({id:key,status:'pending'},201);
  }
  if(path==='/api/editor/contributions'&&req.method==='GET'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    const rows=await db.prepare("SELECT id,submitter_id,title,submission_json,status,contact_consent,review_note,created_at FROM contributions ORDER BY created_at DESC LIMIT 200").all();
    return json({items:rows.results});
  }
  const contribution=path.match(/^\/api\/editor\/contributions\/([0-9a-f-]{36})$/);
  if(contribution&&req.method==='PATCH'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    const existing=await q(db,'SELECT id FROM contributions WHERE id=?',contribution[1]).first();
    if(!existing)return fail('Không tìm thấy tư liệu đóng góp.',404);
    const body=await parseJson(req),status=trim(body.status,30),note=trim(body.review_note,2000);
    if(!['in_review','accepted','rejected'].includes(status))return fail('Trạng thái không hợp lệ.',400);
    await q(db,'UPDATE contributions SET status=?,review_note=?,reviewer_id=?,reviewed_at=CURRENT_TIMESTAMP WHERE id=?',
      status,note,user.id,existing.id).run();
    await audit(db,user.id,'moderate','contribution',existing.id,{status});
    return json({ok:true});
  }
  if(path==='/api/editor/references'&&req.method==='POST'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    const body=await parseJson(req),title=trim(body.title,400),kind=trim(body.source_kind,30),sourceUrl=trim(body.source_url,2000);
    if(!title||!['primary','secondary','oral','visual','other'].includes(kind))return fail('Thiếu nhan đề hoặc loại nguồn không hợp lệ.',400);
    if(sourceUrl&&!/^https?:\/\//i.test(sourceUrl))return fail('URL nguồn phải bắt đầu bằng http:// hoặc https://.',400);
    const key=id();
    await q(db,'INSERT INTO references_catalog(id,title,creator,publication_year,publisher,source_url,archive_ref,source_kind,verification_note) VALUES(?,?,?,?,?,?,?,?,?)',
      key,title,trim(body.creator,200),Number.isInteger(body.publication_year)?body.publication_year:null,trim(body.publisher,200),
      sourceUrl,trim(body.archive_ref,500),kind,trim(body.verification_note,2000)).run();
    await audit(db,user.id,'create','reference',key);
    return json({id:key},201);
  }
  if(path==='/api/editor/places'&&req.method==='POST'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    const body=await parseJson(req),slug=trim(body.slug,120),title=trim(body.title,250),kind=trim(body.kind,30);
    if(!validSlug(slug)||!title||!['region','district','village','heritage','other'].includes(kind))return fail('Dữ liệu địa danh không hợp lệ.',400);
    const key=id();
    try{
      await q(db,"INSERT INTO places(id,slug,title,kind,traditional_name,modern_name,location_note,editorial_status) VALUES(?,?,?,?,?,?,?,'draft')",
        key,slug,title,kind,trim(body.traditional_name,200),trim(body.modern_name,200),trim(body.location_note,2000)).run();
    }catch(e){if(String(e).includes('UNIQUE'))return fail('Slug địa danh đã tồn tại.',409);throw e}
    await audit(db,user.id,'create','place',key);
    return json({id:key},201);
  }
  const placeState=path.match(/^\/api\/editor\/places\/([0-9a-f-]{36})\/publish$/);
  if(placeState&&req.method==='POST'){
    if(!ownRole(user,'admin'))return fail('Chỉ quản trị viên được duyệt địa danh.',403);
    const existing=await q(db,'SELECT id FROM places WHERE id=?',placeState[1]).first();
    if(!existing)return fail('Không tìm thấy địa danh.',404);
    await q(db,"UPDATE places SET editorial_status='published',updated_at=CURRENT_TIMESTAMP WHERE id=?",existing.id).run();
    await audit(db,user.id,'publish','place',existing.id);
    return json({ok:true});
  }
  if(path==='/api/editor/media'&&req.method==='PUT'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    if(!env.MEDIA)return fail('Chưa kết nối kho R2 riêng (binding MEDIA).',503);
    const mime=(req.headers.get('Content-Type')||'').toLowerCase().split(';')[0].trim();
    const supported={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
    if(!supported[mime])return fail('Chỉ cho phép JPG, PNG, WebP hoặc PDF.',415);
    const max=8*1024*1024;
    if(Number(req.headers.get('Content-Length')||0)>max)return fail('Tệp vượt 8 MB.',413);
    const bytes=new Uint8Array(await req.arrayBuffer());
    if(bytes.length<12||bytes.length>max)return fail('Dung lượng tệp không hợp lệ.',413);
    const isJPEG=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
    const isPNG=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;
    const isWEBP=bytes[0]===82&&bytes[1]===73&&bytes[2]===70&&bytes[3]===70&&bytes[8]===87&&bytes[9]===69&&bytes[10]===66&&bytes[11]===80;
    const isPDF=bytes[0]===37&&bytes[1]===80&&bytes[2]===68&&bytes[3]===70&&bytes[4]===45;
    if(!({'image/jpeg':isJPEG,'image/png':isPNG,'image/webp':isWEBP,'application/pdf':isPDF})[mime])return fail('Định dạng tệp không khớp nội dung.',415);
    const key=id(),r2key='uploads/'+key+'.'+supported[mime];
    await env.MEDIA.put(r2key,bytes,{httpMetadata:{contentType:mime}});
    await q(db,"INSERT INTO media(id,r2_key,mime_type,bytes,uploaded_by,status) VALUES(?,?,?,?,?,'private')",
      key,r2key,mime,bytes.length,user.id).run();
    await audit(db,user.id,'upload','media',key);
    return json({id:key,status:'private'},201);
  }
  const media=path.match(/^\/api\/media\/([0-9a-f-]{36})$/);
  if(media&&req.method==='GET'){
    if(!env.MEDIA)return fail('Chưa kết nối kho R2.',503);
    const item=await q(db,'SELECT * FROM media WHERE id=?',media[1]).first();
    if(!item)return fail('Không tìm thấy tư liệu.',404);
    if(item.status!=='public'&&!ownRole(user,'editor','admin'))return fail('Không có quyền đọc tư liệu.',403);
    const object=await env.MEDIA.get(item.r2_key);
    if(!object)return fail('Tệp không tồn tại.',404);
    return new Response(object.body,{headers:{'Content-Type':item.mime_type,'Content-Disposition':'inline','X-Content-Type-Options':'nosniff','Cache-Control':item.status==='public'?'public, max-age=3600':'private, no-store','Content-Security-Policy':"default-src 'none'; sandbox"}});
  }
  const mediaState=path.match(/^\/api\/editor\/media\/([0-9a-f-]{36})\/publish$/);
  if(mediaState&&req.method==='POST'){
    if(!ownRole(user,'admin'))return fail('Chỉ quản trị viên được công khai tư liệu.',403);
    const item=await q(db,'SELECT * FROM media WHERE id=?',mediaState[1]).first();
    if(!item)return fail('Không tìm thấy tư liệu.',404);
    if(!trim(item.license_name)||!trim(item.rights_note))return fail('Cần khai báo giấy phép và căn cứ quyền sử dụng trước khi công khai.',409);
    await q(db,"UPDATE media SET status='public' WHERE id=?",item.id).run();
    await audit(db,user.id,'publish','media',item.id);
    return json({ok:true});
  }

  if(path==='/api/editor/users'&&req.method==='GET'){
    if(!ownRole(user,'admin'))return fail('Không có quyền quản lý thành viên.',403);
    const rows=await db.prepare('SELECT id,email,display_name,role,status,created_at FROM users ORDER BY created_at DESC LIMIT 200').all();
    return json({items:rows.results});
  }
  const changeUser=path.match(/^\/api\/editor\/users\/([0-9a-f-]{36})$/);
  if(changeUser&&req.method==='PATCH'){
    if(!ownRole(user,'admin'))return fail('Không có quyền.',403);
    if(changeUser[1]===user.id)return fail('Không được tự thay đổi quyền hoặc trạng thái tài khoản quản trị đang đăng nhập.',409);
    const body=await parseJson(req),role=trim(body.role,20),status=trim(body.status,20);
    if(!['member','editor','admin'].includes(role)||!['active','suspended'].includes(status))return fail('Quyền hoặc trạng thái không hợp lệ.',400);
    const existing=await q(db,'SELECT id,role,status FROM users WHERE id=?',changeUser[1]).first();
    if(!existing)return fail('Không tìm thấy thành viên.',404);
    if(existing.role==='admin'&&(role!=='admin'||status!=='active')){
      const count=await db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='admin' AND status='active'").first();
      if(Number(count.n)<2)return fail('Phải duy trì ít nhất một quản trị viên hoạt động.',409);
    }
    await q(db,'UPDATE users SET role=?,status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',role,status,existing.id).run();
    await q(db,'DELETE FROM sessions WHERE user_id=?',existing.id).run();
    await audit(db,user.id,'change-role','user',existing.id,{role,status});
    return json({ok:true});
  }
  if(path==='/api/editor/references'&&req.method==='GET'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    const rows=await db.prepare('SELECT id,title,creator,publication_year,publisher,source_url,archive_ref,source_kind,verification_note FROM references_catalog ORDER BY created_at DESC LIMIT 300').all();
    return json({items:rows.results});
  }
  const articleReference=path.match(/^\/api\/editor\/articles\/([0-9a-f-]{36})\/references$/);
  if(articleReference&&req.method==='POST'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    const body=await parseJson(req),ref=trim(body.reference_id,64),note=trim(body.citation_note,2000);
    if(!ref)return fail('Cần chọn nguồn.',400);
    const row=await q(db,'SELECT id FROM articles WHERE id=?',articleReference[1]).first();
    if(!row)return fail('Không tìm thấy bài viết.',404);
    const refRow=await q(db,'SELECT id FROM references_catalog WHERE id=?',ref).first();
    if(!refRow)return fail('Không tìm thấy nguồn tham khảo.',404);
    await q(db,'INSERT OR REPLACE INTO article_references(article_id,reference_id,citation_note) VALUES(?,?,?)',row.id,refRow.id,note).run();
    await audit(db,user.id,'attach-source','article',row.id,{reference_id:refRow.id});
    return json({ok:true});
  }
  const publicReferences=path.match(/^\/api\/articles\/([a-z0-9-]+)\/references$/);
  if(publicReferences&&req.method==='GET'){
    const a=await q(db,"SELECT id FROM articles WHERE slug=? AND status='published'",publicReferences[1]).first();
    if(!a)return fail('Không tìm thấy bài.',404);
    const rows=await q(db,'SELECT r.id,r.title,r.creator,r.publication_year,r.publisher,r.source_url,r.archive_ref,r.source_kind,ar.citation_note FROM references_catalog r JOIN article_references ar ON ar.reference_id=r.id WHERE ar.article_id=? ORDER BY r.title',a.id).all();
    return json({items:rows.results});
  }
  if(path==='/api/editor/places'&&req.method==='GET'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    const rows=await db.prepare('SELECT id,slug,title,kind,traditional_name,modern_name,location_note,editorial_status FROM places ORDER BY updated_at DESC LIMIT 300').all();
    return json({items:rows.results});
  }
  const mediaRights=path.match(/^\/api\/editor\/media\/([0-9a-f-]{36})\/rights$/);
  if(mediaRights&&req.method==='PATCH'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    const body=await parseJson(req);
    const license=trim(body.license_name,200),rights=trim(body.rights_note,2000);
    const creator=trim(body.creator_credit,200),owner=trim(body.owner_credit,200),description=trim(body.description,2000);
    if(!license||!rights)return fail('Cần ghi giấy phép và căn cứ quyền sử dụng.',400);
    const item=await q(db,'SELECT id,status FROM media WHERE id=?',mediaRights[1]).first();
    if(!item)return fail('Không tìm thấy tư liệu.',404);
    if(item.status==='public'&&!ownRole(user,'admin'))return fail('Chỉ quản trị viên được sửa quyền của tư liệu công khai.',403);
    await q(db,'UPDATE media SET license_name=?,rights_note=?,creator_credit=?,owner_credit=?,description=? WHERE id=?',license,rights,creator,owner,description,item.id).run();
    await audit(db,user.id,'edit-rights','media',item.id);
    return json({ok:true});
  }
  if(path==='/api/editor/media'&&req.method==='GET'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    const rows=await db.prepare('SELECT id,mime_type,bytes,description,creator_credit,owner_credit,license_name,rights_note,status,created_at FROM media ORDER BY created_at DESC LIMIT 200').all();
    return json({items:rows.results});
  }
  const publicComments=path.match(/^\/api\/articles\/([a-z0-9-]+)\/comments$/);
  if(publicComments&&req.method==='GET'){
    const a=await q(db,"SELECT id FROM articles WHERE slug=? AND status='published'",publicComments[1]).first();
    if(!a)return fail('Không tìm thấy bài viết.',404);
    const comments=await q(db,"SELECT c.id,c.user_id,c.body,c.created_at,COALESCE(u.display_name,'Thành viên') AS author,COALESCE(u.avatar_url,'') AS author_avatar,COALESCE(u.role,'member') AS author_role FROM article_comments c LEFT JOIN users u ON u.id=c.user_id WHERE c.article_id=? AND c.status='visible' ORDER BY c.created_at DESC LIMIT 100",a.id).all();
    const likes=await q(db,'SELECT COUNT(*) AS n FROM article_likes WHERE article_id=?',a.id).first();
    const likedRow=user?await q(db,'SELECT 1 AS yes FROM article_likes WHERE article_id=? AND user_id=?',a.id,user.id).first():null;
    const items=(comments.results||[]).map(c=>({
      id:c.id,body:c.body,created_at:c.created_at,author:c.author,author_avatar:c.author_avatar||'',author_role:c.author_role||'member',
      can_delete:Boolean(user&&(c.user_id===user.id||ownRole(user,'editor','admin')))
    }));
    return json({items,likes:Number(likes.n),liked_by_me:Boolean(likedRow)});
  }
  const deleteComment=path.match(/^\/api\/comments\/([0-9a-f-]{36})$/);
  if(deleteComment&&req.method==='DELETE'){
    if(!user)return fail('Cần đăng nhập.',401);
    const existing=await q(db,"SELECT id,user_id FROM article_comments WHERE id=? AND status='visible'",deleteComment[1]).first();
    if(!existing)return fail('Không tìm thấy bình luận.',404);
    if(existing.user_id!==user.id&&!ownRole(user,'editor','admin'))return fail('Không có quyền xóa bình luận này.',403);
    await q(db,"UPDATE article_comments SET status='deleted' WHERE id=?",existing.id).run();
    await audit(db,user.id,'delete','comment',existing.id);
    return json({ok:true});
  }
  if(path==='/api/comments'&&req.method==='POST'){
    if(!user)return fail('Đăng nhập để bình luận.',401);
    const body=await parseJson(req),slug=trim(body.slug,120),message=trim(body.body,3000);
    if(!message||message.length<2)return fail('Nội dung bình luận không hợp lệ.',400);
    const ip=await digest(req.headers.get('CF-Connecting-IP')||'local');
    if(!await rateLimit(db,'comment:'+ip,15,900))return fail('Đã vượt giới hạn bình luận.',429);
    const article=await q(db,"SELECT id FROM articles WHERE slug=? AND status='published'",slug).first();
    if(!article)return fail('Không tìm thấy bài viết.',404);
    const commentId=id();
    await q(db,"INSERT INTO article_comments(id,article_id,user_id,body,status) VALUES(?,?,?,?,'visible')",commentId,article.id,user.id,message).run();
    await audit(db,user.id,'comment','article',article.id,{comment_id:commentId});
    return json({id:commentId},201);
  }
  if(path==='/api/likes'&&req.method==='POST'){
    if(!user)return fail('Đăng nhập để yêu thích.',401);
    const body=await parseJson(req),slug=trim(body.slug,120);
    const article=await q(db,"SELECT id FROM articles WHERE slug=? AND status='published'",slug).first();
    if(!article)return fail('Không tìm thấy bài viết.',404);
    const already=await q(db,'SELECT 1 AS yes FROM article_likes WHERE article_id=? AND user_id=?',article.id,user.id).first();
    if(already)await q(db,'DELETE FROM article_likes WHERE article_id=? AND user_id=?',article.id,user.id).run();
    else await q(db,'INSERT INTO article_likes(article_id,user_id) VALUES(?,?)',article.id,user.id).run();
    const count=await q(db,'SELECT COUNT(*) AS n FROM article_likes WHERE article_id=?',article.id).first();
    return json({liked:!already,total:Number(count.n)});
  }
  const moderateComment=path.match(/^\/api\/editor\/comments\/([0-9a-f-]{36})\/moderate$/);
  if(moderateComment&&req.method==='POST'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    const existing=await q(db,'SELECT id FROM article_comments WHERE id=?',moderateComment[1]).first();
    if(!existing)return fail('Không tìm thấy bình luận.',404);
    const body=await parseJson(req),status=trim(body.status,30);
    if(!['visible','hidden','deleted'].includes(status))return fail('Trạng thái không hợp lệ.',400);
    await q(db,'UPDATE article_comments SET status=? WHERE id=?',status,existing.id).run();
    await audit(db,user.id,'moderate','comment',existing.id,{status});
    return json({ok:true});
  }
  if(path==='/api/editor/comments'&&req.method==='GET'){
    if(!ownRole(user,'editor','admin'))return fail('Không có quyền.',403);
    const rows=await db.prepare("SELECT c.id,c.body,c.status,c.created_at,a.title AS article_title,u.display_name AS author FROM article_comments c JOIN articles a ON a.id=c.article_id LEFT JOIN users u ON u.id=c.user_id ORDER BY c.created_at DESC LIMIT 200").all();
    return json({items:rows.results});
  }
  return fail('Không tìm thấy API.',404);
}
export async function handleApi(req,env,url){
  try{return await handler(req,env,url)}
  catch(e){if(e?.status)return fail(e.message,e.status);console.error('API failure',String(e));return fail('Lỗi máy chủ.',500)}
}
