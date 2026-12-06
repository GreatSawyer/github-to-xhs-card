/* 导出：html2canvas 按需加载（多 CDN 兜底），导出 PNG / 复制图片 */
(function () {
  'use strict';
  window.GX = window.GX || {};

  const CDNS = [
    'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
    'https://unpkg.com/html2canvas@1.4.1/dist/html2canvas.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'
  ];

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('加载失败: ' + src));
      document.head.appendChild(s);
    });
  }

  async function ensureLib() {
    if (window.html2canvas) return;
    let lastErr;
    for (const url of CDNS) {
      try {
        await loadScript(url);
        if (window.html2canvas) return;
      } catch (e) { lastErr = e; }
    }
    throw new Error('导出组件 (html2canvas) 加载失败，请检查网络后重试。' + (lastErr ? '' : ''));
  }

  /**
   * 渲染卡片为 1080×1440 canvas。
   * 预览时卡片被 transform 缩放，导出在克隆文档中还原为 1:1 再截图。
   */
  async function toCanvas(cardEl) {
    await ensureLib();
    // 衬线字体异步加载，导出前等字体就绪，避免截到回退字体
    if (document.fonts && document.fonts.ready) {
      try { await document.fonts.ready; } catch (e) { /* 忽略，继续用已有字体导出 */ }
    }
    return window.html2canvas(cardEl, {
      scale: 1,
      width: 1080,
      height: 1440,
      backgroundColor: null,
      useCORS: true,
      logging: false,
      onclone(doc) {
        const stage = doc.getElementById('previewStage');
        if (stage) stage.style.transform = 'none';
        const wrap = doc.getElementById('previewWrap');
        if (wrap) { wrap.style.height = 'auto'; wrap.style.overflow = 'visible'; }
        const preview = doc.getElementById('previewArea');
        if (preview) { preview.style.overflow = 'visible'; preview.style.padding = '0'; }
        const card = doc.getElementById('cardRoot');
        if (card) { card.style.transform = 'none'; }
      }
    });
  }

  GX.exporter = {
    async downloadPNG(cardEl, filename) {
      const canvas = await toCanvas(cardEl);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = filename || '小红书卡片.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
    },

    async copyPNG(cardEl) {
      if (!navigator.clipboard || !window.ClipboardItem) {
        throw new Error('当前浏览器环境不支持复制图片，请使用「导出 PNG」。');
      }
      const canvas = await toCanvas(cardEl);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      } catch (e) {
        if (e && (e.name === 'NotAllowedError' || /permission/i.test(String(e.message)))) {
          throw new Error('浏览器未授权剪贴板写入，请允许权限后重试，或使用「导出 PNG」。');
        }
        throw e;
      }
    }
  };
})();
