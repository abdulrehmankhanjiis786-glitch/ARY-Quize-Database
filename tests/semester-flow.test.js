const fs=require('fs');
const today=new Date(), mk=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'), T=mk(today);
const q=(txt,c)=>({Question:txt,OptionA:'a',OptionB:'b',OptionC:'c',OptionD:'d',CorrectAnswer:c||'A',Explanation:'e'});
const store={
 students:{S1:{StudentID:'S1',Name:'Ali',Status:'Approved',Class:'BSN - Semester 3',Photo:'x'},S2:{StudentID:'S2',Name:'Sana',Status:'Approved',Class:'BSN - Semester 4',Photo:'x'}},
 quizSettings:{Q3a:{QuizName:'Q3a',Semester:'3',ReviewStatus:'Published',Active:true,Subject:'Pharm',AllowMultipleAttempts:true},Q3b:{QuizName:'Q3b',Semester:'3',ReviewStatus:'Published',Active:true,Subject:'MedSurg',AllowMultipleAttempts:true,ExpiryDate:'2020-01-01',ExpiryTime:'00:00'},Q4a:{QuizName:'Q4a',Semester:'4',ReviewStatus:'Published',Active:true,Subject:'Pharm',AllowMultipleAttempts:true},Qu:{QuizName:'Qu',ReviewStatus:'Published',Active:true,Subject:'Gen',AllowMultipleAttempts:true}},
 quizzes:{Q3a:{questions:[q('a1'),q('a2')]},Q3b:{questions:[q('b1')]},Q4a:{questions:[q('c1'),q('c2')]},Qu:{questions:[q('u1')]}},
 results:{R1:{ResultID:'R1',StudentID:'S1',QuizName:'Q3a',Subject:'Pharm',Semester:'3',Percentage:80,Score:8,TotalQuestions:10,Date:'2026-10-01',Time:'10:00:00'},
          R2:{ResultID:'R2',StudentID:'S1',QuizName:'Q3b',Percentage:60,Score:6,TotalQuestions:10,Date:'2026-10-02',Time:'10:00:00',AnswerDetails:[{question:'b1',status:'Incorrect',correctAnswer:'A',selected:'B',optionA:'a',optionB:'b',optionC:'c',optionD:'d'}]},
          R3:{ResultID:'R3',StudentID:'S1',QuizName:'Qu',Percentage:70,Score:7,TotalQuestions:10,Date:'2020-01-01',Time:'10:00:00'}},
 semesterRequests:{},notifications:{},settings:{},semesterLog:{},submissionLocks:{}};
