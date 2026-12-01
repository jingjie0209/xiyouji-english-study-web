(() => {
  const seriesMap = {
    journey: {
      id: 'journey',
      episodes: window.XIYOU_EPISODES || [],
      eyebrow: 'JOURNEY TO THE WEST · ENGLISH STUDY',
      title: '西游记 108 集英文学习整理',
      subtitle: '按每集整理英文台词、音标、中文、语法句型与固定搭配',
      catalog: '全书目录',
      footer: '内容依据《西游记》英文学习 PDF 整理 · 扩展例句为学习练习，不是原文台词',
      ranges: [['all', '全部', ''], ['1-36', '第 1–36 集', '36'], ['37-72', '第 37–72 集', '36'], ['73-108', '第 73–108 集', '36']],
      panelNote: '按原 PDF 台词顺序排列。音标保留原 PDF 中的标注体系。',
      theme: 'journey',
      switchLabel: '西游记'
    },
    forest: {
      id: 'forest',
      episodes: window.BIG_GREEN_FOREST_EPISODES || [],
      eyebrow: 'THE BIG GREEN FOREST · ENGLISH STUDY',
      title: 'The Big Green Forest 24 集英文学习整理',
      subtitle: '按每集聚合英文台词、音标、中文、语法句型与固定搭配',
      catalog: '森林目录',
      footer: 'The Big Green Forest：第1–7集、第11–24集按随附视频字幕核对；第8–10集本地未提供视频，按 Little Fox 官方台词页补齐。扩展例句为学习练习，不是原剧台词。',
      ranges: [['all', '全部', ''], ['1-24', '第 1–24 集', '24']],
      panelNote: '台词按视频英文字幕整理，音标采用美式英语近似读音。第8–10集本地没有视频文件，已按 Little Fox 官方台词页补齐。',
      theme: 'forest',
      switchLabel: 'The Big Green Forest'
    },
    peppa: {
      id: 'peppa',
      episodes: window.PEPPA_EPISODES || [],
      eyebrow: 'PEPPA PIG · SEASON 1 ENGLISH STUDY',
      title: '小猪佩奇 第一季 52 集英文学习整理',
      subtitle: '按每集聚合英文台词、音标、中文、语法句型与固定搭配',
      catalog: '第一季目录',
      footer: '小猪佩奇第一季：台词依据 52 集中英对照资料整理；音标采用 IPA 近似标注。扩展例句为学习练习，不是原剧台词。',
      ranges: [['all', '全部', ''], ['1-26', '第 1–26 集', '26'], ['27-52', '第 27–52 集', '26']],
      plan: true,
      panelNote: '台词按小猪佩奇第一季资料顺序整理；音标采用 IPA 近似标注，角色信息以原资料可确认的内容为准。',
      theme: 'peppa',
      switchLabel: '小猪佩奇'
    }
  };

  const hashRoute = location.hash.replace('#', '').split('?')[0];
  const routeView = hashRoute === 'peppa-plan' ? 'plan' : (hashRoute === 'peppa-summary' ? 'summary' : 'episode');
  const state = { seriesId: ['peppa', 'forest', 'journey'].includes(hashRoute) ? hashRoute : (['peppa-plan', 'peppa-summary', ''].includes(hashRoute) ? 'peppa' : hashRoute), view: routeView, episode: 1, planEpisode: null, range: 'all', query: '', tab: 'dialogue', summaryTab: 'grammar' };
  const $ = (s) => document.querySelector(s);
  const list = $('#episodeList');
  const search = $('#searchInput');
  let installPromptEvent = null;
  const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const seriesOrder = ['peppa', 'forest', 'journey'];
  const currentSeries = () => seriesMap[state.seriesId];
  const episodes = () => currentSeries().episodes;
  const episode = () => episodes().find(e => e.episode === state.episode) || episodes()[0];
  const planData = { get grammar() { return window.PEPPA_PLAN_DATA?.grammar || []; }, get collocations() { return window.PEPPA_PLAN_DATA?.collocations || []; } };

  function syncStickyMetrics(root=document) {
    const siteHeader = document.querySelector('.site-header');
    const useCompactMobilePlan = state.view === 'plan' && window.matchMedia('(max-width: 700px)').matches;
    if (siteHeader) document.documentElement.style.setProperty('--site-header-height', useCompactMobilePlan ? '0px' : `${siteHeader.getBoundingClientRect().height}px`);
    const planWeeks = root.matches?.('.plan-week') ? [root] : root.querySelectorAll('.plan-week');
    planWeeks.forEach(week => {
      const header = week.querySelector('.plan-header');
      if (header) week.style.setProperty('--plan-header-height', `${header.getBoundingClientRect().height}px`);
    });
  }

  function newMorningGroups(items) {
    // Split full dialogue sequentially into 3 contiguous chunks (Mon/Wed/Fri).
    const groups = Array.from({ length: 7 }, () => []);
    const total = items.length;
    const base = Math.floor(total / 3);
    const remainder = total % 3;
    const sizes = [base + (remainder > 0 ? 1 : 0), base + (remainder > 1 ? 1 : 0), base];
    let cursor = 0;
    sizes.forEach((size, order) => {
      groups[order * 2] = items.slice(cursor, cursor + size);
      cursor += size;
    });
    const reviewDays = new Set([1, 3]);
    return { groups, reviewDays };
  }

  function buildSentencePractice(grammar) {
    // Distribute every pattern sequentially and evenly across Monday–Friday.
    const weekdayGroups = [];
    const ranges = [];
    let cursor = 0;
    for (let day = 0; day < 5; day++) {
      const daysLeft = 5 - day;
      const itemsLeft = grammar.length - cursor;
      const size = itemsLeft ? Math.ceil(itemsLeft / daysLeft) : 0;
      weekdayGroups.push(grammar.slice(cursor, cursor + size));
      ranges.push({ start: size ? cursor + 1 : 0, end: cursor + size });
      cursor += size;
    }
    return {
      monday: weekdayGroups[0],
      tuesday: weekdayGroups[1],
      wednesday: weekdayGroups[2],
      thursday: weekdayGroups[3],
      friday: weekdayGroups[4],
      saturday: grammar,
      sunday: grammar,
      ranges
    };
  }

  function pairCollocations(items) {
    return Array.from({ length: 7 }, (_, day) => items.slice(day * 2, day * 2 + 2));
  }

  function setSeries(id) {
    if (!seriesMap[id] || id === state.seriesId) return;
    state.seriesId = id; state.episode = 1; state.range = 'all'; state.query = ''; state.tab = 'dialogue'; state.planEpisode = null;
    state.view = 'episode';
    location.hash = id;
    search.value = '';
    render();
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  function openPeppaView(view) {
    if (state.seriesId !== 'peppa') {
      state.seriesId = 'peppa';
      state.episode = 1;
      state.range = 'all';
      state.query = '';
      state.planEpisode = null;
      search.value = '';
    }
    state.view = view;
    location.hash = view === 'plan' ? 'peppa-plan' : (view === 'summary' ? 'peppa-summary' : 'peppa');
    render();
    window.scrollTo({top: 0, behavior: 'smooth'});
  }

  function showOverview() {
    openPeppaView(state.view === 'plan' ? 'episode' : 'plan');
  }

  function showSummary() {
    openPeppaView(state.view === 'summary' ? 'episode' : 'summary');
  }

  function renderSeriesShell() {
    const s = currentSeries();
    document.body.dataset.series = s.theme;
    $('#seriesEyebrow').textContent = s.eyebrow;
    $('#siteTitle').textContent = s.title;
    $('#siteSubtitle').textContent = s.subtitle;
    $('#catalogLabel').textContent = s.catalog;
    $('#countBadge').textContent = `${episodes().length} 集`;
    $('#siteFooter').textContent = s.footer;
    $('#seriesSwitch').innerHTML = seriesOrder.map(id => {
      const item = seriesMap[id];
      return `<button class="series-chip ${item.id === state.seriesId ? 'active' : ''}" data-series="${item.id}">${esc(item.switchLabel)}</button>`;
    }).join('');
    $('#seriesSwitch').querySelectorAll('[data-series]').forEach(btn => btn.addEventListener('click', () => setSeries(btn.dataset.series)));
    const planEntry = $('#planEntry');
    if (s.plan) {
      planEntry.hidden = false;
      const options = episodes().map(e => `<option value="${e.episode}" ${(state.view === 'plan' && state.planEpisode === e.episode) ? 'selected' : ''}>学习计划 - 第 ${e.episode} 周</option>`).join('');
      planEntry.innerHTML = `
        <button class="plan-entry-button ${state.view === 'plan' ? 'active' : ''}" data-plan-entry="true"><span>学习总览与计划</span></button>
        <button class="plan-entry-button ${state.view === 'summary' ? 'active' : ''}" data-summary-entry="true"><span>去重句型与搭配</span></button>
        <select class="plan-episode-select" id="planEpisodeSelect" aria-label="选择集数查看详细内容">
          <option value="">选择集数查看详细内容</option>
          ${options}
        </select>
        <button class="plan-entry-button install-app-button" type="button" data-install-app hidden>
          <span>添加到手机桌面</span>
        </button>
      `;
      planEntry.querySelector('[data-plan-entry]').addEventListener('click', () => showOverview());
      planEntry.querySelector('[data-summary-entry]').addEventListener('click', () => showSummary());
      const installButton = planEntry.querySelector('[data-install-app]');
      installButton.addEventListener('click', () => {
        if (!installPromptEvent) return;
        installPromptEvent.prompt();
      });
      window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        installPromptEvent = event;
        installButton.hidden = false;
      });
      window.addEventListener('appinstalled', () => {
        installButton.hidden = true;
        installPromptEvent = null;
      });
      planEntry.querySelector('#planEpisodeSelect').addEventListener('change', event => {
        const value = event.target.value;
        if (!value) return;
        state.view = 'episode';
        state.episode = Number(value);
        location.hash = 'peppa';
        setTimeout(() => { render(); window.scrollTo({top: 0, behavior: 'smooth'}); }, 50);
      });
    } else {
      planEntry.hidden = true;
      planEntry.innerHTML = '';
    }
    $('#rangeFilters').innerHTML = s.ranges.map(([value, label, count]) => `<button class="filter ${(state.view === 'episode' && value === state.range) ? 'active' : ''}" data-range="${value}">${label} <span>${count || episodes().length}</span></button>`).join('');
    $('#rangeFilters').querySelectorAll('[data-range]').forEach(btn => btn.addEventListener('click', () => {
      state.view = 'episode'; state.range = btn.dataset.range; renderList(); renderSeriesShell();
    }));
  }

  function filtered() {
    const q = state.query.trim().toLowerCase();
    return episodes().filter(e => {
      const inRange = state.range === 'all' || (() => { const [a,b] = state.range.split('-').map(Number); return e.episode >= a && e.episode <= b; })();
      if (!inRange) return false;
      if (!q) return true;
      return [e.episode, e.titleZh, e.titleEn, ...e.dialogue.slice(0, 20).map(x => `${x.speaker || ''} ${x.en}`)].join(' ').toLowerCase().includes(q);
    });
  }

  function renderList() {
    const rows = filtered();
    list.innerHTML = rows.length ? rows.map(e => `<button class="episode-item ${e.episode === state.episode ? 'active' : ''}" data-episode="${e.episode}"><span class="ep-num">${String(e.episode).padStart(3, '0')}</span><span><span class="ep-title">${esc(e.titleZh)}</span><span class="ep-en">${esc(e.titleEn || '')}</span></span></button>`).join('') : '<div class="empty">没有找到匹配集数</div>';
    list.querySelectorAll('[data-episode]').forEach(btn => btn.addEventListener('click', () => { state.episode = Number(btn.dataset.episode); render(); window.scrollTo({top: 0, behavior: 'smooth'}); }));
  }

  function stats(e) { return `<div class="stat"><strong>${e.lineCount}</strong><span>组台词</span></div><div class="stat"><strong>${e.grammarCount}</strong><span>类语法句型</span></div><div class="stat"><strong>${e.collocationCount}</strong><span>组固定搭配</span></div>`; }

  function renderDialogue(e) {
    const withSpeaker = e.dialogue.some(r => r.speaker);
    const header = withSpeaker ? '<th>序号</th><th>角色</th><th>英文</th><th>音标</th><th>中文</th>' : '<th>序号</th><th>英文</th><th>音标</th><th>中文</th>';
    const ipaCell = (value) => value ? `/${esc(value)}/` : '—';
    const rows = e.dialogue.map((r,i) => withSpeaker ? `<tr><td>${i+1}</td><td class="speaker">${esc(r.speaker || '')}</td><td class="english">${esc(r.en)}</td><td class="ipa">${ipaCell(r.ipa)}</td><td class="zh">${esc(r.zh)}</td></tr>` : `<tr><td>${i+1}</td><td class="english">${esc(r.en)}</td><td class="ipa">${ipaCell(r.ipa)}</td><td class="zh">${esc(r.zh)}</td></tr>`).join('');
    return `<p class="panel-intro">${esc(currentSeries().panelNote)}</p><table class="dialogue-table ${withSpeaker ? 'has-speaker' : ''}"><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table>`;
  }

  function renderGrammar(e) {
    if (!e.grammar.length) return '<div class="empty">本集暂未匹配到可独立整理的语法句型。</div>';
    return `<p class="panel-intro">原文例句来自本集台词；扩展例句用于替换练习，不属于原剧台词。</p><table class="grammar-table"><thead><tr><th>语法类型</th><th>语法句型</th><th>说明</th><th>原文例句</th><th>扩展例句 10 句</th></tr></thead><tbody>${e.grammar.map(r => `<tr><td><strong>${esc(r.type)}</strong></td><td class="pattern">${esc(r.pattern)}</td><td>${esc(r.description)}</td><td class="source">${esc(r.source)}</td><td><ol class="examples">${r.examples.map(x => `<li>${esc(x)}</li>`).join('')}</ol></td></tr>`).join('')}</tbody></table>`;
  }

  function renderCollocations(e) {
    if (!e.collocations.length) return '<div class="empty">本集暂未匹配到固定搭配。</div>';
    return `<p class="panel-intro">固定搭配取自本集英文台词；语境栏保留完整原文句子。</p><table class="colloc-table"><thead><tr><th>固定搭配</th><th>音标</th><th>中文</th><th>原文语境</th></tr></thead><tbody>${e.collocations.map(r => `<tr><td class="phrase">${esc(r.phrase)}</td><td class="ipa">${r.ipa ? `/${esc(r.ipa)}/` : '—'}</td><td>${esc(r.zh)}</td><td class="context">${esc(r.context)}</td></tr>`).join('')}</tbody></table>`;
  }

  function sentenceHtml(item, index) {
    return `
      <div class="plan-item">
        <div class="plan-item-no">${esc(String(index + 1))}</div>
        <div>
          <div class="plan-item-title">${esc(item.type)} · ${esc(item.pattern)}</div>
          <div class="plan-item-detail">${esc(item.description)}</div>
          <div class="plan-item-detail">原文：${esc(item.source[0] || '')}</div>
        </div>
        <div class="plan-item-right">全季次数 ${esc(String(item.count))}<br>扩展 10 句</div>
      </div>
    `;
  }

  function lineTableRow(row, rowNumber, includeZh=true) {
    return `
      <tr class="${includeZh ? '' : 'review-row'}">
        <td class="line-number">${esc(String(row.lineNumber || rowNumber))}</td>
        <td class="line-en">${esc(row.en)}</td>
        ${includeZh ? `<td class="line-zh">${esc(row.zh || '')}</td>` : ''}
      </tr>
    `;
  }

  function lineTable(rows, includeZh=true) {
    const header=`<tr><th>序号</th><th>英文</th>${includeZh ? '<th>中文</th>' : ''}</tr>`;
    return `<table class="line-table"><thead>${header}</thead><tbody>${rows.map((row, index) => lineTableRow(row,index+1,includeZh)).join('')}</tbody></table>`;
  }

  function grammarSources(item) {
    return Array.isArray(item.source) ? item.source.filter(Boolean) : [item.source].filter(Boolean);
  }

  function sentenceHtml(item, index) {
    const source = grammarSources(item)[0] || '';
    const count = item.sourceCount ?? item.count;
    return `
      <div class="plan-item">
        <div class="plan-item-no">${esc(String(index + 1))}</div>
        <div>
          <div class="plan-item-title">${esc(item.type)} · ${esc(item.pattern)}</div>
          <div class="plan-item-detail">${esc(item.description)}</div>
          <div class="plan-item-detail">原文：${esc(source)}</div>
        </div>
        <div class="plan-item-right">${count != null ? `本集出现 ${esc(String(count))} 次` : '本集句型'}</div>
      </div>
    `;
  }

  function collocationHtml(item, index) {
    return `
      <div class="plan-item">
        <div class="plan-item-no">${esc(String(index + 1))}</div>
        <div>
          <div class="plan-item-title">${esc(item.phrase)}${item.ipa ? ` <span class="ipa">/${esc(item.ipa)}/</span>` : ''} <span class="plan-inline-zh">${esc(item.zh)}</span></div>
          <div class="plan-item-detail">语境：${esc(item.context)}</div>
        </div>
        <div class="plan-item-right">${item.count != null ? `全季次数 ${esc(String(item.count))}` : '本集搭配'}</div>
      </div>
    `;
  }

  function weekendLineList(rows) {
    return `<div class="weekend-lines" aria-label="完整英文台词">${rows.map(row => `<div class="weekend-line">${esc(row.en)}</div>`).join('')}</div>`;
  }

  function renderPlan() {
    const planEpisodes = state.planEpisode ? episodes().filter(e => e.episode === state.planEpisode) : episodes();
    const listHtml = planEpisodes.map((e, episodeIndex) => {
      const lines = e.dialogue;
      const grammar = e.grammar;
      const collocations = e.collocations.slice(0, 10);
      const { groups, reviewDays } = newMorningGroups(lines);
      const sentencePractice = buildSentencePractice(grammar);
      const dailyCollocations = pairCollocations(collocations);
      const sentenceKeys = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
      const dayNames = ['一', '二', '三', '四', '五', '六', '日'];
      const sentenceTasks = [
        ...sentencePractice.ranges.map(range => range.start ? `学习新句型 ${range.start}–${range.end}` : '本周暂无句型'),
        `完整复习本周 ${grammar.length} 个句型`,
        `完整复习本周 ${grammar.length} 个句型`
      ];
      const dayCards = dayNames.map((name, dayIndex) => {
        let morningItems;
        if (dayIndex === 5 || dayIndex === 6) {
          // Weekend review always shows the complete episode dialogue.
          morningItems = lines;
        } else {
          morningItems = groups[dayIndex] || [];
        }
        const isReview = reviewDays.has(dayIndex);
        const sentenceItems = sentencePractice[sentenceKeys[dayIndex]] || [];
        const collocItems = dayIndex <= 4 ? (dailyCollocations[dayIndex] || []) : collocations;
        const morningTask = [0, 2, 4].includes(dayIndex)
          ? `学习新台词 ${morningItems.length} 句`
          : (dayIndex === 1 ? '复习周一晨读内容' : (dayIndex === 3 ? '复习周一、周三晨读内容' : '完整复习本周台词（仅英文）'));
        const isPureReview = [1, 3].includes(dayIndex);
        return `
          <article class="plan-day ${dayIndex === 0 ? 'active' : ''}" role="tabpanel">
            <div class="day-block">
              <div class="day-block-heading"><div class="day-block-title">晨读</div><div class="plan-day-meta">${esc(morningTask)}</div></div>
              ${isPureReview ? '<div class="plan-day-meta review-note">同上，不重复罗列台词</div>' : (dayIndex === 5 || dayIndex === 6 ? weekendLineList(morningItems) : lineTable(morningItems, true))}
            </div>
            <div class="day-block">
              <div class="day-block-heading"><div class="day-block-title">句型</div><div class="plan-day-meta">${esc(sentenceTasks[dayIndex])}</div></div>
              <div class="plan-grid">${sentenceItems.map((item, itemIndex) => sentenceHtml(item, itemIndex)).join('') || '<div class="plan-day-meta">本周暂无句型安排。</div>'}</div>
            </div>
            <div class="day-block">
              <div class="day-block-heading"><div class="day-block-title">固定搭配</div><div class="plan-day-meta">${dayIndex <= 4 ? (collocItems.length ? `学习 ${collocItems.length} 个搭配` : '本集搭配已安排完') : `复习本周 ${collocations.length} 个搭配`}</div></div>
              <div class="plan-grid">${collocItems.map((item, itemIndex) => collocationHtml(item, itemIndex)).join('') || '<div class="plan-day-meta">本集暂无更多固定搭配。</div>'}</div>
            </div>
          </article>
        `;
      }).join('');
      const dayTabs = dayNames.map((name, dayIndex) => `<button class="plan-day-tab ${dayIndex === 0 ? 'active' : ''}" data-day-tab="${dayIndex}" role="tab" aria-selected="${dayIndex === 0 ? 'true' : 'false'}">周${esc(name)}</button>`).join('');
      return `
        <section class="plan-week" data-week="${e.episode}">
          <div class="plan-header" data-week-toggle="${e.episode}" role="button" tabindex="0" aria-expanded="false">
            <span class="plan-week-no">W${String(e.episode).padStart(2, '0')}</span>
            <span class="plan-title"><strong>第 ${e.episode} 周 · ${esc(e.titleZh)}</strong><span>${esc(e.titleEn || '')} · ${lines.length} 句 · ${grammar.length} 个句型 · ${collocations.length} 个搭配</span></span>
            <a class="week-download" href="assets/weekly/第${String(e.episode).padStart(2,'0')}周_${esc(e.titleZh)}.docx" download="小猪佩奇第一季_第${String(e.episode).padStart(2,'0')}周_${esc(e.titleZh)}.docx" aria-label="下载第${e.episode}周 Word">Word</a>
            <span class="plan-arrow">›</span>
          </div>
          <div class="plan-body">
            <div class="plan-day-tabs" role="tablist">${dayTabs}</div>
            <div class="week-audio">
              <div class="week-audio-head">
                <span>本集动画音频</span>
                <span class="week-audio-note">约 5 分钟 · 英文原声</span>
              </div>
              <audio controls preload="none" data-week-audio src="assets/audio/peppa-s1/peppa-1-${String(e.episode).padStart(3, '0')}.m4a" aria-label="播放第 ${e.episode} 周 ${esc(e.titleZh)} 音频"></audio>
            </div>
            <div class="plan-days">${dayCards}</div>
          </div>
        </section>
      `;
    }).join('');
    return `
      <div id="weeklyPlanList">${listHtml}</div>
      <div class="overview-footer">
        <p class="overview-desc">每周学习一集。台词按周一、三、五均分推进；周二、四复习前面内容；周六、日完整复习且只看英文。句型和固定搭配均取自本周对应剧集，句型按顺序均分到周一至周五，周六、日完整复习；固定搭配按本集词条依次安排。<button class="stats-help" data-stats-help aria-expanded="false" aria-label="查看统计">?</button></p>
      </div>
      <div class="overview-footer-gap"></div>
      <div class="stats-modal" data-stats-modal hidden>
        <div class="stats-modal-inner">
          <div class="stats-modal-head"><strong>学习统计</strong><button type="button" data-stats-close aria-label="关闭">×</button></div>
          <div class="overview-stats">
            <div class="overview-stat"><strong>52</strong><span>周</span></div>
            <div class="overview-stat"><strong>${episodes().length}</strong><span>集</span></div>
            <div class="overview-stat"><strong>${episodes().reduce((sum, e) => sum + e.lineCount, 0)}</strong><span>组台词</span></div>
            <div class="overview-stat"><strong>${planData.grammar.length}</strong><span>语法句型</span></div>
            <div class="overview-stat"><strong>${planData.collocations.length}</strong><span>固定搭配</span></div>
          </div>
        </div>
      </div>
      </div>
    `;
  }

  function bindPlanEvents(root=document) {
    const statsModal = root.querySelector('[data-stats-modal]');
    const closeStats = () => { statsModal.hidden = true; root.querySelector('[data-stats-help]').setAttribute('aria-expanded','false'); };
    root.querySelector('[data-stats-help]').addEventListener('click', () => {
      statsModal.hidden = false;
      root.querySelector('[data-stats-help]').setAttribute('aria-expanded','true');
    });
    statsModal.querySelector('[data-stats-close]').addEventListener('click', closeStats);
    statsModal.addEventListener('click', event => { if (event.target === statsModal) closeStats(); });
    root.querySelectorAll('[data-day-tab]').forEach(button => {
      button.addEventListener('click', () => {
        const week = button.closest('.plan-week');
        const dayIndex = button.dataset.dayTab;
        week.querySelectorAll('[data-day-tab]').forEach(item => {
          const isActive = item === button;
          item.classList.toggle('active', isActive);
          item.setAttribute('aria-selected', isActive ? 'true' : 'false');
        });
        week.querySelectorAll('.plan-day').forEach((day, index) => day.classList.toggle('active', String(index) === dayIndex));
      });
    });
    root.querySelectorAll('[data-week-audio]').forEach(audio => {
      audio.addEventListener('play', () => {
        root.querySelectorAll('[data-week-audio]').forEach(item => {
          if (item !== audio) item.pause();
        });
      });
    });
    root.querySelectorAll('[data-week-toggle]').forEach(button => {
      const toggleWeek = (event) => {
        if (event.target.closest('.week-download')) return;
        const week = button.closest('.plan-week');
        const isOpen = week.classList.toggle('open');
        button.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        window.requestAnimationFrame(() => syncStickyMetrics(week));
      };
      button.addEventListener('click', toggleWeek);
      button.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        toggleWeek(event);
      });
    });
  }

  function renderSummaryGrammar(rows) {
    if (!rows.length) return '<div class="empty">暂无去重后的语法句型。</div>';
    return `<p class="panel-intro">按全季台词统一去重、归并后整理；出现次数为同一语法句型在全季 52 集中的累计次数，扩展例句为学习练习。</p>
      <table class="grammar-table summary-table">
        <thead><tr><th>序号</th><th>语法分类</th><th>语法句型</th><th>说明</th><th>出现次数</th><th>原句示例</th><th>扩展例句 10 句</th></tr></thead>
        <tbody>${rows.map((row, index) => `<tr>
          <td class="summary-number">${index + 1}</td>
          <td><strong>${esc(row.type)}</strong></td>
          <td class="pattern">${esc(row.pattern)}</td>
          <td>${esc(row.description)}</td>
          <td class="summary-count">${esc(String(row.count || 0))}</td>
          <td class="source">${(row.source || []).map(x => `<div>${esc(x)}</div>`).join('')}</td>
          <td><ol class="examples">${(row.extensions || []).map(x => `<li>${esc(x.replace(/^\d+\.\s*/, ''))}</li>`).join('')}</ol></td>
        </tr>`).join('')}</tbody>
      </table>`;
  }

  function renderSummaryCollocations(rows) {
    if (!rows.length) return '<div class="empty">暂无去重后的固定搭配。</div>';
    return `<p class="panel-intro">固定搭配已按名称归一、合并同义形式并去重；出现次数为全季累计次数，语境保留原台词。</p>
      <table class="colloc-table summary-table">
        <thead><tr><th>序号</th><th>固定搭配</th><th>音标</th><th>中文</th><th>出现次数</th><th>典型语境</th></tr></thead>
        <tbody>${rows.map((row, index) => `<tr>
          <td class="summary-number">${index + 1}</td>
          <td class="phrase">${esc(row.phrase)}</td>
          <td class="ipa">${row.ipa ? `/${esc(row.ipa)}/` : '—'}</td>
          <td>${esc(row.zh)}</td>
          <td class="summary-count">${esc(String(row.count || 0))}</td>
          <td class="context">${esc(row.context)}</td>
        </tr>`).join('')}</tbody>
      </table>`;
  }

  function renderStudySummary() {
    const grammarRows = planData.grammar;
    const collocationRows = planData.collocations;
    return `
      <div class="summary-content">
        <header class="summary-hero">
          <div class="overview-kicker">PEPPA PIG · SEASON 1 STUDY REFERENCE</div>
          <h2 class="overview-title">全季去重句型与固定搭配</h2>
          <p class="overview-desc">将第一季 52 集台词中的语法句型和固定搭配统一归并、去重，作为逐集学习的补充索引。</p>
          <div class="summary-stats">
            <div><strong>${grammarRows.length}</strong><span>去重句型</span></div>
            <div><strong>${collocationRows.length}</strong><span>去重固定搭配</span></div>
          </div>
        </header>
        <div class="summary-tabs" role="tablist">
          <button class="summary-tab ${state.summaryTab === 'grammar' ? 'active' : ''}" data-summary-tab="grammar" role="tab">去重句型 ${grammarRows.length}</button>
          <button class="summary-tab ${state.summaryTab === 'collocations' ? 'active' : ''}" data-summary-tab="collocations" role="tab">固定搭配 ${collocationRows.length}</button>
        </div>
        <section class="summary-panel" data-summary-panel="grammar" ${state.summaryTab === 'grammar' ? '' : 'hidden'}>${renderSummaryGrammar(grammarRows)}</section>
        <section class="summary-panel" data-summary-panel="collocations" ${state.summaryTab === 'collocations' ? '' : 'hidden'}>${renderSummaryCollocations(collocationRows)}</section>
      </div>
    `;
  }

  function bindSummaryEvents(root=document) {
    root.querySelectorAll('[data-summary-tab]').forEach(button => {
      button.addEventListener('click', () => {
        state.summaryTab = button.dataset.summaryTab;
        root.querySelectorAll('[data-summary-tab]').forEach(item => item.classList.toggle('active', item === button));
        root.querySelectorAll('[data-summary-panel]').forEach(panel => { panel.hidden = panel.dataset.summaryPanel !== state.summaryTab; });
      });
    });
  }

  function renderPlanOnly() {
    document.querySelector('#content .plan-content-wrap').innerHTML = renderPlan();
    bindPlanEvents(document.querySelector('#content .plan-content-wrap'));
  }

  function render() {
    const s = currentSeries();
    renderSeriesShell();
    const isPeppaReferenceView = !!(s.plan && ['plan', 'summary'].includes(state.view));
    document.body.classList.toggle('plan-view', isPeppaReferenceView);
    if (s.plan && state.view === 'plan') {
      const loading = document.querySelector('#loading');
      if (loading) loading.hidden = true;
      $('#content').innerHTML = '<div class="plan-content-wrap">' + renderPlan() + '</div>';
      bindPlanEvents($('#content'));
      syncStickyMetrics($('#content'));
      return;
    }
    if (s.plan && state.view === 'summary') {
      const loading = document.querySelector('#loading');
      if (loading) loading.hidden = true;
      $('#content').innerHTML = renderStudySummary();
      bindSummaryEvents($('#content'));
      syncStickyMetrics($('#content'));
      return;
    }
    if (!document.querySelector('#content #episodeView')) {
      $('#content').innerHTML = `
        <div id="episodeView" hidden>
          <div class="episode-hero">
            <div>
              <div class="episode-kicker" id="episodeKicker"></div>
              <h2 id="episodeTitle"></h2>
              <p class="episode-en-title" id="episodeEnTitle"></p>
            </div>
            <div class="episode-nav">
              <button class="icon-btn" id="prevBtn" aria-label="上一集">←</button>
              <button class="icon-btn" id="nextBtn" aria-label="下一集">→</button>
            </div>
          </div>
          <div class="stats" id="stats"></div>
          <div class="tabs" role="tablist">
            <button class="tab active" data-tab="dialogue" role="tab">台词整理</button>
            <button class="tab" data-tab="grammar" role="tab">语法句型</button>
            <button class="tab" data-tab="collocations" role="tab">固定搭配</button>
          </div>
          <div class="tab-panel" id="dialoguePanel"></div>
          <div class="tab-panel" id="grammarPanel" hidden></div>
          <div class="tab-panel" id="collocationsPanel" hidden></div>
        </div>
      `;
    }
    const e = episode(); if (!e) return;
    const loading = document.querySelector('#loading');
    if (loading) loading.hidden = true;
    const episodeView = document.querySelector('#content #episodeView');
    if (episodeView) episodeView.hidden = false;
    $('#prevBtn').addEventListener('click', () => { if (state.episode > 1) { state.episode--; render(); } });
    $('#nextBtn').addEventListener('click', () => { if (state.episode < episodes().length) { state.episode++; render(); } });
    document.querySelectorAll('.tab').forEach(btn => btn.addEventListener('click', () => { state.tab = btn.dataset.tab; render(); }));
    document.querySelector('#episodeKicker').textContent = `第 ${e.episode} 集 · ${e.range} 集单元`;
    document.querySelector('#episodeTitle').textContent = e.titleZh;
    document.querySelector('#episodeEnTitle').textContent = e.titleEn || s.title;
    document.querySelector('#stats').innerHTML = stats(e);
    $('#prevBtn').disabled = e.episode <= 1; $('#nextBtn').disabled = e.episode >= episodes().length;
    document.querySelector('#dialoguePanel').innerHTML = renderDialogue(e);
    document.querySelector('#grammarPanel').innerHTML = renderGrammar(e);
    document.querySelector('#collocationsPanel').innerHTML = renderCollocations(e);
    document.querySelectorAll('.tab').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === state.tab));
    document.querySelectorAll('.tab-panel').forEach(panel => panel.hidden = panel.id !== `${state.tab}Panel`);
    renderList();
    syncStickyMetrics(document);
  }

  search.addEventListener('input', e => { state.query = e.target.value; renderList(); });
  document.querySelectorAll('.tab').forEach(btn => btn.addEventListener('click', () => { state.tab = btn.dataset.tab; render(); }));
  $('#prevBtn').addEventListener('click', () => { if (state.episode > 1) { state.episode--; render(); } });
  $('#nextBtn').addEventListener('click', () => { if (state.episode < episodes().length) { state.episode++; render(); } });
  window.addEventListener('resize', () => syncStickyMetrics(document));
  if (window.ResizeObserver) {
    const siteHeader = document.querySelector('.site-header');
    if (siteHeader) new ResizeObserver(() => syncStickyMetrics(document)).observe(siteHeader);
  }
  window.addEventListener('hashchange', () => {
    const hash = location.hash.replace('#', '').split('?')[0];
    const targetView = hash === 'peppa-plan' ? 'plan' : (hash === 'peppa-summary' ? 'summary' : 'episode');
    const next = ['peppa', 'forest', 'journey'].includes(hash) ? hash : (['peppa-plan', 'peppa-summary'].includes(hash) ? 'peppa' : 'peppa');
    const shouldRender = next !== state.seriesId || (next === 'peppa' && targetView !== state.view);
    if (shouldRender) {
      if (next !== state.seriesId) { state.episode = 1; state.range = 'all'; state.query = ''; search.value = ''; }
      state.seriesId = next; state.view = targetView; render();
    }
  });
  for (const row of currentSeries().episodes) {
    row.dialogue.forEach((line, index) => { line.lineNumber = index + 1; });
  }
  render();
})();
