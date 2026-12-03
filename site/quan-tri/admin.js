// Browser-only CMS & Profile client. Server enforces all authorization independently.
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ROLE_LABELS={admin:'Quản trị viên',editor:'Biên tập viên',member:'Thành viên'};
const safeAvatar=v=>{const s=String(v||'').trim();return /^\/api\/images\/[0-9a-f-]{36}\/avatar-[0-9a-f-]{36}\.(jpg|png|webp|gif)$/i.test(s)?s:''};
const safeArticleImg=v=>{const s=String(v||'').trim();if(!s)return '';if(/^\/api\/images\/[0-9a-f-]{36}\/(?:avatar-)?[0-9a-f-]{36}\.(jpg|png|webp|gif)$/i.test(s))return s;try{return new URL(s).protocol==='https:'?s:''}catch{return ''}};
const initials=name=>String(name||'TV').trim().split(/\s+/).slice(-2).map(w=>w[0]||'').join('').toUpperCase().slice(0,2)||'TV';
const fmtSize=n=>n>=1048576?(n/1048576).toFixed(2)+' MB':Math.max(1,Math.round(n/1024))+' KB';

let me=null,articles=[],categories=[],removeAvatar=false;

function avatarHtml(u,cls='avatar-lg'){
  const url=safeAvatar(u?.avatar_url),name=u?.display_name||'Thành viên';
  return url?'<img class="avatar '+cls+'" src="'+esc(url)+'" alt="Ảnh đại diện '+esc(name)+'">':'<span class="avatar '+cls+'" aria-hidden="true">'+esc(initials(name))+'</span>';
}

function status(message,error=false){const element=$('#status');element.textContent=message;element.className='note '+(error?'status-error':'status-ok')}

async function request(path,{method='GET',data,body,headers={}}={}){
  const options={method,credentials:'same-origin',headers:{...headers}};
  if(data!==undefined){options.headers['Content-Type']='application/json';options.body=JSON.stringify(data)}
  else if(body!==undefined){options.body=body}
  const res=await fetch('/api/'+path,options);
  let payload;
  try{payload=await res.json()}catch{payload={error:'Máy chủ trả dữ liệu không hợp lệ.'}}
  if(!res.ok)throw Error(payload.error||'HTTP '+res.status);
  return payload;
}

async function detectImageMime(file){
  const u8=new Uint8Array(await file.slice(0,12).arrayBuffer());
  if(u8.length>=3&&u8[0]===0xff&&u8[1]===0xd8&&u8[2]===0xff)return 'image/jpeg';
  if(u8.length>=8&&u8[0]===0x89&&u8[1]===0x50&&u8[2]===0x4e&&u8[3]===0x47&&u8[4]===0x0d&&u8[5]===0x0a&&u8[6]===0x1a&&u8[7]===0x0a)return 'image/png';
  if(u8.length>=6&&u8[0]===0x47&&u8[1]===0x49&&u8[2]===0x46&&u8[3]===0x38&&(u8[4]===0x37||u8[4]===0x39)&&u8[5]===0x61)return 'image/gif';
  if(u8.length>=12&&u8[0]===0x52&&u8[1]===0x49&&u8[2]===0x46&&u8[3]===0x46&&u8[8]===0x57&&u8[9]===0x45&&u8[10]===0x42&&u8[11]===0x50)return 'image/webp';
  return '';
}

async function decodeImage(file){
  if(typeof createImageBitmap==='function'){
    try{const bm=await createImageBitmap(file);return {src:bm,w:bm.width,h:bm.height,close:()=>bm.close()}}catch{}
  }
  const dataUrl=await new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=rej;fr.readAsDataURL(file)});
  const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(Error('Không thể giải mã tệp ảnh "'+file.name+'".'));i.src=dataUrl});
  return {src:img,w:img.naturalWidth||img.width,h:img.naturalHeight||img.height,close:()=>{}};
}

