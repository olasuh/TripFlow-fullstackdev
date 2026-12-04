// Preserve the exact selected file for a no-op edit. Never re-encode it.
export function isUnchangedPhoto(points,filter,rotation) {
  const corners=[[0,0],[1,0],[1,1],[0,1]];
  return filter==='original' && rotation===0 && points.length===4 && corners.every((p,i)=>points[i][0]===p[0]&&points[i][1]===p[1]);
}
export async function encodeReceiptCanvas(canvas) {
  const limit=5*1024*1024;
  const encode=(type,quality)=>new Promise(resolve=>canvas.toBlob(resolve,type,quality));
  const png=await encode('image/png');
  if(png?.type==='image/png'&&png.size>0&&png.size<=limit)return png;
  for(const quality of [.98,.94]) {
    const jpeg=await encode('image/jpeg',quality);
    if(jpeg?.type==='image/jpeg'&&jpeg.size>0&&jpeg.size<=limit)return jpeg;
  }
  throw Error('Image too large or encoding failed');
}
