// Long paired edges are common in form controls. Use only aligned pairs,
// confined to the same tile. Keep the underlying pixels intact until input.
export function fields(image, n) {
  const { width, data } = image;
  if (n.w < 84 || n.h < 34) return [];
  const stride = width * 4;
  // Estimate tile background luminance so low-contrast glass buttons/inputs
  // (rgba(255,255,255,0.08~0.14)) on dark SaaS surfaces are detected cleanly.
  let lumAcc = 0,
    lumCount = 0;
  for (let sy = 4; sy < n.h; sy += Math.max(8, Math.floor(n.h / 6))) {
    const p = (n.y + sy) * stride + (n.x + 4) * 4;
    lumAcc += 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    lumCount++;
  }
  const darkTile = lumCount > 0 && lumAcc / lumCount < 90;
  const edgeThreshold = darkTile ? 6 : 10;
  const delta = (i) =>
    Math.max(
      Math.abs(data[i] - data[i - stride]),
      Math.abs(data[i + 1] - data[i - stride + 1]),
      Math.abs(data[i + 2] - data[i - stride + 2]),
    );
  const lines = [];
  for (let y = 1; y < n.h; y++) {
    const start = (n.y + y) * stride + n.x * 4;
    for (let x = 0; x < n.w;) {
      if (delta(start + x * 4) < edgeThreshold) {
        x++;
        continue;
      }
      const from = x,
        at = start + x * 4;
      x++;
      while (x < n.w) {
        const i = start + x * 4;
        if (
          delta(i) < edgeThreshold ||
          Math.abs(data[i] - data[at]) +
            Math.abs(data[i + 1] - data[at + 1]) +
            Math.abs(data[i + 2] - data[at + 2]) >
            (darkTile ? 44 : 32)
        )
          break;
        x++;
      }
      if (x - from >= 66 && x - from <= 680 && from > 1 && x < n.w - 1)
        lines.push({ x: from, w: x - from, y });
      if (lines.length > 500) return [];
    }
  }
  const result = [];
  for (const top of lines) {
    const end = lines.find(
      (b) =>
        b.y - top.y >= 26 &&
        b.y - top.y <= 80 &&
        Math.abs(b.x - top.x) <= 10 &&
        Math.abs(b.x + b.w - top.x - top.w) <= 10,
    );
    if (!end || top.w < (end.y - top.y) * 1.6) continue;
    const h = end.y - top.y;
    const box = { x: top.x, y: top.y, w: top.w, h };
    if (
      result.some((item) =>
        intersects(item.box, { ...box, y: box.y - 8, h: box.h + 8 }),
      )
    )
      continue;
    const sample = (x, y) => {
      const i = (n.y + y) * stride + (n.x + x) * 4;
      return [data[i], data[i + 1], data[i + 2]];
    };
    const fill = sample(top.x + 6, top.y + 5);
    const surround = sample(top.x + 6, Math.max(0, top.y - 3));
    const diff = (a, b) => Math.max(...a.map((c, i) => Math.abs(c - b[i])));
    const tint = diff(fill, surround);
    if (diff(fill, sample(top.x + top.w - 7, end.y - 5)) > (darkTile ? 56 : 40))
      continue;
    const type = tint > (darkTile ? 16 : 65) ? "toggle" : "input";
    result.push({ box, type });
    if (result.length === 12) break;
  }
  return result;
}
export const intersects = (a, b) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// Infer a likely form from aligned fields *above* a CTA in the original
// image. Remixed DOM order must never turn a username into a password.
export function fieldHints(leaves) {
  const hints = new Map();
  const all = leaves
    .flatMap((n) =>
      (n.controls || []).map((a) => ({
        a,
        x: n.x + a.box.x,
        y: n.y + a.box.y,
        w: a.box.w,
        h: a.box.h,
      })),
    )
    .sort((a, b) => a.y - b.y);
  const fields = all.filter(({ a }) => ["input", "password"].includes(a.type));
  for (const el of all) {
    if (el.a.type !== "toggle" || !el.a.detected) continue;
    const above = fields.filter(
      (f) =>
        f.y + f.h <= el.y &&
        el.y - f.y < Math.max(380, el.h * 8) &&
        Math.abs(f.x - el.x) < el.w * 0.18 &&
        Math.abs(f.w - el.w) < el.w * 0.25,
    );
    const login = above.length === 2;
    hints.set(el.a, login ? "login" : above.length ? "submit" : "detail");
    if (login && above[1].a.detected) {
      hints.set(above[0].a, "account");
      hints.set(above[1].a, "password");
    }
  }
  return hints;
}

