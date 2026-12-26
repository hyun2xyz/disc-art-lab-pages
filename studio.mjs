// SPDX-License-Identifier: GPL-3.0-or-later
import { artwork,renderDisc,names } from './art.mjs';
import { viewer } from './disc3d.mjs';
import { artRadius, media } from './encoder.mjs';

const q=s=>document.querySelector(s), el=id=>document.getElementById(id);
const icons={
  template:'M5 3h14v18H5zM8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 11v2',
  flip:'M8 4c-4 1-6 4-6 8s2 7 6 8m8-16c4 1 6 4 6 8s-2 7-6 8M2 6v6h5M22 18v-6h-5M12 3v18',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  laptop:'M4 17V5h16v12M2 18h20l-1 2H3z',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  reset:'M3 5v5h5M3.5 10a8.5 8.5 0 1 1 1.8 8',
  dvd:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M17 7l-1.4 1.4M7 17l1.4-1.4',
  cd:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M5.5 12a6.5 6.5 0 0 1 6.5-6.5',
  save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  upload:'M12 16V3M7 8l5-5 5 5M4 15v5h16v-5',
  minus:'M5 12h14',plus:'M5 12h14M12 5v14',x:'M6 6l12 12M18 6 6 18',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.4',
  picture:'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M17 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0'
};
function hydrate(node){
  for(const i of node.querySelectorAll('[data-icon]')){
    const path=icons[i.dataset.icon];
    i.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  }
}
hydrate(document);
const initial={kind:'dvd',pattern:0,image:null,template:false,invert:false,scale:100,angle:0,threshold:128};
let state={...initial}, light=true, zoom=100, source, redraw, request=0;
const popup=el('popup'),body=el('body');
let job=null,download=null,tempFile;
function button(id,active){el(id).setAttribute('aria-pressed',String(active))}
function notice(text){el('notice').textContent=text}
function name(ext){return 'Disc-Art-'+media[state.kind].sku+'.'+ext}
let scene,spatial=false;
function flatView(){
  spatial=false;
  button('flat',true);button('orbit',false);
  el('disc').hidden=false;el('code').hidden=false;
  el('model').hidden=true;el('turnTools').hidden=true;el('hint').hidden=true;
}
function unavailable(){
  flatView();
  notice('3D를 표시할 수 없어 2D로 돌아왔습니다. WebGL을 지원하는 브라우저를 사용하세요.');
}
function updateScene(){
  if(!spatial||!source)return;
  try{
    if(!scene.ready)return unavailable();
    scene.update(source,media[state.kind].r0,artRadius(state.kind),light);
  }catch{unavailable()}
}
el('flat').onclick=flatView;
el('orbit').onclick=()=>{
  if(spatial)return;
  try{
    scene??=viewer(el('model'),face=>{el('face').textContent=face},unavailable);
    spatial=true;
    button('flat',false);button('orbit',true);
    el('disc').hidden=true;el('code').hidden=true;
    el('model').hidden=false;el('turnTools').hidden=false;el('hint').hidden=false;
    notice('');refresh();
  }catch{unavailable()}
};
el('flip').onclick=()=>scene.flip();
el('home').onclick=()=>scene.reset();
el('model').addEventListener('pointerdown',()=>{el('hint').hidden=true});
el('model').addEventListener('keydown',()=>{el('hint').hidden=true});
function refresh(){
  const dvd=state.kind==='dvd', m=media[state.kind];
  button('dvd',dvd);button('cd',!dvd);button('invert',state.invert);button('shade',light);
  el('code').textContent=m.type+'  /  Ø 120 mm';
  el('capacity').textContent=dvd?'4.7 GB':'700 MB';
  el('medium').textContent=dvd?'Verbatim AZO · 43523':'Verbatim · 43480';
  el('startLabel').textContent=dvd?'ISO 파일 만들기':'CD 기록용 WAV 만들기';
  el('thresholdRow').hidden=!state.image;
  el('fileLabel').textContent=state.image?state.fileName:'이미지 선택 또는 드래그';
  el('unload').hidden=!state.image;
  el('fit').hidden=!state.image;
  button('actual',state.template);
  for(let i=0;i<names.length;i++) button('p'+i,!state.image&&i===state.pattern);
  for(const id of ['angle','scale','threshold']){
    const range=el(id);range.value=state[id];
    range.style.setProperty('--val',100*(state[id]-range.min)/(range.max-range.min)+'%');
    range.nextElementSibling.textContent=state[id]+(id==='angle'?'°':id==='scale'?'%':'');
  }
  cancelAnimationFrame(redraw);
  redraw=requestAnimationFrame(()=>{
    source=artwork(state,spatial?2048:1400).surface;
    renderDisc(el('disc'),source,state.kind,light);
    updateScene();
  });
}
function magnify(n){
  zoom=Math.min(170,Math.max(50,n));
  el('sheet').style.setProperty('--zoom',zoom/100);
  el('zoom').textContent=zoom+'%';el('more').disabled=zoom>=170;el('less').disabled=zoom<=50;
}
function unload(){
  request++;state.image?.close?.();state.image=null;state.template=false;el('file').value='';
  state.threshold=128;notice('');
}
function loadPattern(i){
  unload();state.pattern=i;state.scale=100;state.angle=0;refresh();
}
names.forEach((label,i)=>{
  const b=document.createElement('button');b.id='p'+i;b.className='pattern';
  b.title=label;b.setAttribute('aria-label',label);
  const thumbnail=document.createElement('canvas');thumbnail.width=thumbnail.height=94;
  const c=thumbnail.getContext('2d');c.imageSmoothingQuality='high';
  c.drawImage(artwork({...initial,pattern:i},752).surface,0,0,94,94);
  c.fillStyle='#f4f5f8';c.beginPath();c.arc(47,47,18,0,2*Math.PI);c.fill();
  b.append(thumbnail);b.onclick=()=>loadPattern(i);el('patterns').append(b);
});
for(const kind of ['cd','dvd'])el(kind).onclick=()=>{state.kind=kind;notice('');refresh()};
for(const id of ['scale','angle','threshold'])el(id).oninput=e=>{state[id]=+e.target.value;refresh()};
el('actual').onclick=()=>{
  if(state.image.width!==state.image.height){notice('아트보드 전체를 정사각형 PNG로 내보내세요.');return}
  state.template=!state.template;state.scale=100;state.angle=0;notice('');refresh();
};
el('invert').onclick=()=>{state.invert=!state.invert;refresh()};
el('shade').onclick=()=>{light=!light;refresh()};
el('less').onclick=()=>magnify(zoom-10);el('more').onclick=()=>magnify(zoom+10);el('zoom').onclick=()=>magnify(100);
el('expand').onclick=()=>{
  const big=el('stage').classList.toggle('enlarged');button('expand',big);
  el('expand').setAttribute('aria-label',big?'크게 보기 닫기':'미리보기 크게 보기');el('expand').title=big?'닫기':'크게 보기';
  el('expand').innerHTML='<i data-icon="'+(big?'x':'expand')+'"></i>';hydrate(el('expand'));
  q('aside').inert=big;q('header').inert=big;
  document.body.style.overflow=big?'hidden':'';
};
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!popup.open&&el('stage').classList.contains('enlarged'))el('expand').click()});
el('reset').onclick=()=>{unload();state={...initial};light=true;flatView();scene?.reset();magnify(100);refresh()};
el('unload').onclick=()=>loadPattern(state.pattern);
async function choose(file){
  if(!file||popup.open)return;
  const id=++request;
  try{
    if(/\.ai$/i.test(file.name)){info('template');return}
    if(file.size>40*1024**2||!/^image\/(png|jpeg|webp|avif|heic|heif)$/i.test(file.type))throw Error();
    const img=await createImageBitmap(file);
    if(request!==id||popup.open){img.close();return}
    unload();state.image=img;state.fileName=file.name;
    state.template=img.width===img.height&&/^Disc-Art-Lab-120mm.*\.png$/i.test(file.name);
    state.scale=100;state.angle=0;state.invert=false;refresh();
  }catch{notice('이미지를 열 수 없습니다. 40MB 이하 PNG 또는 JPG를 사용하세요.')}
}
el('choose').onclick=()=>el('file').click();
el('file').onchange=e=>choose(e.target.files[0]);
window.addEventListener('dragover',e=>{e.preventDefault();if(!popup.open)document.body.classList.add('dragging')});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('dragging')});
window.addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('dragging');choose(e.dataTransfer.files[0])});
function deliver(blob,n){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=n;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
el('save').onclick=()=>artwork(state,2048).surface.toBlob(blob=>{if(blob)deliver(blob,name('png'))});
function dialog(title,html){
  el('modalTitle').textContent=title;body.innerHTML=html;hydrate(body);
  if(!popup.open)popup.showModal();
  popup.scrollTop=0;el('close').focus();
}
function info(id){dialog({template:'Illustrator 템플릿',guide:'사용 가이드',mac:'Mac에서 굽기',about:'Disc Art Lab'}[id],el(id).innerHTML)}
document.addEventListener('click',e=>{const trigger=e.target.closest('[data-dialog]');if(trigger&&!job)info(trigger.dataset.dialog)});
el('close').onclick=()=>{if(!job)popup.close()};
popup.oncancel=e=>{if(job)e.preventDefault()};
popup.addEventListener('click',e=>{
  if(e.target!==popup||job)return;
  const box=popup.getBoundingClientRect();
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)popup.close();
});

