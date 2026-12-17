// Browser-only Mandarin ASR. Fetch only enough data to decode a small time range.
// The audio is passed to a dedicated local worker and never posted to a model API.
const BUNNY='https://cdn.jsdelivr.net/npm/mediabunny@1.32.0/dist/bundles/mediabunny.mjs'
const PAGE=512*1024, RATE=16000, STEP=24, SMALL=12*1024**2
const round=t=>Math.round(1000*t)/1000
const stop=()=>new DOMException('已停止转写','AbortError')
const check=s=>{if(s.aborted)throw stop()}
const inaccessible='节目音源暂不支持网页读取，可以换个网络重试，或选择本地音频。'
const noDecode='浏览器读不了该音轨。请换用新版浏览器，或选择 MP3、M4A 音频。'

async function remoteSource(lib,url,signal){
  const parsed=new URL(url,location.href)
  if(parsed.protocol!=='https:'&&parsed.origin!==location.origin)throw Error(inaccessible)
  if(parsed.username||parsed.password)throw Error(inaccessible)
  const request=async(method,range)=>{
    check(signal)
    const controller=new AbortController()
    const cancel=()=>controller.abort()
    signal.addEventListener('abort',cancel,{once:true})
    const timer=setTimeout(cancel,30000)
    try{
      const r=await fetch(parsed,{method,signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',
        headers:range?{Range:'bytes='+range[0]+'-'+(range[1]-1)}:{}})
      if(!r.ok){await r.body?.cancel();throw Error(inaccessible)}
      const length=Number(r.headers.get('Content-Length'))
      if(!range)return {size:length}
      const [start,end]=range
      const found=r.headers.get('Content-Range')?.match(/^bytes (\d+)-(\d+)\/(\d+)$/i)
      // Some CDNs ignore Range. Only allow a single bounded, complete short file.
      const entire=r.status===200&&start===0&&length>0&&length<=SMALL
      if(!entire&&(r.status!==206||length>PAGE||(found&&(+found[1]!==start||+found[2]>=end)))){
        await r.body?.cancel();throw Error(inaccessible)
      }
      const reader=r.body.getReader(), out=new Uint8Array(entire?length:end-start)
      let n=0
      for(;;){
        const b=await reader.read()
        if(b.done)break
        if(n+b.value.length>out.length){await reader.cancel();throw Error(inaccessible)}
        out.set(b.value,n);n+=b.value.length
      }
      if(!n||(length&&n!==length)||(found&&+found[2]+1!==start+n))throw Error(inaccessible)
      return {bytes:out.subarray(0,n),size:found?+found[3]:0,entire}
    }catch{
      check(signal)
      throw Error(inaccessible)
    }finally{clearTimeout(timer);signal.removeEventListener('abort',cancel)}
  }
  const initial=await request('GET',[0,PAGE])
  if(initial.entire)return {
    source:new lib.BufferSource(initial.bytes),
    size:initial.bytes.length,
    all:()=>initial.bytes.buffer
  }
  const size=initial.size||(await request('HEAD')).size
  if(!Number.isSafeInteger(size)||size<1||size>1024**3||initial.bytes.length!==Math.min(size,PAGE))throw Error(inaccessible)
  const pages=new Map([[0,Promise.resolve(initial.bytes)]])
  async function page(at){
    const end=Math.min(size,at+PAGE)
    for(let attempt=0;attempt<2;attempt++){
      try{
        const result=await request('GET',[at,end])
        if(result.bytes.length!==end-at||result.size&&result.size!==size)throw Error(inaccessible)
        return result.bytes
      }catch(e){check(signal);if(attempt)throw e}
    }
  }
  async function read(start,end){
      if(end-start>16*1024**2||start<0||end>size)throw Error(noDecode)
      const bytes=new Uint8Array(end-start)
      for(let at=Math.floor(start/PAGE)*PAGE;at<end;at+=PAGE){
        check(signal)
        if(!pages.has(at)){
          if(pages.size>=12)pages.delete(pages.keys().next().value)
          pages.set(at,page(at))
        }
        const part=await pages.get(at)
        bytes.set(part.subarray(Math.max(start-at,0),Math.min(PAGE,end-at)),Math.max(at-start,0))
      }
      return bytes
  }
  const source=new lib.StreamSource({getSize:()=>size,read,maxCacheSize:2*1024**2,dispose:()=>pages.clear()})
  return {source,size,all:async()=>(await read(0,size)).buffer}
}

