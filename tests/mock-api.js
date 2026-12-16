import {contentValues} from '../src/site-content.js';
import {sanitizeSession} from '../src/programme-model.js';
import {demoSessions} from '../src/content.js';
import {automaticOffer,manualOffer} from '../src/offers.js';
import {generateCode,normalizeCode} from '../src/promo.js';
const scenario=new URLSearchParams(location.search).get('test')||'signedout';
const base={id:'test-person',firstName:'Željka',lastName:'Šimić',title:'dr. sc.',affiliation:'Veleučilište PAR',email:'test@example.com',role:scenario==='admin'?'admin':scenario==='presenter'?'presenter':'guest',requestedRole:'guest',status:scenario==='pending'?'pending':'approved',attended:false};
let profile=base,user=scenario==='signedout'?null:{uid:base.id,email:base.email,emailVerified:false},authCallback,profileCallback;
let guestRegistration=null,claim=null,codes=[{id:'P100ABC',percent:100,year:2027,usedBy:''}];
let offers=[];
const offerTime=()=>({seconds:Math.floor(Date.now()/1000)});
function autoOffer(target,data){const id=target+'_'+base.id;if(!offers.some(o=>o.id===id))offers.push({...automaticOffer(target,data,claim),id,ownerId:base.id,sequence:offers.length+1,status:'issued',createdAt:offerTime()});}
let sessions=[],presenters=[],submissions=[],submission=null,settings=null;
let programmeCallback,sessionCounter=0;
const history=new Map();
const programmeNotify=()=>programmeCallback?.({sessions:structuredClone(sessions),presenters:structuredClone(presenters)});
let users=[base,{...base,id:'pending-person',firstName:'Ana',lastName:'Horvat',role:'guest',requestedRole:'presenter',status:'pending',email:'ana@example.com'}];
let saved=JSON.parse(localStorage.getItem('mock-saved')||'[]'),reads=[],notices=[],noticeCallback;
const notify=()=>noticeCallback?.(notices.filter(n=>['all','role:'+profile.role,'user:'+profile.id].includes(n.audience)));
const published={},contentHistory=new Map();
let notifyContent;
export const api={
 observeContent(cb,fail,includeHidden){
  notifyContent=()=>cb(structuredClone(Object.fromEntries(Object.entries(published).filter(([,d])=>includeHidden||d.published))));
  queueMicrotask(notifyContent);return ()=>{notifyContent=null;};
 },
 async publishContent(section,values,expectedRevision=0){
  if(!user||profile.role!=='admin')throw {code:'permission-denied'};
  const previous=published[section];
  if((previous?.revision||0)!==expectedRevision)throw {code:'content-conflict'};
  const revision=expectedRevision+1,rows=contentHistory.get(section)||[];
  rows.unshift({id:String(revision),values:contentValues(section,previous?.values),revision,changedAt:offerTime(),changedBy:user.uid});
  contentHistory.set(section,rows);
  published[section]={values:structuredClone(values),revision,published:section!=='announcement'||values.enabled};
  notifyContent?.();return structuredClone(published[section]);
 },
 async contentHistory(section){return structuredClone(contentHistory.get(section)||[]);},
 async offers(){return [...offers].reverse();},async createOffer(data){const id="manual-"+offers.length;offers.push({...manualOffer(data),id,ownerId:data.ownerId,sequence:offers.length+1,status:"issued",createdAt:offerTime()});return id;},async offerStatus(id,status){offers.find(o=>o.id===id).status=status;},
 async discountClaim(){return claim;},async discountClaims(){return claim?[claim]:[];},async promoCodes(){return [...codes];},
 async generateCodes(percent,count){const result=[];for(let i=0;i<count;i++){const id=generateCode(percent);codes.push({id,percent,year:2027,usedBy:''});result.push(id);}return result;},
 async checkPromo(value){const c=codes.find(c=>c.id===normalizeCode(value)&&!c.usedBy);if(!c)throw {code:'promo-invalid'};return {code:c.id,percent:c.percent};},
 async guestRegistration(){return guestRegistration;},async guestRegistrations(){return guestRegistration?[{id:base.id,...guestRegistration}]:[];},async registerGuest(data){redeem(data,'guestRegistrations');autoOffer('guestRegistrations',data);guestRegistration={...data,status:'submitted'};},async reviewGuest(id,status){guestRegistration.status=status;},
 async savedSessions(){return [...saved];},async saveSession(id,value){saved=value?[...saved,id]:saved.filter(s=>s!==id);localStorage.setItem('mock-saved',JSON.stringify(saved));},
 async readNotifications(){return [...reads];},async markRead(id){reads.push(id);},
 observeNotifications(role,cb){noticeCallback=cb;setTimeout(notify,0);return ()=>{noticeCallback=null;};},
 async sentNotifications(){return [...notices];},async sendNotification(data,audiences){for(const audience of audiences)notices.unshift({...data,audience,id:'notice-'+notices.length});notify();},async removeNotification(id){notices=notices.filter(n=>n.id!==id);notify();},
 observeAuth(cb){authCallback=cb;setTimeout(()=>cb(user),0);return ()=>{};},
 observeProfile(uid,cb){profileCallback=cb;setTimeout(()=>cb(profile),0);return ()=>{};},
 async login(email,password){if(password==='incorrect')throw {code:'auth/invalid-credential'};user={uid:base.id,email,emailVerified:false};authCallback(user);},
 async register(data){profile={...base,...data,status:'pending'};user={uid:base.id,email:data.email,emailVerified:false};authCallback(user);},
 async completeProfile(data){profile={...base,...data,status:'pending'};profileCallback(profile);},
 async reset(){},async refresh(){return user;},async logout(){user=null;authCallback(null);},
 async saveProfile(data){profile={...profile,...data};profileCallback(profile);},
 observeProgramme(cb){programmeCallback=cb;setTimeout(programmeNotify,0);return ()=>{programmeCallback=null;};},
 async publishSession(id,data,expectedRevision=0){
  if(!user||profile.role!=='admin')throw {code:'permission-denied'};
  id=id||'session-'+sessionCounter++;
  const current=sessions.find(s=>s.id===id);
  if((current?.revision||0)!==expectedRevision)throw {code:'programme-conflict'};
  const before=current||demoSessions.find(s=>s.id===id),revision=expectedRevision+1;
  if(before){const rows=history.get(id)||[];rows.unshift({id:String(revision),data:sanitizeSession(before),revision,changedAt:offerTime(),changedBy:user.uid});history.set(id,rows);}
  const next={id,...sanitizeSession(data),revision,updatedAt:offerTime(),updatedBy:user.uid};
  sessions=current?sessions.map(s=>s.id===id?next:s):[...sessions,next];programmeNotify();return id;
 },
 async sessionHistory(id){return structuredClone(history.get(id)||[]);},
 async sessions(){return structuredClone(sessions);},async addSession(data){return api.publishSession(null,data);},async editSession(id,data){return api.publishSession(id,data,sessions.find(s=>s.id===id)?.revision||0);},async removeSession(id){sessions=sessions.filter(s=>s.id!==id);programmeNotify();},
 async presenters(){return structuredClone(presenters);},async addPresenter(data){const id='presenter-'+presenters.length;presenters.push({...data,id});programmeNotify();return id;},async editPresenter(id,data){presenters=presenters.map(p=>p.id===id?{...p,...data}:p);programmeNotify();},async removePresenter(id){presenters=presenters.filter(p=>p.id!==id);programmeNotify();},
 async users(){return [...users];},async updateUser(uid,data){users=users.map(u=>u.id===uid?{...u,...data}:u);},
 async submissions(){return [...submissions];},async submission(){return submission;},async submit(data){redeem(data,'submissions');autoOffer('submissions',data);submission={...data,id:base.id,status:'submitted'};submissions=[submission];},async review(){},async reviewFee(id,feeStatus){submissions=submissions.map(s=>s.id===id?{...s,feeStatus}:s);submission=submissions.find(s=>s.id===base.id);},
 async certificateSettings(){return settings;},async saveCertificate(data){settings=data;}
};

function redeem(data,target){if(!data.promoCode)return;if(claim){if(claim.code!==data.promoCode||claim.target!==target)throw {code:'promo-bound'};return;}const code=codes.find(c=>c.id===normalizeCode(data.promoCode)&&!c.usedBy);if(!code)throw {code:'promo-invalid'};code.usedBy=base.id;claim={code:code.id,percent:code.percent,ownerId:base.id,name:base.firstName+' '+base.lastName,email:base.email,year:2027,target};}
// Test-only hook: simulate a second administrator publishing while a form is open.
window.__programmeTest={async concurrentEdit(id,changes){const before=sessions.find(s=>s.id===id)||demoSessions.find(s=>s.id===id);await api.publishSession(id,{...before,...changes},before?.revision||0);}};

window.__contentTest={concurrentEdit(section,changes){
 const doc=published[section];
 return api.publishContent(section,{...contentValues(section,doc?.values),...changes},doc?.revision||0);
}};
