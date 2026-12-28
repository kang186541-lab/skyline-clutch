// QR Model 2: byte mode, version 5-L or 6-L, fixed mask 0.
// The code contains only the current hosted page and an optional numeric seed.
export function playURL(location,seed) {
  try {
    const url=new URL(location.href);
    if (!/^https?:$/.test(url.protocol) || /^(localhost|127(?:\.\d+){3}|0\.0\.0\.0|\[::1\])$/i.test(url.hostname)) return '';
    url.username='';url.password='';url.hash='';url.search='';
    if (seed!==null) url.searchParams.set('seed',String(seed));
    return url.href;
  } catch {return '';}
}
function product(x,y) {
  let r=0;
  for(let i=0;i<8;i++) {
    if (y&1) r^=x;
    x=(x<<1)^((x&128)?0x11d:0);y>>>=1;
  }
  return r;
}
function parity(data,degree) {
  const poly=Array(degree).fill(0);
  poly[degree-1]=1;
  let root=1;
  for(let i=0;i<degree;i++) {
    for(let j=0;j<degree;j++) poly[j]=product(poly[j],root)^(poly[j+1]||0);
    root=product(root,2);
  }
  const rem=Array(degree).fill(0);
  for(const value of data) {
    const f=value^rem.shift();rem.push(0);
    for(let j=0;j<degree;j++) rem[j]^=product(poly[j],f);
  }
  return rem;
}
export function qrMatrix(text) {
  const data=new TextEncoder().encode(text);
  if (!data.length || data.length>134) return null;
  const version=data.length<=106?5:6, n=17+4*version;
  const count=version===5?108:136,blocks=version===5?1:2;
  const payload=[0x40|(data.length>>4)];
  let pending=(data.length&15)<<4;
  for(const c of data){payload.push(pending|(c>>4));pending=(c&15)<<4;}
  payload.push(pending);
  for(let i=0;payload.length<count;i++) payload.push(i%2?17:236);
  const parts=Array.from({length:blocks},(_,i)=>payload.slice(i*count/blocks,(i+1)*count/blocks));
  const check=parts.map(p=>parity(p,version===5?26:18));
  const stream=[];
  for(const group of [parts,check]) for(let j=0;j<group[0].length;j++) for(const part of group) stream.push(part[j]);
  const m=Array.from({length:n},()=>Array(n).fill(null));
  const put=(x,y,v)=>{if (x>=0&&y>=0&&x<n&&y<n) m[y][x]=!!v;};
  for(let i=0;i<n;i++){put(i,6,i%2===0);put(6,i,i%2===0);}
  for(const [x,y] of [[3,3],[3,n-4],[n-4,3]]) for(let j=-4;j<=4;j++) for(let i=-4;i<=4;i++){
    const d=Math.max(Math.abs(i),Math.abs(j));put(x+i,y+j,d!==2&&d!==4);
  }
  for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) put(n-7+i,n-7+j,Math.max(Math.abs(i),Math.abs(j))!==1);
  const bit=i=>(0x77c4>>i)&1;
  for(let i=0;i<6;i++) put(8,i,bit(i));
  put(8,7,bit(6));put(8,8,bit(7));put(7,8,bit(8));
  for(let i=9;i<15;i++)put(14-i,8,bit(i));
  for(let i=0;i<8;i++)put(n-1-i,8,bit(i));
  for(let i=8;i<15;i++)put(8,n-15+i,bit(i));
  put(8,n-8,1);
  let p=0,up=true;
  for(let x=n-1;x>=1;x-=2) {
    if(x===6)x--;
    for(let j=0;j<n;j++) {
      const y=up?n-1-j:j;
      for(const col of [x,x-1]) {
        if(m[y][col]!==null)continue;
        const v=(stream[p>>3]>>(7-(p&7)))&1;
        put(col,y,v^Number((col+y)%2===0)); p++;
      }
    }
    up=!up;
  }
  return m;
}
export function drawQR(ctx,m,x,y,size) {
  const scale=Math.floor(size/(m.length+8)), offset=Math.floor((size-scale*m.length)/2);
  ctx.fillStyle='#fff';ctx.fillRect(x,y,size,size);
  ctx.fillStyle='#081426';
  m.forEach((row,r)=>row.forEach((v,c)=>{if(v)ctx.fillRect(x+offset+c*scale,y+offset+r*scale,scale,scale);}));
}