const walk=p=>p.split('/').filter(Boolean);
function get(p){let o=store;for(const k of walk(p)){if(o==null)return null;o=o[k]}return o===undefined?null:o}
function put(p,v,merge){if(merge){Object.keys(v).forEach(x=>put(p+'/'+x,v[x],false));return}const ks=walk(p);let o=store;for(let i=0;i<ks.length-1;i++){o=o[ks[i]]=o[ks[i]]||{}}o[ks[ks.length-1]]=v}
global.db={ref:p=>({once:async()=>{const v=get(p);return{val:()=>v,exists:()=>v!==null}},set:async v=>put(p,v,false),update:async v=>put(p,v,true),transaction:async f=>{const c=get(p);const n=f(c);if(n===undefined)return{committed:false};put(p,n,false);return{committed:true}}})};
global.window={};
(0,eval)(['firebase-backend.js','firebase-backend-2.js','firebase-features.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n')+";global.A=FIREBASE_ACTIONS;global.setAuth=()=>{fbRequireAdmin=async()=>({ok:true});};");
setAuth();
const D=r=>{const x=typeof r==='string'?JSON.parse(r):r;return x};
const ok=(c,m)=>{if(!c)throw new Error('FAIL: '+m);console.log('ok -',m)};
const snap=()=>JSON.stringify({s:store.students,r:Object.keys(store.results).sort(),q:store.quizSettings,qq:store.quizzes});
(async()=>{
 // 1. Student in Semester 3
 let si=D(await A.fxSemesterInfo({studentId:'S1'})).data; ok(si.currentNumber===3&&si.nextNumber===4&&si.authorized.join()==='3,2,1','S1 enrolled in Semester 3; authorized = 3,2,1');
 // 2. Request (server forces NEXT semester, ignoring tampered value)
 let rq=D(await A.fxRequestSemester({studentId:'S1',toSemester:'Semester 7'})); ok(rq.success!==false,'request created');
 const rid=Object.keys(store.semesterRequests)[0]; ok(store.semesterRequests[rid].ToSemester==='Semester 4','server sets target = Semester 4 (tampered Semester 7 ignored)');
 ok(D(await A.fxRequestSemester({studentId:'S1'})).success===false,'second pending request blocked');
 // before approval current view = 3
 let qs=D(await A.getQuizzes({studentId:'S1'})).data.quizzes.map(x=>x.quizName).sort(); ok(qs.join()==='Q3a,Qu','before approval: current(3) = Q3a + untagged (Q3b expired hidden)');
 // 3. Admin approves
 let ap=D(await A.fxDecideSemester({requestId:rid,decision:'Approved'})); ok(ap.success!==false,'admin approved');
 // 4. Actual semester becomes 4 everywhere
 const st=store.students.S1; ok(st.Class==='BSN - Semester 4'&&st.Semester==='Semester 4','student Class + Semester updated to 4');
 ok(Object.values(store.semesterLog.S1).length===1,'upgrade logged in semesterLog');
 ok(store.notifications[Object.keys(store.notifications)[0]].TargetValue==='S1','student notified');
 si=D(await A.fxSemesterInfo({studentId:'S1'})).data; ok(si.currentNumber===4&&si.authorized.join()==='4,3,2,1'&&si.celebration&&si.celebration.RequestID===rid,'info: current 4, authorized 4..1, celebration pending');
 const before=snap(), resBefore=Object.keys(store.results).length;
 // 5. Current semester = Semester 4 content
 let cur=D(await A.getQuizzes({studentId:'S1'})).data; ok(cur.quizzes.map(x=>x.quizName).sort().join()==='Q4a,Qu'&&cur.readOnly===false&&cur.semester===4,'CURRENT view shows only Semester 4 quizzes (+untagged)');
 let curR=D(await A.getStudentResults({studentId:'S1'})).data; console.log('DEBUG',JSON.stringify(curR.results.map(r=>[r.ResultID,r.Semester])),JSON.stringify(store.semesterLog));ok(curR.results.length===0,'CURRENT results empty (no Semester 4 attempts yet)');
 // 6. Previous = Semester 3
 let prev=D(await A.getQuizzes({studentId:'S1',semester:'3'})).data; ok(prev.quizzes.map(x=>x.quizName).sort().join()==='Q3a,Q3b'&&prev.readOnly===true&&prev.quizzes.every(x=>x.readOnly),'PREVIEW Semester 3 shows only Semester 3 quizzes (incl. expired), flagged read-only');
 let prevR=D(await A.getStudentResults({studentId:'S1',semester:'3'})).data; ok(prevR.results.map(r=>r.ResultID).sort().join()==='R1,R2,R3'&&prevR.readOnly===true,'Semester 3 results = R1,R2 and legacy R3 (resolved via upgrade history)');
 ok(D(await A.getStudentResults({studentId:'S1',semester:'3'})).data.results.every(r=>r.Semester==='3'),'every returned result carries Semester');
 // authorization
 ok(D(await A.getQuizzes({studentId:'S1',semester:'5'})).success===false,'Semester 5 (future) refused');
 ok(D(await A.getStudentResults({studentId:'S2',semester:'7'})).success===false,'other student cannot view semesters above their own');
 ok(D(await A.getQuizzes({studentId:'S1',semester:'2'})).data.quizzes.length===0,'Semester 2 allowed, empty');
 // read-only enforcement
 ok(D(await A.getQuizQuestions({quizName:'Q3a',studentId:'S1'})).success===false,'cannot start a Semester 3 quiz after upgrade');
 const sub=D(await A.submitQuiz({studentId:'S1',quizName:'Q3a',answers:[{questionIndex:0,selected:'A'}],attemptStartedAt:'t1'}));ok(sub.success===false&&/read-only/.test(sub.message),'cannot submit a Semester 3 quiz (server-side)');
 ok(D(await A.fxRecordPractice({studentId:'S1',semester:'3',items:[{key:'qx',correct:true}]})).success===false,'Question Bank practice cannot be saved in a previous semester');
 // enrollment unchanged by switching
 ['3','2','1','current',undefined].forEach(async()=>{});
 for(const v of ['3','2','1','current',undefined]){await A.getQuizzes({studentId:'S1',semester:v});await A.getStudentResults({studentId:'S1',semester:v});await A.getStudentDashboard({studentId:'S1',semester:v});await A.fxMistakes({studentId:'S1',semester:v}).catch(()=>{});}
 ok(snap()===before&&Object.keys(store.results).length===resBefore,'switching semesters changed NO student/quiz/result data');
 ok(store.students.S1.Class==='BSN - Semester 4','enrollment still Semester 4 after switching');
 // new attempt in current semester stores Semester 4
 let s4=D(await A.submitQuiz({studentId:'S1',quizName:'Q4a',answers:[{questionIndex:0,selected:'A'},{questionIndex:1,selected:'B'}],attemptStartedAt:'t2'}));ok(s4.success!==false,'Semester 4 quiz can be attempted');
 const nr=Object.values(store.results).find(r=>r.QuizName==='Q4a'); ok(nr.Semester==='4','new result stored with Semester "4"');
 curR=D(await A.getStudentResults({studentId:'S1'})).data; ok(curR.results.length===1&&curR.results[0].QuizName==='Q4a','CURRENT results now = the Semester 4 attempt only');
 prevR=D(await A.getStudentResults({studentId:'S1',semester:'3'})).data; ok(prevR.results.length===3,'Semester 3 results untouched (still 3)');
 let dash=D(await A.getStudentDashboard({studentId:'S1'})).data; ok(dash.quizzesTaken===1&&dash.semester===4,'dashboard scoped to Semester 4');
 // leaderboard scoped
 let lb=D(await A.fxPeriodLeaderboard({period:'overall',studentId:'S1'})).data; ok(lb.rows.length===1&&lb.rows[0].studentId==='S1','current-semester leaderboard only includes Semester 4 results');
 let lb3=D(await A.fxPeriodLeaderboard({period:'overall',studentId:'S1',semester:'3'})).data; ok(lb3.rows.length===1,'Semester 3 leaderboard (archive) computed from Semester 3 results');
 // backfill
 const bf=D(await A.fxBackfillSemesters({})); ok(store.results.R2.Semester==='3'&&store.results.R3.Semester==='3','backfill tagged legacy results with their semester');
 ok(store.quizzes.Q4a.questions[0].Semester==='4'&&store.quizzes.Q3a.questions[1].Semester==='3','backfill tagged questions with quiz semester');
 // outdated request
 await A.fxRequestSemester({studentId:'S2'}); const r2=Object.keys(store.semesterRequests).pop(); await A.fxSetStudentSemester({studentId:'S2',semester:'5'});
 ok(D(await A.fxDecideSemester({requestId:r2,decision:'Approved'})).success===false,'outdated request cannot be approved');
 ok(store.students.S2.Class==='BSN - Semester 5','admin manual assign updates Class too');
 console.log('ALL SEMESTER TESTS PASSED');
})().catch(e=>{console.log(e.message);process.exit(1)});
