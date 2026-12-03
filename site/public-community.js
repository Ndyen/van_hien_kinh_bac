// Progressive enhancement for published D1 articles; no public data is written without login.

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(path,{method='GET',body}={}){
 const response=await fetch('/api/'+path,{method,credentials:'same-origin',
 headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await response.json().catch(()=>({error:'Phản hồi không hợp lệ.'}));
 if(!response.ok)throw Error(data.error||'HTTP '+response.status);
 return data;
}
export async function mountCommunity(){
const root=document.querySelector('#app article.article');
const match=location.pathname.match(/^\/bai-viet\/([a-z0-9-]+)\/?$/);
if(root&&match){
 const slug=match[1],section=document.createElement('section');
 section.className='section';section.setAttribute('aria-label','Tương tác cộng đồng');
 section.innerHTML='<h2>Bình luận và góp ý</h2><div id="communityReplies"></div><form id="communityComment"><label for="communityText">Gửi bình luận</label><textarea id="communityText" rows="3" maxlength="3000" required placeholder="Chia sẻ thông tin có nguồn hoặc ký ức của bạn…"></textarea><div class="toolbar"><button class="btn" type="submit">Gửi bình luận</button><button class="filter" type="button" id="communityLike">Yêu thích</button><a class="filter" href="/quan-tri/">Đăng nhập / đăng ký</a></div></form><p class="lead" id="communityStatus" role="status"></p>';
 root.append(section);
 const replies=section.querySelector('#communityReplies'),message=section.querySelector('#communityStatus');
 async function refresh(){
   const r=await api('articles/'+slug+'/comments');
   replies.innerHTML=r.items.length?r.items.map(c=>'<div class="item"><strong>'+esc(c.author)+'</strong><p>'+esc(c.body)+'</p><small>'+esc(c.created_at)+'</small></div>').join(''):'<p>Chưa có bình luận.</p>';
   section.querySelector('#communityLike').textContent='Yêu thích ('+r.likes+')';
 }
 try{await refresh();}catch(e){section.hidden=true}
 // Render verified reference metadata only; never convert arbitrary database values into unsafe links.
 try{const result=await api('articles/'+slug+'/references');const existing=root.querySelector('.references');
 if(existing&&result.items.length){const list=result.items.map(r=>{let text=esc(r.creator? r.creator+' — '+r.title:r.title);
 if(r.publication_year)text+=' ('+esc(r.publication_year)+')';
 let link='';try{const url=new URL(r.source_url);if(['https:','http:'].includes(url.protocol))link=' <a href="'+esc(url.href)+'" target="_blank" rel="noopener noreferrer">Nguồn trực tuyến</a>'}catch{}
 return '<li>'+text+link+'</li>'}).join('');
 existing.innerHTML='<h2>Tài liệu tham khảo</h2><ol>'+list+'</ol>';}
 }catch(e){ /* Static introductions do not have a CMS reference catalog. */ }
 section.querySelector('#communityComment').addEventListener('submit',async event=>{
   event.preventDefault();const text=section.querySelector('#communityText'),button=event.currentTarget.querySelector('button');
   button.disabled=true;try{await api('comments',{method:'POST',body:{slug,body:text.value.trim()}});text.value='';message.textContent='Đã gửi bình luận.';await refresh()}
   catch(e){message.textContent=e.message}finally{button.disabled=false}
 });
 section.querySelector('#communityLike').addEventListener('click',async()=>{
   try{const r=await api('likes',{method:'POST',body:{slug}});message.textContent=r.liked?'Đã thêm yêu thích.':'Đã bỏ yêu thích.';await refresh()}
   catch(e){message.textContent=e.message}
 });
}

}
