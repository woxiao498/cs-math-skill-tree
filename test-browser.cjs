// 可选回归测试，需本机已安装 Playwright 和 Chromium。用独立上下文离线运行。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const file = process.argv[2] || path.join(__dirname, 'index.html');
const url = pathToFileURL(path.resolve(file)).href;

async function testSite(browser, width){
  const mobile = width < 600;
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 844 : 900 },
    isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce'
  });
  const errors = [];
  page.setDefaultTimeout(7000);
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https?:/, route => route.abort());
  const first = selector => page.locator(selector).first();
  const click = selector => first(selector).click();
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem(KEY)));
  const next = () => click('[data-quiz-next]');
  async function answer(correct){
    const key = await page.evaluate(() => {
      const z = state.quiz;
      return QUIZ[z.sid][z.order?.[z.i] ?? z.i].a;
    });
    const index = correct ? key : (key + 1) % 4;
    if (mobile) await click('[data-quiz-opt="' + index + '"]');
    else await page.keyboard.press(String(index + 1));
    await first(correct ? '.fb-ok' : '.fb-no').waitFor();
  }

  try {
    await page.goto(url);
    assert.equal(await page.locator('.dom-card[data-dom]').count(), 11);
    // 模拟系统分享，不实际发送或改写剪贴板。
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'share', {
        value: async data => { window.testShare = data.url; }
      });
    });
    await click('#btn-more');
    await click('#btn-share');
    assert.equal(await page.evaluate(() => window.testShare),
      'https://woxiao498.github.io/cs-math-skill-tree/');
    assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true);
    await click('[data-part="4"]');
    assert.match(await first('.fraction-eq').innerText(), /50%/);
    await click('[data-dom=func]');
    await click('[data-skill=f1]');
    assert.equal(await page.locator('#panel .pt-body').count(), 4);
    await click('.panel-close');
    await click('#btn-home');
    await click('.focus [data-goto-skill]');
    await click('[data-act=quiz]');

    // 未完成的挑战要保留题序、当前题和已给出的反馈。
    await answer(false);
    await page.reload();
    await first('.fb-no').waitFor();
    await next();
    const draft = (await read()).quiz;
    assert.equal(draft.i, 1);
    await click('[data-quiz-quit]');
    await page.reload();
    await click('[data-resume]');
    assert.deepEqual((await read()).quiz.order, draft.order);
    assert.equal((await read()).quiz.i, 1);
    await answer(false);
    await next();
    await answer(true);
    await next();
    await click('[data-redo-wrong]');
    await answer(true);
    await page.reload();
    await next();
    const record = await read();
    assert.equal(record.progress.p1.tries, 1);
    assert.equal(record.stats.p1.total, 3);
    assert.ok(record.lit.includes('p1'));
    assert.match(await first('.qr-line').innerText(), /首次答对 1 道.*2 \/ 3/);

    await click('[data-go=wrong]');
    assert.equal(await page.locator('.wa:visible').count(), 0);
    await click('[data-batch=all]');
    await answer(true);
    await next();
    await page.reload();
    await answer(true);
    await next();
    assert.deepEqual((await read()).wrong.map(w => w.stage), [0, 0]);
    await page.evaluate(() => {
      state.wrong.forEach(w => w.due = 1);
      save();
    });
    await page.reload();
    await click('[data-batch=due]');
    await answer(true);
    await next();
    await answer(false);
    await next();
    assert.deepEqual((await read()).wrong.map(w => w.stage), [1, 0]);

    // 在真实 DOM 中核对标题与正文，尤其是带 <、> 的公式。
    const checked = await page.evaluate(() => {
      let count = 0;
      for (const s of SKILLS){
        state.selected = s.id;
        renderPanel();
        const points = document.querySelectorAll('#panel .lesson-point');
        for (const [i, source] of LESSONS_BY_SKILL[s.id].entries()){
          const item = points[i];
          const body = item?.querySelector('.pt-body')?.textContent;
          if (item?.querySelector('.pt-t')?.textContent !== source.t ||
              body?.replace(/\s/g, '') !== source.body.replace(/\s/g, '')){
            throw new Error(s.id + ' 讲义不符 ' + source.t);
          }
          count++;
        }
      }
      return count;
    });
    assert.equal(checked, 302);
    await page.reload();
    await click('#btn-papers');
    await click('[data-mock-start=basic]');
    await click('.mk-opt');
    await click('[data-mk-sheet-toggle]');
    assert.equal(await page.locator('#mk-sheet .mk-cell.done').count(), 1);
    await click('#mk-sheet .mk-cell');
    assert.equal(await page.locator('#mk-sheet').isHidden(), true);
    await page.reload();
    assert.equal((await read()).mock.ans[0], 0);
    assert.equal(await page.evaluate(() => state.mock.done), false);
    await click('[data-mock-submit]');
    await click('[data-modal-act="ok"]');
    await first('.qr-score').waitFor();
    assert.equal((await read()).mock.done, true);

    // 用已过期的截止时间触发自动交卷，不等待实际的 120 分钟。
    await click('.qr-actions [data-go=home]');
    await click('#btn-papers');
    await click('[data-go=paper]');
    assert.equal(await page.locator('.paper .pq').count(), 24);
    await click('[data-mock-start=full]');
    assert.equal(await page.locator('.mk-ans,.mk-self').count(), 0);
    const input = first('[data-mock-text="fill:0"]');
    await input.fill('−1 < x < 4');
    const deadline = (await read()).mock.deadline;
    await page.reload();
    assert.equal(await page.evaluate(() => state.mock.deadline), deadline);
    assert.equal(await input.inputValue(), '−1 < x < 4');
    await page.evaluate(() => {
      state.mock.deadline = Date.now() - 1000;
      save();
    });
    await page.reload();
    await click('[data-check-paper]');
    assert.equal(await page.locator('.mk-check textarea[readonly]').count(), 9);
    assert.equal(await input.inputValue(), '−1 < x < 4');
    await click('[data-mock-fill="0:1"]');
    await page.reload();
    assert.equal(await first('#mk-score').innerText(), '5');
    assert.match(await first('#mk-review-label').innerText(), /8 道待自评/);

    // 下载和上传都留在 Playwright 临时环境内。
    await click('.qr-actions [data-go=home]');
    await click('#btn-more');
    const download = page.waitForEvent('download');
    await click('#btn-export');
    const bytes = fs.readFileSync(await (await download).path());
    const upload = buffer => first('#import-file').setInputFiles({
      name: 'progress.json', mimeType: 'application/json', buffer
    });
    const old = await read();
    await upload(Buffer.from('{"unrelated":true}'));
    assert.match(await first('#ui-modal').innerText(), /格式不正确/);
    await click('[data-modal-act="ok"]');
    assert.deepEqual(await read(), old);
    await click('#btn-stats');
    await click('[data-reset]');
    await click('[data-modal-act="ok"]');
    assert.deepEqual((await read()).lit, []);
    await upload(bytes);
    await click('[data-modal-act="overwrite"]');
    await page.waitForFunction(() => state.lit.has('p1'));
    assert.deepEqual((await read()).stats, old.stats);
    assert.deepEqual((await read()).wrong, old.wrong);

    // 验收 4 个互动教具与考前速查页。
    await click('#btn-more');
    await click('#btn-cheat');
    assert.equal(await page.locator('.cs-sec').count(), 12);
    assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true);
    await page.locator('[data-dom=func]').first().click();
    await click('[data-skill=f5]');
    await click('[data-mw="parabola:a:-1"]');
    assert.match(await first('#panel .mw-readout').innerText(), /最大值/);
    await click('.panel-close');
    await click('#btn-home');
    await click('[data-dom=trig]');
    await click('[data-skill=t1]');
    await click('[data-mw="unitcircle:deg:390"]');
    assert.match(await first('#panel .mw-readout').innerText(), /终边相同/);
    await click('.panel-close');
    await click('#btn-home');
    await click('[data-dom=geo]');
    await click('[data-skill=g8]');
    await click('[data-mw="linecircle:d:5"]');
    assert.match(await first('#panel .mwidget').innerText(), /相切/);
    await click('.panel-close');
    await click('#btn-home');
    await click('[data-dom=set]');
    await click('[data-skill=s3]');
    await click('[data-mw="interval:op:cup"]');
    assert.match(await first('#panel .mw-readout').innerText(), /∪/);
    await click('.panel-close');

    // 搜索解答题弹出的站内解析弹窗，在手机和桌面都必须真实可见并可关闭。
    await first('#search').fill('抛物线');
    await first('[data-paper-q]').click();
    assert.equal(await first('#ui-modal').isVisible(), true);
    assert.match(await first('#ui-modal').innerText(), /参考答案/);
    await click('[data-modal-act="ok"]');
    assert.equal(await first('#ui-modal').isHidden(), true);

    assert.deepEqual(errors, []);
    console.log('✓ ' + width + 'px 讲义、挑战、错题、模拟考、答题卡、教具、速查、弹窗及进度恢复');
  } finally {
    await page.close();
  }
}

