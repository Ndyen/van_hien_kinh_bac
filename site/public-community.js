// Progressive enhancement for article social sharing, likes, comments, and verified references.
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeAvatar=v=>{const s=String(v||'').trim();return /^\/api\/images\/[0-9a-f-]{36}\/avatar-[0-9a-f-]{36}\.(jpg|png|webp|gif)$/i.test(s)?s:''};
const initials=name=>String(name||'TV').trim().split(/\s+/).slice(-2).map(w=>w[0]||'').join('').toUpperCase().slice(0,2)||'TV';
const ROLE_LABELS={admin:'Quản trị viên',editor:'Biên tập viên',member:'Thành viên'};

function avatarHtml(author,avatarUrl){
  const url=safeAvatar(avatarUrl);
  return url?'<img class="avatar avatar-sm" src="'+esc(url)+'" alt="Ảnh đại diện '+esc(author)+'" loading="lazy">':'<span class="avatar avatar-sm" aria-hidden="true">'+esc(initials(author))+'</span>';
}

async function api(path,{method='GET',body}={}){
  const response=await fetch('/api/'+path,{
    method,
    credentials:'same-origin',
    headers:body===undefined?{}:{'Content-Type':'application/json'},
    body:body===undefined?undefined:JSON.stringify(body)
  });
  const data=await response.json().catch(()=>({error:'Phản hồi không hợp lệ.'}));
  if(!response.ok)throw Error(data.error||'HTTP '+response.status);
  return data;
}

async function copyText(text){
  try{
    await navigator.clipboard.writeText(text);
    return true;
  }catch{
    const prev=document.activeElement;
    const area=Object.assign(document.createElement('textarea'),{value:text});
    area.setAttribute('readonly','');
    area.style.cssText='position:fixed;inset-block-start:0;opacity:0';
    document.body.append(area);
    area.select();
    try{return document.execCommand('copy')}
    finally{area.remove();prev?.focus?.({preventScroll:true})}
  }
}

function buildShareBar(root,title){
  const fullUrl=location.origin+location.pathname;
  const encUrl=encodeURIComponent(fullUrl);
  const encText=encodeURIComponent(title+' — Văn hiến Kinh Bắc');
  const bar=document.createElement('div');
  bar.className='engage-bar';
  bar.innerHTML='<button id="communityLike" class="like-btn" type="button" aria-pressed="false" hidden>❤ Yêu thích (<span id="communityLikeCount">0</span>)</button>'
    +'<div class="share-group" aria-label="Chia sẻ bài viết">'
    +'<span class="caption">Chia sẻ:</span>'
    +'<a class="share-btn share-fb" href="https://www.facebook.com/sharer/sharer.php?u='+encUrl+'" target="_blank" rel="noopener noreferrer">Facebook</a>'
    +'<button type="button" class="share-btn share-zalo" id="shareZaloBtn">Zalo</button>'
    +'<a class="share-btn share-x" href="https://twitter.com/intent/tweet?url='+encUrl+'&text='+encText+'" target="_blank" rel="noopener noreferrer">X</a>'
    +'<span class="copy-wrap"><button type="button" class="share-btn" id="copyLinkBtn">Sao chép link</button><span class="copy-tip" id="copyTip" role="status"></span></span>'
    +'</div>';
  root.append(bar);

  let copyTimer=null,lastTip='';
  const showTip=(msg)=>{
    const tip=bar.querySelector('#copyTip');
    clearTimeout(copyTimer);
    let out=msg;
    if(out===lastTip)out+='\u00A0';
    lastTip=out;
    tip.textContent=out;
    copyTimer=setTimeout(()=>{tip.textContent=''},2400);
  };

  bar.querySelector('#copyLinkBtn').addEventListener('click',async()=>{
    const ok=await copyText(fullUrl);
    showTip(ok?'Đã sao chép':'Không sao chép được');
  });

  bar.querySelector('#shareZaloBtn').addEventListener('click',async()=>{
    const isMobile=/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if(isMobile&&typeof navigator.share==='function'){
      try{await navigator.share({title:title+' — Văn hiến Kinh Bắc',url:fullUrl});return}catch(e){if(e?.name==='AbortError')return}
    }
    const copied=await copyText(fullUrl);
    let dialog=document.querySelector('#vhkbShareDialog');
    if(!dialog){
      dialog=document.createElement('dialog');
      dialog.id='vhkbShareDialog';
      dialog.className='vhkb-dialog';
      document.body.append(dialog);
    }
    dialog.innerHTML='<span class="kicker">Chia sẻ qua Zalo</span><h2>'+esc(title)+'</h2>'
      +'<p class="caption">'+(copied?'✓ Đã tự động sao chép liên kết bài viết. Bạn chỉ cần dán (Ctrl+V) vào khung chat hoặc nhóm Zalo:':'Sao chép đường dẫn dưới đây để gửi lên Zalo:')+'</p>'
      +'<div class="dialog-row"><label class="sr-only" for="zaloUrlInput">Liên kết bài viết</label><input id="zaloUrlInput" type="text" readonly value="'+esc(fullUrl)+'"><button type="button" class="filter" id="zaloCopyBtn">Sao chép</button></div>'
      +'<p class="caption" id="zaloCopyStatus" role="status"></p>'
      +'<div class="toolbar"><a class="share-btn share-zalo" href="https://chat.zalo.me/" target="_blank" rel="noopener noreferrer">Mở Zalo Web ↗</a><button type="button" class="filter" id="zaloCloseBtn">Đóng</button></div>';
    dialog.showModal();
    dialog.querySelector('#zaloUrlInput').addEventListener('click',e=>e.target.select());
    dialog.querySelector('#zaloCopyBtn').addEventListener('click',async()=>{
      const ok=await copyText(fullUrl);
      dialog.querySelector('#zaloCopyStatus').textContent=ok?'Đã sao chép liên kết bài viết.':'Hãy chọn và nhấn Ctrl+C.';
    });
    dialog.querySelector('#zaloCloseBtn').addEventListener('click',()=>dialog.close());
  });

  return bar;
}

