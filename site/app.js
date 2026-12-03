import {mountCommunity} from './public-community.js';
import {ARTICLES,CATEGORIES,bySlug,categoryName} from './content.js';
const app=document.querySelector('#app');
const escapeHtml=(v)=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const norm=(v)=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();
const categoryLink=(id)=>'/?chuyen-muc='+encodeURIComponent(id);
const safeImg=(v)=>{const s=String(v||'').trim();if(!s)return '';if(/^\/api\/images\/[0-9a-f-]{36}\/(?:avatar-)?[0-9a-f-]{36}\.(jpg|png|webp|gif)$/i.test(s)||/^\/assets\/[a-z0-9_.-]+\.(jpg|jpeg|png|webp|svg)$/i.test(s))return s;try{return new URL(s).protocol==='https:'?s:''}catch{return ''}};
const safeAvatar=(v)=>{const s=String(v||'').trim();return /^\/api\/images\/[0-9a-f-]{36}\/avatar-[0-9a-f-]{36}\.(jpg|png|webp|gif)$/i.test(s)?s:''};
const initials=(name)=>String(name||'TV').trim().split(/\s+/).slice(-2).map(w=>w[0]||'').join('').toUpperCase().slice(0,2)||'TV';
function avatarHtml(u,cls='avatar-sm'){
  const url=safeAvatar(u?.avatar_url),name=u?.display_name||'Thành viên';
  return url?'<img class="avatar '+cls+'" src="'+escapeHtml(url)+'" alt="Ảnh đại diện '+escapeHtml(name)+'" loading="lazy">':'<span class="avatar '+cls+'" aria-hidden="true">'+escapeHtml(initials(name))+'</span>';
}
function loadHeaderAccount(){
  const box=document.querySelector('#headerAccount');
  if(!box)return;
  fetch('/api/session',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).then(data=>{
    const u=data?.user;
    if(u){
      box.innerHTML='<a class="user-pill" href="/quan-tri/" title="Hồ sơ cá nhân & quản trị">'+avatarHtml(u,'avatar-sm')+'<span class="user-pill-name">'+escapeHtml(u.display_name)+'</span></a>';
    }else{
      box.innerHTML='<a class="filter" href="/quan-tri/">Đăng nhập / Đăng ký</a>';
    }
  }).catch(()=>{box.innerHTML='<a class="filter" href="/quan-tri/">Tài khoản</a>'});
}
function articleCard(a){
  const img=safeImg(a.image_url);
  const hasYt=Boolean(a.youtube_url);
  return '<article class="article-card">'
    +(img?'<a class="article-card-media" href="/bai-viet/'+encodeURIComponent(a.slug)+'/"><img src="'+escapeHtml(img)+'" alt="'+escapeHtml(a.title)+'" loading="lazy"></a>':'')
    +'<div class="pill-row"><span class="pill">'+escapeHtml(categoryName(a.category))+'</span>'+(hasYt?'<span class="video-pill">▶ Video</span>':'')+'</div>'
    +'<h3><a href="/bai-viet/'+encodeURIComponent(a.slug)+'/">'+escapeHtml(a.title)+'</a></h3>'
    +'<p>'+escapeHtml(a.excerpt)+'</p>'
    +'<a class="card-link" href="/bai-viet/'+encodeURIComponent(a.slug)+'/">Đọc bài →</a></article>';
}
function home(){
  const selected=new URL(location.href).searchParams.get('chuyen-muc')||'tat-ca';
  app.innerHTML='<section class="hero">'
    +'<div class="hero-copy"><span class="eyebrow">Một miền di sản · Nghìn năm văn hiến</span><h1>Văn hiến Kinh Bắc</h1>'
    +'<p>Tìm hiểu lịch sử, di sản chùa Bút Tháp, nghệ thuật tranh dân gian Đông Hồ, dân ca Quan họ và ký ức làng quê qua nguồn tư liệu được giới thiệu minh bạch.</p>'
    +'<div class="hero-actions"><a class="btn" href="#kham-pha">Khám phá nội dung</a><a class="filter" href="/quan-tri/">Hồ sơ &amp; Đóng góp tư liệu</a></div></div>'
    +'<figure class="hero-art"><img src="/assets/hero-kinh-bac.jpg" alt="Minh họa nghệ thuật phong cách tranh dân gian Đông Hồ và chùa Bút Tháp Kinh Bắc" fetchpriority="high"><figcaption>Minh họa nghệ thuật lấy cảm hứng từ chùa Bút Tháp (Tháp Báo Nghiêm) và tranh dân gian Đông Hồ</figcaption></figure>'
    +'</section>'
    +'<div class="motif-divider" aria-hidden="true">❖</div>'
    +'<section class="section"><span class="kicker">Không gian tri thức</span><h2>Khám phá theo chủ đề</h2><div class="grid">'
    +CATEGORIES.map(c=>'<a class="category-card" href="'+categoryLink(c.id)+'"><div class="category-icon" aria-hidden="true">'+c.icon+'</div><h3>'+escapeHtml(c.name)+'</h3><p>'+escapeHtml(c.description)+'</p></a>').join('')
    +'</div></section>'
    +'<section class="section" id="kham-pha"><span class="kicker">Kho bài viết &amp; tư liệu</span><h2>Bài viết và tư liệu</h2>'
    +'<p class="lead">Các bài dẫn nhập và bài viết đã thẩm định từ hệ thống biên tập. Hỗ trợ tìm kiếm tiếng Việt có dấu và không dấu.</p>'
    +'<search><div class="toolbar"><label class="sr-only" for="search">Tìm bài viết</label><input class="search" type="search" id="search" placeholder="Tìm kiếm bài viết (có dấu hoặc không dấu)…" autocorrect="off" autocapitalize="none" spellcheck="false"></div></search>'
    +'<div class="filters" id="filters"></div><p id="count" class="caption" aria-live="polite"></p><div class="grid" id="articleList"></div></section>'
    +'<section class="heritage-band" aria-label="Sắc màu văn hóa Kinh Bắc">'
    +'<div class="heritage-band-copy"><span class="kicker">Hồn cốt miền Bắc sông Hồng</span><h2>Sắc màu Đông Hồ &amp; Bóng tháp Bút Tháp</h2>'
    +'<p>Từ bản khắc gỗ trên nền giấy điệp làng Đông Hồ đến tháp đá Báo Nghiêm cổ kính bên dòng sông Đuống, mỗi nếp làng, câu Quan họ và trang sử địa phương đều là lớp trầm tích quý giá cần được gìn giữ có đối chiếu nguồn gốc.</p>'
    +'<div class="heritage-tags"><span class="heritage-tag">Tranh dân gian Đông Hồ</span><span class="heritage-tag">Chùa Bút Tháp</span><span class="heritage-tag">Dân ca Quan họ</span><span class="heritage-tag">Làng cổ Kinh Bắc</span></div>'
    +'<div class="toolbar"><a class="btn" href="/quan-tri/">Tham gia cộng đồng &amp; Gửi tư liệu</a></div></div>'
    +'<figure class="heritage-band-art"><img src="/assets/dong-ho-art.jpg" alt="Minh họa họa tiết tranh dân gian Đông Hồ với hoa sen, cá chép và nón quai thao" loading="lazy"><figcaption>Minh họa họa tiết lấy cảm hứng từ tranh dân gian Đông Hồ &amp; nón quai thao Kinh Bắc</figcaption></figure>'
    +'</section>'
    +'<section class="section note"><strong>Nguyên tắc tư liệu</strong><p>Phân biệt sự kiện có nguồn, diễn giải, truyền tích và ký ức cộng đồng. Hình minh họa mỹ thuật luôn được ghi nhãn rõ, không thay thế ảnh tư liệu gốc.</p></section>';
  const buttons=[{id:'tat-ca',name:'Tất cả'},...CATEGORIES];
  const filters=app.querySelector('#filters');
  filters.innerHTML=buttons.map(c=>'<button class="filter" type="button" data-category="'+c.id+'" aria-pressed="false">'+escapeHtml(c.name)+'</button>').join('');
  let filter=CATEGORIES.some(c=>c.id===selected)?selected:'tat-ca';
  let allArticles=ARTICLES.slice();
  const render=()=>{
    const query=norm(app.querySelector('#search').value.trim());
    const rows=allArticles.filter(a=>(filter==='tat-ca'||a.category===filter)&&norm([a.title,a.excerpt,categoryName(a.category),a.body.join(' ')].join(' ')).includes(query));
    filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===filter)));
    app.querySelector('#count').textContent=rows.length+' bài viết';
    app.querySelector('#articleList').innerHTML=rows.length?rows.map(articleCard).join(''):'<p class="empty">Chưa có bài phù hợp. Thử từ khóa khác.</p>';
  };
  filters.addEventListener('click',e=>{const b=e.target.closest('button[data-category]');if(!b)return;filter=b.dataset.category;history.replaceState(null,'',filter==='tat-ca'?'/':categoryLink(filter));render()});
  app.querySelector('#search').addEventListener('input',render);
  render();
  fetch('/api/articles?limit=50').then(r=>r.ok?r.json():null).then(data=>{
    if(!data?.items)return;
    const fromDB=data.items.map(a=>({slug:a.slug,title:a.title,excerpt:a.summary||'',category:a.category_id,image_url:a.image_url||'',youtube_url:a.youtube_url||'',body:[a.body||'']}));
    const seen=new Set(ARTICLES.map(a=>a.slug));
    allArticles=[...fromDB.filter(a=>!seen.has(a.slug)),...ARTICLES];
    render();
  }).catch(()=>{});
}
function article(slug){
  const a=bySlug(slug);
  if(!a){if(document.querySelector('#app article.article'))return;notFound();return}
  document.title=a.title+' | Văn hiến Kinh Bắc';
  app.innerHTML='<div class="breadcrumbs"><a href="/">Trang chủ</a> / <a href="'+categoryLink(a.category)+'">'+escapeHtml(categoryName(a.category))+'</a></div>'
    +'<article class="article"><header class="article-head"><span class="pill">'+escapeHtml(categoryName(a.category))+'</span><h1>'+escapeHtml(a.title)+'</h1><p class="lead">'+escapeHtml(a.excerpt)+'</p></header>'
    +'<div class="body">'+a.body.map(p=>'<p>'+escapeHtml(p)+'</p>').join('')+'</div>'
    +'<aside class="note"><strong>Thông tin biên tập:</strong> '+escapeHtml(a.description)+' Bài giới thiệu, chưa được xem là công trình khảo cứu đã phản biện.</aside>'
    +'<div class="references"><h2>Nguồn và tư liệu tham khảo</h2>'+(a.references.length?'<ol>'+a.references.map(r=>'<li><a href="'+escapeHtml(r.url)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(r.title)+'</a></li>').join('')+'</ol>':'<p>Chưa dẫn tài liệu gốc vì bài viết hiện chỉ giới thiệu dự án và phương pháp sưu tầm.</p>')+'<p><a class="card-link" href="/">← Trở về trang chủ</a></p></div></article>';
}
function about(){
  document.title='Giới thiệu | Văn hiến Kinh Bắc';
  app.innerHTML='<section class="article"><span class="kicker">Về dự án</span><h1>Gìn giữ và đối chiếu ký ức Kinh Bắc</h1><p class="lead">Văn hiến Kinh Bắc là dự án cộng đồng giới thiệu văn hóa, lịch sử, nghệ thuật và đời sống làng quê vùng Kinh Bắc.</p><h2>Nguyên tắc xuất bản</h2><p>Nội dung phải ghi nguồn khi đề cập sự kiện và niên đại. Tư liệu truyền khẩu, truyền tích và diễn giải được phân biệt với tài liệu lịch sử. Mỗi hình ảnh và tài liệu cần có quyền sử dụng phù hợp.</p><h2>Tính năng cộng đồng &amp; biên tập</h2><p>Thành viên có thể đăng ký tài khoản, cập nhật hồ sơ cá nhân, ảnh đại diện, gửi tư liệu đóng góp, yêu thích, chia sẻ và bình luận bài viết. Ban biên tập quản trị bài viết kèm ảnh minh họa, video YouTube và danh mục nguồn tham khảo trên cơ sở dữ liệu độc lập.</p><h2>Đại Trạch ơi</h2><p>Đây là một dự án cộng đồng độc lập. Văn hiến Kinh Bắc không sử dụng tài khoản hoặc cơ sở dữ liệu của Đại Trạch ơi. <a class="card-link" href="https://daitrach-oi.pages.dev/" target="_blank" rel="noopener noreferrer">Xem Đại Trạch ơi ↗</a></p></section>';
}
function notFound(){
  document.title='Không tìm thấy | Văn hiến Kinh Bắc';
  app.innerHTML='<section class="article"><h1>Không tìm thấy trang</h1><p>Địa chỉ có thể đã được thay đổi hoặc chưa được xuất bản.</p><p><a class="btn" href="/">Về trang chủ</a></p></section>';
}
const menu=document.querySelector('#menuButton');
if(menu)menu.addEventListener('click',()=>{const nav=document.querySelector('#siteNav');const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open))});
const segments=decodeURI(location.pathname).split('/').filter(Boolean);
if(!segments.length||(segments.length===1&&segments[0]==='index.html')){home()}
else if(segments[0]==='bai-viet'&&segments.length===2){article(segments[1])}
else if(segments[0]==='gioi-thieu'&&segments.length===1){about()}
else{notFound()}
loadHeaderAccount();
mountCommunity();