// 第二个标签只设了目标时，不能把第一个标签的试卷和上一次挑战覆盖掉。
async function testTabs(browser){
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  context.setDefaultTimeout(7000);
  await context.route(/^https?:/, route => route.abort());
  try {
    const exam = await context.newPage();
    const plan = await context.newPage();
    await Promise.all([exam.goto(url), plan.goto(url)]);
    await exam.locator('.focus [data-start]').click();
    await exam.locator('.opt').first().click();
    await exam.locator('[data-quiz-next]').click();
    await exam.locator('#btn-papers').click();
    await exam.locator('[data-mock-start=full]').click();
    const input = exam.locator('[data-mock-text="fill:0"]');
    await input.fill('3/8');
    await plan.locator('[data-dom=func]').click();
    await plan.locator('[data-skill=f1]').first().click();
    await plan.locator('[data-act=goal]').click();
    await exam.reload();
    assert.equal(await input.inputValue(), '3/8');
    assert.equal(await exam.evaluate(() => state.goal), 'f1');
    await plan.locator('#btn-home').click();
    await plan.locator('[data-resume]').click();
    assert.equal(await plan.evaluate(() => state.quiz.i), 1);
    await plan.locator('.opt').first().click();
    await plan.locator('[data-quiz-next]').click();
    await exam.waitForFunction(() => state.challenge?.i === 2);
    await input.fill('0.375');
    await plan.reload();
    assert.equal(await plan.evaluate(() => state.quiz.i), 2);
    assert.equal(await plan.evaluate(() => state.mock.fillText[0]), '0.375');
    console.log('✓ 两个标签页交替保存目标、挑战和模拟卷');
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1440]) await testSite(browser, width);
    await testTabs(browser);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

