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
  $('#visual').inert=value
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
  setMode(true)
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
let rich=null
const toolbar=$('.toolbar')
const marks={bold:'bold',italic:'italic',strike:'strike',inlineCode:'code',code:'codeBlock',
  link:'link',quote:'blockquote',task:'taskList',bullet:'bulletList',numbered:'orderedList',table:'table'}
function syncTools(){
  for(const [id,mark] of Object.entries(marks)){
    const btn=$('#'+id)
    if(rich)btn.setAttribute('aria-pressed',rich.isActive(mark))
    else btn.removeAttribute('aria-pressed')
  }
  $('#heading').value=rich?.getAttributes('heading').level||''
}
function richLink(){
  const {from,to}=rich.state.selection
  const selected=rich.state.doc.textBetween(from,to)
  const current=rich.getAttributes('link').href
  const value=prompt('输入链接地址，清空可取消链接',current||(/^https?:\/\//.test(selected)?selected:'https://'))
  if(value===null)return
  const url=value.trim()
  const chain=rich.chain().focus().extendMarkRange('link')
  if(!url)return chain.unsetLink().run()
  try{
    if(!['http:','https:','mailto:'].includes(new URL(url).protocol))throw Error()
  }catch{return notify('请输入完整的 https://、http:// 或 mailto: 地址。')}
  if(!selected&&!current)return chain.insertContent({type:'text',text:url,marks:[{type:'link',attrs:{href:url}}]}).run()
  chain.setLink({href:url}).run()
}
const commands={undo:'undo',redo:'redo',bold:'toggleBold',italic:'toggleItalic',strike:'toggleStrike',
  inlineCode:'toggleCode',code:'toggleCodeBlock',quote:'toggleBlockquote',bullet:'toggleBulletList',
  numbered:'toggleOrderedList',task:'toggleTaskList',rule:'setHorizontalRule'}
function format(id){
  if(!rich||id==='upload')return actions[id]()
  if(id==='link')return richLink()
  const chain=rich.chain().focus()
  if(id==='table')return chain.insertTable({rows:3,cols:2,withHeaderRow:true}).run()
  chain[commands[id]]().run()
}
function setMode(visual){
  rich?.destroy()
  rich=null
  $('#visual').replaceChildren()
  if(visual){
    try{
      const {Editor,StarterKit,Image,TaskList,TaskItem,TableKit,Markdown}=BlogEditor
      const Photo=Image.extend({
        renderHTML({node}){
          const {src,alt,title}=node.attrs
          const local=Object.hasOwn(draft.images,src)?draft.images[src]:null
          const url=token&&/^images\/[\w.-]+$/.test(src)?'https://raw.githubusercontent.com/p1od6/p1od6.github.io/main/'+src:src
          return ['img',{src:local||url,alt,title}]
        }
      })
      rich=new Editor({
        element:$('#visual'),injectCSS:false,
        extensions:[StarterKit.configure({underline:false,link:{openOnClick:false}}),
          Photo.configure({inline:true}),TaskList,TaskItem.configure({nested:true}),TableKit,Markdown],
        content:area.value,contentType:'markdown',
        editorProps:{
          attributes:{role:'textbox','aria-label':'正文','aria-multiline':'true',spellcheck:'false'},
          handleKeyDown(view,e){
            if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){richLink();return true}
            return false
          },
          handlePaste(view,e){
            const data=e.clipboardData
            if(data.files.length){addImages([...data.files]);return true}
            const text=data.getData('text/plain')
            if(text&&!rich.isActive('codeBlock')&&!data.getData('text/html')&&/(^|\n)(#{1,6} |[-*>] |\d+\. |~~~|\|)|\*\*[^*]+\*\*/.test(text)){
              return rich.commands.insertContent(text,{contentType:'markdown'})
            }
            return false
          },
          handleDrop(view,e){
            if(!e.dataTransfer.files.length)return false
            const pos=view.posAtCoords({left:e.clientX,top:e.clientY})
            if(pos)rich.commands.setTextSelection(pos.pos)
            addImages([...e.dataTransfer.files])
            return true
          }
        },
        onUpdate({editor}){
          if(editor!==rich)return
          area.value=editor.getMarkdown()
          changed()
        },
        onTransaction:syncTools
      })
    }catch(err){
      console.error(err)
      notify('即时排版加载失败，已切换到 Markdown 源码，正文仍可编辑。')
    }
  }
  area.hidden=!!rich
  $('#visual').hidden=!rich
  $('#mode').textContent=rich?'即时排版':'Markdown 源码'
  $('#toggle').textContent=rich?'查看源码':'即时排版'
  syncTools()
  count()
}
$('#toggle').onclick=()=>setMode(!rich)

// Keep each formatting change in the textarea's native undo history.
function replaceText(start,end,text,offset=text.length,length=0){
  const top=area.scrollTop
  area.focus({preventScroll:true})
  area.setSelectionRange(start,end)
  if(!document.execCommand?.('insertText',false,text)){
    area.setRangeText(text,start,end,'end')
    changed()
  }
  area.setSelectionRange(start+offset,start+offset+length)
  area.scrollTop=top
}
function wrap(mark,placeholder){
  const {value,selectionStart:a,selectionEnd:b}=area
  const selected=value.slice(a,b)
  const n=mark.length
  if(a>=n&&value.slice(a-n,a)===mark&&value.slice(b,b+n)===mark&&selected)
    return replaceText(a-n,b+n,selected,0,selected.length)
  const text=selected||placeholder
  replaceText(a,b,mark+text+mark,n,text.length)
}
function lines(kind,level){
  const {value,selectionStart:a,selectionEnd:b}=area
  const start=value.slice(0,a).lastIndexOf('\n')+1
  const last=value.indexOf('\n',b>a&&value[b-1]==='\n'?b-1:b)
  const end=last<0?value.length:last
  const rows=value.slice(start,end).split('\n')
  const markers={quote:'> ',bullet:'- ',task:'- [ ] ',heading:'#'.repeat(level)+(level?' ':'')}
  const prefix=i=>kind==='numbered'?(i+1)+'. ':markers[kind]
  const remove=kind!=='heading'&&rows.every((s,i)=>!s||s.startsWith(prefix(i)))
  const blank=rows.length===1&&!rows[0]
  let index=0
  const result=rows.map(line=>{
    if(!line&&!blank)return ''
    const mark=prefix(index++)
    if(remove&&!blank)return line.slice(mark.length)
    const plain=kind==='heading'?line.replace(/^#{1,6} +/,''):
      kind==='quote'?line:line.replace(/^(?:[-+*] (?:\[[ xX]\] )?|\d+\. )/,'')
    return mark+(plain||(kind==='heading'&&level?'小标题':''))
  }).join('\n')
  if(blank&&!result)return
  const skip=blank?prefix(0).length:0
  replaceText(start,end,result,skip,result.length-skip)
}
function block(kind){
  const {value,selectionStart:a,selectionEnd:b}=area
  const selected=value.slice(a,b)
  const before=a?'\n\n':''
  let text,focus
  if(kind==='code'){
    const fence='~'.repeat(Math.max(3,...(selected.match(/~+/g)||[]).map(s=>s.length+1)))
    focus=selected||'代码'
    text=fence+'\n'+focus+'\n'+fence
  }else if(kind==='table'){
    focus='列名一'
    text='| 列名一 | 列名二 |\n| --- | --- |\n| 内容一 | 内容二 |'
  }else text='---'
  const pos=kind==='code'?a:b
  const content=(pos?'\n\n':'')+text+'\n\n'
  replaceText(pos,b,content,focus?content.indexOf(focus,kind==='code'?before.length+text.indexOf('\n')+1:0):content.length,focus?.length||0)
}
function addLink(){
  const {value,selectionStart:a,selectionEnd:b}=area
  const selected=value.slice(a,b)
  const isUrl=/^https?:\/\/\S+$/.test(selected)
  const label=isUrl||!selected?'链接文字':selected
  const url=isUrl?selected:'https://'
  const text='['+label+']('+url+')'
  replaceText(a,b,text,isUrl?1:label.length+3,isUrl?label.length:url.length)
}
const actions={
  undo:()=>{area.focus();document.execCommand('undo')},
  redo:()=>{area.focus();document.execCommand('redo')},
  bold:()=>wrap('**','加粗文字'),italic:()=>wrap('*','斜体文字'),
  strike:()=>wrap('~~','删除文字'),inlineCode:()=>wrap(String.fromCharCode(96),'代码'),
  link:addLink,upload:()=>$('#image').click()
}
for(const key of ['quote','bullet','numbered','task'])actions[key]=()=>lines(key)
for(const key of ['table','rule','code'])actions[key]=()=>block(key)
for(const button of toolbar.querySelectorAll('button')){
  button.setAttribute('aria-label',button.title)
  button.onmousedown=e=>e.preventDefault()
  button.onclick=()=>format(button.id)
}
$('#heading').onchange=e=>{
  const level=Number(e.target.value)
  if(rich){
    const chain=rich.chain().focus()
    if(level)chain.setHeading({level}).run()
    else chain.setParagraph().run()
  }else{
    lines('heading',level)
    e.target.selectedIndex=0
  }
}
area.onkeydown=e=>{
  if(e.isComposing||e.altKey||e.shiftKey||!(e.ctrlKey||e.metaKey))return
  const action={b:actions.bold,i:actions.italic,k:actions.link}[e.key.toLowerCase()]
  if(action){e.preventDefault();action()}
}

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
      if(rich){
        rich.commands.setImage({src:path,alt:'图片'})
      }else{
      area.setRangeText('\n![图片]('+path+')\n',area.selectionEnd,area.selectionEnd,'end')
      changed()
      }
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
    if(rich)setMode(true)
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
