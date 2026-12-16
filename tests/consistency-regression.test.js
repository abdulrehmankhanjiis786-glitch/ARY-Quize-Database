const fs=require('fs');
const now=new Date(), mk=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'), T=mk(now);
const det=(st,q)=>({question:q,optionA:'a',optionB:'b',optionC:'c',optionD:'d',correctAnswer:'A',selected:st==='Correct'?'A':'B',status:st});
const store={students:{S1:{StudentID:'S1',Name:'Ali',Status:'Approved',Class:'BSN - Semester 4',Photo:'x'}},
 quizSettings:{A:{ReviewStatus:'Published',Semester:'4',CreatedDate:T},B:{ReviewStatus:'Published',Semester:'4',CreatedDate:T},C:{ReviewStatus:'Published',Semester:'3',CreatedDate:T},D:{ReviewStatus:'Draft',Semester:'4',CreatedDate:T}},
 results:{R1:{ResultID:'R1',StudentID:'S1',QuizName:'A',Semester:'4',Percentage:90,Score:9,Date:T,Time:'10:00:00',AnswerDetails:[det('Incorrect','q1'),det('Correct','q2')]},R2:{ResultID:'R2',StudentID:'S1',QuizName:'C',Semester:'3',Percentage:50,Score:5,Date:T,Time:'10:00:00',AnswerDetails:[det('Incorrect','old')]}},
 semesterLog:{},settings:{consistency:{Threshold:50,OpenToAll:false}},personalBank:{}};
const walk=p=>p.split('/').filter(Boolean);
const get=p=>{let o=store;for(const k of walk(p)){if(o==null)return null;o=o[k]}return o===undefined?null:o};
const put=(p,v,m)=>{if(m){Object.keys(v).forEach(x=>put(p+'/'+x,v[x],false));return}const ks=walk(p);let o=store;for(let i=0;i<ks.length-1;i++){o=o[ks[i]]=o[ks[i]]||{}}o[ks[ks.length-1]]=v};
global.db={ref:p=>({once:async()=>{const v=get(p);return{val:()=>v,exists:()=>v!==null}},set:async v=>put(p,v,false),update:async v=>put(p,v,true)})};global.window={};
(0,eval)(['firebase-backend.js','firebase-backend-2.js','firebase-features.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n')+";global.A=FIREBASE_ACTIONS;");
const ok=(c,m)=>{if(!c)throw new Error('FAIL: '+m);console.log('ok -',m)};
(async()=>{
 let c=(await A.fxMyConsistency({studentId:'S1'})).data; ok(c.current.eligible===2&&c.current.attempted===1&&c.current.pct===50,'current consistency: 1/2 Semester-4 quizzes (Sem 3 quiz + draft excluded)');
 ok(c.eligible===true,'meets 50% target -> Question Bank unlocked');
 let p=(await A.fxMyConsistency({studentId:'S1',semester:'3'})).data; ok(p.readOnly===true&&p.current.eligible===1&&p.current.attempted===1,'Semester 3 archive consistency: 1/1');
 ok(p.eligible===true,'benefit status still follows current semester');
 let m=(await A.fxMistakes({studentId:'S1'})).data; ok(m.mistakes.length===1&&m.mistakes[0].question==='q1','Question Bank (current) = Semester 4 mistakes only');
 let m3=(await A.fxMistakes({studentId:'S1',semester:'3'})).data; ok(m3.readOnly&&m3.mistakes.length===1&&m3.mistakes[0].question==='old','Question Bank (Sem 3) = archived mistakes, read-only');
 ok((await A.fxRecordPractice({studentId:'S1',items:[{key:m.mistakes[0].key,correct:true}]})).success!==false,'practice saved in current semester');
 let adm=(await (async()=>{fbRequireAdmin=async()=>({ok:true});return A.fxAdminConsistency({})})()).data; ok(adm.rows[0].semester==='Semester 4','admin consistency report shows enrolled Semester 4');
 console.log('REGRESSION OK');
})().catch(e=>{console.log(e.message);process.exit(1)});
