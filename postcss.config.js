const path = require('path');

const purgecss = require('@fullhuman/postcss-purgecss').default({
    content: [
        path.join(__dirname, 'hugo_stats.json'),
        path.join(__dirname, 'layouts', '**', '*.html'),
        path.join(__dirname, 'content', '**', '*.md'),
        path.join(__dirname, 'themes', '**', '*.html'),
        // JS 里动态创建/切换的类名（如 dashboard.js 生成的卡片、pagination 按钮）
        // 只出现在脚本中，必须一起扫描，否则会被误删
        path.join(__dirname, 'themes', '**', '*.js'),
        path.join(__dirname, 'assets', '**', '*.js')
    ],
    defaultExtractor: (content) => {
        if (content.endsWith('.json')) {
            try {
                const els = JSON.parse(content).htmlElements;
                return els.tags.concat(els.classes, els.ids);
            } catch (e) {
                return [];
            }
        }
        const matchers = [
            /[a-zA-Z0-9-_:\.]+/g
        ];
        return matchers.reduce((matches, matcher) => {
            const match = content.match(matcher);
            if (match) {
                matches = matches.concat(match);
            }
            return matches;
        }, []);
    },
    safelist: {
        // standard: 标准匹配 - 完全匹配整个类名、ID或标签名
        // 特点：最严格，只匹配完全相同的字符串
        // 适用场景：已知的、固定的类名
        // 示例：'show' 只匹配 class="show"，不匹配 class="show-active"
        standard: [
            'show',
            'active',
            'collapsed',
            'collapsing',
            'scrolled',
            /^dropdown/,
            // 模板里只有 docs/sidebar.html 的语言选择弹窗用到 modal，offcanvas 完全没用到
            /^modal$/,
            'modal-dialog',
            'modal-content',
            'modal-header',
            'modal-body',
            'modal-footer',
            'modal-title',
            'modal-open',
            'modal-backdrop',
            /^alert/,
            /^bs-tooltip/,
            /^DocSearch/,
            /^docsearch/,
            'docsearch-container',
            'docsearch-modal',
            'docsearch-input',
            'img-fluid',
            'lazyload',
            'fade',
            'in',
            'open',
            'closed',
            'visible',
            'hidden',
            'loading',
            'loaded',
            'error',
            'success',
            'warning',
            'info',
            'alarm-item',
            'alarm-title',
            'alarm-content',
            // 这几个类只在 dashboard.js 里动态创建/切换，模板 HTML 里搜不到，
            // PurgeCSS 会把对应样式一并删掉，必须显式放行
            /^quick-search/,
            'pagination-ellipsis',
            'spinning'
        ],
        // deep: 深度匹配 - 匹配类名、ID或标签名的一部分
        // 特点：使用正则表达式，匹配包含模式的字符串
        // 适用场景：有共同前缀或后缀的类名组
        // 示例：/^prism/ 匹配 prism、prism-codeblock、prism-theme 等
        deep: [
            /^chroma/,
            /^hljs/,
            /^prism/,
            /^mermaid/,
            /^docsearch/,
            // DocSearch 的 DOM 由 JS 动态注入，HTML 里搜不到，必须放行大写前缀
            /^DocSearch/,
            /^ds-/,
            /^bs-/,
            /^alert-/,
            /^btn-/,
            /^badge-/,
            // 下面这些工具类只在 dashboard.js / app.js 里动态拼接，
            // hugo_stats.json 里扫不到，但已由源码扫描覆盖，无需再整段放行
            /^bg-/,
            /^text-/,
            /^border-/,
            /^rounded-/,
            /^shadow-/
        ],
        // greedy: 贪婪匹配 - 匹配整个选择器字符串（包括伪元素、伪类、属性选择器等）
        // 特点：最宽松，匹配包含模式的任何内容
        // 适用场景：复杂的选择器、伪元素、属性选择器等
        // 示例：/::before/ 匹配 .class::before、[data-attr]::before 等
        greedy: [
            /^transition-/,
            /^duration-/,
            /^ease-/,
            /^transform-/,
            /^scale-/,
            /^rotate-/,
            /^translate-/,
            /^hover:/,
            /^focus:/,
            /^active:/,
            /^disabled:/,
            /aria-expanded/
        ],
    },
    blocklist: [
        /^debug-/,
        /^test-/,
        /^unused-/,
        /^dev-/,
        /^temp-/,
        /^demo-/,
        /^example-/,
        /^sample-/,
        /^placeholder-/,
        /^mock-/,
        /^fake-/,
        /^dummy-/
    ]
});

module.exports = {
    plugins: [
        require('autoprefixer'),
        ...(process.env.HUGO_ENVIRONMENT === 'production' ? [purgecss] : [])
    ]
};
