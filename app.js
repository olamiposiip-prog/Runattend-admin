import {watchForUpdates} from './update.js';
import {codeSheet,supabase,$,explain,h,when,note,title,button,rows,show,message,accountsPanel,passwordSheet,wireAuthHelpers} from './common.js';
async function enter(id){
  const {data:p,error}=await supabase.from('profiles').select('*').eq('id',id).single();if(error)throw error;
  if(!['admin','owner'].includes(p.role)){await supabase.auth.signOut();throw new Error('[ACC-05] This is not an administrator account.')}
  $('#dashSub').textContent=p.full_name||p.email;const box=$('#dashContent'),area=h('div');box.replaceChildren(area);show('dashboard');
  if(p.status!=='approved'){area.append(note(p.status==='pending'?'[ACC-02] Waiting for the owner to approve you.':'[ACC-03] Your admin access is not active.'),button('Check again',()=>enter(id),'secondary'));return}
  await accountsPanel(area,p);
  const list=(name,table,line)=>{const out=h('div');return [title(name),button('Show latest',async()=>{const d=await rows(supabase.from(table).select('*').order('created_at',{ascending:false}).limit(50));out.replaceChildren(...(d.length?d.map(r=>h('div',{className:'row'},line(r).map(t=>h('small',{textContent:t})))):[note('Nothing yet.')]))},'secondary'),out]};
  area.append(...list('Attendance attempts','attendance_attempts',r=>[when(r.created_at)+' · '+(r.student_name||'')+' · '+(r.course_code||''),r.result,'Accuracy: '+(r.location_accuracy_m??'-')+' m · Distance: '+(r.distance_m??'-')+' m']),
    ...list('Problem reports','problem_reports',r=>[when(r.created_at)+' · '+(r.error_code||'no code'),r.message]),button('Change password',async()=>passwordSheet(),'secondary'));
}
const submit=(form,msg,fn)=>{$(form).onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{await fn(Object.fromEntries(new FormData(e.target)),e.target)}catch(err){message(msg,explain(err),'error')}finally{b.disabled=false}}};
submit('#loginForm','#loginMsg',async d=>{const {data,error}=await supabase.auth.signInWithPassword({email:d.email.trim(),password:d.password});if(error?.code==='email_not_confirmed'){await supabase.auth.resend({type:'signup',email:d.email.trim()});codeSheet(d.email.trim(),'signup',enter)}if(error)throw error;await enter(data.user.id)});
submit('#signupForm','#signupMsg',async(d,f)=>{const {data,error}=await supabase.auth.signUp({email:d.email.trim(),password:d.password,options:{data:{role:'admin',full_name:d.full_name,staff_id:d.staff_id,phone:d.phone},emailRedirectTo:(window.WEB_URL||location.origin)+'/'}});if(error)throw error;if(data.user?.identities?.length===0)throw new Error('[AUTH-03] This email is already registered.');if(data.session)return enter(data.user.id);f.reset();message('#signupMsg','Request sent. Enter the code sent to your email.','success');codeSheet(d.email.trim(),'signup',enter)});
$('#goSignup').onclick=()=>show('signup');$('#goLogin').onclick=()=>show('login');
$('#logout').onclick=async()=>{await supabase.auth.signOut();$('#dashContent').replaceChildren();show('login')};
wireAuthHelpers();
const {data:{session}}=await supabase.auth.getSession();
if(session){const open=()=>enter(session.user.id).catch(e=>message('#loginMsg',explain(e),'error'));await open()}
watchForUpdates();
