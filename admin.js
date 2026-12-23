'use strict'
const $ = selector => document.querySelector(selector)
const fields = ['title','tag','date','summary','body']
const drafts = new Map()
const repo = 'https://api.github.com/repos/p1od6/p1od6.github.io'
let token = '', articles = posts, draft, db, busy = false, dirty = false, timer
const today = () => new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
const fresh = () => ({id:crypto.randomUUID(),date:today(),images:{},base:null})
function notify(message=''){
  $('#notice').textContent = message
  $('#notice').hidden = !message
}
function lock(value){
  busy = value
  for(const el of document.querySelectorAll('main button,fieldset,#connect,#login,#token')) el.disabled=value
}
function listing(selector,items,select){
  const area = $(selector)
  area.textContent = items.length ? '' : '暂无内容'
  for(const item of items){
    const button=document.createElement('button')
    button.textContent=button.title=item.title||'未命名文章'
    button.setAttribute('aria-pressed',item.id===draft.id)
    button.onclick=()=>select(item)
    button.disabled=busy
    area.append(button)
  }
}
function lists(){
  listing('#drafts',[...drafts.values()].sort((a,b)=>b.updated-a.updated),openDraft)
  listing('#published',articles,p=>openDraft(drafts.get(p.id)||{...p,base:p,images:{}}))
  $('#source').textContent=token?'仓库文章':'站点文章'
  $('#connect').textContent=token?'断开连接':'连接 GitHub'
  $('#publish').textContent=draft.base?'更新文章 ↑':'发布文章 ↑'
  $('#removePost').hidden=!draft.base||!articles.some(p=>p.id===draft.id)
}
function storeDraft(item,remove=false){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('drafts','readwrite')
    tx.oncomplete=resolve
    tx.onabort=()=>reject(tx.error)
    const table=tx.objectStore('drafts')
    if(remove)table.delete(item.id)
    else table.put(item)
  })
}
let version=0
async function save(){
  clearTimeout(timer)
  if(!dirty)return true
  const current=version
  try{
    await storeDraft(draft)
    if(current===version){
      dirty=false
      $('#state').textContent='已保存到本机'
      lists()
    }
    return true
  }catch{
    $('#state').textContent='保存失败'
    notify('本地存储不可用或空间不足。请先备份正文，避免刷新页面。')
    return false
  }
}
function openDraft(item){
  if(busy)return
  if(dirty){
    lock(true)
    save().then(ok=>{lock(false);if(ok)openDraft(item)})
    return
  }
  draft=item
  for(const key of fields)$('#'+key).value=item[key]||''
  $('#state').textContent=drafts.has(item.id)?'本地草稿':''
  notify()
  preview(false)
  lists()
  window.scrollTo(0,0)
}
function changed(){
  for(const key of fields)draft[key]=$('#'+key).value
  draft.updated=Date.now()
  drafts.set(draft.id,draft)
  version++
  dirty=true
  $('#state').textContent='保存中…'
  clearTimeout(timer)
  timer=setTimeout(save,350)
  count()
}
function count(){
  $('#count').textContent=$('#body').value.replace(/\s/g,'').length+' 字'
}
for(const key of fields)$('#'+key).oninput=changed
window.onbeforeunload=e=>{if(dirty||busy){e.preventDefault();e.returnValue=true}}
document.onvisibilitychange=()=>{if(document.hidden&&dirty&&!busy)save()}
$('#new').onclick=()=>openDraft(fresh())
$('#discard').onclick=async()=>{
  if(!confirm('丢弃当前本地草稿和待上传图片？已发布的文章会保留。'))return
  lock(true)
  clearTimeout(timer)
  try{
    if(db)await storeDraft(draft,true)
    version++
    dirty=false
    drafts.delete(draft.id)
    lock(false)
    openDraft(fresh())
  }catch{notify('无法删除草稿。')}
  finally{lock(false)}
}
const area=$('#body')
function preview(show){
  const box=$('#preview')
  box.hidden=!show
  area.hidden=show
  $('#toggle').textContent=show?'编辑':'预览'
  $('#toggle').setAttribute('aria-pressed',show)
  count()
  if(!show)return
  const fragment=DOMPurify.sanitize(marked.parse(area.value),{
    RETURN_DOM_FRAGMENT:true,USE_PROFILES:{html:true},
    FORBID_TAGS:['style','form'],FORBID_ATTR:['id','name','style','srcset']
  })
  for(const img of fragment.querySelectorAll('img')){
    const path=img.getAttribute('src')
    if(Object.hasOwn(draft.images,path))img.src=draft.images[path]
    else if(/^images\/[\w.-]+$/.test(path)&&token)img.src='https://raw.githubusercontent.com/p1od6/p1od6.github.io/main/'+path
  }
  const title=document.createElement('h1')
  title.textContent=$('#title').value
  box.replaceChildren(title,fragment)
}
$('#toggle').onclick=()=>preview($('#preview').hidden)
$('#title').addEventListener('input',()=>{if(area.hidden)preview(true)})
function insert(before,placeholder='',after=''){
  preview(false)
  const {selectionStart:a,selectionEnd:b}=area
  area.setRangeText(before+(area.value.slice(a,b)||placeholder)+after,a,b,'end')
  area.focus()
  changed()
}
$('#heading').onclick=()=>insert('\n## ','小标题','\n')
$('#bold').onclick=()=>insert('**','加粗文字','**')
$('#code').onclick=()=>insert('\n~~~\n','代码','\n~~~\n')
$('#upload').onclick=()=>$('#image').click()
$('#image').onchange=e=>{addImages([...e.target.files]);e.target.value=''}
area.onpaste=e=>{if(e.clipboardData.files.length){e.preventDefault();addImages([...e.clipboardData.files])}}
area.ondragover=e=>e.preventDefault()
area.ondrop=e=>{e.preventDefault();addImages([...e.dataTransfer.files])}
async function addImages(files){
  if(busy)return
  lock(true)
  try{
    for(const file of files){
      const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif'}[file.type]
      if(!ext||file.size>8*1024*1024)throw Error('请选择不超过 8 MB 的 PNG、JPEG、WebP 或 GIF 图片。')
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result)
        reader.onerror=()=>reject(Error('图片读取失败'))
        reader.readAsDataURL(file)
      })
      const img=new Image()
      img.src=data
      await img.decode()
      const path='images/'+crypto.randomUUID()+'.'+ext
      draft.images[path]=data
      insert('\n![图片]('+path+')\n')
    }
    notify('图片已插入，发布时上传。原图可能包含拍摄位置等信息。')
    await save()
  }catch(e){notify(e.message)}
  finally{lock(false)}
}

