/**
 * Content Script
 * - 分析当前页面 DOM 结构，识别可作为放置目标的版块
 * - 在页面上绘制版块高亮覆层
 */

// 语义化标签选择器
const SECTION_SELECTORS = [
  'header',
  'nav',
  'main',
  'section',
  'article',
  'aside',
  'footer',
  '[role="banner"]',
  '[role="navigation"]',
  '[role="main"]',
  '[role="contentinfo"]',
  '[role="complementary"]',
];

/**
 * 分析页面版块
 */
function analyzeSections() {
  const sections = [];
  const seen = new Set();

  // 1. 先找语义化标签
  SECTION_SELECTORS.forEach(selector => {
    document.querySelectorAll(selector).forEach(el => {
      if (seen.has(el)) return;
      const rect = el.getBoundingClientRect();
      // 忽略太小或不可见的元素
      if (rect.width < 100 || rect.height < 50) return;

      seen.add(el);
      sections.push({
        id: `sec-${sections.length}`,
        name: getSectionName(el),
        tag: el.tagName.toLowerCase(),
        rect: {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        },
        selector: getUniqueSelector(el),
      });
    });
  });

  // 2. 如果语义标签太少，按一级 div 补充
  if (sections.length < 3) {
    const body = document.body;
    Array.from(body.children).forEach(el => {
      if (seen.has(el)) return;
      if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'LINK') return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 100 || rect.height < 80) return;

      seen.add(el);
      sections.push({
        id: `sec-${sections.length}`,
        name: getSectionName(el),
        tag: el.tagName.toLowerCase(),
        rect: {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        },
        selector: getUniqueSelector(el),
      });
    });
  }

  return sections;
}

/**
 * 获取版块名称
 */
function getSectionName(el) {
  // 优先用 aria-label
  if (el.getAttribute('aria-label')) return el.getAttribute('aria-label');
  // 其次用 id
  if (el.id) return el.id.replace(/[-_]/g, ' ');
  // 用 class 中有意义的部分
  const cls = el.className;
  if (typeof cls === 'string' && cls) {
    const meaningful = cls.split(/\s+/).find(c =>
      /header|nav|hero|main|content|sidebar|footer|banner|section|article/i.test(c)
    );
    if (meaningful) return meaningful.replace(/[-_]/g, ' ');
  }
  // 用标签名
  const tagNames = {
    header: 'Header',
    nav: 'Navigation',
    main: 'Main Content',
    section: 'Section',
    article: 'Article',
    aside: 'Sidebar',
    footer: 'Footer',
  };
  return tagNames[el.tagName.toLowerCase()] || `${el.tagName.toLowerCase()} block`;
}

/**
 * 生成唯一选择器
 */
function getUniqueSelector(el) {
  if (el.id) return `#${el.id}`;
  const tag = el.tagName.toLowerCase();
  const parent = el.parentElement;
  if (!parent) return tag;
  const siblings = Array.from(parent.children).filter(c => c.tagName === el.tagName);
  if (siblings.length === 1) return `${getUniqueSelector(parent)} > ${tag}`;
  const index = siblings.indexOf(el) + 1;
  return `${getUniqueSelector(parent)} > ${tag}:nth-of-type(${index})`;
}

/**
 * 在页面上显示版块高亮
 */
function showSectionOverlay(sections) {
  // 移除已有覆层
  removeSectionOverlay();

  const container = document.createElement('div');
  container.id = 'fda-overlay';
  container.style.cssText = 'position:fixed;inset:0;z-index:999999;pointer-events:none;';

  sections.forEach((section, i) => {
    const box = document.createElement('div');
    box.className = 'fda-section-box';
    box.style.cssText = `
      position: absolute;
      left: ${section.rect.x}px;
      top: ${section.rect.y}px;
      width: ${section.rect.width}px;
      height: ${section.rect.height}px;
      border: 2px dashed rgba(139, 92, 246, 0.6);
      background: rgba(139, 92, 246, 0.04);
      border-radius: 8px;
      transition: all 0.2s;
    `;

    const label = document.createElement('div');
    label.className = 'fda-section-label';
    label.textContent = `${i + 1}. ${section.name}`;
    label.style.cssText = `
      position: absolute;
      top: 4px;
      left: 4px;
      padding: 2px 8px;
      background: rgba(139, 92, 246, 0.9);
      color: white;
      font-size: 11px;
      font-weight: 500;
      border-radius: 4px;
      font-family: -apple-system, sans-serif;
    `;

    box.appendChild(label);
    container.appendChild(box);
  });

  document.body.appendChild(container);

  // 3 秒后自动隐藏
  setTimeout(removeSectionOverlay, 5000);
}

function removeSectionOverlay() {
  const existing = document.getElementById('fda-overlay');
  if (existing) existing.remove();
}

// 监听来自 background 的消息
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'analyze-sections') {
    const sections = analyzeSections();
    showSectionOverlay(sections);
    sendResponse({ sections });
  }
  if (msg.type === 'highlight-sections') {
    const sections = analyzeSections();
    showSectionOverlay(sections);
    sendResponse({ ok: true });
  }
  if (msg.type === 'remove-overlay') {
    removeSectionOverlay();
    sendResponse({ ok: true });
  }
  return true; // async response
});
