// A keyword is an index into the user's actual text, never evidence on its own.
const fold=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'')
const escaped=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
export function literal(word){
 const w=fold(word)==='autorl'?'Auto RL':word.trim()
 const prefix=/^[a-z0-9]/i.test(w)?'(?<![a-z0-9])':''
 const postfix=/[a-z0-9]$/i.test(w)?'(?![a-z0-9])':''
 return new RegExp(prefix+escaped(w).replace(/\s+/g,'\\s*')+postfix,'i')
}
// Inline help is reserved for concepts with an explanation, never high-frequency words.
const definitions=[
 ['RSI','递归自我改进','系统参与改进自身，改进后的版本再继续改进下一版。'],
 ['SFT','监督微调','给模型看一组输入和理想回答，让它学会在类似情况下怎样回答。'],
 ['RL','强化学习','让模型尝试不同做法，再根据反馈调整，逐渐学会哪些选择更有效。'],
 ['RLHF','基于人类反馈的强化学习','用人对不同答案的偏好来引导训练，让模型更常给出人们认可的回答。'],
 ['RAG','检索增强生成','先找到相关资料，再让模型参考这些资料作答。'],
 ['Agent','智能体','围绕一个目标，自己决定下一步做什么、调用哪些工具，并根据结果继续行动。'],
 ['Judge','评判模型','让一个模型按标准给另一个模型的结果打分。它也可能误判，所以还要用人核对过的样本来检验它。'],
 ['trace','执行轨迹','一次任务中，智能体依次做了什么、调用了什么工具、每一步返回了什么。失败时可以沿着它定位出错的一步。'],
 ['bad case','失败案例','一条结果没达到预期的真实样本。复盘时可以把预期和实际结果逐步对照，找到偏差从哪里开始。'],
 ['幻觉','模型幻觉','模型说得很肯定，但内容可能没有依据，甚至与事实相反。'],
 ['Token','词元','模型每次读写的文字单位。它可能是一个字、一个词，也可能只是单词的一部分。'],
 ['FDE','前线部署工程师','进到客户现场，和使用者一起梳理真实流程、数据和验收要求，并把产品部署到工作中。'],
 ['ROI','投资回报率','衡量投入带来了多少回报。比如引入 AI 后，节省的工时能否抵得上开发和使用成本。'],
 ['API','应用程序接口','两套程序约定好怎样发请求、拿结果。例如，一个应用通过接口把文字交给模型，再接收回答。'],
 ['IDE','集成开发环境','把写代码、运行和排查错误放在一起的开发工具。'],
 ['后训练','','基础模型训练好之后，继续用示例或反馈调整它，让它更适合具体任务。'],
 ['蒸馏','模型蒸馏','用一个较强模型的输出教另一个模型，让后者也能学到其中的做法。'],
 ['合成数据','','通过程序或模型生成的训练样本。质量取决于这些样本能否反映实际问题。'],
 ['微调','','在已有模型上再训练一段，让它更适应某类任务。'],
 ['Claude Code','编程助手','可以在终端里读项目文件、改代码和运行检查。这里谈的是把它接到开发过程中。'],
 ['ARR','年度经常性收入','把订阅等可持续重复的收入折算到一年，用来观察业务规模。'],
 ['OPC','一人公司','由一个人主导业务，借助工具或外部协作完成原本需要团队分工的事情。'],
 ['AutoRL','自动化强化学习','把训练、评估和调整的步骤自动串起来，减少每一轮手动调试的工作。'],
 ['RL as a Service','强化学习服务','把训练环境、算力和工具作为服务提供，让团队可以直接提交任务来训练模型。'],
 ['MBTI','迈尔斯–布里格斯类型指标','用四组偏好描述一个人的性格倾向，常用四个字母记录结果。'],
 ['URL','统一资源定位符','网络上一个资源的地址。例如应用可以把请求发给某个模型服务的地址。'],
 ['PMF','产品与市场匹配','产品解决了一群人的真实问题，他们愿意持续使用或付费。'],
 ['SaaS','软件即服务','服务商在线运行和维护软件，客户通过网络使用，通常按订阅或用量付费。'],
 ['PRD','产品需求文档','把谁遇到了什么问题、产品要做什么、怎样算做对写清楚，方便团队一起开发和验收。'],
 ['DAU','日活跃用户数','一天里完成过指定活跃行为的用户数。同一人当天来了多次也只算一次。'],
 ['VC','风险投资','投资人拿资金换取创业公司的股权，承担早期风险，期待公司成长带来回报。'],
 ['OPF','一人基金','这期嘉宾设想，一个人借助 AI 做研究、制定和执行策略。这里讲的是一种设想。'],
 ['PIT','时点数据','回测时只能用当时已经公布的信息。把后来修订的数字拿来做过去的判断，就等于提前看了答案。'],
 ['LoRA','低秩适配','保留原模型的参数，只训练一小组额外的参数，让模型适应新任务。'],
 ['QLoRA','量化低秩适配','先把原模型压到更低精度，再训练少量新增参数，这样微调时更省显存。'],
 ['GRPO','组相对策略优化','让模型对同一道题试答多次，比较这组回答的得分，再让模型更倾向于得分高的做法。'],
 ['OPD','在策略蒸馏','学生模型先自己作答，老师模型沿着它实际走过的步骤给反馈，让它从自己的错误中学习。'],
 ['SOTA','当前最佳水平','某项任务在特定评测条件下已知的最好表现。换一套题，领先的模型可能就变了。'],
 ['GAN','生成对抗网络','一个模型负责生成样本，另一个负责辨别真假。两者在对抗中一起改进。'],
 ['AGI','通用人工智能','设想中可以跨领域学习并解决多种任务的人工智能。'],
 ['ASI','人工超级智能','设想中在广泛的认知任务上都能超过人类水平的人工智能。'],
 ['GUI','图形用户界面','人通过界面上的按钮、图标和菜单操作软件。GUI Agent 也可以看着界面完成点击和输入。'],
 ['DP','数据并行','让多块计算卡各用同一个模型处理不同批次的数据，再汇总训练结果。'],
 ['TP','张量并行','把模型一层里的大矩阵分到多块计算卡上，让它们分工完成同一次运算。'],
 ['PCB','印制电路板','板上的导电线路把电子元件连接起来。这里谈的是生产工艺和质量检查。'],
 ['EDA','电子设计自动化','用软件辅助设计和检查芯片或电路板，比如自动布线、发现连接错误。'],
 ['PQ','过程与质量','嘉宾在这里指生产线上各环节的过程与质量控制，最后汇总成一份报告。'],
 ['SQL','结构化查询语言','用来查询和处理数据库里的数据，例如按渠道统计每天新增的用户。'],
 ['AIGC','人工智能生成内容','用模型生成的文字、图片、声音或视频等内容。'],
 ['LLM','大语言模型','在大量文本等数据上训练的模型，可以理解和生成语言。'],
 ['MCP','模型上下文协议','让 AI 应用用同一种方式接入外部工具和数据，例如读取授权的文档。'],
 ['GTM','市场进入策略','决定先服务哪一群人、通过什么渠道找到他们，以及如何定价和销售。'],
 ['Reward Model','奖励模型','给一次回答或操作打分，把什么算做好变成模型训练时能用的反馈。']
]
// Default explanations for recurring concepts. Prefer the speaker's own
// example when a passage for this episode has been checked below.
const technicalTerms=[
 ['Quota','使用配额','在一段时间内允许使用的资源量或服务次数。计量单位取决于服务商的约定。'],
 ['AI Lab','人工智能实验室','研发模型和训练方法的团队。在节目里也常用来指专门做模型研究的公司。'],
 ['Proxy','代理','请求先经过一个中间服务，再交给目标服务。这个中间环节可以记录请求、分配任务或执行检查。'],
 ['冷启动','','产品刚开始没有足够的使用记录或样本，需要先想办法获得第一批可用的反馈。'],
 ['误报率','','实际没问题的样本里，被系统错误报警的占比。比如质检把合格品判成了不合格。'],
 ['判别器','','用来判断输入是否满足某个条件的模型。例如从一批训练数据里筛出符合标准的样本。'],
 ['B 端','面向企业','服务对象是企业或机构。要关心谁采购、谁使用、谁来判断项目是否有效。'],
 ['C 端','面向个人','服务对象是个人消费者。比如一款让普通听众边听播客边查概念的应用。'],
 ['Agent Serving','智能体服务','把智能体部署成可供应用持续调用的服务，包括接收任务、运行工具并返回结果。'],
 ['Harness','模型外的执行框架','包在模型外的一套工具和规则，决定模型能看到什么、能调用什么，以及出错后怎么处理。'],
 ['Harness Engineering','智能体运行环境设计','给智能体准备工具、上下文和检查机制，让它能自己执行任务，也能发现错误。'],
 ['Worker Model','执行模型','负责具体子任务的模型。比如主模型负责规划，执行模型负责处理其中一步。'],
 ['Base Model','基础模型','作为后续训练或适配起点的模型。它原本擅长什么，会影响还要补多少数据和训练。'],
 ['Reward Agent','奖励智能体','负责检查执行过程或结果，按任务标准给出反馈，供下一轮训练使用。'],
 ['Reward Signal','奖励信号','训练时告诉模型这次尝试表现如何的反馈，比如任务有没有完成。'],
 ['Reward Function','奖励函数','把评价标准变成分数的规则。例如既奖励答对，又对过高的成本扣分。'],
 ['Rollout','跑一次任务','让模型按当前的做法从头试一遍，记录它采取的动作、得到的反馈和最终结果。'],
 ['Advantage','优势值','这一步之后的回报，比在同样情况下通常能得到的回报高多少。它帮助模型判断哪些动作值得多做。'],
 ['Baseline','比较基准','改动之前先确定一个参照结果。对同一批任务做前后比较，才能知道新方法有没有进步。'],
 ['Benchmark','基准评测','用同一套任务和评分标准比较不同模型。分数高，也要看测试题和用户真正做的事像不像。'],
 ['TAU-bench','智能体交互评测','模拟用户与智能体来回沟通，检查它能否遵守业务规则、使用工具并把事情办成。'],
 ['Infra','基础设施','支撑模型训练和运行的底层设施，例如计算资源、存储、调度和部署服务。'],
 ['Serving','推理服务','让训练好的模型能持续接收请求、安排计算并把结果交给应用。'],
 ['Serverless','无服务器计算','服务商负责管理和分配服务器，开发者提交任务或代码，按需使用计算资源。'],
 ['Context','上下文','模型这一次回答时能看到的材料，例如任务说明、对话历史和工具刚返回的结果。'],
 ['Memory','智能体记忆','把过去的关键信息存起来，下次需要时再取出来。例如记住用户上次选过的播客风格。'],
 ['Workflow','工作流','把一项任务拆成有先后关系的步骤。例如先转写，再找概念，最后把解释对应到原音。'],
 ['Pipeline','处理流程','让上一步的输出成为下一步的输入。比如把录音依次交给转写、分段和检索。'],
 ['Skill','可复用技能','把一类任务的做法、工具和例子整理成一份可重复调用的说明，让智能体按需使用。'],
 ['Prompt','提示词','交给模型的指令和材料，告诉它要做什么、遵守哪些限制、结果怎样呈现。'],
 ['Prompt Engineer','提示词工程师','负责设计和测试模型指令，检查不同输入下，模型能否稳定完成任务。'],
 ['Inference','模型推理','让训练好的模型处理新输入并给出结果。例如根据一句提问生成回答。'],
 ['AI Native','以 AI 能力为起点','设计产品或工作方式时，先考虑模型能承担哪些步骤，再安排人要判断和检查什么。'],
 ['Vibe Coding','用自然语言做开发','用日常语言描述想法，让 AI 写代码，运行后再根据实际效果继续调整。'],
 ['Coding Agent','编程智能体','能读项目、修改代码并运行检查的智能体，可以根据执行结果继续修正。'],
 ['Local AI','本地 AI','让模型在自己的设备上运行。能否流畅使用，取决于模型大小、内存和算力。'],
 ['Hugging Face','模型与数据平台','开发者在这里分享模型、数据集和演示，也可以下载模型在自己的设备上运行。'],
 ['Scaling','规模扩展','把已有做法扩展到更大的规模。要看增加数据、算力或客户后，效果与成本分别怎样变化。'],
 ['Reasoning','模型推理过程','模型把问题拆开并分步求解的过程。例如先列出约束，再逐一检查候选答案。'],
 ['Masking','遮蔽处理','按规则遮住一部分信息。例如先处理敏感字段，再把剩余内容交给其他模型。'],
 ['Teacher Model','教师模型','在蒸馏中提供示范或反馈的模型，帮助另一个模型学会相应能力。'],
 ['On-policy','同策略','用模型按当前策略自己产生的尝试来学习。拿蒸馏来说，老师会看到学生自己在哪一步走偏。'],
 ['Off-policy','异策略','用其他策略产生的样本来学习，例如用另一个模型预先生成的示范训练学生模型。'],
 ['Transformer','注意力架构','让模型根据上下文判断哪些信息彼此相关，很多语言模型都采用这类结构。'],
 ['MLP','多层感知机','把多层计算连接起来，让模型学会从输入特征到输出结果的关系。'],
 ['GPU','图形处理器','擅长同时做大量相似计算，常用于训练模型和运行推理。'],
 ['CPU','中央处理器','计算机执行通用指令和调度任务的核心部件，通常也负责给其他处理器分配工作。'],
 ['RAM','随机存取存储器','程序运行时暂存数据的内存。模型和上下文能否装进设备，常受可用内存限制。'],
 ['GPT','生成式预训练 Transformer','先用大量数据预训练，再根据已有的上下文逐步生成内容的一类模型。'],
 ['JSON','数据交换格式','用字段和值组织数据，方便不同程序读取。例如一段文稿可以有时间、说话人和正文三个字段。'],
 ['SDK','软件开发工具包','服务商把常用代码、工具和示例打包，开发者可以更快地把服务接到产品里。'],
 ['OCR','光学字符识别','把截图或扫描件上的文字识别成能复制、搜索和编辑的文本。'],
 ['ASR','自动语音识别','把说话声转换成文字。播客的自动转写就是一个例子，专名和同音词仍可能听错。'],
 ['TTS','语音合成','把书面文字转换成可播放的人声，例如把一篇文章读出来。'],
 ['RLVR','用可验证奖励做强化学习','用能自动核验的结果提供反馈，例如一道数学题最后有没有算对。'],
 ['DPO','直接偏好优化','用同一个问题的两个回答和人们的偏好，直接训练模型更倾向于被选中的回答。'],
 ['MoE','混合专家模型','模型内部有多个擅长不同处理方式的模块，每次只选择其中一部分参与计算。'],
 ['Agent 蜂群','','多个智能体分工协作。一个拆任务，其他分别执行，再把各自的结果汇总。'],
 ['长程任务','','需要经过很多次判断、工具调用和反馈才能完成的任务。前面一步出错，可能影响后面所有步骤。'],
 ['端侧','','在用户自己的手机或电脑上进行计算。比如简单问题由本机的小模型直接回答。'],
 ['端到端','','从原始输入一路处理到最终结果。例如直接衡量整个任务办没办成，包括所有中间步骤。'],
 ['路由系统','','决定一条请求交给谁处理。例如简单问题留给小模型，困难问题再交给更大的模型。'],
 ['泛化','','模型在训练时没见过的新情况里，也能用上已经学会的做法。'],
 ['预训练','','先让模型从大量数据里学到通用能力，再针对具体需求继续训练。'],
 ['算力','','计算设备能完成多少运算。做模型训练时，它会影响训练速度和成本。'],
 ['显存','','计算卡用来存放模型参数和中间结果的内存。空间不够，模型就可能跑不起来。'],
 ['过拟合','','在练过的题上表现很好，一换新题就容易出错。训练效果不能只看原来的样本。'],
 ['量化','降低计算精度','用更少的位数表示模型参数，减少内存占用，有时会损失一点精度。'],
 ['推理成本','','让训练好的模型完成一次请求要花的资源，和模型大小、输入输出长度等有关。'],
 ['不可能三角','','这里说的是成本、速度和隐私。三项很难同时做到最好，产品需要取舍。'],
 ['数据回流','','把使用中产生的结果与反馈带回评测或训练流程，用来发现问题、验证改动。'],
 ['回测','','用过去的数据重放一种策略，看看按当时已有的信息行动，会得到什么结果。'],
 ['数据对齐','','让不同来源的数据对应到同一个对象、时点和统计口径，避免把不同时刻的信息混在一起。'],
 ['召回率','','所有应该找到的结果里，实际找回了多少。例如有十段相关原音，搜回八段，召回率就是八成。'],
 ['准确率','','所有被检查的样本中，结果正确的比例。要先约定什么算正确，再看这个比例。']
]
// Display and search metadata only. Never insert expansions into the transcript.
const fullNames={
 MBTI:'Myers-Briggs Type Indicator',URL:'Uniform Resource Locator','AI Lab':'Artificial Intelligence Laboratory',
 CPU:'Central Processing Unit',GPU:'Graphics Processing Unit',RAM:'Random Access Memory',
 GPT:'Generative Pre-trained Transformer',MLP:'Multilayer Perceptron',JSON:'JavaScript Object Notation',
 SDK:'Software Development Kit',OCR:'Optical Character Recognition',ASR:'Automatic Speech Recognition',
 TTS:'Text to Speech',RLVR:'Reinforcement Learning with Verifiable Rewards',MoE:'Mixture of Experts',
 DPO:'Direct Preference Optimization',Infra:'Infrastructure','TAU-bench':'Tool–Agent–User Benchmark',
 FDE:'Forward Deployed Engineer',RSI:'Recursive Self-Improvement',PMF:'Product-Market Fit',
 ROI:'Return on Investment',SFT:'Supervised Fine-Tuning',RL:'Reinforcement Learning',
 RLHF:'Reinforcement Learning from Human Feedback',RAG:'Retrieval-Augmented Generation',
 API:'Application Programming Interface',IDE:'Integrated Development Environment',
 ARR:'Annual Recurring Revenue',OPC:'One-Person Company',SaaS:'Software as a Service',
 PRD:'Product Requirements Document',DAU:'Daily Active Users',VC:'Venture Capital',
 OPF:'One-Person Fund',PIT:'Point-in-Time',LoRA:'Low-Rank Adaptation',
 QLoRA:'Quantized Low-Rank Adaptation',GRPO:'Group Relative Policy Optimization',
 OPD:'On-Policy Distillation',SOTA:'State of the Art',GAN:'Generative Adversarial Network',
 AGI:'Artificial General Intelligence',ASI:'Artificial Superintelligence',GUI:'Graphical User Interface',
 DP:'Data Parallelism',TP:'Tensor Parallelism',PCB:'Printed Circuit Board',EDA:'Electronic Design Automation',
 PQ:'Process and Quality',SQL:'Structured Query Language',AIGC:'AI-Generated Content',
 LLM:'Large Language Model',MCP:'Model Context Protocol',GTM:'Go-to-Market',
 AutoRL:'Automated Reinforcement Learning','RL as a Service':'Reinforcement Learning as a Service'
}
const relevant={
 DP:/并行|训练参数|TP size/i,TP:/并行|训练参数|DP size/i,EDA:/电路|芯片|PCB/i,
 OPD:/蒸馏|on-policy/i,PIT:/回测|point.in.time/i,VC:/投资|基金|融资|fund/i,
 PQ:/Process and Quality/i,OPF:/one.person fund/i,OPC:/一人公司|个人创业|超级个体|一个人|one.person company/i,
 MCP:/协议|模型上下文|工具|智能体|Agent/i,GTM:/市场|销售|营销|渠道|增长|产品/,
 FDE:/客户|场景|部署|驻场|工程师|forward.deployed/i
}
// Selected explanations occur after the first mention. Only link verified passages.
const examples={
 'crossing-kevin':{
   EchoMind:[477.4],Studio:[439.53],Proxy:[477.4],
   Harness:[1916.12,'模型外的规则和工具，决定它拿到什么信息、怎样调用工具。Kevin 举了工作流、技能和记忆的例子。'],
   'Worker Model':[1667.78,'Kevin 说的小模型先接请求。简单的自己处理，难的交给基础模型。'],
   'Reward Model':[889.6],'Reward Agent':[889.6],Advantage:[889.6],Rollout:[889.6],
   '不可能三角':[1584.52],Quota:[1068.34,'这里的配额取决于场景多久更新一次、跑一轮训练花多少资源，不能直接按 Token 数来换算。'],
   FDE:[644.34,'到客户现场，弄清数据从哪来、怎样才算做对，再把模型接进工作流。'],
   PMF:[82.76,'Kevin 看两件事。客户在生产中用它有没有价值？换个客户，还要不要重做一遍？']
 },
 'model-training-yuxin':{OPD:[1050.42],Benchmark:[1185.3,'用固定任务和标准给模型做一场考试。雨鑫提醒，考试成绩和真实使用效果要分开看。']},
 'ai-trading':{Harness:[432.74,'在这期交易案例里，它规定哪些判断可以执行，哪些需要被拦下或交给人处理。'],Alpha:[1084.34]}
}
export const blocked=/^(产品经理|产品|经理|AI|PM|AI产品经理|人工智能|工作|模型|用户|用户需求|商业化|AI coding|coding|impact|taste)$/i
const keyOf=s=>fold(s).replace(/[-–‑]/g,'')
const variants={
 AutoRL:['Auto RL'],Harness:['Harnesses'],Workflow:['Workflows'],Skill:['Skills'],
 Agent:['Agents'],Benchmark:['Benchmarks'],Token:['Tokens'],Rollout:['Rollouts'],
 'Base Model':['Base Models','基座模型','基模','底座模型'], 'Worker Model':['Worker Models'],
 'Reward Model':['奖励模型'], 'Reward Signal':['奖励信号'], 'Reward Function':['奖励函数'],
 'B 端':['B端'],'C 端':['C端'],'AI Lab':['AI Labs'],'Teacher Model':['教师模型'], 'AI Native':['AI-native'],'TAU-bench':['τ-bench'],
 'On-policy':['on policy'],'Off-policy':['off policy'],'Vibe Coding':['vibe-coding'],
 'Coding Agent':['Coding Agents'],SFT:['监督微调'],RL:['强化学习'], 'Agent 蜂群':['Agent蜂群'],
 Context:['上下文'],Prompt:['提示词'],Infra:['基础设施'],Baseline:['基线'],
 'Agent Serving':['智能体服务'],Memory:['Agent 记忆'],'Local AI':['本地 AI']
}
const lookupPatterns=new Map()
export function conceptPattern(words){
 const keys=[...new Set(words.filter(Boolean))].sort((a,b)=>b.length-a.length)
 return keys.map(word=>literal(word).source).join('|')
}
function termPattern(term,aliases){
 const key=JSON.stringify([term,...aliases])
 if(!lookupPatterns.has(key))lookupPatterns.set(key,new RegExp(conceptPattern([term,...aliases]),'i'))
 return lookupPatterns.get(key)
}
// A source from a different episode never acts as proof of a local mention.
export function suggestions(e,parts,concepts=[]){
 const usable=parts.filter(p=>!p.review&&p.text)
 if(!usable.length)return []
 const body=usable.map(x=>x.text).join('\n')
 const matches=new Map()
 const context=[e.title,...(e.chapters||[]).map(x=>x.title)].join(' ')+' '+body
 const inTech=/智能体|人工智能|强化学习|模型训练|模型评测|\bAI\b|AI产品|\bAgent(?:ic|s)?\b|大模型|算法|机器学习|编程|GPU|后训练|开源模型|检索增强生成|向量数据库|大语言模型|语言模型|retrieval[ -]augmented generation|\bLLMs?\b/i.test(context)
 const original=new Map(concepts.map(c=>[keyOf(c.term),c]))
 function consider(term,subtitle,detail,technical=false){
   const k=keyOf(term)
   if(!detail||blocked.test(term)||matches.has(k))return
   if(technical&&!inTech&&!/^(CPU|GPU|RAM|JSON|SDK|OCR|ASR|TTS|回测|数据对齐|召回率|准确率|算力|显存)$/.test(term))return
   const concept=original.get(k)
   // A speaker may say the expanded name instead of the abbreviation.
   // Keep context gates below and require a literal match in the audio transcript.
   const spoken=[]
   if(fullNames[term]&&/^[A-Z]{2,}$/.test(term)){
     if(/^\p{Script=Han}{4,}$/u.test(subtitle)&&!/^(JSON|SOTA|PQ|RLVR|PIT)$/.test(term))spoken.push(subtitle)
     if(!/^(PQ|PIT|SOTA|RL)$/.test(term))spoken.push(fullNames[term],fullNames[term].replaceAll('-',' '))
   }
   const aliases=[...new Set([...(concept?.aliases||[]),...(variants[term]||[]),...spoken])]
   const re=termPattern(term,aliases)
   if(!re.test(body))return
   let cand=usable.filter(p=>re.test(p.text))
   if(!cand.length)return
   if(relevant[term]&&!cand.some(p=>relevant[term].test(p.text))&&!relevant[term].test(e.title||''))return
   if(/^(RSI|RL|RAG|SFT|Trace|Agent|幻觉|蒸馏|Token|微调|RLHF)$/i.test(term)&&!inTech)return
   if(/^Judge$/i.test(term)&&(!inTech||!cand.some(p=>/模型|评测|打分|判别器|model/i.test(p.text))))return
   if(/^RSI$/i.test(term)&&!cand.some(p=>/训练|迭代|模型|生产|自我|Agent|\bRL\b|改进/i.test(p.text))&&!/强化学习|自我改进/.test(e.title))return
   if(term==='RSI'&&e.id==='crossing-kevin')detail='比如让 Agent 用任务结果改进自己的做法。改进后的 Agent 又能从下一轮任务里继续学习。'
   if(term==='RSI'&&e.id==='model-training-yuxin')detail='比如模型自己生成训练数据，训练后再生成更好的数据。雨鑫提醒，这些数据仍要人工复核。'
   if(term==='不可能三角'&&e.id!=='crossing-kevin')return
   if(term==='量化'){
     const domain=technical?/精度|低比特|显存|[248]\s*(位|bit)|权重|压缩/i:/交易|策略|因子|炒股|回测|投资|基金|股票|金融|市场|收益|trading|选股|量化研究/i
     cand=cand.filter(p=>domain.test(p.text+' '+e.title))
     if(!cand.length)return
   }
   const example=examples[e.id]?.[term]
   const exampleTime=example&&usable.some(p=>p.time===example[0])?example[0]:undefined
   if(exampleTime!=null&&example[1])detail=example[1]
   // Same spelling, different domains. Don't send a model term to a finance entry.
   const ambiguous=term==='量化'&&technical
   const identity=ambiguous?'model-quantization':undefined
   const local=ambiguous||term==='量化'||/^(TP|DP|PIT|EDA|PQ)$/.test(term)
   if(local&&relevant[term])cand=cand.filter(p=>relevant[term].test(p.text+' '+e.title))
   if(!cand.length)return
   const only=local?new Set(cand.map(c=>c.time)):null
   matches.set(k,{term,subtitle,fullName:fullNames[term],exampleTime,detail,concept:ambiguous?undefined:concept,
     identity,only,n:cand.length,time:cand[0].time,aliases})
 }
 if(e.id==='crossing-kevin'){
   consider('EchoMind','本期提到的产品','Kevin 介绍，接入一个代理地址后，它收集智能体的执行记录，把评估、训练和重新部署串起来。')
   consider('Studio','Pyromind Studio','嘉宾介绍的训练平台。开发者配置训练任务时，不用自己安排每台机器如何执行。')
 }
 for(const row of definitions)consider(...row)
 for(const row of technicalTerms)consider(...row,true)
 for(const c of concepts){
   const source=c.sources?.find(s=>s.episodeId===e.id)
   if(source)consider(c.term,'',source.detail)
 }
 return [...matches.values()].sort((a,b)=>a.time-b.time)
}
