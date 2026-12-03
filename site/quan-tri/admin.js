// Browser-only CMS client. Server must enforce authorization independently.
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let me=null,articles=[],categories=[];
function status(message,error=false){const element=$('#status');element.textContent=message;element.className='note '+(error?'status-error':'status-ok')}
async function request(path,{method='GET',data,body,headers={}}={}){
 const options={method,credentials:'same-origin',headers:{...headers}};
 if(data!==undefined){options.headers['Content-Type']='application/json';options.body=JSON.stringify(data)}
 else if(body!==undefined){options.body=body}
 let res=await fetch('/api/'+path,options);
 let payload;
 try{payload=await res.json()}catch{payload={error:'Máy chủ trả dữ liệu không hợp lệ.'}}
 if(!res.ok)throw Error(payload.error||'HTTP '+res.status);
 return payload;
}
function formValues(form){return Object.fromEntries(new FormData(form).entries())}
function show(){const signed=!!me,editor=me&&['editor','admin'].includes(me.role);$('#authPanel').hidden=signed;$('#accountPanel').hidden=!signed;$('#editorPanel').hidden=!editor;$('#usersTabBtn').hidden=!(me&&me.role==='admin');if(signed){$('#who').textContent=me.display_name;$('#role').textContent='Vai trò: '+me.role}}
async function refreshSession(){
 try{const result=await request('session');me=result.user;show();if(me&&['editor','admin'].includes(me.role))await loadEditor();status(me?'Đã đăng nhập an toàn.':'Đăng nhập hoặc đăng ký để đóng góp tư liệu.')}
 catch(err){me=null;show();status('Không thể kết nối hệ thống quản trị: '+err.message,true)}
}
async function loadEditor(){const [cats,posts]=await Promise.all([request('categories'),request('editor/articles')]);categories=cats.items;articles=posts.items;
 $('#categoriesSelect').innerHTML=categories.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.title)+'</option>').join('');
 const rows=$('#articleRows');rows.innerHTML=articles.length?articles.map(a=>'<div class="item"><strong>'+esc(a.title)+'</strong><p>'+esc(a.category_title)+' · '+esc(a.status)+' · '+esc(a.source_status)+'</p><div class="toolbar"><button class="filter" data-edit="'+esc(a.id)+'">Sửa</button><button class="filter" data-review="'+esc(a.id)+'">Gửi duyệt</button>'+(me.role==='admin'?'<button class="filter" data-publish="'+esc(a.id)+'">Xuất bản</button><button class="filter" data-archive="'+esc(a.id)+'">Lưu trữ</button>':'')+'</div></div>').join(''):'<p>Chưa có bài viết. Hãy tạo bản nháp đầu tiên.</p>';
 rows.querySelectorAll('[data-edit]').forEach(btn=>btn.addEventListener('click',()=>edit(btn.dataset.edit)));
 for(const action of ['review','publish','archive'])rows.querySelectorAll('[data-'+action+']').forEach(btn=>btn.addEventListener('click',()=>changeState(btn.dataset[action],action)));
}
function edit(key){const article=articles.find(a=>a.id===key);if(!article)return;const form=$('#articleForm');for(const name of ['title','slug','summary','body','category_id','author_credit','content_type','source_status'])if(form.elements[name])form.elements[name].value=article[name]||'';form.elements.article_id.value=article.id;$('#editHeading').textContent='Chỉnh sửa: '+article.title;form.scrollIntoView({behavior:'smooth'});}
async function changeState(key,action){if(!confirm('Xác nhận thao tác '+action+' với bài viết?'))return;try{await request('editor/articles/'+encodeURIComponent(key)+'/'+action,{method:'POST',data:{}});await loadEditor();status('Đã chuyển trạng thái bài viết.')}catch(err){status(err.message,true)}}
function reset(){const form=$('#articleForm');form.reset();form.elements.article_id.value='';$('#editHeading').textContent='Tạo bài viết mới'}
$('#resetArticle').addEventListener('click',reset);
$('#loginForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const button=form.querySelector('button');button.disabled=true;try{await request('auth/login',{method:'POST',data:formValues(form)});form.reset();await refreshSession()}catch(err){status(err.message,true)}finally{button.disabled=false}});
$('#registerForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const button=form.querySelector('button');button.disabled=true;try{await request('auth/register',{method:'POST',data:formValues(form)});form.reset();status('Đã đăng ký tài khoản. Hãy đăng nhập.')}catch(err){status(err.message,true)}finally{button.disabled=false}});
$('#logoutBtn').addEventListener('click',async()=>{try{await request('auth/logout',{method:'POST',data:{}});me=null;show();status('Đã đăng xuất.')}catch(err){status(err.message,true)}});
$('#contributionForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const values=formValues(form);values.contact_consent=form.elements.contact_consent.checked;try{await request('contributions',{method:'POST',data:values});form.reset();status('Đã nhận tư liệu, đang chờ xét duyệt.')}catch(err){status(err.message,true)}});
$('#articleForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const values=formValues(form),key=values.article_id;delete values.article_id;try{await request(key?'editor/articles/'+key:'editor/articles',{method:key?'PATCH':'POST',data:values});reset();await loadEditor();status('Đã lưu bài viết thành bản nháp.')}catch(err){status(err.message,true)}});
$('#placeForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;try{await request('editor/places',{method:'POST',data:formValues(form)});form.reset();await loadPlaces();status('Đã lưu hồ sơ địa danh dạng bản nháp.')}catch(err){status(err.message,true)}});
$('#sourceForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,values=formValues(form);values.publication_year=values.publication_year?Number(values.publication_year):null;try{await request('editor/references',{method:'POST',data:values});form.reset();await loadSources();status('Đã lưu nguồn tham khảo.')}catch(err){status(err.message,true)}});
$('#mediaForm').addEventListener('submit',async event=>{event.preventDefault();const file=$('#mediaFile').files[0];if(!file)return;if(file.size>8*1024*1024)return status('Tệp vượt 8 MB.',true);try{const result=await request('editor/media',{method:'PUT',body:file,headers:{'Content-Type':file.type}});event.currentTarget.reset();status('Tải lên thành công, trạng thái private. Mã tư liệu: '+result.id)}catch(err){status(err.message,true)}});
document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',async()=>{document.querySelectorAll('[data-tab]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));const name=button.dataset.tab;document.querySelectorAll('.editor-tab').forEach(tab=>tab.hidden=tab.id!=='tab'+name.charAt(0).toUpperCase()+name.slice(1));if(name==='users'&&me?.role==='admin')await loadUsers();if(name==='places')await loadPlaces();if(name==='sources')await loadSources();if(name==='comments')await loadComments();if(name==='links')await loadLinks();if(name==='rights')await loadRights();if(name==='contributions'){try{const {items}=await request('editor/contributions');$('#contributionRows').innerHTML=items.length?items.map(v=>'<div class="item"><strong>'+esc(v.title)+'</strong><p>'+esc(v.status)+' · '+esc(v.created_at)+'</p><p>'+esc(JSON.parse(v.submission_json||'{}').description||'')+'</p><div class="toolbar"><button class="filter" data-moderate="'+esc(v.id)+'" data-next="in_review">Đang xem</button><button class="filter" data-moderate="'+esc(v.id)+'" data-next="accepted">Chấp nhận</button><button class="filter" data-moderate="'+esc(v.id)+'" data-next="rejected">Từ chối</button></div></div>').join(''):'<p>Chưa có tư liệu đóng góp.</p>';$('#contributionRows').querySelectorAll('[data-moderate]').forEach(btn=>btn.onclick=async()=>{try{await request('editor/contributions/'+btn.dataset.moderate,{method:'PATCH',data:{status:btn.dataset.next,review_note:''}});button.click();status('Đã cập nhật trạng thái tư liệu.')}catch(err){status(err.message,true)}})}catch(err){status(err.message,true)}}}));
refreshSession();
request('health').then(h=>{if(!h.media&&$('#mediaNotice'))$('#mediaNotice').textContent='Kho lưu trữ R2 (binding MEDIA) chưa được kích hoạt trên tài khoản Cloudflare. Chức năng tải ảnh/PDF sẽ hoạt động ngay khi kết nối bucket R2 riêng.'}).catch(()=>{});

async function loadPlaces(){
 try{const {items}=await request('editor/places');
  $('#placeRows').innerHTML=items.length?items.map(p=>'<div class="item"><strong>'+esc(p.title)+'</strong><p>'+esc(p.slug)+' · '+esc(p.kind)+' · '+esc(p.editorial_status)+'</p>'+(p.traditional_name||p.modern_name?'<p>'+esc([p.traditional_name,p.modern_name].filter(Boolean).join(' → '))+'</p>':'')+(me?.role==='admin'&&p.editorial_status!=='published'?'<div class="toolbar"><button class="filter" data-publish-place="'+esc(p.id)+'">Duyệt công khai</button></div>':'')+'</div>').join(''):'<p>Chưa có hồ sơ địa danh.</p>';
  $('#placeRows').querySelectorAll('[data-publish-place]').forEach(b=>b.onclick=async()=>{if(!confirm('Công khai hồ sơ địa danh này?'))return;try{await request('editor/places/'+b.dataset.publishPlace+'/publish',{method:'POST',data:{}});await loadPlaces();status('Đã duyệt công khai địa danh.')}catch(e){status(e.message,true)}});
 }catch(e){status(e.message,true)}
}
async function loadSources(){
 try{const {items}=await request('editor/references');
  $('#sourceRows').innerHTML=items.length?items.map(r=>'<div class="item"><strong>'+esc(r.title)+'</strong><p>'+esc([r.creator,r.publication_year,r.source_kind].filter(Boolean).join(' · '))+'</p>'+(r.verification_note?'<p>'+esc(r.verification_note)+'</p>':'')+'</div>').join(''):'<p>Chưa có tài liệu tham khảo.</p>';
 }catch(e){status(e.message,true)}
}

async function loadUsers(){
 try{const {items}=await request('editor/users');
  $('#userRows').innerHTML=items.map(u=>'<div class="item"><strong>'+esc(u.display_name)+'</strong><p>'+esc(u.email)+' · '+esc(u.role)+' · '+esc(u.status)+'</p><div class="toolbar"><select aria-label="Quyền" data-role="'+esc(u.id)+'">'+['member','editor','admin'].map(role=>'<option value="'+role+'" '+(u.role===role?'selected':'')+'>'+role+'</option>').join('')+'</select><select data-status="'+esc(u.id)+'" aria-label="Trạng thái"><option value="active">Hoạt động</option><option value="suspended" '+(u.status==='suspended'?'selected':'')+'>Tạm khóa</option></select><button class="filter" data-save-user="'+esc(u.id)+'" '+(me?.id===u.id?'disabled':'')+'>Lưu quyền</button></div></div>').join('');
  $('#userRows').querySelectorAll('[data-save-user]').forEach(b=>b.onclick=async()=>{
    const key=b.dataset.saveUser,role=$('[data-role="'+key+'"]').value,state=$('[data-status="'+key+'"]').value;
    if(!confirm('Thay đổi quyền/trạng thái thành viên?'))return;
    try{await request('editor/users/'+key,{method:'PATCH',data:{role,status:state}});await loadUsers();status('Đã cập nhật quyền thành viên.')}
    catch(e){status(e.message,true)}
  });
 }catch(e){status(e.message,true)}
}
async function loadComments(){
 try{const {items}=await request('editor/comments');
 $('#commentRows').innerHTML=items.length?items.map(c=>'<div class="item"><strong>'+esc(c.article_title)+'</strong><p>'+esc(c.author||'Thành viên')+' · '+esc(c.status)+'</p><p>'+esc(c.body)+'</p><div class="toolbar"><button class="filter" data-comment="'+esc(c.id)+'" data-state="visible">Hiện</button><button class="filter" data-comment="'+esc(c.id)+'" data-state="hidden">Ẩn</button><button class="filter" data-comment="'+esc(c.id)+'" data-state="deleted">Gỡ</button></div></div>').join(''):'<p>Chưa có bình luận.</p>';
 $('#commentRows').querySelectorAll('[data-comment]').forEach(b=>b.onclick=async()=>{try{await request('editor/comments/'+b.dataset.comment+'/moderate',{method:'POST',data:{status:b.dataset.state}});await loadComments();status('Đã kiểm duyệt bình luận.')}catch(e){status(e.message,true)}});
 }catch(e){status(e.message,true)}
}
async function loadLinks(){
 try{const {items}=await request('editor/references');
 $('#linkArticle').innerHTML=articles.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.title)+'</option>').join('');
 $('#linkReference').innerHTML=items.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.title)+' · '+esc(r.source_kind)+'</option>').join('');
 }catch(e){status(e.message,true)}
}
$('#linkForm').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,values=formValues(form);
 try{await request('editor/articles/'+values.article_id+'/references',{method:'POST',data:{reference_id:values.reference_id,citation_note:values.citation_note}});status('Đã gắn nguồn vào bài viết.')}catch(err){status(err.message,true)}
});
async function loadRights(){
 try{const {items}=await request('editor/media');
 $('#mediaRows').innerHTML=items.length?items.map(m=>'<div class="item"><strong>'+esc(m.mime_type)+' · '+esc(m.id)+'</strong><p>'+esc(m.status)+' · '+esc(m.license_name||'Chưa có giấy phép')+'</p><div class="toolbar"><button class="filter" data-rights="'+esc(m.id)+'">Khai báo quyền</button>'+(me?.role==='admin'?'<button class="filter" data-publish-media="'+esc(m.id)+'">Công khai</button>':'')+'</div></div>').join(''):'<p>Chưa có tư liệu tải lên.</p>';
 $('#mediaRows').querySelectorAll('[data-rights]').forEach(b=>b.onclick=()=>{const m=items.find(x=>x.id===b.dataset.rights);const f=$('#rightsForm');$('#rightsMediaId').value=b.dataset.rights;if(m){for(const k of ['creator_credit','owner_credit','license_name','rights_note','description'])if(f.elements[k])f.elements[k].value=m[k]||''}f.scrollIntoView({behavior:'smooth'})});
 $('#mediaRows').querySelectorAll('[data-publish-media]').forEach(b=>b.onclick=async()=>{if(!confirm('Đã kiểm tra đầy đủ tác quyền và được phép công khai?'))return;try{await request('editor/media/'+b.dataset.publishMedia+'/publish',{method:'POST',data:{}});status('Đã công khai tư liệu.');await loadRights()}catch(e){status(e.message,true)}});
 }catch(e){status(e.message,true)}
}
$('#rightsForm').addEventListener('submit',async e=>{e.preventDefault();const values=formValues(e.currentTarget),key=values.media_id;delete values.media_id;
 try{await request('editor/media/'+key+'/rights',{method:'PATCH',data:values});status('Đã lưu thông tin quyền sử dụng.');await loadRights()}catch(err){status(err.message,true)}
});

$('#bootstrapForm').addEventListener('submit',async event=>{
 event.preventDefault();const form=event.currentTarget,values=formValues(form),token=values.bootstrap_token;delete values.bootstrap_token;
 const button=form.querySelector('button');button.disabled=true;
 try{await request('auth/bootstrap',{method:'POST',data:values,headers:{'X-Bootstrap-Token':token}});status('Đã khởi tạo quản trị viên đầu tiên. Hãy đăng nhập và gỡ ADMIN_BOOTSTRAP_TOKEN khỏi Cloudflare sau khi kiểm tra.');form.reset()}
 catch(e){status(e.message,true)}
 finally{button.disabled=false}
});
