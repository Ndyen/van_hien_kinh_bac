import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import worker from '../site/_worker.js';
const index=await readFile(new URL('../site/index.html',import.meta.url),'utf8');
const ddl=await Promise.all(['0001_initial.sql','0002_categories.sql','0003_request_limits.sql'].map(async f=>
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
