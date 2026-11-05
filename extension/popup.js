/* popup：自动识别当前标签页的 GitHub 仓库 + 手动粘贴入口 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);

  /* GitHub 首页的功能路径（非仓库页），排除误识别 */
  const RESERVED = new Set([
    'features', 'pricing', 'topics', 'search', 'orgs', 'settings', 'notifications',
    'explore', 'marketplace', 'collections', 'trending', 'sponsors', 'about', 'security',
    'enterprise', 'customer-stories', 'readme', 'git', 'contact', 'login', 'join',
    'plans', 'team', 'open-source', 'site', 'new', 'import', 'organizations', 'dashboard',
    'pulls', 'issues', 'codespaces', 'copilot', 'apps', 'marketplace-type', 'events',
    'education', 'government', 'community', 'trust', 'engineering', 'careers', 'press'
  ]);

  /** 从标签页 URL 解析 owner/repo；不是仓库页返回 null */
  function parseTabRepo(url) {
    try {
      const u = new URL(url);
      if (u.hostname !== 'github.com' && u.hostname !== 'www.github.com') return null;
      const seg = u.pathname.split('/').filter(Boolean);
      if (seg.length < 2) return null;
      const owner = seg[0], repo = seg[1].replace(/\.git$/i, '');
      if (!owner || !repo) return null;
      if (RESERVED.has(owner.toLowerCase()) || RESERVED.has(repo.toLowerCase())) return null;
      return owner + '/' + repo;
    } catch (e) {
      return null;
    }
  }

  function openWorkbench(repo, auto) {
    const base = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL)
      ? chrome.runtime.getURL('index.html')
      : 'index.html'; // 非扩展环境（如 file:// 预览）降级为相对路径
    const url = base + '?repo=' + encodeURIComponent(repo) + (auto ? '&auto=1' : '');
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
      chrome.tabs.create({ url });
      window.close();
    } else {
      location.href = url;
    }
  }

  /* ---------------- 自动识别当前标签页 ---------------- */
  if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
    chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
      const tab = tabs && tabs[0];
      if (!tab || !tab.url) {
        $('detectTip').textContent = '无法读取当前标签页地址（浏览器未授权）。';
        return;
      }
      const repo = parseTabRepo(tab.url);
      if (repo) {
        $('detectBox').classList.add('found');
        $('repoName').textContent = repo;
        $('repoLine').style.display = 'flex';
        $('detectTip').style.display = 'none';
        $('btnAuto').addEventListener('click', () => openWorkbench(repo, true));
        $('repoName').title = tab.url;
      } else {
        // 非仓库页时聚焦手动输入
        $('repoUrl').focus();
      }
    });
  }

  /* ---------------- 手动粘贴 ---------------- */
  function manualOpen() {
    const v = $('repoUrl').value.trim();
    if (!v) { $('repoUrl').focus(); return; }
    openWorkbench(v, false);
  }
  $('btnOpen').addEventListener('click', manualOpen);
  $('repoUrl').addEventListener('keydown', e => { if (e.key === 'Enter') manualOpen(); });

  /* ---------------- API 配置状态（与工作台同源 localStorage） ---------------- */
  (function refreshChip() {
    const chip = $('cfgChip');
    let cfg = null;
    try { cfg = JSON.parse(localStorage.getItem('ghxhs.config.v1') || 'null'); } catch (e) { /* 忽略 */ }
    if (cfg && cfg.baseUrl && cfg.apiKey && cfg.model) {
      chip.textContent = '✓ ' + cfg.model;
      chip.classList.add('ok');
    } else {
      chip.textContent = '未配置 API';
      chip.title = '首次使用请先在工作台配置 AI 接口';
    }
  })();

  $('lnkHelp').addEventListener('click', e => { e.preventDefault(); window.close(); });
})();