async function prepareAvatar(file){
  if(file.size>15728640)throw Error('Ảnh gốc vượt quá 15 MB.');
  const mime=await detectImageMime(file);
  if(!mime)throw Error('Chỉ hỗ trợ tệp ảnh JPG, PNG, WebP hoặc GIF hợp lệ.');
  const dec=await decodeImage(file);
  try{
    const side=Math.min(dec.w,dec.h),sx=Math.floor((dec.w-side)/2),sy=Math.floor((dec.h-side)/2);
    for(const [size,q] of [[400,0.86],[400,0.72],[320,0.7]]){
      const c=document.createElement('canvas');c.width=size;c.height=size;
      const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,size,size);
      ctx.drawImage(dec.src,sx,sy,side,side,0,0,size,size);
      const blob=await new Promise(res=>c.toBlob(res,'image/jpeg',q));
      if(blob&&blob.size<=500000)return {blob,mime:'image/jpeg',ext:'jpg'};
    }
    throw Error('Ảnh đại diện sau khi nén vẫn vượt 512 KB.');
  }finally{dec.close()}
}

async function prepareArticleImage(file){
  if(file.size>15728640)throw Error('Ảnh gốc vượt quá 15 MB.');
  const mime=await detectImageMime(file);
  if(!mime)throw Error('Chỉ hỗ trợ tệp ảnh JPG, PNG, WebP hoặc GIF hợp lệ.');
  const extMap={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'};
  if(file.size<=1048576)return {blob:file,mime,ext:extMap[mime],compressed:false};
  if(mime==='image/gif')throw Error('Ảnh GIF vượt 1 MB. Vui lòng dùng ảnh GIF nhỏ hơn hoặc JPG/PNG/WebP.');
  const dec=await decodeImage(file);
  try{
    for(const [maxDim,q] of [[1600,0.85],[1600,0.72],[1400,0.65],[1200,0.58],[1000,0.5]]){
      const scale=Math.min(1,maxDim/Math.max(dec.w,dec.h));
      const cw=Math.max(1,Math.round(dec.w*scale)),ch=Math.max(1,Math.round(dec.h*scale));
      const c=document.createElement('canvas');c.width=cw;c.height=ch;
      const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,cw,ch);
      ctx.drawImage(dec.src,0,0,cw,ch);
      const blob=await new Promise(res=>c.toBlob(res,'image/jpeg',q));
      if(blob&&blob.size<=960000)return {blob,mime:'image/jpeg',ext:'jpg',compressed:true};
    }
    throw Error('Ảnh sau khi nén vẫn vượt 1 MB. Vui lòng chọn ảnh khác nhỏ hơn.');
  }finally{dec.close()}
}

function formValues(form){return Object.fromEntries(new FormData(form).entries())}

function renderArticleImagePreview(url){
  const box=$('#articleImagePreview'),btn=$('#clearArticleImgBtn');
  const safe=safeArticleImg(url);
  if(safe){
    box.innerHTML='<img src="'+esc(safe)+'" alt="Xem trước ảnh bài viết">';
    box.hidden=false;btn.hidden=false;
  }else{
    box.innerHTML='';box.hidden=true;btn.hidden=true;
  }
}

function fillProfileUI(){
  if(!me)return;
  removeAvatar=false;
  $('#who').textContent=me.display_name;
  $('#role').textContent='Vai trò: '+(ROLE_LABELS[me.role]||me.role)+(me.hometown?' · '+me.hometown:'');
  $('#profileEmail').textContent=me.email?'Email: '+me.email+' (chỉ hiển thị cho chính chủ và quản trị viên)':'';
  $('#avatarPreview').innerHTML=avatarHtml(me,'avatar-lg');
  $('#profName').value=me.display_name||'';
  $('#profHometown').value=me.hometown||'';
  $('#profBio').value=me.bio||'';
  $('#avatarFile').value='';
  $('#avatarHint').textContent='';
  $('#clearAvatarBtn').hidden=!safeAvatar(me.avatar_url);
}

