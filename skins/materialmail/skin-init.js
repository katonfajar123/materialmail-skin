/**
 * MaterialMail Skin - Early Head Initialization (CSP-safe, prevents FOUC)
 *
 * Applies dark-mode, sidebar rail state, list density, reading pane, inbox tabs,
 * and embedded compose modal/inline classes synchronously on <html> before body paint.
 *
 * @license GPL-3.0-or-later
 */
(function () {
    'use strict';

    var root = document.documentElement;

    // The frame attribute persists through Roundcube's compose session redirect.
    var frame = window.frameElement;
    var mode = frame && frame.getAttribute('data-mm-compose-frame');
    if (mode === 'modal' || mode === 'inline') {
        root.classList.add('mm-embed-' + mode);
    }

    // Keep the mobile layout inside the keyboard-adjusted viewport where available.
    var viewport = window.visualViewport;
    if (window.parent === window && viewport && window.matchMedia('(pointer: coarse)').matches) {
        var previousHeight = viewport.height;
        var syncViewportHeight = function () {
            if (viewport.scale !== 1) {
                return;
            }

            var height = viewport.height;
            root.style.setProperty('--mm-viewport-height', Math.round(height) + 'px');
            var focused = document.activeElement;
            if (height < previousHeight && focused && focused.closest('.mm-compose-form > form')) {
                window.requestAnimationFrame(function () {
                    focused.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                });
            }
            previousHeight = height;
        };
        viewport.addEventListener('resize', syncViewportHeight, { passive: true });
        syncViewportHeight();
    }

    // 2. Dark mode check (compatible with Elastic cookie & OS preference)
    try {
        var cookie = document.cookie || '';
        var isDark = cookie.indexOf('colorMode=dark') > -1
            || (cookie.indexOf('colorMode=light') === -1
                && window.matchMedia
                && window.matchMedia('(prefers-color-scheme: dark)').matches);

        if (isDark && root.className.indexOf('dark-mode') === -1) {
            root.className += ' dark-mode';
        }
    } catch (e) {
        // Ignore storage/cookie restrictions
    }

    // 3. Restore cached UI state (sidebar collapse, density, reading pane, inbox tabs)
    try {
        var collapsed = window.localStorage.getItem('materialmail.sidebar_collapsed');
        if (collapsed === '1') {
            root.classList.add('mm-sidebar-collapsed');
        }

        var density = window.localStorage.getItem('materialmail.density') || 'default';
        if (/^(default|comfortable|compact)$/.test(density)) {
            root.classList.add('mm-density-' + density);
        } else {
            root.classList.add('mm-density-default');
        }

        var pane = window.localStorage.getItem('materialmail.reading_pane') || 'no_split';
        if (/^(no_split|right|bottom)$/.test(pane)) {
            root.classList.add('mm-pane-' + pane);
        } else {
            root.classList.add('mm-pane-no_split');
        }

        var showTabs = window.localStorage.getItem('materialmail.inbox_tabs');
        if (showTabs === '0') {
            root.classList.add('mm-hide-inbox-tabs');
        }
    } catch (e) {
        root.classList.add('mm-density-default');
        root.classList.add('mm-pane-no_split');
    }
})();
