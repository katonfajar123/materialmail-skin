/**
 * MaterialMail Skin - Early Head Initialization (CSP-safe, prevents FOUC)
 *
 * Applies dark-mode, sidebar rail state, list density, and reading pane classes
 * synchronously on <html> before body paint.
 *
 * @license GPL-3.0-or-later
 */
(function () {
    'use strict';

    var root = document.documentElement;

    // 1. Dark mode check (compatible with Elastic cookie & OS preference)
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

    // 2. Restore cached UI state (sidebar collapse, density, reading pane)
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
    } catch (e) {
        root.classList.add('mm-density-default');
        root.classList.add('mm-pane-no_split');
    }
})();
