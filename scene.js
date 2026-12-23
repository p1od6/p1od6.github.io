// A small, deterministic pixel landscape.
function paint(night) {
  const canvas = document.querySelector('canvas')
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  let seed = 41
  const random = n => Math.floor((seed = seed * 16807 % 2147483647) / 2147483647 * n)
  const rect = (x,y,w,h,c) => {
    ctx.fillStyle = c
    ctx.fillRect(Math.floor(x),Math.floor(y),w,h)
  }
  const colors = night
    ? ['#192745','#394977','#57649a','#454e83','#303d68','#202f56','#101d37','#99bfff']
    : ['#ecf5ff','#ffffff','#c3defd','#95c1fa','#659cec','#376dd0','#183c8a','#fff']
  const [sky,cloud,far,mid,blue,hill,ink,snow] = colors
  rect(0,0,400,120,sky)
  for(let i=0;i<80;i++) rect(random(400),random(70),1,1,night?snow:sky)
  for(let i=-13;i<=13;i++){
    const r=Math.round(Math.sqrt(178-i*i))
    rect(307-r,30+i,2*r+1,1,night?'#ffefc1':'#ffbd65')
  }
  for(const [x,y,s] of [[172,33,1],[230,16,1],[340,41,2],[278,48,1],[117,89,1],[370,12,1]]){
    for(const [a,b,w,h] of [[0,0,37,2],[6,-3,25,4],[11,-6,12,3],[14,-8,7,2],[40,0,5,2]])
      rect(x+a*s,y+b*s,w*s,h*s,cloud)
  }
  for(const [x,y] of [[260,31],[270,24],[246,28]]){
    rect(x,y,2,1,hill);rect(x+2,y+1,2,1,hill);rect(x+4,y,2,1,hill)
  }
  function ridge(points,c,trees=false) {
    for(let j=1;j<points.length;j++){
      const [a,b]=points[j-1], [d,e]=points[j]
      let wobble=0
      for(let x=a;x<d;x++){
        wobble=wobble*.78+random(3)-1
        const y=Math.round(b+(e-b)*(x-a)/(d-a)+wobble)
        rect(x,y,1,120-y,c)
        if(trees && random(4)==0) pine(x,y,4+random(10),c)
      }
    }
  }
  function pine(x,y,h,c) {
    rect(x,y-h,1,h,c)
    for(let i=2;i<h-1;i++){
      const r=Math.floor(i*.22*(1+(i%5)*.15))
      rect(x-r,y-h+i,r*2+1,1,c)
    }
  }
  ridge([[124,120],[193,76],[209,83],[252,46],[278,68],[301,57],[330,79],[380,43],[400,60]],far)
  ridge([[150,120],[219,79],[230,84],[274,42],[314,79],[353,61],[400,76]],mid)
  for(let i=0;i<20;i++){
    rect(274-i,i+42,i+1,1,snow)
    rect(275,i+43,Math.floor(i*.6),1,far)
    if(i>8)rect(275-i,i+42,random(i-7),1,mid)
  }
  ridge([[135,120],[190,101],[215,88],[238,94],[256,82],[293,97],[359,67],[400,71]],blue,true)
  ridge([[180,120],[220,108],[244,99],[280,108],[345,81],[400,87]],hill,true)
  ridge([[228,120],[285,114],[331,94],[363,92],[400,74]],ink,true)
  for(const x of [363,375,389,397]) pine(x,95,35+random(26),ink)
  // Cabin, chimney smoke and lit windows
  rect(323,80,31,15,ink);rect(327,68,4,13,ink)
  for(let i=0;i<13;i++)rect(331-i,69+i,12+i*2,1,night?'#ab604d':'#ed774a')
  for(let i=0;i<12;i++)rect(343-i,70+i,i*2+1,1,ink)
  for(let x of [326,331,341,346])rect(x,85,3,5,'#ffdc87')
  for(let i=0;i<5;i++)rect(327-i*2,64-i*3,4+i,2,cloud)
}
