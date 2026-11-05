/* 主逻辑：表单绑定、智能生成流程、样式切换、预览缩放、导出、配置弹窗 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const STORE_DRAFT = 'ghxhs.draft.v1';
  const STORE_STYLE = 'ghxhs.style.v1';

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

  function renderAll() { GX.card.render(collect()); saveDraft(); }

  let draftTimer = null;
  function saveDraft() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      try { localStorage.setItem(STORE_DRAFT, JSON.stringify(collect())); } catch (e) { /* 忽略 */ }
    }, 300);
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
    title: '🪟 Windows 原来还能这样用？微软宝藏工具箱',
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
    fillForm(DEMO);
    renderAll();
    fillXhsPanel(DEMO_XHS);
  }

  /* ---------------- 预览缩放 ---------------- */
  // 断点与 CSS 约定一致：≥1400px 三栏 / ≤1399px 两栏或单列（纵向自然流）
  const mqWide = window.matchMedia('(min-width: 1400px)');

  function fitPreview() {
    const area = $('previewArea');
    const stage = $('previewStage');
    const wrap = $('previewWrap');
    const pad = mqWide.matches ? 72 : 48;
    const availW = area.clientWidth - pad;
    // 三栏：卡片在独立预览列内按高宽双向适配；两栏/单列：预览纵向自然流，只按宽度缩放
    const availH = mqWide.matches ? area.clientHeight - pad : Infinity;
    const s = Math.max(0.1, Math.min(availW / 1080, availH / 1440, 1));
    stage.style.transform = 'scale(' + s + ')';
    wrap.style.width = 1080 * s + 'px';
    wrap.style.height = 1440 * s + 'px';
  }
  window.addEventListener('resize', fitPreview);
  if (mqWide.addEventListener) mqWide.addEventListener('change', fitPreview);
  else if (mqWide.addListener) mqWide.addListener(fitPreview);
  // 侧栏面板折叠/展开、预览区或文案面板尺寸变化时重新适配
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(fitPreview);
    ro.observe($('previewArea'));
    ro.observe($('xhsCopyPanel'));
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
    { id: 'style-magazine', name: '复古杂志', desc: '奶油底 · 墨绿衬线', bg: '#F7F3E8', fg: '#1D3B2C', ac: '#A9772F', icon: '📰' },
    { id: 'style-blush', name: '小红书暖粉', desc: '奶油粉 · 圆角', bg: '#FFF6F2', fg: '#402E2B', ac: '#E4574A', icon: '🌸' },
    { id: 'style-mono', name: '极简黑白', desc: '白底 · 瑞士网格', bg: '#FFFFFF', fg: '#141414', ac: '#141414', icon: '◼️' },
    { id: 'style-night', name: '暗夜科技', desc: '深蓝 · 荧光青', bg: '#0D1524', fg: '#EAF1FB', ac: '#53C7F5', icon: '🌙' }
  ];

  function buildStyleGrid() {
    const grid = $('styleGrid');
    grid.innerHTML = '';
    const current = localStorage.getItem(STORE_STYLE) || 'style-magazine';
    THEMES.forEach(t => {
      const btn = document.createElement('button');
      btn.className = 'style-item' + (t.id === current ? ' active' : '');
      btn.innerHTML =
        '<span class="style-swatch" style="background:' + t.bg + ';color:' + t.ac + '">' + t.icon + '</span>' +
        '<span class="t"><b>' + t.name + '</b><span>' + t.desc + '</span></span>';
      btn.addEventListener('click', () => {
        localStorage.setItem(STORE_STYLE, t.id);
        grid.querySelectorAll('.style-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        GX.card.setStyle(t.id);
      });
      grid.appendChild(btn);
    });
    GX.card.setStyle(current);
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
    btn.disabled = true;
    resetSteps();

    try {
      // 步骤 1：读取 README + 仓库信息
      setStep(1, 'active');
      toast('正在读取 ' + parsed.owner + '/' + parsed.repo + ' 的 README…');
      const meta = await GX.github.fetchRepoMeta(parsed.owner, parsed.repo, cfg.ghToken);
      const readme = await GX.github.fetchReadme(parsed.owner, parsed.repo, cfg.ghToken);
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
        renderAll();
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
      renderAll();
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
    }
  }

  /* ---------------- 图片上传 / 外链 ---------------- */
  function handleImageFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast('请选择图片文件', 'warn'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      state.image = { src: reader.result };
      renderAll();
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
      renderAll();
    });
    $('btnImgClear').addEventListener('click', () => {
      state.image = null;
      $('f_imgFile').value = '';
      $('f_imgUrl').value = '';
      renderAll();
    });

    // 导出
    $('btnExport').addEventListener('click', async () => {
      const btn = $('btnExport');
      btn.disabled = true;
      try {
        const title = $('f_title').value.trim() || '卡片';
        await GX.exporter.downloadPNG($('cardRoot'), '小红书卡片-' + title + '-' + todayStr() + '.png');
        toast('✅ 已导出 PNG（1080×1440）', 'ok');
      } catch (e) {
        toast('导出失败：' + e.message, 'error', 5000);
      } finally {
        btn.disabled = false;
      }
    });

    $('btnCopy').addEventListener('click', async () => {
      try {
        await GX.exporter.copyPNG($('cardRoot'));
        toast('✅ 图片已复制，可直接粘贴到小红书', 'ok');
      } catch (e) {
        toast(e.message, 'warn', 5000);
      }
    });

    // 小红书文案：标题字数实时计数 + 复制按钮
    $('xhs_title').addEventListener('input', updateTitleCount);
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

    // 恢复草稿或示例数据
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(STORE_DRAFT) || 'null'); } catch (e) { /* 忽略 */ }
    if (draft && draft.title) {
      fillForm(draft);
      renderAll();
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
