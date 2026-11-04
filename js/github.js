/* GitHub 仓库信息与 README 读取（纯浏览器端，走 GitHub 公开 API） */
(function () {
  'use strict';
  window.GX = window.GX || {};

  GX.github = {
    /**
     * 解析用户输入，支持：
     *  https://github.com/owner/repo
     *  https://github.com/owner/repo/tree/main
     *  https://github.com/owner/repo.git
     *  git@github.com:owner/repo.git
     *  owner/repo
     */
    parseInput(raw) {
      let s = String(raw || '').trim();
      if (!s) return null;
      s = s.replace(/^git@github\.com:/i, 'https://github.com/')
           .replace(/^ssh:\/\/git@github\.com\//i, 'https://github.com/')
           .replace(/\.git$/i, '');
      let m = s.match(/github\.com\/([^/\s]+)\/([^/\s#?]+)/i);
      if (m) return { owner: m[1], repo: m[2].replace(/\.git$/i, '') };
      m = s.match(/^([\w.-]+)\/([\w.-]+)$/);
      if (m) return { owner: m[1], repo: m[2] };
      return null;
    },

    _headers(token, accept) {
      const h = {
        'Accept': accept || 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      };
      if (token) h['Authorization'] = 'Bearer ' + token.trim();
      return h;
    },

    async _fetchJSON(url, token) {
      let res;
      try {
        res = await fetch(url, { headers: this._headers(token) });
      } catch (e) {
        throw new Error('网络请求失败：' + e.message);
      }
      if (!res.ok) {
        if (res.status === 403 || res.status === 429) {
          throw new Error('GitHub API 限流（403）。可在「配置 API」中填写 GitHub Token 后重试。');
        }
        if (res.status === 404) {
          throw new Error('仓库不存在（404），请检查地址是否正确、仓库是否公开。');
        }
        throw new Error('GitHub API 错误：' + res.status);
      }
      return res.json();
    },

    /** 仓库元信息：stars、语言、描述、topics 等 */
    async fetchRepoMeta(owner, repo, token) {
      return this._fetchJSON('https://api.github.com/repos/' + owner + '/' + repo, token);
    },

    /** 读取默认分支的 README（原始 Markdown 文本） */
    async fetchReadme(owner, repo, token) {
      const url = 'https://api.github.com/repos/' + owner + '/' + repo + '/readme';
      let res;
      try {
        res = await fetch(url, { headers: this._headers(token, 'application/vnd.github.raw+json') });
      } catch (e) {
        throw new Error('网络请求失败：' + e.message);
      }
      if (!res.ok) {
        if (res.status === 403 || res.status === 429) {
          throw new Error('GitHub API 限流（403）。可在「配置 API」中填写 GitHub Token 后重试。');
        }
        if (res.status === 404) throw new Error('该仓库没有 README 文件。');
        throw new Error('读取 README 失败：' + res.status);
      }
      return res.text();
    },

    /** 数字 star 数 → 中文表述，如 139600 → “约 13.96 万” */
    formatStars(n) {
      n = Number(n) || 0;
      if (n >= 1e8) return '约 ' + trimZero((n / 1e8).toFixed(2)) + ' 亿';
      if (n >= 1e4) return '约 ' + trimZero((n / 1e4).toFixed(2)) + ' 万';
      return String(n);
    }
  };

  function trimZero(s) { return s.replace(/\.?0+$/, ''); }
})();
