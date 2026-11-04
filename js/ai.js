/* OpenAI 格式接口客户端：配置存取、chat/completions 调用、JSON 解析 */
(function () {
  'use strict';
  window.GX = window.GX || {};

  const STORE_KEY = 'ghxhs.config.v1';
  const DEFAULTS = {
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4o-mini',
    temperature: 0.6,
    ghToken: ''
  };

  GX.ai = {
    DEFAULTS,

    load() {
      try {
        return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(STORE_KEY) || '{}'));
      } catch (e) {
        return Object.assign({}, DEFAULTS);
      }
    },

    save(cfg) {
      localStorage.setItem(STORE_KEY, JSON.stringify(cfg));
    },

    isConfigured(cfg) {
      return !!(cfg && cfg.baseUrl && cfg.apiKey && cfg.model);
    },

    /** 精简 README，避免超出模型上下文：去代码块/徽章/HTML 注释，截断 */
    cleanReadme(md, limit) {
      limit = limit || 9000;
      let t = String(md || '');
      t = t.replace(/<!--[\s\S]*?-->/g, '')          // HTML 注释
           .replace(/```[\s\S]*?```/g, '\n```\n')     // 代码块内容
           .split('\n')
           .filter(line => !/^\s*(?:[!*[]|\[!)/.test(line)) // 徽章行
           .join('\n')
           .replace(/\n{3,}/g, '\n\n')
           .trim();
      if (t.length > limit) t = t.slice(0, limit) + '\n…（README 过长，已截断）';
      return t;
    },

    _endpoint(cfg) {
      return cfg.baseUrl.replace(/\/+$/, '') + '/chat/completions';
    },

    /** 基础对话调用；response_format 不被支持时自动降级重试 */
    async chat(cfg, messages, opts) {
      opts = opts || {};
      const base = {
        model: cfg.model,
        messages,
        temperature: Number(cfg.temperature) || 0.6
      };
      if (opts.maxTokens) base.max_tokens = opts.maxTokens;

      const doFetch = body => fetch(this._endpoint(cfg), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + cfg.apiKey
        },
        body: JSON.stringify(body)
      });

      let res;
      try {
        res = await doFetch(Object.assign({}, base, { response_format: { type: 'json_object' } }));
        if (!res.ok && (res.status === 400 || res.status === 404 || res.status === 422)) {
          res = await doFetch(base); // 某些网关不支持 response_format，降级重试
        }
      } catch (e) {
        throw new Error('无法连接接口（' + e.message + '）。请检查 Base URL 是否正确、接口是否允许浏览器跨域（CORS）。');
      }

      if (!res.ok) {
        const raw = await res.text().catch(() => '');
        let msg = '';
        try { msg = (JSON.parse(raw).error || {}).message || ''; } catch (e) { /* ignore */ }
        throw new Error('接口返回 ' + res.status + (msg ? '：' + msg : (raw ? '：' + raw.slice(0, 160) : '')));
      }

      const data = await res.json();
      const content = data && data.choices && data.choices[0] &&
                      data.choices[0].message && data.choices[0].message.content;
      if (!content) throw new Error('接口未返回内容，请检查模型名称是否正确。');
      return content;
    },

    /** 从模型输出中稳健地提取 JSON 对象 */
    extractJSON(text) {
      let t = String(text).trim()
        .replace(/^```(?:json)?/i, '')
        .replace(/```$/, '')
        .trim();
      const a = t.indexOf('{');
      const b = t.lastIndexOf('}');
      if (a === -1 || b === -1 || b <= a) throw new Error('模型未返回有效的 JSON，请重试或更换模型。');
      return JSON.parse(t.slice(a, b + 1));
    },

    /**
     * 解析仓库 → 卡片内容 JSON
     * meta: GitHub repo 元信息；readme: 原始 markdown
     */
    async parseRepo(cfg, meta, readme) {
      const sys = [
        '你是一名小红书「GitHub 宝藏项目」栏目的资深编辑，负责把开源项目提炼成种草卡片文案。',
        '请根据提供的仓库信息与 README，生成简体中文卡片内容（项目名保留英文原名）。',
        '文风要求：口语化、具体、站在用户视角讲好处，不堆砌术语、不浮夸。',
        '',
        '严格只输出一个 JSON 对象（不要解释、不要 markdown 代码块），字段定义：',
        '{',
        '  "title": "项目英文名，如 PowerToys",',
        '  "subtitle": "吸引点击的中文副标题，16字以内，优先用问句或惊叹句",',
        '  "category": "分类标签，8字以内，如 Windows 效率工具",',
        '  "usage": "获取/使用方式，10字以内，如 安装桌面程序、pip install xx",',
        '  "points": ["能用来做什么，3到4条，每条14字以内，动宾结构的短句"],',
        '  "summary": "一句话看懂这个项目，32字以内",',
        '  "audience": "适合什么人，18字以内",',
        '  "caveat": "用之前需要知道的一点（平台限制/付费/门槛等），26字以内",',
        '  "emoji": "一个与项目最贴合的 emoji，如 🪟🤖🧠📊",',
        '  "xhs_title": "小红书笔记标题，20字以内，带1个贴合的emoji，有吸引力、不标题党",',
        '  "xhs_content": "小红书笔记正文，120~180字：首句点出痛点或亮点；中间用2-3行展开项目能做什么（内容参考 points，可换行，可用少量emoji）；结尾一句互动引导（如收藏起来慢慢看/评论区聊聊）。全程口语化种草风",',
        '  "xhs_tags": ["小红书话题标签，5-8个，每个以#开头：必含 #GitHub #开源项目，再加项目领域/人群相关标签"]',
        '}',
        '注意：points 不要照抄 README 小标题，要提炼成用户能获得的价值。'
      ].join('\n');

      const starsText = GX.github.formatStars(meta && meta.stargazers_count);
      const facts = [
        '仓库：' + (meta.full_name || ''),
        '描述：' + (meta.description || '无'),
        '主语言：' + (meta.language || '未知'),
        'Stars：' + starsText,
        '主题标签：' + ((meta.topics || []).slice(0, 8).join(', ') || '无'),
        '许可证：' + ((meta.license && meta.license.name) || '未标注'),
        '主页：' + (meta.homepage || '无'),
        '',
        'README 内容（可能已截断）：',
        '<<<README',
        this.cleanReadme(readme),
        'README>>>'
      ].join('\n');

      const content = await this.chat(cfg, [
        { role: 'system', content: sys },
        { role: 'user', content: facts }
      ], { maxTokens: 1400 });

      const obj = this.extractJSON(content);

      // —— 规范化 + 兜底 ——
      const str = v => (typeof v === 'string' ? v.trim() : '');
      let points = Array.isArray(obj.points) ? obj.points.map(str).filter(Boolean) : [];
      points = points.slice(0, 4);
      if (!points.length) points = ['详见项目 README'];

      let tags = Array.isArray(obj.xhs_tags) ? obj.xhs_tags.map(str).filter(Boolean) : [];
      tags = tags.map(t => (/^#/.test(t) ? t : '#' + t.replace(/^#+/, ''))).slice(0, 8);
      if (!tags.length) tags = ['#GitHub', '#开源项目'];

      return {
        title: str(obj.title) || (meta.name || ''),
        subtitle: str(obj.subtitle),
        category: str(obj.category),
        usage: str(obj.usage),
        points,
        summary: str(obj.summary),
        audience: str(obj.audience),
        caveat: str(obj.caveat),
        emoji: str(obj.emoji) || '📦',
        stars: starsText || str(obj.stars),
        xhs_title: str(obj.xhs_title),
        xhs_content: str(obj.xhs_content),
        xhs_tags: tags
      };
    },

    /** 测试连通性，返回耗时 ms */
    async testConnection(cfg) {
      const t0 = Date.now();
      const out = await this.chat(cfg, [
        { role: 'user', content: '请只回复两个字：成功' }
      ], { maxTokens: 16 });
      return { ms: Date.now() - t0, reply: String(out).trim().slice(0, 40) };
    }
  };
})();
