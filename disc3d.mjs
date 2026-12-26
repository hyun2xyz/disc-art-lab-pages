// SPDX-License-Identifier: GPL-3.0-or-later
// A 120 x 1.2 mm annulus. All motion is view-only. No texture leaves the device.
const vertex = `
attribute vec3 point;
attribute float part;
uniform mat3 rotation;
varying vec3 local, world;
varying float face;
void main(){
  local=point;
  world=rotation*point;
  face=part;
  gl_Position=vec4(world.xy*4.68,-world.z*2.0,4.8-world.z);
}`;
const fragment = `
precision highp float;
varying vec3 local,world;
varying float face;
uniform mat3 rotation;
uniform sampler2D ink;
uniform vec2 radii;
uniform bool lit;
void main(){
  float r=length(local.xy)*60.;
  vec3 v=normalize(vec3(0.,0.,4.8)-world);
  vec3 n=rotation[2];
  vec3 tangent=rotation*vec3(normalize(vec2(-local.y,local.x)),0.);
  vec3 h=normalize(v+normalize(vec3(-.68,.76,1.15)));
  float wave=dot(tangent,h);
  float a=atan(local.y,local.x);
  float incidence=abs(dot(n,v));
  float facing=abs(n.z);
  float gloss=exp(-36.*wave*wave);
  float s=sin(2.*a+3.*n.x+1.7*n.y);
  float sweep=.5+.5*cos(4.*a-3.6*n.x+2.*n.y);
  float shade=.65+.19*sweep+.11*s+.07*facing+.24*gloss;
  vec3 metal=vec3(.88,.98,.98)*shade;
  float facet=abs(abs(wave)-.21);
  // A single cyan reflection band around a neutral metallic highlight.
  vec3 cyan=vec3(0.,1.,1.);
  float band=exp(-60.*facet*facet);
  float gleam=.5+.5*cos(29.*abs(wave)+2.*n.x-2.*n.y+r*.021);
  vec3 foil=mix(metal,cyan*(.84+.22*gleam),.10+.90*band)+.18*pow(sweep,14.);
  float track=sin(r*12.)*.024;
  vec3 color;
  if(abs(face)<.5){
    vec3 normal=rotation*vec3(normalize(local.xy),0.);
    float edge=abs(dot(h,normal));
    color=vec3(.37,.74,.74)*(.69+.41*edge)+.38*pow(edge,12.)+.09*sin(520.*local.z);
  }else if(r<radii.x){
    float bevel=.21*cos(12.*r)*smoothstep(14.5,15.,r)*(1.-smoothstep(16.,17.,r));
    float marks=smoothstep(radii.x-3.9,radii.x-3.7,r)*(1.-smoothstep(radii.x-2.3,radii.x-2.1,r));
    color=mix(vec3(.88,.95,.95),metal,.37)+bevel-.07*marks*step(.0,sin(a*186.+sin(a*17.)));
    if(r<8.2 || r>radii.x-1.1)color=foil;
    if(abs(r-8.)<.13 || abs(r-16.8)<.09 || abs(r-radii.x+1.22)<.1)color*=.61;
  }else if(r>radii.y){
    color=mix(metal,foil,.52)+.12*cos(10.*r);
    if(r>59.72||r<radii.y+.14)color*=.56;
  }else if(face<0.){
    // A generic label face. It has no copy of the data image.
    color=lit?mix(vec3(.70,.9,.9),metal,.46)+track*.18:vec3(.86);
  }else{
    vec2 uv=.5+local.xy*vec2(30.,-30.)/radii.y;
    float pixel=texture2D(ink,uv).r;
    vec3 dark=vec3(.018,.069,.069)+foil*(.06+.085*sweep)+.19*gloss;
    color=lit?mix(dark,foil+track,pixel):vec3(pixel);
  }
  if(lit)color=mix(color,vec3(.77,1.,1.),.24*pow(1.-incidence,3.));
  gl_FragColor=vec4(color,1.);
}`;

// Each sector contains two surfaces and two walls. Depth testing leaves the bore open.
export function mesh(steps=360) {
  const data=[];
  const point=(i,r,z)=>[Math.cos(i*2*Math.PI/steps)*r,Math.sin(i*2*Math.PI/steps)*r,z];
  const quad=(a,b,c,d,f)=>{for(const v of [a,b,c,a,c,d]) data.push(...v,f)};
  for(let i=0;i<steps;i++){
    for(const f of [-1,1]){
      const z=f*.01;
      quad(point(i,.125,z),point(i+1,.125,z),point(i+1,1,z),point(i,1,z),f);
    }
    for(const r of [.125,1])quad(point(i,r,-.01),point(i,r,.01),point(i+1,r,.01),point(i+1,r,-.01),0);
  }
  return new Float32Array(data);
}
function renderer(gl) {
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  const data=mesh();
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(const [key,n,offset] of [['point',3,0],['part',1,12]]){
    const id=gl.getAttribLocation(program,key);
    gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,n,gl.FLOAT,false,16,offset);
  }
  const uniform=name=>gl.getUniformLocation(program,name);
  const matrix=uniform('rotation'),range=uniform('radii'),light=uniform('lit');
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  return {
    update(surface,inner,outer,lit){
      gl.uniform2f(range,inner,outer);gl.uniform1i(light,+lit);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,surface);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    draw(rotation){
      gl.uniformMatrix3fv(matrix,false,rotation);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES,0,data.length/4);
    }
  };
}

// Multiply in camera space, so horizontal drags always turn about the screen's vertical axis.
export function turn(basis,dx,dy){
  const c=Math.cos(dx),s=Math.sin(dx),v=Math.cos(dy),w=Math.sin(dy),out=[];
  for(let i=0;i<9;i+=3){
    const x=basis[i],y=basis[i+1],z=basis[i+2],q=c*z-s*x;
    out.push(c*x+s*z,v*y-w*q,w*y+v*q);
  }
  return out;
}
export function viewer(canvas,onFace,onError){
  let backend,texture,drag,frame=0;
  let pose=[1,0,0,0,1,0,0,0,1];
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:true});
  if(!gl)throw Error('WebGL unavailable');
  function render(){
    frame=0;
    if(!texture||gl.isContextLost())return;
    backend.draw(pose);
    onFace(pose[8]>.014?'기록면':pose[8]<-.014?'뒷면':'측면');
  }
  function rotate(dx,dy){
    pose=turn(pose,dx,dy);
    if(!frame)frame=requestAnimationFrame(render);
  }
  function reset(){pose=[1,0,0,0,1,0,0,0,1];rotate(-.52,.59)}
  function update(...args){
    texture=args;
    if(gl.isContextLost())return;
    backend.update(...args);
    if(!frame)frame=requestAnimationFrame(render);
  }
  backend=renderer(gl);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onError()});
  canvas.addEventListener('webglcontextrestored',()=>{
    try{backend=renderer(gl);if(texture)update(...texture)}catch{onError()}
  });
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const factor=Math.PI/canvas.getBoundingClientRect().width;
    rotate((e.clientX-drag.x)*factor,(e.clientY-drag.y)*factor);
    drag.x=e.clientX;drag.y=e.clientY;
  };
  canvas.onlostpointercapture=()=>{drag=null};
  canvas.ondblclick=reset;
  canvas.onkeydown=e=>{
    const moves={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(e.key==='Home'){reset();e.preventDefault();return}
    const d=moves[e.key];
    if(d){e.preventDefault();rotate(d[0]*Math.PI/12,d[1]*Math.PI/12)}
  };
  reset();
  return {update,reset,flip:()=>rotate(Math.PI,0),get ready(){return !gl.isContextLost()}};
}
