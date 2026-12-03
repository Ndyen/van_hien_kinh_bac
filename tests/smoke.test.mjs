import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import worker from '../site/_worker.js';
import {ARTICLES,CATEGORIES} from '../site/content.js';
const index=await readFile(new URL('../site/index.html',import.meta.url),'utf8');
const env={ASSETS:{async fetch(request){const path=new URL(request.url).pathname;return path==='/'?new Response(index,{headers:{'Content-Type':'text/html; charset=utf-8'}}):new Response('not found',{status:404});}}};
async function get(path,init={}){return worker.fetch(new Request('https://example.pages.dev'+path,init),env)}
test('content identifiers and slugs unique',()=>{assert.equal(new Set(ARTICLES.map(a=>a.slug)).size,ARTICLES.length);assert.equal(new Set(CATEGORIES.map(c=>c.id)).size,CATEGORIES.length);for(const a of ARTICLES){assert.match(a.slug,/^[a-z0-9-]+$/);assert.ok(a.title&&a.body.length);assert.ok(CATEGORIES.some(c=>c.id===a.category));}});
test('homepage serves crawlable Vietnamese HTML and runtime canonical',async()=>{const r=await get('/');const s=await r.text();assert.equal(r.status,200);assert.match(s,/<h1>Văn hiến Kinh Bắc<\/h1>/);assert.match(s,/https:\/\/example.pages.dev\//);assert.doesNotMatch(s,/van-hien-kinh-bac.pages.dev/);assert.equal(r.headers.get('X-Frame-Options'),'DENY');});
test('articles server render body, title, canonical, and OG once',async()=>{for(const a of ARTICLES){const r=await get('/bai-viet/'+a.slug+'/');const s=await r.text();assert.equal(r.status,200);assert.ok(s.includes(a.title));assert.ok(s.includes(a.body[0]));assert.ok(s.includes('https://example.pages.dev/bai-viet/'+a.slug+'/'));assert.equal((s.match(/rel="canonical"/g)||[]).length,1);assert.equal((s.match(/property="og:title"/g)||[]).length,1);}});
test('about route and unknown route',async()=>{const about=await get('/gioi-thieu/');assert.match(await about.text(),/Giới thiệu Văn hiến Kinh Bắc/);const miss=await get('/bai-viet/khong-co-bai-nay/');assert.equal(miss.status,404);assert.equal((await get('/random-route/')).status,404);});
test('sitemap and robots reflect actual host',async()=>{const sm=await get('/sitemap.xml');const xml=await sm.text();assert.equal(sm.status,200);assert.match(xml,/https:\/\/example.pages.dev\/bai-viet/);assert.doesNotMatch(xml,/van-hien-kinh-bac.pages.dev/);const rb=await get('/robots.txt');assert.match(await rb.text(),/example.pages.dev\/sitemap.xml/);});
test('mutating API requests denied and unknown APIs unavailable',async()=>{assert.equal((await get('/api/posts',{method:'POST',body:'{}'})).status,503);assert.equal((await get('/api/posts')).status,503);assert.equal((await get('/api/health')).status,200);});
test('HEAD provides no response body',async()=>{const r=await get('/bai-viet/'+ARTICLES[0].slug+'/',{method:'HEAD'});assert.equal(r.status,200);assert.equal(await r.text(),'');});
