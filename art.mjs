// SPDX-License-Identifier: GPL-3.0-or-later
import { artRadius,media } from './encoder.mjs';
export const names=['회전 격자','물결','동심원','체크','별빛'];
const tau=2*Math.PI;
const circle=(c,r,fill,stroke,w=1)=>{
  c.beginPath();c.arc(0,0,r,0,tau);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
};
function band(c,a,b,f,t){
  c.beginPath();c.arc(0,0,a,f,t);c.arc(0,0,b,t,f,true);c.closePath();c.fill();
}
function pattern(c,index) {
  c.fillStyle='#000'; c.strokeStyle='#000';
  if(index===0){
    for(let j=0;j<44;j++){
      const a=tau*j/44;
      const width=(.49+.28*Math.sin(4*a)+.115*Math.cos(8*a))*tau/44;
      c.beginPath();
      for(let i=0;i<=240;i++){
        const k=i>120?240-i:i, r=9+k*.4, q=(r-23)/34;
        const angle=a+.91*q*q+.11*Math.sin(2.9*q+2*a)+(i>120?width:0);
        c.lineTo(r*Math.cos(angle),r*Math.sin(angle));
      }
      c.closePath();c.fill();
    }
  }else if(index===1){
    c.lineWidth=1.18;
    for(let j=-36;j<=36;j++){
      c.beginPath();
      for(let i=-150;i<=150;i++){
        const x=i*.44,y=j*2.65+10*Math.sin(x*.082+j*.11)+6*Math.sin(x*.036-j*.19);
        c.lineTo(x,y);
      }
      c.stroke();
    }
  }else if(index===2){
    for(let j=1;j<46;j++){
      c.save();c.translate(5*Math.sin(j*.32),6*Math.cos(j*.27));
      circle(c,j*1.8,null,'#000',.94);c.restore();
    }
  }else if(index===3){
    for(let j=0;j<16;j++)for(let k=j%2;k<32;k+=2)
      band(c,5*j,5*j+5,k*tau/32,(k+1)*tau/32);
  }else{
    c.lineWidth=.55;
    for(let j=0;j<72;j++){
      c.rotate(tau/72);c.beginPath();c.ellipse(0,23,12,34,.44,0,tau);c.stroke();
    }
  }
}
export function artwork(state,size){
  const surface=document.createElement('canvas');surface.width=surface.height=size;
  const ctx=surface.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,size,size);
  ctx.save();ctx.translate(size/2,size/2);
  ctx.rotate(state.angle*Math.PI/180);ctx.scale(state.scale/100,state.scale/100);
  if(state.image){
    const img=state.image, ratio=size/Math.min(img.width,img.height);
    if(state.template){
      const factor=60/artRadius(state.kind);
      ctx.scale(factor,factor);
    }
    ctx.drawImage(img,-img.width*ratio/2,-img.height*ratio/2,img.width*ratio,img.height*ratio);
  }else{
    ctx.scale(size/116,size/116); pattern(ctx,state.pattern);
  }
  ctx.restore();
  if(!state.image && state.scale===100){
    ctx.save();ctx.translate(size/2,size/2);ctx.scale(size/116,size/116);
    circle(ctx,57.5,null,'#000',.25);circle(ctx,25.5,null,'#000',.22);ctx.restore();
  }
  const d=ctx.getImageData(0,0,size,size), a=d.data, data=new Uint8Array(size*size);
  for(let i=0,j=0;i<a.length;i+=4,j++){
    const on=((a[i]*54+a[i+1]*183+a[i+2]*19)>=state.threshold*256)!==state.invert;
    data[j]=+on;
    a[i]=a[i+1]=a[i+2]=on?255:0;
  }
  ctx.putImageData(d,0,0);
  return {surface,data};
}
function metallic(ctx,phase=0){
  const gradient=ctx.createConicGradient(phase,0,0);
  const spectrum=[[0,'#939ba5'],[.038,'#e7edf5'],[.075,'#fff'],[.104,'#d4e3ff'],[.122,'#a8dcff'],[.146,'#bcffed'],[.162,'#fff6be'],[.18,'#ffccd9'],[.206,'#e3d4ff'],[.24,'#fafbff'],[.30,'#a3a8b1'],[.374,'#e9ecf0'],[.417,'#fff'],[.469,'#b9c0cd'],[.5,'#939ba5']];
  for(let k=0;k<2;k++) for(const [p,col] of spectrum)gradient.addColorStop(k*.5+p,col);
  return gradient;
}
export function renderDisc(canvas,art,kind,light=true,phase=0){
  const ctx=canvas.getContext('2d'), w=canvas.width, s=media[kind];
  const u=w/120, outer=artRadius(kind)*u, inner=s.r0*u, radius=w/2-3;
  ctx.resetTransform();ctx.clearRect(0,0,w,w);ctx.save();ctx.translate(w/2,w/2);
  const foil=metallic(ctx,phase-.24);
  circle(ctx,radius,'#bac0c9','#8c929c',1.5);
  circle(ctx,radius-3,foil,'#fff',2);
  circle(ctx,outer+u*.54,foil,'#6a6e76',1.3);
  circle(ctx,outer+1,'#e5e6e9','#fff',1.8);
  ctx.save();
  circle(ctx,outer);ctx.clip();
  ctx.drawImage(art,-outer,-outer,2*outer,2*outer);
  if(light){
    ctx.globalCompositeOperation='lighten';
    const ink=ctx.createConicGradient(phase-.24,0,0);
    for(const [n,c] of [[0,'#121623'],[.075,'#292c35'],[.14,'#364653'],[.2,'#3b3553'],[.3,'#121520'],[.45,'#323642'],[.5,'#121623'],[.61,'#232e48'],[.67,'#544a3b'],[.76,'#202531'],[.86,'#171820'],[1,'#121623']])ink.addColorStop(n,c);
    ctx.fillStyle=ink;ctx.fillRect(-w/2,-w/2,w,w);
    ctx.globalCompositeOperation='multiply';
    ctx.fillStyle=foil;ctx.fillRect(-w/2,-w/2,w,w);
    ctx.globalCompositeOperation='source-over';
    for(let i=inner;i<outer;i+=3.5)circle(ctx,i,null,'rgba(28,30,42,.11)',1);
    const glint=ctx.createConicGradient(phase-.24,0,0);
    for(const a of [.087,.167,.402,.578,.665,.898]){
      glint.addColorStop(a-.033,'#ffffff00');glint.addColorStop(a,'#ffffff55');glint.addColorStop(a+.033,'#ffffff00');
    }
    circle(ctx,outer,glint);
  }
  ctx.restore();
  if(!light){
    circle(ctx,inner,'#e6e8ec','#c5c8ce',2);circle(ctx,15*u,null,'#c2c6ce',3);
  }else{
    circle(ctx,inner+1,foil,'#565c66',1.6);
    circle(ctx,inner-.3*u,metallic(ctx,phase+.35),'#fcfcfd',2);
    const ring=ctx.createRadialGradient(0,0,7*u,0,0,inner);
    [[0,'#f4f6f9'],[.31,'#d9dce2'],[.43,'#eceff4'],[.53,'#c7cbd1'],[.6,'#f3f4f7'],[.94,'#fbfcfd'],[1,'#d7d9e0']].forEach(([x,c])=>ring.addColorStop(x,c));
    circle(ctx,inner-1.25*u,ring,'#a3a9b1',1.8);
    ctx.globalAlpha=.24;circle(ctx,inner-1.28*u,metallic(ctx,phase+.22));ctx.globalAlpha=1;
    circle(ctx,inner-1.56*u,null,'#fff',2.5);
    for(let i=0;i<215;i++){
      const a=i*tau/215;
      ctx.fillStyle='rgba(69,71,82,'+(.07+.16*(Math.sin(384*i)+1)/2)+')';
      band(ctx,inner-3.7*u,inner-2.4*u,a,a+.004+(.5+.5*Math.sin(i*13))*.015);
    }
    circle(ctx,inner-4.15*u,null,'#b7bac1',1.5);
    circle(ctx,16.8*u,null,'#969ba4',2);circle(ctx,16.5*u,null,'#fff',4);
    circle(ctx,15.95*u,null,'#8f939d',1.7);
    circle(ctx,15.7*u,metallic(ctx,phase+1.73),'#eee',2);
    circle(ctx,15.2*u,ring,'#83868e',1.4);
    circle(ctx,14.9*u,null,'#fff',2.7);
    circle(ctx,8.2*u,foil,'#fff',3);
  }
  circle(ctx,7.65*u,null,'#717885',2);
  ctx.globalCompositeOperation='destination-out';circle(ctx,7.5*u,'#000');
  ctx.restore();
}