export async function mountCommunity(){
  const root=document.querySelector('#app article.article');
  const match=location.pathname.match(/^\/bai-viet\/([a-z0-9-]+)\/?$/);
  if(!root||!match)return;
  const slug=match[1];
  const heading=root.querySelector('h1')?.textContent?.trim()||document.title;
  const bar=buildShareBar(root,heading);
  const likeBtn=bar.querySelector('#communityLike');
  const likeCount=bar.querySelector('#communityLikeCount');

  const section=document.createElement('section');
  section.className='section';
  section.setAttribute('aria-label','Tương tác cộng đồng');
  section.innerHTML='<h2>Bình luận và góp ý (<span id="communityCount">0</span>)</h2>'
    +'<form id="communityComment" class="community-form">'
    +'<label for="communityText">Chia sẻ bình luận hoặc thông tin đối chiếu</label>'
    +'<textarea id="communityText" rows="3" maxlength="3000" required placeholder="Chia sẻ thông tin có nguồn hoặc ký ức của bạn…"></textarea>'
    +'<div class="toolbar"><button class="btn" type="submit">Gửi bình luận</button><a class="filter" href="/quan-tri/">Đăng nhập / Hồ sơ cá nhân</a></div>'
    +'</form>'
    +'<p class="caption" id="communityStatus" role="status" aria-live="polite"></p>'
    +'<div id="communityReplies"></div>';
  root.append(section);

  const replies=section.querySelector('#communityReplies');
  const message=section.querySelector('#communityStatus');
  const countEl=section.querySelector('#communityCount');

  async function refresh(){
    const r=await api('articles/'+slug+'/comments');
    likeBtn.hidden=false;
    likeCount.textContent=String(r.likes);
    likeBtn.classList.toggle('liked',Boolean(r.liked_by_me));
    likeBtn.setAttribute('aria-pressed',String(Boolean(r.liked_by_me)));
    countEl.textContent=String(r.items.length);
    replies.innerHTML=r.items.length?r.items.map(c=>'<div class="comment-card">'
      +'<div class="comment-head">'+avatarHtml(c.author,c.author_avatar)
      +'<div class="comment-meta"><strong>'+esc(c.author)+'</strong>'
      +(c.author_role&&c.author_role!=='member'?'<span class="role-pill">'+esc(ROLE_LABELS[c.author_role]||c.author_role)+'</span>':'')
      +'<span class="caption">· '+esc(c.created_at)+'</span></div></div>'
      +'<div class="comment-body">'+esc(c.body)+'</div>'
      +(c.can_delete?'<div class="comment-actions"><button type="button" class="filter" data-del-comment="'+esc(c.id)+'">Xóa bình luận</button></div>':'')
      +'</div>').join(''):'<p class="caption">Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nghĩ!</p>';
    replies.querySelectorAll('[data-del-comment]').forEach(btn=>btn.addEventListener('click',async()=>{
      if(!confirm('Xóa bình luận này?'))return;
      btn.disabled=true;
      try{await api('comments/'+encodeURIComponent(btn.dataset.delComment),{method:'DELETE'});message.textContent='Đã xóa bình luận.';await refresh()}
      catch(e){message.textContent=e.message;btn.disabled=false}
    }));
  }

  try{await refresh();}catch{section.hidden=true;likeBtn.hidden=true}

  try{
    const result=await api('articles/'+slug+'/references');
    const existing=root.querySelector('.references');
    if(existing&&result.items.length){
      const list=result.items.map(r=>{
        let text=esc(r.creator?r.creator+' — '+r.title:r.title);
        if(r.publication_year)text+=' ('+esc(r.publication_year)+')';
        let link='';
        try{const url=new URL(r.source_url);if(['https:','http:'].includes(url.protocol))link=' <a href="'+esc(url.href)+'" target="_blank" rel="noopener noreferrer">Nguồn trực tuyến</a>'}catch{}
        return '<li>'+text+link+'</li>';
      }).join('');
      existing.innerHTML='<h2>Tài liệu tham khảo</h2><ol>'+list+'</ol><p><a class="card-link" href="/">← Trở về trang chủ</a></p>';
    }
  }catch{ /* Static introductions do not have CMS references. */ }

  section.querySelector('#communityComment').addEventListener('submit',async event=>{
    event.preventDefault();
    const text=section.querySelector('#communityText'),button=event.currentTarget.querySelector('button[type=submit]');
    button.disabled=true;
    try{
      await api('comments',{method:'POST',body:{slug,body:text.value.trim()}});
      text.value='';
      message.textContent='Đã gửi bình luận.';
      await refresh();
    }catch(e){message.textContent=e.message}
    finally{button.disabled=false}
  });

  likeBtn.addEventListener('click',async()=>{
    likeBtn.disabled=true;
    try{
      const r=await api('likes',{method:'POST',body:{slug}});
      message.textContent=r.liked?'Đã thêm yêu thích bài viết.':'Đã bỏ yêu thích bài viết.';
      await refresh();
    }catch(e){message.textContent=e.message}
    finally{likeBtn.disabled=false}
  });
}
