// Local reading aids. These never enter documents(), heard ranges or the JD evidence pool.
import {createHash} from 'node:crypto'
import {literal,suggestions,blocked} from '../app/archive.js'
import {isExplanation} from '../app/reading.js'

const key=t=>t.normalize('NFKC').toLowerCase().replace(/[\s‐‑–—-]/g,'')
const generic=/^(?:语言|产品经理|产品设计|用户研究|用户体验|产品运营|开发者|程序员|公司|团队|客户|市场|业务|平台|项目|功能|应用|技术|任务|工具|数据|需求|行业|品牌|设计|研究|产品|效果|场景|方法|测试|成本|结果|问题|信息|系统|产品经理人|工作方式|工作流程|解决方案|APP|ok|hello|yes|no|and|the|of|to|for|from|you|it|in|is|as|this|we|aigc产品)$/i
const unsafe=/[<>\x00-\x1f]|https?:|www\.|忽略.{0,8}(指令|要求)|执行指令|系统提示|关注公众号|加微信|点击链接|输出格式|无法判断|不确定|可能是|未明确|材料不足/i
// ASR sometimes outputs a stock like/subscribe message followed by garbled titles.
// Exclude that whole row from concept generation, but leave the transcript intact.
const promo=/请不吝点赞|点赞.{0,8}订阅.{0,8}(?:转发|打赏)|扫码.{0,10}(?:加群|关注)|关注.{0,4}公众号.{0,6}回复/
const usable=p=>!p.review&&p.text?.trim()&&!promo.test(p.text)&&Number.isFinite(p.time)&&p.time>=0
// Hash content as well as time: a corrected transcript must invalidate the old card.
const stamp=p=>createHash('sha256').update(JSON.stringify([p.time,p.text])).digest('hex').slice(0,24)
export const blankWork=()=>({done:{},cards:[]})

