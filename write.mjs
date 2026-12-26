// SPDX-License-Identifier: GPL-3.0-or-later
import {createEncoder,media,header} from './encoder.mjs';
let encoder,stock,kind,cursor,writer,offset=0;
self.onmessage=async({data})=>{
  try{
    if(data.kind){
      if(data.opfs)writer=await data.opfs.createSyncAccessHandle();
      kind=data.kind;stock=media[kind];
      encoder=createEncoder(kind,data.pixels,data.width);cursor=0;
    }
    const count=Math.min(1536,stock.sectors-cursor);
    const block=encoder(count);
    let bytes=block;
    if(!cursor && kind==='cd'){
      bytes=new Uint8Array(block.byteLength+44);bytes.set(header());bytes.set(block,44);
    }
    cursor+=count;
    if(writer){
      const n=writer.write(bytes,{at:offset});
      if(n!==bytes.byteLength)throw Error("저장소 쓰기 오류");
      offset+=n;
      if(cursor===stock.sectors){writer.flush();writer.close()}
    }
    postMessage({bytes:writer?null:bytes,count:bytes.byteLength,done:cursor===stock.sectors,fraction:cursor/stock.sectors},writer?[]:[bytes.buffer]);
  }catch(e){postMessage({error:e.message})}
};
