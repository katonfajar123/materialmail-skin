/**
 * MaterialMail Skin - Interactive UI Controller
 *
 * Works standalone (without plugins) and integrates seamlessly with materialmail_ui
 * when active. Zero inline scripts/handlers (CSP compliant).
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

    var state = {
        sidebarCollapsed: document.documentElement.classList.contains('mm-sidebar-collapsed'),
        density: 'default',
        readingPane: 'no_split',
        selectionClickLock: false,
        starredActive: false,
        previousFolder: 'INBOX'
    };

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
            // Ignore quota/privacy errors
        }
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

    /**
     * Apply visual preferences (from plugin env if present, otherwise localStorage)
     */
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
    }

    function setSidebarCollapsed(collapsed, persist) {
        state.sidebarCollapsed = !!collapsed;
        var root = document.documentElement;
        root.classList.toggle('mm-sidebar-collapsed', state.sidebarCollapsed);

        var btn = document.getElementById('mm-sidebar-toggle');
        if (btn) {
            btn.setAttribute('aria-expanded', state.sidebarCollapsed ? 'false' : 'true');
            var labelKey = state.sidebarCollapsed ? 'mm_expand_sidebar' : 'mm_collapse_sidebar';
            var labelText = rcmail.gettext(labelKey);
            if (labelText && labelText !== '[' + labelKey + ']') {
                btn.setAttribute('aria-label', labelText);
                btn.setAttribute('title', labelText);
            }
        }

        safeStorageSet('materialmail.sidebar_collapsed', state.sidebarCollapsed ? '1' : '0');

        if (persist && rcmail.env && rcmail.env.materialmail_plugin_active) {
            rcmail.http_post('plugin.materialmail_save_pref', {
                _pref: 'sidebar_collapsed',
                _val: state.sidebarCollapsed ? 1 : 0
            });
        }
    }

    /**
     * Render user initial avatars in topbar and account popup
     */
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
    }

    /**
     * Bind CSP-safe delegated actions replacing inline onclick handlers
     */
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
            if (window.UI && typeof window.UI.header_reset === 'function') {
                window.UI.header_reset($(this).attr('data-mm-header-reset'));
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

    /**
     * Topbar hamburger, dark-mode sync, and mobile drawer handling
     */
    function initTopbar() {
        var $toggle = $('#mm-sidebar-toggle');
        if ($toggle.length) {
            $toggle.on('click', function (e) {
                e.preventDefault();
                if (window.innerWidth < 1024) {
                    toggleMobileDrawer();
                } else {
                    setSidebarCollapsed(!state.sidebarCollapsed, true);
                }
            });
        }

        // Sync topbar and user-menu dark mode buttons with Elastic's #taskmenu a.theme
        var syncThemeState = function () {
            var isDark = document.documentElement.classList.contains('dark-mode');
            var label = rcmail.gettext(isDark ? 'lightmode' : 'darkmode');
            $('#mm-theme-btn')
                .toggleClass('is-dark', isDark)
                .attr({ 'aria-label': label, title: label });
            $('#mm-menu-theme-toggle')
                .toggleClass('light', isDark)
                .toggleClass('dark', !isDark)
                .find('.inner').text(label);
        };

        $('#mm-theme-btn, #mm-menu-theme-toggle').on('click', function (e) {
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

        // Dock Contacts searchbar into topbar on addressbook task
        if (rcmail.env.task === 'addressbook' && !rcmail.env.action) {
            var $abookSearch = $('#layout-list > .searchbar');
            var $abookMenu = $('#layout-list > #searchmenu');
            var $target = $('#mm-topbar-search');
            if ($abookSearch.length && $target.length) {
                $abookSearch.addClass('mm-searchbar').appendTo($target);
                if ($abookMenu.length) {
                    $abookMenu.addClass('mm-search-dropdown').appendTo($target);
                    $('<span class="mm-search-anchor" aria-hidden="true"></span>').appendTo($target);
                }
            }
        }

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
        var isMailOrContacts = $('#layout-sidebar').length > 0 && !$('#layout-sidebar').hasClass('sidebar-right');
        var open = typeof forceOpen === 'boolean' ? forceOpen : !root.classList.contains('mm-drawer-open');

        if (!isMailOrContacts) {
            // Fall back to #layout-menu drawer on settings/compose
            var $menuBtn = $('a.task-menu-button').first();
            if ($menuBtn.length) {
                $menuBtn.trigger('click');
            }
            return;
        }

        root.classList.toggle('mm-drawer-open', open);
        $('#mm-drawer-backdrop').remove();
        if (open) {
            $('<div id="mm-drawer-backdrop" class="mm-drawer-backdrop"></div>')
                .on('click', function () {
                    toggleMobileDrawer(false);
                })
                .appendTo(document.body);
        }
    }

    /**
     * Resolve configured or discovered Archive folder
     */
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

    /**
     * Customize folder list: Starred virtual filter + custom folder color dots ("Labels")
     */
    function initFolderList() {
        var $list = $('#mailboxlist');
        if (!$list.length) {
            return;
        }

        // Inject virtual "Starred / Berbintang" item right after INBOX if not present
        var $inbox = $list.children('li.inbox').first();
        if ($inbox.length && !$list.find('li.mm-virtual-starred').length) {
            var starredLabel = rcmail.gettext('mm_starred');
            if (!starredLabel || starredLabel === '[mm_starred]') {
                starredLabel = 'Starred';
            }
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

        // Assign deterministic label color dots to custom (non-special) folders
        var specialClasses = ['inbox', 'starred', 'sent', 'drafts', 'junk', 'trash', 'archive', 'ns-shared', 'ns-other'];
        var archFolder = getArchiveFolder();
        if (archFolder) {
            var archLi = rcmail.get_folder_li && rcmail.get_folder_li(archFolder, '', true);
            if (archLi) {
                $(archLi).addClass('archive');
            }
        }

        $list.find('li.mailbox').each(function () {
            var $li = $(this);
            var isSpecial = false;
            for (var i = 0; i < specialClasses.length; i++) {
                if ($li.hasClass(specialClasses[i])) {
                    isSpecial = true;
                    break;
                }
            }
            if (!isSpecial) {
                var name = $li.children('a').first().text().trim() || $li.attr('id') || 'label';
                $li.addClass('mm-custom-label');
                $li[0].style.setProperty('--mm-label-color', colorForIdentity(name, LABEL_PALETTE));
            }
        });

        // When selecting any real folder, clear virtual starred active state & close mobile drawer
        $list.on('click', 'li.mailbox:not(.mm-virtual-starred) > a', function () {
            if (state.starredActive) {
                state.starredActive = false;
                $list.find('li.mm-virtual-starred').removeClass('selected');
                if (rcmail.gui_objects.search_filter && $(rcmail.gui_objects.search_filter).val() === 'FLAGGED') {
                    $(rcmail.gui_objects.search_filter).val('ALL');
                }
            }
            if (state.readingPane === 'no_split') {
                closeReadingView(false);
            }
            if (window.innerWidth < 1024) {
                toggleMobileDrawer(false);
            }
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
        }
    }

    /**
     * Format date string Gmail-style:
     * - Today -> HH:mm
     * - Current year -> "27 Nov"
     * - Older -> dd/mm/yy
     */
    function formatGmailDate(rawDate, timestampSec) {
        var d = null;
        var now = new Date();

        if (timestampSec && !isNaN(timestampSec)) {
            d = new Date(Number(timestampSec) * 1000);
        } else if (rawDate) {
            var txt = String(rawDate).trim();
            // Handle Roundcube pretty dates like "Today 08:45" / "Hari ini 08:45"
            var todayMatch = txt.match(/^(?:today|hari ini)\s+(\d{1,2}:\d{2}(?:\s*[ap]m)?)$/i);
            if (todayMatch) {
                return todayMatch[1];
            }
            // Handle ISO-like "YYYY-MM-DD HH:MM" or "DD/MM/YYYY HH:MM" or "DD-MM-YYYY HH:MM"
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
            return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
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

    /**
     * Update compact Gmail-style pagination text ("1–50 dari 1.234")
     */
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

        var tpl = rcmail.gettext('mm_range_of_total');
        if (tpl && tpl !== '[mm_range_of_total]') {
            $el.text(
                tpl.replace('$from', fmtNum(from))
                    .replace('$to', fmtNum(to))
                    .replace('$count', fmtNum(total))
            );
        }
    }

    /**
     * Customize message list: selection checkboxes, quick hover actions, reading pane no_split
     */
    function initMessageList() {
        var $table = $('#messagelist');
        if (!$table.length || !rcmail.message_list) {
            return;
        }

        // Always keep checkboxes visible on desktop Gmail list
        $table.addClass('withselection');

        // Master select-all checkbox in list toolbar
        var $masterChk = $('#mm-select-all-chk');
        $masterChk.on('change', function (e) {
            state.selectionClickLock = true;
            if (this.checked) {
                rcmail.command('select-all', 'page', this, e);
            } else {
                rcmail.command('select-none', '', this, e);
            }
            setTimeout(function () {
                state.selectionClickLock = false;
            }, 50);
        });

        // Track clicks on row selection checkbox vs row content for no_split reading pane
        $table.on('mousedown click', 'td.selection, td.flags .flag, td.threads, .msgicon.status, .listing-hover-menu', function () {
            state.selectionClickLock = true;
            setTimeout(function () {
                state.selectionClickLock = false;
            }, 260);
        });

        $table.on('click', 'tbody tr.message', function (e) {
            if ($(e.target).closest('td.selection, td.flags .flag, td.threads, .msgicon.status, .listing-hover-menu').length) {
                return;
            }
            if (e.ctrlKey || e.metaKey || e.shiftKey) {
                state.selectionClickLock = true;
                return;
            }
            if (state.readingPane === 'no_split' && this.uid) {
                openReadingView(this.uid);
            }
        });

        // Keyboard Enter on message row in no_split opens reading view
        rcmail.message_list.addEventListener('keypress', function (list) {
            if (state.readingPane === 'no_split' && list.key_pressed === list.ENTER_KEY) {
                var uid = list.get_single_selection();
                if (uid) {
                    openReadingView(uid);
                }
            }
        });

        // Sync master checkbox & contextual bulk toolbar on selection change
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

            // In no_split mode, prevent checkbox selection from silently loading preview iframe
            if (state.readingPane === 'no_split' && !document.documentElement.classList.contains('mm-reading-open')) {
                if (state.selectionClickLock || sel.length !== 1) {
                    if (rcmail.preview_timer) {
                        clearTimeout(rcmail.preview_timer);
                        rcmail.preview_timer = null;
                    }
                }
            }
        });

        // Back-to-list button in preview toolbar
        $('[data-mm-action="back-to-list"]').on('click', function (e) {
            if (state.readingPane === 'no_split' && window.innerWidth >= 768) {
                e.preventDefault();
                e.stopImmediatePropagation();
                closeReadingView(true);
                return false;
            }
        });

        // Bulk & toolbar archive buttons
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

        // Format each inserted row's date & star aria attributes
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

        // If URL requested a specific list_uid on load in no_split mode, open it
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

    /**
     * Customize Elastic's hover quick-action bar on message rows:
     * Archive, Delete, Mark read/unread (no Snooze)
     */
    function initHoverQuickActions() {
        rcmail.addEventListener('skin-message-list-hover-menu-init', function (args) {
            var $menu = $(args.menu);
            if (!$menu.length) {
                return;
            }
            $menu.empty().addClass('mm-hover-actions');

            var lblArchive = rcmail.gettext('mm_archive');
            var lblDelete = rcmail.gettext('deletemessage') || rcmail.gettext('mm_delete');
            var lblRead = rcmail.gettext('markasread') || rcmail.gettext('mm_mark_read');
            var lblUnread = rcmail.gettext('markasunread') || rcmail.gettext('mm_mark_unread');
            var lblUndo = rcmail.gettext('undeletemessage') || 'Undo';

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

    /**
     * Initialize colored initial avatar in message preview / conversation view
     */
    function initMessageSenderAvatar() {
        var avatarEl = document.getElementById('mm-sender-avatar');
        if (!avatarEl) {
            return;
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

        // If contactphoto has an actual uploaded photo (not contactpic.svg placeholder), show photo over initial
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

        // Archive button in standalone message view
        if (rcmail.env.action === 'show' || rcmail.env.action === 'preview') {
            $('.mm-archive-btn').toggleClass('disabled', !canArchiveCurrentFolder())
                .off('click.mmshow').on('click.mmshow', function (e) {
                    e.preventDefault();
                    if (!$(this).hasClass('disabled') && rcmail.env.uid) {
                        triggerArchive([rcmail.env.uid], e);
                    }
                });
        }
    }

    // Expose safe API for materialmail_ui plugin (notifications, toast "Lihat" click, live prefs)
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

    // Bind early DOM handlers
    bindDeclarativeActions();
    initHoverQuickActions();

    rcmail.addEventListener('init', function () {
        applyPreferences();
        initUserAvatars();
        initTopbar();
        initFolderList();
        initMessageList();
        initMessageSenderAvatar();
    });

})(window, document, window.jQuery);
