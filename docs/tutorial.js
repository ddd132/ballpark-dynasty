'use strict';
const DynastyTutorial = (() => {
  const DISMISS_KEY = 'ballpark-dynasty-tut-dismissed-v1';
  const READ_KEY = 'ballpark-dynasty-tut-read-v1';
  let activeTab = 'quickstart';

  const TABS = [
    ['quickstart', '🚀 5 分鐘上手'],
    ['season', '📅 一年球季循環'],
    ['rules', '📋 名單與合約圖解'],
    ['tips', '🧠 攻略與卡關排解'],
    ['reference', '📖 完整規則與聲明'],
  ];

  function readStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeStorage(key, val) {
    try {
      if (val == null) localStorage.removeItem(key);
      else localStorage.setItem(key, val);
    } catch {
      // Ignore storage failures in private browsing.
    }
  }

  function getReadSet() {
    try {
      return new Set(JSON.parse(readStorage(READ_KEY) || '[]'));
    } catch {
      return new Set();
    }
  }

  function markRead(id) {
    const set = getReadSet();
    set.add(id);
    writeStorage(READ_KEY, JSON.stringify([...set]));
  }

  function isDismissed() {
    return readStorage(DISMISS_KEY) === '1';
  }

  function setDismissed(flag) {
    writeStorage(DISMISS_KEY, flag ? '1' : null);
  }

  function checklist(world) {
    if (!world) return [];
    const info = Office.info(world);
    const own = Office.club(world);
    const read = getReadSet();
    const startY = world.startYear || 1995;
    const hasFocus = own.some((p) => p.focusTeam === world.me);
    const trimmed = world.year !== 1995 || world.day > 20 || info.n <= 25;
    const advanced = world.year > startY || world.day > 0 || world.phase !== 'season';
    return [
      {
        id: 'owner',
        done: read.has('owner') || view === 'owner' || view === 'staff',
        title: '1. 查看老闆目標與教練團',
        desc: '先看老闆今年最在意戰績、進季後賽還是省預算，並調整部門專款。',
        action: 'tut-go-owner',
        label: '前往老闆考核',
      },
      {
        id: 'lineup',
        done: read.has('lineup') || hasFocus || !!world.teams[world.me]?.fieldPlan,
        title: '2. 檢視先發與重點培養',
        desc: '到「先發野手／投手調度」安排主力，或點球員設為 ★ 重點培養。',
        action: 'tut-go-field',
        label: '安排先發野手',
      },
      {
        id: 'trim',
        done: trimmed,
        title: world.year === 1995 ? '3. 完成開季縮編（28 → 25 人）' : '3. 確認當季名單與時代規則',
        desc:
          world.year === 1995
            ? '1995 年 5/15 前須從 28 人縮至 25 人；可一鍵預覽教練建議或自行下放。'
            : '開局已依 ' + world.year + ' 年名單編制完成；可隨時按頂部「建立新存檔」切換 1995–2026 任一年份。',
        action: world.year === 1995 ? 'tut-go-trim' : 'tut-open-rules',
        label: world.year === 1995 ? (trimmed ? '已完成縮編' : '預覽縮編建議') : '查看時代規則',
      },
      {
        id: 'advance',
        done: advanced,
        title: '4. 推進日曆並查看戰報',
        desc: '點右上角「＋1 天／＋7 天」開賽，隨時到「戰績與賽程」看逐場比分。',
        action: 'tut-go-stand',
        label: '看戰績與賽程',
      },
      {
        id: 'playbook',
        done: read.has('rules') || read.has('season'),
        title: '5. 掌握規則五與合格報價（QO）',
        desc: '花 2 分鐘看懂 40 人名單、DFA、Rule 5 與真實 MLB 三級制 QO 規則。',
        action: 'tut-open-rules',
        label: '看名詞圖解',
      },
    ];
  }

  function renderBanner() {
    if (typeof w === 'undefined' || !w || w.dismissed || w.phase === 'complete') return;
    const top = document.getElementById('top');
    if (!top) return;
    const old = document.getElementById('tutOnboarding');
    if (old) old.remove();
    if (view !== 'roster') return;
    if (isDismissed()) return;

    const steps = checklist(w);
    const doneCount = steps.filter((s) => s.done).length;
    const pct = Math.round((doneCount / steps.length) * 100);

    const html =
      '<section id="tutOnboarding" class="tutBanner" aria-label="新手總經理上任引導">' +
      '<div class="tutBannerHead">' +
      '<div class="tutBannerTitle">' +
      '<span class="tutEyebrow">GM ONBOARDING · 新任總經理上任清單</span>' +
      '<h3>第一次玩職棒王朝？跟著這 5 步快速上手</h3>' +
      '<p>你是球團總經理，負責名單升降、薪資合約、交易選秀與球團投資；日常調度與比賽模擬可放心交給教練團。</p>' +
      '</div>' +
      '<div class="actions">' +
      '<button type="button" class="go" data-tut="open-quickstart">開啟完整玩法教學</button>' +
      '<button type="button" data-tut="dismiss">' +
      (doneCount === steps.length ? '完成並收起' : '暫時收起') +
      '</button>' +
      '</div>' +
      '</div>' +
      '<div class="tutProgressRow">' +
      '<span>上任進度：<b>' +
      doneCount +
      ' / ' +
      steps.length +
      '</b></span>' +
      '<div class="tutProgressTrack" aria-hidden="true"><i class="tutProgressFill" style="width:' +
      pct +
      '%"></i></div>' +
      '<span>' +
      pct +
      '%</span>' +
      '</div>' +
      '<div class="tutSteps">' +
      steps
        .map(
          (s, idx) =>
            '<article class="tutStep' +
            (s.done ? ' done' : '') +
            '">' +
            '<div class="tutStepTop">' +
            '<span class="tutCheck" aria-hidden="true">' +
            (s.done ? '✓' : idx + 1) +
            '</span>' +
            '<div class="tutStepBody"><b>' +
            esc(s.title) +
            '</b><small>' +
            esc(s.desc) +
            '</small></div>' +
            '</div>' +
            '<div class="tutStepActions">' +
            '<button type="button" class="' +
            (s.done ? '' : 'go') +
            '" data-tut="' +
            s.action +
            '">' +
            esc(s.label) +
            '</button>' +
            '</div>' +
            '</article>',
        )
        .join('') +
      '</div>' +
      '</section>';

    top.insertAdjacentHTML('beforeend', html);
  }

  function tabContent(tabId) {
    if (tabId === 'quickstart') {
      return (
        '<div class="tutPanel">' +
        '<p class="tutLead"><strong>一句話看懂玩法：</strong>你可以自由選擇 <b>1995 至 2026 任一歷史球季</b>開局（按頂部「建立新存檔」切換年份與球團），扮演球團「總經理（GM）」。你決定<b>誰留在一軍、誰進 40 人名單、交易與自由市場簽誰、球團專款怎麼配</b>；系統用逐球引擎模擬全聯盟每場比賽，一路執教至 <b>2026 球季世界大賽結束並結算王朝總評</b>！</p>' +
        '<h3>開局前 5 分鐘必做 4 件事</h3>' +
        '<div class="tutCards">' +
        '<article class="tutCard"><div class="tutCardHead"><b>步驟 1｜自選開局年份與球團</b><span class="tutTag ivy">1995–2026</span></div><p>點擊頂部<b>「建立新存檔」</b>即可任選 1995–2026 開局（1995–97 為 28 隊，1998 起為 30 隊；2026 採用最新 40 人與農場名單）。不同年代會自動套用真實聯盟規則！</p></article>' +
        '<article class="tutCard"><div class="tutCardHead"><b>步驟 2｜認識老闆目標與專款</b><span class="tutTag ivy">球團營運</span></div><p>先到<b>「球團營運 → 老闆考核」</b>看本季目標，再到<b>「教練與主管」</b>分配獨立的管理專款，強化打擊、投球、農場、醫療或球探部門。</p></article>' +
        '<article class="tutCard"><div class="tutCardHead"><b>步驟 3｜名單與重點培養</b><span class="tutTag warn">陣容調度</span></div><p>在<b>「球員名單」</b>點任何球員姓名即可看球探雷達、合約與操作按鈕。把年輕主力標為<b>「★ 重點培養」</b>優先出賽；若從 <b>1995</b> 開局，記得在 5/15 前由 28 人縮編至 25 人。</p></article>' +
        '<article class="tutCard"><div class="tutCardHead"><b>步驟 4｜推進賽季直到 2026 完結</b><span class="tutTag">右上角推進</span></div><p>點右上角<b>「＋1 天」</b>、<b>「＋7 天」</b>或<b>「推進至季末」</b>。遇到選秀、國際簽約或名單異動日曆會自動暫停。2026 季後賽結束並按結算後即正式完結王朝。</p></article>' +
        '</div>' +
        '<h3>頂部 5 大分區速查地圖</h3>' +
        '<div class="tutTableWrap"><table class="tutTable"><thead><tr><th>主分類</th><th>裡面有什麼？</th><th>什麼時候常用？</th></tr></thead><tbody>' +
        '<tr><td><b>陣容調度</b></td><td>球員名單、先發野手、投手調度、年度養成報告</td><td>調整一軍／40 人／農場、排輪值與先發、休季看誰大進步</td></tr>' +
        '<tr><td><b>交易市場</b></td><td>交易與競標、選秀與簽約、聯盟 GM、擴編選秀</td><td>發起多人交易、追蹤 FA 競標、季中選秀、1997 休季擴編保護</td></tr>' +
        '<tr><td><b>賽程數據</b></td><td>戰績與賽程、球員數據、季後賽</td><td>看分區排名、逐場 Box Score、投打守生涯 WAR、季後賽下戰術</td></tr>' +
        '<tr><td><b>球團營運</b></td><td>老闆考核、教練與主管、信箱</td><td>確認老闆信任度、聘請名教頭、收看球探與升遷通知信</td></tr>' +
        '<tr><td><b>王朝榮譽</b></td><td>王朝歷史、名人堂</td><td>回顧歷年冠軍與選秀 ROI 榜單、遴選隊史名人堂與退休背號</td></tr>' +
        '</tbody></table></div>' +
        '<div class="tutJumpBar">' +
        '<button type="button" class="go" data-tut="tut-go-owner">去看老闆目標</button>' +
        '<button type="button" data-tut="tut-go-staff">配置教練團專款</button>' +
        '<button type="button" data-tut="tut-go-field">安排先發野手</button>' +
        '<button type="button" data-tut="tut-go-arms">排投手輪值</button>' +
        '<button type="button" class="tutReopenLink" data-tut="show-banner">在主畫面顯示上任引導清單</button>' +
        '</div>' +
        '</div>'
      );
    }

    if (tabId === 'season') {
      return (
        '<div class="tutPanel">' +
        '<p class="tutLead">職棒王朝涵蓋 <b>1995–2026 真實歷史年份</b>，每一季都會依序經過開季、季中招募、交易大限、季後賽與冬季休季五大階段；打完 <b>2026 年世界大賽</b>後將結算王朝總評並正式完結（因無 2027 年以後歷史資料）。</p>' +
        '<div class="tutTimeline">' +
        '<div class="tutPhase"><span class="tutMonth ivy">4 月 · 開季</span><div class="tutPhaseBody"><b>開幕名單、縮編與方針設定</b><p>設定本季「即戰力／均衡／重建」方針。1995 年須於 5/15 前由 28 人縮編至 25 人（1996–2019 為 25 人、2020 為 30→28 人、2021–2026 為 26 人）。開季第 5 天起他隊會釋出預備球員至讓渡名單。</p></div></div>' +
        '<div class="tutPhase"><span class="tutMonth">6–7 月 · 招募</span><div class="tutPhaseBody"><b>業餘選秀會 ＆ 國際業餘簽約</b><p>日曆會自動暫停並跳出<b>「進入選秀會／國際業餘簽約」</b>按鈕。你親手挑選並簽下的新秀會標上<b>「◆ 親選球員」</b>徽章，未來不僅享有優先升遷權，面臨 Rule 5 或合約到期時還會提前警示！</p></div></div>' +
        '<div class="tutPhase"><span class="tutMonth hot">7/31 · 大限</span><div class="tutPhaseBody"><b>季中交易截止日（Trade Deadline）</b><p>衝季後賽可拿農場新秀換即戰力；要重建則可在 7/31 前將季末到期的高薪老將賣出換回潛力股。8 月起暫停交易，直到進入休季才重新開放。</p></div></div>' +
        '<div class="tutPhase"><span class="tutMonth">9/1 · 衝刺</span><div class="tutPhaseBody"><b>九月名單擴編 ＆ 季末 60 天 IL 檢查</b><p>9 月一軍名額擴大（2020 前擴至 40 人，2020 起擴至 28 人），可拉上農場新秀歷練。注意：<b>60 天傷兵不占季中 40 人名額，但季末最後一天會歸隊</b>，務必先清出 40 人空位。</p></div></div>' +
        '<div class="tutPhase"><span class="tutMonth hot">10 月 · 季後賽</span><div class="tutPhaseBody"><b>十月大戰與總教練戰術模式</b><p>季後賽依年代自動採用對應外卡與種子制度。你可選擇「快速模擬」，或開啟<b>逐打席／關鍵時刻戰術指揮</b>，親自下達代打、代跑、換投、犧牲觸擊或盜壘指令！</p></div></div>' +
        '<div class="tutPhase"><span class="tutMonth gold">冬季 · 休季</span><div class="tutPhaseBody"><b>休季 6 大核心決策（2026 季後賽後直接完結）</b><p>① 看<b>年度養成報告</b>與<b>老闆考核</b> → ② 處理<b>名人堂提名</b> → ③ 提出<b>仲裁／續約／不續約</b>（以及 Type A/B 或合格報價 QO）→ ④ 到 <b>Rule 5 分頁</b>把值得保護的新秀拉進 40 人名單 → ⑤ 在<b>自由市場／國際職業自由球員</b>送出報價並推進結算 → ⑥ 1997 休季完成 <b>3 輪擴編選秀保護</b> → 按「進入下一球季」。2026 球季世界大賽結束按結算後，將直接進入<b>王朝完結總評</b>。</p></div></div>' +
        '</div>' +
        '</div>'
      );
    }

    if (tabId === 'rules') {
      return (
        '<div class="tutPanel">' +
        '<p class="tutLead">覺得大聯盟規則好多名詞？這張速查表用最白話的方式解釋遊戲裡最常用的 6 組制度，以及完全比照現實的歷代自由球員補償與合格報價（QO）勞資協議規則！</p>' +
        '<div class="tutCards">' +
        '<article class="tutCard"><div class="tutCardHead"><b>一軍 vs 40 人 vs 農場</b><span class="tutTag ivy">三層名單</span></div><ul><li><b>一軍（25/26 人）</b>：每天實際上場比賽的人。</li><li><b>40 人名單（一軍＋預備）</b>：受保護的球團資產，休季不會被 Rule 5 挑走。</li><li><b>農場（AAA～Rk）</b>：不占 40 人名額，負責練等養成；但滿年限未進 40 人會暴露於規則五！</li></ul></article>' +
        '<article class="tutCard"><div class="tutCardHead"><b>下放（Option）vs DFA 讓渡</b><span class="tutTag warn">最常搞混</span></div><ul><li><b>下放預備</b>：移出一軍但<b>留在 40 人名單</b>。單季累計下放滿 <b>20 天</b>才耗 1 個選擇權年度；滿 5 年年資老將不可直接下放。</li><li><b>DFA（指定讓渡）</b>：<b>立刻騰出 40 人空位</b>！到期須確認讓渡（或直接點「一鍵讓渡」省步驟），他隊可申領，沒人要才會下放農場或變自由球員。</li></ul></article>' +
        '<article class="tutCard"><div class="tutCardHead"><b>傷兵名單（10/15 天 vs 60 天 IL）</b><span class="tutTag">名額規則</span></div><ul><li>所有傷兵皆<b>不占一軍名額</b>，康復後自動或手動歸隊。</li><li><b>60 天 IL 額外不占 40 人名額</b>，可趁機多簽人；但例行賽結束前必須騰出空位讓他們歸隊。</li></ul></article>' +
        '<article class="tutCard"><div class="tutCardHead"><b>年資、仲裁與提早綁長約</b><span class="tutTag">合約經濟</span></div><ul><li><b>年資 2.100</b>＝2 年又 100 天（<b>172 天＝1 年</b>）。通常滿 3 年進薪資仲裁、滿 6 年成為自由球員（FA）。</li><li><b>農場／新秀提前長約</b>：點進有潛力的年輕球員，可趁便宜以「早鳥折扣＋球團選擇權」提早鎖定多年長約！</li></ul></article>' +
        '<article class="tutCard"><div class="tutCardHead"><b>規則五選秀（Rule 5 Draft）</b><span class="tutTag warn">休季防漏</span></div><ul><li>簽約滿 4～5 年仍留在農場（非 40 人）的球員會出現在 <b>Rule 5 分頁</b>。</li><li>休季忘記「加入 40 人保護」可能被他隊挑走！反過來，你也可以趁休季撿別隊漏保護的寶藏（選進後整季須留一軍至少 90 天）。</li></ul></article>' +
        '<article class="tutCard"><div class="tutCardHead"><b>★ 重點培養 vs ◆ 親選球員</b><span class="tutTag ivy">養成利器</span></div><ul><li><b>★ 重點培養</b>：你手動指定，教練團無論在一軍或農場都會優先派他上場。</li><li><b>◆ 親選球員</b>：你親手選秀、國際簽約或交易標記的心血，自動升遷順位高，且在「親選球員」分頁提供到期／流失風險總覽。</li></ul></article>' +
        '</div>' +
        '<h3>真實 MLB 歷代自由球員補償與合格報價（QO）對照</h3>' +
        '<div class="tutTableWrap"><table class="tutTable"><thead><tr><th>年代與球團等級</th><th>原隊獲得的補償選秀權</th><th>簽約新球隊的代價</th></tr></thead><tbody>' +
        '<tr><td><b>1995–2011 · Type A</b></td><td>獲得簽約隊首輪（前 15 順位保護改次輪）＋<b>首輪補償輪</b></td><td>轉讓明年首輪（或次輪）給原隊</td></tr>' +
        '<tr><td><b>1995–2011 · Type B</b></td><td>獲得<b>首輪補償輪</b></td><td><b>不扣任何選秀權</b></td></tr>' +
        '<tr><td><b>2012–2016 · 舊版 QO</b></td><td>全聯盟統一獲得<b>首輪補償輪</b>（可重複收 QO）</td><td>失去明年首輪（前 10 順位受保護改失次輪）</td></tr>' +
        '<tr><td><b>2017–2026 · 營收分潤球團</b><br><small>（市場規模／預算後段球團；每人限收一次 QO）</small></td><td>新約總額 <b>≥ $5,000 萬</b>：獲<b>首輪補償輪（CB-A 後）</b><br>新約總額 <b>&lt; $5,000 萬</b>：獲<b>次輪補償輪（CB-B 後）</b></td><td>首輪受保護；失去<b>第 3 高順位（第 3 輪）</b>選秀權，<b>不扣國際額度</b></td></tr>' +
        '<tr><td><b>2017–2026 · 一般球團</b><br><small>（未繳豪華稅、非分潤受領）</small></td><td>獲得<b>次輪補償輪（CB-B 後）</b></td><td>首輪受保護；失去<b>第 2 高順位（第 2 輪）</b>＋扣減次年國際簽約金池 <b>$500,000</b></td></tr>' +
        '<tr><td><b>2017–2026 · 豪華稅超線球團（CBT）</b><br><small>（當季薪資達 CBT 門檻）</small></td><td>獲得<b>第 4 輪補償輪</b></td><td>首輪受保護；失去<b>第 2 與第 5 高順位（第 2、5 輪）</b>＋扣減次年國際簽約金池 <b>$1,000,000</b></td></tr>' +
        '</tbody></table></div>' +
        '</div>'
      );
    }

    if (tabId === 'tips') {
      return (
        '<div class="tutPanel">' +
        '<p class="tutLead">遇到系統擋下推進或不知道怎麼打贏電腦球團？這裡整理了玩家最常遇到的 5 種卡關狀況與進階總經理心法。</p>' +
        '<h3>常見卡關 5 秒排解（FAQ）</h3>' +
        '<div class="tutFaq">' +
        '<details open><summary>Q1：為什麼按「＋1 天／推進至季末」被擋住，提示「名單超額」或「不足 24 人」？</summary><p>一軍登錄必須介於 <b>24 人～當季上限（25 或 26 人；2022 起投手有上限）</b>。若剛有傷兵歸隊導致爆表，請到「一軍名單」下放有選擇權的替補，或直接按提示條的<b>「預覽教練團建議」</b>一鍵整理；若人數不足，請按<b>「手動補滿名單」</b>從 40 人預備拉人。</p></details>' +
        '<details><summary>Q2：提示「季末 40 人名單＋60 天 IL 超過 40 人」怎麼辦？</summary><p>因為 60 天傷兵在季中不占 40 人名額，但休季前必須歸隊。請到<b>「40 人名單」</b>把邊緣替補<b>指定讓渡（DFA）</b>或直接點<b>「一鍵讓渡」</b>（僅下放預備不會騰出 40 人名額！）。</p></details>' +
        '<details><summary>Q3：提示「DFA 待決」或「日曆因招募暫停」？</summary><p>① <b>DFA 到期</b>：切到「球員名單 → 讓渡」分頁，按頂部的<b>「一鍵讓渡全部 DFA」</b>即可放行。<br>② <b>招募暫停</b>：6 月選秀或 7 月國際簽約已開跑，點右上角綠色按鈕進入<b>「選秀與簽約」</b>，想省時間也可以在裡面交給球探自動完成。</p></details>' +
        '<details><summary>Q4：為什麼無法下放某位資深球員？</summary><p>年資滿 5 年（<code>5.000</code>）的球員擁有下放否決權，或該球員已用完 3 個選擇權年度，系統會禁止直接下放；你只能留在一軍、發起交易，或透過 DFA／讓渡移出名單。</p></details>' +
        '<details><summary>Q5：進度會不見嗎？換電腦或手機怎麼接續玩？</summary><p>每次確認操作都會自動儲存在<b>你目前瀏覽器的本機空間（IndexedDB）</b>，不會上傳到任何伺服器。換裝置、清除瀏覽器資料前，請點頂部<b>「匯出存檔」</b>下載 <code>.gm</code> 檔，到新裝置再點<b>「讀取存檔」</b>即可無縫接軌！</p></details>' +
        '</div>' +
        '<h3>老手進階經營心法</h3>' +
        '<div class="tutCards">' +
        '<article class="tutCard"><div class="tutCardHead"><b>心法 1｜早鳥長約鎖死 22 歲基石</b><span class="tutTag ivy">薪資紅利</span></div><p>高潛力新秀在農場或剛上大聯盟（年資 0～2 年）時，直接開出 7～10 年長約加最後兩年球團選擇權，能以遠低於自由市場的均薪鎖住整段巔峰期。</p></article>' +
        '<article class="tutCard"><div class="tutCardHead"><b>心法 2｜醫療＋農場專款最划算</b><span class="tutTag">專款配點</span></div><p>教練與主管專款獨立於球員薪資。預算吃緊時優先把<b>醫療</b>（減少傷兵缺陣）與<b>農場／球探</b>拉到標準以上，投資報酬率極高。</p></article>' +
        '<article class="tutCard"><div class="tutCardHead"><b>心法 3｜善用 2017+ 三級制 QO 策略</b><span class="tutTag">CBA 紅利</span></div><p>小市場（營收分潤）球團對即將簽下 $5,000 萬以上大約的王牌提 QO，轉隊就能抱回首輪補償籤；大市場超線球團（CBT）簽 QO 球員則要失 2、5 輪＋$100 萬國際額度，下手前務必評估代價！</p></article>' +
        '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="tutPanel">' +
      '<div class="tutDisclaimer"><b>非官方球迷專案聲明與開源資料授權：</b>本遊戲為完全免費、無廣告、非商業性質之個人棒球數據模擬與學習專案，與任何職業棒球聯盟（MLB）、球員工會（MLBPA）或個別球團皆無關聯。所有隊名、歷史統計與規則概念之權利均歸原權利人所有。<br>• 歷史球員與守位資料來源：SABR Lahman Baseball Database（CC BY-SA 3.0）與 Chadwick Bureau Register（ODC-By）。<br>• 球場頁首背景照片：Wikimedia Commons「Dodger Stadium Field」by Jesuiseduardo（CC BY-SA 4.0）。<br>• 網頁字型：Inter 與 Barlow Condensed（SIL Open Font License 1.1）。</div>' +
      '<h3>完整規則與模擬界線</h3>' +
      '<p>支援自由選擇 <b>1995–2026 任一歷史球季</b>開局（1995–1997 為 28 隊，1998 起自動擴編為 30 隊；若自 1995–1997 開局，1997 休季將進行三輪擴編選秀）。所有旅程均於 <b>2026 球季世界大賽結束並按結算後正式完結</b>（無 2027 年歷史資料）。</p>' +
      '<p>1995 年每隊 144 場、2020 年 60 場，其餘球季 162 場。1997 年起加入跨聯盟賽程，2013 年休士頓轉入美西，賽程依年代模擬生成，兩聯盟均用 DH，例行賽結束後進入「季後賽」，依年代決定外卡與種子。「先發野手」可設定基本先發；「當前出賽陣容」可臨時換人或交給教練；「投手調度」可排先發順位、指定固定後援與替補。</p>' +
      '<p>選擇權看累計下放天數（滿 20 天扣 1 次），一般召回需等 10 天（2022 起投手 15 天）。DFA 在 2017 年前為 10 天，之後為 7 天；讓渡窗口簡化為 2 天。自由球員補償完整還原 1995–2011 Type A/B、2012–2016 舊版 QO 與 2017–2026 三級球團 QO（含 $50M 門檻、第 1/2/4 輪補償與國際簽約金池扣減）。所有進度皆保存於你的瀏覽器本機，不經任何伺服器。</p>' +
      '</div>'
    );
  }

  function renderModal(tabId) {
    activeTab = tabId || activeTab || 'quickstart';
    markRead(activeTab);
    const tabsHtml =
      '<div class="tutTabs" role="tablist" aria-label="玩法教學章節">' +
      TABS.map(
        ([id, label]) =>
          '<button type="button" class="tutTab' +
          (id === activeTab ? ' active' : '') +
          '" role="tab" aria-selected="' +
          (id === activeTab) +
          '" data-tut="tab-' +
          id +
          '">' +
          esc(label) +
          '</button>',
      ).join('') +
      '</div>';
    modal('職棒王朝｜總經理玩法教學與規則手冊', tabsHtml + tabContent(activeTab));
  }

  function open(tabId = 'quickstart') {
    renderModal(tabId);
  }

  function handleAction(action) {
    if (action.startsWith('tab-')) {
      renderModal(action.slice(4));
      return;
    }
    if (action.startsWith('open-')) {
      open(action.slice(5));
      return;
    }
    if (action === 'dismiss') {
      setDismissed(true);
      const el = document.getElementById('tutOnboarding');
      if (el) el.remove();
      return;
    }
    if (action === 'show-banner') {
      setDismissed(false);
      close();
      if (typeof w !== 'undefined' && w) {
        view = 'roster';
        render();
      }
      return;
    }
    if (action === 'tut-open-rules') {
      open('rules');
      return;
    }
    if (typeof w === 'undefined' || !w) {
      problem(Error('請先在開始畫面選擇既有存檔，或選擇球團開啟新王朝後再使用快速跳轉。'));
      return;
    }
    if (action === 'tut-go-owner') {
      markRead('owner');
      if ($('dlg').open) close();
      cmd('z-nav-owner');
      return;
    }
    if (action === 'tut-go-staff') {
      markRead('owner');
      if ($('dlg').open) close();
      cmd('z-nav-staff');
      return;
    }
    if (action === 'tut-go-field') {
      markRead('lineup');
      if ($('dlg').open) close();
      cmd('z-nav-field');
      return;
    }
    if (action === 'tut-go-arms') {
      markRead('lineup');
      if ($('dlg').open) close();
      cmd('z-nav-arms');
      return;
    }
    if (action === 'tut-go-stand') {
      if ($('dlg').open) close();
      cmd('z-nav-stand');
      return;
    }
    if (action === 'tut-go-trim') {
      if ($('dlg').open) close();
      const info = Office.info(w);
      if (w.year === 1995 && w.day <= 20 && info.n > 25) cmd('trim');
      else open('rules');
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-tut]');
      if (!el) return;
      e.preventDefault();
      try {
        handleAction(el.dataset.tut);
      } catch (err) {
        problem(err);
      }
    });

    // Wrap global render() and help button cleanly after deferred scripts load.
    if (typeof render === 'function') {
      const baseRender = render;
      render = function () {
        baseRender();
        renderBanner();
      };
    }
    const helpBtn = document.getElementById('help');
    if (helpBtn) {
      helpBtn.onclick = () => open('quickstart');
    }
  }

  return { open, renderBanner, checklist, TABS, tabContent };
})();
if (typeof module === 'object') module.exports = DynastyTutorial;
