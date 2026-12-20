const clean=s=>typeof s==='string'?s.trim().replace(/\s+/g,' '):'';
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function bytes(chunk){return Uint8Array.from(atob(chunk),c=>c.charCodeAt(0))}
const mime={html:'text/html; charset=utf-8',json:'application/json',webp:'image/webp',bin:'application/octet-stream'};
function asset(path){
 const ext=path.split('.').at(-1), raw=bytes(ASSETS[path]);
 return new Response(raw,{encodeBody:'manual',headers:{'Content-Type':mime[ext]||mime.bin,...(ext==='bin'?{}:{'Content-Encoding':'gzip'}),'Cache-Control':ext==='html'?'no-cache':'private, max-age=3600','X-Content-Type-Options':'nosniff'}});
}
async function decode(path){const stream=new Blob([bytes(ASSETS[path])]).stream().pipeThrough(new DecompressionStream('gzip'));return new Response(stream).json()}
const xmlEsc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[x]);
const placeName=s=>/^[\p{L}\p{N}][\p{L}\p{N}\p{M} .&'’\-(),/]*$/u.test(s);
const col='id,name,city,state,county,sector';
function expand(rows){return rows.map(([id,name,city,county,priv])=>[priv?'private:'+id:'public:'+id,name,city,county,priv?'Private':'Public',priv?'':id.slice(0,7)])}
async function shared(req,url,env){
 if(!env.DB)return json({error:'Shared directory is temporarily unavailable.'},503);
 if(req.method==='GET'){
  const state=url.searchParams.get('state')||'', q=norm((url.searchParams.get('q')||'').slice(0,100));
  if(!Object.hasOwn(ASSETS,'campuses/'+state+'.json'))return json({error:'Choose a valid state.'},400);
  if(url.pathname==='/api/schools.xml'){
   const base=expand(await decode('campuses/'+state+'.json'));
   const {results}=await env.DB.prepare('SELECT '+col+' FROM shared_schools WHERE state=? ORDER BY name LIMIT 2500').bind(state).all();
   const rows=[...base,...results.map(r=>[r.id,r.name,r.city,r.county,r.sector])];
   const xml='<?xml version="1.0" encoding="UTF-8"?>\n<schoolDirectory state="'+state+'">'+rows.map(([id,n,c,f,t])=>'<school source="'+(id.startsWith('shared:')?'community':'NCES')+'"><id>'+xmlEsc(id)+'</id><name>'+xmlEsc(n)+'</name><city>'+xmlEsc(c)+'</city><countyFips>'+xmlEsc(f)+'</countyFips><type>'+xmlEsc(t)+'</type></school>').join('\n')+'</schoolDirectory>';
   return new Response(xml,{headers:{'Content-Type':'application/xml; charset=utf-8','Content-Disposition':'attachment; filename="brave-space-schools-'+state+'.xml"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(!q)return json([]);
  const words=q.split(' ').slice(0,8);
  const {results}=await env.DB.prepare('SELECT '+col+' FROM shared_schools WHERE state=? AND '+words.map(()=> 'search_name LIKE ?').join(' AND ')+' ORDER BY name LIMIT 2500').bind(state,...words.map(w=>q.length===1?w+'%':'%'+w+'%')).all();
  return json(results.map(r=>[r.id,r.name,r.city,r.county,r.sector,'']));
 }
 if(req.method!=='POST'||url.pathname!=='/api/schools')return json({error:'Method not allowed.'},405);
 if(req.headers.get('origin')!==url.origin&&req.headers.get('sec-fetch-site')!=='same-origin')return json({error:'Open Brave Space directly to add a school.'},403);
 if(!(req.headers.get('content-type')||'').startsWith('application/json'))return json({error:'Expected school information.'},415);
 const reader=req.body?.getReader();if(!reader)return json({error:'Missing school information.'},400);
 let body='',size=0;const utf=new TextDecoder();
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2048){await reader.cancel();return json({error:'School information is too long.'},413)}body+=utf.decode(value,{stream:true});}body+=utf.decode();
 let a;try{a=JSON.parse(body)}catch{return json({error:'Invalid school information.'},400)}
 const name=clean(a?.name),city=clean(a?.city),state=clean(a?.state),county=clean(a?.county),sector=clean(a?.type);
 if(name.length<2||name.length>100||city.length<2||city.length>64||!placeName(name)||!placeName(city)||!['Public','Private'].includes(sector)||!Object.hasOwn(ASSETS,'campuses/'+state+'.json'))return json({error:'Enter a valid school name, city, state and school type.'},400);
 if(county&&(!/^\d{5}$/.test(county)||!(await decode('counties/'+state+'.json')).some(([id])=>id===county)))return json({error:'Choose a county in that state, or leave it blank.'},400);
 const nameKey=norm(name),cityKey=norm(city);
 const base=expand(await decode('campuses/'+state+'.json'));
 const official=base.find(([,n,c,,t])=>norm(n)===nameKey&&norm(c)===cityKey&&t===sector);
 if(official)return json({key:official[0],name:official[1],city:official[2],county:official[3],type:official[4],district:official[5],state});
 const old=await env.DB.prepare('SELECT '+col+' FROM shared_schools WHERE state=? AND search_name=? AND city_key=? AND sector=?').bind(state,nameKey,cityKey,sector).first();
 if(old)return json({key:old.id,name:old.name,city:old.city,county:old.county,type:old.sector,state});
 const id='shared:'+crypto.randomUUID(),now=Date.now();
 const put=await env.DB.prepare('INSERT OR IGNORE INTO shared_schools (id,name,city,state,county,sector,search_name,city_key,created_at) SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM shared_schools WHERE created_at>=?)<30 AND (SELECT COUNT(*) FROM shared_schools WHERE state=?)<2500').bind(id,name,city,state,county,sector,nameKey,cityKey,now,now-3600000,state).run();
 const r=await env.DB.prepare('SELECT '+col+' FROM shared_schools WHERE state=? AND search_name=? AND city_key=? AND sector=?').bind(state,nameKey,cityKey,sector).first();
 return r?json({key:r.id,name:r.name,city:r.city,county:r.county,type:r.sector,state},put.meta?.changes?201:200):json({error:'School additions are limited right now. Try again later.'},429);
}
const policyGptQuestions={changes:'What changed?',handling:'How are concerns reported and handled?',prevention:'What prevention and support measures are documented?'};
const activePolicyGpt=env=>!!env?.DB&&!!env.OPENAI_API_KEY&&(env.POLICY_AI_ENABLED==='true'||(POLICY_AI.enabledByDefault&&env.POLICY_AI_ENABLED!=='false'));
async function policyGpt(req,url,env){
 if(req.method==='GET')return json({available:activePolicyGpt(env)});
 if(req.method!=='POST')return json({error:'Method not allowed.'},405);
 if(!activePolicyGpt(env))return json({error:'GPT policy comparison is not enabled.'},503);
 if(req.headers.get('origin')!==url.origin&&req.headers.get('sec-fetch-site')!=='same-origin')return json({error:'Open Brave Space directly to use GPT policy tools.'},403);
 if(!(req.headers.get('content-type')||'').startsWith('application/json'))return json({error:'Expected a policy selection.'},415);
 const reader=req.body?.getReader();if(!reader)return json({error:'Choose a policy first.'},400);
 const decoder=new TextDecoder();let bytes=0,body='';
 while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>1024){await reader.cancel();return json({error:'Selection is too long.'},413)}body+=decoder.decode(value,{stream:true})}body+=decoder.decode();
 let selected;try{selected=JSON.parse(body)}catch{return json({error:'Invalid selection.'},400)}
 const isLocal=Array.isArray(selected?.local),areas=isLocal?selected.local:selected?.areas,focus=selected?.focus;
 const ref=await decode(isLocal?'local-policy-reference.json':'policy-reference.json');
 if(!Array.isArray(areas)||areas.length<(isLocal?2:1)||areas.length>2||new Set(areas).size!==areas.length||areas.some(a=>typeof a!=='string'||!Object.hasOwn(ref,a))||!Object.hasOwn(policyGptQuestions,focus))return json({error:'Choose different listed places and a listed question.'},400);
 const evidence=areas.flatMap(area=>isLocal
  ? ref[area].rows.map(([date,kind,text,label,url])=>({area:ref[area].name,kind:ref[area].scope+' · '+kind,text:date+' · '+text,label,url}))
  : [...(POLICY_NOTES.dated[area]||[]).map(([date,scope,text,label,url])=>({area,kind:'Dated change',text:date+' · '+scope+' · '+text,label,url})),
    {area,kind:'Existing provisions, not a dated change',text:ref[area].measures.map(i=>POLICY_NOTES.labels[i]).join('; '),label:'StopBullying.gov · '+area,url:ref[area].source}]
 ).map((e,i)=>({...e,id:'S'+(i+1)}));
 const hour=Math.floor(Date.now()/3600000);
 const slot=await env.DB.prepare('INSERT INTO policy_ai_usage(id,hour_slot,request_count) VALUES(1,?,1) ON CONFLICT(id) DO UPDATE SET hour_slot=excluded.hour_slot,request_count=CASE WHEN hour_slot=excluded.hour_slot THEN request_count+1 ELSE 1 END WHERE hour_slot<>excluded.hour_slot OR request_count<? RETURNING request_count').bind(hour,POLICY_AI.requestsPerHour).first();
 if(!slot)return json({error:'The shared GPT limit was reached. Try again later or use the source-based comparison.'},429);
 const ids=evidence.map(x=>x.id),schema={type:'object',properties:{points:{type:'array',items:{type:'object',properties:{text:{type:'string'},sources:{type:'array',items:{type:'string',enum:ids}}},required:['text','sources'],additionalProperties:false}}},required:['points'],additionalProperties:false};
 const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',signal:AbortSignal.timeout(20000),headers:{'Authorization':'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({
  model:POLICY_AI.model,store:false,reasoning:{effort:'minimal'},max_output_tokens:POLICY_AI.maxOutputTokens,
  instructions:'Summarize school bullying policies for a middle-school audience. Compare the meaning even when wording differs. Write up to three short plain-text points. Cite each point with the source IDs supplied. Distinguish dated policy changes, existing procedures, and program announcements. Identify the scope: a school practice, district rule, city law, or state policy. Do not imply a retail rule governs school discipline or that a government reporting requirement is a student complaint route. Never infer that unlisted provisions do not exist or that policies are effective. State what the supplied excerpts do not establish. Do not add dates, obligations, or timelines not stated in the supplied source notes. Do not include links in generated prose.',
  input:JSON.stringify({question:policyGptQuestions[focus],places:areas.map(a=>isLocal?ref[a].name:a),evidence:evidence.map(({id,area,kind,text})=>({id,area,kind,text}))}),
  text:{format:{type:'json_schema',name:'policy_comparison',strict:true,schema}}
 })});
 if(!response.ok){
  const failure=await response.json().catch(()=>null);
  const code=failure?.error?.code;
  const message=typeof failure?.error?.message==='string'?failure.error.message:'';
  const issue=response.status===401?'key_rejected'
   :code==='insufficient_quota'?'quota'
   :response.status===429?'rate_limited'
   :response.status===403||code==='model_not_found'||/organization must be verified|verify your organization/i.test(message)?'model_access'
   :response.status===400?'request_rejected':'upstream_unavailable';
  const help={key_rejected:'GPT could not authenticate the saved key.',quota:'GPT API quota or billing is unavailable for this project.',rate_limited:'GPT is temporarily rate limited.',model_access:'This API project does not have access to the configured GPT model.',request_rejected:'GPT rejected the comparison request.',upstream_unavailable:'GPT is temporarily unavailable.'};
  return json({error:help[issue],issue},502);
 }
 const result=await response.json(),raw=result.output?.flatMap(x=>x.type==='message'?x.content||[]:[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');
 let points;try{points=JSON.parse(raw).points}catch{}
 if(!Array.isArray(points)||!points.length||points.length>3||points.some(x=>typeof x.text!=='string'||!x.text.trim()||x.text.length>650||!Array.isArray(x.sources)||!x.sources.length||!x.sources.every(id=>ids.includes(id))))return json({error:'GPT did not return a usable, source-linked answer.'},502);
 return json({points:points.map(x=>({text:x.text,sources:[...new Set(x.sources)].map(id=>{const {label,url}=evidence.find(e=>e.id===id);return {label,url}})}))});
}

export default {async fetch(req,env){
 const url=new URL(req.url);

 if(url.pathname==='/api/schools'||url.pathname==='/api/schools.xml')try{return await shared(req,url,env)}catch{return json({error:'Shared directory is temporarily unavailable.'},503)}
 if(req.method!=='GET'&&req.method!=='HEAD')return new Response('Method not allowed',{status:405});
 const path=url.pathname==='/'?'index.html':url.pathname.slice(1);
 return Object.hasOwn(ASSETS,path)?asset(path):new Response('Not found',{status:404});
}};
