(function () {
    document.addEventListener('DOMContentLoaded', function () {
        initTabSwitching();
        initSearch();
        initFilterButtons();
        initLayoutToggle();
        initRuntimeUpdate();
        initSmartRecommend();
        initLazyLoading();
        initLazyBackgrounds();
        initSkeletonLoading();
        initLoadMore();
        initCardClick();
        initWeatherCard();
    });

    function initTabSwitching() {
        const tabBtns = document.querySelectorAll('.tab-btn');
        const contentPanels = document.querySelectorAll('.content-panel');

        tabBtns.forEach(btn => {
            btn.addEventListener('click', function () {
                const tabId = this.getAttribute('data-tab');

                tabBtns.forEach(b => b.classList.remove('active'));
                this.classList.add('active');

                contentPanels.forEach(panel => {
                    panel.classList.remove('active');
                    if (panel.id === 'panel-' + tabId) {
                        panel.classList.add('active');
                        lazyLoadPanel(panel);
                    }
                });
            });
        });

        lazyLoadPanel(document.querySelector('.content-panel.active'));
    }

    function lazyLoadPanel(panel) {
        if (!panel || panel.getAttribute('data-lazy-loaded') === 'true') return;

        const images = panel.querySelectorAll('img[data-src]');
        images.forEach(img => {
            const src = img.getAttribute('data-src');
            if (src) {
                img.src = src;
                img.removeAttribute('data-src');
                img.classList.add('loaded');
            }
        });

        panel.setAttribute('data-lazy-loaded', 'true');
    }

    function initSearch() {
        const searchInput = document.getElementById('quick-search');
        if (!searchInput) return;

        const searchBox = searchInput.closest('.search-box') || searchInput.parentElement;
        let dropdown = null;
        let indexData = null;
        let indexLoading = null;
        let debounceTimer = null;

        // 全站索引，只在首次搜索时拉取
        function loadIndex() {
            if (indexData) return Promise.resolve(indexData);
            if (indexLoading) return indexLoading;
            indexLoading = fetch('/index.json', { credentials: 'same-origin' })
                .then(res => (res.ok ? res.json() : []))
                .then(data => {
                    indexData = Array.isArray(data) ? data : [];
                    return indexData;
                })
                .catch(() => {
                    indexData = [];
                    return indexData;
                });
            return indexLoading;
        }

        function ensureDropdown() {
            if (dropdown || !searchBox) return dropdown;
            dropdown = document.createElement('div');
            dropdown.className = 'quick-search-dropdown';
            dropdown.setAttribute('role', 'listbox');
            dropdown.hidden = true;
            searchBox.appendChild(dropdown);
            return dropdown;
        }

        function hideDropdown() {
            if (dropdown) dropdown.hidden = true;
        }

        function escapeHtml(text) {
            return String(text == null ? '' : text).replace(/[&<>"']/g, c => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            }[c]));
        }

        // 全站检索：命中标题/摘要/标签/正文，按权重排序
        function searchAll(query) {
            const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
            if (!terms.length) return [];

            return indexData.map(item => {
                const title = (item.title || '').toLowerCase();
                const desc = (item.description || '').toLowerCase();
                const content = (item.content || '').toLowerCase();
                const tags = (item.tags || []).join(' ').toLowerCase();
                const cats = (item.categories || []).join(' ').toLowerCase();

                let score = 0;
                terms.forEach(t => {
                    if (title.includes(t)) score += 10;
                    if (tags.includes(t)) score += 5;
                    if (cats.includes(t)) score += 4;
                    if (desc.includes(t)) score += 3;
                    if (content.includes(t)) score += 1;
                });
                return { item, score };
            }).filter(r => r.score > 0).sort((a, b) => b.score - a.score);
        }

        function renderDropdown(query, hits) {
            const box = ensureDropdown();
            if (!box) return;

            if (!query) {
                hideDropdown();
                return;
            }

            box.innerHTML = '';
            box.hidden = false;

            if (!hits.length) {
                box.innerHTML = '<div class="quick-search-empty">站内没有匹配「' + escapeHtml(query) + '」的文章，换个关键词试试</div>';
                return;
            }

            const list = document.createElement('div');
            list.className = 'quick-search-list';
            hits.slice(0, 8).forEach(({ item }) => {
                const a = document.createElement('a');
                a.className = 'quick-search-item';
                a.href = item.url;
                a.innerHTML = '<span class="quick-search-title">' + escapeHtml(item.title) + '</span>' +
                    (item.date ? '<span class="quick-search-date">' + escapeHtml(item.date) + '</span>' : '');
                list.appendChild(a);
            });
            box.appendChild(list);

            const more = document.createElement('a');
            more.className = 'quick-search-more';
            more.href = '/search/?q=' + encodeURIComponent(query);
            more.textContent = '查看全部 ' + hits.length + ' 条结果 →';
            box.appendChild(more);
        }

        searchInput.addEventListener('input', function (e) {
            const query = e.target.value.toLowerCase().trim();

            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                if (!query) {
                    hideDropdown();
                    return;
                }
                loadIndex().then(() => renderDropdown(query, searchAll(query)));
            }, 200);
        });

        searchInput.addEventListener('focus', function () {
            const query = this.value.trim();
            if (query && dropdown && dropdown.innerHTML) dropdown.hidden = false;
        });

        document.addEventListener('click', function (e) {
            if (searchBox && !searchBox.contains(e.target)) hideDropdown();
        });

        searchInput.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') hideDropdown();
            if (e.key === 'Enter') {
                const query = this.value.trim();
                if (query) {
                    window.location.href = '/search/?q=' + encodeURIComponent(query);
                }
            }
        });
    }

    function initFilterButtons() {
        const filterBtns = document.querySelectorAll('.filter-btn');
        const tabBtns = document.querySelectorAll('.tab-btn');

        filterBtns.forEach(btn => {
            btn.addEventListener('click', function () {
                const filter = this.getAttribute('data-filter');

                filterBtns.forEach(b => b.classList.remove('active'));
                this.classList.add('active');

                tabBtns.forEach(tabBtn => {
                    tabBtn.classList.remove('active');
                    if (tabBtn.getAttribute('data-tab') === filter) {
                        tabBtn.classList.add('active');
                    }
                });

                const contentPanels = document.querySelectorAll('.content-panel');
                contentPanels.forEach(panel => {
                    panel.classList.remove('active');
                    if (panel.id === 'panel-' + filter) {
                        panel.classList.add('active');
                    }
                });
            });
        });
    }

    function initLayoutToggle() {
        const layoutBtns = document.querySelectorAll('.layout-btn');
        const articleGrid = document.querySelector('.article-grid');

        if (!articleGrid) return;

        layoutBtns.forEach(btn => {
            btn.addEventListener('click', function () {
                const layout = this.getAttribute('data-layout');

                layoutBtns.forEach(b => b.classList.remove('active'));
                this.classList.add('active');

                if (layout === 'grid') {
                    articleGrid.style.gridTemplateColumns = 'repeat(3, 1fr)';
                } else if (layout === 'list') {
                    articleGrid.style.gridTemplateColumns = '1fr';
                }
            });
        });
    }

    function initRuntimeUpdate() {
        const runtimeElement = document.getElementById('site-runtime-days');
        if (!runtimeElement) return;

        const startDateStr = runtimeElement.getAttribute('data-start-date');
        if (!startDateStr || startDateStr === '0') return;

        function updateRuntime() {
            const startDate = new Date(startDateStr);
            const now = new Date();
            const diffTime = Math.abs(now - startDate);
            const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

            if (runtimeElement) {
                runtimeElement.textContent = diffDays;
            }
        }

        updateRuntime();
        setInterval(updateRuntime, 86400000);
    }

    function initSmartRecommend() {
        const recommendList = document.getElementById('recommend-list');
        if (!recommendList) return;

        const recommendItems = Array.from(recommendList.querySelectorAll('.recommend-item'));
        const userTags = getUserTagsFromHistory();

        if (userTags.length > 0) {
            const scoredItems = recommendItems.map(item => {
                const itemTags = JSON.parse(item.getAttribute('data-tags') || '[]');
                const score = calculateTagScore(userTags, itemTags);
                return { item, score };
            });

            scoredItems.sort((a, b) => b.score - a.score);

            recommendList.innerHTML = '';
            scoredItems.slice(0, 5).forEach(({ item }) => {
                recommendList.appendChild(item);
            });
        }
    }

    function getUserTagsFromHistory() {
        try {
            const history = JSON.parse(localStorage.getItem('articleHistory') || '[]');
            const tagCounts = {};

            history.forEach(article => {
                if (article.tags) {
                    article.tags.forEach(tag => {
                        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
                    });
                }
            });

            return Object.entries(tagCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .map(([tag]) => tag);
        } catch (e) {
            return [];
        }
    }

    function calculateTagScore(userTags, itemTags) {
        if (!itemTags || itemTags.length === 0) return 0;

        let score = 0;
        userTags.forEach(userTag => {
            if (itemTags.includes(userTag)) {
                score += 10;
            }
        });

        return score;
    }

    function trackArticleView(articleUrl, tags) {
        try {
            const history = JSON.parse(localStorage.getItem('articleHistory') || '[]');
            const existingIndex = history.findIndex(item => item.url === articleUrl);

            if (existingIndex >= 0) {
                history.splice(existingIndex, 1);
            }

            history.unshift({ url: articleUrl, tags, timestamp: Date.now() });

            if (history.length > 50) {
                history.pop();
            }

            localStorage.setItem('articleHistory', JSON.stringify(history));
        } catch (e) {
            console.warn('Failed to track article view:', e);
        }
    }

    document.addEventListener('click', function (e) {
        const recommendItem = e.target.closest('.recommend-item');
        if (recommendItem) {
            const url = recommendItem.getAttribute('data-url');
            const tags = JSON.parse(recommendItem.getAttribute('data-tags') || '[]');
            trackArticleView(url, tags);
        }
    });

    function initCardClick() {
        const cards = document.querySelectorAll('.article-card, .list-item, .featured-card');
        cards.forEach(card => {
            card.addEventListener('click', function (e) {
                const url = this.getAttribute('data-url');
                if (url && !e.target.closest('a')) {
                    window.location.href = url;
                }
            });
        });
    }

    function initLazyLoading() {
        if ('IntersectionObserver' in window) {
            const imageObserver = new IntersectionObserver((entries, observer) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const img = entry.target;
                        const src = img.getAttribute('data-src');

                        if (src) {
                            img.src = src;
                            img.removeAttribute('data-src');
                            img.classList.add('loaded');
                            observer.unobserve(img);
                        }
                    }
                });
            }, {
                rootMargin: '50px 0px',
                threshold: 0.01
            });

            const lazyImages = document.querySelectorAll('img[data-src]');
            lazyImages.forEach(img => imageObserver.observe(img));
        } else {
            const lazyImages = document.querySelectorAll('img[data-src]');
            lazyImages.forEach(img => {
                const src = img.getAttribute('data-src');
                if (src) {
                    img.src = src;
                    img.removeAttribute('data-src');
                }
            });
        }
    }

    // 侧边栏卡片的 CSS 背景图（博主卡背景、圆形底图）无法用 loading="lazy"，
    // 用 data-bg + IntersectionObserver 延迟到接近视口才真正请求
    function initLazyBackgrounds() {
        const nodes = document.querySelectorAll('[data-bg]');
        if (!nodes.length) return;

        function apply(el) {
            const bg = el.getAttribute('data-bg');
            if (!bg) return;
            el.style.backgroundImage = "url('" + bg + "')";
            el.removeAttribute('data-bg');
        }

        if (!('IntersectionObserver' in window)) {
            nodes.forEach(apply);
            return;
        }

        const bgObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    apply(entry.target);
                    observer.unobserve(entry.target);
                }
            });
        }, { rootMargin: '200px 0px' });

        nodes.forEach(el => bgObserver.observe(el));
    }

    function initSkeletonLoading() {
        const skeletonWrapper = document.getElementById('skeleton-latest');
        const articleGrid = document.getElementById('article-grid-latest');

        if (!skeletonWrapper || !articleGrid) return;

        // 立即显示内容，移除不必要的延迟
        skeletonWrapper.classList.remove('loading');
        articleGrid.style.display = 'grid';

        const paginationContainer = document.getElementById('pagination-container');
        const totalArticles = parseInt(articleGrid.getAttribute('data-total')) || 0;
        const perPage = parseInt(articleGrid.getAttribute('data-per-page')) || 12;

        if (paginationContainer && totalArticles > perPage) {
            paginationContainer.style.display = 'flex';
            // 更新总条数显示
            const paginationTotal = document.getElementById('pagination-total');
            if (paginationTotal) {
                paginationTotal.textContent = '共 ' + totalArticles + ' 条';
            }
        }
    }

    function escapeHtmlText(text) {
        return String(text == null ? '' : text).replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));
    }

    // 读取模板输出的剩余文章数据（首屏 12 张之外的卡片）
    function readArticleData() {
        const node = document.getElementById('article-data');
        if (!node) return [];
        try {
            return JSON.parse(node.textContent || '[]');
        } catch (e) {
            console.warn('Failed to parse article-data:', e);
            return [];
        }
    }

    // 按需生成一张卡片，结构与 partials/dashboard/article-card.html 保持一致
    function buildArticleCard(item) {
        const card = document.createElement('div');
        card.className = 'article-card';
        card.setAttribute('data-url', item.url || '');

        const cover = document.createElement('div');
        cover.className = 'article-cover';
        if (item.cover) {
            const img = document.createElement('img');
            img.setAttribute('data-src', item.cover);
            img.setAttribute('srcset', item.cover + ' 320w, ' + item.cover + ' 640w, ' + item.cover + ' 960w');
            img.setAttribute('sizes', '(max-width: 320px) 320px, (max-width: 640px) 640px, 960px');
            img.alt = item.title || '';
            img.className = 'cover-image';
            img.loading = 'lazy';
            img.width = 640;
            img.height = 360;
            cover.appendChild(img);
        } else {
            const placeholder = document.createElement('div');
            placeholder.className = 'cover-placeholder';
            placeholder.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 1024 1024" class="placeholder-icon"><path d="M880 112H144c-17.7 0-32 14.3-32 32v736c0 17.7 14.3 32 32 32h736c17.7 0 32-14.3 32-32V144c0-17.7-14.3-32-32-32zm-40 728H184V184h656v656zM304 280a56 56 0 1 1 112 0 56 56 0 0 1 1-112 0zm376 280H304c-4.4 0-8-3.6-8-8v-48c0-4.4 3.6-8 8-8h376c4.4 0 8 3.6 8 8v48c0 4.4-3.6 8-8 8zm-200 144H304c-4.4 0-8-3.6-8-8v-48c0-4.4 3.6-8 8-8h176c4.4 0 8 3.6 8 8v48c0 4.4-3.6 8-8 8z"/></svg>';
            cover.appendChild(placeholder);
        }
        card.appendChild(cover);

        const header = document.createElement('div');
        header.className = 'article-header';
        let headerHtml = '';
        if (item.fix) {
            headerHtml += '<span class="article-badge badge-featured">置顶</span>';
        }
        if (item.category) {
            headerHtml += '<span class="article-badge badge-category">' + escapeHtmlText(item.category) + '</span>';
        }
        header.innerHTML = headerHtml;
        card.appendChild(header);

        const title = document.createElement('h3');
        title.className = 'article-title';
        const link = document.createElement('a');
        link.href = item.url || '#';
        link.textContent = item.title || '';
        title.appendChild(link);
        card.appendChild(title);

        const excerpt = document.createElement('p');
        excerpt.className = 'article-excerpt';
        excerpt.textContent = item.description || '';
        card.appendChild(excerpt);

        const meta = document.createElement('div');
        meta.className = 'article-meta';
        let metaHtml = '<span class="meta-item">' +
            '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 1024 1024">' +
            '<path fill="currentColor" d="M512 64C264.6 64 64 264.6 64 512s200.6 448 448 448 448-200.6 448-448S759.4 64 512 64zm0 820c-205.4 0-372-166.6-372-372s166.6-372 372-372 372 166.6 372 372-166.6 372-372 372z"/>' +
            '<path fill="currentColor" d="M686.7 638.6L544.1 535.5V288c0-4.4-3.6-8-8-8H488c-4.4 0-8 3.6-8 8v275.4c0 2.6 1.2 5 3.3 6.5l165.4 120.6c3.6 2.6 8.6 1.8 11.2-1.7l28.6-39c2.6-3.7 1.8-8.7-1.8-11.2z"/>' +
            '</svg>' + escapeHtmlText(item.date || '') + '</span>';
        if (item.tags && item.tags.length) {
            metaHtml += '<span class="meta-item tags">' +
                item.tags.map(t => '<span class="tag">' + escapeHtmlText(t) + '</span>').join('') +
                '</span>';
        }
        meta.innerHTML = metaHtml;
        card.appendChild(meta);

        return card;
    }

    function initLoadMore() {
        const articleGrid = document.getElementById('article-grid-latest');
        const paginationContainer = document.getElementById('pagination-container');
        const paginationNumbers = document.getElementById('pagination-numbers');
        const paginationPrev = document.getElementById('pagination-prev');
        const paginationNext = document.getElementById('pagination-next');
        const paginationInput = document.getElementById('pagination-input');
        const paginationGoto = document.getElementById('pagination-goto');

        if (!articleGrid || !paginationContainer) return;

        let currentPage = 1;
        const perPage = parseInt(articleGrid.getAttribute('data-per-page')) || 12;
        const totalArticles = parseInt(articleGrid.getAttribute('data-total')) || 0;
        const totalPages = Math.ceil(totalArticles / perPage);
        const restData = readArticleData();
        let renderedCount = articleGrid.querySelectorAll('.article-card').length;

        if (totalPages <= 1) {
            paginationContainer.style.display = 'none';
            return;
        }

        // 首屏之外的卡片按需追加，避免一次性把全部卡片塞进 DOM
        function ensureRendered(endIndex) {
            while (renderedCount < endIndex && renderedCount - perPage < restData.length) {
                const item = restData[renderedCount - perPage];
                articleGrid.appendChild(buildArticleCard(item));
                renderedCount++;
            }
        }

        function renderPaginationNumbers() {
            if (!paginationNumbers) return;
            paginationNumbers.innerHTML = '';

            const maxVisiblePages = 5;
            let startPage = 1;
            let endPage = totalPages;

            if (totalPages > maxVisiblePages) {
                const halfVisible = Math.floor(maxVisiblePages / 2);
                if (currentPage <= halfVisible + 1) {
                    startPage = 1;
                    endPage = maxVisiblePages - 1;
                } else if (currentPage >= totalPages - halfVisible) {
                    startPage = totalPages - maxVisiblePages + 2;
                    endPage = totalPages;
                } else {
                    startPage = currentPage - halfVisible + 1;
                    endPage = currentPage + halfVisible - 1;
                }
            }

            // 第一页
            if (startPage > 1) {
                addPageButton(1);
                if (startPage > 2) {
                    addEllipsis();
                }
            }

            // 中间页码
            for (let i = startPage; i <= endPage; i++) {
                addPageButton(i);
            }

            // 最后一页
            if (endPage < totalPages) {
                if (endPage < totalPages - 1) {
                    addEllipsis();
                }
                addPageButton(totalPages);
            }
        }

        function addPageButton(page) {
            const btn = document.createElement('button');
            btn.className = 'pagination-btn pagination-number' + (page === currentPage ? ' active' : '');
            btn.textContent = page;
            btn.addEventListener('click', () => goToPage(page));
            paginationNumbers.appendChild(btn);
        }

        function addEllipsis() {
            const span = document.createElement('span');
            span.className = 'pagination-ellipsis';
            span.textContent = '...';
            paginationNumbers.appendChild(span);
        }

        function updatePaginationButtons() {
            if (paginationPrev) paginationPrev.disabled = currentPage === 1;
            if (paginationNext) paginationNext.disabled = currentPage === totalPages;
            if (paginationInput) paginationInput.value = currentPage;
            renderPaginationNumbers();
        }

        function showPage(page, shouldScroll = false) {
            const startIndex = (page - 1) * perPage;
            const endIndex = Math.min(startIndex + perPage, totalArticles);

            // 先补齐本页需要的卡片（其余页保持未渲染）
            ensureRendered(endIndex);

            const allCards = Array.from(articleGrid.querySelectorAll('.article-card'));

            // 性能优化：先读取布局属性，再批量修改样式，避免强制重排
            let content, elementPosition;
            if (shouldScroll) {
                // 先读取布局属性（在修改样式之前）
                content = document.querySelector('.multi-content');
                if (content) {
                    elementPosition = content.getBoundingClientRect().top;
                }
            }

            // 批量修改样式（使用 CSS 类替代直接操作 style）
            allCards.forEach((card, index) => {
                if (index >= startIndex && index < endIndex) {
                    card.classList.remove('hidden');
                    card.classList.add('visible');
                } else {
                    card.classList.remove('visible');
                    card.classList.add('hidden');
                }
            });

            // 新生成的卡片里图片还是 data-src，交给懒加载统一接管
            initLazyLoading();

            // 只在用户交互时滚动到内容顶部
            if (shouldScroll && content && elementPosition !== undefined) {
                const offset = 80;
                const offsetPosition = elementPosition + window.pageYOffset - offset;
                window.scrollTo({
                    top: offsetPosition,
                    behavior: 'smooth'
                });
            }
        }

        function goToPage(page) {
            if (page < 1 || page > totalPages) return;
            currentPage = page;
            showPage(currentPage, true);
            updatePaginationButtons();
        }

        // 上一页
        if (paginationPrev) {
            paginationPrev.addEventListener('click', () => {
                if (currentPage > 1) {
                    goToPage(currentPage - 1);
                }
            });
        }

        // 下一页
        if (paginationNext) {
            paginationNext.addEventListener('click', () => {
                if (currentPage < totalPages) {
                    goToPage(currentPage + 1);
                }
            });
        }

        // 跳转按钮
        if (paginationGoto && paginationInput) {
            paginationGoto.addEventListener('click', () => {
                const page = parseInt(paginationInput.value);
                if (page && page >= 1 && page <= totalPages) {
                    goToPage(page);
                }
            });

            paginationInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    const page = parseInt(paginationInput.value);
                    if (page && page >= 1 && page <= totalPages) {
                        goToPage(page);
                    }
                }
            });
        }

        // 初始化
        showPage(1);
        updatePaginationButtons();
    }

    function initWeatherCard() {
        const weatherCard = document.querySelector('.weather-card');
        if (!weatherCard) return;

        const WEATHER_KEY = window.WeatherConfig?.apiKey;
        const CACHE_KEY = 'weather_adcode';
        const CACHE_KEY_WEATHER = 'weather_data';
        const CACHE_DURATION = (window.WeatherConfig?.cacheDuration || 1) * 24 * 60 * 60 * 1000;

        const weatherIcons = {
            '晴天': {
                icon: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="M4.93 4.93l1.41 1.41"/><path d="M17.66 17.66l1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="M6.34 17.66l-1.41 1.41"/><path d="M19.07 4.93l-1.41 1.41"/>',
                gradient: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)'
            },
            '多云': {
                icon: '<path d="M17.5 19c0-1.7-1.3-3-3-3h-11c-1.7 0-3 1.3-3 3s1.3 3 3 3h11c1.7 0 3-1.3 3-3z"/><path d="M12 16V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v12"/><path d="M17.5 19c0-3-2.5-5-5.5-5"/><path d="M14 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/>',
                gradient: 'linear-gradient(135deg, #9ca3af 0%, #6b7280 100%)'
            },
            '阴天': {
                icon: '<path d="M17.5 19c0-1.7-1.3-3-3-3h-11c-1.7 0-3 1.3-3 3s1.3 3 3 3h11c1.7 0 3-1.3 3-3z"/><path d="M12 16V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v12"/><path d="M17.5 19c0-3-2.5-5-5.5-5"/><path d="M14 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/>',
                gradient: 'linear-gradient(135deg, #6b7280 0%, #374151 100%)'
            },
            '小雨': {
                icon: '<path d="M17.5 19c0-1.7-1.3-3-3-3h-11c-1.7 0-3 1.3-3 3s1.3 3 3 3h11c1.7 0 3-1.3 3-3z"/><path d="M12 16V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v12"/><path d="M17.5 19c0-3-2.5-5-5.5-5"/><path d="M14 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/><path d="M8 19v2"/><path d="M12 19v2"/><path d="M16 19v2"/>',
                gradient: 'linear-gradient(135deg, #60a5fa 0%, #3b82f6 100%)'
            },
            '中雨': {
                icon: '<path d="M17.5 19c0-1.7-1.3-3-3-3h-11c-1.7 0-3 1.3-3 3s1.3 3 3 3h11c1.7 0 3-1.3 3-3z"/><path d="M12 16V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v12"/><path d="M17.5 19c0-3-2.5-5-5.5-5"/><path d="M14 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/><path d="M8 19v2"/><path d="M12 19v2"/><path d="M16 19v2"/>',
                gradient: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)'
            },
            '大雨': {
                icon: '<path d="M17.5 19c0-1.7-1.3-3-3-3h-11c-1.7 0-3 1.3-3 3s1.3 3 3 3h11c1.7 0 3-1.3 3-3z"/><path d="M12 16V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v12"/><path d="M17.5 19c0-3-2.5-5-5.5-5"/><path d="M14 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/><path d="M8 19v2"/><path d="M12 19v2"/><path d="M16 19v2"/><path d="M8 22v2"/><path d="M12 22v2"/><path d="M16 22v2"/>',
                gradient: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)'
            },
            '雷阵雨': {
                icon: '<path d="M17.5 19c0-1.7-1.3-3-3-3h-11c-1.7 0-3 1.3-3 3s1.3 3 3 3h11c1.7 0 3-1.3 3-3z"/><path d="M12 16V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v12"/><path d="M17.5 19c0-3-2.5-5-5.5-5"/><path d="M14 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
                gradient: 'linear-gradient(135deg, #f59e0b 0%, #dc2626 100%)'
            },
            '雪': {
                icon: '<path d="M17.5 19c0-1.7-1.3-3-3-3h-11c-1.7 0-3 1.3-3 3s1.3 3 3 3h11c1.7 0 3-1.3 3-3z"/><path d="M12 16V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v12"/><path d="M17.5 19c0-3-2.5-5-5.5-5"/><path d="M14 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/><path d="M8 19l-2 2"/><path d="M12 19l0 2"/><path d="M16 19l2 2"/><path d="M8 22l-2-2"/><path d="M12 22l0-2"/><path d="M16 22l2-2"/>',
                gradient: 'linear-gradient(135deg, #e5e7eb 0%, #9ca3af 100%)'
            },
            '雾': {
                icon: '<path d="M17.5 19c0-1.7-1.3-3-3-3h-11c-1.7 0-3 1.3-3 3s1.3 3 3 3h11c1.7 0 3-1.3 3-3z"/><path d="M12 16V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v12"/><path d="M17.5 19c0-3-2.5-5-5.5-5"/><path d="M14 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/><path d="M3 18h18"/><path d="M3 21h18"/>',
                gradient: 'linear-gradient(135deg, #d1d5db 0%, #9ca3af 100%)'
            },
            '霾': {
                icon: '<path d="M17.5 19c0-1.7-1.3-3-3-3h-11c-1.7 0-3 1.3-3 3s1.3 3 3 3h11c1.7 0 3-1.3 3-3z"/><path d="M12 16V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v12"/><path d="M17.5 19c0-3-2.5-5-5.5-5"/><path d="M14 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/><path d="M3 18h18"/><path d="M3 21h18"/>',
                gradient: 'linear-gradient(135deg, #a8a29e 0%, #78716c 100%)'
            }
        };

        function getWeatherIcon(weatherDesc) {
            for (const [key, value] of Object.entries(weatherIcons)) {
                if (weatherDesc.includes(key)) {
                    return value;
                }
            }
            return weatherIcons['晴天'];
        }

        function updateWeatherIcon(weatherDesc) {
            const iconData = getWeatherIcon(weatherDesc);
            const iconBg = document.getElementById('weather-icon-bg');
            if (iconBg) {
                iconBg.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${iconData.icon}</svg>`;
                iconBg.style.background = iconData.gradient;
            }
        }

        async function getAdCodeFromIP() {
            try {
                const response = await fetch(`/ws/location/v1/ip/?key=${WEATHER_KEY}`);
                const data = await response.json();

                if (data.status === 0 && data.result && data.result.ad_info) {
                    return {
                        adcode: data.result.ad_info.adcode,
                        province: data.result.ad_info.province,
                        city: data.result.ad_info.city,
                        district: data.result.ad_info.district
                    };
                }
                throw new Error('获取 adcode 失败');
            } catch (error) {
                console.error('获取 adcode 失败:', error);
                return null;
            }
        }

        async function getWeatherByAdCode(adcode) {
            try {
                const response = await fetch(`/ws/weather/v1/?key=${WEATHER_KEY}&adcode=${adcode}&added_fields=alarm`);
                const data = await response.json();

                if (data.status === 0 && data.result && data.result.realtime && data.result.realtime.length > 0) {
                    return data.result.realtime[0];
                }
                throw new Error('获取天气失败');
            } catch (error) {
                console.error('获取天气失败:', error);
                return null;
            }
        }

        function updateWeatherUI(weatherData, locationInfo) {
            const loadingEl = document.getElementById('weather-loading');
            const errorEl = document.getElementById('weather-error');
            const contentEl = document.querySelector('.weather-content');

            if (!weatherData || !locationInfo) {
                if (loadingEl) loadingEl.style.display = 'none';
                if (contentEl) contentEl.style.display = 'none';
                if (errorEl) {
                    errorEl.style.display = 'flex';
                    const errorMsg = document.getElementById('error-message');
                    if (errorMsg) errorMsg.textContent = '获取天气信息失败，请稍后重试';
                }
                return;
            }

            const infos = weatherData.infos;
            const alarms = weatherData.alarms || [];

            if (loadingEl) loadingEl.style.display = 'none';
            if (errorEl) errorEl.style.display = 'none';
            if (contentEl) contentEl.style.display = 'block';

            const locationText = document.getElementById('location-text');
            if (locationText) {
                locationText.textContent = `${locationInfo.province}${locationInfo.city}${locationInfo.district}`;
            }

            const tempEl = document.getElementById('weather-temp');
            if (tempEl) tempEl.textContent = `${infos.temperature}°C`;

            const descEl = document.getElementById('weather-desc');
            if (descEl) descEl.textContent = infos.weather;

            updateWeatherIcon(infos.weather);

            const updateEl = document.getElementById('weather-update');
            if (updateEl) updateEl.textContent = `更新时间：${weatherData.update_time}`;

            const windDirEl = document.getElementById('wind-direction');
            if (windDirEl) windDirEl.textContent = infos.wind_direction;

            const windPowerEl = document.getElementById('wind-power');
            if (windPowerEl) windPowerEl.textContent = infos.wind_power_v2 || infos.wind_power;

            const humidityEl = document.getElementById('humidity');
            if (humidityEl) humidityEl.textContent = `${infos.humidity}%`;

            const pressureEl = document.getElementById('air-pressure');
            if (pressureEl) pressureEl.textContent = `${infos.air_pressure}hPa`;

            const alarmsListEl = document.getElementById('alarms-list');
            const alarmsContainer = document.getElementById('weather-alarms');

            if (alarmsListEl && alarmsContainer) {
                const uniqueAlarms = alarms.filter((alarm, index, self) =>
                    index === self.findIndex(a =>
                        a.type_name === alarm.type_name &&
                        a.level_name === alarm.level_name 
                    )
                );

                if (uniqueAlarms.length > 0) {
                    alarmsContainer.style.display = 'block';
                   alarmsListEl.innerHTML = uniqueAlarms.map(alarm => `
                        <div class="alarm-item">
                            <div class="alarm-title">${alarm.type_name}${alarm.level_name}预警</div>
                            <div class="alarm-content">${alarm.pub_content}</div>
                        </div>
                    `).join('');
                } else {
                    alarmsContainer.style.display = 'none';
                }
            }
        }

        async function fetchWeather(showLoading = true) {
            const loadingEl = document.getElementById('weather-loading');
            if (showLoading && loadingEl) loadingEl.style.display = 'flex';

            try {
                let locationInfo = null;
                const cached = localStorage.getItem(CACHE_KEY);

                if (cached) {
                    const { data, timestamp } = JSON.parse(cached);
                    if (Date.now() - timestamp < CACHE_DURATION * 7) {
                        locationInfo = data;
                    } else {
                        localStorage.removeItem(CACHE_KEY);
                    }
                }

                if (!locationInfo) {
                    locationInfo = await getAdCodeFromIP();
                    if (locationInfo) {
                        localStorage.setItem(CACHE_KEY, JSON.stringify({
                            data: locationInfo,
                            timestamp: Date.now()
                        }));
                    }
                }

                if (!locationInfo) {
                    updateWeatherUI(null, null);
                    return;
                }

                let weatherData = null;
                const cachedWeather = localStorage.getItem(CACHE_KEY_WEATHER);
                if (cachedWeather) {
                    const { data, timestamp } = JSON.parse(cachedWeather);
                    if (Date.now() - timestamp < CACHE_DURATION) {
                        weatherData = data;
                    } else {
                        localStorage.removeItem(CACHE_KEY_WEATHER);
                    }
                }


                if (!weatherData) {
                    weatherData = await getWeatherByAdCode(locationInfo.adcode);
                    if (weatherData) {
                        localStorage.setItem(CACHE_KEY_WEATHER, JSON.stringify({
                            data: weatherData,
                            timestamp: Date.now()
                        }));
                    } else {
                        updateWeatherUI(null, null);
                        return;
                    }

                }

                updateWeatherUI(weatherData, locationInfo);

            } catch (error) {
                console.error('获取天气信息失败:', error);
                updateWeatherUI(null, null);
            }
        }

        fetchWeather();

        setInterval(fetchWeather, 30 * 60 * 1000);

        const refreshBtn = document.getElementById('weather-refresh-btn');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', async () => {
                refreshBtn.classList.add('spinning');
                localStorage.removeItem(CACHE_KEY);
                localStorage.removeItem(CACHE_KEY_WEATHER);
                await fetchWeather(true);
                setTimeout(() => {
                    refreshBtn.classList.remove('spinning');
                }, 1000);
            });
        }
    }
})();
