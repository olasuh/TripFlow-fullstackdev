// Inverse projective mapping of the source pixels. No OCR or text synthesis.
export function rectify(data,w,h,points,filter='original') {
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<2||h<2||w*h>16000000||data.length!==w*h*4) throw Error('Invalid image');
  if(!['original','gray','contrast'].includes(filter)) throw Error('Invalid filter');
  if(points.length!==4||points.some(p=>p.length!==2||!p.every(Number.isFinite)||p[0]<0||p[0]>w-1||p[1]<0||p[1]>h-1)) throw Error('Invalid corners');
  const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-q[1])-(q[1]-p[1])*(r[0]-q[0]);
  if(points.some((p,i)=>cross(p,points[(i+1)%4],points[(i+2)%4])<=1)) throw Error('Invalid corners');
  const [a,b,c,d]=points,dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
  let ow=Math.round(Math.max(dist(a,b),dist(d,c)))+1,oh=Math.round(Math.max(dist(a,d),dist(b,c)))+1;
  if(ow<20||oh<20)throw Error('Crop too small');
  const scale=Math.min(2,1800/ow,3200/oh,Math.sqrt(5000000/(ow*oh)));ow=Math.round(ow*scale);oh=Math.round(oh*scale);
  const dx1=b[0]-c[0],dx2=d[0]-c[0],dx3=a[0]-b[0]+c[0]-d[0];
  const dy1=b[1]-c[1],dy2=d[1]-c[1],dy3=a[1]-b[1]+c[1]-d[1];
  const det=dx1*dy2-dx2*dy1;if(Math.abs(det)<1e-8)throw Error('Invalid corners');
  const g=(dx3*dy2-dx2*dy3)/det,k=(dx1*dy3-dx3*dy1)/det;
  const A=b[0]-a[0]+g*b[0],B=d[0]-a[0]+k*d[0],D=b[1]-a[1]+g*b[1],E=d[1]-a[1]+k*d[1];
  const out=new Uint8ClampedArray(ow*oh*4),hist=new Uint32Array(256);
  for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){
    const u=x/(ow-1),v=y/(oh-1),z=1+g*u+k*v;if(!Number.isFinite(z)||z<=1e-8)throw Error('Invalid perspective');
    const sx=Math.max(0,Math.min(w-1,(A*u+B*v+a[0])/z)),sy=Math.max(0,Math.min(h-1,(D*u+E*v+a[1])/z));
    const ix=Math.floor(sx),iy=Math.floor(sy),nx=Math.min(w-1,ix+1),ny=Math.min(h-1,iy+1),fx=sx-ix,fy=sy-iy,j=(y*ow+x)*4;
    for(let ch=0;ch<3;ch++)out[j+ch]=(data[(iy*w+ix)*4+ch]*(1-fx)+data[(iy*w+nx)*4+ch]*fx)*(1-fy)+(data[(ny*w+ix)*4+ch]*(1-fx)+data[(ny*w+nx)*4+ch]*fx)*fy;
    out[j+3]=255;if(filter!=='original'){const q=Math.round(.299*out[j]+.587*out[j+1]+.114*out[j+2]);out[j]=out[j+1]=out[j+2]=q;hist[q]++;}
  }
  if(filter==='contrast'){let lo=0,hi=255,n=0;const cut=ow*oh*.015;while(lo<255&&n+hist[lo]<cut)n+=hist[lo++];n=0;while(hi>0&&n+hist[hi]<cut)n+=hist[hi--];if(hi-lo>20)for(let j=0;j<out.length;j+=4){const q=Math.max(0,Math.min(255,Math.round((out[j]-lo)*255/(hi-lo))));out[j]=out[j+1]=out[j+2]=q;}}
  return {width:ow,height:oh,data:out};
}