// Only geometry is used here. Find pairs of long horizontal boundaries with
// consistent sides, even for short native inputs that the form detector skips.
// These are hints for review, never automatic changes to the editable tree.
export function outlines({width:w,height:h,data}) {
  const found=[], lines=[];
  function diff(i,j) {
    return Math.max(Math.abs(data[i]-data[j]),Math.abs(data[i+1]-data[j+1]),Math.abs(data[i+2]-data[j+2]));
  }
  for(let y=1;y<h;y++){
    while(lines.length&&lines[0].y<y-84)lines.shift();
    for(let x=0;x<w;){
      const i=(y*w+x)*4;
      if(diff(i,i-w*4)<12){x++;continue}
      const l=x++;
      while(x<w && diff(i,(y*w+x)*4)<8 && diff((y*w+x)*4,((y-1)*w+x)*4)>=12)x++;
      if(x-l<13 || x-l>640)continue;
      if(lines.length>620 || found.length>=64)return found;
      for(let j=lines.length-1;j>=0;j--){
        const top=lines[j];
        const height=y-top.y;
        if(height<16||height>1.4*(x-l)||Math.abs(l-top.l)>4||Math.abs(x-top.r)>4)continue;
        function side(edge,sign){
          const mid=top.y+Math.floor(height/2);
          for(let n=-2;n<=14;n++){
            const px=edge+n*sign;
            if(px<=0||px>=w)continue;
            let count=0;
            for(let row=mid-4;row<=mid+4;row++){
              const k=(row*w+px)*4;
              if(diff(k,k-4)>=12)count++;
            }
            if(count>=7)return px;
          }
        }
        const left=side(l,-1),right=side(x,1);
        if(left==null||right==null||right-left<16)continue;
        const box={x:left,y:top.y,w:right-left,h:height};
        if(!found.some(b=>intersects(b,box)))found.push(box);
        break;
      }
      lines.push({l,r:x,y})
    }
  }
  return found;
}

// Look for isolated diagonal strokes on a flat background. These candidates
// are used only for model proposals labelled as a close/remove icon.
export function crosses({width:w,height:h,data}) {
  const result=[];
  const delta=(i,j)=>Math.max(Math.abs(data[i]-data[j]),Math.abs(data[i+1]-data[j+1]),Math.abs(data[i+2]-data[j+2]));
  for(let y=9;y<h-9;y++)for(let x=9;x<w-9;x++){
    const c=4*(y*w+x), bg=c-32;
    if(delta(c,bg)<55 || delta(bg,c+32)>12)continue;
    const ink=(dx,dy)=>delta(bg,c+4*(dx+w*dy))>30;
    if(![-2,2].every(dx=>ink(dx,dx)&&ink(dx,-dx)))continue;
    let clear=true;
    for(let i=-8;i<=8;i++){
      if(ink(i,-8)||ink(i,8)||ink(-8,i)||ink(8,i)||(Math.abs(i)>=3&&(ink(i,0)||ink(0,i)))){
        clear=false;break;
      }
    }
    if(!clear || result.some(r=>Math.abs(x-r.x-9)<9 && Math.abs(y-r.y-9)<9))continue;
    result.push({x:x-9,y:y-9,w:18,h:18});
    if(result.length>=32)return result;
  }
  return result;
}