function show(){
  const signed=!!me,editor=me&&['editor','admin'].includes(me.role);
  $('#authPanel').hidden=signed;
  $('#accountPanel').hidden=!signed;
  $('#editorPanel').hidden=!editor;
  $('#usersTabBtn').hidden=!(me&&me.role==='admin');
  if(signed)fillProfileUI();
}

async function refreshSession(){
  try{
    const result=await request('session');
    me=result.user;
    show();
    if(me&&['editor','admin'].includes(me.role))await loadEditor();
    status(me?'Đã đăng nhập an toàn.':'Đăng nhập hoặc đăng ký để quản lý hồ sơ, bình luận và đóng góp tư liệu.');
  }catch(err){me=null;show();status('Không thể kết nối hệ thống quản trị: '+err.message,true)}
}

async function loadEditor(){
  const [cats,posts]=await Promise.all([request('categories'),request('editor/articles')]);
  categories=cats.items;articles=posts.items;
  $('#categoriesSelect').innerHTML=categories.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.title)+'</option>').join('');
  const rows=$('#articleRows');
  rows.innerHTML=articles.length?articles.map(a=>'<div class="item"><strong>'+esc(a.title)+'</strong><p>'+esc(a.category_title)+' · '+esc(a.status)+' · '+esc(a.source_status)+(a.image_url?' · Có ảnh':'')+(a.youtube_url?' · Có YouTube':'')+'</p><div class="toolbar"><button type="button" class="filter" data-edit="'+esc(a.id)+'">Sửa</button><button type="button" class="filter" data-review="'+esc(a.id)+'">Gửi duyệt</button>'+(me.role==='admin'?'<button type="button" class="filter" data-publish="'+esc(a.id)+'">Xuất bản</button><button type="button" class="filter" data-archive="'+esc(a.id)+'">Lưu trữ</button>':'')+'</div></div>').join(''):'<p>Chưa có bài viết. Hãy tạo bản nháp đầu tiên.</p>';
  rows.querySelectorAll('[data-edit]').forEach(btn=>btn.addEventListener('click',()=>edit(btn.dataset.edit)));
  for(const action of ['review','publish','archive'])rows.querySelectorAll('[data-'+action+']').forEach(btn=>btn.addEventListener('click',()=>changeState(btn.dataset[action],action)));
}

function edit(key){
  const article=articles.find(a=>a.id===key);
  if(!article)return;
  const form=$('#articleForm');
  for(const name of ['title','slug','summary','body','category_id','author_credit','content_type','source_status','image_url','youtube_url']){
    if(form.elements[name])form.elements[name].value=article[name]||'';
  }
  form.elements.article_id.value=article.id;
  $('#articleImageFile').value='';
  $('#articleImgStatus').textContent='';
  renderArticleImagePreview(article.image_url||'');
  $('#editHeading').textContent='Chỉnh sửa: '+article.title;
  form.scrollIntoView({behavior:'smooth'});
}

async function changeState(key,action){
  if(!confirm('Xác nhận thao tác '+action+' với bài viết?'))return;
  try{await request('editor/articles/'+encodeURIComponent(key)+'/'+action,{method:'POST',data:{}});await loadEditor();status('Đã chuyển trạng thái bài viết.')}
  catch(err){status(err.message,true)}
}

function reset(){
  const form=$('#articleForm');form.reset();form.elements.article_id.value='';
  $('#articleImageFile').value='';$('#articleImgStatus').textContent='';
  renderArticleImagePreview('');
  $('#editHeading').textContent='Tạo bài viết mới';
}
$('#resetArticle').addEventListener('click',reset);

