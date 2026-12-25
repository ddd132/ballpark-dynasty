'use strict';
const Progress = (() => {
  let active = null,
    pending = false,
    dirty = false,
    listed = [],
    removal = null,
    preview = null;
  const id = () => crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
  const state = (label, tone = '') => {
    $('progressLine').dataset.state = tone;
    $('progressText').textContent = label;
  };
  const stamp = (m) =>
    new Date(m.at).toLocaleString('zh-TW', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  const label = (m) => {
    const yr = Number(String(m.date || '').slice(0, 4)) || w?.year || 1995;
    return (m.name ? m.name + ' · ' : '') + franchiseCode(m.team, yr) + '　' + m.date + '　' + m.record;
  };
  function message(e) {
    if (e?.name === 'QuotaExceededError') return '裝置空間不足。';
    if (e?.name === 'SyntaxError') return '存檔內容不完整，請試用上一個進度。';
    if (e?.name === 'Error') return e.message;
    return '瀏覽器無法存取進度，請重試。';
  }
  async function load(m) {
    const value = O.migrate(await DynastyStore.load(m), true, d.model);
    if (!Object.hasOwn(value.teams, value.me) || value.me !== m.team)
      throw Error('存檔的球隊資料不符，請試用上一個進度。');
    return value;
  }
  async function resume() {
    let m;
    try {
      [m] = await DynastyStore.list();
      if (!m) {
        state('自動存檔已開啟，確認決定後儲存於此瀏覽器');
        return O.start(d);
      }
      $('progress').textContent = '正在讀取 ' + label(m) + '…';
      const value = await load(m);
      active = m;
      state('已接續 ' + label(m) + '　·　' + stamp(m), 'ok');
      return value;
    } catch (e) {
      // Leave the game uninitialized. Only an explicit new game, an import or a
      // confirmed local save may leave this recovery screen.
      $('progress').textContent = m ? '暫時無法讀取 ' + label(m) : '暫時無法開啟存檔清單';
      $('hint').textContent = message(e) + ' 原有存檔未變動。';
      $('recovery').hidden = false;
      $('retry').textContent = '重新嘗試';
      if (m?.previous) $('recoverList').textContent = '我的存檔與上一個進度';
      return null;
    }
  }
  function lock(value) {
    pending = value;
    $('save').disabled = $('load').disabled = $('new').disabled = $('saveNow').disabled = $('localList').disabled = $('restore').disabled = value;
  }
  async function transfer(label, action) {
    if (pending || working) return;
    lock(true);
    $('close').disabled = true;
    try {
      modal(label, '<p role="status">請稍候，完成前請勿關閉頁面。</p>');
      await action();
    } catch (e) {
      modal('存檔操作失敗', '<p>' + esc(message(e)) + ' 原有存檔未變動。</p>');
    } finally {
      $('close').disabled = false;
      lock(false);
    }
  }
  function metadata(world, name = '') {
    const r = world.season.byTeam[world.me];
    return {
      name,
      at: Date.now(),
      team: world.me,
      record: r.w + ' 勝 ' + r.l + ' 敗',
      date:
        world.phase === 'complete'
          ? world.year + ' 王朝完結'
          : world.phase === 'winter'
            ? world.year + ' 休季'
            : world.phase === 'postseason'
              ? world.year + ' 季後賽 · ' + world.season.post.results.length + ' 場'
              : O.date(world.year, world.day),
      rev: id(),
    };
  }
  async function save(fresh = false, manual = false) {
    if (location.search === '?layout-test=1') {
      state('版面測試不儲存進度');
      return;
    }
    if (pending || !w) return;
    if (fresh) active = null;
    const target = active,
      unchanged = target && manual && !dirty;
    dirty = true;
    lock(true);
    state('儲存中，完成前請勿離開…', 'busy');
    try {
      const data = metadata(w, target?.name);
      active = await DynastyStore.write(w, target, unchanged, data);
      dirty = false;
      state(
        (manual ? '已儲存' : '已自動儲存') +
          '　' +
          (active.name ? active.name + ' · ' : '') + code(active.team) +
          ' ' +
          active.date +
          '　·　' +
          stamp(active),
        'ok',
      );
    } catch (e) {
      state('尚未儲存。' + message(e) + ' 請先匯出存檔，勿直接離開。', 'bad');
    } finally {
      lock(false);
    }
  }
  function row(m, backup = false) {
    const here = active?.rev === m.rev;
    return (
      '<article class="saveEntry"><div><b>' +
      esc(label(m)) +
      '</b><small>' +
      (backup ? '上一次備份' : here ? '目前進度' : '已儲存') +
      '　' +
      stamp(m) +
      '</small></div><div class="saveButtons">' +
      (here && !dirty
        ? '<strong>遊玩中</strong>'
        : btn('local-' + esc(m.rev), backup ? '還原為新檔' : '繼續遊戲', 'go')) +
      (backup ? '' : btn('deleteSave-' + esc(m.rev), '刪除', 'deleteSave')) +
      '</div></article>'
    );
  }
  const actions = () =>
    '<div class="actions saveTools">' + btn('newSave', '建立新存檔', 'go') +
    btn('importSave', '從檔案匯入') + btn('saveList', '重新整理') + '</div>';
  function loading(text) {
    preview = null;
    modal('我的存檔', '<p id="loadingSave" role="status">' + esc(text) + '</p>');
    const marker = $('loadingSave');
    return () => $('dlg').open && marker.isConnected;
  }
  function eraTeamList(year) {
    const y = Number(year) || 1995;
    const names = { ...d.teams };
    if (y >= 1998) {
      names.ARI = 'Arizona Diamondbacks';
      names.TBA = y >= 2008 ? 'Tampa Bay Rays' : 'Tampa Bay Devil Rays';
    }
    if (y >= 2016) names.CAL = 'Los Angeles Angels';
    else if (y >= 2005) names.CAL = 'Los Angeles Angels of Anaheim';
    else if (y >= 1997) names.CAL = 'Anaheim Angels';
    if (y >= 2005) names.MON = 'Washington Nationals';
    if (y >= 2012) names.FLO = 'Miami Marlins';
    if (y >= 2022) names.CLE = 'Cleveland Guardians';
    if (y >= 2025) names.OAK = 'Athletics';
    return Object.entries(names).sort((a, b) => a[1].localeCompare(b[1]));
  }
  function eraSummary(year) {
    const y = Number(year) || 1995;
    const teamsN = y >= 1998 ? 30 : 28;
    const gamesN = y === 1995 ? 144 : y === 2020 ? 60 : 162;
    const qoRule =
      y < 2012
        ? 'Type A / B 仲裁補償制'
        : y < 2017
          ? '舊版合格報價（首輪補償）'
          : '2017+ 真實 MLB 三級制合格報價（CBT／一般／分潤）';
    const tail =
      y === 2026
        ? '2026 為最終球季，世界大賽結束後直接結算王朝總評並完結。'
        : '模擬至 2026 年世界大賽結束後結算完結（共可執教 ' + (2026 - y + 1) + ' 季）。';
    return teamsN + ' 支球團 · 例行賽 ' + gamesN + ' 場 · ' + qoRule + '。' + tail;
  }
  function newGame(fromList = false) {
    if (pending || working) return;
    const cancel = btn(fromList ? 'saveList' : 'cancel', '取消');
    if (dirty) {
      modal('尚有未儲存的進度', '<p>請先關閉視窗並按「立即儲存」。若無法儲存，請先匯出備份再重新載入。</p>' + cancel);
      return;
    }
    const milestones = {
      1995: '（28 隊經典開局）',
      1998: '（30 隊擴編元年）',
      2001: '（一朗／普侯斯菜鳥年）',
      2012: '（合格報價元年）',
      2017: '（新版 QO 三級制）',
      2020: '（60 場縮水球季）',
      2026: '（最新陣容・單季最終章）',
    };
    const yearOpts = [];
    for (let y = 1995; y <= 2026; y++) yearOpts.push([y, y + ' 年' + (milestones[y] || '')]);
    const defaultYear = Math.min(2026, Math.max(1995, w?.startYear || 1995));
    const initialTeams = eraTeamList(defaultYear);
    modal(
      '建立新存檔',
      '<p>自由選擇 1995–2026 任一歷史球季開局，模擬至 2026 球季落幕為止。原有存檔會保留在「我的存檔」。</p>' +
        '<label class="saveField">開局年份' +
        sel(yearOpts, 'startYear') +
        '</label>' +
        '<p class="muted" id="eraHint" style="margin:-4px 0 10px;font-size:.86rem">' +
        esc(eraSummary(defaultYear)) +
        '</p>' +
        '<label class="saveField">選擇球隊' +
        sel(initialTeams, 'team') +
        '</label>' +
        '<label class="saveField">存檔名稱（選填）' +
        '<input id="saveName" maxlength="30" placeholder="例如：2026 道奇衛冕計畫" autocomplete="off"></label>' +
        '<div class="actions">' +
        btn('restart', '建立並開始遊戲', 'go') +
        cancel +
        '</div>',
    );
    $('startYear').value = String(defaultYear);
    $('team').value = initialTeams.some(([k]) => k === w?.me) ? w.me : 'LAN';
    $('startYear').onchange = () => {
      const y = Number($('startYear').value) || 1995;
      const prevTeam = $('team').value;
      const list = eraTeamList(y);
      $('team').innerHTML = list.map(([v, n]) => '<option value="' + esc(v) + '">' + esc(n) + '</option>').join('');
      $('team').value = list.some(([k]) => k === prevTeam) ? prevTeam : 'LAN';
      $('eraHint').textContent = eraSummary(y);
    };
  }

  async function create() {
    if (pending || working || dirty || !$('team')) return;
    if (location.search === '?layout-test=1') return problem(Error('版面測試不儲存進度'));
    const team = $('team').value,
      year = Number($('startYear')?.value) || 1995,
      name = $('saveName').value.trim();
    lock(true);
    $('close').disabled = true;
    $('body').inert = true;
    $('error').textContent = year > 1995 ? '正在載入 ' + year + ' 年歷史名單並建立存檔…' : '正在建立新存檔…';
    let value, entry;
    try {
      const snap = year > 1995 ? await loadStartYear(year) : null;
      value = O.start(d, team, 28, year, snap);
      entry = await DynastyStore.write(value, null, false, metadata(value, name));
    } catch (e) {
      $('error').textContent = '未建立存檔。' + message(e) + ' 原有進度未變動。';
      return;
    } finally {
      $('body').inert = false;
      $('close').disabled = false;
      lock(false);
    }
    active = entry;
    state('已建立 ' + label(active) + '　·　' + stamp(active), 'ok');
    play(value);
  }

  function confirmDelete(rev) {
    if (pending || working) return;
    const target = listed.find((m) => m.rev === rev);
    if (!target) return menu();
    const here = active?.rev === rev;
    if (here && dirty) {
      modal('目前進度尚未儲存', '<p>請先儲存或匯出備份，再管理這筆存檔。</p>' + btn('saveList', '返回我的存檔'));
      return;
    }
    removal = target;
    modal(
      '刪除存檔？',
      '<div class="summary"><b>' + esc(label(target)) + '</b><br>儲存時間　' + stamp(target) + '</div>' +
        (here ? '<p>你正在使用這筆存檔。刪除後會結束本局並返回存檔清單。</p>' : '') +
        '<p class="warn">將永久刪除此存檔' + (target.previous ? '與它的上一個進度' : '') +
        '，無法復原。其他存檔和已匯出的檔案會保留。</p>' +
        '<div class="actions">' + btn(w ? 'saveList' : 'cancel', '取消') + btn('deleteConfirm', '確認刪除', 'confirmRemoval') + '</div>',
    );
    $('body').querySelector('[data-c="' + (w ? 'saveList' : 'cancel') + '"]').focus();
  }

  async function remove() {
    if (!removal || pending || working) return;
    const target = removal;
    removal = null;
    lock(true);
    $('close').disabled = true;
    loading('正在刪除存檔…');
    try {
      await DynastyStore.remove(target.rev);
    } catch (e) {
      modal('無法刪除存檔', '<p>' + esc(message(e)) + '</p>' + btn('saveList', '返回我的存檔'));
      return;
    } finally {
      $('close').disabled = false;
      lock(false);
    }
    if (active?.rev === target.rev) {
      active = w = candidate = imported = undo = current = null;
      dirty = false;
    }
    if (!w) {
      close();
      await lobby('已刪除 ' + label(target));
      return;
    }
    await menu('已刪除 ' + label(target));
  }

  async function lobby(notice = '') {
    if (pending || working) return;
    if (w && dirty) {
      modal('尚有未儲存的進度', '<p>請先按「立即儲存」或匯出存檔，再返回開始畫面。</p>' + btn('cancel', '我知道了'));
      return;
    }
    removal = null;
    if ($('dlg').open) close();
    document.body.classList.add('starting');
    $('launch').hidden = false;
    $('launch').classList.add('lobbyReady');
    if ($('launchBoot')) $('launchBoot').hidden = true;
    const host = $('lobby');
    if (!host) return;
    host.hidden = false;
    let entries = [],
      listErr = '';
    try {
      entries = await DynastyStore.list();
      listed = entries;
    } catch (e) {
      listErr = message(e);
    }
    const milestones = {
      1995: '（28 隊經典開局）',
      1998: '（30 隊擴編元年）',
      2001: '（一朗／普侯斯菜鳥年）',
      2012: '（合格報價元年）',
      2017: '（新版 QO 三級制）',
      2020: '（60 場縮水球季）',
      2026: '（最新陣容・單季最終章）',
    };
    const quickYears = [
      [1995, '1995 經典'],
      [1998, '1998 擴編'],
      [2001, '2001 一朗'],
      [2012, '2012 QO 元年'],
      [2017, '2017 三級制'],
      [2026, '2026 最新名單'],
    ];
    const yearOpts = [];
    for (let y = 1995; y <= 2026; y++) yearOpts.push([y, y + ' 年' + (milestones[y] || '')]);
    const defaultYear = 1995;
    const teamsList = eraTeamList(defaultYear);
    const saveCards = listErr
      ? '<div class="lobbyEmpty">暫時無法讀取本機存檔清單（' + esc(listErr) + '）。你仍可從左側開啟新王朝，或從檔案匯入存檔。</div>'
      : entries.length
        ? '<div class="lobbySaves">' +
          entries
            .map(
              (m) =>
                '<article class="lobbySaveCard"><div><b>' +
                esc(label(m)) +
                '</b><small>最後儲存　' +
                stamp(m) +
                '</small>' +
                (m.previous
                  ? '<details style="margin-top:6px"><summary style="font-size:12px;cursor:pointer">上一個備份進度</summary><div style="margin-top:6px;display:flex;align-items:center;justify-content:space-between;gap:8px"><small>' +
                    esc(label(m.previous)) +
                    '</small>' +
                    btn('local-' + esc(m.previous.rev), '還原為新檔') +
                    '</div></details>'
                  : '') +
                '</div><div class="saveButtons">' +
                btn('lobbyLoad-' + esc(m.rev), '繼續遊玩', 'go') +
                btn('deleteSave-' + esc(m.rev), '刪除', 'deleteSave') +
                '</div></article>',
            )
            .join('') +
          '</div>'
        : '<div class="lobbyEmpty">目前還沒有本機存檔。<br>在左側選擇你想執教的球團與開局年份，或點擊下方從檔案匯入 <code>.gm</code> 存檔！</div>';

    host.innerHTML =
      '<div class="lobbyHero">' +
      '<div><div class="head">BALLPARK FRONT OFFICE　/　1995–2026</div>' +
      '<h2>職棒王朝｜總經理辦公室</h2>' +
      '<p>選擇繼續既有存檔，或自由挑選 1995–2026 任一歷史球季與球團開啟新王朝。所有進度僅儲存在你的瀏覽器本機，不經任何伺服器。</p></div>' +
      '<div class="actions">' +
      '<button type="button" class="go" data-tut="open-quickstart">先看玩法教學</button>' +
      (w ? btn('lobbyResumeCurrent', '回到目前球局') : '') +
      '</div></div>' +
      (notice ? '<p class="saveNotice" role="status">' + esc(notice) + '</p>' : '') +
      '<div class="lobbyGrid">' +
      '<section class="lobbyCard">' +
      '<div class="head">NEW DYNASTY</div>' +
      '<h3>開啟新王朝</h3>' +
      '<p>自選歷史年份與你要接管的球團（模擬至 2026 球季世界大賽落幕完結）。</p>' +
      '<div class="lobbyChips" role="group" aria-label="快速選擇熱門年份">' +
      quickYears.map(([y, txt]) => '<button type="button" class="' + (y === defaultYear ? 'active' : '') + '" data-c="lobbyYear-' + y + '">' + esc(txt) + '</button>').join('') +
      '</div>' +
      '<label class="saveField">開局年份（1995–2026）' +
      sel(yearOpts, 'lobbyYear') +
      '</label>' +
      '<div class="lobbyEraBox" id="lobbyEraHint">' +
      esc(eraSummary(defaultYear)) +
      '</div>' +
      '<label class="saveField">選擇你要執教的球團' +
      sel([['', '— 請選擇球團 —'], ...teamsList], 'lobbyTeam') +
      '</label>' +
      '<label class="saveField">存檔名稱（選填）' +
      '<input id="lobbyName" maxlength="30" placeholder="例如：洋基王朝重建、2026 爭冠" autocomplete="off"></label>' +
      '<div class="actions" style="margin-top:12px">' +
      btn('lobbyStart', '上任並開始新王朝', 'go') +
      '</div>' +
      '<div class="lobbyStatus" id="lobbyError" role="alert"></div>' +
      '</section>' +
      '<section class="lobbyCard">' +
      '<div class="head">SAVED DYNASTIES · ' + entries.length + ' 筆</div>' +
      '<h3>繼續既有存檔</h3>' +
      '<p>從這個瀏覽器保存的王朝進度繼續執教，或從檔案匯入備份。</p>' +
      saveCards +
      '<div class="actions" style="margin-top:14px">' +
      btn('importSave', '從檔案匯入（.gm / .json）') +
      btn('lobbyRefresh', '重新整理清單') +
      '</div>' +
      '</section>' +
      '</div>' +
      '<div class="lobbyFooter">' +
      '<span>純前端本機離線運行 · 支援 1995–2026 自選開局與真實 MLB 合格報價三級制</span>' +
      '<span>換裝置或清除瀏覽器資料前，請記得匯出 <code>.gm</code> 存檔備份</span>' +
      '</div>';

    $('lobbyYear').value = String(defaultYear);
    $('lobbyYear').onchange = () => lobbySetYear(Number($('lobbyYear').value) || 1995);
    window.scrollTo(0, 0);
  }

  function lobbySetYear(year) {
    const y = Math.min(2026, Math.max(1995, Number(year) || 1995));
    if (!$('lobbyYear') || !$('lobbyTeam')) return;
    $('lobbyYear').value = String(y);
    const prevTeam = $('lobbyTeam').value;
    const list = eraTeamList(y);
    $('lobbyTeam').innerHTML =
      '<option value="">— 請選擇球團 —</option>' +
      list.map(([v, n]) => '<option value="' + esc(v) + '">' + esc(n) + '</option>').join('');
    $('lobbyTeam').value = list.some(([k]) => k === prevTeam) ? prevTeam : '';
    if ($('lobbyEraHint')) $('lobbyEraHint').textContent = eraSummary(y);
    for (const b of document.querySelectorAll('.lobbyChips button')) {
      b.classList.toggle('active', b.dataset.c === 'lobbyYear-' + y);
    }
    if ($('lobbyError')) $('lobbyError').textContent = '';
  }

  async function lobbyStart() {
    if (pending || working || !$('lobbyTeam')) return;
    const team = $('lobbyTeam').value;
    const year = Number($('lobbyYear')?.value) || 1995;
    const name = ($('lobbyName')?.value || '').trim();
    const errEl = $('lobbyError');
    if (!team) {
      if (errEl) errEl.textContent = '請先選擇一支你想執教的球團！';
      $('lobbyTeam').focus();
      return;
    }
    lock(true);
    if ($('lobby')) $('lobby').inert = true;
    if (errEl) {
      errEl.style.color = 'var(--ivy-dark)';
      errEl.textContent = year > 1995 ? '正在載入 ' + year + ' 年歷史名單並建立王朝…' : '正在建立新王朝存檔…';
    }
    let value, entry;
    try {
      const snap = year > 1995 ? await loadStartYear(year) : null;
      value = O.start(d, team, 28, year, snap);
      entry = await DynastyStore.write(value, null, false, metadata(value, name));
    } catch (e) {
      if (errEl) {
        errEl.style.color = 'var(--crimson)';
        errEl.textContent = '未建立存檔：' + message(e);
      }
      return;
    } finally {
      if ($('lobby')) $('lobby').inert = false;
      lock(false);
    }
    active = entry;
    state('已建立 ' + label(active) + '　·　' + stamp(active), 'ok');
    play(value);
  }

  async function lobbyLoad(rev) {
    if (pending || working) return;
    const errEl = $('lobbyError');
    lock(true);
    if ($('lobby')) $('lobby').inert = true;
    if (errEl) {
      errEl.style.color = 'var(--ivy-dark)';
      errEl.textContent = '正在讀取存檔…';
    }
    try {
      const entries = await DynastyStore.list();
      const entry = entries.find((a) => a.rev === rev);
      if (!entry) throw Error('存檔清單已有更新，請重新整理。');
      const value = await load(entry);
      active = await DynastyStore.select(entry);
      state('已接續 ' + label(active) + '　·　' + stamp(active), 'ok');
      play(value);
    } catch (e) {
      if (errEl) {
        errEl.style.color = 'var(--crimson)';
        errEl.textContent = '無法讀取存檔：' + message(e);
      }
    } finally {
      if ($('lobby')) $('lobby').inert = false;
      lock(false);
    }
  }

  async function menu(notice = '') {
    if (pending || working) return;
    removal = null;
    const current = loading('正在讀取存檔清單…');
    try {
      const entries = await DynastyStore.list();
      if (!current()) return;
      listed = entries;
      modal(
        '我的存檔',
        actions() +
          (notice ? '<p class="saveNotice" role="status">' + esc(notice) + '</p>' : '') +
          (entries
            .map(
              (m) =>
                row(m) +
                (m.previous
                  ? '<details><summary>上一個進度</summary>' + row(m.previous, true) + '</details>'
                  : ''),
            )
            .join('') || '<p>還沒有存檔。</p>') +
          '<p class="muted">只保存在這個裝置的同一瀏覽器。換裝置、使用私密瀏覽或清除網站資料前，請先匯出存檔。</p>',
      );
    } catch (e) {
      if (current()) modal('無法開啟存檔', '<p>' + esc(message(e)) + '</p>' + actions());
    }
  }
  async function choose(rev) {
    if (pending || working) return;
    const current = loading('正在讀取進度並檢查資料…');
    let entry;
    try {
      const entries = await DynastyStore.list();
      if (!current()) return;
      entry = entries.find((a) => a.rev === rev);
      const m = entry || entries.find((a) => a.previous?.rev === rev)?.previous;
      if (!m) throw Error('清單已有更新，請重新整理。');
      lock(true);
      let value;
      try {
        value = await load(m);
      } finally {
        lock(false);
      }
      if (!current()) return;
      preview = { value, entry };
      modal(
        entry ? '接續進度' : '還原為新檔',
        '<p>' +
          esc(label(m)) +
          '</p>' +
          (dirty ? '<p class="warn">目前有未存進度，請先取消並匯出備份。</p>' : '') +
          btn('localConfirm', entry ? '確認接續' : '確認另存備份', 'go') +
          btn('cancel', '取消'),
      );
    } catch (e) {
      if (current())
        modal(
          '無法讀取進度',
          '<p>' +
            esc(message(e)) +
            '</p>' +
            btn('local-' + esc(rev), '重試', 'go') +
            btn('saveList', '返回我的存檔') +
            (entry?.previous ? '<h3>上一個進度</h3>' + row(entry.previous, true) : ''),
        );
    }
  }
  async function accept() {
    if (!preview || pending) return;
    const { value, entry } = preview;
    preview = null;
    if (entry) {
      lock(true);
      $('close').disabled = true;
      modal('接續進度', '<p>正在開啟 ' + esc(label(entry)) + '…</p>');
      try {
        active = await DynastyStore.select(entry);
      } catch (e) {
        modal('無法接續', '<p>' + esc(message(e)) + '</p>' + actions());
        return;
      } finally {
        lock(false);
        $('close').disabled = false;
      }
    } else active = null;
    if (entry) state('已接續 ' + label(entry) + '　·　' + stamp(entry), 'ok');
    play(value, !entry);
  }
  function play(value, saveCopy = false) {
    dirty = false;
    w = value;
    current = candidate = imported = undo = null;
    resetStats();
    view = ended() ? 'finale' : october() ? 'october' : 'roster';
    close();
    if (saveCopy) save(true);
    jump('A');
    render();
    showGame();
    window.scrollTo(0, 0);
  }
  $('dlg').addEventListener('close', () => {
    if (!$('dlg').open) preview = removal = null;
  });
  $('dlg').addEventListener('cancel', (e) => {
    if ($('close').disabled) e.preventDefault();
  });
  $('saveNow').onclick = () => {
    if (!working) save(false, true);
  };
  $('localList').onclick = $('recoverList').onclick = $('restore').onclick = () => menu();
  if ($('backLobby')) $('backLobby').onclick = () => lobby();
  $('new').onclick = $('recoverNew').onclick = () => newGame();
  $('recoverImport').onclick = () => $('load').click();
  return {
    transfer,
    resume,
    lobby,
    lobbySetYear,
    lobbyStart,
    lobbyLoad,
    save,
    menu,
    newGame,
    create,
    confirmDelete,
    remove,
    choose,
    accept,
    get pending() {
      return pending;
    },
    get dirty() {
      return dirty;
    },
  };
})();
