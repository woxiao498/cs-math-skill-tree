/* 本轮回归：node test-update.js（只用 Node 内置库；浏览器交互另测） */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const nodes = new Map();
const document = {
  body: { classList: { add(){}, remove(){}, toggle(){} } },
  getElementById(id){
    if (!nodes.has(id)) nodes.set(id, { dataset: {}, innerHTML: '', textContent: '', style: {}, addEventListener(){}, focus(){} });
    return nodes.get(id);
  },
  querySelector(){ return null; },
  querySelectorAll(){ return []; },
  addEventListener(){}
};
const storage = new Map([['gd-math-skill-tree-v2', JSON.stringify({
  lit: ['p2', 'p3', 'p5', 'f1'],
  wrong: [{ sid: 'f1', qi: 0 }, { sid: 'f1', qi: 2 }, { sid: 'f2', qi: 3, rev: 1 }],
  pitDone: { 'sqrt-domain': { 'f1:0': true, 'f1:2': true } }
})]]);
const ctx = vm.createContext({
  assert, document, window: { innerWidth: 1400, addEventListener(){} },
  location: { search: '', hash: '#about' },
  localStorage: { getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v) }
});
for (const file of ['data.js', 'soft-pre.js', 'videos.js', 'quiz.js', 'pits.js', 'lessons/lessons.all.js', 'widgets.js', 'cheatsheet.js', 'app.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx,{ filename: file });
}
vm.runInContext(`
  assert.equal(state.view, 'about');
  assert.match(document.getElementById('main').innerHTML, /有逐题统计的：[\\s\\S]*还在估算的：/);
  assert.equal(state.lit.has('f1'), true);
  assert.deepEqual(state.wrong.map(w => w.sid + ':' + w.qi), ['f1:0', 'f2:3']);
  assert.equal(pitQuestionKey('f1', 0), 'f1:0');
  assert.equal(pitQuestionKey('f1', 2), 'f1:2:v1');
  renderPitDetail('sqrt-domain');
  assert.match(document.getElementById('main').innerHTML, /1 \\/ [0-9]+ 道做过并答对/);
  applyImport({ wrong: [{ sid: 'f1', qi: 2 }, { sid: 'f2', qi: 4, rev: 1 }] }, false);
  assert.deepEqual(state.wrong.map(w => w.sid + ':' + w.qi), ['f1:0', 'f2:3', 'f2:4']);
  state.mock = {
    done: true, paper: { choice: [{ sid: 'f1', i: 2, q: QUIZ.f1[2] }], fill: [{}, {}], solve: [{pts:12}, {pts:14}] },
    ans: [QUIZ.f1[2].a], fillSelf: [true, null], solveSelf: [false, true]
  };
  assert.deepEqual(mockScore(), { pts:24, rightChoice:1, choicePts:5, fillPts:5, solvePts:14 });
  renderMock();
  const main = document.getElementById('main');
  assert.match(main.innerHTML, /本次估分/);
  assert.match(main.innerHTML, /没写出来的步骤不算/);
  assert.doesNotMatch(main.innerHTML, /及格线/);
  assert.match(main.innerHTML, /data-mock-fill/);
  state.mock.done = false;
  state.mock.left = 7200;
  renderMock();
  assert.match(main.innerHTML, /交卷后自评/);
  assert.doesNotMatch(main.innerHTML, /data-mock-fill|data-mock-solve|看标准答案/);
  state.mock = { done:true, basic:true, paper:{choice:state.mock.paper.choice,fill:[],solve:[]},ans:state.mock.ans,fillSelf:[],solveSelf:[] };
  renderMock();
  assert.match(main.innerHTML, /地基卷结果/);
  assert.doesNotMatch(main.innerHTML, /本次估分|mk-est-note/);
  const lessons = Object.values(LESSONS_BY_SKILL).flat();
  assert.equal(lessons.length, 302);
  for (const s of SKILLS){
    state.selected = s.id;
    renderPanel();
    const html = document.getElementById('panel').innerHTML;
    assert.equal((html.match(/class="pt-body"/g) || []).length, s.pts.length);
    for (const point of LESSONS_BY_SKILL[s.id]){
      assert.ok(html.includes(escHtml(point.t)));
      const expected = point.body.replace(/\\s/g, '');
      const actual = unescHtml(html.replace(/<[^>]+>/g, '')).replace(/\\s/g, '');
      assert.ok(actual.includes(expected), s.id + ' ' + point.t);
    }
  }
  assert.equal(mathText('0 &lt; x &lt; 1'), '0<x<1');
  assert.equal(mathText('x^2 − 1'), mathText('x²-1'));
  state.wrong = [];
  scheduleWrong('p1', 0, false);
  for (let i = 0; i < 4; i++){
    scheduleWrong('p1', 0, true);
    assert.equal(state.wrong[0].stage, i);
    state.wrong[0].due = Date.now() - 1;
    scheduleWrong('p1', 0, true);
  }
  assert.equal(state.wrong.length, 0);
  const draft = {sid:'p1', i:1, answers:[0,null,null], order:[1,2,0]};
  assert.equal(restoreQuiz(draft).i, 1);
  assert.equal(restoreQuiz({...draft, order:[0,0,1]}), null);
  assert.equal(restoreQuiz({...draft, revisions:[-1,0,0]}), null);
  assert.equal(validBackup({foo:1}), false);
  assert.equal(validBackup({lit:[],goal:'constructor'}), false);
  assert.equal(validBackup({lit:[],unlit:[null]}), false);
  assert.equal(validBackup({lit:['p1'],goal:'c3',unlit:['p2']}), true);
  assert.equal(validBackup({lit:[],wrong:[null]}), false);
  assert.equal(validBackup({lit:[],wrong:[],stats:{p1:{right:1,total:3}}}), true);
  state.goal = 'c3';
  assert.ok(!goalPath().includes('c2'));
  assert.ok(goalPath().includes('c1'));
  state.lit = new Set(['p1']);
  assert.equal(pickTodaySkill(), 'c1');
  assert.equal(routeFromHash('#%'), null);
  assert.equal(routeFromHash('#prep~p1').sel, 'p1');
  assert.equal(routeFromHash('#prep~c1').sel, null);
  renderPapers();
  assert.match(main.innerHTML, /data-mock-start="basic"/);
  assert.match(main.innerHTML, /data-mock-start="full"/);
  assert.match(main.innerHTML, /data-go="paper"/);
  assert.match(main.innerHTML, /data-go="cheatsheet"/);
  renderCheatsheet();
  assert.equal((main.innerHTML.match(/class="cs-sec"/g) || []).length, 12);
  assert.match(renderSkillWidget('s3'), /data-widget="interval"/);
  assert.match(renderSkillWidget('f5'), /data-widget="parabola"/);
  assert.match(renderSkillWidget('t1'), /data-widget="unitcircle"/);
  assert.match(renderSkillWidget('g8'), /data-widget="linecircle"/);
  assert.equal(routeFromHash('#cheatsheet').view, 'cheatsheet');
  for (let i=0;i<50;i++){
    const paper = buildPaper('normal');
    assert.equal(paper.choice.length,15);
    assert.equal(paper.fill.length,5);
    assert.equal(paper.solve.length,4);
    assert.equal(paper.solve.reduce((sum,q) => sum + (q.pts || 12),0),50);
  }
`, ctx);
console.log('✓ 讲义、检索、做题草稿、复习排期、学习目标、进度文件、换题兼容、组卷及估分回归通过');