// Avatar preview & remove
$('#avatarFile').addEventListener('change',async()=>{
  const file=$('#avatarFile').files[0];
  if(!file){$('#avatarHint').textContent='';return}
  removeAvatar=false;
  try{
    const mime=await detectImageMime(file);
    if(!mime)throw Error('Chỉ hỗ trợ JPG, PNG, WebP hoặc GIF.');
    const fr=new FileReader();
    const url=await new Promise((res,rej)=>{fr.onload=()=>res(fr.result);fr.onerror=rej;fr.readAsDataURL(file)});
    $('#avatarPreview').innerHTML='<img class="avatar avatar-lg" src="'+url+'" alt="Xem trước ảnh đại diện">';
    $('#clearAvatarBtn').hidden=false;
    $('#avatarHint').textContent='Đã chọn "'+file.name+'" ('+fmtSize(file.size)+'). Bấm "Lưu hồ sơ cá nhân" để cắt vuông và lưu.';
  }catch(err){
    $('#avatarFile').value='';$('#avatarPreview').innerHTML=avatarHtml(me,'avatar-lg');
    $('#avatarHint').textContent=err.message;status(err.message,true);
  }
});
$('#clearAvatarBtn').addEventListener('click',()=>{
  removeAvatar=true;$('#avatarFile').value='';
  $('#avatarPreview').innerHTML=avatarHtml({...me,avatar_url:''},'avatar-lg');
  $('#clearAvatarBtn').hidden=true;
  $('#avatarHint').textContent='Ảnh đại diện sẽ được xóa khi bạn bấm "Lưu hồ sơ cá nhân".';
});

$('#profileForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.currentTarget,btn=form.querySelector('button[type=submit]');
  btn.disabled=true;
  try{
    let avatar_url=removeAvatar?'':(me?.avatar_url||'');
    const file=$('#avatarFile').files[0];
    if(file){
      const prep=await prepareAvatar(file);
      const imgPath=me.id+'/avatar-'+crypto.randomUUID()+'.'+prep.ext;
      const up=await request('images/'+imgPath,{method:'PUT',body:prep.blob,headers:{'Content-Type':prep.mime}});
      avatar_url=up.url;
    }
    const res=await request('profile',{method:'PATCH',data:{
      display_name:$('#profName').value.trim(),
      hometown:$('#profHometown').value.trim(),
      bio:$('#profBio').value.trim(),
      avatar_url
    }});
    me=res.user;
    fillProfileUI();
    status('Đã cập nhật hồ sơ cá nhân thành công.');
  }catch(err){status(err.message,true)}
  finally{btn.disabled=false}
});

$('#passwordForm').addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.currentTarget,btn=form.querySelector('button[type=submit]');
  btn.disabled=true;
  try{
    await request('profile/password',{method:'POST',data:formValues(form)});
    form.reset();
    status('Đã cập nhật mật khẩu mới.');
  }catch(err){status(err.message,true)}
  finally{btn.disabled=false}
});

// Article image upload
$('#articleImageFile').addEventListener('change',async()=>{
  const file=$('#articleImageFile').files[0];
  if(!file)return;
  $('#articleImgStatus').textContent='Đang xử lý và tải ảnh…';
  try{
    const prep=await prepareArticleImage(file);
    const imgPath=me.id+'/'+crypto.randomUUID()+'.'+prep.ext;
    const up=await request('images/'+imgPath,{method:'PUT',body:prep.blob,headers:{'Content-Type':prep.mime}});
    $('#articleImageUrl').value=up.url;
    renderArticleImagePreview(up.url);
    $('#articleImgStatus').textContent='Đã tải ảnh thành công ('+fmtSize(prep.blob.size)+(prep.compressed?', đã tự nén':'')+').';
  }catch(err){
    $('#articleImageFile').value='';
    $('#articleImgStatus').textContent=err.message;
    status(err.message,true);
  }
});
$('#articleImageUrl').addEventListener('input',e=>renderArticleImagePreview(e.target.value));
$('#clearArticleImgBtn').addEventListener('click',()=>{
  $('#articleImageFile').value='';$('#articleImageUrl').value='';$('#articleImgStatus').textContent='';
  renderArticleImagePreview('');
});

