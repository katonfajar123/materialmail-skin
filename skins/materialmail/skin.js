/**
 * MaterialMail skin controller
 *
 * @license GPL-3.0-or-later
 */
(function (window, document, $) {
    'use strict';

    if (!$ || !window.rcmail) {
        return;
    }

    var AVATAR_PALETTE = [
        '#0b57d0', '#188038', '#c5221f', '#b06000',
        '#7627bb', '#007b83', '#b80672', '#3f51b5',
        '#2e7d32', '#d84315', '#0277bd', '#5d4037'
    ];

    var LABEL_PALETTE = [
        '#1a73e8', '#1e8e3e', '#d93025', '#f29900',
        '#9334e6', '#12b5cb', '#e52592', '#5c6bc0'
    ];

    var EMOJI_LIST = [
        '😀', '😊', '😂', '🤣', '😍', '🙏', '👍', '👏',
        '🎉', '🔥', '✨', '❤️', '💯', '✅', '🚀', '💡',
        '📌', '📎', '📅', '⏰', '📧', '📞', '💼', '📊',
        '🙌', '🤝', '😎', '🤔', '😅', '😢', '😮', '🥳',
        '🌟', '⚡', '🏆', '🎯', '📝', '🔒', '⚠️', '❗'
    ];

    var SESSION_ISWITCH_CACHE = 'mm_ident_switch_cache';

    var state = {
        sidebarCollapsed: document.documentElement.classList.contains('mm-sidebar-collapsed'),
        density: 'default',
        readingPane: 'no_split',
        inboxTabs: !document.documentElement.classList.contains('mm-hide-inbox-tabs'),
        activeInboxTab: 'ALL',
        selectionClickLock: false,
        starredActive: false,
        previousFolder: 'INBOX'
    };

    /* ======================================================================
       1. Safe Storage & String / Color Helpers
       ====================================================================== */

    function safeStorageGet(key, fallback) {
        try {
            var v = window.localStorage.getItem(key);
            return v !== null ? v : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function safeStorageSet(key, val) {
        try {
            window.localStorage.setItem(key, String(val));
        } catch (e) {
            // Ignore quota/privacy restrictions
        }
    }

    function safeSessionGet(key, fallback) {
        try {
            var v = window.sessionStorage.getItem(key);
            return v !== null ? v : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function safeSessionSet(key, val) {
        try {
            if (val === null) {
                window.sessionStorage.removeItem(key);
            } else {
                window.sessionStorage.setItem(key, String(val));
            }
        } catch (e) {
            // Ignore
        }
    }

    function gettext(key, fallback) {
        var txt = rcmail.gettext(key);
        if (!txt || txt === key || txt === '[' + key + ']') {
            return fallback || key;
        }
        return txt;
    }

    function hashString(str) {
        var h = 0;
        var s = String(str || '').trim().toLowerCase();
        for (var i = 0; i < s.length; i++) {
            h = ((h << 5) - h) + s.charCodeAt(i);
            h |= 0;
        }
        return Math.abs(h);
    }

    function colorForIdentity(identity, palette) {
        var list = palette || AVATAR_PALETTE;
        return list[hashString(identity) % list.length];
    }

    function extractInitial(str) {
        var clean = String(str || '').replace(/<[^>]*>/g, '').replace(/["']/g, '').trim();
        if (!clean) {
            return 'U';
        }
        var match = clean.match(/[\p{L}\p{N}]/u) || clean.match(/[A-Za-z0-9]/);
        return match ? match[0].toUpperCase() : clean.charAt(0).toUpperCase();
    }

    function extractEmail(str) {
        var raw = String(str || '');
        var m = raw.match(/<([^>]+@[^>]+)>/);
        if (m && m[1]) {
            return m[1].trim().toLowerCase();
        }
        var m2 = raw.match(/([^\s<>"]+@[^\s<>"]+)/);
        return m2 ? m2[1].trim().toLowerCase() : raw.trim().toLowerCase();
    }

    function extractDisplayName(emailOrLabel) {
        var raw = String(emailOrLabel || '').trim();
        if (!raw) {
            return 'User';
        }
        var m = raw.match(/^([^<@]+)<[^>]+>$/);
        if (m && m[1].trim()) {
            return m[1].trim();
        }
        var atPos = raw.indexOf('@');
        if (atPos > 0) {
            var local = raw.substring(0, atPos).replace(/[._-]+/g, ' ').trim();
            return local.charAt(0).toUpperCase() + local.slice(1);
        }
        return raw;
    }

    // Remove credentials left by earlier development versions of the skin.
    try {
        window.localStorage.removeItem('materialmail.saved_accounts_v1');
        window.localStorage.removeItem('materialmail.device_key_v1');
    } catch (e) {}

    function applyPreferences(prefs) {
        var root = document.documentElement;
        var p = prefs || (rcmail.env && rcmail.env.materialmail_prefs) || null;

        var density = (p && p.density) || safeStorageGet('materialmail.density', 'default');
        if (!/^(default|comfortable|compact)$/.test(density)) {
            density = 'default';
        }
        state.density = density;
        root.classList.remove('mm-density-default', 'mm-density-comfortable', 'mm-density-compact');
        root.classList.add('mm-density-' + density);
        safeStorageSet('materialmail.density', density);

        var pane = (p && p.reading_pane) || safeStorageGet('materialmail.reading_pane', 'no_split');
        if (!/^(no_split|right|bottom)$/.test(pane)) {
            pane = 'no_split';
        }
        state.readingPane = pane;
        root.classList.remove('mm-pane-no_split', 'mm-pane-right', 'mm-pane-bottom');
        root.classList.add('mm-pane-' + pane);
        safeStorageSet('materialmail.reading_pane', pane);

        if (pane !== 'no_split') {
            root.classList.remove('mm-reading-open');
        }

        var collapsed;
        if (p && typeof p.sidebar_collapsed !== 'undefined') {
            collapsed = !!p.sidebar_collapsed;
        } else {
            collapsed = safeStorageGet('materialmail.sidebar_collapsed', '0') === '1';
        }
        setSidebarCollapsed(collapsed, false);

        state.inboxTabs = safeStorageGet('materialmail.inbox_tabs', '1') !== '0';
        root.classList.toggle('mm-hide-inbox-tabs', !state.inboxTabs);
        syncQuickSettingsUI();
    }

    function saveQuickPref(shortKey, val) {
        if (rcmail.env && rcmail.env.materialmail_plugin_active) {
            rcmail.http_post('plugin.materialmail_save_pref', {
                _pref: shortKey,
                _val: val
            });
        }
    }

    function setSidebarCollapsed(collapsed, persist) {
        state.sidebarCollapsed = !!collapsed;
        document.documentElement.classList.toggle('mm-sidebar-collapsed', state.sidebarCollapsed);

        var btn = document.getElementById('mm-sidebar-toggle');
        if (btn) {
            btn.setAttribute('aria-expanded', state.sidebarCollapsed ? 'false' : 'true');
            var labelKey = state.sidebarCollapsed ? 'mm_expand_sidebar' : 'mm_collapse_sidebar';
            var labelText = gettext(labelKey, '');
            if (labelText) {
                btn.setAttribute('aria-label', labelText);
                btn.setAttribute('title', labelText);
            }
        }

        safeStorageSet('materialmail.sidebar_collapsed', state.sidebarCollapsed ? '1' : '0');
        if (persist) {
            saveQuickPref('sidebar_collapsed', state.sidebarCollapsed ? 1 : 0);
        }
    }

    function syncQuickSettingsUI() {
        var isDark = document.documentElement.classList.contains('dark-mode');
        $('[data-mm-set-theme]').each(function () {
            var active = ($(this).attr('data-mm-set-theme') === 'dark') === isDark;
            $(this).toggleClass('is-selected', active).attr('aria-pressed', active ? 'true' : 'false');
        });
        $('[data-mm-set-density]').each(function () {
            var active = $(this).attr('data-mm-set-density') === state.density;
            $(this).toggleClass('is-selected', active).attr('aria-pressed', active ? 'true' : 'false');
        });
        $('[data-mm-set-pane]').each(function () {
            var active = $(this).attr('data-mm-set-pane') === state.readingPane;
            $(this).toggleClass('is-selected', active).attr('aria-pressed', active ? 'true' : 'false');
        });
        $('#mm-toggle-inbox-tabs').prop('checked', state.inboxTabs);
    }

    function initQuickSettings() {
        var $drawer = $('#mm-quick-settings-drawer');
        var $btn = $('#mm-quick-settings-btn');
        if (!$drawer.length || !$btn.length) {
            return;
        }

        var setOpen = function (open) {
            $drawer.toggleClass('hidden', !open);
            document.documentElement.classList.toggle('mm-quick-settings-open', open);
            $btn.toggleClass('is-active', open).attr('aria-expanded', open ? 'true' : 'false');
            if (open) {
                syncQuickSettingsUI();
            }
        };

        $btn.on('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            setOpen($drawer.hasClass('hidden'));
        });

        $('#mm-quick-settings-close').on('click', function (e) {
            e.preventDefault();
            setOpen(false);
        });

        $(document).on('keydown', function (e) {
            if (e.key === 'Escape' && !$drawer.hasClass('hidden')) {
                setOpen(false);
            }
        });

        $(document).on('mousedown', function (e) {
            if (!$drawer.hasClass('hidden') && window.innerWidth < 1200) {
                if (!$(e.target).closest('#mm-quick-settings-drawer, #mm-quick-settings-btn').length) {
                    setOpen(false);
                }
            }
        });

        $('[data-mm-set-density]').on('click', function () {
            var d = $(this).attr('data-mm-set-density');
            state.density = d;
            document.documentElement.classList.remove('mm-density-default', 'mm-density-comfortable', 'mm-density-compact');
            document.documentElement.classList.add('mm-density-' + d);
            safeStorageSet('materialmail.density', d);
            saveQuickPref('density', d);
            syncQuickSettingsUI();
        });

        $('[data-mm-set-pane]').on('click', function () {
            var p = $(this).attr('data-mm-set-pane');
            state.readingPane = p;
            document.documentElement.classList.remove('mm-pane-no_split', 'mm-pane-right', 'mm-pane-bottom');
            document.documentElement.classList.add('mm-pane-' + p);
            if (p !== 'no_split') {
                document.documentElement.classList.remove('mm-reading-open');
            }
            safeStorageSet('materialmail.reading_pane', p);
            saveQuickPref('reading_pane', p);
            syncQuickSettingsUI();
        });

        $('[data-mm-set-theme]').on('click', function () {
            var wantDark = $(this).attr('data-mm-set-theme') === 'dark';
            var isDark = document.documentElement.classList.contains('dark-mode');
            if (wantDark !== isDark) {
                $('#mm-theme-btn').trigger('click');
            }
            syncQuickSettingsUI();
        });

        $('#mm-toggle-inbox-tabs').on('change', function () {
            state.inboxTabs = !!this.checked;
            document.documentElement.classList.toggle('mm-hide-inbox-tabs', !state.inboxTabs);
            safeStorageSet('materialmail.inbox_tabs', state.inboxTabs ? '1' : '0');
            updateInboxTabsVisibility();
        });
    }

    /* ======================================================================
       5. Topbar, User Avatars, & boressoft/ident_switch Profile Account Switcher
       ====================================================================== */

    function initUserAvatars() {
        var fallbackUser = (rcmail.env && rcmail.env.username) || '';
        $('[data-username]').each(function () {
            var el = this;
            var user = el.getAttribute('data-username') || fallbackUser;
            if (!user) {
                return;
            }
            el.textContent = extractInitial(user);
            el.style.backgroundColor = colorForIdentity(extractEmail(user), AVATAR_PALETTE);
        });

        if (fallbackUser) {
            var dispName = extractDisplayName(fallbackUser);
            var greetTpl = gettext('mm_greeting', 'Halo, $name!');
            $('#mm-acc-greeting').text(greetTpl.replace('$name', dispName));
            $('#mm-acc-current-email').text(fallbackUser);
        }
    }

    function initAccountSwitcher() {
        var $list = $('#mm-account-switcher-list');
        if (!$list.length) {
            return;
        }

        $('#mm-logout-btn, #taskmenu a.logout').on('click', function (event) {
            safeSessionSet(SESSION_ISWITCH_CACHE, null);
            if (this.id === 'mm-logout-btn') {
                event.preventDefault();
                rcmail.command('logout', '', this, event);
            }
        });

        var accounts = [];
        var $select = $('#plugin-ident_switch-account');
        var primary = $.trim($('#mm-acc-current-email').text());

        if ($select.length) {
            $select.hide().find('option').each(function () {
                accounts.push({ id: this.value, label: this.text, active: this.selected });
            });
            if (!rcmail.env.action || rcmail.env.action === 'list') {
                safeSessionSet(SESSION_ISWITCH_CACHE, JSON.stringify({ primary: primary, accounts: accounts }));
            }
        } else if (rcmail.env.task !== 'mail') {
            // The upstream plugin renders account options only on the Mail task.
            try {
                var cached = JSON.parse(safeSessionGet(SESSION_ISWITCH_CACHE, 'null'));
                if (cached && cached.primary === primary) {
                    accounts = cached.accounts;
                }
            } catch (e) {}
        } else if (!rcmail.env.action || rcmail.env.action === 'list') {
            safeSessionSet(SESSION_ISWITCH_CACHE, null);
        }

        var active = accounts.find(function (account) { return account.active; });
        if (active) {
            $('#mm-acc-current-email').text(active.label);
            $('#mm-acc-greeting').text(gettext('mm_greeting', 'Hello, $name!').replace('$name', extractDisplayName(active.label)));
            $('#mm-user-initial, #mm-acc-avatar-lg').text(extractInitial(active.label))
                .css('backgroundColor', colorForIdentity(active.label, AVATAR_PALETTE));
        }

        $('#mm-account-switcher-section').toggleClass('d-none', !accounts.length);
        accounts.forEach(function (account) {
            var $button = $('<button type="button" class="mm-switcher-row"></button>')
                .prop('disabled', account.active)
                .toggleClass('is-active', account.active)
                .append($('<span class="mm-avatar-circle mm-switcher-avatar"></span>')
                    .text(extractInitial(account.label))
                    .css('backgroundColor', colorForIdentity(account.label, AVATAR_PALETTE)))
                .append($('<span class="mm-switcher-name"></span>').text(account.label));

            if (account.active) {
                $button.append($('<span class="mm-switcher-badge"></span>').text(gettext('mm_active_badge', 'Active')));
            } else {
                $button.on('click', function () {
                    if (rcmail.env.action === 'compose' || $('#mm-compose-dock:not(.hidden)').length
                        || document.documentElement.classList.contains('mm-inline-reply-active')) {
                        rcmail.display_message(gettext('mm_switch_finish_draft', 'Close the editor before switching accounts.'), 'warning');
                        return;
                    }

                    rcmail.display_message(gettext('mm_switching_to', 'Switching mailbox...'), 'loading');
                    // Use the upstream action from Mail and send it to the same task from Settings/Contacts.
                    if (typeof window.plugin_switchIdent_switch === 'function') {
                        window.plugin_switchIdent_switch(account.id);
                    } else {
                        rcmail.http_post('mail/plugin.ident_switch.switch', { '_ident-id': account.id, _mbox: 'INBOX' });
                    }
                });
            }

            $list.append($('<li class="mm-switcher-item"></li>').append($button));
        });
    }

    function bindDeclarativeActions() {
        $(document).on('click', '[data-mm-command]', function (e) {
            e.preventDefault();
            var cmd = $(this).attr('data-mm-command');
            if (cmd) {
                rcmail.command(cmd, '', this, e);
            }
        });

        $(document).on('click', '[data-mm-switch-task]', function (e) {
            e.preventDefault();
            var target = $(this).attr('data-mm-switch-task');
            if (target) {
                rcmail.command('switch-task', target, this, e);
            }
        });

        $(document).on('click', '[data-mm-upload]', function (e) {
            e.preventDefault();
            if (!$(this).is('.disabled')) {
                rcmail.upload_input($(this).attr('data-mm-upload'));
            }
        });

        $(document).on('click', '[data-mm-recipient]', function (e) {
            e.preventDefault();
            if (window.UI && typeof window.UI.recipient_selector === 'function') {
                window.UI.recipient_selector($(this).attr('data-mm-recipient'));
            }
        });

        $(document).on('click', '[data-mm-header-reset]', function (e) {
            e.preventDefault();
            var fieldId = $(this).attr('data-mm-header-reset');
            if (window.UI && typeof window.UI.header_reset === 'function') {
                window.UI.header_reset(fieldId);
            }
            var shortName = String(fieldId || '').replace(/^_/, '');
            $('#compose_' + shortName).addClass('hidden');
            $('[data-mm-show-header="' + shortName + '"]').removeClass('d-none');
        });

        $(document).on('click', '[data-mm-show-header]', function (e) {
            e.preventDefault();
            var target = $(this).attr('data-mm-show-header');
            var $row = $('#compose_' + target);
            if ($row.length) {
                $row.removeClass('hidden');
                $(this).addClass('d-none');
                $row.find('.recipient-input input, input').first().focus();
                if (rcmail.set_menu_buttons) {
                    rcmail.set_menu_buttons();
                }
            }
        });

        $(document).on('click', '[data-mm-folder-filter]', function (e) {
            e.preventDefault();
            var selId = $(this).attr('data-mm-folder-filter');
            if (selId && rcmail.folder_filter) {
                rcmail.folder_filter($('#' + selId).val());
            }
        });

        $(document).on('click', '[data-mm-drag]', function (e) {
            e.preventDefault();
            rcmail.drag_menu_action($(this).attr('data-mm-drag'));
        });

        $(document).on('click', '[data-mm-toggle-selection]', function (e) {
            e.preventDefault();
            if (window.UI && typeof window.UI.toggle_list_selection === 'function') {
                window.UI.toggle_list_selection(this, $(this).attr('data-mm-toggle-selection'));
            }
        });

        $(document).on('click', '[data-mm-ui]', function (e) {
            e.preventDefault();
            var fn = $(this).attr('data-mm-ui');
            if (!window.UI) {
                return;
            }
            if (fn === 'headers_show' && typeof window.UI.headers_show === 'function') {
                window.UI.headers_show(true);
            } else if (typeof window.UI[fn] === 'function') {
                window.UI[fn](this);
            }
        });
    }

    function initTopbar() {
        $('#mm-sidebar-toggle').on('click', function (e) {
            e.preventDefault();
            if (window.innerWidth < 1024) {
                toggleMobileDrawer();
            } else {
                setSidebarCollapsed(!state.sidebarCollapsed, true);
            }
        });

        var syncThemeState = function () {
            var isDark = document.documentElement.classList.contains('dark-mode');
            var label = gettext(isDark ? 'lightmode' : 'darkmode', isDark ? 'Light' : 'Dark');
            $('#mm-theme-btn')
                .toggleClass('is-dark', isDark)
                .attr({ 'aria-label': label, title: label });
            syncQuickSettingsUI();
        };

        $('#mm-theme-btn').on('click', function (e) {
            e.preventDefault();
            var $elasticTheme = $('#taskmenu a.theme');
            if ($elasticTheme.length) {
                $elasticTheme.trigger('click');
            } else {
                document.documentElement.classList.toggle('dark-mode');
            }
            syncThemeState();
        });

        syncThemeState();

        // Global search bar on Settings / Show / Compose redirects to Mail with search query
        $('#mm-global-search-form').on('submit', function (e) {
            e.preventDefault();
            var q = String($('#mm-global-search-input').val() || '').trim();
            if (q) {
                safeSessionSet('mm_deferred_search', q);
            }
            window.location.href = './?_task=mail';
        });

        // Execute deferred global search when landing on Mail
        if (rcmail.env.task === 'mail' && (!rcmail.env.action || rcmail.env.action === 'list')) {
            var deferredQ = safeSessionGet('mm_deferred_search', '');
            if (deferredQ && $('#mailsearchform').length) {
                var runSearch = function () {
                    if (rcmail.busy) {
                        return;
                    }
                    rcmail.removeEventListener('responseafterlist', runSearch);
                    safeSessionSet('mm_deferred_search', null);
                    $('#mailsearchform').val(deferredQ).trigger('change');
                    rcmail.command('search');
                };

                if (rcmail.busy) {
                    rcmail.addEventListener('responseafterlist', runSearch);
                } else {
                    runSearch();
                }
            }
        }

        // Dock Contacts searchbar into topbar on addressbook task
        if (rcmail.env.task === 'addressbook' && !rcmail.env.action) {
            var $abookSearch = $('#layout-list > .searchbar');
            var $abookMenu = $('#layout-list > #searchmenu');
            var $target = $('#mm-topbar-search');
            if ($abookSearch.length && $target.length) {
                $target.empty();
                $abookSearch.addClass('mm-searchbar').appendTo($target);
                if ($abookMenu.length) {
                    $abookMenu.addClass('mm-search-dropdown').appendTo($target);
                    $('<span class="mm-search-anchor" aria-hidden="true"></span>').appendTo($target);
                }
            }
        }

        // Ensure CSP-safe click handler on #layout-menu Mail button when on Compose/Show
        if (!rcmail.env.extwin && (rcmail.env.action === 'compose' || rcmail.env.action === 'show')) {
            $('#layout-menu a.mail').removeAttr('onclick').off('click.mmlist').on('click.mmlist', function (e) {
                e.preventDefault();
                rcmail.command('list', '', this, e);
            });
        }

        $('#mm-topbar-search input[type="text"]').attr('enterkeyhint', 'search');

        // Close search dropdown when clicking outside
        $(document).on('mousedown', function (e) {
            var $bar = $('#mm-topbar-search .searchbar.open');
            if ($bar.length && !$(e.target).closest('#mm-topbar-search').length) {
                $bar.find('a.button.options').trigger('click');
            }
        });
    }

    function toggleMobileDrawer(forceOpen) {
        var root = document.documentElement;
        var hasLeftSidebar = $('#layout-sidebar.mm-sidebar').length > 0
            || (rcmail.env.task === 'addressbook' && $('#layout-sidebar').length > 0);
        var open = typeof forceOpen === 'boolean' ? forceOpen : !root.classList.contains('mm-drawer-open');

        if (!hasLeftSidebar) {
            var $menuBtn = $('a.task-menu-button').first();
            if ($menuBtn.length) {
                $menuBtn.trigger('click');
            }
            return;
        }

        root.classList.toggle('mm-drawer-open', open);
        $('#mm-sidebar-toggle').attr('aria-expanded', String(open));
        $('#mm-drawer-backdrop').remove();
        if (open) {
            $('<div id="mm-drawer-backdrop" class="mm-drawer-backdrop"></div>')
                .on('click', function () {
                    toggleMobileDrawer(false);
                })
                .appendTo(document.body);
        }
    }

    /* ======================================================================
       7. Archive Helper & Gmail Folder Sidebar (Primary + Selengkapnya + Label +)
       ====================================================================== */

    function getArchiveFolder() {
        if (rcmail.env.archive_folder) {
            return rcmail.env.archive_folder;
        }
        if (rcmail.env.mm_archive_folder) {
            return rcmail.env.mm_archive_folder;
        }
        var boxes = rcmail.env.mailboxes || {};
        var keys = Object.keys(boxes);
        for (var i = 0; i < keys.length; i++) {
            if (/^(archive|inbox[\.\/]archive)$/i.test(keys[i])) {
                return keys[i];
            }
        }
        return '';
    }

    function canArchiveCurrentFolder() {
        var arch = getArchiveFolder();
        if (!arch) {
            return false;
        }
        var cur = rcmail.env.mailbox || '';
        var delim = rcmail.env.delimiter || '.';
        return cur !== arch && cur.indexOf(arch + delim) !== 0;
    }

    function triggerArchive(uids, event) {
        if (!canArchiveCurrentFolder()) {
            return;
        }
        var arch = getArchiveFolder();
        if (!uids && rcmail.commands['plugin.archive']) {
            rcmail.command('plugin.archive', '', null, event);
            return;
        }
        var targetUids = uids ? (Array.isArray(uids) ? uids : [uids]) : null;
        rcmail.move_messages(arch, event, targetUids);
    }

    function initFolderList() {
        var $list = $('#mailboxlist');
        if (!$list.length) {
            return;
        }

        // 1. Virtual "Berbintang / Starred" right after INBOX
        var $inbox = $list.children('li.inbox').first();
        if ($inbox.length && !$list.children('li.mm-virtual-starred').length) {
            var starredLabel = gettext('mm_starred', 'Starred');
            var $starredLi = $('<li class="mailbox starred mm-virtual-starred" role="treeitem"></li>');
            var $starredLink = $('<a href="#starred"></a>').text(starredLabel);
            $starredLink.on('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                toggleStarredView();
                if (window.innerWidth < 1024) {
                    toggleMobileDrawer(false);
                }
            });
            $starredLi.append($starredLink);
            $inbox.after($starredLi);
        }

        // 2. Classify folders in-place (keeps Roundcube's rcube_treelist_widget 100% intact!)
        var archFolder = getArchiveFolder();
        if (archFolder && rcmail.get_folder_li) {
            var archLi = rcmail.get_folder_li(archFolder, '', true);
            if (archLi) {
                $(archLi).addClass('archive');
            }
        }

        var primaryClasses = ['inbox', 'starred', 'sent', 'drafts'];
        var moreClasses = ['junk', 'trash', 'archive', 'ns-shared', 'ns-other'];
        var hasMoreFolders = false;
        var moreSelected = false;

        $list.children('li.mailbox').each(function () {
            var $li = $(this);
            var i;
            for (i = 0; i < primaryClasses.length; i++) {
                if ($li.hasClass(primaryClasses[i])) {
                    $li.addClass('mm-primary-folder mm-order-' + primaryClasses[i]);
                    return;
                }
            }
            for (i = 0; i < moreClasses.length; i++) {
                if ($li.hasClass(moreClasses[i])) {
                    $li.addClass('mm-more-folder');
                    hasMoreFolders = true;
                    if ($li.hasClass('selected')) {
                        moreSelected = true;
                    }
                    return;
                }
            }

            // Custom folder -> Gmail "Label" with colored tag icon
            var name = $li.children('a').first().text().trim() || $li.attr('id') || 'label';
            $li.addClass('mm-custom-label');
            $li[0].style.setProperty('--mm-label-color', colorForIdentity(name, LABEL_PALETTE));
        });

        // Also style nested custom subfolders with label colors
        $list.find('ul li.mailbox').each(function () {
            var $sub = $(this);
            var subName = $sub.children('a').first().text().trim() || 'sublabel';
            $sub.addClass('mm-custom-label');
            $sub[0].style.setProperty('--mm-label-color', colorForIdentity(subName, LABEL_PALETTE));
        });

        // 3. Inject "Selengkapnya / Ciutkan" toggle row inside #mailboxlist (order 5)
        if (hasMoreFolders && !$list.children('li.mm-more-toggle-item').length) {
            var moreOpen = moreSelected || safeStorageGet('materialmail.more_folders_open', '0') === '1';
            $list.toggleClass('mm-show-more', moreOpen);

            var $moreRow = $('<li class="mm-more-toggle-item" role="presentation"></li>');
            var $moreBtn = $('<button type="button" class="mm-more-folders-btn"></button>')
                .attr('aria-expanded', moreOpen ? 'true' : 'false')
                .append($('<span class="mm-more-chevron" aria-hidden="true"></span>'))
                .append($('<span class="mm-more-text"></span>').text(
                    gettext(moreOpen ? 'mm_less_folders' : 'mm_more_folders', moreOpen ? 'Ciutkan' : 'Selengkapnya')
                ));

            $moreBtn.on('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                var nextOpen = !$list.hasClass('mm-show-more');
                $list.toggleClass('mm-show-more', nextOpen);
                safeStorageSet('materialmail.more_folders_open', nextOpen ? '1' : '0');
                $moreBtn.attr('aria-expanded', nextOpen ? 'true' : 'false');
                $moreBtn.find('.mm-more-text').text(
                    gettext(nextOpen ? 'mm_less_folders' : 'mm_more_folders', nextOpen ? 'Ciutkan' : 'Selengkapnya')
                );
            });

            $moreRow.append($moreBtn);
            $list.append($moreRow);


        }

        // 4. Inject Gmail "Label +" section header inside #mailboxlist (order 8)
        if (!$list.children('li.mm-labels-header-item').length) {
            var createLbl = gettext('mm_create_label', 'Buat label baru');
            var $lblHeader = $('<li class="mm-labels-header-item" role="presentation"></li>')
                .append($('<span class="mm-labels-title"></span>').text(gettext('mm_labels', 'Label')))
                .append(
                    $('<a href="./?_task=settings&_action=folders" class="mm-icon-btn mm-add-label-btn"></a>')
                        .attr({ title: createLbl, 'aria-label': createLbl })
                );
            $list.append($lblHeader);
        }

        // 5. Folder click resets virtual starred / inbox tab filter & closes reading pane in no_split
        $list.on('click', 'li.mailbox:not(.mm-virtual-starred) > a', function () {
            if (state.starredActive) {
                state.starredActive = false;
                $list.find('li.mm-virtual-starred').removeClass('selected');
                if (rcmail.gui_objects.search_filter && $(rcmail.gui_objects.search_filter).val() === 'FLAGGED') {
                    $(rcmail.gui_objects.search_filter).val('ALL');
                }
            }
            if ($('#mailsearchform').val() === 'has:attachment') {
                $('#mailsearchform').val('');
            }
            setActiveInboxTab('ALL', false);
            if (state.readingPane === 'no_split') {
                closeReadingView(false);
            }
            if (window.innerWidth < 1024) {
                toggleMobileDrawer(false);
            }
            window.setTimeout(updateInboxTabsVisibility, 60);
        });
    }

    function toggleStarredView() {
        var $filter = $('#searchfilter');
        var $starredLi = $('#mailboxlist li.mm-virtual-starred');
        if (!$filter.length) {
            return;
        }

        if (!state.starredActive) {
            state.previousFolder = rcmail.env.mailbox || 'INBOX';
            state.starredActive = true;
            $('#mailboxlist li.selected').removeClass('selected');
            $starredLi.addClass('selected');
            if (state.readingPane === 'no_split') {
                closeReadingView(false);
            }
            $filter.val('FLAGGED');
            $('#s_scope').val('all');
            rcmail.command('search');
            updateInboxTabsVisibility();
        } else {
            state.starredActive = false;
            $starredLi.removeClass('selected');
            $filter.val('ALL');
            $('#s_scope').val('base');
            rcmail.command('reset-search');
            var prevLi = rcmail.get_folder_li && rcmail.get_folder_li(state.previousFolder, '', true);
            if (prevLi) {
                $(prevLi).addClass('selected');
            }
            updateInboxTabsVisibility();
        }
    }

    /* ======================================================================
       8. Gmail Inbox Filter Tabs (Utama / Belum dibaca / Berbintang / Lampiran)
       ====================================================================== */

    function updateInboxTabsVisibility() {
        var $tabs = $('#mm-inbox-tabs');
        if (!$tabs.length) {
            return;
        }
        var mbox = String((rcmail.env && rcmail.env.mailbox) || 'INBOX').toUpperCase();
        var show = state.inboxTabs && !state.starredActive && mbox === 'INBOX';
        $tabs.toggleClass('d-none', !show);
    }

    function setActiveInboxTab(tabKey, runFilter) {
        state.activeInboxTab = tabKey;
        $('#mm-inbox-tabs .mm-inbox-tab').each(function () {
            var isAct = $(this).attr('data-mm-inbox-tab') === tabKey;
            $(this).toggleClass('active', isAct).attr('aria-selected', isAct ? 'true' : 'false');
        });

        if (!runFilter) {
            return;
        }

        var $filter = $('#searchfilter');
        var $searchInput = $('#mailsearchform');
        $('#s_scope').val('base');

        if (tabKey === 'ATTACHMENT') {
            if ($filter.length) {
                $filter.val('ALL');
            }
            if ($searchInput.length) {
                $searchInput.val('has:attachment');
                rcmail.command('search');
            }
            return;
        }

        if ($searchInput.length && $searchInput.val() === 'has:attachment') {
            $searchInput.val('');
        }

        if ($filter.length) {
            $filter.val(tabKey);
            if (tabKey === 'ALL' && (!$searchInput.length || !$searchInput.val())) {
                rcmail.command('reset-search');
            } else {
                rcmail.command('search');
            }
        }
    }

    function initInboxTabs() {
        var $tabs = $('#mm-inbox-tabs');
        if (!$tabs.length) {
            return;
        }
        updateInboxTabsVisibility();
        $tabs.on('click', '.mm-inbox-tab', function (e) {
            e.preventDefault();
            var tabKey = $(this).attr('data-mm-inbox-tab') || 'ALL';
            setActiveInboxTab(tabKey, true);
        });

        rcmail.addEventListener('responseafterlist', updateInboxTabsVisibility);
    }

    /* ======================================================================
       9. Message List, Compact Pagination, Hover Quick Actions, & Reading View
       ====================================================================== */

    function formatGmailDate(rawDate, timestampSec) {
        var d = null;
        var now = new Date();

        if (timestampSec && !isNaN(timestampSec)) {
            d = new Date(Number(timestampSec) * 1000);
        } else if (rawDate) {
            var txt = String(rawDate).trim();
            var todayMatch = txt.match(/^(?:today|hari ini)\s+(\d{1,2}[:.]\d{2}(?:\s*[ap]m)?)$/i);
            if (todayMatch) {
                return todayMatch[1];
            }
            var isoMatch = txt.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?/);
            if (isoMatch) {
                d = new Date(
                    parseInt(isoMatch[1], 10),
                    parseInt(isoMatch[2], 10) - 1,
                    parseInt(isoMatch[3], 10),
                    parseInt(isoMatch[4] || '0', 10),
                    parseInt(isoMatch[5] || '0', 10)
                );
            } else {
                var dmyMatch = txt.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
                if (dmyMatch) {
                    d = new Date(
                        parseInt(dmyMatch[3], 10),
                        parseInt(dmyMatch[2], 10) - 1,
                        parseInt(dmyMatch[1], 10),
                        parseInt(dmyMatch[4] || '0', 10),
                        parseInt(dmyMatch[5] || '0', 10)
                    );
                }
            }
        }

        if (!d || isNaN(d.getTime())) {
            return rawDate || '';
        }

        var pad2 = function (n) {
            return n < 10 ? '0' + n : String(n);
        };

        var isToday = d.getFullYear() === now.getFullYear()
            && d.getMonth() === now.getMonth()
            && d.getDate() === now.getDate();

        if (isToday) {
            var sep = ((rcmail.env && rcmail.env.locale) || '').indexOf('id') === 0 ? '.' : ':';
            return pad2(d.getHours()) + sep + pad2(d.getMinutes());
        }

        if (d.getFullYear() === now.getFullYear()) {
            try {
                var locale = ((rcmail.env && rcmail.env.locale) || 'en_US').replace('_', '-');
                var fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
                return fmt.format(d);
            } catch (e) {
                var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                return d.getDate() + ' ' + months[d.getMonth()];
            }
        }

        return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + pad2(d.getFullYear() % 100);
    }

    function updateCompactPagination() {
        var $el = $('.mm-pagenav-count');
        if (!$el.length || !rcmail.env) {
            return;
        }
        var total = parseInt(rcmail.env.messagecount || 0, 10);
        if (!total || total <= 0) {
            return;
        }
        var page = Math.max(1, parseInt(rcmail.env.current_page || 1, 10));
        var size = Math.max(1, parseInt(rcmail.env.pagesize || 50, 10));
        var from = (page - 1) * size + 1;
        var to = Math.min(total, page * size);

        var locale = ((rcmail.env && rcmail.env.locale) || 'en_US').replace('_', '-');
        var fmtNum = function (n) {
            try {
                return n.toLocaleString(locale);
            } catch (e) {
                return String(n);
            }
        };

        var tpl = gettext('mm_range_of_total', '');
        if (tpl) {
            $el.text(
                tpl.replace('$from', fmtNum(from))
                    .replace('$to', fmtNum(to))
                    .replace('$count', fmtNum(total))
            );
        }
    }

    function initMessageList() {
        var $table = $('#messagelist');
        if (!$table.length || !rcmail.message_list) {
            return;
        }

        $table.addClass('withselection');

        var $masterChk = $('#mm-select-all-chk');
        $masterChk.on('change', function (e) {
            state.selectionClickLock = true;
            if (this.checked) {
                rcmail.command('select-all', 'page', this, e);
            } else {
                rcmail.command('select-none', '', this, e);
            }
            window.setTimeout(function () {
                state.selectionClickLock = false;
            }, 50);
        });

        $table.on('mousedown click', 'td.selection, td.flags .flag, td.threads, .msgicon.status, .listing-hover-menu', function () {
            state.selectionClickLock = true;
            window.setTimeout(function () {
                state.selectionClickLock = false;
            }, 260);
        });

        $table[0].addEventListener('click', function (event) {
            var row = event.target.closest('tbody tr.message');
            var controls = 'td.selection, td.flags .flag, td.threads, .msgicon.status, .listing-hover-menu';
            if (!row || !row.uid || event.target.closest(controls) || event.ctrlKey || event.metaKey
                || event.shiftKey || event.altKey || state.readingPane !== 'no_split' || window.innerWidth < 1024) {
                return;
            }

            // The list widget stops propagation after selecting the row.
            window.setTimeout(function () { openReadingView(row.uid); }, 0);
        }, true);

        rcmail.message_list.addEventListener('keypress', function (list) {
            if (state.readingPane === 'no_split' && list.key_pressed === list.ENTER_KEY) {
                var uid = list.get_single_selection();
                if (uid) {
                    openReadingView(uid);
                }
            }
        });

        rcmail.message_list.addEventListener('select', function (list) {
            var sel = list.get_selection(false);
            var totalRows = Object.keys(list.rows || {}).length;

            if ($masterChk.length) {
                $masterChk.prop('checked', totalRows > 0 && sel.length === totalRows);
                $masterChk.prop('indeterminate', sel.length > 0 && sel.length < totalRows);
            }

            var hasSel = sel.length > 0;
            $('#mm-bulk-actions').toggleClass('hidden', !hasSel);
            $('.mm-archive-btn').toggleClass('disabled', !hasSel || !canArchiveCurrentFolder());

            if (state.readingPane === 'no_split' && !document.documentElement.classList.contains('mm-reading-open')) {
                if (state.selectionClickLock || sel.length !== 1) {
                    if (rcmail.preview_timer) {
                        clearTimeout(rcmail.preview_timer);
                        rcmail.preview_timer = null;
                    }
                }
            }
        });

        $('[data-mm-action="back-to-list"]').on('click', function (e) {
            if (state.readingPane === 'no_split' && window.innerWidth >= 768) {
                e.preventDefault();
                e.stopImmediatePropagation();
                closeReadingView(true);
                return false;
            }
        });

        $('.mm-archive-btn').on('click', function (e) {
            e.preventDefault();
            if ($(this).hasClass('disabled')) {
                return;
            }
            triggerArchive(null, e);
            if (state.readingPane === 'no_split' && document.documentElement.classList.contains('mm-reading-open')) {
                closeReadingView(true);
            }
        });

        rcmail.addEventListener('insertrow', function (evt) {
            if (!evt || !evt.row || !evt.row.obj) {
                return;
            }
            var $row = $(evt.row.obj);
            var msg = rcmail.env.messages && rcmail.env.messages[evt.uid];
            var ts = msg && msg.flags && msg.flags.mm_ts ? msg.flags.mm_ts : null;
            var $date = $row.find('td.subject span.date');
            if ($date.length) {
                var orig = $date.text();
                if (!$date.attr('title')) {
                    $date.attr('title', orig);
                }
                $date.text(formatGmailDate(orig, ts));
            }
        });

        rcmail.addEventListener('listupdate', function () {
            $masterChk.prop({ checked: false, indeterminate: false });
            $('#mm-bulk-actions').addClass('hidden');
            updateCompactPagination();
        });

        rcmail.addEventListener('responseafterlist', updateCompactPagination);
        rcmail.addEventListener('responseaftercheck-recent', updateCompactPagination);
        updateCompactPagination();

        if (state.readingPane === 'no_split' && rcmail.env.list_uid) {
            openReadingView(rcmail.env.list_uid);
        }
    }

    function openReadingView(uid) {
        var mbox = rcmail.get_message_mailbox ? rcmail.get_message_mailbox(uid) : rcmail.env.mailbox;
        if (mbox && mbox === rcmail.env.drafts_mailbox) {
            rcmail.open_compose_step({ _draft_uid: uid, _mbox: mbox });
            return;
        }
        document.documentElement.classList.add('mm-reading-open');
        $('.mm-archive-btn').toggleClass('disabled', !canArchiveCurrentFolder());
        if (rcmail.preview_timer) {
            clearTimeout(rcmail.preview_timer);
        }
        rcmail.show_message(uid, false, true);
    }

    function closeReadingView(clearSel) {
        document.documentElement.classList.remove('mm-reading-open');
        rcmail.show_contentframe(false);
        if (clearSel && rcmail.message_list) {
            rcmail.message_list.clear_selection();
            rcmail.message_list.focus();
        }
    }

    function initHoverQuickActions() {
        rcmail.addEventListener('skin-message-list-hover-menu-init', function (args) {
            var $menu = $(args.menu);
            if (!$menu.length) {
                return;
            }
            $menu.empty().addClass('mm-hover-actions');

            var lblArchive = gettext('mm_archive', 'Archive');
            var lblDelete = gettext('deletemessage', gettext('mm_delete', 'Delete'));
            var lblRead = gettext('markasread', gettext('mm_mark_read', 'Mark read'));
            var lblUnread = gettext('markasunread', gettext('mm_mark_unread', 'Mark unread'));
            var lblUndo = gettext('undeletemessage', 'Undo');

            var $btnArchive = $('<a class="button archive" href="#archive" role="button"></a>')
                .attr({ title: lblArchive, 'aria-label': lblArchive, 'data-mm-hover': 'archive' });
            var $btnDelete = $('<a class="button delete" href="#delete" role="button"></a>')
                .attr({ title: lblDelete, 'aria-label': lblDelete, 'data-mm-hover': 'delete' });
            var $btnUndo = $('<a class="button undo d-none" href="#undo" role="button"></a>')
                .attr({ title: lblUndo, 'aria-label': lblUndo, 'data-mm-hover': 'undelete' });
            var $btnRead = $('<a class="button read" href="#read" role="button"></a>')
                .attr({ title: lblRead, 'aria-label': lblRead, 'data-mm-hover': 'read' });
            var $btnUnread = $('<a class="button unread d-none" href="#unread" role="button"></a>')
                .attr({ title: lblUnread, 'aria-label': lblUnread, 'data-mm-hover': 'unread' });

            $menu.append($btnArchive, $btnDelete, $btnUndo, $btnRead, $btnUnread);

            $menu.off('click').on('click', 'a[data-mm-hover]', function (e) {
                e.preventDefault();
                e.stopPropagation();
                var action = $(this).attr('data-mm-hover');
                var uid = $menu.data('mm-uid');
                if (!uid) {
                    return;
                }
                if (action === 'archive') {
                    triggerArchive([uid], e);
                } else if (action === 'delete') {
                    rcmail.delete_messages(e, uid);
                } else {
                    rcmail.mark_message(action, uid);
                }
                $menu.css({ top: '-1000px' });
            });
        });

        rcmail.addEventListener('skin-message-list-hover-menu', function (args) {
            var $menu = $(args.menu);
            var record = args.record;
            if (!$menu.length || !record || !record.uid) {
                return;
            }
            $menu.data('mm-uid', record.uid);
            var message = rcmail.message_list && rcmail.message_list.rows[record.uid];
            if (!message) {
                return;
            }
            $menu.find('a.archive').toggleClass('d-none', !canArchiveCurrentFolder());
            $menu.find('a.read').toggleClass('d-none', !message.unread);
            $menu.find('a.unread').toggleClass('d-none', !!message.unread);
            $menu.find('a.delete').toggleClass('d-none', !!message.deleted);
            $menu.find('a.undo').toggleClass('d-none', !message.deleted);
        });
    }

    /* ======================================================================
       10. Message Conversation View & Gmail Inline Reply Card (Screenshot 3 & 5)
       ====================================================================== */

    function initMessageView() {
        var avatarEl = document.getElementById('mm-sender-avatar');
        if (!avatarEl) {
            return;
        }

        // Folder chip name
        var mbox = (rcmail.env && rcmail.env.mailbox) || 'INBOX';
        var $chip = $('#mm-msg-folder-chip');
        if ($chip.length) {
            $chip.text(String(mbox).toUpperCase() === 'INBOX' ? gettext('inbox', 'Kotak Masuk') : mbox);
        }

        var senderStr = (rcmail.env && rcmail.env.sender) || '';
        if (!senderStr) {
            var $fromLink = $('#message-header .header-summary .rcmContactAddress').first();
            senderStr = $fromLink.attr('title') || $fromLink.text() || '';
        }
        var email = extractEmail(senderStr);
        var initial = extractInitial(senderStr || email);
        avatarEl.textContent = initial;
        avatarEl.style.backgroundColor = colorForIdentity(email || initial, AVATAR_PALETTE);

        var $photo = $('#message-header img.contactphoto');
        if ($photo.length) {
            var checkPhoto = function () {
                var src = $photo.attr('src') || '';
                if (src && src.indexOf('contactpic.svg') === -1 && src.indexOf('data:image/gif') === -1) {
                    avatarEl.classList.add('d-none');
                    $photo.addClass('mm-has-photo');
                } else {
                    $photo.addClass('d-none');
                    avatarEl.classList.remove('d-none');
                }
            };
            $photo.on('load', checkPhoto);
            checkPhoto();
        }

        if (rcmail.env.action === 'show' || rcmail.env.action === 'preview') {
            $('.mm-archive-btn').toggleClass('disabled', !canArchiveCurrentFolder())
                .off('click.mmshow').on('click.mmshow', function (e) {
                    e.preventDefault();
                    if (!$(this).hasClass('disabled') && rcmail.env.uid) {
                        triggerArchive([rcmail.env.uid], e);
                    }
                });
        }

        var frame = document.getElementById('mm-inline-reply-frame');
        if (!frame || rcmail.env.compose_extwin) {
            return;
        }

        document.addEventListener('click', function (event) {
            var button = event.target.closest('[data-mm-inline-reply]');
            if (!button || button.classList.contains('disabled') || document.documentElement.classList.contains('mm-inline-reply-active') || window.top.innerWidth < 768
                || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || !rcmail.env.uid) {
                return;
            }

            event.preventDefault();
            event.stopImmediatePropagation();

            var mode = button.getAttribute('data-mm-inline-reply');
            var params = rcmail.params_from_uid(rcmail.env.uid, { _framed: 0 });
            var uid = params._uid;
            delete params._uid;
            if (mode === 'forward') {
                params._forward_uid = uid;
            } else {
                params._reply_uid = uid;
                if (mode === 'reply-all') {
                    params._all = 1;
                }
            }

            $('#mm-reply-pills-bar').addClass('hidden');
            $('#mm-inline-reply-wrap').removeClass('hidden')[0].scrollIntoView({ block: 'nearest' });
            document.documentElement.classList.add('mm-inline-reply-active');
            if (window.parent !== window) {
                window.parent.postMessage({ type: 'mm-reply-active', active: true }, window.location.origin);
            }
            frame.src = rcmail.url('mail/compose', params);
        }, true);

        window.addEventListener('message', function (event) {
            if (event.origin !== window.location.origin || event.source !== frame.contentWindow
                || !event.data || event.data.type !== 'mm-compose-closed') {
                return;
            }

            frame.src = 'about:blank';
            $('#mm-inline-reply-wrap').addClass('hidden');
            $('#mm-reply-pills-bar').removeClass('hidden');
            document.documentElement.classList.remove('mm-inline-reply-active');
            if (window.parent !== window) {
                window.parent.postMessage({ type: 'mm-reply-active', active: false }, window.location.origin);
            }
            if (event.data.message) {
                rcmail.display_message(event.data.message, 'confirmation');
            }
            $('#mm-reply-pills-bar [data-mm-inline-reply]').first().trigger('focus');
        });
    }

    function initFloatingComposeTrigger() {
        var $dock = $('#mm-compose-dock');
        if (!$dock.length) {
            return;
        }

        var trigger;
        var $window = $dock.find('.mm-dock-window');
        var $frame = $dock.find('iframe');
        var frame = $frame[0];

        document.addEventListener('click', function (event) {
            var button = event.target.closest('.mm-compose-btn, #taskmenu a.compose');
            if (!button || window.innerWidth < 1024 || event.shiftKey || event.ctrlKey || event.metaKey
                || event.altKey || rcmail.env.action === 'compose' || rcmail.env.compose_extwin) {
                return;
            }

            event.preventDefault();
            event.stopImmediatePropagation();

            if ($dock.hasClass('hidden')) {
                trigger = button;
                $dock.removeClass('hidden is-minimized is-expanded');
                $window.find('.mm-dock-title').text(gettext('mm_new_message', 'New message'));
                frame.src = rcmail.url('mail/compose', {});
                $window.find('.mm-dock-close').trigger('focus');
            } else {
                $dock.removeClass('is-minimized');
                $dock.find('.mm-dock-min').attr('aria-expanded', 'true');
                frame.focus();
            }
        }, true);

        function closeDock(message) {
            $dock.addClass('hidden').removeClass('is-minimized is-expanded');
            $frame.attr('src', 'about:blank');
            $dock.find('.mm-dock-min').attr('aria-expanded', 'true');
            $dock.find('.mm-dock-max').attr('aria-pressed', 'false');
            if (message) {
                rcmail.display_message(message, 'confirmation');
                if (rcmail.commands.checkmail) {
                    rcmail.command('checkmail');
                }
            }
            if (trigger) {
                trigger.focus();
            }
        }

        $dock.find('.mm-dock-min').on('click', function () {
            $dock.removeClass('is-expanded').toggleClass('is-minimized');
            $dock.find('.mm-dock-max').attr('aria-pressed', 'false');
            $(this).attr('aria-expanded', !$dock.hasClass('is-minimized'));
        });
        $dock.find('.mm-dock-max').on('click', function () {
            $dock.removeClass('is-minimized').toggleClass('is-expanded');
            $(this).attr('aria-pressed', $dock.hasClass('is-expanded'));
            $dock.find('.mm-dock-min').attr('aria-expanded', 'true');
        });
        $dock.find('.mm-dock-close').on('click', function () {
            var client = frame.contentWindow.rcmail;
            if (client && client.env.action === 'compose') {
                client.command('list');
            } else {
                closeDock();
            }
        });

        window.addEventListener('message', function (event) {
            if (event.origin !== window.location.origin || !event.data) {
                return;
            }
            var readingFrame = document.getElementById('messagecontframe');
            if (readingFrame && event.source === readingFrame.contentWindow && event.data.type === 'mm-reply-active') {
                document.documentElement.classList.toggle('mm-inline-reply-active', event.data.active === true);
            }
            if (event.source !== frame.contentWindow || $dock.hasClass('hidden')) {
                return;
            }
            if (event.data.type === 'mm-compose-closed') {
                closeDock(event.data.message);
            } else if (event.data.type === 'mm-compose-title') {
                $window.find('.mm-dock-title').text(event.data.title);
            }
        });

        $('#messagecontframe').on('load', function () {
            document.documentElement.classList.remove('mm-inline-reply-active');
        });
    }

    function initComposeView() {
        if (rcmail.env.task !== 'mail' || rcmail.env.action !== 'compose') {
            return;
        }

        var isEmbedModal = document.documentElement.classList.contains('mm-embed-modal');
        var isEmbedInline = document.documentElement.classList.contains('mm-embed-inline');

        // Back button on full-page compose
        $('#mm-compose-back').on('click', function (e) {
            e.preventDefault();
            rcmail.command('list', '', this, e);
        });

        if (isEmbedInline || isEmbedModal) {
            var notifyClosed = function (message) {
                window.parent.postMessage({ type: 'mm-compose-closed', message: message }, window.location.origin);
            };
            $('#mm-compose-popout-full').toggleClass('d-none', !isEmbedInline).on('click', function () {
                rcmail.command('extwin', '', null, null, true);
                if (rcmail.compose_skip_unsavedcheck) {
                    notifyClosed();
                }
            });

            // Close only after core accepts discard or the server confirms the send.
            var sentSuccessfully = rcmail.sent_successfully;
            rcmail.sent_successfully = function (type, message, folders, saveError) {
                sentSuccessfully.apply(this, arguments);
                if (!saveError) {
                    notifyClosed(message);
                }
            };
            rcmail.addEventListener('beforelist', function () {
                notifyClosed();
                return false;
            });
        }

        // Dynamic Compose Header Title synced with Subject
        var defaultTitle = gettext('mm_new_message', 'Pesan Baru');
        var syncSubjectTitle = function () {
            var subj = String($('#compose-subject').val() || '').trim() || defaultTitle;
            $('#mm-compose-title').text(subj);
            if (isEmbedModal && window.parent !== window) {
                window.parent.postMessage({ type: 'mm-compose-title', title: subj }, window.location.origin);
            }
        };
        $('#compose-subject').on('input change', syncSubjectTitle);
        syncSubjectTitle();

        // Hide inline Cc / Bcc triggers if those fields already have values (e.g. Reply-All)
        ['cc', 'bcc'].forEach(function (hdr) {
            var $row = $('#compose_' + hdr);
            if ($row.length && !$row.hasClass('hidden')) {
                $('[data-mm-show-header="' + hdr + '"]').addClass('d-none');
            }
        });

        // Collapsible right Options & Attachments sidebar + live attachment badge
        var setComposeOptsOpen = function (open) {
            document.documentElement.classList.toggle('mm-compose-opts-open', open);
            $('#mm-compose-options-top').toggleClass('is-active', open).attr('aria-expanded', open ? 'true' : 'false');
        };

        $(document).on('click', '[data-mm-toggle-compose-opts]', function (e) {
            e.preventDefault();
            var mode = $(this).attr('data-mm-toggle-compose-opts');
            if (mode === 'close') {
                setComposeOptsOpen(false);
            } else {
                setComposeOptsOpen(!document.documentElement.classList.contains('mm-compose-opts-open'));
            }
        });

        var $attList = $('#attachment-list');
        if ($attList.length && window.MutationObserver) {
            var prevCount = $attList.children('li').length;
            var updateAttBadge = function () {
                var count = $attList.children('li').length;
                $('#mm-attach-count-badge').text(String(count)).toggleClass('hidden', count === 0);
                if (count > prevCount) {
                    setComposeOptsOpen(true);
                }
                prevCount = count;
            };
            var obs = new window.MutationObserver(updateAttBadge);
            obs.observe($attList[0], { childList: true });
            updateAttBadge();
        }

        function htmlEditor(action) {
            var editor = rcmail.editor && rcmail.editor.editor;
            if (editor && editor.initialized) {
                action(editor);
            } else if (rcmail.editor && $('#editor-selector').length) {
                var onLoad = function (event) {
                    rcmail.removeEventListener('editor-load', onLoad);
                    action(event.ref.editor);
                };
                rcmail.addEventListener('editor-load', onLoad);
                if (!rcmail.editor.is_html()) {
                    rcmail.command('toggle-editor', { id: 'composebody', html: true });
                }
            }
        }

        function showFormatting(button) {
            $('#composebodycontainer').removeClass('mm-hide-formatbar');
            $(button).addClass('is-active').attr('aria-pressed', 'true');
        }

        $('#mm-format-toggle-btn').on('click', function () {
            var button = this;
            if (rcmail.editor && !rcmail.editor.is_html()) {
                htmlEditor(function () { showFormatting(button); });
                return;
            }
            var hidden = $('#composebodycontainer').toggleClass('mm-hide-formatbar').hasClass('mm-hide-formatbar');
            $(button).toggleClass('is-active', !hidden).attr('aria-pressed', !hidden);
        });

        $('#mm-insert-link-btn').on('click', function () {
            htmlEditor(function (editor) {
                editor.focus();
                editor.execCommand('mceLink');
            });
        });

        $('#mm-embed-image-btn').on('click', function () {
            $('#mm-inline-image-input').val('').trigger('click');
        });

        $('#mm-inline-image-input').on('change', function () {
            var images = Array.from(this.files).filter(function (file) {
                return /^image\/(png|jpeg|gif|webp)$/.test(file.type);
            });
            if (!images.length) {
                return;
            }

            htmlEditor(function (editor) {
                var bookmark = editor.selection.getBookmark();
                Promise.all(images.map(function (file) {
                    return new Promise(function (resolve) {
                        var reader = new FileReader();
                        reader.onload = function () {
                            var image = document.createElement('img');
                            image.src = reader.result;
                            image.alt = file.name;
                            resolve(image.outerHTML);
                        };
                        reader.onerror = function () { resolve(''); };
                        reader.readAsDataURL(file);
                    });
                })).then(function (markup) {
                    if (rcmail.editor.editor === editor) {
                        editor.focus();
                        editor.selection.moveToBookmark(bookmark);
                        editor.insertContent(markup.join(''));
                    }
                });
            });
        });

        var formatting = rcmail.editor && rcmail.editor.is_html();
        $('#mm-format-toggle-btn').toggleClass('is-active', !!formatting).attr('aria-pressed', !!formatting);
        if (!$('#editor-selector').length && !formatting) {
            $('#mm-format-toggle-btn, #mm-insert-link-btn, #mm-embed-image-btn').prop('disabled', true);
        }

        // Populate lightweight Emoji Picker
        var $emojiGrid = $('#mm-emoji-grid');
        if ($emojiGrid.length && !$emojiGrid.children().length) {
            EMOJI_LIST.forEach(function (em) {
                var $b = $('<a href="#emoji" class="mm-emoji-item active" role="button"></a>').text(em);
                $b.on('click', function (e) {
                    e.preventDefault();
                    var ed = rcmail.editor && rcmail.editor.editor;
                    if (ed) {
                        ed.focus();
                        ed.insertContent(em);
                    } else {
                        var ta = document.getElementById('composebody');
                        if (ta) {
                            var start = ta.selectionStart || 0;
                            var end = ta.selectionEnd || 0;
                            ta.value = ta.value.substring(0, start) + em + ta.value.substring(end);
                            ta.focus();
                            ta.selectionStart = ta.selectionEnd = start + em.length;
                        }
                    }
                    if ($('#mm-insert-emoji-btn').data('bs.popover')) {
                        $('#mm-insert-emoji-btn').popover('hide');
                    }
                });
                $emojiGrid.append($b);
            });
        }
    }

    function initSettingsPage() {
        if (rcmail.env.task !== 'settings' || rcmail.env.framed) {
            return;
        }

        // Scroll active horizontal tab into view
        var $activeTab = $('#settings-menu li.selected');
        if ($activeTab.length && $activeTab[0].scrollIntoView) {
            $activeTab[0].scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }

        if (window.innerWidth < 768) {
            return;
        }

        // Auto-select first Preference section ("Antarmuka pengguna") on desktop so watermark never appears
        if ((!rcmail.env.action || rcmail.env.action === 'preferences') && rcmail.sections_list) {
            window.setTimeout(function () {
                if (!rcmail.sections_list.get_single_selection()) {
                    rcmail.sections_list.select_first();
                }
            }, 30);
        }

        // Auto-select first Identity on desktop so boressoft/ident_switch & identity details open immediately
        if (rcmail.env.action === 'identities' && rcmail.identity_list) {
            window.setTimeout(function () {
                if (!rcmail.identity_list.get_single_selection()) {
                    rcmail.identity_list.select_first();
                }
            }, 30);
        }

        // Auto-select first Folder in Label manager on desktop if none selected
        if (rcmail.env.action === 'folders' && rcmail.subscription_list) {
            window.setTimeout(function () {
                if (rcmail.subscription_list.get_single_selection && !rcmail.subscription_list.get_single_selection()) {
                    var $firstFolder = $('#subscription-table li.mailbox').first();
                    if ($firstFolder.length) {
                        $firstFolder.children('a').first().trigger('click');
                    }
                }
            }, 60);
        }
    }

    /* ======================================================================
       14. Public Skin API & Bootstrap
       ====================================================================== */

    window.MaterialMailSkin = {
        applyPreferences: applyPreferences,
        openMessage: function (mbox, uid) {
            var currentMbox = rcmail.env.mailbox || 'INBOX';
            if (rcmail.env.task !== 'mail' || (rcmail.env.action && rcmail.env.action !== 'list')) {
                window.location.href = rcmail.url('mail/index', { _mbox: mbox, _uid: uid });
                return;
            }
            if (mbox && mbox !== currentMbox) {
                rcmail.env.list_uid = uid;
                rcmail.select_folder(mbox, '', true);
                rcmail.list_mailbox(mbox, 1);
                var onListReady = function () {
                    rcmail.removeEventListener('responseafterlist', onListReady);
                    if (rcmail.message_list && rcmail.message_list.rows[uid]) {
                        rcmail.message_list.select_row(uid);
                    }
                    openReadingView(uid);
                };
                rcmail.addEventListener('responseafterlist', onListReady);
            } else {
                if (rcmail.message_list && rcmail.message_list.rows[uid]) {
                    rcmail.message_list.select_row(uid);
                }
                openReadingView(uid);
            }
        }
    };

    function registerComposeIcons(editor) {
        var paths = {
            undo: 'M9 5 4 10l5 5m-5-5h10a6 6 0 0 1 6 6v2',
            redo: 'm15 5 5 5-5 5m5-5H10a6 6 0 0 0-6 6v2',
            bold: 'M8 12h4c5 0 5-7 0-7H8v14h5c5 0 5-7 0-7H8',
            italic: 'M11 5h7M6 19h7m-1 0 3-14',
            underline: 'M6 4v7a6 6 0 0 0 12 0V4M5 21h14',
            'text-color': 'm6 15 6-12 6 12m-10-4h8M4 21h16',
            'align-left': 'M4 5h16M4 10h10M4 15h16M4 20h10',
            'align-center': 'M4 5h16M7 10h10M4 15h16M7 20h10',
            'align-right': 'M4 5h16m-10 5h10M4 15h16m-10 5h10',
            'unordered-list': 'M10 5h10m-10 7h10m-10 7h10M4 5h.01M4 12h.01M4 19h.01',
            'ordered-list': 'M10 5h10m-10 7h10m-10 7h10M4 4l1-1v4M3.5 11c1-1.5 3-1 2.5.5-.3.8-2 1.3-2 2.5h2M3.8 17.5h2.1L4.4 19c2-.4 2.4 2.5-.4 2',
            indent: 'M4 5h16M12 10h8m-8 4h8M4 19h16M4 9l4 3-4 3',
            outdent: 'M4 5h16M12 10h8m-8 4h8M4 19h16m4-10-4 3 4 3',
            quote: 'M10 6C6 7 4 10 4 13v4h6v-5H6m14-6c-4 1-6 4-6 7v4h6v-5h-4',
            'remove-formatting': 'M4 5h14m-7 0-3 12m-4 2h8m3-4 5 5m0-5-5 5',
            'chevron-down': 'm6 9 6 6 6-6',
            'more-drawer': 'M5 12h.01M12 12h.01M19 12h.01',
            close: 'M6 6l12 12M18 6 6 18',
            link: 'm9 15 6-6m-2-2 2-2a4.2 4.2 0 0 1 6 6l-3 3a4 4 0 0 1-4.9.7m-2 2-2 2a4.2 4.2 0 0 1-6-6l3-3a4 4 0 0 1 4.9-.7'
        };

        Object.keys(paths).forEach(function (name) {
            editor.ui.registry.addIcon(name, '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"'
                + ' viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"'
                + ' stroke-linecap="round" stroke-linejoin="round"><path fill="none" d="' + paths[name] + '"/></svg>');
        });
    }

    rcmail.addEventListener('editor-init', function (event) {
        if (event.id !== 'composebody') {
            return;
        }

        var config = event.config;
        var previousSetup = config.setup_callback;
        config.setup_callback = function (editor) {
            if (previousSetup) {
                previousSetup(editor);
            }
            registerComposeIcons(editor);
            editor.on('init', function () {
                editor.getDoc().documentElement.classList.toggle(
                    'dark-mode', document.documentElement.classList.contains('dark-mode')
                );
            });
        };
        config.menubar = false;
        config.statusbar = false;
        config.toolbar_location = 'bottom';
        config.toolbar_mode = 'sliding';
        config.plugins = config.plugins.replace(/\bautoresize\b/g, '').trim();
        config.toolbar = config.toolbar.indexOf('plaintext') === -1 ? '' : 'plaintext | ';
        config.toolbar += 'undo redo | fontselect fontsizeselect | bold italic underline forecolor | '
            + 'alignleft aligncenter alignright | bullist numlist outdent indent | blockquote removeformat';
        config.min_height = 125;
        config.resize = false;
        config.content_style = (config.content_style || '')
            + 'html { height: 100%; } body.mce-content-body { margin: 0; min-height: 100%;'
            + ' padding: 12px 16px; box-sizing: border-box;'
            + ' color: #1f1f1f; background: #fff; caret-color: currentColor; overflow-wrap: anywhere; }'
            + 'html.dark-mode body.mce-content-body { color: #e3e3e3; background: #2d2e30; }'
            + '@media (pointer: coarse) { body.mce-content-body { font-size: max(16px, 1em); } }'
            + 'img { max-width: 100%; height: auto; }';
    });

    bindDeclarativeActions();
    initHoverQuickActions();

    rcmail.addEventListener('init', function () {
        applyPreferences();
        initUserAvatars();
        initAccountSwitcher();
        initTopbar();
        initQuickSettings();
        initFolderList();
        initInboxTabs();
        initMessageList();
        initMessageView();
        initFloatingComposeTrigger();
        initComposeView();
        initSettingsPage();
    });

})(window, document, window.jQuery);