async function api(path,data,method=data?'POST':'GET',raw=false){
  const response=await fetch(repo+path,{
    method,cache:'no-store',redirect:'error',credentials:'omit',
    headers:{Authorization:'Bearer '+token,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','Content-Type':'application/json'},
    body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(60000)
  })
  if(!response.ok){
    const messages={
      401:'令牌无效或已过期，请重新连接。',
      403:'操作被拒绝，请检查令牌的 Contents 读写权限和 API 限额。',
      404:'无法读取仓库或 posts.js，请确认博客已部署且令牌有权访问仓库。',
      409:'仓库已更新，请重新连接后核对文章。',
      422:'提交被拒绝，请检查分支保护规则，或重新连接后重试。'
    }
    throw Error(messages[response.status]||'GitHub 请求失败，状态码 '+response.status)
  }
  return raw?response.text():response.json()
}
async function snapshot(){
  const head=(await api('/git/ref/heads/main')).object.sha
  const raw=await api('/contents/posts.js?ref='+head,null,'GET',true)
  const match=raw.trim().match(/^const posts = (\[[\s\S]*\]);$/)
  if(!match)throw Error('远端文章格式已改变，已停止提交。')
  const list=JSON.parse(match[1])
  if(!Array.isArray(list)||list.some(p=>!p.id||!fields.every(key=>typeof p[key]==='string')))throw Error('远端文章数据不完整。')
  if(new Set(list.map(p=>p.id)).size!==list.length)throw Error('文章编号重复，已停止提交。')
  return {head,list}
}
async function commitPosts(head,next,message,images=[]){
  const tree=[{path:'posts.js',mode:'100644',type:'blob',content:'const posts = '+JSON.stringify(next,null,2)+';\n'}]
  const parent=await api('/git/commits/'+head)
  for(const [path,url] of images){
    notify('正在上传图片 '+tree.length+' / '+images.length+'…')
    const blob=await api('/git/blobs',{encoding:'base64',content:url.split(',')[1]})
    tree.push({path,mode:'100644',type:'blob',sha:blob.sha})
  }
  notify('正在提交更改…')
  const root=await api('/git/trees',{base_tree:parent.tree.sha,tree})
  const commit=await api('/git/commits',{message,tree:root.sha,parents:[head]})
  await api('/git/refs/heads/main',{sha:commit.sha,force:false},'PATCH')
  articles=next
}
$('#removePost').onclick=async()=>{
  if(busy||!draft.base)return
  if(!token)return connect()
  const target=draft.base
  if(!confirm('确认从博客删除《'+target.title+'》？\n发布日期 '+target.date+' · '+target.tag+'\n\n删除将直接提交到 main，保留本地草稿、图片和 Git 历史。'))return
  lock(true)
  try{
    if(!await save())return
    notify('正在检查文章版本…')
    const {head,list}=await snapshot()
    const current=list.find(p=>p.id===target.id)
    if(JSON.stringify(current)!==JSON.stringify(target)){
      articles=list
      lists()
      return notify(current?'远端文章已有修改，已停止删除。请核对最新版本。':'仓库中已没有这篇文章，未提交更改。')
    }
    const next=list.filter(p=>p.id!==target.id)
    await commitPosts(head,next,'删除文章 · '+target.title)
    let warning=''
    if(drafts.has(target.id)){
      draft.base=null
      try{await storeDraft(draft)}catch{warning='本地草稿状态未同步。'}
    }
    lock(false)
    openDraft(fresh())
    notify('《'+target.title+'》已从仓库文章列表删除，等待 GitHub Pages 更新。'+warning)
  }catch(e){notify('未确认删除成功，请核对仓库。'+e.message)}
  finally{lock(false);$('#notice').scrollIntoView({block:'nearest'})}
}
const dialog=$('dialog')
function connect(){
  $('#error').textContent=''
  dialog.showModal()
  $('#token').focus()
}
$('#connect').onclick=()=>{
  if(!token)return connect()
  token=''
  lists()
  notify('已断开连接。')
}
$('#close').onclick=()=>dialog.close()
dialog.onclose=()=>{$('#token').value=''}
$('#token').onkeydown=e=>{if(e.key==='Enter')$('#login').click()}
$('#login').onclick=async()=>{
  const value=$('#token').value.trim()
  if(!value)return
  $('#token').value=''
  token=value
  lock(true)
  $('#error').textContent='正在读取仓库…'
  try{
    articles=(await snapshot()).list
    dialog.close()
    lists()
    notify('已连接 p1od6/p1od6.github.io · main。现在可以发布。')
  }catch(e){token='';$('#error').textContent=e.message}
  finally{lock(false)}
}
$('#publish').onclick=async()=>{
  if(!draft.title?.trim()||!draft.body?.trim()||!draft.date)return notify('请先填写标题、正文和日期。')
  if(!token)return connect()
  lock(true)
  await save()
  notify('正在核对仓库版本…')
  try{
    const {head,list}=await snapshot()
    const previous=list.find(p=>p.id===draft.id)||null
    const post={id:draft.id,title:draft.title.trim(),date:draft.date,tag:draft.tag.trim()||'随笔',
      summary:draft.summary.trim()||draft.body.replace(/!\[[^\]]*\]\([^)]+\)/g,'').replace(/\s+/g,' ').trim().slice(0,90),
      body:draft.body}
    if(JSON.stringify(previous)!==JSON.stringify(draft.base)){
      articles=list
      lists()
      throw Error('这篇文章在仓库中已有变化，已停止发布。请备份草稿，然后丢弃本地草稿并重新打开仓库文章。')
    }
    const next=[post,...list.filter(p=>p.id!==post.id)].sort((a,b)=>b.date.localeCompare(a.date))
    const images=Object.entries(draft.images).filter(([path])=>post.body.includes(path))
    await commitPosts(head,next,(previous?'更新文章 · ':'发布文章 · ')+post.title,images)
    drafts.delete(post.id)
    dirty=false
    version++
    let warning=''
    try{await storeDraft(draft,true)}catch{warning='本地草稿未清理。'}
    draft={...post,base:post,images:{}}
    for(const key of fields)$('#'+key).value=post[key]
    lists()
    $('#state').textContent='已提交'
    notify('已提交到 main，等待 GitHub Pages 更新。'+warning)
    const link=document.createElement('a')
    link.href='https://p1od6.github.io/#post/'+encodeURIComponent(post.id)
    link.textContent='查看线上文章 ↗'
    link.target='_blank'
    link.rel='noopener'
    $('#notice').append(link)
  }catch(e){notify('未确认发布成功，请核对仓库。'+e.message)}
  finally{lock(false)}
}
async function start(){
  lock(true)
  try{
    const request=indexedDB.open('p1od-editor',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('drafts',{keyPath:'id'})
    const read=req=>new Promise((resolve,reject)=>{
      req.onsuccess=()=>resolve(req.result)
      req.onerror=()=>reject(req.error)
    })
    db=await read(request)
    const items=await read(db.transaction('drafts').objectStore('drafts').getAll())
    for(const item of items)drafts.set(item.id,item)
  }catch{db=null}
  lock(false)
  openDraft(fresh())
  if(!db)notify('本地存储不可用，草稿无法自动保存。')
}
start()
