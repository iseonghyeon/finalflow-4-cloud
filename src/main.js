
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

const $=id=>document.getElementById(id);
const pad=n=>String(n).padStart(2,"0");
const palette=["#d9ebe2","#e8e2f4","#f5e8d9","#dfeaf3","#f2dfe3","#e6e9d5","#dce5f1","#eee5d8"];
const uid=()=>Date.now()+"-"+Math.random().toString(16).slice(2);
const key=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const supabase=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
let user=null,subjects=[],tasks=[],sessions=[],selected="auto",view=new Date();
let remoteBusy=false;

function message(text){$("authMessage").textContent=text}
function sync(text){$("syncStatus").textContent=text}
function setAuthUI(signedIn){
  $("authSignedOut").hidden=signedIn;
  $("authSignedIn").hidden=!signedIn;
  $("accountEmail").textContent=user?.email||"";
  $("authPanel").style.borderColor=signedIn?"#b8d8c5":"#ffffffed";
}
function requireUser(){if(!user){alert("请先登录云端账号。");return false}return true}
function subjectRow(s){return {id:String(s.id),user_id:user.id,name:s.name,color:s.color||"#dce5f1",exam_date:s.examDate||null}}
function taskRow(t){return {id:String(t.id),user_id:user.id,subject_id:t.subjectId||null,title:t.name,completed:!!t.done,sort_order:0}}
function sessionRow(s){return {id:String(s.id||uid()),user_id:user.id,subject_id:s.subjectId||null,started_at:s.startedAt?new Date(s.startedAt).toISOString():null,ended_at:s.endedAt?new Date(s.endedAt).toISOString():(s.completedAt?new Date(s.completedAt).toISOString():new Date().toISOString()),duration_minutes:Number(s.minutes)||25}}
function fromSubject(r){return {id:String(r.id),name:r.name,color:r.color,examDate:r.exam_date||""}}
function fromTask(r){return {id:String(r.id),name:r.title,subjectId:r.subject_id||"",done:!!r.completed}}
function fromSession(r){let end=r.ended_at?new Date(r.ended_at):new Date(r.created_at);return {id:String(r.id),date:key(end),minutes:Number(r.duration_minutes)||0,completedAt:end.getTime(),startedAt:r.started_at?new Date(r.started_at).getTime():null,endedAt:end.getTime(),subjectId:r.subject_id||""}}
async function loadCloud(){
  if(!user)return;
  sync("正在读取云端数据…");
  const [a,b,c]=await Promise.all([
    supabase.from("subjects").select("*").order("created_at"),
    supabase.from("tasks").select("*").order("sort_order"),
    supabase.from("focus_sessions").select("*").order("created_at")
  ]);
  const err=a.error||b.error||c.error;
  if(err){sync("读取失败："+err.message);alert("云端数据读取失败："+err.message);return}
  subjects=(a.data||[]).map(fromSubject);
  tasks=(b.data||[]).map(fromTask);
  sessions=(c.data||[]).map(fromSession);
  selected="auto";renderAll();sync("云端同步正常 · "+subjects.length+" 个科目 · "+tasks.length+" 项任务");
}
async function saveSubject(s){
  if(!requireUser())return false;
  sync("正在保存科目…");
  const {error}=await supabase.from("subjects").upsert(subjectRow(s));
  if(error){sync("保存失败");alert("科目保存失败："+error.message);return false}
  sync("已同步到云端");return true;
}
async function deleteSubjectCloud(id){
  const {error}=await supabase.from("subjects").delete().eq("id",id);
  if(error){alert("删除失败："+error.message);return false}return true;
}
async function saveTask(t){
  const {error}=await supabase.from("tasks").upsert(taskRow(t));
  if(error){alert("任务保存失败："+error.message);return false}sync("任务已同步");return true;
}
async function deleteTaskCloud(id){
  const {error}=await supabase.from("tasks").delete().eq("id",id);
  if(error){alert("删除任务失败："+error.message);return false}return true;
}
async function saveSession(s){
  const row=sessionRow(s);
  const {error}=await supabase.from("focus_sessions").upsert(row);
  if(error){alert("专注记录保存失败："+error.message);return false}sync("专注记录已同步");return true;
}
async function signIn(){
  const email=$("authEmail").value.trim(),password=$("authPassword").value;
  if(!email||!password)return message("请填写邮箱和密码。");
  const {data,error}=await supabase.auth.signInWithPassword({email,password});
  if(error)return message("登录失败："+error.message);
  user=data.user;setAuthUI(true);await loadCloud();
}
async function signUp(){
  const email=$("authEmail").value.trim(),password=$("authPassword").value;
  if(!email||!password)return message("请填写邮箱和密码。");
  if(password.length<6)return message("密码至少需要 6 位。");
  const {data,error}=await supabase.auth.signUp({email,password});
  if(error)return message("注册失败："+error.message);
  if(data.session){user=data.user;setAuthUI(true);await loadCloud()}
  else message("注册请求已提交。请检查邮箱并点击 Supabase 发来的确认链接，然后返回此页面登录。");
}
$("signInBtn").onclick=signIn;
$("signUpBtn").onclick=signUp;
$("signOutBtn").onclick=async()=>{await supabase.auth.signOut();user=null;subjects=[];tasks=[];sessions=[];setAuthUI(false);renderAll();message("已退出登录。")};
supabase.auth.onAuthStateChange(async(_event,session)=>{user=session?.user||null;setAuthUI(!!user);if(user&&!remoteBusy)await loadCloud()});
(async()=>{
 if(!SUPABASE_URL||!SUPABASE_PUBLISHABLE_KEY||SUPABASE_PUBLISHABLE_KEY.includes("请填写")){
   message("请先在项目 config.js 中填入 Supabase Project URL 和 Publishable Key。");
 }
 const {data:{session}}=await supabase.auth.getSession();
 if(session?.user){user=session.user;setAuthUI(true);await loadCloud()}else setAuthUI(false);
})();

