// Cloudflare Pages Advanced Mode; V1 is public and read-only, with no D1/R2 bindings.
import {ARTICLES,CATEGORIES,bySlug,categoryName} from './content.js';
import {handleApi,extractYouTubeId} from './cms-api.js';
const escapeHtml = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SECURE_HEADERS = {
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Referrer-Policy':'strict-origin-when-cross-origin',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https:; frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
};
function secure(response,url){
  const headers=new Headers(response.headers);
  for(const [key,value] of Object.entries(SECURE_HEADERS)){
    if(key==='Content-Security-Policy'&&headers.has(key))continue;
    headers.set(key,value);
  }
  if(url.protocol==='https:') headers.set('Strict-Transport-Security','max-age=31536000; includeSubDomains');
  if((headers.get('Content-Type')||'').includes('text/html')&&!headers.has('Cache-Control')) headers.set('Cache-Control','public, max-age=60');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
const articleUrl=(origin,a)=>origin+'/bai-viet/'+encodeURIComponent(a.slug)+'/';
const pageHeader=(title,desc,canonical,type,ogImage='')=>[
  '<title>'+escapeHtml(title)+'</title>',
  '<meta name="description" content="'+escapeHtml(desc)+'">',
  '<link rel="canonical" href="'+escapeHtml(canonical)+'">',
  '<meta property="og:type" content="'+escapeHtml(type)+'">',
  '<meta property="og:locale" content="vi_VN">',
  '<meta property="og:site_name" content="Văn hiến Kinh Bắc">',
  '<meta property="og:url" content="'+escapeHtml(canonical)+'">',
  '<meta property="og:title" content="'+escapeHtml(title)+'">',
  '<meta property="og:description" content="'+escapeHtml(desc)+'">',
  ogImage?'<meta property="og:image" content="'+escapeHtml(ogImage)+'">':'',
  '<meta name="twitter:card" content="'+(ogImage?'summary_large_image':'summary')+'">',
  ogImage?'<meta name="twitter:image" content="'+escapeHtml(ogImage)+'">':''
].filter(Boolean).join('');
function updateHead(html,title,desc,canonical,type,ogImage=''){
  // Replace the bootstrap head metadata with exactly one set of canonical/OG tags.
  html=html.replace(/<meta name="description"[^>]*>/,'');
  html=html.replace(/<link rel="canonical"[^>]*>/,'');
  html=html.replace(/<meta property="og:[^>]*>/g,'');
  html=html.replace(/<title>[\s\S]*?<\/title>/,pageHeader(title,desc,canonical,type,ogImage));
  return html;
}
function injectContent(html,content){
  const marker=/<!--APP-SERVER-START-->[\s\S]*?<!--APP-SERVER-END-->/;
  if(!marker.test(html)) throw Error('Không tìm thấy marker APP-SERVER trong index.html');
  return html.replace(marker,'<!--APP-SERVER-START-->'+content+'<!--APP-SERVER-END-->');
}
function homeContent(extra=[]){
  const seen=new Set(ARTICLES.map(a=>a.slug));
  const merged=[...ARTICLES,...extra.filter(a=>!seen.has(a.slug))];
  const cards=merged.map(a=>{
    const img=safePublicImage(a.image_url);
    const hasYt=Boolean(extractYouTubeId(a.youtube_url||''));
    return '<article class="article-card">'+(img?'<a class="article-card-media" href="/bai-viet/'+encodeURIComponent(a.slug)+'/"><img src="'+escapeHtml(img)+'" alt="'+escapeHtml(a.title)+'" loading="lazy"></a>':'')+'<div class="pill-row"><span class="pill">'+escapeHtml(categoryName(a.category))+'</span>'+(hasYt?'<span class="video-pill">▶ Video</span>':'')+'</div><h3><a href="/bai-viet/'+encodeURIComponent(a.slug)+'/">'+escapeHtml(a.title)+'</a></h3><p>'+escapeHtml(a.excerpt)+'</p></article>';
  }).join('');
  const cats=CATEGORIES.map(c=>'<a class="category-card" href="/?chuyen-muc='+encodeURIComponent(c.id)+'"><div class="category-icon">'+escapeHtml(c.icon)+'</div><h3>'+escapeHtml(c.name)+'</h3><p>'+escapeHtml(c.description)+'</p></a>').join('');
  return '<section class="hero"><div class="hero-copy"><span class="eyebrow">Một miền di sản · Nghìn năm văn hiến</span><h1>Văn hiến Kinh Bắc</h1><p>Tìm hiểu lịch sử, di sản chùa Bút Tháp, nghệ thuật tranh dân gian Đông Hồ, dân ca Quan họ và ký ức làng quê qua nguồn tư liệu minh bạch.</p></div><figure class="hero-art"><img src="/assets/hero-kinh-bac.jpg" alt="Minh họa nghệ thuật phong cách tranh dân gian Đông Hồ và chùa Bút Tháp Kinh Bắc" fetchpriority="high"><figcaption>Minh họa nghệ thuật lấy cảm hứng từ chùa Bút Tháp và tranh dân gian Đông Hồ</figcaption></figure></section><section class="section"><h2>Khám phá theo chủ đề</h2><div class="grid">'+cats+'</div></section><section class="section"><h2>Bài viết và tư liệu</h2><div class="grid">'+cards+'</div></section>';
}
function safePublicImage(v){
  const s=String(v||'').trim();
  if(!s)return '';
  if(/^\/api\/images\/[0-9a-f-]{36}\/(?:avatar-)?[0-9a-f-]{36}\.(jpg|png|webp|gif)$/i.test(s))return s;
  if(/^\/assets\/[a-z0-9_.-]+\.(jpg|jpeg|png|webp|svg)$/i.test(s))return s;
  try{return new URL(s).protocol==='https:'?s:''}catch{return ''}
}
function articleContent(a){
  const img=safePublicImage(a.image_url);
  const ytId=extractYouTubeId(a.youtube_url||'');
  const coverHtml=img?'<figure class="article-cover"><img src="'+escapeHtml(img)+'" alt="'+escapeHtml(a.title)+'" fetchpriority="high"></figure>':'';
  const ytHtml=ytId?'<div class="video-box"><div class="video-frame"><iframe src="https://www.youtube-nocookie.com/embed/'+escapeHtml(ytId)+'?rel=0" title="Video YouTube: '+escapeHtml(a.title)+'" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div><p class="caption"><a class="card-link" href="https://www.youtube.com/watch?v='+escapeHtml(ytId)+'" target="_blank" rel="noopener noreferrer">Xem video trực tiếp trên YouTube ↗</a></p></div>':'';
  return '<div class="breadcrumbs"><a href="/">Trang chủ</a> / <a href="/?chuyen-muc='+encodeURIComponent(a.category)+'">'+escapeHtml(categoryName(a.category))+'</a></div><article class="article"><header class="article-head"><span class="pill">'+escapeHtml(categoryName(a.category))+'</span><h1>'+escapeHtml(a.title)+'</h1><p class="lead">'+escapeHtml(a.excerpt)+'</p></header>'+coverHtml+ytHtml+'<div class="body">'+a.body.map(p=>'<p>'+escapeHtml(p)+'</p>').join('')+'</div><aside class="note"><strong>Thông tin biên tập:</strong> '+escapeHtml(a.description)+'</aside><section class="references"><h2>Tài liệu tham khảo</h2>'+(a.references?.length?'<ol>'+a.references.map(ref=>'<li>'+escapeHtml((ref.creator?ref.creator+' — ':'')+ref.title+(ref.publication_year?' ('+ref.publication_year+')':''))+(ref.source_url&&/^https?:\/\//i.test(ref.source_url)?' <a href="'+escapeHtml(ref.source_url)+'" target="_blank" rel="noopener noreferrer">Nguồn trực tuyến</a>':'')+'</li>').join('')+'</ol>':'<p>Nội dung giới thiệu hoặc bài viết chưa có danh mục nguồn dẫn hiển thị.</p>')+'<p><a class="card-link" href="/">← Trở về trang chủ</a></p></section></article>';
}
function aboutContent(){return '<article class="article"><h1>Giới thiệu Văn hiến Kinh Bắc</h1><p>Dự án cộng đồng sưu tầm và đối chiếu tư liệu văn hóa, lịch sử, nghệ thuật vùng Kinh Bắc.</p><p>Các sự kiện lịch sử cần có nguồn dẫn, ký ức cộng đồng và truyền tích phải được phân biệt rõ.</p><p>Văn hiến Kinh Bắc độc lập với website Đại Trạch ơi; không chia sẻ dữ liệu cá nhân hay cơ sở dữ liệu.</p></article>'}
function xmlSitemap(origin,additional=[]){const items=Array.from(new Set(['/','/gioi-thieu/',...ARTICLES.map(a=>'/bai-viet/'+encodeURIComponent(a.slug)+'/'),...additional.map(slug=>'/bai-viet/'+encodeURIComponent(slug)+'/')]));return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+items.map(path=>'<url><loc>'+escapeHtml(origin+path)+'</loc></url>').join('')+'</urlset>';}
export default {async fetch(req,env){
  const url=new URL(req.url), path=url.pathname;
  if(path.startsWith('/api/')) return secure(await handleApi(req,env,url),url);
  if(req.method!=='GET'&&req.method!=='HEAD') return secure(new Response('Method Not Allowed',{status:405,headers:{Allow:'GET, HEAD'}}),url);
  if(path==='/quan-tri/'||path==='/quan-tri'){
    const adminRes=await env.ASSETS.fetch(new Request(new URL('/quan-tri/',req.url),{method:'GET'}));
    const headers=new Headers(adminRes.headers);
    headers.set('Cache-Control','private, no-store');
    return secure(new Response(req.method==='HEAD'?null:adminRes.body,{status:adminRes.status,statusText:adminRes.statusText,headers}),url);
  }
  if(path==='/robots.txt') return secure(new Response(req.method==='HEAD'?null:'User-agent: *\nAllow: /\nSitemap: '+url.origin+'/sitemap.xml\n',{headers:{'Content-Type':'text/plain; charset=utf-8'}}),url);
  if(path==='/sitemap.xml'){let additional=[];if(env.DB)try{const res=await env.DB.prepare("SELECT slug FROM articles WHERE status='published' ORDER BY published_at DESC LIMIT 1000").all();additional=(res.results||[]).map(row=>row.slug)}catch(e){console.error('Sitemap DB',String(e))}return secure(new Response(req.method==='HEAD'?null:xmlSitemap(url.origin,additional),{headers:{'Content-Type':'application/xml; charset=utf-8'}}),url)}
  let title='Văn hiến Kinh Bắc | Lịch sử, di sản và nghệ thuật', desc='Không gian tìm hiểu lịch sử, di sản, nghệ thuật và ký ức làng quê Kinh Bắc.', canonical=url.origin+'/',type='website',body='',ogImage=url.origin+'/assets/hero-kinh-bac.jpg';
  if(path==='/'||path==='/index.html') {
    let extra=[];
    if(env.DB){try{const res=await env.DB.prepare("SELECT slug,title,summary,category_id,image_url,youtube_url FROM articles WHERE status='published' ORDER BY published_at DESC LIMIT 50").all();extra=(res.results||[]).map(r=>({slug:r.slug,title:r.title,excerpt:r.summary||'',category:r.category_id,image_url:r.image_url||'',youtube_url:r.youtube_url||''}))}catch(e){console.error('Home DB',String(e))}}
    body=homeContent(extra);
  }
  else if(path==='/gioi-thieu/'||path==='/gioi-thieu') {title='Giới thiệu | Văn hiến Kinh Bắc';desc='Nguyên tắc sưu tầm và kiểm chứng tư liệu văn hóa Kinh Bắc.';canonical=url.origin+'/gioi-thieu/';body=aboutContent()}
  else {
    const match=path.match(/^\/bai-viet\/([a-z0-9-]+)\/?$/);
    if(match){let a=bySlug(match[1]);if(!a&&env.DB){try{const item=await env.DB.prepare("SELECT a.id,a.slug,a.title,a.summary,a.body,a.category_id,a.content_type,a.source_status,a.image_url,a.youtube_url FROM articles a WHERE a.slug=? AND a.status='published'").bind(match[1]).first();if(item){let refs=[];try{const rr=await env.DB.prepare("SELECT r.title,r.creator,r.publication_year,r.source_url FROM references_catalog r JOIN article_references ar ON ar.reference_id=r.id WHERE ar.article_id=? ORDER BY r.title").bind(item.id).all();refs=rr.results||[]}catch{}a={...item,category:item.category_id,excerpt:item.summary,body:item.body.split(/\n+/).filter(Boolean),description:'Bài đã xuất bản từ hệ thống biên tập; trạng thái nguồn: '+item.source_status,references:refs}};}catch(e){console.error('Load published article',String(e))}}if(!a)return secure(new Response('Không tìm thấy bài viết',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8'}}),url);title=a.title+' | Văn hiến Kinh Bắc';desc=a.excerpt;canonical=articleUrl(url.origin,a);type='article';const safeImg=safePublicImage(a.image_url);if(safeImg)ogImage=safeImg.startsWith('/')?url.origin+safeImg:safeImg;body=articleContent(a)}
    else {
      // Serve only actual static asset paths; prevent Pages' SPA fallback for unknown HTML routes.
      if(!/^\/[a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,8}$/.test(path))return secure(new Response('Không tìm thấy trang',{status:404,headers:{'Content-Type':'text/plain; charset=utf-8'}}),url);
      return secure(await env.ASSETS.fetch(req),url);
    }
  }
  const root=await env.ASSETS.fetch(new Request(new URL('/',req.url),{method:'GET'}));
  if(!root.ok) return secure(new Response('Không tải được giao diện gốc',{status:503}),url);
  let html=updateHead(await root.text(),title,desc,canonical,type,ogImage);
  html=injectContent(html,body);
  return secure(new Response(req.method==='HEAD'?null:html,{status:200,headers:{'Content-Type':'text/html; charset=utf-8'}}),url);
}};
