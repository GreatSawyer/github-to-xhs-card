/* 卡片渲染：把表单数据填充到 #cardRoot，并做溢出自适应 */
(function () {
  'use strict';
  window.GX = window.GX || {};

  const IDS = [
    'xcBrand', 'xcNo', 'xcTagline', 'xcKickerIndex', 'xcKickerPrefix', 'xcCategory',
    'xcTitle', 'xcSubtitle', 'xcStars', 'xcUsage', 'xcMetaDot', 'xcImg', 'xcEmoji',
    'xcLang', 'xcPoints', 'xcQuote', 'xcAudience', 'xcCaveat', 'xcRepo', 'xcAuthor',
    'xcDate', 'xcPageBox', 'xcPage', 'xcPageTotal', 'cardRoot'
  ];
  const els = {};

  function dom() {
    if (els.cardRoot) return els;
    IDS.forEach(id => { els[id] = document.getElementById(id); });
    return els;
  }

  function val(v, fb) {
    return (v && String(v).trim()) || fb || '';
  }

  function text(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }

  function shown(el, on) {
    const next = on ? '' : 'none';
    if (el.style.display !== next) el.style.display = next;
  }

  GX.card = {
    /**
     * data 字段：
     * no, series, tagline, index, category, title, subtitle, stars, usage,
     * points[], quote, audience, caveat, repo, emoji, lang,
     * author, date(yyyy-mm-dd), page, pageTotal, image(可空, {src})
     */
    render(data) {
      const d = data || {};
      const e = dom();

      const series = val(d.series, 'GitHub 宝藏精选');
      const no = val(d.no, '001');
      const tagline = val(d.tagline, '高星项目 · 逐个认识');
      const index = val(d.index);
      const category = val(d.category, '开源项目');
      const title = val(d.title, '未命名项目');
      const subtitle = val(d.subtitle, '一句话讲清这个开源宝藏');
      const stars = val(d.stars);
      const usage = val(d.usage);
      const lang = val(d.lang);
      const quote = val(d.quote, '一款值得关注的开源项目。');
      const audience = val(d.audience, '对它感兴趣的你');
      const caveat = val(d.caveat, '以仓库最新说明为准。');
      const repo = val(d.repo, '-');
      const author = val(d.author);
      const date = val(d.date).replace(/-/g, '.');
      const page = val(d.page);
      const pageTotal = val(d.pageTotal, '01');
      const emoji = val(d.emoji, '📦');
      const imgSrc = (d.image && d.image.src) || '';

      let points = (d.points || []).filter(p => p && String(p).trim()).slice(0, 4);
      if (!points.length) points = ['打开项目 README 了解更多'];
      const pointsSig = points.join('\n');

      const sig = [
        series, no, tagline, index, category, title, subtitle, stars, usage, lang,
        quote, audience, caveat, repo, author, date, page, pageTotal, emoji, pointsSig
      ].join('\u0001');

      const textSame = sig === this._sig;
      const imgSame = imgSrc === this._imgSrc;
      if (textSame && imgSame) return;
      this._sig = sig;
      this._imgSrc = imgSrc;

      if (!textSame) {
        text(e.xcBrand, series);
        text(e.xcNo, 'NO.' + no);
        text(e.xcTagline, tagline);

        // 序号留空 → 隐藏「精选 01 /」前缀，分类文字自动靠左
        text(e.xcKickerIndex, '精选 ' + (index || '01'));
        shown(e.xcKickerPrefix, !!index);
        text(e.xcCategory, category);

        text(e.xcTitle, title);
        text(e.xcSubtitle, subtitle);

        text(e.xcStars, stars ? ('GitHub Stars ' + stars) : '');
        shown(e.xcStars, !!stars);
        text(e.xcUsage, usage);
        shown(e.xcUsage, !!usage);
        shown(e.xcMetaDot, !!(stars && usage));

        shown(e.xcLang, !!lang);
        text(e.xcLang, lang);

        if (this._pointsSig !== pointsSig) {
          this._pointsSig = pointsSig;
          const list = e.xcPoints;
          list.replaceChildren();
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
        }

        text(e.xcQuote, quote);
        text(e.xcAudience, audience);
        text(e.xcCaveat, caveat);
        text(e.xcRepo, repo);

        text(e.xcAuthor, author ? (author + ' · ' + series) : series);
        text(e.xcDate, date);
        shown(e.xcDate, !!date);
        shown(e.xcPageBox, !!page);
        if (page) {
          text(e.xcPage, page);
          text(e.xcPageTotal, pageTotal);
        }
      }

      // 视觉区：图片优先，否则 emoji。相同 src 不重复赋值，避免大图反复解码
      if (!imgSame || !textSame) {
        const img = e.xcImg;
        if (imgSrc) {
          if (img.getAttribute('src') !== imgSrc) img.src = imgSrc;
          if (img.hidden) img.hidden = false;
          shown(e.xcEmoji, false);
        } else {
          if (!img.hidden) {
            img.hidden = true;
            img.removeAttribute('src');
          }
          shown(e.xcEmoji, true);
          text(e.xcEmoji, emoji);
        }
      }

      this.fit();
    },

    /** 内容过长时逐级套用紧凑样式，避免溢出画布 */
    fit() {
      const card = dom().cardRoot;
      card.classList.remove('xc-compact', 'xc-compact-2');
      if (card.scrollHeight <= card.clientHeight + 2) return;
      card.classList.add('xc-compact');
      if (card.scrollHeight <= card.clientHeight + 2) return;
      card.classList.add('xc-compact-2');
    },

    /** 切换主题 class（去掉所有 style-* ，保留 compact 状态） */
    setStyle(styleId) {
      const card = dom().cardRoot;
      const next = styleId || 'style-magazine';
      const had = card.classList.contains(next) &&
        Array.from(card.classList).every(c => c.indexOf('style-') !== 0 || c === next);
      Array.from(card.classList).forEach(c => {
        if (c.indexOf('style-') === 0 && c !== next) card.classList.remove(c);
      });
      card.classList.add(next);
      if (!had) this.fit();
    }
  };
})();