function controls(){
 let a=$("taskSubject"),f=$("taskFilter"),e=$("examSelect");
 const oldA=a.value,oldF=f.value;
 a.replaceChildren();f.replaceChildren();e.replaceChildren();
 let all=document.createElement("option");all.value="all";all.textContent="全部科目";f.append(all);
 subjects.forEach(s=>{let o=document.createElement("option");o.value=s.id;o.textContent=s.name;a.append(o);let q=document.createElement("option");q.value=s.id;q.textContent=s.name;f.append(q)});
 let auto=document.createElement("option");auto.value="auto";auto.textContent="自动选择最近考试";e.append(auto);
 subjects.filter(s=>s.examDate).forEach(s=>{let o=document.createElement("option");o.value=s.id;o.textContent=s.name;e.append(o)});
 a.value=subjects.some(s=>s.id===oldA)?oldA:(subjects[0]?.id||"");
 f.value=[...f.options].some(o=>o.value===oldF)?oldF:"all";
 e.value=[...e.options].some(o=>o.value===selected)?selected:"auto";selected=e.value;
}
function renderSubjects(){
 let box=$("subjects");box.replaceChildren();
 subjects.forEach(s=>{
  let row=document.createElement("div");row.className="subjectrow";
  let dot=document.createElement("i");dot.className="dot";dot.style.background=s.color;
  let name=document.createElement("b");name.textContent=s.name;
  let date=document.createElement("input");date.type="datetime-local";date.value=s.examDate;date.title="设置考试日期";
  date.addEventListener("change",async()=>{const old=s.examDate;s.examDate=date.value;if(await saveSubject(s)){controls();countdown();calendar()}else{s.examDate=old;date.value=old}});
  let del=document.createElement("button");del.textContent="删除";del.onclick=async()=>{
   if(tasks.some(t=>t.subjectId===s.id)){alert("该科目仍有关联任务，请先删除这些任务或重新分配。");return}
   if(confirm("确定删除科目「"+s.name+"」吗？")){if(await deleteSubjectCloud(s.id)){subjects=subjects.filter(x=>x.id!==s.id);renderAll()}}
  };
  let note=document.createElement("small");note.textContent=s.examDate?"考试："+new Date(s.examDate).toLocaleString("zh-CN"):"尚未设置考试时间";
  row.append(dot,name,date,del,note);box.append(row);
 });controls();
}
function renderTasks(){
 let box=$("tasks");box.replaceChildren();let done=tasks.filter(t=>t.done).length,filter=$("taskFilter").value;
 $("progressText").textContent=done+" / "+tasks.length;$("progressFill").style.width=tasks.length?done/tasks.length*100+"%":"0%";
 $("taskCount").textContent="共 "+tasks.length+" 项任务 · 已完成 "+done+" 项";
 let list=tasks.filter(t=>filter==="all"||t.subjectId===filter);
 if(!list.length){let e=document.createElement("div");e.className="empty";e.textContent=tasks.length?"该科目暂无任务。":"✦ 暂无复习任务，添加一个开始吧！";box.append(e)}
 list.forEach(t=>{
  let row=document.createElement("div");row.className="task"+(t.done?" done":"");
  let cb=document.createElement("input");cb.type="checkbox";cb.checked=t.done;cb.onchange=async()=>{let old=t.done;t.done=cb.checked;if(await saveTask(t))renderTasks();else{t.done=old;cb.checked=old}};
  let name=document.createElement("span");name.className="taskname";name.textContent=t.name;
  let chip=document.createElement("span");chip.className="chip";chip.textContent=subjects.find(s=>s.id===t.subjectId)?.name||"未分类";chip.style.background=subjects.find(s=>s.id===t.subjectId)?.color||"#eee";
  let del=document.createElement("button");del.className="del";del.textContent="×";del.onclick=async()=>{if(await deleteTaskCloud(t.id)){tasks=tasks.filter(x=>x.id!==t.id);renderTasks()}};
  row.append(cb,name,chip,del);box.append(row);
 });
}
function renderAll(){renderSubjects();renderTasks();countdown();calendar();stats()}
$("addSubject").onclick=async()=>{
 let input=$("newSubject"),name=input.value.trim();if(!name)return input.focus();
 if(!requireUser())return;
 if(subjects.some(s=>s.name.toLowerCase()===name.toLowerCase()))return alert("该科目已存在");
 let s={id:uid(),name,color:palette[subjects.length%palette.length],examDate:""};
 if(await saveSubject(s)){subjects.push(s);input.value="";renderAll()}
};
$("newSubject").onkeydown=e=>{if(e.key==="Enter")$("addSubject").click()};
$("addTask").onclick=async()=>{
 let input=$("taskInput"),name=input.value.trim();if(!name)return input.focus();
 if(!requireUser())return;if(!subjects.length)return alert("请先添加科目");
 let t={id:uid(),name,subjectId:$("taskSubject").value||subjects[0].id,done:false};
 if(await saveTask(t)){tasks.push(t);input.value="";$("taskFilter").value="all";renderTasks()}
};
$("taskInput").onkeydown=e=>{if(e.key==="Enter")$("addTask").click()};$("taskFilter").onchange=renderTasks;
function countdown(){
 let now=Date.now(),upcoming=subjects.filter(s=>s.examDate&&new Date(s.examDate).getTime()>now).sort((a,b)=>new Date(a.examDate)-new Date(b.examDate));
 let s=selected==="auto"?upcoming[0]:subjects.find(x=>x.id===selected&&x.examDate);
 if(s&&new Date(s.examDate).getTime()<=now)s=null;
 if(!s){["days","hours","minutes","seconds"].forEach(id=>$(id).textContent="--");$("examHint").textContent=selected==="auto"?(subjects.some(x=>x.examDate)?"所有已设置的考试均已结束":"请在下方为科目设置考试时间"):"该科目尚未设置有效考试时间";return}
 let d=new Date(s.examDate).getTime()-now;
 $("days").textContent=Math.floor(d/86400000);$("hours").textContent=pad(Math.floor(d/3600000)%24);$("minutes").textContent=pad(Math.floor(d/60000)%60);$("seconds").textContent=pad(Math.floor(d/1000)%60);
 $("examHint").textContent=s.name+" · "+new Date(s.examDate).toLocaleString("zh-CN");
}
$("examSelect").onchange=()=>{selected=$("examSelect").value;countdown()};
function calendar(){
 let y=view.getFullYear(),m=view.getMonth();$("monthTitle").textContent=y+"年"+(m+1)+"月";
 let legend=$("legend");legend.replaceChildren();subjects.filter(s=>s.examDate).forEach(s=>{let x=document.createElement("span"),i=document.createElement("i");i.style.background=s.color;x.append(i,document.createTextNode(s.name));legend.append(x)});
 let box=$("calgrid");box.replaceChildren();["日","一","二","三","四","五","六"].forEach(w=>{let x=document.createElement("div");x.className="weekday";x.textContent=w;box.append(x)});
 let first=new Date(y,m,1),start=new Date(y,m,1-first.getDay()),today=key(new Date());
 for(let i=0;i<42;i++){let d=new Date(start);d.setDate(start.getDate()+i);let k=key(d),cell=document.createElement("div");cell.className="day"+(d.getMonth()!==m?" other":"")+(k===today?" today":"");let n=document.createElement("div");n.className="daynum";n.textContent=d.getDate();cell.append(n);
 subjects.filter(s=>s.examDate&&key(new Date(s.examDate))===k).forEach(s=>{let ev=document.createElement("div");ev.className="event";ev.style.background=s.color;let b=document.createElement("b");b.textContent=s.name;let t=document.createElement("span");t.textContent=new Date(s.examDate).toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit"});ev.append(b,t);cell.append(ev)});box.append(cell)}
}
$("prev").onclick=()=>{view=new Date(view.getFullYear(),view.getMonth()-1,1);calendar()};
$("next").onclick=()=>{view=new Date(view.getFullYear(),view.getMonth()+1,1);calendar()};
function stats(){
 let today=key(new Date()),todayRows=sessions.filter(s=>s.date===today);
 $("todayMinutes").textContent=todayRows.reduce((a,s)=>a+s.minutes,0);$("todaySessions").textContent=todayRows.length;$("totalSessions").textContent=sessions.length;
 let days=[];for(let i=6;i>=0;i--){let d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-i);let k=key(d);days.push({k,label:i===0?"今天":(d.getMonth()+1)+"/"+d.getDate(),mins:sessions.filter(s=>s.date===k).reduce((a,s)=>a+s.minutes,0)})}
 let max=Math.max(25,...days.map(x=>x.mins)),chart=$("chart");chart.replaceChildren();
 days.forEach(d=>{let c=document.createElement("div");c.className="chartday";let b=document.createElement("b");b.textContent=d.mins;let w=document.createElement("div");w.className="barwrap";let bar=document.createElement("div");bar.className="bar"+(d.k===today?" today":"");bar.style.height=d.mins?Math.max(5,d.mins/max*100)+"%":"3px";bar.title=d.k+"："+d.mins+"分钟";let l=document.createElement("small");l.textContent=d.label;w.append(bar);c.append(b,w,l);chart.append(c)})
}
function exportBackup(){
 const payload={app:"FinalFlow",backupVersion:1,exportedAt:new Date().toISOString(),subjects:subjects.map(s=>({id:s.id,name:s.name,color:s.color,examDate:s.examDate})),tasks:tasks.map(t=>({id:t.id,name:t.name,subjectId:t.subjectId,done:t.done})),sessions:sessions.map(s=>({date:s.date,minutes:s.minutes,completedAt:s.completedAt}))};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="FinalFlow_云端备份_"+key(new Date())+".json";document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url);
}
async function importBackupFile(file){
 if(!file||!requireUser())return;
 try{
  const data=JSON.parse(await file.text());
  if(data.app!=="FinalFlow"||!Array.isArray(data.subjects)||!Array.isArray(data.tasks)||!Array.isArray(data.sessions))throw new Error("备份文件格式不正确");
  if(!confirm("即将把备份数据导入当前登录账号。若云端已有同 ID 数据会更新；不会删除云端其他记录。继续吗？"))return;
  remoteBusy=true;sync("正在导入备份…");
  const ss=data.subjects.map((s,i)=>({id:String(s.id??uid()),user_id:user.id,name:String(s.name||"科目"),color:s.color||palette[i%palette.length],exam_date:s.examDate||null}));
  if(ss.length){const {error}=await supabase.from("subjects").upsert(ss);if(error)throw error}
  const tt=data.tasks.map(t=>({id:String(t.id??uid()),user_id:user.id,subject_id:String(t.subjectId||data.subjects[0]?.id||"")||null,title:String(t.name||"任务"),completed:!!t.done,sort_order:0}));
  if(tt.length){const {error}=await supabase.from("tasks").upsert(tt);if(error)throw error}
  const ff=data.sessions.map(s=>({id:String(s.id||uid()),user_id:user.id,subject_id:s.subjectId||null,started_at:null,ended_at:s.completedAt?new Date(s.completedAt).toISOString():new Date(s.date+"T12:00:00").toISOString(),duration_minutes:Number(s.minutes)||0}));
  if(ff.length){const {error}=await supabase.from("focus_sessions").upsert(ff);if(error)throw error}
  await loadCloud();alert("导入成功！已迁移 "+ss.length+" 个科目、"+tt.length+" 项任务、"+ff.length+" 条专注记录。");
 }catch(e){alert("导入失败："+(e.message||String(e)))}finally{remoteBusy=false}
}
$("exportBackup").onclick=exportBackup;
$("importBackup").onclick=()=>$("backupFile").click();
$("backupFile").onchange=e=>{importBackupFile(e.target.files[0]);e.target.value=""};

const TOTAL=1500,CIRC=2*Math.PI*90;let remaining=TOTAL,running=false,endAt=0,timer=null,focusStartedAt=null;
function draw(){$("timerDisplay").textContent=pad(Math.floor(remaining/60))+":"+pad(remaining%60);$("ringProgress").style.strokeDashoffset=CIRC*(1-remaining/TOTAL)}
function stop(){running=false;if(timer){clearInterval(timer);timer=null}}
async function tick(){
 remaining=Math.max(0,Math.ceil((endAt-Date.now())/1000));draw();
 if(!remaining){stop();let ended=Date.now();let s={id:uid(),date:key(new Date(ended)),minutes:25,completedAt:ended,startedAt:focusStartedAt,endedAt:ended};
  sessions.push(s);stats();$("pomoStatus").textContent="🎉 专注完成！正在同步记录…";$("startBtn").textContent="▶ 再来一次";
  if(user)await saveSession(s);alert("25分钟专注完成！已计入统计。");}
}
function start(){if(!requireUser())return;if(running)return;if(remaining<=0)remaining=TOTAL;running=true;focusStartedAt=Date.now()-(TOTAL-remaining)*1000;endAt=Date.now()+remaining*1000;$("startBtn").textContent="Ⅱ 暂停";$("pomoStatus").textContent="🌱 正在专注，请勿分心";timer=setInterval(tick,250)}
function pause(){if(!running)return;tick();if(!running)return;stop();$("startBtn").textContent="▶ 继续专注";$("pomoStatus").textContent="⏸ 已暂停"}
function reset(){stop();remaining=TOTAL;$("startBtn").textContent="▶ 开始专注";$("pomoStatus").textContent="✦ 准备好开始学习了吗？";draw()}
$("startBtn").onclick=()=>running?pause():start();$("resetBtn").onclick=reset;
$("today").textContent=new Date().toLocaleDateString("zh-CN",{year:"numeric",month:"long",day:"numeric",weekday:"long"});
renderAll();draw();setInterval(countdown,1000);