function plan(){
  const dvd=state.kind==='dvd';
  dialog(dvd?'DVD-R 기록 파일 만들기':'CD-RW 기록 파일 만들기',
    '<p>Verbatim '+media[state.kind].sku+' · '+(dvd?'DVD-R 4.71 GB':'CD-RW / WAV 846 MB')+'</p>'+
    '<p>이 맥의 저장 폴더를 선택하세요. 컴퓨터에서 직접 파일을 만들며 디스크에는 아직 기록하지 않습니다. 완료될 때까지 탭을 닫지 마세요.</p>'+
    (!dvd?'<p class="callout">WAV는 디스크 기록 전용입니다. 소리로 재생하면 큰 잡음이 날 수 있습니다.</p>':'')+
    (!window.showSaveFilePicker?'<p class="callout">이 브라우저에서는 임시 공간에 만든 후 내려받습니다. 크기가 큰 파일은 Chrome 또는 Edge 데스크톱을 권장합니다. 임시 파일은 직접 비우거나 하루 뒤 이 페이지에 다시 방문하면 정리됩니다.</p>':'')+
    '<button class="primary" id="begin">'+(window.showSaveFilePicker?'저장 위치 선택':'이 기기에서 만들기')+'</button>');
  el('begin').onclick=()=>run(false);
  if(window.showSaveFilePicker&&navigator.storage?.getDirectory){
    const alt=document.createElement('button');
    alt.className='link';alt.id='temporary';alt.textContent='폴더 선택 없이 다운로드';
    alt.onclick=()=>run(true);
    body.append(alt);
    const hint=document.createElement('p');
    hint.className='callout';
    hint.textContent='다운로드 방식은 브라우저 임시 공간을 사용합니다. 저장 후 임시 파일을 비우거나 하루 뒤 이 페이지에 다시 방문하면 정리됩니다.';
    body.append(hint);
  }
}
el('start').onclick=plan;
async function stop(t){
  t.worker?.terminate(); t.worker=null;
  if(t.writer)await t.writer.abort().catch(()=>{});
  if(t.temp&&t.root)await t.root.removeEntry(t.temp).catch(()=>{});
  if(job===t){job=null;el('close').hidden=false}
}
async function failure(t,err){
  if(t!==job||t.stopping)return;
  t.stopping=true;await stop(t);
  if(err.name==='AbortError'){popup.close();notice('취소했습니다. 디스크에 기록하지 않았습니다.');return}
  dialog('파일을 저장하지 못했습니다','<p>저장 위치와 여유 공간을 확인해 주세요. 데스크톱 Chrome 또는 Edge에서 로컬 폴더를 지정해 다시 시도하세요.</p><p class="callout" id="why"></p>');
  el('why').textContent=err.name==='QuotaExceededError'?'브라우저 저장 한도에 도달했습니다. 일반 창에서 로컬 폴더를 지정하거나 저장 공간을 확보하세요.':err.message||'지원하지 않는 브라우저 또는 저장소입니다.';
}
function complete(fileName,direct){
  const isCD=state.kind==='cd';
  dialog(direct?'기록 파일 저장 완료':'기록 파일 생성 완료',
    '<p><span id="completeName"></span> · '+(isCD?'846 MB':'4.71 GB')+'</p>'+
    '<p>'+(direct?'이제 맥에서 빈 디스크에 기록할 수 있습니다.':'아래 버튼으로 완성 파일을 내려받은 뒤 맥에서 기록하세요.')+'</p>'+
    (isCD?'<p class="callout">이 파일은 그래픽 데이터입니다. WAV를 재생하지 마세요.</p>':'')+
    (direct?'':'<a class="primary" id="download">완성 파일 다운로드</a>')+
    '<button class="'+(direct?'primary':'link')+'" data-dialog="mac">Mac에서 굽기 안내</button>');
  el('completeName').textContent=fileName;
  if(!direct){
    el('download').href=download;
    el('download').download=fileName;
    const clear=document.createElement('button');clear.className='link';clear.textContent='다운로드 후 브라우저 임시 파일 비우기';
    clear.onclick=async()=>{
      if(!confirm('다운로드가 완료되었나요? 이 탭에서 만든 임시 복사본을 제거합니다.'))return;
      URL.revokeObjectURL(download);download=null;
      await tempFile.root.removeEntry(tempFile.key).catch(()=>{});
      popup.close();notice('저장한 파일은 Mac에서 굽기 안내를 따라 사용하세요.');
    };
    body.append(clear);
  }
}
async function run(temporary){
  if(job)return;
  const t=job={}; const {kind}=state, d=media[kind], filename=name(kind==='dvd'?'iso':'wav');
  const expected=d.bytes*d.sectors+(kind==='cd'?44:0);
  el('begin').disabled=true;if(el('temporary'))el('temporary').disabled=true;el('close').hidden=true;
  try{
    if(window.showSaveFilePicker&&!temporary){
      const handle=await window.showSaveFilePicker({suggestedName:filename});
      const ext=kind==='dvd'?'.iso':'.wav';
      if(!handle.name.toLowerCase().endsWith(ext))throw Error('확장자는 '+ext+'여야 합니다.');
      t.name=handle.name;t.writer=await handle.createWritable();t.handle=handle;
    }else{
      t.root=await navigator.storage.getDirectory();
      const space=await navigator.storage.estimate();
      if(space.quota-space.usage<expected+16000000)throw Error('브라우저 임시 저장 공간이 부족합니다.');
      t.temp='dal-'+Date.now()+'-'+crypto.randomUUID()+'.part';
      t.handle=await t.root.getFileHandle(t.temp,{create:true});
      if(t.handle.createWritable)t.writer=await t.handle.createWritable();
    }
    dialog('기록 파일 생성 중','<div class="percent" id="percent">0%</div><progress value="0" max="1"></progress><p>작업 중에는 탭을 닫지 마세요. ODD는 아직 사용하지 않습니다.</p><button class="link" id="stop">생성 취소</button>');
    el('stop').onclick=()=>{if(!t.finalizing)failure(t,new DOMException('cancel','AbortError'))};
    const pixels=artwork(state,2048).data;
    t.worker=new Worker(new URL('write.mjs',import.meta.url),{type:'module'});
    t.worker.onerror=e=>failure(t,Error(e.message));
    let total=0;
    t.worker.onmessage=async({data:v})=>{
      if(t!==job||t.stopping)return;
      try{
        if(v.error)throw Error(v.error);
        if(t.writer)await t.writer.write(v.bytes);
        if(t!==job||t.stopping)return;
        total+=v.count;
        q('progress').value=v.fraction;el('percent').textContent=Math.floor(v.fraction*100)+'%';
        if(!v.done){t.worker.postMessage({});return}
        t.finalizing=true;el('stop').disabled=true;
        if(total!==expected)throw Error('출력 크기가 예상 크기와 다릅니다.');
        if(t.writer)await t.writer.close();
        t.writer=null;
        const file=await t.handle.getFile();
        if(file.size!==expected)throw Error('완성 파일 크기를 확인할 수 없습니다.');
        if(t.temp){
          if(download)URL.revokeObjectURL(download);
          download=URL.createObjectURL(file);tempFile={root:t.root,key:t.temp};t.temp=null;
        }
        await stop(t);complete(t.name||filename,!!t.name);
      }catch(e){failure(t,e)}
    };
    t.worker.postMessage({kind,pixels,width:2048,opfs:t.writer?null:t.handle},[pixels.buffer]);
  }catch(e){failure(t,e)}
}
window.addEventListener('beforeunload',e=>{if(job){e.preventDefault();e.returnValue=''}});
async function clean(){
  if(!navigator.storage?.getDirectory)return;
  const dir=await navigator.storage.getDirectory();
  for await(const key of dir.keys()){
    const old=/^dal-(\d+)-[0-9a-f-]+\.part$/.exec(key);
    if(old && Date.now()-Number(old[1])>86400000) await dir.removeEntry(key).catch(()=>{});
  }
}
clean().catch(()=>{});
refresh();
if(new URLSearchParams(location.search).get("view")==="3d")el("orbit").click();
