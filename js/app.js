/* 主逻辑：表单绑定、智能生成流程、样式切换、预览缩放、导出、配置弹窗 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const STORE_DRAFT = 'ghxhs.draft.v1';
  const STORE_STYLE = 'ghxhs.style.v1';
  const STORE_IMG = 'ghxhs.img.v1';

  const state = {
    meta: null,      // GitHub repo 元信息
    readme: '',      // 原始 README
    image: null      // {src} 自定义图片
  };

  /* ---------------- Toast ---------------- */
  let toastTimer = null;
  function toast(msg, type, ms) {
    const el = $('toast');
    el.textContent = msg;
    el.className = 'toast' + (type ? ' ' + type : '');
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms || 3600);
  }

  /* ---------------- 步骤条 ---------------- */
  function setStep(n, st) {
    const li = document.querySelector('#steps li[data-step="' + n + '"]');
    if (li) li.dataset.state = st;
  }
  function resetSteps() {
    [1, 2, 3].forEach(n => setStep(n, 'pending'));
  }

  /* ---------------- 表单数据 ---------------- */
  const FIELDS = ['no', 'index', 'series', 'tagline', 'category', 'title', 'subtitle',
    'stars', 'usage', 'points', 'quote', 'audience', 'caveat', 'emoji', 'lang',
    'repo', 'author', 'date', 'page', 'pageTotal'];

  function collect() {
    const d = {};
    FIELDS.forEach(f => { d[f] = $('f_' + f).value; });
    d.points = $('f_points').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 4);
    d.image = state.image;
    return d;
  }

  function fillForm(d) {
    FIELDS.forEach(f => { $('f_' + f).value = d[f] != null ? d[f] : ''; });
  }

  // 输入时同一帧只渲染一次，避免 input + change 连打两次布局
  let renderQueued = false;
  let renderRaf = 0;
  function flushRender() {
    renderQueued = false;
    renderRaf = 0;
    GX.card.render(collect());
    saveDraft();
  }
  function renderAll() {
    if (renderQueued) return;
    renderQueued = true;
    renderRaf = requestAnimationFrame(flushRender);
  }
  function renderNow() {
    if (renderRaf) cancelAnimationFrame(renderRaf);
    renderQueued = false;
    renderRaf = 0;
    GX.card.render(collect());
    saveDraft();
  }

  let draftTimer = null;
  function draftPayload() {
    const d = {};
    FIELDS.forEach(f => { d[f] = $('f_' + f).value; });
    d.xhs_title = $('xhs_title').value;
    d.xhs_content = $('xhs_content').value;
    d.xhs_tags = $('xhs_tags').value;
    return d;
  }
  function saveDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_DRAFT, JSON.stringify(draftPayload())); } catch (e) { /* 忽略 */ }
    }, 400);
  }
  // 图片单独存：data URL 可能数 MB，不能跟每次按键的文案草稿绑在一起序列化
  function saveImage() {
    try {
      if (state.image && state.image.src) localStorage.setItem(STORE_IMG, state.image.src);
      else localStorage.removeItem(STORE_IMG);
    } catch (e) {
      try { localStorage.removeItem(STORE_IMG); } catch (err) { /* 超出配额则放弃图片草稿 */ }
    }
  }

  /* ---------------- 示例数据 ---------------- */
  function todayStr() {
    const t = new Date();
    const p = n => String(n).padStart(2, '0');
    return t.getFullYear() + '-' + p(t.getMonth() + 1) + '-' + p(t.getDate());
  }

  const DEMO = {
    no: '002', index: '01',
    series: 'GitHub 宝藏精选', tagline: '高星项目 · 逐个认识',
    category: 'Windows 效率工具',
    title: 'PowerToys', subtitle: 'Windows 原来还能这样用？',
    stars: '约 13.96 万', usage: '安装桌面程序',
    points: '自由分区排列窗口\n批量重命名文件\n识别屏幕上的文字',
    quote: '微软做的免费效率工具箱，把常用操作变得更顺手。',
    audience: 'Windows 办公和学习用户',
    caveat: '仅支持 Windows；功能较多，可按需开启。',
    lang: 'C++', emoji: '🪟',
    repo: 'microsoft/PowerToys', author: 'Mr. Vmn',
    date: todayStr(), page: '02', pageTotal: '11'
  };

  const DEMO_XHS = {
    title: '🪟 Windows 原来还能这样用',
    content: '微软官方出品的免费效率工具箱 PowerToys，把 Windows 常用操作全部变顺手👇\n🖥️ 窗口一键分区排版\n📁 文件批量重命名\n🔍 识别屏幕上的文字\n装完直呼相见恨晚，办公学习效率直接翻倍！\n先收藏起来慢慢看～',
    tags: '#GitHub #开源项目 #Windows #效率工具 #PowerToys'
  };

  function updateTitleCount() {
    const n = Array.from($('xhs_title').value.trim()).length;
    const el = $('xhsTitleCount');
    el.textContent = n + '/20';
    el.classList.toggle('over', n > 20);
  }

  function fillXhsPanel(x) {
    $('xhs_title').value = x.title || '';
    $('xhs_content').value = x.content || '';
    $('xhs_tags').value = x.tags || '';
    updateTitleCount();
  }

  function loadDemo() {
    state.image = null;
    saveImage();
    fillForm(DEMO);
    renderNow();
    fillXhsPanel(DEMO_XHS);
  }

  /* ---------------- 预览缩放 ---------------- */
  // 断点与 CSS 约定一致：≥1400px 三栏 / ≤1399px 两栏或单列（纵向自然流）
  const mqWide = window.matchMedia('(min-width: 1400px)');

  function fitPreview() {
    const area = $('previewArea');
    const stage = $('previewStage');
    const wrap = $('previewWrap');
    const cs = getComputedStyle(area);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const bar = area.querySelector('.preview-bar');
    const barH = bar ? bar.offsetHeight + 10 : 0;
    const availW = area.clientWidth - padX;
    // 三栏：卡片在独立预览列内按高宽双向适配；两栏/单列：预览纵向自然流，只按宽度缩放
    const availH = mqWide.matches ? area.clientHeight - padY - barH : Infinity;
    const s = Math.max(0.12, Math.min(availW / 1080, availH / 1440, 1));
    const scale = 'scale(' + s + ')';
    if (stage.style.transform !== scale) stage.style.transform = scale;
    const w = (1080 * s) + 'px';
    const h = (1440 * s) + 'px';
    if (wrap.style.width !== w) wrap.style.width = w;
    if (wrap.style.height !== h) wrap.style.height = h;
    const stack = area.querySelector('.preview-stack');
    if (stack && stack.style.width !== w) stack.style.width = w;
  }
  let fitQueued = false;
  function scheduleFitPreview() {
    if (fitQueued) return;
    fitQueued = true;
    requestAnimationFrame(() => {
      fitQueued = false;
      fitPreview();
    });
  }
  window.addEventListener('resize', scheduleFitPreview);
  if (mqWide.addEventListener) mqWide.addEventListener('change', scheduleFitPreview);
  else if (mqWide.addListener) mqWide.addListener(scheduleFitPreview);
  if (window.ResizeObserver) {
    new ResizeObserver(scheduleFitPreview).observe($('previewArea'));
  }

  /* ---------------- 文本复制（含 file:// 环境降级） ---------------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta);
      ta.select();
      try {
        const ok = document.execCommand('copy');
        ta.remove();
        ok ? resolve() : reject(new Error('复制失败，请手动选择文本复制'));
      } catch (e) {
        ta.remove();
        reject(e);
      }
    });
  }

  function copyField(id) {
    const val = $(id).value;
    if (!val.trim()) { toast('内容为空，先运行「智能生成」或手动填写', 'warn'); return; }
    copyText(val).then(
      () => toast('✅ 已复制到剪贴板', 'ok', 2000),
      e => toast('复制失败：' + (e.message || e), 'error')
    );
  }

  /* ---------------- 样式选择 ---------------- */
  const THEMES = [
    { id: 'style-magazine', name: '复古杂志', desc: '奶油底 · 墨绿衬线', bg: '#F7F3E8', fg: '#1D3B2C', ac: '#A9772F' },
    { id: 'style-blush', name: '小红书暖粉', desc: '奶油粉 · 圆角', bg: '#FFF6F2', fg: '#402E2B', ac: '#E4574A' },
    { id: 'style-mono', name: '极简黑白', desc: '白底 · 瑞士网格', bg: '#FFFFFF', fg: '#141414', ac: '#141414' },
    { id: 'style-night', name: '暗夜科技', desc: '深蓝 · 荧光青', bg: '#0D1524', fg: '#EAF1FB', ac: '#53C7F5' },
    { id: 'style-washi', name: '和纸朱印', desc: '宣纸网格 · 朱印双框', bg: '#F4EBDC', fg: '#2B2419', ac: '#C23B2E' },
    { id: 'style-news', name: '头版报纸', desc: '新闻纸 · 粗栏线', bg: '#F6F3EA', fg: '#161616', ac: '#9E1B16' },
    { id: 'style-pop', name: '波普撞色', desc: '明黄网点 · 硬边色块', bg: '#FFE84A', fg: '#141414', ac: '#FF2E63' },
    { id: 'style-terminal', name: '终端磷光', desc: '黑底等宽 · 扫描线', bg: '#071007', fg: '#C8FFD4', ac: '#5DFF8A' },
    { id: 'style-aurora', name: '极光玻璃', desc: '暗底渐变 · 玻璃块', bg: '#120E28', fg: '#F6F2FF', ac: '#7EF0D0' },
    { id: 'style-film', name: '胶片暗房', desc: '片孔齿边 · 琥珀暖调', bg: '#1C1410', fg: '#F6E7D4', ac: '#E8A15A' }
  ];

  function swatchInk(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (r * 299 + g * 587 + b * 114) / 1000 < 150;
  }

  function selectStyle(id) {
    const theme = THEMES.find(t => t.id === id) || THEMES[0];
    try { localStorage.setItem(STORE_STYLE, theme.id); } catch (e) { /* 忽略 */ }
    GX.card.setStyle(theme.id);
    const grid = $('styleGrid');
    grid.querySelectorAll('.style-item').forEach((btn, i) => {
      const on = THEMES[i] && THEMES[i].id === theme.id;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const quick = $('previewStyles');
    if (quick) {
      quick.querySelectorAll('.preview-dotbtn').forEach((btn, i) => {
        const on = THEMES[i] && THEMES[i].id === theme.id;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
    $('previewStyleName').textContent = theme.name;
    $('previewStyleDot').style.background = theme.ac;
    const count = $('styleCount');
    if (count) count.textContent = THEMES.length + ' 套';
  }

  function buildStyleGrid() {
    const grid = $('styleGrid');
    grid.replaceChildren();
    grid.setAttribute('role', 'listbox');
    grid.setAttribute('aria-label', '卡片模板');
    let current = 'style-magazine';
    try { current = localStorage.getItem(STORE_STYLE) || current; } catch (e) { /* 忽略 */ }
    if (!THEMES.some(t => t.id === current)) current = 'style-magazine';

    THEMES.forEach(t => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'style-item';
      btn.setAttribute('role', 'option');
      btn.title = t.name + ' · ' + t.desc;

      const sw = document.createElement('span');
      sw.className = 'style-swatch';
      sw.style.background = t.bg;
      sw.style.color = t.ac;
      sw.style.boxShadow = 'inset 0 0 0 1px ' + (swatchInk(t.bg) ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.14)');
      ['sw-bar', 'sw-title', 'sw-line', 'sw-line short'].forEach(cls => {
        const mark = document.createElement('i');
        mark.className = cls;
        sw.appendChild(mark);
      });

      const label = document.createElement('span');
      label.className = 't';
      const name = document.createElement('b');
      name.textContent = t.name;
      const desc = document.createElement('span');
      desc.textContent = t.desc;
      label.appendChild(name);
      label.appendChild(desc);

      btn.appendChild(sw);
      btn.appendChild(label);
      btn.addEventListener('click', () => selectStyle(t.id));
      grid.appendChild(btn);
    });

    const quick = $('previewStyles');
    if (quick) {
      quick.replaceChildren();
      THEMES.forEach(t => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'preview-dotbtn';
        dot.title = t.name + ' · ' + t.desc;
        dot.setAttribute('role', 'option');
        dot.setAttribute('aria-label', t.name);
        dot.style.background = t.bg;
        dot.style.color = t.ac;
        const mark = document.createElement('i');
        dot.appendChild(mark);
        dot.addEventListener('click', () => selectStyle(t.id));
        quick.appendChild(dot);
      });
    }
    selectStyle(current);
  }

  /* ---------------- 配置弹窗 ---------------- */
  // 弹窗一旦有手动输入，就不再用已保存配置覆盖表单（关闭重开也不丢已填内容）
  let cfgTouched = false;

  function openConfig() {
    if (!cfgTouched) {
      const cfg = GX.ai.load();
      $('cfg_baseUrl').value = cfg.baseUrl;
      $('cfg_apiKey').value = cfg.apiKey;
      $('cfg_model').value = cfg.model;
      $('cfg_temp').value = cfg.temperature;
      $('cfg_ghToken').value = cfg.ghToken || '';
    }
    $('configModal').hidden = false;
  }
  function closeConfig() { $('configModal').hidden = true; }

  function readConfigForm() {
    return {
      baseUrl: $('cfg_baseUrl').value.trim(),
      apiKey: $('cfg_apiKey').value.trim(),
      model: $('cfg_model').value.trim(),
      temperature: Number($('cfg_temp').value) || 0.6,
      ghToken: $('cfg_ghToken').value.trim()
    };
  }

  function refreshCfgChip() {
    const cfg = GX.ai.load();
    const chip = $('cfgChip');
    if (GX.ai.isConfigured(cfg)) {
      chip.textContent = '✓ ' + cfg.model;
      chip.classList.add('ok');
    } else {
      chip.textContent = '未配置 API';
      chip.classList.remove('ok');
    }
  }

  /* ---------------- 智能生成流程 ---------------- */
  async function generate() {
    const parsed = GX.github.parseInput($('repoUrl').value);
    if (!parsed) {
      toast('请输入正确的项目地址，如 https://github.com/owner/repo', 'warn');
      return;
    }

    const cfg = GX.ai.load();
    const btn = $('btnGenerate');
    const btnLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = '生成中…';
    resetSteps();

    try {
      // 步骤 1：仓库信息与 README 互不依赖，并行请求
      setStep(1, 'active');
      toast('正在读取 ' + parsed.owner + '/' + parsed.repo + ' 的 README…');
      const [meta, readme] = await Promise.all([
        GX.github.fetchRepoMeta(parsed.owner, parsed.repo, cfg.ghToken),
        GX.github.fetchReadme(parsed.owner, parsed.repo, cfg.ghToken)
      ]);
      state.meta = meta;
      state.readme = readme;

      // 展示 README 摘要
      $('readmeLen').textContent = readme.length;
      $('readmePre').textContent = readme.slice(0, 2000) + (readme.length > 2000 ? '\n…' : '');
      $('readmeBox').hidden = false;
      setStep(1, 'done');

      // 先用仓库真实信息填充基础字段（AI 失败也有底）
      $('f_repo').value = meta.full_name;
      $('f_title').value = meta.name;
      $('f_stars').value = GX.github.formatStars(meta.stargazers_count);
      $('f_lang').value = meta.language || '';
      $('f_date').value = todayStr();

      // 步骤 2：AI 解析
      if (!GX.ai.isConfigured(cfg)) {
        setStep(2, 'error');
        toast('尚未配置 AI 接口，已先填入仓库基础信息。点击右上角「⚙️ 配置 API」后重新生成。', 'warn', 5000);
        openConfig();
        renderNow();
        return;
      }

      setStep(2, 'active');
      toast('AI 正在解析 README，请稍候…');
      const content = await GX.ai.parseRepo(cfg, meta, readme);
      setStep(2, 'done');

      // 步骤 3：填充卡片
      setStep(3, 'active');
      $('f_title').value = content.title || $('f_title').value;
      $('f_subtitle').value = content.subtitle;
      $('f_category').value = content.category || ((meta.language || '开源') + ' 开源项目');
      $('f_usage').value = content.usage;
      $('f_stars').value = content.stars || $('f_stars').value;
      $('f_points').value = content.points.join('\n');
      $('f_quote').value = content.summary;
      $('f_audience').value = content.audience;
      $('f_caveat').value = content.caveat;
      $('f_emoji').value = content.emoji;
      renderNow();
      setStep(3, 'done');

      // 同步生成小红书发布文案
      fillXhsPanel({
        title: content.xhs_title || $('f_subtitle').value,
        content: content.xhs_content || ($('f_quote').value + '\n' + content.points.join('、') + '。'),
        tags: (content.xhs_tags || []).join(' ')
      });
      fitPreview();

      toast('✅ 卡片生成完成，发布文案已同步生成', 'ok');
    } catch (e) {
      // 找到当前活跃步骤标记为失败
      const active = document.querySelector('#steps li[data-state="active"]');
      if (active) active.dataset.state = 'error';
      toast('❌ ' + e.message, 'error', 6000);
    } finally {
      btn.disabled = false;
      btn.textContent = btnLabel;
    }
  }

  /* ---------------- 图片上传 / 外链 ---------------- */
  function handleImageFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast('请选择图片文件', 'warn'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      state.image = { src: reader.result };
      saveImage();
      renderNow();
      toast('图片已替换到卡片', 'ok');
    };
    reader.readAsDataURL(file);
  }

  /* ---------------- 事件绑定 ---------------- */
  function bind() {
    // 表单 → 卡片实时渲染
    FIELDS.forEach(f => {
      const el = $('f_' + f);
      el.addEventListener('input', renderAll);
      el.addEventListener('change', renderAll);
    });

    $('repoUrl').addEventListener('keydown', e => { if (e.key === 'Enter') generate(); });
    $('btnGenerate').addEventListener('click', generate);

    $('btnDemo').addEventListener('click', loadDemo);

    // 图片
    $('f_imgFile').addEventListener('change', e => handleImageFile(e.target.files[0]));
    $('f_imgUrl').addEventListener('change', e => {
      const url = e.target.value.trim();
      if (!url) return;
      state.image = { src: url };
      saveImage();
      renderNow();
    });
    $('btnImgClear').addEventListener('click', () => {
      state.image = null;
      $('f_imgFile').value = '';
      $('f_imgUrl').value = '';
      saveImage();
      renderNow();
    });

    // 导出
    $('btnExport').addEventListener('click', async () => {
      const btn = $('btnExport');
      const old = btn.textContent;
      btn.disabled = true;
      btn.textContent = '导出中…';
      try {
        const title = $('f_title').value.trim() || '卡片';
        await GX.exporter.downloadPNG($('cardRoot'), '小红书卡片-' + title + '-' + todayStr() + '.png');
        toast('✅ 已导出 PNG（1080×1440）', 'ok');
      } catch (e) {
        toast('导出失败：' + e.message, 'error', 5000);
      } finally {
        btn.disabled = false;
        btn.textContent = old;
      }
    });

    $('btnCopy').addEventListener('click', async () => {
      const btn = $('btnCopy');
      const old = btn.textContent;
      btn.disabled = true;
      btn.textContent = '复制中…';
      try {
        await GX.exporter.copyPNG($('cardRoot'));
        toast('✅ 图片已复制，可直接粘贴到小红书', 'ok');
      } catch (e) {
        toast(e.message, 'warn', 5000);
      } finally {
        btn.disabled = false;
        btn.textContent = old;
      }
    });

    // 小红书文案：标题字数实时计数 + 复制按钮
    $('xhs_title').addEventListener('input', () => { updateTitleCount(); saveDraft(); });
    $('xhs_content').addEventListener('input', saveDraft);
    $('xhs_tags').addEventListener('input', saveDraft);
    document.querySelectorAll('.xhs-block [data-copy]').forEach(btn => {
      btn.addEventListener('click', () => copyField(btn.dataset.copy));
    });
    $('btnCopyAll').addEventListener('click', () => {
      const title = $('xhs_title').value.trim();
      const content = $('xhs_content').value.trim();
      const tags = $('xhs_tags').value.trim();
      const all = [title, content, tags].filter(Boolean).join('\n\n');
      if (!all) { toast('内容为空，先运行「智能生成」或手动填写', 'warn'); return; }
      copyText(all).then(
        () => toast('✅ 标题 + 正文 + 标签 已全部复制', 'ok', 2400),
        e => toast('复制失败：' + (e.message || e), 'error')
      );
    });

    // 配置弹窗：只允许通过右上角 ✕ 或「保存配置」关闭，
    // 点击遮罩层 / 按 Esc 均不关闭，避免复制粘贴信息时误关丢失输入
    $('btnConfig').addEventListener('click', openConfig);
    $('cfgClose').addEventListener('click', closeConfig);

    ['cfg_baseUrl', 'cfg_apiKey', 'cfg_model', 'cfg_temp', 'cfg_ghToken'].forEach(id => {
      $(id).addEventListener('input', () => { cfgTouched = true; });
    });

    $('cfgSave').addEventListener('click', () => {
      const cfg = readConfigForm();
      if (!cfg.baseUrl || !cfg.apiKey || !cfg.model) {
        toast('Base URL、API Key、模型名称均必填', 'warn');
        return;
      }
      GX.ai.save(cfg);
      cfgTouched = false;
      refreshCfgChip();
      closeConfig();
      toast('✅ 配置已保存到本机', 'ok');
    });

    $('cfgTest').addEventListener('click', async () => {
      const btn = $('cfgTest');
      btn.disabled = true;
      btn.textContent = '测试中…';
      try {
        const r = await GX.ai.testConnection(readConfigForm());
        toast('✅ 连接成功（' + r.ms + 'ms）：' + r.reply, 'ok', 5000);
      } catch (e) {
        toast('❌ ' + e.message, 'error', 6000);
      } finally {
        btn.disabled = false;
        btn.textContent = '🔌 测试连接';
      }
    });

    // 预设 chips
    $('cfgPresets').addEventListener('click', e => {
      const b = e.target.closest('button[data-b]');
      if (!b) return;
      $('cfg_baseUrl').value = b.dataset.b;
      $('cfg_model').value = b.dataset.m;
      cfgTouched = true;
    });
  }

  /* ---------------- 启动 ---------------- */
  function init() {
    bind();
    buildStyleGrid();

    // 恢复草稿或示例数据（文案与图片分开存；旧草稿里的 points 数组、内嵌图片仍可读）
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(STORE_DRAFT) || 'null'); } catch (e) { /* 忽略 */ }
    let img = '';
    try { img = localStorage.getItem(STORE_IMG) || ''; } catch (e) { /* 忽略 */ }
    if (!img && draft && draft.image && draft.image.src) img = draft.image.src;
    if (draft && (draft.title || draft.xhs_title)) {
      if (img) state.image = { src: img };
      if (Array.isArray(draft.points)) draft.points = draft.points.join('\n');
      fillForm(draft);
      fillXhsPanel({
        title: draft.xhs_title || '',
        content: draft.xhs_content || '',
        tags: draft.xhs_tags || ''
      });
      renderNow();
    } else {
      loadDemo();
    }

    refreshCfgChip();
    updateTitleCount();
    fitPreview();
    if ('fonts' in document) document.fonts.ready.then(() => GX.card.fit());

    // URL 参数入口（扩展 popup 会带参打开工作台；网页版无参数时无感知）：
    //   ?repo=owner/repo  预填项目地址
    //   &auto=1           预填后自动触发「智能生成」
    try {
      const qs = new URLSearchParams(location.search);
      const repo = qs.get('repo');
      if (repo) {
        $('repoUrl').value = repo;
        if (qs.get('auto') === '1') generate();
      }
    } catch (e) { /* 忽略 */ }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
