// A mention alone (a name, a label, or the value of a test) is not an explanation.
export function isExplanation(word,answer){
 if(!answer||!word)return false
 const text=answer.replace(/[「」“”‘’"'。！？\s]/g,'').toLowerCase()
 const key=word.toLowerCase().replace(/\s/g,'')
 if(!key||text.split(key).join('').length<7)return false
 if(text.endsWith(key)&&!/(用来|用于|通过|是指|代表|意味着|称为|比如|例如|作用)/.test(text))return false
 return !/没(有)?(提到|解释|给出|说明)|无法(判断|确定|解释)|未(提及|说明|解释)|信息不足/.test(text)
}
