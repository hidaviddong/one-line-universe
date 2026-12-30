
// 以下只做球面采样、生成初始扰动、导出快照。三角网格用于数值积分，方程不指定网格方向。
function sphere(level,R) {
  const g=(1+Math.sqrt(5))/2, V=[]
  const unit=a=>{const n=Math.hypot(...a);return a.map(x=>x/n)}
  const sub=(a,b)=>a.map((x,i)=>x-b[i])
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  for(const i of [-1,1])for(const j of [-g,g]){
    V.push(unit([0,i,j]),unit([i,j,0]),unit([j,0,i]))
  }
  let faces=[]
  for(let a=0;a<12;a++)for(let b=a+1;b<12;b++)for(let d=b+1;d<12;d++){
    if(dot(V[a],V[b])>0&&dot(V[a],V[d])>0&&dot(V[b],V[d])>0) faces.push([a,b,d])
  }
  for(let n=0;n<level;n++){
    const midpoint=new Map(), children=[]
    function mid(i,j) {
      const key=Math.min(i,j)+','+Math.max(i,j)
      if(!midpoint.has(key)) midpoint.set(key,V.push(unit(V[i].map((x,r)=>x+V[j][r])))-1)
      return midpoint.get(key)
    }
    for(const [a,b,d] of faces){
      const x=mid(a,b),y=mid(b,d),z=mid(d,a)
      children.push([a,x,z],[b,y,x],[d,z,y],[x,y,z])
    }
    faces=children
  }
  const A=new Float64Array(V.length),edges=new Map()
  for(const f of faces){
    for(let z=0;z<3;z++){
      const i=f[z],j=f[(z+1)%3],o=f[(z+2)%3]
      const a=sub(V[i],V[o]), b=sub(V[j],V[o]), ab=dot(a,b)
      const twice=Math.sqrt(dot(a,a)*dot(b,b)-ab*ab)
      A[o]+=R*R*twice/6
      const key=Math.min(i,j)*V.length+Math.max(i,j)
      edges.set(key,(edges.get(key)||0)+ab/(2*twice))
    }
  }
  const X=[],Y=[],B=[]
  for(const [key,weight] of edges){
    const i=Math.floor(key/V.length),j=key%V.length
    X.push(i);Y.push(j);B.push(weight)
  }
  return {X,Y,B,A,V,faces}
}

// 只在 t=0 使用随机数。各分辨率下按同一连续函数取样。初速度为零。
function perturbations(seed,V){
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const q=new Float64Array(V.length)
  for(let j=0;j<64;j++){
    const z=2*rnd()-1,a=2*Math.PI*rnd(),r=Math.sqrt(1-z*z)
    const x=r*Math.cos(a),y=r*Math.sin(a),p=2*Math.PI*rnd(),f=4+8*rnd()
    for(let i=0;i<V.length;i++){
      const v=V[i]
      q[i]+=Math.sin(f*(x*v[0]+y*v[1]+z*v[2])+p)
    }
  }
  return q.map(s=>Math.PI/2+0.02*s/Math.sqrt(32))
}

export function geometry(){
  const {X,Y,B,A,V,faces}=sphere(4,12)
  return {X,Y,B,A,V,faces,q:perturbations(1,V)}
}
