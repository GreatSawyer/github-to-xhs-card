/* 卡片渲染：把表单数据填充到 #cardRoot，并做溢出自适应 */
(function () {
  'use strict';
  window.GX = window.GX || {};

  const $ = id => document.getElementById(id);

  GX.card = {
    /**
     * data 字段：
     * no, series, tagline, index, category, title, subtitle, stars, usage,
     * points[], quote, audience, caveat, repo, emoji, lang,
     * author, date(yyyy-mm-dd), page, pageTotal, image(可空, {src})
     */
    render(data) {
      const d = data || {};
      const val = (v, fb) => (v && String(v).trim()) || fb || '';

      $('xcBrand').textContent = val(d.series, 'GitHub 宝藏精选');
      $('xcNo').textContent = 'NO.' + val(d.no, '001');
      $('xcTagline').textContent = val(d.tagline, '高星项目 · 逐个认识');

      // 序号留空 → 隐藏「精选 01 /」前缀，分类文字自动靠左
      const index = val(d.index);
      $('xcKickerIndex').textContent = '精选 ' + (index || '01');
      $('xcKickerPrefix').style.display = index ? '' : 'none';
      $('xcCategory').textContent = val(d.category, '开源项目');

      $('xcTitle').textContent = val(d.title, '未命名项目');
      $('xcSubtitle').textContent = val(d.subtitle, '一句话讲清这个开源宝藏');

      // Stars / 获取方式（允许为空，空则隐藏对应片段）
      const stars = val(d.stars);
      const usage = val(d.usage);
      $('xcStars').textContent = stars ? ('GitHub Stars ' + stars) : '';
      $('xcStars').style.display = stars ? '' : 'none';
      $('xcUsage').textContent = usage;
      $('xcUsage').style.display = usage ? '' : 'none';
      $('xcMetaDot').style.display = (stars && usage) ? '' : 'none';

      // 视觉区：图片优先，否则 emoji
      const img = $('xcImg');
      const emoji = $('xcEmoji');
      if (d.image && d.image.src) {
        img.src = d.image.src;
        img.hidden = false;
        emoji.style.display = 'none';
      } else {
        img.hidden = true;
        img.removeAttribute('src');
        emoji.style.display = '';
        emoji.textContent = val(d.emoji, '📦');
      }
      const lang = val(d.lang);
      $('xcLang').textContent = lang;
      $('xcLang').style.display = lang ? '' : 'none';

      // 要点列表
      const list = $('xcPoints');
      list.innerHTML = '';
      const points = (d.points || []).filter(p => p && String(p).trim()).slice(0, 4);
      if (!points.length) points = ['打开项目 README 了解更多'];
      points.forEach((p, i) => {
        const li = document.createElement('li');
        const num = document.createElement('span');
        num.className = 'xc-pt-num';
        num.textContent = String(i + 1).padStart(2, '0');
        const txt = document.createElement('span');
        txt.className = 'xc-pt-text';
        txt.textContent = p.trim();
        li.appendChild(num);
        li.appendChild(txt);
        list.appendChild(li);
      });

      $('xcQuote').textContent = val(d.quote, '一款值得关注的开源项目。');
      $('xcAudience').textContent = val(d.audience, '对它感兴趣的你');
      $('xcCaveat').textContent = val(d.caveat, '以仓库最新说明为准。');
      $('xcRepo').textContent = val(d.repo, '-');

      // 页脚：日期/页码均可留空隐藏；页码隐藏时日期自动排到最右
      const author = val(d.author);
      const series = val(d.series, 'GitHub 宝藏精选');
      $('xcAuthor').textContent = author ? (author + ' · ' + series) : series;
      const date = val(d.date).replace(/-/g, '.');
      $('xcDate').textContent = date;
      $('xcDate').style.display = date ? '' : 'none';
      const page = val(d.page);
      $('xcPageBox').style.display = page ? '' : 'none';
      if (page) {
        $('xcPage').textContent = page;
        $('xcPageTotal').textContent = val(d.pageTotal, '01');
      }

      this.fit();
    },

    /** 内容过长时逐级套用紧凑样式，避免溢出画布 */
    fit() {
      const card = $('cardRoot');
      card.classList.remove('xc-compact', 'xc-compact-2');
      if (card.scrollHeight <= card.clientHeight + 2) return;
      card.classList.add('xc-compact');
      if (card.scrollHeight <= card.clientHeight + 2) return;
      card.classList.add('xc-compact-2');
    },

    /** 切换主题 class（保留 compact 状态） */
    setStyle(styleId) {
      const card = $('cardRoot');
      card.classList.remove('style-magazine', 'style-blush', 'style-mono', 'style-night');
      card.classList.add(styleId);
      this.fit();
    }
  };
})();