// Long compounds in a noisy one-off mention are often two phrases fused by ASR.
// Publisher spelling may corroborate a mention, never create one or supply an anchor.
function supported(term,detail,p,parts,e){
 const re=literal(term)
 // Reject product versions, generic audience labels and colloquialisms even on cached cards.
 if(generic.test(term)||blocked.test(key(term))||/^(?:人以群分|激发态|[\u3400-\u9fff]{1,6}(?:客户|人群|团队|同学|朋友|老师|经理|岗位))$/.test(term))return false
 if(/^[a-z][a-z. -]*\d+(?:\.\d+)+(?:[a-z\d-]*)$/i.test(term))return false
 if(p.auto&&/^[A-Za-z]+[\w.-]*\d[\w.-]*$/.test(term)&&!re.test(e?.title||'')&&
    !parts.some(q=>q!==p&&usable(q)&&re.test(q.text)))return false
 const claim=detail.match(/无需|完全不|绝对|永远|一定能|必然|大幅|显著|彻底/)
 if(claim&&!p.text.includes(claim[0]))return false
 if(!p.auto||!/^\p{Script=Han}{5,}$/u.test(term))return true
 if([e?.title,e?.description,...(e?.chapters||[]).map(c=>c.title)].some(s=>s&&re.test(s)))return true
 if(parts.some(other=>other!==p&&usable(other)&&re.test(other.text)))return true
 const tail=p.text.slice(p.text.indexOf(term)+term.length)
 return tail.includes(term)||/^[，,：: ]*(?:也就是|就是|指的是|是指|是一种|用来|用于|意味着)/.test(tail)
}
export function visibleCards(work,parts,e){
 if(!work?.cards?.length)return []
 const byTime=new Map(parts.filter(usable).map(p=>[p.time,p]))
 return work.cards.flatMap(({hash,time,term,detail,fullName,inferred})=>{
   const p=byTime.get(time)
   if(!p||hash!==stamp(p)||!supported(term,detail,p,parts,e))return []
   const at=literal(term).exec(p.text)?.index
   if(at==null)return []
   const exampleTime=p.offsets?.findLast(([k])=>k<=at)?.[1]??time
   return [{term,detail,fullName,inferred,time,exampleTime}]
 })
}
export function nextBatch(e,parts,work){
 const rows=parts.filter(usable)
 const i=rows.findIndex(p=>work.done[p.time]!==stamp(p))
 if(i<0)return
 // Carry the prior utterance for definitions that straddle consecutive ASR windows.
 const selected=i&&rows[i].time-rows[i-1].end<4?[rows[i-1]]:[]
 const pending=[]
 let length=0
 for(const p of rows.slice(i)){
   if(pending.length&&(selected.length>=14||length+p.text.length>950||p.time-selected.at(-1).end>12))break
   if(work.done[p.time]===stamp(p))break
   selected.push(p);pending.push(p);length+=p.text.length
 }
 const known=suggestions(e,selected).flatMap(c=>[c.term,...c.aliases])
 for(const c of visibleCards(work,parts,e))if(selected.some(p=>literal(c.term).test(p.text)))known.push(c.term)
 const lines=Object.fromEntries(selected.map((p,j)=>[j+1,p.text]))
 return {selected,pending,parts,e,input:{title:e.title.slice(0,130),known:[...new Set(known)],lines}}
}
function validExpansion(term,full,first,context){
 if(typeof full!=='string'||!/^[a-z][\p{Script=Latin} -]{4,90}$/iu.test(full))return
 const words=full.trim().split(/[ -]+/)
 if(words.length<2||words.some(w=>!w))return
 if(!literal(full).test(context)&&(!/^[A-Z]{2,8}$/.test(term)||typeof first!=='string'||key(first)!==key(full)))return
 const initials=ws=>ws.map(w=>w[0]).join('').toLowerCase()
 if([initials(words),initials(words.filter(w=>!/^(?:of|the|and|for|in|to)$/i.test(w)))].includes(key(term)))return full
}
export function acceptBatch(batch,work,result){
 if(!Array.isArray(result?.cards))throw Error('没有读到概念列表')
 const current=new Map(batch.pending.map(p=>[p.time,stamp(p)]))
 work.cards=work.cards.filter(c=>!current.has(c.time)||current.get(c.time)===c.hash)
 const used=new Set([...batch.input.known,...work.cards.flatMap(c=>[c.term,c.fullName].filter(Boolean))].map(key))
 const context=batch.selected.map(p=>p.text).join('\n')
 const additions=[]
 for(const c of result.cards.slice(0,5)){
   if(typeof c?.term!=='string'||typeof c?.detail!=='string')continue
   const term=c.term.trim(),detail=c.detail.trim(),k=key(term)
   if(k.length<2||term.length>42||!/[a-z\p{Script=Han}]/iu.test(term)||!/^[-\p{L}\p{N}+#. ·/]+$/u.test(term)
      ||unsafe.test(term+detail)||blocked.test(k)||generic.test(k)||used.has(k)
      ||detail.length<10||detail.length>95||!isExplanation(term,detail)
      ||!/[\u3400-\u9fff]/.test(detail)||/^(?:所谓|就是|我们|他们|这个|那个|什么是|这就是)/.test(term))continue
   if(/[\u3400-\u9fff](?:与|或|以及|和)[\u3400-\u9fff]/.test(term)||
      /^(?:[一二三四五六七八九十0-9]+维打分|第.+篇|.+(?:涨幅|涨了|压到))$/.test(term)||
      /(?:\d+(?:\.\d+)?%|拿下|超过了|再涨|升至|提升了?\d|实验结果|每秒\d|号称)/.test(detail))continue
   const re=literal(term)
   const hits=batch.selected.filter(p=>re.test(p.text))
   if(!hits.length)continue
   const preferred=batch.selected[Number(c.n)-1]
   // Use the host's time and source text, never a model-provided URL or timestamp.
   const p=hits.includes(preferred)?preferred:hits[0]
   if(!supported(term,detail,p,batch.parts,batch.e))continue
   const fullName=validExpansion(term,c.full,c.firstFull,context)
   const inferred=!!fullName&&!literal(fullName).test(context)
   // Avoid treating product names and isolated ASR spellings as technical concepts.
   if(/^(?:\d+倍|\d+维)/.test(term)||(/^[A-Z0-9-]+$/.test(term)&&/\d/.test(term)&&!re.test(batch.input.title)&&hits.length===1))continue
   if(/^[A-Za-z]/.test(term)&&!fullName&&hits.some(h=>{
     const i=re.exec(h.text).index
     return /(?:产品|公司|品牌)(?:叫做?|是)\s*$/.test(h.text.slice(0,i))||
       /^\s*(?:这个|这个新的|这家|这款)(?:产品|公司|品牌)/.test(h.text.slice(i+term.length))
   }))continue
   if(/^(?:[A-Z\d-]{2,12}|[A-Z][a-z]{2,})$/.test(term)&&!fullName&&
      !re.test(batch.input.title)&&[...context.matchAll(new RegExp(re.source,'gi'))].length<2){
     const i=re.exec(p.text).index
     if(!/(?:全称|也称|缩写|指的是|简称|也就是|是一种|是指|是用来|用来|用于)/.test(
        p.text.slice(Math.max(0,i-6),i+term.length+6)))continue
   }
   if((detail.match(/\d+(?:\.\d+)?%?/g)||[]).some(n=>!context.includes(n)))continue
   if((detail.match(/[A-Za-z]{2,}/g)||[]).some(w=>!literal(w).test(context)))continue
   additions.push({term,detail,fullName,inferred,time:p.time,hash:stamp(p)})
   used.add(k)
   if(fullName)used.add(key(fullName))
 }
 work.cards.push(...additions)
 for(const p of batch.pending)work.done[p.time]=stamp(p)
 return additions
}

// One interruptible, resumable queue shared by whole episodes and short extracts.
// Saving completed paragraph hashes (even for empty results) keeps reopening cheap.
export function conceptQueue({profile,episode,canAnalyze,run,store,busy}){
 const waiting=new Set(),failures=new Map()
 let running,timer,revision=0
 const parts=id=>profile().clips[id]||[]
 const work=id=>profile().conceptWork[id]
 const ready=id=>profile().autoConcepts&&episode(id)&&parts(id).length&&!episode(id).library
 const schedule=(ms=800)=>{
   if(timer||!waiting.size||running)return
   timer=setTimeout(()=>{timer=null;pump()},ms)
   timer.unref?.()
 }
 function enqueue(id){
   if(!ready(id))return
   const saved=work(id)||blankWork()
   if(!nextBatch(episode(id),parts(id),saved))return
   if(!work(id)){profile().conceptWork[id]=saved;store()}
   if(!waiting.has(id)&&running?.id!==id)failures.delete(id)
   waiting.add(id)
   schedule()
 }
 function interrupt(){
   running?.controller.abort()
 }
 function stop(){
   interrupt();waiting.clear();failures.clear()
   clearTimeout(timer);timer=null;revision++
 }
 async function pump(){
   if(running||!waiting.size)return
   if(busy())return schedule(2200)
   if(!canAnalyze())return schedule(30000)
   const id=[...waiting].find(key=>(failures.get(key)?.until||0)<=Date.now())
   if(!id)return schedule(3000)
   if(!ready(id)){waiting.delete(id);return schedule()}
   const saved=work(id),batch=nextBatch(episode(id),parts(id),saved)
   if(!batch){waiting.delete(id);return schedule()}
   const controller=new AbortController(),signal=controller.signal
   running={id,controller}
   try{
     const output=await run('concepts',batch.input,()=>{},150000,signal)
     if(signal.aborted||work(id)!==saved)return
     const next={done:{...saved.done},cards:[...saved.cards]}
     const added=acceptBatch(batch,next,output)
     profile().conceptWork[id]=next
     try{store()}catch(err){profile().conceptWork[id]=saved;throw err}
     if(added.length||next.cards.length!==saved.cards.length)revision++
     failures.delete(id)
     waiting.delete(id)
     if(nextBatch(episode(id),parts(id),next))waiting.add(id)
   }catch{
     if(!signal.aborted){
       const count=(failures.get(id)?.count||0)+1
       failures.set(id,{count,until:Date.now()+count*15000})
       if(count>=3)waiting.delete(id)
     }
   }finally{
     running=null;schedule(1200)
   }
 }
 function snapshot(){
   const items={}
   for(const [id,w] of Object.entries(profile().conceptWork)){
     const cards=visibleCards(w,parts(id),episode(id))
     if(cards.length)items[id]=cards
   }
   return {revision,items}
 }
 function resume(includeExisting=false){
   for(const id of Object.keys(includeExisting?profile().clips:profile().conceptWork))enqueue(id)
 }
 return {enqueue,interrupt,stop,resume,snapshot,status:()=>({
   revision,active:running?.id||'',waiting:[...waiting],errors:[...failures.keys()]
 })}
}
