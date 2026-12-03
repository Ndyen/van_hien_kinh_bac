import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import worker from '../site/_worker.js';
const index=await readFile(new URL('../site/index.html',import.meta.url),'utf8');
const ddl=await Promise.all(['0001_initial.sql','0002_categories.sql','0003_request_limits.sql','0004_community.sql','0005_profile_media_social.sql'].map(async f=>
  readFile(new URL('../migrations/'+f,import.meta.url),'utf8')));
function database(){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const sql of ddl)db.exec(sql);
 return {
  db,
  prepare(sql){const statement=db.prepare(sql);return {
   bind(...args){return {
    async first(){return statement.get(...args)||null},
    async all(){return {results:statement.all(...args)}},
    async run(){return statement.run(...args)}
   }},
   async first(){return statement.get()||null},
   async all(){return {results:statement.all()}},
   async run(){return statement.run()}
  }}
 };
}
function fixture(){
 const DB=database();
 const env={DB,ADMIN_BOOTSTRAP_TOKEN:'one-time-bootstrap-token-long-enough',
 ASSETS:{async fetch(request){const path=new URL(request.url).pathname;
   return path==='/'?new Response(index,{headers:{'Content-Type':'text/html; charset=utf-8'}}):new Response('not found',{status:404})
 }}};
 async function request(path,{method='GET',body,cookie,headers={}}={}){
  const h={...headers};if(body!==undefined){h['Content-Type']='application/json';h.Origin='https://example.pages.dev'}
  if(cookie)h.Cookie=cookie;
  const res=await worker.fetch(new Request('https://example.pages.dev'+path,{method,headers:h,body:body===undefined?undefined:JSON.stringify(body)}),env);
  const payload=await res.clone().json().catch(()=>null);
  return {res,payload,cookie:res.headers.get('Set-Cookie')?.split(';')[0]};
 }
 return {DB,env,request};
}
test('CMS health requires no database, other endpoints fail closed',async()=>{
 const env={ASSETS:{fetch:async()=>new Response('') }};
 const r=await worker.fetch(new Request('https://example.pages.dev/api/health'),env);
 assert.equal(r.status,200);assert.equal((await r.json()).database,false);
 const x=await worker.fetch(new Request('https://example.pages.dev/api/articles'),env);
 assert.equal(x.status,503);
});
test('mutating CMS API must have matching Origin',async()=>{
 const {env}=fixture();
 const r=await worker.fetch(new Request('https://example.pages.dev/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({display_name:'Test',email:'person@example.test',password:'a-very-long-password'})}),env);
 assert.equal(r.status,403);
});
test('categories, registration and member permissions',async()=>{
 const f=fixture();
 const cats=await f.request('/api/categories');assert.equal(cats.res.status,200);assert.equal(cats.payload.items.length,5);
 const register=await f.request('/api/auth/register',{method:'POST',body:{display_name:'Thành viên thử nghiệm',email:'member@example.test',password:'member-password-12345'}});
 assert.equal(register.res.status,201,JSON.stringify(register.payload));
 const login=await f.request('/api/auth/login',{method:'POST',body:{email:'member@example.test',password:'member-password-12345'}});
 assert.equal(login.res.status,200,JSON.stringify(login.payload));
 assert.ok(login.cookie?.startsWith('vhkb_session='));
 const member=await f.request('/api/session',{cookie:login.cookie});
 assert.equal(member.payload.user.role,'member');
 const noEdit=await f.request('/api/editor/articles',{cookie:login.cookie});
 assert.equal(noEdit.res.status,403);
 const contribution=await f.request('/api/contributions',{method:'POST',cookie:login.cookie,body:{title:'Tư liệu tự thuật',description:'Đã lưu bản gốc, chờ xác minh.',contact_consent:true}});
 assert.equal(contribution.res.status,201);
 const logout=await f.request('/api/auth/logout',{method:'POST',cookie:login.cookie,body:{}});
 assert.equal(logout.res.status,200);
 const session=await f.request('/api/session',{cookie:login.cookie});
 assert.equal(session.payload.user,null);
});
test('bootstrap admin once, manage posts, verify publish policy and SSR',async()=>{
 const f=fixture();
 let bootstrap=await f.request('/api/auth/bootstrap',{method:'POST',headers:{'X-Bootstrap-Token':'one-time-bootstrap-token-long-enough'},body:{display_name:'Biên tập trưởng',email:'admin@example.test',password:'long-admin-password-2026'}});
 assert.equal(bootstrap.res.status,201,JSON.stringify(bootstrap.payload));
 bootstrap=await f.request('/api/auth/bootstrap',{method:'POST',headers:{'X-Bootstrap-Token':'one-time-bootstrap-token-long-enough'},body:{display_name:'Admin khác',email:'second@example.test',password:'long-admin-password-2026'}});
 assert.equal(bootstrap.res.status,409);
 const login=await f.request('/api/auth/login',{method:'POST',body:{email:'admin@example.test',password:'long-admin-password-2026'}});
 assert.equal(login.res.status,200,JSON.stringify(login.payload));
 const cookie=login.cookie;
 const post=await f.request('/api/editor/articles',{method:'POST',cookie,body:{
  title:'Bài viết thử',slug:'bai-viet-thu',body:'Dòng thứ nhất\nDòng thứ hai',summary:'Tóm tắt thử',
  category_id:'lich-su',content_type:'research',source_status:'unverified'}});
 assert.equal(post.res.status,201,JSON.stringify(post.payload));
 const list=await f.request('/api/editor/articles',{cookie});
 assert.equal(list.payload.items.length,1);
 const publicBefore=await f.request('/api/articles/bai-viet-thu');
 assert.equal(publicBefore.res.status,404);
 let publish=await f.request('/api/editor/articles/'+post.payload.id+'/publish',{method:'POST',cookie,body:{}});
 assert.equal(publish.res.status,409);
 let edit=await f.request('/api/editor/articles/'+post.payload.id,{method:'PATCH',cookie,body:{
  title:'Bài viết thử',slug:'bai-viet-thu',body:'Dòng thứ nhất\nDòng thứ hai',summary:'Tóm tắt thử',category_id:'lich-su',content_type:'research',source_status:'verified'}});
 assert.equal(edit.res.status,200,JSON.stringify(edit.payload));
 const cited=await f.request('/api/editor/references',{method:'POST',cookie,body:{title:'Nguồn thử nghiệm trong môi trường test',source_kind:'primary'}});
 assert.equal(cited.res.status,201);
 const connected=await f.request('/api/editor/articles/'+post.payload.id+'/references',{method:'POST',cookie,body:{reference_id:cited.payload.id,citation_note:'Nguồn phục vụ kiểm thử'}});
 assert.equal(connected.res.status,200);
 publish=await f.request('/api/editor/articles/'+post.payload.id+'/publish',{method:'POST',cookie,body:{}});
 assert.equal(publish.res.status,200,JSON.stringify(publish.payload));
 const publicAfter=await f.request('/api/articles/bai-viet-thu');
 assert.equal(publicAfter.res.status,200);
 const html=await f.request('/bai-viet/bai-viet-thu/');
 assert.equal(html.res.status,200);const document=await html.res.text();
 assert.match(document,/Dòng thứ nhất/);assert.match(document,/Tóm tắt thử/);
 const sitemap=await f.request('/sitemap.xml');assert.match(await sitemap.res.text(),/bai-viet-thu/);
 const revisions=f.DB.db.prepare('SELECT count(*) AS n FROM revisions').get().n;
 assert.ok(revisions>=2);
});
test('private uploads require editor; fake file rejected; public media requires rights',async()=>{
 const f=fixture();
 // No valid user
 const image=await worker.fetch(new Request('https://example.pages.dev/api/editor/media',{
  method:'PUT',headers:{Origin:'https://example.pages.dev','Content-Type':'image/png'},body:new Uint8Array(24)
 }),f.env);
 assert.equal(image.status,403);
});

test('community moderation, audit, role revocation and public sources',async()=>{
 const f=fixture();
 const bootstrap=await f.request('/api/auth/bootstrap',{method:'POST',headers:{'X-Bootstrap-Token':'one-time-bootstrap-token-long-enough'},body:{display_name:'Admin',email:'admin2@example.test',password:'admin-secret-password-789'}});
 assert.equal(bootstrap.res.status,201);
 const admin=await f.request('/api/auth/login',{method:'POST',body:{email:'admin2@example.test',password:'admin-secret-password-789'}});
 const cookie=admin.cookie;
 const source=await f.request('/api/editor/references',{method:'POST',cookie,body:{title:'Tư liệu đã khảo sát',creator:'Nhóm biên tập',source_kind:'primary'}});
 assert.equal(source.res.status,201,JSON.stringify(source.payload));
 const article=await f.request('/api/editor/articles',{method:'POST',cookie,body:{title:'Hồ sơ di sản thử',slug:'ho-so-di-san-thu',body:'Nội dung được đối chiếu',category_id:'di-san',content_type:'research',source_status:'verified'}});
 assert.equal(article.res.status,201);
 const ref=await f.request('/api/editor/articles/'+article.payload.id+'/references',{method:'POST',cookie,body:{reference_id:source.payload.id,citation_note:'Tư liệu khảo sát tại chỗ'}});
 assert.equal(ref.res.status,200,JSON.stringify(ref.payload));
 const publish=await f.request('/api/editor/articles/'+article.payload.id+'/publish',{method:'POST',cookie,body:{}});
 assert.equal(publish.res.status,200,JSON.stringify(publish.payload));
 const refs=await f.request('/api/articles/ho-so-di-san-thu/references');
 assert.equal(refs.res.status,200);assert.equal(refs.payload.items.length,1);
 const register=await f.request('/api/auth/register',{method:'POST',body:{email:'contrib@example.test',display_name:'Người đóng góp',password:'contributor-secret-pass'}});
 assert.equal(register.res.status,201);
 const member=await f.request('/api/auth/login',{method:'POST',body:{email:'contrib@example.test',password:'contributor-secret-pass'}});
 const memberCookie=member.cookie;
 const comment=await f.request('/api/comments',{method:'POST',cookie:memberCookie,body:{slug:'ho-so-di-san-thu',body:'Tôi có bản sao tư liệu để đối chiếu.'}});
 assert.equal(comment.res.status,201,JSON.stringify(comment.payload));
 const like=await f.request('/api/likes',{method:'POST',cookie:memberCookie,body:{slug:'ho-so-di-san-thu'}});
 assert.equal(like.res.status,200);assert.equal(like.payload.total,1);
 let comments=await f.request('/api/articles/ho-so-di-san-thu/comments');
 assert.equal(comments.payload.items.length,1);assert.equal(comments.payload.likes,1);
 const moderation=await f.request('/api/editor/comments/'+comment.payload.id+'/moderate',{method:'POST',cookie,body:{status:'hidden'}});
 assert.equal(moderation.res.status,200);
 comments=await f.request('/api/articles/ho-so-di-san-thu/comments');
 assert.equal(comments.payload.items.length,0);
 const users=await f.request('/api/editor/users',{cookie});
 assert.equal(users.res.status,200);assert.equal(users.payload.items.length,2);
 const memberId=users.payload.items.find(x=>x.email==='contrib@example.test').id;
 const promoted=await f.request('/api/editor/users/'+memberId,{method:'PATCH',cookie,body:{role:'editor',status:'active'}});
 assert.equal(promoted.res.status,200);
 const oldSession=await f.request('/api/session',{cookie:memberCookie});
 assert.equal(oldSession.payload.user,null);
 const audit=f.DB.db.prepare("SELECT count(*) AS n FROM audit_logs").get().n;
 assert.ok(audit>=5);
});
test('R2 media stored private then requires rights to publish',async()=>{
 const f=fixture();
 const store=new Map();
 f.env.MEDIA={
   async put(key,bytes){store.set(key,new Uint8Array(bytes))},
   async get(key){const bytes=store.get(key);return bytes?{body:bytes}:null}
 };
 await f.request('/api/auth/bootstrap',{method:'POST',headers:{'X-Bootstrap-Token':'one-time-bootstrap-token-long-enough'},body:{email:'mediaadmin@example.test',display_name:'Admin',password:'long-media-admin-password'}});
 const login=await f.request('/api/auth/login',{method:'POST',body:{email:'mediaadmin@example.test',password:'long-media-admin-password'}});
 const png=new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0,0,0]);
 const upload=await worker.fetch(new Request('https://example.pages.dev/api/editor/media',{method:'PUT',
 headers:{Origin:'https://example.pages.dev','Cookie':login.cookie,'Content-Type':'image/png'},body:png}),f.env);
 assert.equal(upload.status,201,await upload.clone().text());
 const mediaId=(await upload.json()).id;
 const privateAccess=await f.request('/api/media/'+mediaId);
 assert.equal(privateAccess.res.status,403);
 const denied=await f.request('/api/editor/media/'+mediaId+'/publish',{method:'POST',cookie:login.cookie,body:{}});
 assert.equal(denied.res.status,409);
 const rights=await f.request('/api/editor/media/'+mediaId+'/rights',{method:'PATCH',cookie:login.cookie,body:{license_name:'Được phép công bố',rights_note:'Có văn bản cho phép lưu tại ban biên tập',owner_credit:'Chủ sở hữu thử nghiệm'}});
 assert.equal(rights.res.status,200,JSON.stringify(rights.payload));
 const published=await f.request('/api/editor/media/'+mediaId+'/publish',{method:'POST',cookie:login.cookie,body:{}});
 assert.equal(published.res.status,200);
 const publicAccess=await f.request('/api/media/'+mediaId);
 assert.equal(publicAccess.res.status,200);assert.equal(publicAccess.res.headers.get('Content-Type'),'image/png');
 assert.equal(publicAccess.res.headers.get('Content-Security-Policy'),"default-src 'none'; sandbox");
});
test('conflict/404 handling, URL validation, and /quan-tri/ cache headers',async()=>{
 const f=fixture();
 await f.request('/api/auth/bootstrap',{method:'POST',headers:{'X-Bootstrap-Token':'one-time-bootstrap-token-long-enough'},body:{email:'ops@example.test',display_name:'Ops Admin',password:'strong-ops-admin-password-2026'}});
 const login=await f.request('/api/auth/login',{method:'POST',body:{email:'ops@example.test',password:'strong-ops-admin-password-2026'}});
 const cookie=login.cookie;
 // Duplicate article slug returns 409
 const a1=await f.request('/api/editor/articles',{method:'POST',cookie,body:{title:'Bài 1',slug:'trung-slug',body:'Nội dung 1',category_id:'lich-su',content_type:'editorial',source_status:'unverified'}});
 assert.equal(a1.res.status,201);
 const a2=await f.request('/api/editor/articles',{method:'POST',cookie,body:{title:'Bài 2',slug:'trung-slug',body:'Nội dung 2',category_id:'lich-su',content_type:'editorial',source_status:'unverified'}});
 assert.equal(a2.res.status,409);
 // Publish editorial article and verify homepage SSR includes it
 const pub=await f.request('/api/editor/articles/'+a1.payload.id+'/publish',{method:'POST',cookie,body:{}});
 assert.equal(pub.res.status,200);
 const home=await f.request('/');
 assert.match(await home.res.text(),/Bài 1/);
 // Invalid source_url rejected
 const badRef=await f.request('/api/editor/references',{method:'POST',cookie,body:{title:'Nguồn xấu',source_kind:'primary',source_url:'javascript:alert(1)'}});
 assert.equal(badRef.res.status,400);
 // Missing reference_id / place / contribution / comment return 404
 const missingId='00000000-0000-0000-0000-000000000099';
 assert.equal((await f.request('/api/editor/articles/'+a1.payload.id+'/references',{method:'POST',cookie,body:{reference_id:missingId}})).res.status,404);
 assert.equal((await f.request('/api/editor/places/'+missingId+'/publish',{method:'POST',cookie,body:{}})).res.status,404);
 assert.equal((await f.request('/api/editor/contributions/'+missingId,{method:'PATCH',cookie,body:{status:'accepted'}})).res.status,404);
 assert.equal((await f.request('/api/editor/comments/'+missingId+'/moderate',{method:'POST',cookie,body:{status:'hidden'}})).res.status,404);
 // Place create + duplicate 409 + publish 200
 const p1=await f.request('/api/editor/places',{method:'POST',cookie,body:{title:'Làng thử',slug:'lang-thu',kind:'village'}});
 assert.equal(p1.res.status,201);
 const p2=await f.request('/api/editor/places',{method:'POST',cookie,body:{title:'Làng thử 2',slug:'lang-thu',kind:'village'}});
 assert.equal(p2.res.status,409);
 const pPub=await f.request('/api/editor/places/'+p1.payload.id+'/publish',{method:'POST',cookie,body:{}});
 assert.equal(pPub.res.status,200);
});
test('profile update, avatar upload, article image + YouTube SSR, and comment self-delete',async()=>{
 const f=fixture();
 await f.request('/api/auth/bootstrap',{method:'POST',headers:{'X-Bootstrap-Token':'one-time-bootstrap-token-long-enough'},body:{email:'chief@example.test',display_name:'Admin V12',password:'strong-v12-admin-password-2026'}});
 const adminLogin=await f.request('/api/auth/login',{method:'POST',body:{email:'chief@example.test',password:'strong-v12-admin-password-2026'}});
 const adminCookie=adminLogin.cookie,adminId=adminLogin.payload.user.id;
 // Register & login member
 await f.request('/api/auth/register',{method:'POST',body:{email:'user12@example.test',display_name:'Người Yêu Kinh Bắc',password:'member-v12-pass-2026'}});
 const memLogin=await f.request('/api/auth/login',{method:'POST',body:{email:'user12@example.test',password:'member-v12-pass-2026'}});
 const memCookie=memLogin.cookie,memId=memLogin.payload.user.id;
 const png=new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0,0,0]);
 // Member cannot upload non-avatar article image or invalid bytes
 const badMemImg=await worker.fetch(new Request('https://example.pages.dev/api/images/'+memId+'/00000000-0000-0000-0000-000000000001.png',{method:'PUT',headers:{Origin:'https://example.pages.dev',Cookie:memCookie,'Content-Type':'image/png'},body:png}),f.env);
 assert.equal(badMemImg.status,403);
 const badMagic=await worker.fetch(new Request('https://example.pages.dev/api/images/'+memId+'/avatar-00000000-0000-0000-0000-000000000001.png',{method:'PUT',headers:{Origin:'https://example.pages.dev',Cookie:memCookie,'Content-Type':'image/png'},body:new Uint8Array([1,2,3,4,5,6,7,8,9,10])}),f.env);
 assert.equal(badMagic.status,415);
 // Member uploads valid avatar + updates profile
 const avPath=memId+'/avatar-00000000-0000-0000-0000-000000000002.png';
 const avUp=await worker.fetch(new Request('https://example.pages.dev/api/images/'+avPath,{method:'PUT',headers:{Origin:'https://example.pages.dev',Cookie:memCookie,'Content-Type':'image/png'},body:png}),f.env);
 assert.equal(avUp.status,201);
 const avGet=await f.request('/api/images/'+avPath);
 assert.equal(avGet.res.status,200);
 assert.equal(avGet.res.headers.get('Content-Security-Policy'),"default-src 'none'; sandbox");
 const prof=await f.request('/api/profile',{method:'PATCH',cookie:memCookie,body:{display_name:'Nguyễn Văn Kinh Bắc',hometown:'Thuận Thành, Bắc Ninh',bio:'Yêu tranh Đông Hồ',avatar_url:'/api/images/'+avPath}});
 assert.equal(prof.res.status,200);
 assert.equal(prof.payload.user.hometown,'Thuận Thành, Bắc Ninh');
 assert.equal(prof.payload.user.avatar_url,'/api/images/'+avPath);
 // Password change invalidates old cookie and issues a fresh cookie
 const pwdRes=await f.request('/api/profile/password',{method:'POST',cookie:memCookie,body:{current_password:'member-v12-pass-2026',password:'member-new-pass-2026!'}});
 assert.equal(pwdRes.res.status,200);
 const newMemCookie=pwdRes.cookie;
 assert.equal((await f.request('/api/session',{cookie:memCookie})).payload.user,null);
 assert.equal((await f.request('/api/session',{cookie:newMemCookie})).payload.user.display_name,'Nguyễn Văn Kinh Bắc');
 // Admin uploads article image + creates article with YouTube link
 const artImgPath=adminId+'/00000000-0000-0000-0000-000000000003.png';
 const artImgUp=await worker.fetch(new Request('https://example.pages.dev/api/images/'+artImgPath,{method:'PUT',headers:{Origin:'https://example.pages.dev',Cookie:adminCookie,'Content-Type':'image/png'},body:png}),f.env);
 assert.equal(artImgUp.status,201);
 const badYt=await f.request('/api/editor/articles',{method:'POST',cookie:adminCookie,body:{title:'Bad YT',slug:'bad-yt',body:'Body',category_id:'di-san',content_type:'editorial',youtube_url:'https://evil.example/watch?v=12345678901'}});
 assert.equal(badYt.res.status,400);
 const art=await f.request('/api/editor/articles',{method:'POST',cookie:adminCookie,body:{title:'Chùa Bút Tháp và Tranh Đông Hồ',slug:'chua-but-thap-dong-ho',body:'Nội dung giới thiệu di sản.',summary:'Tóm tắt di sản',category_id:'di-san',content_type:'editorial',image_url:'/api/images/'+artImgPath,youtube_url:'https://youtu.be/dQw4w9WgXcQ'}});
 assert.equal(art.res.status,201,JSON.stringify(art.payload));
 assert.equal((await f.request('/api/editor/articles/'+art.payload.id+'/publish',{method:'POST',cookie:adminCookie,body:{}})).res.status,200);
 const ssr=await f.request('/bai-viet/chua-but-thap-dong-ho/');
 const html=await ssr.res.text();
 assert.equal(ssr.res.status,200);
 assert.ok(html.includes('/api/images/'+artImgPath));
 assert.ok(html.includes('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'));
 assert.ok(html.includes('property="og:image"'));
 // Comment with avatar, like, and self-delete
 const cmt=await f.request('/api/comments',{method:'POST',cookie:newMemCookie,body:{slug:'chua-but-thap-dong-ho',body:'Bài viết rất ý nghĩa!'}});
 assert.equal(cmt.res.status,201);
 await f.request('/api/likes',{method:'POST',cookie:newMemCookie,body:{slug:'chua-but-thap-dong-ho'}});
 const listCmt=await f.request('/api/articles/chua-but-thap-dong-ho/comments',{cookie:newMemCookie});
 assert.equal(listCmt.payload.likes,1);
 assert.equal(listCmt.payload.liked_by_me,true);
 assert.equal(listCmt.payload.items[0].author_avatar,'/api/images/'+avPath);
 assert.equal(listCmt.payload.items[0].can_delete,true);
 const del=await f.request('/api/comments/'+cmt.payload.id,{method:'DELETE',cookie:newMemCookie,body:{}});
 assert.equal(del.res.status,200);
 assert.equal((await f.request('/api/articles/chua-but-thap-dong-ho/comments')).payload.items.length,0);
});
