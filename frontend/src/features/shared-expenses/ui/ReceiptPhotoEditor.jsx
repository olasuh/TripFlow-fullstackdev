import { useEffect, useRef, useState } from 'react';
import { RotateCcw, RotateCw, Check, X } from 'lucide-react';
import { rectify } from './receiptGeometry.mjs';
import { isUnchangedPhoto, encodeReceiptCanvas } from './receiptPhotoOutput.mjs';
const initial=()=>[[0,0],[1,0],[1,1],[0,1]];
const clamp=v=>Math.max(0,Math.min(1,v));
const names=['Kiri atas','Kanan atas','Kanan bawah','Kiri bawah'];
export function ReceiptPhotoEditor({src,originalFile,tr,primaryButton,secondaryButton,onCancel,onApply}){
  const [points,setPoints]=useState(initial),[filter,setFilter]=useState('original'),[rotation,setRotation]=useState(0),[output,setOutput]=useState(null),[url,setUrl]=useState(''),[working,setWorking]=useState(false),[error,setError]=useState('');
  const unchanged=isUnchangedPhoto(points,filter,rotation);
  const img=useRef(null),frame=useRef(null),drag=useRef(null),mounted=useRef(true),running=useRef(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{if(!output){setUrl('');return;}if(output===originalFile){setUrl(src);return;}const u=URL.createObjectURL(output);setUrl(u);return()=>URL.revokeObjectURL(u);},[output,originalFile,src]);
  function invalidate(){setOutput(null);setError('');}
  function move(i,x,y){invalidate();setPoints(old=>old.map((p,j)=>j===i?[clamp(x),clamp(y)]:p));}
  function pointer(e){if(drag.current===null||working)return;const r=frame.current.getBoundingClientRect();move(drag.current,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);}
  async function renderPreview(){
    if(running.current)return;
    if(unchanged){setError('');setOutput(originalFile);return;}
    running.current=true;setWorking(true);invalidate();
    try{
      const el=img.current;if(!el?.naturalWidth)throw Error('Image not ready');
      const scale=Math.min(1,4000/el.naturalWidth,4000/el.naturalHeight,Math.sqrt(16000000/(el.naturalWidth*el.naturalHeight)));
      const canvas=document.createElement('canvas');canvas.width=Math.max(2,Math.round(el.naturalWidth*scale));canvas.height=Math.max(2,Math.round(el.naturalHeight*scale));
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(el,0,0,canvas.width,canvas.height);
      const r=rectify(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height,points.map(p=>[p[0]*(canvas.width-1),p[1]*(canvas.height-1)]),filter);
      const raw=document.createElement('canvas');raw.width=r.width;raw.height=r.height;raw.getContext('2d').putImageData(new ImageData(r.data,r.width,r.height),0,0);
      const rotated=document.createElement('canvas');rotated.width=rotation%180?r.height:r.width;rotated.height=rotation%180?r.width:r.height;
      const rc=rotated.getContext('2d');rc.translate(rotated.width/2,rotated.height/2);rc.rotate(rotation*Math.PI/180);rc.drawImage(raw,-r.width/2,-r.height/2);
      const blob=await encodeReceiptCanvas(rotated);
      if(mounted.current)setOutput(new File([blob],blob.type==='image/png'?'receipt-corrected.png':'receipt-corrected.jpg',{type:blob.type}));
    }catch{if(mounted.current)setError(tr('Foto belum dapat disesuaikan. Periksa empat sudut atau gunakan foto asli.'));}
    finally{running.current=false;if(mounted.current)setWorking(false);}
  }
  return <div className="min-w-0 space-y-3 rounded-xl border border-[var(--border)] p-3">
    <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">{tr('Sesuaikan foto')}</h4><button type="button" disabled={working} className="min-h-11 min-w-11 rounded-lg" aria-label={tr('Batal')} onClick={onCancel}><X size={18} className="mx-auto"/></button></div>
    <p className="text-xs text-[var(--muted)]">{tr('Geser empat sudut mengikuti area struk. Pastikan semua item dan total masuk.')}</p>
    <div className="flex justify-center bg-[var(--surface-muted)] rounded-lg p-4"><div ref={frame} className="relative max-w-full touch-none" onPointerMove={pointer} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}}>
      <img ref={img} src={src} alt={tr('Foto asli struk')} className="block max-h-[55vh] max-w-full select-none" draggable={false}/>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true"><polygon points={points.map(p=>p.map(v=>v*100).join(',')).join(' ')} fill="rgba(56,189,248,.08)" stroke="#38bdf8" strokeWidth="2" vectorEffect="non-scaling-stroke"/></svg>
      {points.map((p,i)=><button key={i} type="button" disabled={working} aria-label={tr(names[i])} className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-2" style={{left:`${p[0]*100}%`,top:`${p[1]*100}%`,touchAction:'none'}} onPointerDown={e=>{if(working)return;e.preventDefault();drag.current=i;e.currentTarget.setPointerCapture(e.pointerId);}} onLostPointerCapture={()=>{drag.current=null;}} onKeyDown={e=>{const delta={ArrowLeft:[-.01,0],ArrowRight:[.01,0],ArrowUp:[0,-.01],ArrowDown:[0,.01]}[e.key];if(delta){e.preventDefault();move(i,p[0]+delta[0],p[1]+delta[1]);}}}><span className="size-4 rounded-full border-2 border-sky-500 bg-white shadow"/></button>)}
    </div></div>
    <div className="flex flex-wrap gap-2"><button type="button" className={secondaryButton} disabled={working} onClick={()=>{setPoints(initial());setRotation(0);setFilter('original');invalidate();}}>{tr('Atur ulang')}</button><button type="button" className={secondaryButton} disabled={working} aria-label={tr('Putar kiri')} onClick={()=>{setRotation(v=>(v+270)%360);invalidate();}}><RotateCcw size={16}/></button><button type="button" className={secondaryButton} disabled={working} aria-label={tr('Putar kanan')} onClick={()=>{setRotation(v=>(v+90)%360);invalidate();}}><RotateCw size={16}/></button><span className="self-center text-xs text-[var(--muted)]">{rotation}°</span></div>
    <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Filter foto')}>{[['original','Asli'],['gray','Grayscale'],['contrast','Perjelas']].map(([value,label])=><button key={value} type="button" aria-pressed={filter===value} className={`${secondaryButton} ${filter===value?'ring-1 ring-[var(--primary)]':''}`} disabled={working} onClick={()=>{setFilter(value);invalidate();}}>{tr(label)}</button>)}</div>
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
    {url&&output&&<div className="space-y-2"><p className="text-xs text-[var(--muted)]">{tr('Pratinjau hasil penyesuaian')}</p><img src={url} alt={tr('Pratinjau hasil penyesuaian')} className="mx-auto max-h-[55vh] max-w-full rounded-md"/></div>}
    <div className="flex flex-wrap gap-2"><button type="button" className={secondaryButton} disabled={working} onClick={renderPreview}>{tr(working?'Memproses foto…':'Pratinjau')}</button><button type="button" className={primaryButton} disabled={(!unchanged&&!output)||working} onClick={()=>onApply(unchanged?null:output)}><Check size={16}/>{tr('Gunakan foto ini')}</button></div>
  </div>;
}
