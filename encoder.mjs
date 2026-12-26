/*
 * Disc Art Lab · Browser writer for two calibrated 120 mm media.
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Based on Disc Image Studio 1.8.0 (JiaFeiMiao-K-Cat and contributors),
 * including CDImage (arduinocelentano). See CREDITS.md and LICENSE.txt.
 * The input is an opaque binary square. This module performs no I/O.
 */
export const media = {
  dvd: { type:'DVD-R', sku:'43523', sectors:2297888, geometry:2297888, bytes:2048, length:38688 * 0.0001333,
    r0:23.991460627731737, r1:57.964893657925366, a:-3.9256854319227684e-5, b:6.964795915429256e-5, c:-4.670918950137523e-5 },
  cd: { type:'CD-RW', sku:'43480', sectors:359697, geometry:359849, bytes:2352, length:16,
    r0:24.848239635686063, r1:58.04108441549514, a:-6.950098231109995e-6, b:-1.7729155165195826e-5, c:1.630320478970918e-5 }
};

// Integrate the variable-pitch spiral in radius, then invert by distance.
// Only the two bounding samples of each sector are needed in the hot loop.
function spiral(d) {
  const n=32768, dr=(d.r1-d.r0)/n, length=d.geometry*d.length;
  const s=new Float64Array(n+1), theta=new Float64Array(n+1);
  const inv=t=>1/(1+t*(d.a+t*(d.b+t*d.c)));
  let thin=0;
  for(let j=0;j<=n;j++) thin+=(j===0||j===n?1:(j%2?4:2))*(d.r0+j*dr)*inv(j/n);
  let turns=length/(thin*dr/3);
  for(let pass=0;pass<2;pass++){
    let ds0=0,da0=0;
    for(let i=1;i<=n;i++){
      const r=d.r0+dr*(i-1);
      const u=inv((i-1)/n)*turns,v=inv((i-.5)/n)*turns,w=inv(i/n)*turns;
      const ds=dr/6*(Math.hypot(1,r*u)+4*Math.hypot(1,(r+dr/2)*v)+Math.hypot(1,(r+dr)*w))-ds0;
      const da=dr/6*(u+4*v+w)-da0;
      s[i]=s[i-1]+ds; theta[i]=theta[i-1]+da;
      ds0=(s[i]-s[i-1])-ds; da0=(theta[i]-theta[i-1])-da;
    }
    if(!pass) turns*=length/s[n];
  }
  let lo=0;
  return (index,out)=>{
    const at=index/d.geometry*s[n];
    if(s[lo]>at) lo=0;
    while(lo<n-1 && s[lo+1]<at) lo++;
    const r=d.r0+lo*dr, dx=s[lo+1]-s[lo], t=(at-s[lo])/dx;
    const q=inv(lo/n), end=inv((lo+1)/n);
    // Hermite interpolation keeps the phase stable across the whole disc.
    const h=t*t*(3-2*t), f=t*(1-t);
    const radius=r+dr*h+dx*f*((1-t)/(r*q)-t/((r+dr)*end))/turns;
    out[0]=radius;
    out[1]=theta[lo]+(theta[lo+1]-theta[lo])*h+dx*f*((1-t)/r-t/(r+dr));
    out[2]=1/(turns*inv((radius-d.r0)/(d.r1-d.r0)));
  };
}

// The last CD sector used on this recorder ends slightly before the geometry boundary.
const measured=new Map();
export function artRadius(kind){
  if(!measured.has(kind)){
    const d=media[kind],p=new Float64Array(3);
    if(d.geometry!==d.sectors)spiral(d)(d.sectors,p);
    measured.set(kind,d.geometry===d.sectors?d.r1:p[0]);
  }
  return measured.get(kind);
}

