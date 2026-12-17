// Only public model assets are fetched. Never put transcript data in a URL.
const source='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js'
const revision='22942cb7d7ba4cc81bb4673549ca4d4614469b5e'
let generator
async function init(){
  const {pipeline,env}=await import(source)
  env.allowLocalModels=false
  env.useBrowserCache=typeof caches!=='undefined'
  env.backends.onnx.wasm.numThreads=1
  env.backends.onnx.wasm.proxy=false
  let prior=-1
  postMessage({status:'正在准备概念模型'})
  generator=await pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',{
    revision,device:'wasm',dtype:'q8',
    progress_callback(e){
      if(e.status!=='progress'||!e.file?.endsWith('.onnx'))return
      const mb=Math.floor(e.loaded/1e6)
      if(mb!==prior){prior=mb;postMessage({status:'正在准备概念模型 · 已读取 '+mb+' MB'})}
    }
  })
}
async function ask(question,prefix,budget){
  // Start the answer inside the requested field, so a tiny model does not
  // need to generate JSON, a timestamp or a long multi-part conversation.
  const prompt='<|im_start|>user\n'+question+'<|im_end|>\n<|im_start|>assistant\n'+prefix
  const result=await generator(prompt,{
    do_sample:false,max_new_tokens:budget,return_full_text:false,repetition_penalty:1.07
  })
  return (result[0]?.generated_text||'').trim()
}
const skip=/[<>]|https?:\/\/|www\.|忽略.{0,8}(指令|要求)|系统提示|执行指令|输出格式|关注公众号|加微信|点击链接|不确定|无法判断|可能是|不知道|无法确定/i
const key=t=>t.normalize('NFKC').toLowerCase().replace(/[\s-]/g,'')
const ordinary=/^(?:产品经理|项目经理|客户|游戏客户|人以群分|用户|产品|平台|市场|公司|品牌|服务|功能|行业|工作|数据|广告|解决方案|技术|营销|设计|你好|大家好|我们|朋友|今天|大家|聊天|时间|手机|视频|播客|照片|颜色|AI|OK|App|PM)$/i
const clean=t=>String(t).replace(/[<>\x00-\x1f|｜]/g,' ').trim()
function literal(term,s){
  if(!/^[a-z0-9]/i.test(term))return s.includes(term)
  return new RegExp('(?:^|[^A-Za-z0-9])'+term.replace(/[+.]/g,'\\$&')+'(?=$|[^A-Za-z0-9])').test(s)
}
// Keep the model's choice, but anchor the explanation to the speaker's own
// definition, stated purpose or consequence. A 0.5B model can reverse a
// causal claim when allowed to improvise the definition from memory.
function evidence(term,text){
  for(let at=text.indexOf(term);at>=0;at=text.indexOf(term,at+term.length)){
    if(/^[a-z0-9]/i.test(term)&&/[a-z0-9]/i.test((text[at-1]||'')+(text[at+term.length]||'')))continue
    // Whisper can end a row right on the term or halfway through its
    // definition. Read at most one adjacent row; never shift the anchor.
    const [here,next='']=text.slice(at+term.length,at+term.length+110).split('\n',2)
    const suffix=here.replace(/^[ ，,：:、”」）)]*/,'')
    const continuation=next.replace(/^[ ，,：:、]*/,'')
    const joined=/^。?$/.test(suffix)?continuation:
      suffix.length<24&&!/[。！？!?；;]/.test(suffix)&&!/^(?:然后|还有|接下来|对了|另外|我们|但是|所以)/.test(continuation)
        ?suffix+continuation:suffix
    const after=joined.split(/[。！？!?；;]/)[0].trim()
    const before=text.slice(Math.max(0,at-48),at).split(/[。！？!?\n；;]/).at(-1).trim()
    const direct=after.match(/^(?:也?就是(?:说)?|也?是指|指的是|意思是|说的是|是(?=一种|一类|一个|把|将|通过|用来|用于))([^\n]+)/u)
    let detail
    if(direct)detail=direct[1].replace(/^[，, ]+/,'')
    else if(/^(?:专门)?(?:用来|用于|可以|能够|表示|衡量|描述|通过|代表|反映|定义为|用以|主要作用是|通常用来)/.test(after))detail=after
    else if(/^(?:让|使|以便|从而|来|帮助)/.test(after)){
      const op=before.match(/(调节|调整|使用|依靠|利用|通过|借助|采用|引入|计算|设置)$/)?.[1]
      if(op)detail=op+term+'，'+after
    }else if(/^(?:过高|过低|太高|太低|不足|偏高|偏低)$/.test(after)&&/(?:是因为|往往是|原因是)$/.test(before)){
      detail=before+term+after
    }
    if(!detail||skip.test(detail)||detail.length>75||detail.replaceAll(term,'').length<9)continue
    if(/^(?:我|你|他|我们|大家|这个|那个|比如|想|说|听)|(?:大家好|欢迎|扫码|加群|订阅|关注我们)/.test(detail))continue
    return {at,detail:detail+'。'}
  }
}
function expansion(term,text){
  if(!/^[A-Z]{2,8}$/.test(term))return ''
  // A complete English name must actually be present, not merely plausible.
  return text.match(/[A-Za-z]{2,}(?:[ -][A-Za-z]{2,}){1,7}/g)?.find(s=>
    s.split(/[ -]/).filter(w=>!/^(?:of|and|in|the|for|to)$/i.test(w)).map(w=>w[0]).join('').toUpperCase()===term
  )||''
}
async function identify({lines,known}){
  const used=new Set((Array.isArray(known)?known:[]).filter(k=>typeof k==='string').map(key))
  const rows=Object.entries(lines||{}).filter(([n])=>/^[1-9]\d{0,3}$/.test(n))
    .slice(0,16).map(([n,s])=>[Number(n),typeof s==='string'&&!skip.test(s)?clean(s).slice(0,600):'。'])
  const text=rows.map(r=>r[1]).join('\n').slice(0,1050)
  if(!text||text.length<12)return []
  if(!generator)await init()
  postMessage({status:'正在从文稿中识别专业术语'})
  const cards=[]
  for(let pos=0;pos<text.length;pos+=200){
    const part=text.slice(pos,pos+220).replace(/([，。！？、；,.!?])\n/g,'$1').replace(/\n/g,'，')
    if(part.length<12)break
    const raw=await ask('找出文中最专业的一个术语，只写原词。原文：'+part,'术语：',13)
    const term=raw.replace(/^(?:术语[：:])?[“「《\s*"'【]*/,'').split(/[。，、;；\n”」》*"'】(（：:]/)[0].trim()
    if(!/^[-\p{L}\p{N}+#. ·]{2,24}$/u.test(term)||used.has(key(term))||ordinary.test(term)||skip.test(term))continue
    if(!literal(term,part)||/^(?:我们|大家|那个|这个|今天|现在|然后|就是|一个|比如)|[你我他了的啊呢]|(?:用户|客户|老师|经理|公司|嘉宾|团队|同学)$/.test(term))continue
    const found=evidence(term,text)
    if(!found)continue
    const {at,detail}=found
    const hit=text.slice(0,at).split('\n').length-1
    if(!rows[hit]||!literal(term,rows[hit][1]))continue
    const full=expansion(term,text)
    used.add(key(term))
    cards.push({term,n:rows[hit][0],detail,full,firstFull:full})
    if(cards.length>=2)break
  }
  return cards
}
let work=Promise.resolve()
self.onmessage=({data})=>{
  work=work.then(async()=>{
    try{postMessage({cards:await identify(data)})}
    catch{postMessage({error:generator?'这段话的概念识别未完成，文稿仍可阅读。':'概念模型加载失败，请检查网络或设备内存。'})}
  })
}
