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
function show(){const signed=!!me,editor=me&&['editor','admin'].includes(me.role);$('#authPanel').hidden=signed;$('#accountPanel').hidden=!signed;$('#editorPanel').hidden=!editor;if(signed){$('#who').textContent=me.display_name;$('#role').textContent='Vai trò: '+me.role}}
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
$('#placeForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;try{await request('editor/places',{method:'POST',data:formValues(form)});form.reset();status('Đã lưu hồ sơ địa danh dạng bản nháp.')}catch(err){status(err.message,true)}});
$('#sourceForm').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget,values=formValues(form);values.publication_year=values.publication_year?Number(values.publication_year):null;try{await request('editor/references',{method:'POST',data:values});form.reset();status('Đã lưu nguồn tham khảo.')}catch(err){status(err.message,true)}});
$('#mediaForm').addEventListener('submit',async event=>{event.preventDefault();const file=$('#mediaFile').files[0];if(!file)return;if(file.size>8*1024*1024)return status('Tệp vượt 8 MB.',true);try{const result=await request('editor/media',{method:'PUT',body:file,headers:{'Content-Type':file.type}});event.currentTarget.reset();status('Tải lên thành công, trạng thái private. Mã tư liệu: '+result.id)}catch(err){status(err.message,true)}});
document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',async()=>{document.querySelectorAll('[data-tab]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));const name=button.dataset.tab;document.querySelectorAll('.editor-tab').forEach(tab=>tab.hidden=tab.id!=='tab'+name.charAt(0).toUpperCase()+name.slice(1));if(name==='contributions'){try{const {items}=await request('editor/contributions');$('#contributionRows').innerHTML=items.length?items.map(v=>'<div class="item"><strong>'+esc(v.title)+'</strong><p>'+esc(v.status)+' · '+esc(v.created_at)+'</p><p>'+esc(JSON.parse(v.submission_json||'{}').description||'')+'</p><div class="toolbar"><button class="filter" data-moderate="'+esc(v.id)+'" data-next="in_review">Đang xem</button><button class="filter" data-moderate="'+esc(v.id)+'" data-next="accepted">Chấp nhận</button><button class="filter" data-moderate="'+esc(v.id)+'" data-next="rejected">Từ chối</button></div></div>').join(''):'<p>Chưa có tư liệu đóng góp.</p>';$('#contributionRows').querySelectorAll('[data-moderate]').forEach(btn=>btn.onclick=async()=>{try{await request('editor/contributions/'+btn.dataset.moderate,{method:'PATCH',data:{status:btn.dataset.next,review_note:''}});button.click();status('Đã cập nhật trạng thái tư liệu.')}catch(err){status(err.message,true)}})}catch(err){status(err.message,true)}}}));
refreshSession();