// Older browsers can decode a short file with Web Audio. Never decode an
// hour-long file into a giant PCM buffer when WebCodecs is unavailable.
async function shortFile(bytes,duration,signal){
  if(duration>480||bytes.size>SMALL||typeof OfflineAudioContext==='undefined')throw Error(noDecode)
  const encoded=await bytes.all()
  check(signal)
  const ctx=new OfflineAudioContext(1,1,RATE)
  const decoded=await ctx.decodeAudioData(encoded)
  if(decoded.duration>480||decoded.numberOfChannels>8||Math.abs(decoded.duration-duration)>2)throw Error(noDecode)
  return {
    duration:round(decoded.duration),dispose(){},
    async read(start,end){
      check(signal)
      const offset=Math.round(start*RATE)
      const pcm=new Float32Array(Math.round((end-start)*RATE))
      for(let i=0;i<decoded.numberOfChannels;i++){
        const samples=decoded.getChannelData(i)
        for(let n=0;n<pcm.length&&n+offset<samples.length;n++)pcm[n]+=samples[n+offset]/decoded.numberOfChannels
      }
      return pcm
    }
  }
}

async function decoder({file,url,signal}){
  let lib
  try{lib=await import(BUNNY)}catch{throw Error('音频解码组件加载失败，请检查网络后重试。')}
  check(signal)
  const bytes=file?{source:new lib.BlobSource(file),size:file.size,all:()=>file.arrayBuffer()}:await remoteSource(lib,url,signal)
  const input=new lib.Input({formats:lib.ALL_FORMATS,source:bytes.source})
  try{
    const track=await input.getPrimaryAudioTrack()
    if(!track)throw Error(noDecode)
    const duration=round(await track.computeDuration())
    if(!Number.isFinite(duration)||duration<=0||duration>86400)throw Error(noDecode)
    if(typeof AudioDecoder==='undefined'||!(await track.canDecode())){
      const compatible=await shortFile(bytes,duration,signal)
      input.dispose()
      return compatible
    }
    const sink=new lib.AudioBufferSink(track)
    async function read(start,end){
      check(signal)
      const pcm=new Float32Array(Math.round((end-start)*RATE))
      let high=0
      for await(const {timestamp,buffer} of sink.buffers(start,end)){
        check(signal)
        const channels=buffer.numberOfChannels
        if(!channels||channels>8||buffer.sampleRate>192000)throw Error(noDecode)
        const offset=(timestamp-start)*RATE
        const first=Math.max(0,Math.round(offset))
        const last=Math.min(pcm.length,Math.round(offset+buffer.duration*RATE))
        if(last<=first)continue
        const step=buffer.sampleRate/RATE
        for(let ch=0;ch<channels;ch++){
          const samples=buffer.getChannelData(ch)
          // Average the contributing samples for each 16 kHz bin.
          for(let i=first;i<last;i++){
            const from=Math.max(0,Math.min(samples.length-1,Math.floor((i-offset)*step)))
            const to=Math.min(samples.length,Math.max(from+1,Math.floor((i-offset+1)*step)))
            let sum=0
            for(let j=from;j<to;j++)sum+=samples[j]
            pcm[i]+=sum/((to-from)*channels)
          }
        }
        high=last
      }
      if(!high||high+RATE*1.5<pcm.length)throw Error('音轨读取不完整，已暂停。可以从刚才的位置重试。')
      return pcm
    }
    return {read,duration,dispose:()=>input.dispose()}
  }catch(e){
    input.dispose();check(signal)
    throw Error(e.message===inaccessible?inaccessible:noDecode)
  }
}

