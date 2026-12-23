const $ = s => document.querySelector(s)
const main = $('main')
const modal = $('dialog')
const escapeHTML = value => {
  const el = document.createElement('span')
  el.textContent = value
  return el.innerHTML
}
posts.sort((a,b) => b.date.localeCompare(a.date))
let night = false
try { night = localStorage.theme === 'night' } catch {}
function theme(){
  document.documentElement.classList.toggle('night',night)
  $('#theme').innerHTML = '<svg viewBox="0 0 24 24">' + (night
    ? '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>'
    : '<path d="M21 14A9.3 9.3 0 0 1 10 3a9.3 9.3 0 1 0 11 11Z"/>')+'</svg>'
  $('#theme').ariaLabel = night?'切换浅色模式':'切换深色模式'
  paint(night)
}
$('#theme').onclick = () => {
  night = !night
  theme()
  try {localStorage.theme = night?'night':'day'} catch {}
}
const link = p => '#post/'+encodeURIComponent(p.id)
const meta = p => `<small><time>${escapeHTML(p.date)}</time> · <b>${escapeHTML(p.tag)}</b></small>`
const row = p => `<a class="row" href="${link(p)}"><div>${meta(p)}<h3>${escapeHTML(p.title)}</h3><p>${escapeHTML(p.summary)}</p></div><span>↗</span></a>`
const compact = p => `<a class="compact" href="${link(p)}"><time>${escapeHTML(p.date)}</time>${escapeHTML(p.title)}</a>`
function home(){
  main.innerHTML = `<section class="hero"><canvas width="400" height="120" aria-hidden="true"></canvas>
  <div><strong>HELLO, WORLD!</strong><h1>Hi，我是 <em>p1od</em></h1><p>记录代码、学习和生活里的小发现。</p></div></section>
  <section class="listing"><div class="tools"><h2>最新文章</h2><div id="filters"></div></div><div id="list"></div></section>`
  paint(night)
  for(const tag of [null,...new Set(posts.map(p=>p.tag))]){
    const btn = document.createElement('button')
    btn.textContent = tag ?? '全部'
    btn.onclick = ()=>{
      for(const b of $('#filters').children)b.setAttribute('aria-pressed',b===btn)
      $('#list').innerHTML = posts.filter(p=>tag===null||p.tag===tag).map(row).join('')
    }
    $('#filters').append(btn)
  }
  $('#filters button').click()
}
function render(){
  modal.close()
  const route = location.hash || '#home'
  const post = posts.find(p=>link(p)===route)
  const name = post?.title || ({'#archive':'文章归档','#about':'关于我','#home':''}[route] ?? '页面不存在')
  document.title = (name?name+' · ':'')+'p1od 的博客'
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash===route))
  if(route==='#home') home()
  else {
    let html = ''
    if(post) html = meta(post)+DOMPurify.sanitize(marked.parse(post.body),{USE_PROFILES:{html:true},FORBID_TAGS:["style","form"],FORBID_ATTR:["style","id","name"]})
    else if(route==='#about') html = '<p>你好，我是 p1od。欢迎来到我的个人博客。</p><p>这里收集编程实践、学习笔记和日常随笔。可以从<a href="#archive">文章归档</a>开始逛，也可以到 <a href="https://github.com/p1od6">GitHub ↗</a> 看看我的项目。</p>'
    else if(route==='#archive'){
      for(const year of new Set(posts.map(p=>p.date.slice(0,4)))){
        html += '<h2>'+escapeHTML(year)+'</h2>'+posts.filter(p=>p.date.startsWith(year)).map(compact).join('')
      }
    }
    main.innerHTML = `<article><a href="#home">← 返回首页</a><h1>${escapeHTML(name)}</h1>${html}</article>`
  }
  window.scrollTo(0,0)
}
function search(){
  const term = $('input').value.trim().toLowerCase()
  $('#results').innerHTML = posts.filter(p=>[p.title,p.summary,p.tag,p.body].join(' ').toLowerCase().includes(term)).map(compact).join('') || '<p>没有找到相关文章，换个关键词试试。</p>'
}
$('#search').onclick=()=>{ $('input').value=''; search(); modal.showModal() }
$('input').oninput=search
$('#results').onclick=()=>modal.close()
window.onhashchange=render
theme()
render()

