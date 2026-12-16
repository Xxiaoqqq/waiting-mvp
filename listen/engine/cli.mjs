// Offline driver for an already timestamped transcript. No URL inputs or remote API.
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {blankWork,nextBatch,acceptBatch,visibleCards} from './lib/concepts.mjs'
const doc=JSON.parse(readFileSync(0,'utf8'))
if(!Array.isArray(doc.segments)||doc.segments.some(p=>!Number.isFinite(p?.time)||p.time<0||
   !Number.isFinite(p.end)||p.end<=p.time||typeof p.text!=='string'||p.text.length>1800)||
   new Set(doc.segments.map(p=>p.time)).size!==doc.segments.length)throw Error('Expected unique timestamps and short text segments')
if(!process.env.MODEL_DIR)throw Error('Set MODEL_DIR to an existing local MLX model directory')
const e={title:String(doc.title||''),id:'new-episode'}
const parts=doc.segments.map(({text,time,end,review})=>({text,time,end,review,auto:true})).sort((a,b)=>a.time-b.time)
const work=blankWork()
for(let task;(task=nextBatch(e,parts,work));){
 const run=spawnSync(process.env.PYTHON||'python3',['-B',fileURLToPath(new URL('./lib/concepts.py',import.meta.url))],{
   input:JSON.stringify(task.input),encoding:'utf8',timeout:150000
 })
 if(run.status!==0)throw Error('Local inference failed. Check MLX, MODEL_DIR and PYTHON.')
 acceptBatch(task,work,JSON.parse(run.stdout.trim().split('\n').at(-1)))
}
console.log(JSON.stringify(visibleCards(work,parts,e),null,2))
