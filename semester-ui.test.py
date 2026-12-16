from playwright.sync_api import sync_playwright
import pathlib, json
INIT = r"""
(()=>{
const q=(t,c)=>({Question:t,OptionA:'a',OptionB:'b',OptionC:'c',OptionD:'d',CorrectAnswer:c||'A',Explanation:'e'});
window.__store={
 students:{S1:{StudentID:'S1',Name:'Ali Raza',Email:'a@x.com',Status:'Approved',Class:'BSN - Semester 3',Photo:'data:image/png;base64,iVBORw0KGgo='},S2:{StudentID:'S2',Name:'Sana',Status:'Approved',Class:'BSN - Semester 4'}},
 quizSettings:{'Pharm Quiz 1':{QuizName:'Pharm Quiz 1',Semester:'3',ReviewStatus:'Published',Active:true,Subject:'Pharmacology',DurationMinutes:20,AllowMultipleAttempts:true},'MedSurg Quiz 2':{QuizName:'MedSurg Quiz 2',Semester:'3',ReviewStatus:'Published',Active:true,Subject:'MedSurg',DurationMinutes:15,AllowMultipleAttempts:true},'Pharm Quiz 4':{QuizName:'Pharm Quiz 4',Semester:'4',ReviewStatus:'Published',Active:true,Subject:'Pharmacology-II',DurationMinutes:25,AllowMultipleAttempts:true}},
 quizzes:{'Pharm Quiz 1':{questions:[q('a1'),q('a2')]},'MedSurg Quiz 2':{questions:[q('b1')]},'Pharm Quiz 4':{questions:[q('c1'),q('c2'),q('c3')]}},
 results:{R1:{ResultID:'R1',StudentID:'S1',StudentName:'Ali Raza',QuizName:'Pharm Quiz 1',Subject:'Pharmacology',Semester:'3',Score:8,TotalQuestions:10,Percentage:80,CorrectAnswers:8,WrongAnswers:2,SkippedAnswers:0,Date:'2026-10-01',Time:'10:00:00'},R2:{ResultID:'R2',StudentID:'S1',StudentName:'Ali Raza',QuizName:'MedSurg Quiz 2',Subject:'MedSurg',Semester:'3',Score:7,TotalQuestions:10,Percentage:70,CorrectAnswers:7,WrongAnswers:3,SkippedAnswers:0,Date:'2026-10-05',Time:'10:00:00'}},
 semesterRequests:{},semesterLog:{},notifications:{},settings:{},submissionLocks:{}};
const walk=p=>p.split('/').filter(Boolean);
const get=p=>{let o=window.__store;for(const k of walk(p)){if(o==null)return null;o=o[k]}return o===undefined?null:o};
const put=(p,v,m)=>{if(m){Object.keys(v).forEach(x=>put(p+'/'+x,v[x],false));return}const ks=walk(p);let o=window.__store;for(let i=0;i<ks.length-1;i++){o=o[ks[i]]=o[ks[i]]||{}}o[ks[ks.length-1]]=v};
window.db={ref:p=>({once:async()=>{const v=get(p);return{val:()=>v===null?null:JSON.parse(JSON.stringify(v)),exists:()=>v!==null}},set:async v=>put(p,JSON.parse(JSON.stringify(v)),false),update:async v=>put(p,v,true),transaction:async f=>{const c=get(p);const n=f(c);if(n===undefined)return{committed:false};put(p,n,false);return{committed:true}}})};
})();
"""
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1280,'height':860})
    pg.add_init_script(INIT)
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith('http') else r.continue_())
    pg.route("**/firebase-init.js", lambda r: r.fulfill(body="", content_type="text/javascript"))
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://'+str(pathlib.Path('index.html').resolve())); pg.wait_for_timeout(600)
    ok=lambda c,m:(print(('PASS ' if c else 'FAIL ')+m))
    pg.evaluate("""()=>{window.db=window.db; fbRequireAdmin=async()=>({ok:true});
      Session.setStudent({studentId:'S1',name:'Ali Raza',email:'a@x.com',className:'BSN - Semester 3',photo:'',status:'Approved'}); applyStudentSessionToUI(); navigate('student-semester');}""")
    pg.wait_for_timeout(900); pg.screenshot(path='/tmp/u1.png')
    ok(pg.inner_text('#semChip')=='Semester 3','chip shows Semester 3')
    pg.click('#fxSemBtn'); pg.wait_for_timeout(700)
    ok('waiting for admin approval' in pg.inner_text('#semBody'),'request sent -> pending message')
    # admin approves (real backend)
    res=pg.evaluate("""async()=>{const id=Object.keys(__store.semesterRequests)[0];return await apiCall('fxDecideSemester',{requestId:id,decision:'Approved'})}""")
    ok(res['success'],'admin approved: '+res['message'])
    snap0=pg.evaluate("JSON.stringify({s:__store.students,r:__store.results,q:__store.quizSettings})")
    # student opens dashboard -> celebration
    pg.evaluate("navigate('student-dashboard')"); pg.wait_for_timeout(1500)
    ok(pg.evaluate("!!document.querySelector('.fx-celebrate')"),'celebration screen shown after approval')
    pg.screenshot(path='/tmp/u2.png')
    pg.click('#fxSkip'); pg.wait_for_timeout(600)
    ok(pg.inner_text('#semChip')=='Semester 4','chip updated to Semester 4 automatically')
    ok(pg.inner_text('#studentSidebarClass')=='BSN - Semester 4','sidebar class updated everywhere: '+pg.inner_text('#studentSidebarClass'))
    # quizzes in current semester
    pg.evaluate("navigate('student-quizzes')"); pg.wait_for_timeout(800)
    names=pg.evaluate("[...document.querySelectorAll('#studentQuizGrid .quiz-card h3')].map(e=>e.textContent)")
    ok(names==['Pharm Quiz 4'],'CURRENT quizzes = %s'%names)
    ok(pg.evaluate("document.querySelectorAll('#studentQuizGrid .start-quiz-btn').length")==1,'Start button available in current semester')
    # switch to previous semester via the dropdown
    pg.evaluate("navigate('student-semester')"); pg.wait_for_timeout(700)
    opts=pg.evaluate("[...document.querySelectorAll('#semSwitch option')].map(o=>o.textContent)")
    print('dropdown:',opts)
    pg.select_option('#semSwitch','3'); pg.wait_for_timeout(900)
    ok(pg.evaluate("!document.getElementById('semViewBanner').classList.contains('hidden')"),'read-only banner visible')
    pg.screenshot(path='/tmp/u3.png')
    pg.evaluate("navigate('student-quizzes')"); pg.wait_for_timeout(800)
    names=pg.evaluate("[...document.querySelectorAll('#studentQuizGrid .quiz-card h3')].map(e=>e.textContent)")
    ok(sorted(names)==['MedSurg Quiz 2','Pharm Quiz 1'],'PREVIOUS (Sem 3) quizzes = %s'%names)
    ok(pg.evaluate("document.querySelectorAll('#studentQuizGrid .start-quiz-btn').length")==0,'no Start button in previous semester (read-only)')
    pg.screenshot(path='/tmp/u4.png')
    pg.evaluate("navigate('student-dashboard')"); pg.wait_for_timeout(1200)
    kp=pg.evaluate("[...document.querySelectorAll('#studentChartsWrap .kpi b')].map(e=>e.textContent)")
    ok(kp and kp[0]=='2','dashboard charts for Semester 3 show 2 attempts: %s'%kp)
    # back to current
    pg.evaluate("navigate('student-semester')"); pg.wait_for_timeout(600); pg.select_option('#semSwitch','current'); pg.wait_for_timeout(700)
    ok(pg.evaluate("document.getElementById('semViewBanner').classList.contains('hidden')"),'back to current: banner hidden')
    pg.evaluate("navigate('student-results')"); pg.wait_for_timeout(700)
    ok(pg.evaluate("(document.querySelector('#studentSectionResults').innerText||'').includes('Pharm Quiz 1')")==False,'current results do not include Semester 3 attempts')
    snap1=pg.evaluate("JSON.stringify({s:__store.students,r:__store.results,q:__store.quizSettings})")
    ok(snap0==snap1,'switching semesters changed no student/quiz/result data')
    # a stale session must not be able to move enrolment via profile
    pg.evaluate("""async()=>{await apiCall('updateStudentProfile',{studentId:'S1',name:'Ali Raza',class:'BSN - Semester 3'})}"""); pg.wait_for_timeout(300)
    ok(pg.evaluate("__store.students.S1.Class")=='BSN - Semester 4','profile save cannot revert enrolled semester')
    print('page errors:',[e for e in errs if 'firebase' not in e][:3]); b.close()
