// The worker only downloads the public recognizer. Audio stays in WASM memory.
const source='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js'
const baseRevision='27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c'
let recognizer, simplify=text=>text
async function init(quality){
  const small=quality==='small'
  const revision=small?'36050c46d777d46dc4b5f43f6d90574fc38f8732':baseRevision
  const {pipeline,env}=await import(source)
  // Whisper may change scripts across consecutive windows. Keep term matching
  // consistent without ever asking an external service to convert the text.
  import('https://cdn.jsdelivr.net/npm/opencc-js@1.0.5/dist/esm/t2cn.js')
    .then(({Converter})=>{simplify=Converter({from:'tw',to:'cn'})})
    .catch(()=>{})
  env.allowLocalModels=false
  env.useBrowserCache=typeof caches!=='undefined'
  env.backends.onnx.wasm.numThreads=1
  env.backends.onnx.wasm.proxy=false
  const progress=new Map()
  let prev=-1
  recognizer=await pipeline('automatic-speech-recognition',small?'onnx-community/whisper-small':'onnx-community/whisper-base',{
    revision,device:'wasm',dtype:'q8',
    progress_callback(evt){
      if(evt.status!=='progress'||!evt.file.endsWith('.onnx'))return
      progress.set(evt.file,Number(evt.loaded)||0)
      const mb=Math.floor([...progress.values()].reduce((a,b)=>a+b,0)/1e6)
      if(mb!==prev){prev=mb;postMessage({status:'正在准备语音模型 · 已读取 '+mb+' MB'})}
    }
  })
}
self.onmessage=async({data})=>{
  try{
    if(data.init){await init(data.quality);postMessage({ready:true});return}
    const out=await recognizer(data.pcm,{
      language:'zh',task:'transcribe',return_timestamps:true,
      do_sample:false,num_beams:1,max_new_tokens:197,
      no_repeat_ngram_size:5
    })
    const chunks=out.chunks?.length?out.chunks:[{text:out.text,timestamp:[0,null]}]
    postMessage({chunks:chunks.map(c=>({...c,text:simplify(c.text||'')}))})
  }catch{
    postMessage({error:data.init
      ?'语音模型加载失败。检查网络和设备内存后重试。'
      :'这段语音处理失败，已保留之前的进度。'})
  }
}
