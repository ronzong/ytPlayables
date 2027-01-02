'use strict';
// 只在本机独立测试页设置初始关卡。走原场景启动、放置弹窗及设置按钮流程，不改发布包和玩家档。
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const chrome = require('./lib/chrome.cjs');
const { CdpSession, sleep } = require('./lib/cdp.cjs');
const out = path.join(__dirname, 'state/jigsaw-social');
const url = 'https://127.0.0.1:8020/';
const levels = [26, 27, 7, 12, 21];

function startLevel(level) {
  // 仅在用户模型首次赋值时调整关卡，后续解锁、按钮、分享及评价判断均由原游戏执行。
  Object.defineProperty(window, '__ytJigsaw', { configurable: true, set(game) {
    Object.defineProperty(window, '__ytJigsaw', { value: game, configurable: true, writable: true });
    Object.defineProperty(game, 'user', { configurable: true, set(user) {
      Object.defineProperty(game, 'user', { value: user, configurable: true, writable: true });
      const perEpisode = game.humanReadableNumber(1, 0) - 1;
      user.currentPhysicalLevel.episode = Math.floor((level - 1) / perEpisode);
      user.currentPhysicalLevel.level = (level - 1) % perEpisode;
    } });
  } });
}

function snapshot() {
  const j = window.__ytJigsaw, c = window.__ytJigsawConnector;
  return {
    level: j.user.getHumanReadableNumber(), main: j.environment.isMainScene(),
    popup: j.focusManager.currentWindow()?.name || null,
    disabled: j.flags.nologin && !j.flags.requestsEnabled && c.social.oneOf(c.NONE) && !j.placements.data.checkConnection,
    channels: c.platform.listShareChannels(), review: c.platform.canReview() || !!c.platform.getRateUrl(),
    icons: j.sideBar.availableIcons.map(i => i.constructor.name),
    toolbar: j.toolbar.items.map(i => i.constructor.name)
  };
}

async function check(page, level) {
  const { identifier } = await page.send('Page.addScriptToEvaluateOnNewDocument', {
    source: '(' + startLevel.toString() + ')(' + level + ')'
  });
  const first = page.logs.length;
  try {
    await page.navigate(url);
    await page.waitFor('window.__ytJigsaw?.environment?.isMainScene() && __ytJigsaw.user.getHumanReadableNumber()===' + level, { timeoutMs: 50000 });
    await sleep(4000);
    const state = await page.eval('(' + snapshot.toString() + ')()');
    await page.screenshot(path.join(out, level + '-map.png'));
    console.log(level, JSON.stringify(state));
    assert.equal(state.main, true);
    assert.equal(state.level, level);
    assert.equal(state.popup, null);
    assert.equal(state.disabled, true);
    assert.deepEqual(state.channels, []);
    assert.equal(state.review, false);
    assert.doesNotMatch(state.icons.concat(state.toolbar).join(' '), /Invite|FriendRequest|FriendsList/);
    if (level === 26) {
      // 先确认渠道不可用，再检查误调用也只返回失败且不会阻塞调用方。
      const result = await page.eval(`(async()=>{
        const c=__ytJigsawConnector;
        return Promise.all([
          c.platform.share({channel:'invite'}), c.platform.requestReview(), c.social.login(),
          c.social.request({}).then(code=>code===c.CODE_FAILED),
          new Promise(done=>__ytJigsaw.SocialManager.share('invite','default',done))
        ]);
      })()`);
      assert.deepEqual(result, [false, false, false, true, false]);
      async function click(x,y) {
        for (const type of ['mousePressed','mouseReleased']) {
          await page.send('Input.dispatchMouseEvent', {type,x,y,button:'left',buttons:type==='mousePressed'?1:0,clickCount:1});
          await sleep(160);
        }
      }
      await click(1236,19);
      await page.waitFor('__ytJigsaw.focusManager.currentWindow()?.name==="settingswindow"', {timeoutMs: 10000});
      await sleep(800);
      await page.screenshot(path.join(out, level + '-settings.png'));
      await click(736,176);
      await sleep(1100);
      await click(640,360);
      await page.waitFor('__ytJigsaw.environment.isGameScene() && __ytJigsawState().game?.board?.figures.length>1', {timeoutMs:30000});
      await sleep(2200);
      await page.screenshot(path.join(out, level + '-board.png'));
    }
    const problems = page.logs.slice(first).filter(l => l.kind === 'exception' ||
      /Grab focus: (checkConnection|EnforceSignInWindow|LoadWindowFailureRestart)|\/(sign_in_\w+|rate_window)\//.test(l.text) ||
      (l.kind==='http' && /^(4|5)\d\d /.test(l.text) && !l.text.endsWith('/favicon.ico')));
    assert.deepEqual(problems, []);
    console.log('PASS', level);
  } finally {
    await page.send('Page.removeScriptToEvaluateOnNewDocument', {identifier});
    fs.writeFileSync(path.join(out, level + '.log'), page.logs.slice(first).map(l => l.text).join('\n'));
  }
}

// 单独断开 SDK 脚本，走运行时真实的接口不可用分支。只记录通知，不模拟 SDK 事件或广告结果。
async function checkRewardFailure(page) {
  const text = 'Ads are not available right now, please try again late';
  await page.send('Network.setBlockedURLs', {urls:['https://www.youtube.com/game_api/v1*']});
  await page.send('Page.addScriptToEvaluateOnNewDocument', {source:'(' + startLevel.toString() + ')(26)'});
  await page.navigate(url);
  await page.waitFor('window.__ytJigsaw?.environment?.isMainScene() && __ytJigsaw.allInitialized && !window.ytgame', {timeoutMs:50000});
  await sleep(2500);
  await page.eval(`(()=>{
    const j=__ytJigsaw, original=j.notification.create;
    window.__noticeTest={messages:[],results:[]};
    j.notification.create=function(msg,...args){
      __noticeTest.messages.push(msg);
      return original.call(this,msg,...args);
    };
  })()`);
  for (const attempt of [1,2]) {
    await page.eval(`__ytJigsaw.rewardedAdsManager.playRewarded(undefined,
      ()=>__noticeTest.results.push(true),()=>__noticeTest.results.push(false))`);
    await page.waitFor('__ytJigsaw.notification.current?.msg === ' + JSON.stringify(text), {timeoutMs:5000});
    await sleep(500);
    await page.screenshot(path.join(out, 'ad-failure-' + attempt + '.png'));
    await page.waitFor('!__ytJigsaw.notification.current && !__ytJigsaw.rewardedAdsManager.adIsRunning()', {timeoutMs:10000});
    assert.deepEqual(await page.eval('__noticeTest'), {
      messages: Array(attempt).fill(text), results: Array(attempt).fill(false)
    });
  }
  console.log('PASS 激励接口不可用及重试，每次提示一次且不发奖');
}

(async()=>{
  let info, page;
  try {
    info = await chrome.launch({headless:true,port:9625,userDataDir:path.join(out,'profile')});
    if (info.reused) throw Error('调试端口 9625 已占用');
    page = await CdpSession.attachPage(info.port);
    await page.enableCollect();
    await page.send('Emulation.setDeviceMetricsOverride',{width:1280,height:520,deviceScaleFactor:1,mobile:false});
    for (const level of levels) await check(page, level);
    await checkRewardFailure(page);
  } finally {
    page?.close();
    chrome.kill(info?.proc);
  }
})().catch(e=>{ console.error(e); process.exitCode=1; });