function makeWorker(signal,status,quality){
  const w=new Worker(new URL('./speech-worker.js',import.meta.url),{type:'module'})
  const call=(data)=>new Promise((resolve,reject)=>{
    check(signal)
    const end=(value,err)=>{
      signal.removeEventListener('abort',cancel)
      clearTimeout(timer);w.onmessage=w.onerror=w.onmessageerror=null
      if(err)reject(err);else resolve(value)
    }
    const fail=()=>end(null,Error('语音模块没有响应。请检查网络和设备内存后重试。'))
    const cancel=()=>end(null,stop())
    const timer=setTimeout(fail,data.init?300000:180000)
    signal.addEventListener('abort',cancel,{once:true})
    w.onerror=w.onmessageerror=fail
    w.onmessage=({data:m})=>{
      if(m.status)status(m.status)
      else if(m.error)end(null,Error(m.error))
      else end(m.chunks)
    }
    w.postMessage(data,data.pcm?[data.pcm.buffer]:[])
  })
  return {init:()=>call({init:true,quality}),recognize:pcm=>call({pcm}),close:()=>w.terminate()}
}

// Work on the listener's current gap first. Every number in done is in seconds.
export function remainingWindows(duration,done=[]){
  const result=[]
  function append(start,end){
    while(end-start>0.001){
      const next=end-start<STEP+2?end:round(start+STEP)
      result.push([start,next]);start=next
    }
  }
  let position=0
  for(const pair of [...done].filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&p[1]>p[0]).sort((a,b)=>a[0]-b[0])){
    append(position,Math.min(round(pair[0]),duration))
    position=Math.max(position,round(pair[1]))
  }
  append(position,duration)
  return result
}

const clean=text=>String(text||'').replace(/<\|[^|]*\|>/g,'').replace(/\s+/g,' ').trim()
export function excerpts(chunks,start,end){
  const output=[]
  for(const {text,timestamp} of chunks){
    const line=clean(text)
    if(!line||/^(?:字幕|请不吝点赞|請不吝點贊|[.。…～!！\s]+$)/.test(line)||/(.{2,8})\1{4}/u.test(line))continue
    const at=round(Math.max(start,start+(Number(timestamp?.[0])||0)))
    const until=round(Math.min(end,start+(Number(timestamp?.[1])||end-start)))
    if(until-at<.05||output.at(-1)?.text===line)continue
    if(output.at(-1)?.time===at){output.at(-1).text+=' '+line;output.at(-1).end=Math.max(output.at(-1).end,until)}
    else output.push({time:at,end:until,text:line})
  }
  return output
}

export async function transcribe({url,file,quality='base',signal=new AbortController().signal,onStatus=()=>{},onSegment=()=>{},onProgress=()=>{},done=[],position=()=>0,duration}){
  check(signal)
  let media,worker
  try{
    onStatus('正在读取音轨')
    media=await decoder({file,url,signal})
    check(signal)
    duration=media.duration
    const pending=remainingWindows(duration,done)
    if(!pending.length)return
    worker=makeWorker(signal,onStatus,quality)
    onStatus('正在准备中文语音模型')
    await worker.init()
    while(pending.length){
      check(signal)
      const cur=position()
      const index=pending.findIndex(([a,b])=>cur>=a&&cur<b)
      const [start,end]=pending.splice(Math.max(index,0),1)[0]
      onStatus('正在转写 · '+Math.floor(start/60)+':'+String(Math.floor(start%60)).padStart(2,'0'))
      const pcm=await media.read(start,end)
      let active=false
      for(let i=0;i<pcm.length;i++)if(Math.abs(pcm[i])>.003){active=true;break}
      const chunks=active?await worker.recognize(pcm):[]
      check(signal)
      for(const piece of excerpts(chunks,start,end))await onSegment(piece)
      check(signal)
      await onProgress({start,end,duration})
    }
  }catch(e){
    check(signal);throw e
  }finally{
    worker?.close();media?.dispose()
  }
}