function dvdTables() {
  // ECMA-267 data-frame payload whitening and sync positions, not CSS.
  const seeds=[1,0x5500,2,0x2a00,4,0x5400,8,0x2800,16,0x5000,32,0x2001,64,0x4002,128,5];
  const masks=seeds.map(state=>{
    const data=new Uint8Array(2048);
    for(let j=0;j<2048;j++){
      data[j]=state;
      for(let k=0;k<8;k++) state=((state<<1)|(((state>>14)^(state>>10))&1)) & 32767;
    }
    return data;
  });
  const runs=[];
  for(let j=0;j<2048;){
    const col=(j+12)%172,row=Math.floor((j+12)/172);
    const bits=(row*2+(col>=91?1:0))*1488+40+(col%91)*16;
    const count=Math.min(2048-j, (col<91?91:172)-col);
    runs.push({offset:bits*0.0001333,count});
    j+=count;
  }
  return {masks,runs};
}

function cdDelays() {
  // Map each optical byte to its final little-endian WAV position.
  const dest=new Int16Array(24);
  for(let i=0;i<24;i++){
    const odd=i%2, bank=i>=12;
    const pair=(i%12)>>1;
    const column=8*(pair%3)+2*(pair>=3)+4*bank+odd;
    const delay=4*(i+4*bank)+(bank?1:3)-odd;
    dest[i]=(111-delay)*24+(column^1);
  }
  return dest;
}

export function header(){
  const b=new Uint8Array(44), v=new DataView(b.buffer), len=media.cd.sectors*2352;
  for(const [i,t] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']]) b.set(new TextEncoder().encode(t),i);
  for(const [i,x] of [[4,len+36],[16,16],[24,44100],[28,176400],[40,len]]) v.setUint32(i,x,true);
  for(const [i,x] of [[20,1],[22,2],[32,4],[34,16]]) v.setUint16(i,x,true);
  return b;
}

export function createEncoder(kind,pixels,width) {
  const d=media[kind];
  if(!d || !Number.isInteger(width) || width<2 || pixels.length!==width*width) throw Error('잘못된 입력 이미지입니다.');
  const pose=spiral(d), p=new Float64Array(3);
  pose(d.sectors,p);
  const dvd=kind==='dvd', center=(width-(dvd?1:0))/2, scale=center/(dvd?d.r1:p[0]);
  const {masks,runs}=dvd?dvdTables():{};
  const delays=cdDelays(), carry=new Uint8Array(112*24);
  let cursor=0;
  return (count)=>{
    if(!Number.isSafeInteger(count)||count<1||cursor+count>d.sectors) throw Error('섹터 범위를 벗어났습니다.');
    const size=count*d.bytes;
    const data=new Uint8Array(size+(dvd?0:carry.length));
    if(!dvd) data.set(carry);
    let off=0;
    for(let sector=cursor;sector<cursor+count;sector++){
      pose(sector,p);
      const r=p[0], start=p[1], growth=p[2];
      const mask=dvd?masks[(sector>>4)&15]:null;
      const groups=dvd?runs.length:98;
      for(let g=0;g<groups;g++){
        const dist=dvd?runs[g].offset:g*16/98;
        const q=dist/r, angle=start+q-q*q*growth/(2*r);
        const radius=r+q*growth;
        const step=(dvd?0.0021328:16/2352)/radius;
        const cs=1-step*step*.5, sn=step*(1-step*step/6);
        let x=Math.cos(angle)*radius*scale, y=Math.sin(angle)*radius*scale;
        if(dvd){
          const stop=off+runs[g].count;
          while(off<stop){
            const k=((center+y+.5)|0)*width+((center+x+.5)|0);
            data[off]=(pixels[k]?0x92:0xa5)^mask[off&2047];
            const x0=x; x=x*cs-y*sn; y=y*cs+x0*sn; off++;
          }
        } else {
          for(let i=0;i<24;i++){
            const ix=Math.floor(center+x+.5), iy=Math.floor(center+y+.5);
            const white=ix<0||ix>=width||iy<0||iy>=width||pixels[iy*width+ix];
            data[off+delays[i]]=white?0xaa:0x0d;
            const x0=x; x=x*cs-y*sn; y=y*cs+x0*sn;
          }
          off+=24;
        }
      }
    }
    if(!dvd) carry.set(data.subarray(size));
    cursor+=count;
    return data.subarray(0,size);
  };
}