$('#loginForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector('button');button.disabled=true;try{await request('auth/login',{method:'POST',data:formValues(form)});form.reset();await refreshSession()}catch(err){status(err.message,true)}finally{button.disabled=false}});
$('#registerForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector('button');button.disabled=true;try{await request('auth/register',{method:'POST',data:formValues(form)});form.reset();status('Đã đăng ký tài khoản. Hãy đăng nhập.')}catch(err){status(err.message,true)}finally{button.disabled=false}});
$('#logoutBtn').addEventListener('click',async()=>{try{await request('auth/logout',{method:'POST',data:{}});me=null;show();status('Đã đăng xuất.')}catch(err){status(err.message,true)}});
$('#contributionForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,values=formValues(form);values.contact_consent=form.elements.contact_consent.checked;try{await request('contributions',{method:'POST',data:values});form.reset();status('Đã nhận tư liệu, đang chờ xét duyệt.')}catch(err){status(err.message,true)}});
$('#articleForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,values=formValues(form),key=values.article_id;delete values.article_id;try{await request(key?'editor/articles/'+key:'editor/articles',{method:key?'PATCH':'POST',data:values});reset();await loadEditor();status('Đã lưu bài viết thành bản nháp.')}catch(err){status(err.message,true)}});
$('#placeForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;try{await request('editor/places',{method:'POST',data:formValues(form)});form.reset();await loadPlaces();status('Đã lưu hồ sơ địa danh dạng bản nháp.')}catch(err){status(err.message,true)}});
$('#sourceForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,values=formValues(form);values.publication_year=values.publication_year?Number(values.publication_year):null;try{await request('editor/references',{method:'POST',data:values});form.reset();await loadSources();status('Đã lưu nguồn tham khảo.')}catch(err){status(err.message,true)}});
$('#mediaForm').addEventListener('submit',async event=>{event.preventDefault();const file=$('#mediaFile').files[0];if(!file)return;if(file.size>8*1024*1024)return status('Tệp vượt 8 MB.',true);try{const result=await request('editor/media',{method:'PUT',body:file,headers:{'Content-Type':file.type}});event.currentTarget.reset();status('Tải lên thành công, trạng thái private. Mã tư liệu: '+result.id)}catch(err){status(err.message,true)}});

document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',async()=>{
  document.querySelectorAll('[data-tab]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  const name=button.dataset.tab;
  document.querySelectorAll('.editor-tab').forEach(tab=>tab.hidden=tab.id!=='tab'+name.charAt(0).toUpperCase()+name.slice(1));
  if(name==='users'&&me?.role==='admin')await loadUsers();
  if(name==='places')await loadPlaces();
  if(name==='sources')await loadSources();
  if(name==='comments')await loadComments();
  if(name==='links')await loadLinks();
  if(name==='rights')await loadRights();
  if(name==='contributions'){
    try{
      const {items}=await request('editor/contributions');
      $('#contributionRows').innerHTML=items.length?items.map(v=>'<div class="item"><strong>'+esc(v.title)+'</strong><p>'+esc(v.status)+' · '+esc(v.created_at)+'</p><p>'+esc(JSON.parse(v.submission_json||'{}').description||'')+'</p><div class="toolbar"><button type="button" class="filter" data-moderate="'+esc(v.id)+'" data-next="in_review">Đang xem</button><button type="button" class="filter" data-moderate="'+esc(v.id)+'" data-next="accepted">Chấp nhận</button><button type="button" class="filter" data-moderate="'+esc(v.id)+'" data-next="rejected">Từ chối</button></div></div>').join(''):'<p>Chưa có tư liệu đóng góp.</p>';
      $('#contributionRows').querySelectorAll('[data-moderate]').forEach(btn=>btn.onclick=async()=>{try{await request('editor/contributions/'+btn.dataset.moderate,{method:'PATCH',data:{status:btn.dataset.next,review_note:''}});button.click();status('Đã cập nhật trạng thái tư liệu.')}catch(err){status(err.message,true)}});
    }catch(err){status(err.message,true)}
  }
}));

refreshSession();
request('health').then(h=>{if(!h.media&&$('#mediaNotice'))$('#mediaNotice').textContent='Kho lưu trữ R2 (binding MEDIA) cho tệp PDF lớn chưa được kích hoạt trên tài khoản Cloudflare. Bạn vẫn có thể tải ảnh đại diện bài viết và ảnh đại diện cá nhân trực tiếp trong tab Bài viết và Hồ sơ cá nhân (lưu trên D1 độc lập).'}).catch(()=>{});

async function loadPlaces(){
  try{
    const {items}=await request('editor/places');
    $('#placeRows').innerHTML=items.length?items.map(p=>'<div class="item"><strong>'+esc(p.title)+'</strong><p>'+esc(p.slug)+' · '+esc(p.kind)+' · '+esc(p.editorial_status)+'</p>'+(p.traditional_name||p.modern_name?'<p>'+esc([p.traditional_name,p.modern_name].filter(Boolean).join(' → '))+'</p>':'')+(me?.role==='admin'&&p.editorial_status!=='published'?'<div class="toolbar"><button type="button" class="filter" data-publish-place="'+esc(p.id)+'">Duyệt công khai</button></div>':'')+'</div>').join(''):'<p>Chưa có hồ sơ địa danh.</p>';
    $('#placeRows').querySelectorAll('[data-publish-place]').forEach(b=>b.onclick=async()=>{if(!confirm('Công khai hồ sơ địa danh này?'))return;try{await request('editor/places/'+b.dataset.publishPlace+'/publish',{method:'POST',data:{}});await loadPlaces();status('Đã duyệt công khai địa danh.')}catch(e){status(e.message,true)}});
  }catch(e){status(e.message,true)}
}
async function loadSources(){
  try{
    const {items}=await request('editor/references');
    $('#sourceRows').innerHTML=items.length?items.map(r=>'<div class="item"><strong>'+esc(r.title)+'</strong><p>'+esc([r.creator,r.publication_year,r.source_kind].filter(Boolean).join(' · '))+'</p>'+(r.verification_note?'<p>'+esc(r.verification_note)+'</p>':'')+'</div>').join(''):'<p>Chưa có tài liệu tham khảo.</p>';
  }catch(e){status(e.message,true)}
}
async function loadUsers(){
  try{
    const {items}=await request('editor/users');
    $('#userRows').innerHTML=items.map(u=>'<div class="item"><strong>'+esc(u.display_name)+'</strong><p>'+esc(u.email)+' · '+esc(u.role)+' · '+esc(u.status)+'</p><div class="toolbar"><select aria-label="Quyền" data-role="'+esc(u.id)+'">'+['member','editor','admin'].map(role=>'<option value="'+role+'" '+(u.role===role?'selected':'')+'>'+role+'</option>').join('')+'</select><select data-status="'+esc(u.id)+'" aria-label="Trạng thái"><option value="active">Hoạt động</option><option value="suspended" '+(u.status==='suspended'?'selected':'')+'>Tạm khóa</option></select><button type="button" class="filter" data-save-user="'+esc(u.id)+'" '+(me?.id===u.id?'disabled':'')+'>Lưu quyền</button></div></div>').join('');
    $('#userRows').querySelectorAll('[data-save-user]').forEach(b=>b.onclick=async()=>{
      const key=b.dataset.saveUser,role=$('[data-role="'+key+'"]').value,state=$('[data-status="'+key+'"]').value;
      if(!confirm('Thay đổi quyền/trạng thái thành viên?'))return;
      try{await request('editor/users/'+key,{method:'PATCH',data:{role,status:state}});await loadUsers();status('Đã cập nhật quyền thành viên.')}
      catch(e){status(e.message,true)}
    });
  }catch(e){status(e.message,true)}
}
async function loadComments(){
  try{
    const {items}=await request('editor/comments');
    $('#commentRows').innerHTML=items.length?items.map(c=>'<div class="item"><strong>'+esc(c.article_title)+'</strong><p>'+esc(c.author||'Thành viên')+' · '+esc(c.status)+'</p><p>'+esc(c.body)+'</p><div class="toolbar"><button type="button" class="filter" data-comment="'+esc(c.id)+'" data-state="visible">Hiện</button><button type="button" class="filter" data-comment="'+esc(c.id)+'" data-state="hidden">Ẩn</button><button type="button" class="filter" data-comment="'+esc(c.id)+'" data-state="deleted">Gỡ</button></div></div>').join(''):'<p>Chưa có bình luận.</p>';
    $('#commentRows').querySelectorAll('[data-comment]').forEach(b=>b.onclick=async()=>{try{await request('editor/comments/'+b.dataset.comment+'/moderate',{method:'POST',data:{status:b.dataset.state}});await loadComments();status('Đã kiểm duyệt bình luận.')}catch(e){status(e.message,true)}});
  }catch(e){status(e.message,true)}
}
async function loadLinks(){
  try{
    const {items}=await request('editor/references');
    $('#linkArticle').innerHTML=articles.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.title)+'</option>').join('');
    $('#linkReference').innerHTML=items.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.title)+' · '+esc(r.source_kind)+'</option>').join('');
  }catch(e){status(e.message,true)}
}
$('#linkForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,values=formValues(form);try{await request('editor/articles/'+values.article_id+'/references',{method:'POST',data:{reference_id:values.reference_id,citation_note:values.citation_note}});status('Đã gắn nguồn vào bài viết.')}catch(err){status(err.message,true)}});
async function loadRights(){
  try{
    const {items}=await request('editor/media');
    $('#mediaRows').innerHTML=items.length?items.map(m=>'<div class="item"><strong>'+esc(m.mime_type)+' · '+esc(m.id)+'</strong><p>'+esc(m.status)+' · '+esc(m.license_name||'Chưa có giấy phép')+'</p><div class="toolbar"><button type="button" class="filter" data-rights="'+esc(m.id)+'">Khai báo quyền</button>'+(me?.role==='admin'?'<button type="button" class="filter" data-publish-media="'+esc(m.id)+'">Công khai</button>':'')+'</div></div>').join(''):'<p>Chưa có tư liệu tải lên.</p>';
    $('#mediaRows').querySelectorAll('[data-rights]').forEach(b=>b.onclick=()=>{const m=items.find(x=>x.id===b.dataset.rights);const f=$('#rightsForm');$('#rightsMediaId').value=b.dataset.rights;if(m){for(const k of ['creator_credit','owner_credit','license_name','rights_note','description'])if(f.elements[k])f.elements[k].value=m[k]||''}f.scrollIntoView({behavior:'smooth'})});
    $('#mediaRows').querySelectorAll('[data-publish-media]').forEach(b=>b.onclick=async()=>{if(!confirm('Đã kiểm tra đầy đủ tác quyền và được phép công khai?'))return;try{await request('editor/media/'+b.dataset.publishMedia+'/publish',{method:'POST',data:{}});status('Đã công khai tư liệu.');await loadRights()}catch(e){status(e.message,true)}});
  }catch(e){status(e.message,true)}
}
$('#rightsForm').addEventListener('submit',async e=>{e.preventDefault();const values=formValues(e.currentTarget),key=values.media_id;delete values.media_id;try{await request('editor/media/'+key+'/rights',{method:'PATCH',data:values});status('Đã lưu thông tin quyền sử dụng.');await loadRights()}catch(err){status(err.message,true)}});
$('#bootstrapForm').addEventListener('submit',async event=>{
  event.preventDefault();const form=event.currentTarget,values=formValues(form),token=values.bootstrap_token;delete values.bootstrap_token;
  const button=form.querySelector('button');button.disabled=true;
  try{await request('auth/bootstrap',{method:'POST',data:values,headers:{'X-Bootstrap-Token':token}});status('Đã khởi tạo quản trị viên đầu tiên. Hãy đăng nhập và gỡ ADMIN_BOOTSTRAP_TOKEN khỏi Cloudflare sau khi kiểm tra.');form.reset()}
  catch(e){status(e.message,true)}
  finally{button.disabled=false}
});
