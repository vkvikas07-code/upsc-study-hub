import { useState } from 'react';
import type { CSSProperties } from 'react';
import { supabase } from '../lib/supabase';

type Obj = Record<string, unknown>;
type Package = { schema_version: number; editorials: Obj[] };
type Totals = { editorials: number; sources: number; prelims: number; mains: number };
type Validation = { data: Package | null; errors: string[]; warnings: string[] };
const MAX = 5000000;
const subjects = 'History|Art and Culture|Geography|Indian Society|Polity|Governance|Social Justice|International Relations|Economy|Agriculture|Environment|Science and Technology|Internal Security|Defence|Disaster Management|Ethics|Essay|Current Affairs|Other'.split('|');
const papers = ['GS-I','GS-II','GS-III','GS-IV','Essay'];
const sourceTypes = 'newspaper government report journal magazine international_body expert_discussion other'.split(' ');
const analysis = 'why_in_news quick_summary background basic_concepts detailed_analysis key_arguments counterarguments fact_vs_opinion stakeholder_analysis multidimensional_analysis constitutional_aspects legal_aspects government_initiatives facts_and_statistics reports_and_indices committees international_perspective best_practices case_studies challenges opportunities way_forward conclusion important_terminology common_misconceptions topic_timeline prelims_takeaways essay_enrichment interview_questions revision_notes'.split(' ');
const flags = 'prelims_relevant mains_relevant essay_relevant interview_relevant monthly_selected yearly_selected'.split(' ');
const fields = 'title original_headline topic_key publication_date language subject topic subtopic gs_papers syllabus_link tags importance reading_minutes sources prelims_questions mains_questions'.split(' ').concat(flags,analysis);
const sourceFields = 'source_name original_headline author source_url publication_date source_type is_primary'.split(' ');
const prelimFields = 'question options correct_index explanation difficulty source_url relevance_note'.split(' ');
const mainsFields = 'question gs_paper subject topic syllabus_link directive marks word_limit difficulty answer_framework key_points introduction_hint conclusion_hint source_url relevance_note'.split(' ');
const panel: CSSProperties = {border:'1px solid rgba(148,163,184,.2)',borderRadius:16,padding:18,background:'rgba(15,23,42,.45)',marginBottom:16};
const row: CSSProperties = {display:'flex',flexWrap:'wrap',gap:10,alignItems:'center'};
const prose: CSSProperties = {whiteSpace:'pre-wrap',overflowWrap:'anywhere',lineHeight:1.7};
const obj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => typeof v === 'string' ? v.trim() : '';
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
const objects = (v: unknown): Obj[] => list(v).filter(obj);
const norm = (v: unknown) => str(v).toLowerCase().replace(/[\p{P}\s]+/gu,' ').trim();
const label = (v: string) => v.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
const bytes = (v: string) => new TextEncoder().encode(v).length;
function url(v: unknown): boolean { try { if(typeof v !== 'string' || /\s/.test(v)) return false; const u = new URL(v); return ['http:','https:'].includes(u.protocol) && !!u.hostname && !u.username && !u.password; } catch { return false; } }
function date(v: unknown): boolean { const s = str(v); if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const d = new Date(s+'T00:00:00Z'); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0,10)===s; }
function errorText(e: unknown): string { return e instanceof Error ? e.message : obj(e) ? str(e.message)||'Unknown error' : String(e); }
function totals(es: Obj[]): Totals { return es.reduce<Totals>((t,e)=>({editorials:t.editorials+1,sources:t.sources+list(e.sources).length,prelims:t.prelims+list(e.prelims_questions).length,mains:t.mains+list(e.mains_questions).length}),{editorials:0,sources:0,prelims:0,mains:0}); }
function template(): Package { return {schema_version:2,editorials:[{title:'',original_headline:'',topic_key:'',publication_date:'',language:'en',subject:'Polity',topic:'',subtopic:'',gs_papers:['GS-II'],syllabus_link:'',tags:[],importance:'high',prelims_relevant:true,mains_relevant:true,essay_relevant:false,interview_relevant:false,...Object.fromEntries(analysis.map(k=>[k,''])),monthly_selected:true,yearly_selected:false,reading_minutes:10,sources:[{source_name:'',original_headline:'',author:'',source_url:'',publication_date:'',source_type:'newspaper',is_primary:true}],prelims_questions:[{question:'',options:['','','',''],correct_index:0,explanation:'',difficulty:'medium',source_url:'',relevance_note:''}],mains_questions:[{question:'',gs_paper:'GS-II',subject:'Polity',topic:'',syllabus_link:'',directive:'Discuss',marks:10,word_limit:150,difficulty:'medium',answer_framework:'',key_points:'',introduction_hint:'',conclusion_hint:'',source_url:'',relevance_note:''}]}]}; }
function download(name:string,value:unknown){const u=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(u),1000);}
function validate(raw:string):Validation {
 const errors:string[]=[];const warnings:string[]=[];
 const fail=(s:string):Validation=>({data:null,errors:[s],warnings:[]});
 if(!raw.trim()||bytes(raw)>MAX)return fail('Provide JSON within the 5 MB limit.');
 let p:unknown;try{p=JSON.parse(raw);}catch{return fail('Invalid JSON syntax.');}
 if(!obj(p)||p.schema_version!==2||!Array.isArray(p.editorials)||p.editorials.length<1||p.editorials.length>10)return fail('Use schema version 2 and 1–10 editorials.');
 const check=(o:Obj,allowed:string[],n:string)=>Object.keys(o).forEach(k=>{if(!allowed.includes(k))errors.push(`${n}: Unsupported field ${k}.`);});
 const seen=new Set<string>();const duplicate=(k:string,n:string)=>{if(seen.has(k))errors.push(`${n}: Duplicate detected in package.`);seen.add(k);};
 check(p,['schema_version','editorials'],'Package');
 p.editorials.forEach((e:unknown,i:number)=>{
 const n=`Editorial ${i+1}`;const err=(s:string)=>errors.push(`${n}: ${s}`);const warn=(s:string)=>warnings.push(`${n}: ${s}`);
 if(!obj(e)){err('Must be an object.');return;}
 check(e,fields,n);
 if(str(e.title).length<10||!str(e.original_headline))err('Title and original headline required.');
 if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(str(e.topic_key)))err('Invalid topic key.');
 if(!date(e.publication_date))err('Invalid publication date.');
 if(!subjects.includes(str(e.subject)))err('Invalid subject.');
 if(!['en','hi'].includes(String(e.language??'en')))err('Invalid language.');
 if(!['low','medium','high'].includes(String(e.importance??'high')))err('Invalid importance.');
 const identity=`|${str(e.publication_date)}|${String(e.language??'en')}`;
 duplicate('topic:'+str(e.topic_key)+identity,n);duplicate('title:'+norm(e.title)+identity,n);
 flags.forEach(k=>{if(k in e&&typeof e[k]!=='boolean')err(`${k} must be boolean.`);});
 [...analysis,'topic','subtopic','syllabus_link'].forEach(k=>{if(k in e&&typeof e[k]!=='string')err(`${k} must be text.`);});
 const gs=list(e.gs_papers);if(('gs_papers'in e&&!Array.isArray(e.gs_papers))||gs.some(x=>!papers.includes(String(x)))||(e.mains_relevant!==false&&!gs.length))err('Invalid or missing GS mapping.');
 if('tags'in e&&(!Array.isArray(e.tags)||e.tags.some(x=>typeof x!=='string')))err('Tags must be a text array.');
 const minutes=e.reading_minutes??10;if(typeof minutes!=='number'||!Number.isInteger(minutes)||minutes<1||minutes>180)err('Reading time must be 1–180 minutes.');
 ['quick_summary','detailed_analysis','way_forward','conclusion','revision_notes','syllabus_link'].forEach(k=>{if(!str(e[k]))warn(`${label(k)} is empty.`);});
 const sources=list(e.sources);if(!Array.isArray(e.sources)||sources.length<1||sources.length>30)err('Provide 1–30 sources.');
 const urls=new Set<string>();let primary=0;
 sources.forEach((s,j)=>{const k=`${n}, source ${j+1}`;if(!obj(s)){errors.push(k+': Invalid source.');return;}check(s,sourceFields,k);if(!str(s.source_name)||!url(s.source_url))errors.push(k+': Name and valid URL required.');if(urls.has(str(s.source_url)))errors.push(k+': Duplicate URL.');urls.add(str(s.source_url));if(!sourceTypes.includes(String(s.source_type??'newspaper')))errors.push(k+': Invalid source type.');if(str(s.publication_date)&&!date(s.publication_date))errors.push(k+': Invalid date.');if('is_primary'in s&&typeof s.is_primary!=='boolean')errors.push(k+': is_primary must be boolean.');if(s.is_primary===true)primary++;});
 if(!primary)warn('No primary source selected.');
 for(const stage of ['prelims','mains'] as const){const key=stage+'_questions';const qs=list(e[key]);if((key in e&&!Array.isArray(e[key]))||qs.length>50)err(`Invalid ${stage} array or more than 50 questions.`);if(e[stage+'_relevant']===false&&qs.length)err(`${stage} relevance disabled.`);if(e[stage+'_relevant']!==false&&!qs.length)warn(`No ${stage} questions supplied.`);
 qs.forEach((q,j)=>{const k=`${n}, ${stage} ${j+1}`;const bad=(s:string)=>errors.push(`${k}: ${s}`);if(!obj(q)){bad('Invalid question.');return;}check(q,stage==='prelims'?prelimFields:mainsFields,k);const question=str(q.question);if(question.length<(stage==='prelims'?10:20)||(stage==='mains'&&question.length>10000))bad('Invalid question length.');duplicate(stage+':'+norm(question),k);if(!['easy','medium','hard'].includes(String(q.difficulty??'medium')))bad('Invalid difficulty.');
 if(stage==='prelims'){const opts=list(q.options);if(opts.length!==4||opts.some(x=>!str(x))||new Set(opts.map(norm)).size!==4)bad('Four distinct options required.');if(typeof q.correct_index!=='number'||!Number.isInteger(q.correct_index)||q.correct_index<0||q.correct_index>3)bad('Correct index must be 0–3.');if(str(q.explanation).length<20||!str(q.relevance_note))bad('Explanation and relevance required.');if(str(q.source_url)&&!url(q.source_url))bad('Invalid source URL.');if(!str(q.source_url))warnings.push(k+': Source URL missing.');}
 else{if(!papers.slice(0,4).includes(str(q.gs_paper)))bad('Invalid GS paper.');if(!gs.includes(q.gs_paper))warnings.push(k+': GS mapping differs from editorial.');if(!str(q.directive))bad('Directive required.');if(q.marks!==10&&q.marks!==15)bad('Marks must be 10 or 15.');const words=q.marks===15?250:150;if('word_limit'in q&&q.word_limit!==words)bad(`Word limit must be ${words}.`);if(str(q.answer_framework).length<100)bad('Model answer too short.');['key_points','introduction_hint','conclusion_hint'].forEach(f=>{if(str(q[f]).length<20)bad(`${label(f)} required.`);});if(str(q.relevance_note).length<10||!url(q.source_url))bad('Relevance and valid source URL required.');if(str(q.answer_framework).split(/\s+/).length>words*1.2)warnings.push(k+': Model answer exceeds suggested word limit.');}
 });}
 });
 return {data:errors.length?null:{schema_version:2,editorials:p.editorials as Obj[]},errors,warnings};
}
export function EditorialMasterBulkImport({onImported}:{onImported?:()=>void|Promise<void>}){
 const [raw,setRaw]=useState('');const [validation,setValidation]=useState<Validation|null>(null);const [busy,setBusy]=useState(false);const [reviewed,setReviewed]=useState(false);const [showAnswers,setShowAnswers]=useState(false);const [message,setMessage]=useState('');const [error,setError]=useState('');const [result,setResult]=useState<Obj|null>(null);const [fileName,setFileName]=useState('');
 const data=validation?.data??null;const t=totals(data?.editorials??[]);
 function update(v:string){setRaw(v);setValidation(null);setReviewed(false);setResult(null);setMessage('');setError('');setFileName('');}
 function runValidation(){const v=validate(raw);setValidation(v);setReviewed(false);setResult(null);setError(v.data?'':'Validation failed. Correct the errors.');setMessage(v.data?'Validation passed. Review the content below.':'');}
 async function importPackage(){const client=supabase;if(!client){setError('Supabase is not configured.');return;}if(busy||!reviewed||!data||result)return;const v=validate(raw);if(!v.data){setValidation(v);setReviewed(false);return;}const expected=totals(v.data.editorials);setBusy(true);setError('');setMessage('');try{const {data:auth,error:authError}=await client.auth.getUser();if(authError||!auth.user)throw new Error('Please sign in again.');const {data:response,error:rpcError}=await client.rpc('import_editorial_master_v1',{p_package:v.data});if(rpcError)throw rpcError;if(!obj(response)||response.success!==true)throw new Error('Unexpected server response.');setResult(response);setReviewed(false);if(response.editorials_imported!==expected.editorials||response.sources_imported!==expected.sources||response.prelims_imported!==expected.prelims||response.mains_imported!==expected.mains||response.status!=='draft'){setError('Unexpected server totals. Check the library before retrying.');return;}setMessage('Complete editorial package imported successfully as drafts.');try{await onImported?.();}catch{setMessage('Import succeeded. Refresh the Editorial Library.');}}catch(e){setReviewed(false);setError(errorText(e)+' Check the Editorial Library before retrying.');}finally{setBusy(false);}}
 const btn=(name:string,action:()=>void,disabled=false)=><button type="button" className="secondary-btn" disabled={busy||disabled} onClick={action}>{name}</button>;
 return <section style={panel}><span className="eyebrow">UPSC STUDY HUB</span><h2>Unified Editorial JSON Import</h2><p>Import editorials, sources, Prelims MCQs and protected Mains model answers together as drafts.</p>
 <div style={panel}><h3>Master JSON Package</h3><div style={row}>
 {btn('Paste JSON',()=>{void navigator.clipboard.readText().then(update).catch(()=>setError('Use Ctrl+V in the JSON box.'));})}
 {btn('Copy JSON',()=>{void navigator.clipboard.writeText(raw).then(()=>setMessage('JSON copied.')).catch(()=>setError('Use Ctrl+C.'));},!raw.trim())}
 {btn('Format JSON',()=>{try{update(JSON.stringify(JSON.parse(raw),null,2));}catch{setError('Invalid JSON.');}},!raw.trim())}
 {btn('Load Template',()=>update(JSON.stringify(template(),null,2)))}{btn('Download Template',()=>download('upsc-editorial-master-template.json',template()))}{btn('Clear',()=>update(''))}</div>
 <label>Upload JSON file<input type="file" accept=".json,application/json" disabled={busy} onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;if(f.size>MAX){setError('File exceeds 5 MB.');return;}setBusy(true);try{update(await f.text());setFileName(f.name);}catch(x){setError(errorText(x));}finally{setBusy(false);}}}/></label>{fileName&&<p>Loaded: {fileName}</p>}
 <textarea aria-label="Master editorial JSON" spellCheck={false} disabled={busy} value={raw} onChange={e=>update(e.target.value)} placeholder="Paste schema version 2 master JSON here..." style={{width:'100%',minHeight:360,boxSizing:'border-box',background:'#0f172a',color:'#e2e8f0',border:'1px solid #334155',borderRadius:12,padding:14,fontFamily:'monospace',resize:'vertical',marginTop:16}}/><p>JSON size: {(bytes(raw)/1024).toFixed(1)} KB · Maximum 5 MB</p><button type="button" className="primary-btn" disabled={busy||!raw.trim()||!!result} onClick={runValidation}>Validate Master JSON</button></div>
 {message&&<p role="status" style={{color:'#86efac'}}>{message}</p>}{error&&<p role="alert" style={{color:'#fca5a5'}}>{error}</p>}
 {validation&&([['Validation Errors',validation.errors],['Review Warnings',validation.warnings]] as const).map(([name,items])=>items.length>0&&<div key={name} style={panel}><h3>{name} ({items.length})</h3><ul>{items.map((s,i)=><li key={i}>{s}</li>)}</ul></div>)}
 {data&&<><div style={panel}><h3>Import Summary</h3><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:12}}>{( [['Editorials',t.editorials],['Sources',t.sources],['Prelims MCQs',t.prelims],['Mains Questions',t.mains]] as [string,number][]).map(([name,count])=><div key={name} style={panel}>{name}<h2>{count}</h2></div>)}</div><p>Database duplicate checking occurs during transactional import.</p></div>
 <div style={panel}><h3>Complete Content Preview</h3>{btn(showAnswers?'Hide Answers':'Show Answers',()=>setShowAnswers(x=>!x))}{data.editorials.map((e,i)=><details key={i} style={panel}><summary>{i+1}. {str(e.title)}</summary><p>{str(e.subject)} · {str(e.publication_date)} · {list(e.gs_papers).join(', ')}</p><p>Original headline: {str(e.original_headline)}</p><p>Syllabus: {str(e.syllabus_link)}</p>{analysis.map(k=>str(e[k])&&<details key={k} style={panel}><summary>{label(k)}</summary><p style={prose}>{str(e[k])}</p></details>)}<h4>Source References</h4>{objects(e.sources).map((s,j)=><div key={j} style={panel}><strong>{str(s.source_name)}</strong><p>{str(s.original_headline)}</p>{url(s.source_url)&&<a href={str(s.source_url)} target="_blank" rel="noopener noreferrer">Open Source</a>}<p>{s.is_primary===true?'Primary':'Supporting'} source · Verification pending</p></div>)}<h4>Prelims Practice Questions</h4>{objects(e.prelims_questions).map((q,j)=><div key={j} style={panel}><strong style={prose}>Q{j+1}. {str(q.question)}</strong>{list(q.options).map((o,k)=><p key={k} style={{...prose,color:showAnswers&&q.correct_index===k?'#86efac':undefined}}>{String.fromCharCode(65+k)}. {str(o)}</p>)}{showAnswers&&<p style={prose}>Explanation: {str(q.explanation)}</p>}<p>Difficulty: {str(q.difficulty)||'medium'}</p><p>{str(q.relevance_note)}</p></div>)}<h4>Mains Practice Questions</h4>{objects(e.mains_questions).map((q,j)=><div key={j} style={panel}><strong style={prose}>Q{j+1}. {str(q.question)}</strong><p>{str(q.gs_paper)} · {String(q.marks)} marks · {String(q.word_limit??(q.marks===15?250:150))} words</p>{showAnswers&&['answer_framework','key_points','introduction_hint','conclusion_hint'].map(k=><div key={k}><strong>{label(k)}</strong><p style={prose}>{str(q[k])}</p></div>)}<p>{str(q.relevance_note)}</p></div>)}</details>)}</div>
 <div style={panel}><h3>Review and Import</h3><p>All records remain drafts. Sources require manual verification.</p>
<label
  style={{
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: '10px',
    marginTop: '16px',
    marginBottom: '16px',
    cursor: 'pointer',
    width: '100%',
  }}
>
  <input
    type="checkbox"
    checked={reviewed}
    disabled={busy || !!result}
    onChange={e => setReviewed(e.target.checked)}
    style={{
      width: '18px',
      height: '18px',
      minWidth: '18px',
      flexShrink: 0,
      margin: 0,
      padding: 0,
      accentColor: '#14b8a6',
      cursor: 'pointer',
    }}
  />

  <span style={{ lineHeight: 1.5 }}>
    I have reviewed the content and warnings.
  </span>
</label>
<div><button type="button" className="primary-btn" disabled={busy||!reviewed||!!result} onClick={()=>void importPackage()}>{busy?'Importing...':result?'Package Imported':'Import Complete Editorial Package'}</button></div></div></>}
 {result&&<div style={panel}><h3>Server Import Report</h3>{['editorials_imported','sources_imported','prelims_imported','mains_imported','status'].map(k=><p key={k}>{label(k)}: {String(result[k]??'')}</p>)}{btn('Download Import Report',()=>download('editorial-master-import-report.json',result))}</div>}</section>;
}
export default EditorialMasterBulkImport;



