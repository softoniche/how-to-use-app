/* ───────────────────────────────────────────────────────────────────────────
   InvisChat — how the app works
   A small stack of screens, built from content.js and translated by i18n.js.

   On a fresh install it opens on a short story: a few pages, one thing the
   app does on each, a button that carries the user through them and then into
   the app. From Settings it opens on one page to scroll. Either way every
   answer is one tap away, and the way back is always the same.

   It answers at more than one address. `/` is the whole guide; a folder of
   its own — `/connect-account/` — is one screen of it, standing alone, for a
   link that should open there and nowhere else. Such a page says which screen
   it is in `window.GUIDE_SCREEN`, and has nothing behind it: leaving it leaves
   the page rather than falling back to the start.

   Query parameters
     lang=en|tr|de|id|es|pt|ar|fr|ms|af|hi   what language to read it in
     full=1|0        1 (default) shows everything, 0 only connecting
     platform=android|ios    which recordings to show; read off the browser
                             when the app does not say
     screen=<id>     open on another screen, with the start behind it
     mode=guide|onboarding   onboarding opens on the story, cannot be
                             skipped, and ends on "Get started"
     theme=light|dark        defaults to the device setting

   Inside the app it also talks to Flutter: it reports where the user is over
   the `AppBridge` channel, and Flutter drives it through `window.Guide`.
   Opened in a plain browser, both simply do nothing.
   ─────────────────────────────────────────────────────────────────────────── */

(function () {
  'use strict';

  var I18N = window.GUIDE_I18N || {};
  var CONTENT = window.GUIDE_CONTENT || { screens: {} };
  var ICONS = window.GUIDE_ICONS || {};
  var APP_NAME = window.GUIDE_APP_NAME || 'InvisChat';

  var RTL_LANGUAGES = ['ar'];
  var FALLBACK_LANG = 'en';
  /** How long a screen takes to slide. Kept in step with style.css. */
  var TRANSITION = 340;

  // ── Parameters ──────────────────────────────────────────────────────────

  var params = new URLSearchParams(window.location.search);

  function flag(name, fallback) {
    var raw = params.get(name);
    if (raw === null) return fallback;
    return raw !== '0' && raw !== 'false' && raw !== 'no';
  }

  var lang = pickLanguage(params.get('lang'));
  var isRtl = RTL_LANGUAGES.indexOf(lang) !== -1;
  var isOnboarding = (params.get('mode') || 'guide') === 'onboarding';
  var showAll = flag('full', true);
  var platform = pickPlatform(params.get('platform'));

  function pickLanguage(requested) {
    var known = Object.keys(I18N.guide_title || {});
    var wanted = [requested, navigator.language, (navigator.languages || [])[0]];
    for (var i = 0; i < wanted.length; i++) {
      if (!wanted[i]) continue;
      var code = String(wanted[i]).toLowerCase().split(/[-_]/)[0];
      if (known.indexOf(code) !== -1) return code;
    }
    return FALLBACK_LANG;
  }

  /**
   * Which phone this is being read on: it decides which recording is shown,
   * and can hide a block or an option that only applies to one of them.
   *
   * The app says so in the URL. It has not always done, and phones keep old
   * versions for a long time, so the browser's own word is the fallback — and
   * a desktop browser, which is neither, previews the Android guide.
   */
  function pickPlatform(requested) {
    var wanted = String(requested || '').toLowerCase();
    if (wanted === 'ios' || wanted === 'android') return wanted;

    var agent = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/i.test(agent)) return 'ios';
    // An iPad calls itself a Mac; a Mac with a touch screen is an iPad.
    if (/Macintosh/i.test(agent) && navigator.maxTouchPoints > 1) return 'ios';
    if (/Android/i.test(agent)) return 'android';
    return 'android';
  }

  /**
   * The translation for a string id, falling back to English. `{app}` is the
   * app's name; any other `{name}` is filled in from `vars`.
   */
  function t(id, vars) {
    var entry = I18N[id];
    if (!entry) return '';
    var value = entry[lang] || entry[FALLBACK_LANG] || '';
    return value.replace(/\{(\w+)\}/g, function (match, key) {
      if (key === 'app') return APP_NAME;
      return vars && key in vars ? String(vars[key]) : match;
    });
  }

  /** A translation, ready to be put into markup. */
  function text(id, vars) {
    return escapeHtml(t(id, vars));
  }

  function icon(name, extraClass) {
    var body = ICONS[name] || '';
    return '<svg class="icon ' + (extraClass || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function remove(node) {
    if (node && node.parentNode) node.parentNode.removeChild(node);
  }

  function each(list, fn) {
    Array.prototype.forEach.call(list, fn);
  }

  // ── The bridge to the app ───────────────────────────────────────────────

  var Bridge = {
    // Looked up on every call rather than captured once: the app installs the
    // channel before the page runs, but a late one still works.
    get available() {
      return !!(window.AppBridge && typeof window.AppBridge.postMessage === 'function');
    },
    post: function (message) {
      if (!this.available) return;
      try {
        window.AppBridge.postMessage(JSON.stringify(message));
      } catch (e) {
        /* the app is gone — nothing to do */
      }
    },
  };

  // ── Which screens exist ─────────────────────────────────────────────────

  var screens = CONTENT.screens || {};

  /** Whether a screen, block, page or item belongs in this build and on this phone. */
  function applies(thing) {
    if (thing.full && !showAll) return false;
    if (thing.lite && showAll) return false;
    return !thing.platform || thing.platform === platform;
  }

  /** The items of a block, minus what this build and this phone do not show. */
  function visible(items) {
    return (items || []).filter(applies);
  }

  /** A screen, or nothing when this build of the app does not include it. */
  function screenDef(id) {
    var def = screens[id];
    return def && applies(def) ? def : null;
  }

  /** A video or picture path, with {platform} filled in for the phone reading it. */
  function forPlatform(path) {
    return path ? String(path).split('{platform}').join(platform) : '';
  }

  var total = Object.keys(screens).filter(function (id) {
    return !!screenDef(id);
  }).length;

  /**
   * The one screen this page is, when it is a page of its own — the id the
   * HTML declares in `window.GUIDE_SCREEN`. Null on the guide itself, and null
   * again when this build of the app does not include that screen, which
   * leaves the whole guide rather than an empty page.
   */
  var ownScreen = (function () {
    var id = window.GUIDE_SCREEN;
    return typeof id === 'string' && screenDef(id) ? id : null;
  })();

  /** Where the guide starts: the story on a fresh install, the one page from Settings. */
  var HOME = (isOnboarding && screenDef(CONTENT.onboarding) && CONTENT.onboarding) || CONTENT.home || 'home';

  /** Where the deck starts: this page's own screen, or the start of the guide. */
  var firstScreen = ownScreen || HOME;

  // ── Theme ───────────────────────────────────────────────────────────────

  function applyTheme(theme) {
    var dark = theme === 'dark' || (theme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    // The ground can differ by theme; the app is told once the page is up.
    if (app) postBars();
  }

  var themeParam = params.get('theme');
  applyTheme(themeParam);
  if (!themeParam && window.matchMedia) {
    var query = window.matchMedia('(prefers-color-scheme: dark)');
    var onChange = function () { applyTheme(null); };
    if (query.addEventListener) query.addEventListener('change', onChange);
    else if (query.addListener) query.addListener(onChange);
  }

  // ── The videos ──────────────────────────────────────────────────────────

  // Whether a recording is really there. Asked once, in the background, so a
  // guide whose videos have not been uploaded yet shows no button that does
  // nothing — and so the button is already decided by the time it is reached.
  var videos = {};

  function findVideos() {
    Object.keys(screens).forEach(function (id) {
      (screens[id].blocks || []).forEach(function (block) {
        if (block.type !== 'video' || !applies(block)) return;
        var src = forPlatform(block.src);
        if (!src || src in videos) return;
        videos[src] = undefined;
        probe(src, function (found) {
          videos[src] = found;
          // A screen already on the page catches up with the answer.
          each(document.querySelectorAll('.video'), function (card) {
            if (card.getAttribute('data-src') !== src) return;
            if (found) card.hidden = false;
            else remove(card);
          });
        });
      });
    });
  }

  function probe(src, done) {
    // Opened from a file:// path there is nothing to ask, so trust the content.
    if (window.location.protocol === 'file:' || typeof window.fetch !== 'function') {
      done(true);
      return;
    }
    window
      .fetch(src, { method: 'HEAD' })
      .then(function (response) { done(!!response.ok); })
      .catch(function () { done(false); });
  }

  /** Swaps the button for the player and starts it. */
  function playVideo(button) {
    var card = button.parentNode;
    var src = card.getAttribute('data-src');

    var video = document.createElement('video');
    video.src = src;
    video.controls = true;
    video.preload = 'auto';
    // Attributes as well as properties: older WebViews only read these.
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.addEventListener('error', function () {
      card.innerHTML = '<p class="video__error">' + text('video_error') + '</p>';
    });

    var frame = document.createElement('div');
    frame.className = 'video__player';
    frame.appendChild(video);
    card.innerHTML = '';
    card.appendChild(frame);

    var started = video.play();
    if (started && started.catch) started.catch(function () { /* the controls are there */ });
  }

  // ── The scenes: what the app does, as a moment from a chat ──────────────

  // Each one is a moment the user already knows from WhatsApp — a message
  // deleted, a photo that opens once, a status, blue ticks — and then what the
  // app does about it. They are drawn here rather than shipped as screenshots:
  // they read in the user's own language and cost nothing to download.
  //
  // A scene plays in beats. Every part marked `data-on="n"` switches on at
  // beat n (app.js adds `is-on`; style.css says what that looks like), and the
  // scene goes round again after its last beat.

  /** A translation with its *starred* words painted in the accent colour. */
  function title(id) {
    return text(id).replace(/\*([^*]+)\*/g, '<span class="hl">$1</span>');
  }

  /** Two labels in the same place: `a` until beat `on`, then `b`. */
  function swap(a, b, on, extraClass) {
    return (
      '<span class="swap ' + (extraClass || '') + '">' +
      '<span class="swap__b" data-on="' + on + '">' + b + '</span>' +
      '<span class="swap__a">' + a + '</span>' +
      '</span>'
    );
  }

  /**
   * Someone's picture: their photo when assets/img/onboarding/people/ has one
   * (`face` is its file name), else their initial on a tinted circle.
   */
  function avatar(name, tone, face, extraClass) {
    if (face) {
      return '<img class="avatar avatar--photo ' + (extraClass || '') + '" src="assets/img/onboarding/people/' + face + '.jpg" alt="" decoding="async">';
    }
    return '<span class="avatar avatar--' + tone + ' ' + (extraClass || '') + '">' + name.charAt(0) + '</span>';
  }

  function chatHead(name, tone, face) {
    return (
      '<span class="chat__head">' +
      avatar(name, tone, face) +
      '<span class="chat__who"><b>' + name + '</b><small>' + text('ob_online') + '</small></span>' +
      '</span>'
    );
  }

  /** The switch that turns Ghost mode on at beat `on`. */
  function ghostRow(on) {
    return (
      '<span class="ghost" data-on="' + on + '">' +
      '<span class="ghost__icon">' + icon('ghost') + '</span>' +
      '<span class="ghost__text"><b>' + text('toolbar_ghost_title') + '</b>' + swap(text('ob_off'), text('ob_on'), on) + '</span>' +
      '<span class="switch" data-on="' + on + '"><i></i></span>' +
      '</span>'
    );
  }

  /** A status's progress bars and who posted it, over the photo. */
  function statusTop(name, face, chip) {
    return (
      '<span class="status__bars"><i></i><i><b></b></i><i></i></span>' +
      '<span class="status__top">' + avatar(name, 'secondary', face) + '<b>' + name + '</b>' + (chip || '') + '</span>'
    );
  }

  function arrowDown(on) {
    return '<span class="scene__arrow reveal" data-on="' + on + '">' + icon('arrow-down') + '</span>';
  }

  function photo(src, extraClass) {
    return '<img class="' + extraClass + '" src="' + src + '" alt="" decoding="async" fetchpriority="low">';
  }

  // ── The first-launch boards ─────────────────────────────────────────────
  //
  // The story's four scenes are drawn like a store screenshot: phones on a
  // fixed board 360 wide, each part placed with `at()`, and the whole board
  // scaled by fitBoards() to the room its page has — so a small phone and a
  // tablet see the same picture. Places are measured from the start of the
  // line (`inset-inline-start`) and tilts flip with --dir, so in Arabic the
  // picture is mirrored with the words.
  var BOARD_W = 360;
  // How much of the board must show; below it the phones may run on under
  // the button, the way a store screenshot crops them.
  var BOARD_H = 430;
  var ONBOARDING_IMG = 'assets/img/onboarding/';
  var BOARD_SCENES = ['accounts', 'recovered', 'unseen', 'ghost_mode'];

  /** Where a part sits on the board: x, y, and optionally its size and tilt. */
  function at(x, y, w, h, tilt) {
    return (
      ' style="--x:' + x + 'px;--y:' + y + 'px' +
      (w ? ';--w:' + w + 'px' : '') +
      (h ? ';--h:' + h + 'px' : '') +
      (tilt ? ';--r:' + tilt + 'deg' : '') +
      '"'
    );
  }

  /** A translation whose *starred* words are bold. */
  function bold(id, vars) {
    return text(id, vars).replace(/\*([^*]+)\*/g, '<b>$1</b>');
  }

  function face(name) {
    return '<img class="b-av" src="' + ONBOARDING_IMG + 'people/' + name + '.jpg" alt="" decoding="async">';
  }

  function boardImg(file, extraClass) {
    return '<img class="' + extraClass + '" src="' + ONBOARDING_IMG + file + '" alt="" decoding="async" fetchpriority="low">';
  }

  function listRow(who, name, preview) {
    return '<span class="b-row">' + face(who) + '<span class="b-who"><b>' + name + '</b><small>' + preview + '</small></span></span>';
  }

  /** The bar on top of a chat: their photo, their name, and a line under it. */
  function chatBar(who, name, under, withCalls) {
    return (
      '<span class="b-bar">' +
      (withCalls ? icon('chevron', 'b-back') : '') +
      face(who) +
      '<span class="b-who"><b>' + name + '</b><small>' + under + '</small></span>' +
      (withCalls ? icon('video', 'b-call') + icon('call', 'b-call') : '') +
      '</span>'
    );
  }

  function ticks(read) {
    return '<svg class="b-ticks' + (read ? ' b-ticks--read' : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS.ticks || '') + '</svg>';
  }

  /** One of their messages, sent by the user: `read` paints its ticks blue. */
  function sent(id, read, ring) {
    return '<span class="b-bub b-bub--out">' + text(id) + (ring ? '<span class="b-ring">' + ticks(read) + '</span>' : ticks(read)) + '</span>';
  }

  /** Something deleted, back again: its kind on top, then what it was. */
  function recovered(kind, body, on) {
    return (
      '<span class="b-bub b-bub--rec' + (on ? ' reveal" data-on="' + on + '"' : '"') + '>' +
      '<span class="b-rec">' + icon('restore') + text('demo_recovered') + ' · ' + kind + '</span>' +
      body +
      '</span>'
    );
  }

  /** "This message was deleted", as WhatsApp writes it — the real screenshot in English, the same bubbles drawn in every other language. */
  function deletedChat() {
    if (lang === 'en') return boardImg('deleted-chat.jpg', 'b-shot');
    var times = ['16:16', '16:16', '16:16', '16:16', '16:20', '16:20', '16:20', '16:21', '16:21', '16:22'];
    return (
      '<span class="b-body b-body--deleted">' +
      times
        .map(function (time) {
          return '<span class="b-bub b-bub--gone">' + icon('blocked') + '<i>' + text('ob_deleted_msg') + '</i><small>' + time + '</small></span>';
        })
        .join('') +
      '</span>'
    );
  }

  function voiceNote() {
    var bars = [6, 12, 9, 15, 7, 13, 10, 14, 6, 11, 8, 13, 5, 9];
    return (
      '<span class="b-voice">' + icon('play') +
      '<span class="b-wave">' +
      bars.map(function (h, i) { return '<i style="height:' + h + 'px"' + (i < 5 ? ' class="is-played"' : '') + '></i>'; }).join('') +
      '</span><small>0:12</small></span>'
    );
  }

  /** How many beats each scene has before it starts again. */
  var BEATS = { deleted: 4, view_once: 5, status: 4, status_anon: 4, status_hd: 4, ticks: 5, profile: 4, online: 4, privacy: 1, accounts: 1, recovered: 5, unseen: 4, ghost_mode: 5 };
  var BEAT = 1300;

  var SCENES = {
    deleted: function () {
      return (
        chatHead('Sarah', 'tertiary', 'sarah') +
        '<span class="chat__body">' +
        '<span class="bubble">' + text('ob_chat_question') + '<small class="bubble__time">9:41</small></span>' +
        '<span class="bubble bubble--deleted" data-on="1">' + icon('blocked') + '<i>' + text('ob_deleted_msg') + '</i><small class="bubble__time">9:42</small></span>' +
        '<span class="bubble bubble--deleted" data-on="1">' + icon('blocked') + '<i>' + text('ob_deleted_msg') + '</i><small class="bubble__time">9:42</small></span>' +
        arrowDown(1) +
        // Both come back: the words, and the photo sent with them.
        '<span class="kept reveal" data-on="1">' +
        '<span class="kept__tag">' + icon('restore') + text('demo_recovered') + '</span>' +
        '<span class="kept__text">' + text('demo_deleted_text') + '</span>' +
        photo('assets/img/onboarding/deleted-photo.jpg', 'kept__photo') +
        '</span>' +
        '</span>'
      );
    },
    view_once: function () {
      return (
        chatHead('Mike', 'info', null) +
        '<span class="chat__body">' +
        '<span class="bubble bubble--once">' +
        '<span class="once-icon" data-on="1">' + icon('view-once') + '</span>' +
        swap(text('ob_photo'), text('ob_opened'), 1, 'once-label') +
        '<small class="bubble__time">7:51</small>' +
        '</span>' +
        arrowDown(2) +
        '<span class="kept kept--row reveal" data-on="2">' +
        photo('assets/img/onboarding/view-once.jpg', 'kept__thumb') +
        '<span class="kept__side">' +
        '<span class="kept__tag">' + icon('bookmark') + text('ob_saved') + '</span>' +
        '<span class="pill">' + icon('eye') + text('demo_view_again') + '</span>' +
        '</span>' +
        '</span>' +
        '</span>'
      );
    },
    status: function () {
      return (
        '<span class="status">' +
        photo('assets/img/onboarding/status.jpg', 'status__photo') +
        statusTop('Emma', 'emma', '<span class="chip">' + icon('eye-off') + text('ob_unseen') + '</span>') +
        '<span class="save" data-on="2">' +
        swap(icon('download') + text('save_to_gallery'), icon('check') + text('saved_to_gallery'), 2) +
        '</span>' +
        '</span>'
      );
    },
    // Watching a status while, on its owner's phone, the count of who has
    // seen it stays at zero: the one number that says nobody knows.
    status_anon: function () {
      return (
        '<span class="status">' +
        photo('assets/img/onboarding/status.jpg', 'status__photo') +
        statusTop('Emma', 'emma', '<span class="chip">' + icon('eye-off') + text('ob_unseen') + '</span>') +
        '<span class="unseen reveal" data-on="1">' +
        '<span class="unseen__label">' + text('ob_they_see') + '</span>' +
        '<span class="unseen__count">' +
        '<span class="unseen__icon">' + icon('eye-off') + '</span>' +
        '<span class="unseen__text">' + text('ob_viewers') + '</span>' +
        '<b class="unseen__zero">0</b>' +
        '</span>' +
        '<span class="unseen__never reveal" data-on="2">' + icon('ghost') + '<span>' + text('ob_never_know', { name: 'Emma' }) + '</span></span>' +
        '</span>' +
        '</span>'
      );
    },
    // Saving a status as it was posted, not a screenshot of it.
    status_hd: function () {
      return (
        '<span class="status">' +
        photo('assets/img/onboarding/status-hd.jpg', 'status__photo') +
        statusTop('Mia', 'mia', '<span class="chip chip--hd reveal" data-on="2">HD</span>') +
        '<span class="quality reveal" data-on="2">' + icon('check') + text('ob_original') + '</span>' +
        '<span class="save" data-on="1">' +
        swap(icon('download') + text('save_to_gallery'), icon('check') + text('saved_to_gallery'), 1) +
        '</span>' +
        '</span>'
      );
    },
    // Someone's profile photo, kept at the size it was uploaded.
    profile: function () {
      return (
        '<span class="profile">' +
        '<span class="profile__frame">' +
        photo('assets/img/onboarding/profile.jpg', 'profile__photo') +
        '<span class="chip chip--hd reveal" data-on="2">HD</span>' +
        '</span>' +
        '<span class="profile__row">' +
        '<span class="chat__who"><b>Sophie</b><small>' + text('ob_profile_photo') + '</small></span>' +
        '<span class="save save--solid" data-on="1">' +
        swap(icon('download') + text('ob_download_hd'), icon('check') + text('saved_to_gallery'), 1) +
        '</span>' +
        '</span>' +
        '</span>'
      );
    },
    // How the user looks to everyone else while they use the app.
    online: function () {
      return (
        // The point of it: in the app right now, and yet not online to anyone.
        '<span class="now"><i class="now__dot"></i><span>' + text('ob_using_now') + '</span><small>9:41</small></span>' +
        ghostRow(1) +
        '<span class="seen">' +
        '<span class="seen__label">' + text('ob_they_see') + '</span>' +
        '<span class="presence">' +
        '<span class="presence__face">' + avatar('Alex', 'info', 'alex', 'presence__photo') + '<i class="presence__dot" data-on="1"></i></span>' +
        '<b class="presence__name">Alex</b>' +
        swap('<span class="presence__online">' + text('ob_online') + '</span>', text('ob_last_seen'), 1, 'presence__status') +
        '</span>' +
        '</span>'
      );
    },
    ticks: function () {
      return (
        chatHead('Daniel', 'info', 'daniel') +
        '<span class="chat__body chat__body--ticks">' +
        // What the user reads, then the same message on Daniel's side.
        '<span class="bubble">' + text('ob_ticks_msg') + '<small class="bubble__time">9:41</small></span>' +
        ghostRow(2) +
        '<span class="seen">' +
        '<span class="seen__label">' + text('ob_they_see') + '</span>' +
        '<span class="bubble bubble--out">' + text('ob_ticks_msg') +
        '<small class="bubble__time">9:41 <svg class="ticks" data-on="2" viewBox="0 0 22 14" aria-hidden="true"><path d="M1.5 7.5l3.5 3.5 7-8"/><path d="M9 11l7-8"/></svg></small>' +
        '</span>' +
        swap(text('ob_read'), text('ob_read_hidden'), 2, 'seen__status') +
        '</span>' +
        '</span>'
      );
    },
    // ── The first-launch story ──

    // Up to six accounts: work on one phone, personal on the other.
    accounts: function () {
      return (
        '<span class="board">' +
        '<span class="ph"' + at(14, 56, 190, 430, -6) + '>' +
        '<span class="ph__title">' + text('ob_chats') + '</span>' +
        listRow('daniel', 'Daniel', text('ob_prev_contract')) +
        listRow('emma', 'Emma', text('ob_prev_call')) +
        listRow('james', 'James', text('ob_prev_invoice')) +
        listRow('alex', 'Alex', text('ob_prev_contract')) +
        '</span>' +
        '<span class="ph"' + at(128, 16, 206, 470) + '>' +
        '<span class="ph__title">' + text('ob_chats') + '</span>' +
        listRow('sarah', text('ob_mom'), text('ob_prev_dinner')) +
        listRow('mia', 'Mia', text('ob_prev_haha')) +
        listRow('alex', 'Alex', text('ob_prev_game')) +
        listRow('emma', 'Emma', text('ob_photo')) +
        listRow('daniel', 'Daniel', text('ob_prev_haha')) +
        '</span>' +
        '<span class="b-tag b-tag--blue"' + at(16, 52, 0, 0, -6) + '>' + text('ob_work') + '</span>' +
        '<span class="b-tag"' + at(178, 8) + '>' + text('ob_personal') + '</span>' +
        // The other four, up where the eye lands first.
        '<span class="b-tag b-tag--more"' + at(14, 4) + '>' + text('ob_more', { n: 4 }) + '</span>' +
        '</span>'
      );
    },
    // The chat as WhatsApp shows it, every message deleted — and the same
    // chat in the app, each kind of message back: text, photo, video, voice.
    recovered: function () {
      return (
        '<span class="board">' +
        '<span class="ph ph--chat ph--wall"' + at(-4, 56, 186, 430, -8) + '>' +
        chatBar('sarah', 'Sarah', text('ob_last_seen'), true) +
        deletedChat() +
        '</span>' +
        '<span class="ph ph--chat"' + at(128, 16, 206, 470) + '>' +
        chatBar('sarah', 'Sarah', '<span class="b-good">' + text('ob_recovered_count', { n: 4 }) + '</span>') +
        '<span class="b-body">' +
        recovered(text('ob_text'), '<span class="b-text">' + text('ob_secret_msg') + '</span>', 0) +
        recovered(text('ob_photo'), boardImg('deleted-photo.jpg', 'b-media'), 1) +
        recovered(
          text('ob_video'),
          '<span class="b-media b-video">' + boardImg('status-hd.jpg', '') + '<i>' + icon('play') + '</i><small>0:24</small></span>',
          2
        ) +
        recovered(text('ob_voice'), voiceNote(), 3) +
        '</span>' +
        '</span>' +
        '<span class="b-go"' + at(102, 124) + '>' + icon('restore') + '</span>' +
        '</span>'
      );
    },
    // A status watched without showing up among its viewers, and the
    // statuses and profile photos already kept, in HD.
    unseen: function () {
      return (
        '<span class="board">' +
        '<span class="ph"' + at(196, 56, 170, 420, 7) + '>' +
        '<span class="ph__title">' + text('ob_saved') + '</span>' +
        '<span class="b-grid">' +
        boardImg('status-hd.jpg', '') + boardImg('profile.jpg', '') + boardImg('status.jpg', '') + boardImg('deleted-photo.jpg', '') +
        '</span>' +
        '</span>' +
        '<span class="ph ph--status"' + at(24, 6, 206, 480) + '>' +
        boardImg('status.jpg', 'b-status') +
        '<span class="b-bars"><i></i><i></i></span>' +
        '<span class="b-poster">' + face('mia') + '<b>Mia</b></span>' +
        '</span>' +
        '<span class="b-chip reveal" data-on="1"' + at(12, 114) + '>' +
        '<span class="b-chip__icon b-chip__icon--blue">' + icon('eye-off') + '</span>' +
        '<span class="b-who"><b>' + text('ob_viewed_private') + '</b><small>' + text('ob_not_in_viewers') + '</small></span>' +
        '</span>' +
        '<span class="b-chip reveal" data-on="2"' + at(60, 314) + '>' +
        '<span class="b-chip__icon">' + icon('download') + '</span>' +
        '<span class="b-who"><b>' + text('ob_saved_hd') + '</b></span>' +
        '</span>' +
        '</span>'
      );
    },
    // Ghost mode, from the other side: what they see of the user, before
    // and after — "online" and blue ticks, then a frozen last seen and grey.
    ghost_mode: function () {
      return (
        '<span class="board">' +
        '<span class="b-label">' + text('ob_they_see') + '</span>' +
        '<span class="ph ph--chat ph--behind"' + at(-2, 80, 176, 400, -7) + '>' +
        chatBar('alex', 'Alex', '<span class="b-good">' + text('ob_online') + '</span>') +
        '<span class="b-body">' + sent('ob_did_you_see', true) + sent('ob_why_no_reply', true) + '</span>' +
        '</span>' +
        '<span class="ph ph--chat"' + at(132, 40, 202, 470) + '>' +
        chatBar('alex', 'Alex', '<span class="b-ring">' + text('ob_last_seen') + '</span>') +
        '<span class="b-body">' + sent('ob_did_you_see', false, true) + sent('ob_why_no_reply', false, true) + '</span>' +
        // What changed, spelled out under the messages.
        '<span class="b-facts">' +
        '<span class="b-fact reveal" data-on="1">' + ticks(false) + '<span>' + bold('ob_grey_ticks') + '</span></span>' +
        '<span class="b-fact reveal" data-on="2">' + icon('clock') + '<span>' + bold('ob_seen_frozen') + '</span></span>' +
        '<span class="b-fact reveal" data-on="3">' + icon('eye-off') + '<span>' + bold('ob_no_online') + '</span></span>' +
        '</span>' +
        '</span>' +
        '<span class="b-tag b-tag--grey"' + at(6, 70, 0, 0, -7) + '>' + text('ob_before') + '</span>' +
        '<span class="b-tag"' + at(196, 24) + '>' + icon('ghost') + text('ob_after') + '</span>' +
        '<span class="b-go b-go--onwards"' + at(100, 250) + '>' + icon('arrow') + '</span>' +
        '</span>'
      );
    },
    privacy: function (page) {
      var go = page && page.go && screenDef(page.go) ? page.go : null;
      return (
        '<span class="shield">' + icon('shield-check') + '</span>' +
        '<span class="promises">' +
        '<span class="promise">' + icon('phone') + text('trust_local_title') + '</span>' +
        '<span class="promise">' + icon('lock') + text('ob_never_see') + '</span>' +
        '<span class="promise">' + icon('link') + text('trust_official_title') + '</span>' +
        '</span>' +
        // The way to connecting an account, one tap from the end of the story.
        (go
          ? '<button class="scene__go" type="button" data-go="' + escapeHtml(go) + '">' +
            icon('link') + '<span>' + text('home_connect_title') + '</span>' + icon('chevron', 'scene__chevron') +
            '</button>'
          : '')
      );
    },
  };

  function scene(name, page) {
    var draw = SCENES[name];
    if (!draw) return '';
    var board = BOARD_SCENES.indexOf(name) !== -1 ? ' scene--board' : '';
    return '<span class="scene scene--' + name + board + '" data-scene="' + name + '" data-beat="0">' + draw(page) + '</span>';
  }

  /** Scales each first-launch board to the room its page has. */
  function fitBoards(root) {
    each((root || deck).querySelectorAll('.board'), function (board) {
      var box = board.parentNode;
      var w = box.clientWidth;
      var h = box.clientHeight;
      if (!w || !h) return;
      var scale = Math.min(w / BOARD_W, h / BOARD_H, 1.6);
      board.style.transform = 'translateX(-50%) scale(' + scale.toFixed(3) + ')';
    });
  }
  // A story title reads on one line: it shrinks to the width it has, down to
  // TITLE_MIN. A translation that would need smaller type than that wraps
  // instead, onto two balanced lines at TITLE_WRAPPED — readable beats short.
  var TITLE_MIN = 19;
  var TITLE_WRAPPED = 25;

  function fitTitles(root) {
    each((root || deck).querySelectorAll('.story__title'), function (title) {
      title.style.fontSize = '';
      title.style.whiteSpace = 'nowrap';
      var room = title.clientWidth;
      var need = title.scrollWidth;
      if (!room || need <= room) return;
      var base = parseFloat(window.getComputedStyle(title).fontSize);
      // A hair under the exact ratio, so rounding never leaves it a pixel over.
      var size = Math.floor((base * room * 0.98) / need * 10) / 10;
      if (size >= TITLE_MIN) {
        title.style.fontSize = size + 'px';
      } else {
        title.style.whiteSpace = '';
        title.style.fontSize = Math.min(base, TITLE_WRAPPED) + 'px';
      }
    });
  }

  var boardsPending = false;
  function refitBoards() {
    if (boardsPending) return;
    boardsPending = true;
    window.requestAnimationFrame(function () {
      boardsPending = false;
      // Titles first: how tall they end up decides the room the boards get.
      fitTitles();
      fitBoards();
    });
  }
  window.addEventListener('resize', refitBoards);

  /** Moves a scene to a beat: everything due by then is switched on. */
  function setBeat(el, beat) {
    el.setAttribute('data-beat', beat);
    el.style.setProperty('--beat', beat);
    each(el.querySelectorAll('[data-on]'), function (part) {
      part.classList.toggle('is-on', beat >= Number(part.getAttribute('data-on')));
    });
  }

  var reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // A scene plays only while it is on screen, and starts from its first beat
  // each time it comes back, so it is always seen from the beginning. With
  // motion turned down it is simply shown finished.
  var liveScenes = [];
  var sceneObserver =
    typeof window.IntersectionObserver === 'function'
      ? new window.IntersectionObserver(
          function (entries) {
            entries.forEach(function (entry) {
              var el = entry.target;
              var at = liveScenes.indexOf(el);
              if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
                if (at === -1) liveScenes.push(el);
                setBeat(el, 0);
              } else if (at !== -1) {
                liveScenes.splice(at, 1);
              }
            });
          },
          { threshold: [0, 0.5] }
        )
      : null;

  function watchScenes(section) {
    each(section.querySelectorAll('.scene'), function (el) {
      var beats = BEATS[el.getAttribute('data-scene')] || 1;
      if (reducedMotion || !sceneObserver) setBeat(el, beats - 1);
      else sceneObserver.observe(el);
    });
    // A photo that never arrives leaves its colour behind rather than a hole.
    each(section.querySelectorAll('.scene img'), function (img) {
      img.addEventListener('error', function () { img.style.visibility = 'hidden'; });
    });
  }

  if (!reducedMotion && sceneObserver) {
    window.setInterval(function () {
      if (document.hidden) return;
      liveScenes.forEach(function (el) {
        var beats = BEATS[el.getAttribute('data-scene')] || 1;
        if (beats > 1) setBeat(el, (Number(el.getAttribute('data-beat')) + 1) % beats);
      });
    }, BEAT);
  }

  // ── Drawing a screen ────────────────────────────────────────────────────

  var app = document.getElementById('app');
  var deck = document.getElementById('deck');
  var brand = document.getElementById('brand');
  var navBack = document.getElementById('back');
  var exitButton = document.getElementById('exit');
  var bottomBar = document.getElementById('bottombar');
  var cta = document.getElementById('cta');
  var ctaLabel = document.getElementById('cta-label');
  var ctaIcon = document.getElementById('cta-icon');
  var footnote = document.getElementById('footnote');
  var barTitle = document.getElementById('bar-title');

  function cardIcon(name) {
    return '<span class="card__icon">' + icon(name) + '</span>';
  }

  /** A block's own heading, when it has one. */
  function label(block) {
    return block.label ? '<h3 class="block__label">' + text(block.label) + '</h3>' : '';
  }

  function shot(image, titleId) {
    var src = forPlatform(image);
    if (!src) return '';
    return (
      '<button class="shot" type="button" data-shot="' + escapeHtml(src) + '" aria-label="' + text('tap_enlarge') + '">' +
      '<img src="' + escapeHtml(src) + '" alt="' + (titleId ? text(titleId) : '') + '" decoding="async" loading="lazy">' +
      '<span class="shot__hint">' + icon('zoom-in') + text('tap_zoom') + '</span>' +
      '</button>'
    );
  }

  /**
   * The first-launch story: one page per scene, a dot for each, swiped or
   * stepped through with the button at the bottom. Each page is its promise,
   * a title and one line, on top — read first — and the scene showing it
   * under it.
   */
  function renderStory(block) {
    var pages = visible(block.pages);
    if (!pages.length) return '';
    return (
      '<div class="story" data-index="0">' +
      '<ol class="story__track track">' +
      pages
        .map(function (page, i) {
          return (
            '<li class="story__page' + (i === 0 ? ' is-active' : '') + (page.accent ? ' story__page--' + page.accent : '') + '"' +
            (page.cta ? ' data-cta="' + escapeHtml(page.cta) + '"' : '') +
            '>' +
            '<div class="story__content">' +
            '<div class="story__words">' +
            '<h2 class="story__title">' + title(page.title) + '</h2>' +
            (page.subtitle ? '<p class="story__subtitle">' + title(page.subtitle) + '</p>' : '') +
            '</div>' +
            scene(page.scene, page) +
            '</div>' +
            '</li>'
          );
        })
        .join('') +
      '</ol>' +
      (pages.length > 1
        ? '<div class="story__dots">' +
          pages
            .map(function (page, i) {
              return '<button class="story__dot' + (i === 0 ? ' is-active' : '') + '" type="button" data-dot="' + i + '" aria-label="' + (i + 1) + '/' + pages.length + '"></button>';
            })
            .join('') +
          '</div>'
        : '') +
      '</div>'
    );
  }

  function renderHero(block) {
    var badges = visible(block.badges);
    return (
      '<header class="hero">' +
      (block.pill ? '<span class="hero__pill">' + text(block.pill) + '</span>' : '') +
      '<h2 class="hero__title">' + text(block.title) + '</h2>' +
      (block.subtitle ? '<p class="hero__subtitle">' + text(block.subtitle) + '</p>' : '') +
      (badges.length
        ? '<ul class="hero__badges">' +
          badges
            .map(function (badge) {
              return '<li class="hero__badge">' + icon(badge.icon) + '<span>' + text(badge.text) + '</span></li>';
            })
            .join('') +
          '</ul>'
        : '') +
      '</header>'
    );
  }

  function renderShowcase(block) {
    var items = visible(block.items);
    if (!items.length) return '';
    return (
      '<div class="showcase">' +
      label(block) +
      items
        .map(function (item) {
          var go = item.go && screenDef(item.go) ? item.go : null;
          var tag = go ? 'button' : 'div';
          return (
            '<' + tag + ' class="feature"' + (go ? ' type="button" data-go="' + escapeHtml(go) + '"' : '') + '>' +
            '<span class="feature__stage" aria-hidden="true">' + scene(item.scene) + '</span>' +
            '<span class="feature__body">' +
            '<span class="feature__text">' +
            '<span class="feature__title">' + text(item.title) + '</span>' +
            '<span class="feature__desc">' + text(item.desc) + '</span>' +
            '</span>' +
            (go ? '<span class="feature__go">' + icon('chevron') + '</span>' : '') +
            '</span>' +
            '</' + tag + '>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function renderOptions(block) {
    // An option whose screen this build leaves out is left out with it.
    var items = visible(block.items).filter(function (item) {
      return !!screenDef(item.go);
    });
    if (!items.length) return '';
    if (block.style === 'choice') return renderChoices(block, items);
    return (
      '<div class="options">' +
      label(block) +
      items
        .map(function (item) {
          return (
            '<button class="option' + (item.accent ? ' option--accent' : '') + '" type="button" data-go="' + escapeHtml(item.go) + '">' +
            cardIcon(item.icon) +
            '<span class="option__text">' +
            (item.badge ? '<span class="option__badge">' + text(item.badge) + '</span>' : '') +
            '<span class="option__title">' + text(item.title) + '</span>' +
            (item.desc ? '<span class="card__desc">' + text(item.desc) + '</span>' : '') +
            '</span>' +
            '<span class="option__go">' + icon('chevron') + '</span>' +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  /**
   * The ways to go, each asked as a question about the user, with its answer
   * and a "See the steps" pill under it — so it reads as something to press,
   * and as holding the steps.
   */
  function renderChoices(block, items) {
    return (
      '<div class="choices">' +
      label(block) +
      items
        .map(function (item) {
          return (
            '<button class="choice" type="button" data-go="' + escapeHtml(item.go) + '">' +
            '<span class="choice__head">' +
            '<span class="choice__icon">' + icon(item.icon) + '</span>' +
            '<span class="choice__title">' + text(item.title) + '</span>' +
            '</span>' +
            (item.desc ? '<span class="choice__desc">' + text(item.desc) + '</span>' : '') +
            '<span class="choice__go"><span>' + text('see_steps') + '</span>' + icon('arrow') + '</span>' +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  /** One quiet sentence, centred, with its icon. */
  function renderLine(block) {
    return '<p class="line">' + icon(block.icon || 'lock') + '<span>' + text(block.text) + '</span></p>';
  }

  function renderTrust(block) {
    return (
      '<section class="trust">' +
      '<h3 class="trust__head"><span class="trust__badge">' + icon(block.icon || 'shield-check') + '</span><span>' + text(block.title) + '</span></h3>' +
      visible(block.items)
        .map(function (item) {
          return (
            '<div class="trust__item">' +
            '<span class="trust__icon">' + icon(item.icon) + '</span>' +
            '<div><p class="trust__title">' + text(item.title) + '</p>' +
            '<p class="trust__desc">' + text(item.desc) + '</p></div>' +
            '</div>'
          );
        })
        .join('') +
      '</section>'
    );
  }

  function renderVideo(block) {
    // Hidden until the file is known to be there; see findVideos().
    var src = forPlatform(block.src);
    if (!src || videos[src] === false) return '';
    return (
      '<div class="video" data-src="' + escapeHtml(src) + '"' + (videos[src] === true ? '' : ' hidden') + '>' +
      '<button class="video__button" type="button" data-video="1">' +
      '<span class="video__play">' + icon('play') + '</span>' +
      '<span class="option__text">' +
      '<span class="option__title">' + text('watch_video') + '</span>' +
      '<span class="card__desc">' + text('watch_video_desc') + '</span>' +
      '</span>' +
      '</button>' +
      '</div>'
    );
  }

  /**
   * One screenshot at a time, its instruction above it. Under it, ‹ and ›
   * with a numbered circle per step between them: where the user is, and a
   * way straight to any step. On the last picture › becomes a tick.
   */
  function renderSlides(block) {
    var items = visible(block.items);
    if (!items.length) return '';
    return (
      '<div class="stepper' + (items.length === 1 ? ' is-last' : '') + '" data-index="0">' +
      '<ol class="slides__track track">' +
      items
        .map(function (item, i) {
          // The instruction first, so it is read before the picture is looked at.
          return '<li class="slide' + (i === 0 ? ' is-active' : '') + '"><p class="slide__text">' + text(item.text) + '</p>' + shot(item.image, item.text) + '</li>';
        })
        .join('') +
      '</ol>' +
      '<div class="stepper__nav">' +
      '<button class="stepper__arrow" type="button" data-slide="-1" aria-label="' + text('back') + '" disabled>' + icon('chevron', 'is-back') + '</button>' +
      '<div class="stepper__dots">' +
      items
        .map(function (item, i) {
          return '<button class="stepper__dot' + (i === 0 ? ' is-active' : '') + '" type="button" data-step="' + i + '" aria-label="' + text('step_of', { n: i + 1, total: items.length }) + '">' + (i + 1) + '</button>';
        })
        .join('') +
      '</div>' +
      '<button class="stepper__arrow stepper__arrow--next" type="button" data-slide="1" aria-label="' + text('next') + '">' +
      icon('chevron', 'when-next is-forward') + icon('check', 'when-done') +
      '</button>' +
      '</div>' +
      '</div>'
    );
  }

  function renderSteps(block) {
    return (
      '<div class="steps-block">' +
      label(block) +
      '<ol class="steps">' +
      visible(block.items)
        .map(function (item, i) {
          return (
            '<li class="step">' +
            '<span class="step__num">' + (i + 1) + '</span>' +
            '<div class="step__body">' +
            '<h3 class="card__title">' + text(item.title) + '</h3>' +
            (item.desc ? '<p class="card__desc">' + text(item.desc) + '</p>' : '') +
            shot(item.image, item.title) +
            '</div>' +
            '</li>'
          );
        })
        .join('') +
      '</ol>' +
      '</div>'
    );
  }

  function renderList(block) {
    return (
      '<div class="list">' +
      visible(block.items)
        .map(function (item) {
          return (
            '<article class="card">' +
            cardIcon(item.icon) +
            '<div class="list__text">' +
            '<h3 class="card__title">' + text(item.title) + '</h3>' +
            (item.desc ? '<p class="card__desc">' + text(item.desc) + '</p>' : '') +
            shot(item.image, item.title) +
            '</div>' +
            '</article>'
          );
        })
        .join('') +
      '</div>'
    );
  }

  function renderShot(block) {
    return '<div class="block--shot">' + shot(block.image, block.title) + '</div>';
  }

  function renderNote(block) {
    return (
      '<div class="note' + (block.variant ? ' note--' + block.variant : '') + '">' +
      icon(block.icon || 'bulb') +
      '<div><p class="note__title">' + text(block.title) + '</p>' +
      '<p class="note__desc">' + text(block.desc) + '</p></div>' +
      '</div>'
    );
  }

  function renderFaq(block) {
    return (
      '<div class="faq">' +
      label(block) +
      '<div class="faq__list">' +
      visible(block.items)
        .map(function (item) {
          return (
            '<details class="faq__item">' +
            '<summary class="faq__q"><span>' + text(item.q) + '</span>' + icon('chevron', 'faq__chevron') + '</summary>' +
            '<p class="faq__a">' + text(item.a) + '</p>' +
            '</details>'
          );
        })
        .join('') +
      '</div>' +
      '</div>'
    );
  }

  function renderDone() {
    return (
      '<div class="done"><button class="cta" type="button" data-done="1">' +
      '<span>' + text('got_it') + '</span>' + icon('check') +
      '</button></div>'
    );
  }

  var RENDERERS = {
    story: renderStory,
    hero: renderHero,
    showcase: renderShowcase,
    options: renderOptions,
    trust: renderTrust,
    video: renderVideo,
    slides: renderSlides,
    steps: renderSteps,
    list: renderList,
    shot: renderShot,
    note: renderNote,
    line: renderLine,
    faq: renderFaq,
    done: renderDone,
  };

  function renderBlock(block) {
    var render = RENDERERS[block.type];
    return render && applies(block) ? render(block) : '';
  }

  function renderScreen(id, def) {
    var isStory = (def.blocks || []).some(function (block) {
      return block.type === 'story' && applies(block);
    });
    var section = document.createElement('section');
    section.className = 'screen' + (isStory ? ' screen--story' : '');
    section.setAttribute('data-tone', def.tone || 'primary');
    section.setAttribute('data-screen', id);
    section.setAttribute('aria-label', t(def.title || def.label));
    section.innerHTML =
      '<div class="screen__inner">' +
      (def.title && !def.bar
        ? '<header class="screen__header">' +
          (def.icon ? '<div class="screen__badge">' + icon(def.icon) + '</div>' : '') +
          '<h2 class="screen__title">' + text(def.title) + '</h2>' +
          (def.subtitle ? '<p class="screen__subtitle">' + text(def.subtitle) + '</p>' : '') +
          (def.meta ? '<span class="screen__meta">' + icon('clock') + '<span>' + text(def.meta) + '</span></span>' : '') +
          '</header>'
        : '') +
      '<div class="screen__body">' + (def.blocks || []).map(renderBlock).join('') + '</div>' +
      '</div>';

    // A screenshot that never arrives leaves the step without a hole in it.
    each(section.querySelectorAll('.shot img'), function (img) {
      img.addEventListener('error', function () {
        remove(img.closest ? img.closest('.shot') : img.parentNode);
      });
    });
    wireTracks(section);
    watchScenes(section);
    // Measured once the screen is in the page, on the next frame.
    if (section.querySelector('.board, .story__title')) refitBoards();
    return section;
  }

  // ── Tracks: the story's pages and the step pictures, one at a time ──────

  function trackOf(holder) {
    return holder.querySelector('.track');
  }

  /** The page nearest the middle of its track: the one being read. */
  function currentSlide(holder) {
    var track = trackOf(holder);
    var box = track.getBoundingClientRect();
    var middle = box.left + box.width / 2;
    var nearest = 0;
    var nearestDistance = Infinity;
    each(track.children, function (slide, i) {
      var rect = slide.getBoundingClientRect();
      var distance = Math.abs(rect.left + rect.width / 2 - middle);
      if (distance < nearestDistance) {
        nearest = i;
        nearestDistance = distance;
      }
    });
    return nearest;
  }

  /**
   * Brings a page to the middle of its track. The distance is measured on the
   * screen rather than in scrollLeft, which counts backwards in Arabic — and
   * differently in each engine — while a distance on screen does not.
   */
  function showSlide(holder, index) {
    var track = trackOf(holder);
    var slide = track.children[clamp(index, 0, track.children.length - 1)];
    var box = track.getBoundingClientRect();
    var rect = slide.getBoundingClientRect();
    var distance = rect.left + rect.width / 2 - (box.left + box.width / 2);
    // Where it is headed, until it gets there: a second tap while the first
    // is still sliding goes on from here rather than from the page left behind.
    holder.setAttribute('data-aim', Array.prototype.indexOf.call(track.children, slide));
    if ('scrollBehavior' in document.documentElement.style) {
      track.scrollBy({ left: distance, behavior: 'smooth' });
    } else {
      track.scrollLeft += distance;
    }
  }

  /** The page a track last settled on, as markTrack() wrote it down. */
  function indexOf(holder) {
    return holder ? Number(holder.getAttribute('data-index')) || 0 : 0;
  }

  /** The page a track is sliding to, or the one it rests on. */
  function aimOf(holder) {
    var aim = holder ? holder.getAttribute('data-aim') : null;
    return aim !== null ? Number(aim) : indexOf(holder);
  }

  function countOf(holder) {
    return holder ? trackOf(holder).children.length : 0;
  }

  /** Lights up the page being read, and everything that follows from which one it is. */
  function markTrack(holder) {
    holder.removeAttribute('data-aim');
    var index = currentSlide(holder);
    if (index === indexOf(holder)) return;
    var count = countOf(holder);
    holder.setAttribute('data-index', index);
    // Moved off a page, the scene on it starts over, and the one arriving
    // starts from its own beginning: the observer handles both.
    each(trackOf(holder).children, function (page, i) {
      page.classList.toggle('is-active', i === index);
    });

    if (holder.classList.contains('story')) {
      each(holder.querySelectorAll('.story__dot'), function (dot, i) {
        dot.classList.toggle('is-active', i === index);
      });
      // A page of the story is a step the app counts, and its button changes.
      onScreenChanged();
      return;
    }

    holder.classList.toggle('is-last', index === count - 1);
    each(holder.querySelectorAll('.stepper__dot'), function (dot, i) {
      dot.classList.toggle('is-active', i === index);
      dot.classList.toggle('is-done', i < index);
    });
    holder.querySelector('[data-slide="-1"]').disabled = index === 0;
  }

  function wireTracks(section) {
    each(section.querySelectorAll('.story, .stepper'), function (holder) {
      // The page is marked once the track comes to rest, never while it
      // slides: lighting up the next page, its words and dots, the button and
      // the message to the app, all at once halfway through the slide, is
      // what made it stutter. `scrollend` where the engine has it; otherwise
      // a moment without scrolling. They do not bubble, so every track
      // listens for itself.
      var track = trackOf(holder);
      var settle = 0;
      function settled() {
        window.clearTimeout(settle);
        markTrack(holder);
      }
      track.addEventListener(
        'scroll',
        function () {
          window.clearTimeout(settle);
          settle = window.setTimeout(settled, 120);
        },
        { passive: true }
      );
      if ('onscrollend' in window) track.addEventListener('scrollend', settled, { passive: true });
    });
  }

  // ── Moving between screens ──────────────────────────────────────────────

  var stack = [];

  // One slide at a time. Two taps on the same card while it is still opening
  // would otherwise stack the same screen twice, and the way back with it.
  var sliding = false;

  function startSliding() {
    sliding = true;
    window.setTimeout(function () { sliding = false; }, TRANSITION);
  }

  function push(id, animate) {
    var def = screenDef(id);
    if (!def) return false;
    if (animate !== false) {
      if (sliding) return false;
      startSliding();
    }

    var below = stack[stack.length - 1];
    var el = renderScreen(id, def);
    if (animate !== false) el.classList.add('is-ahead');
    deck.appendChild(el);
    if (animate !== false) {
      void el.offsetWidth; // land the start pose, then animate away from it
      el.classList.remove('is-ahead');
    }

    if (below) {
      below.el.classList.add('is-behind');
      // Out of the way, and then out of the reading order altogether.
      below.timer = window.setTimeout(function () { below.el.classList.add('is-hidden'); }, TRANSITION);
    }

    stack.push({ id: id, el: el });
    onScreenChanged();
    return true;
  }

  function pop() {
    if (stack.length < 2 || sliding) return false;
    startSliding();
    var top = stack.pop();
    var below = stack[stack.length - 1];

    window.clearTimeout(below.timer);
    below.el.classList.remove('is-hidden', 'is-behind');
    top.el.classList.add('is-ahead');
    window.setTimeout(function () { remove(top.el); }, TRANSITION);

    onScreenChanged();
    return true;
  }

  /**
   * Straight back to the bottom of the deck, however deep the user went: the
   * start on the guide, this page's own screen on a page of its own.
   */
  function goHome() {
    if (sliding) return false;
    while (stack.length > 2) {
      var middle = stack.splice(stack.length - 2, 1)[0];
      window.clearTimeout(middle.timer);
      remove(middle.el);
    }
    return pop();
  }

  /** The story at the bottom of the deck, when the guide opened on one. */
  function bottomStory() {
    return stack[0] ? stack[0].el.querySelector('.story') : null;
  }

  /**
   * How far into the guide the user is: every screen above the first, and
   * every page of the story they have swiped past. It is what the app steers
   * its back gesture by, so a page of the story is as much a step back as a
   * screen is.
   */
  function depth() {
    return stack.length - 1 + indexOf(bottomStory());
  }

  function onScreenChanged() {
    // The bottom of the deck: the start on the guide, and on a page of its
    // own the screen that page is. Either way there is nothing behind it.
    var atFirst = stack.length <= 1;
    brand.hidden = !atFirst;
    navBack.hidden = atFirst;
    // A screen that puts its title in the bar: short, centred between back
    // and close, with the back button down to its arrow to make room.
    var top = stack[stack.length - 1];
    var topDef = top ? screenDef(top.id) : null;
    var inBar = !atFirst && !!topDef && !!topDef.bar;
    barTitle.textContent = inBar ? t(topDef.title) : '';
    barTitle.hidden = !inBar;
    app.classList.toggle('has-bar-title', inBar);
    // The button that closes the guide, which only the app can act on. The
    // walkthrough has always offered it; a page of its own, read in a browser,
    // has nobody to tell — so it offers nothing to press.
    bottomBar.hidden = !atFirst || (!!ownScreen && !Bridge.available);
    drawCta();

    // `last` is answered in finish(), below.
    Bridge.post({ type: 'page', index: depth(), last: false, total: total });
  }

  /** Whether the story still has pages ahead of the one being read. */
  function storyGoesOn() {
    var story = stack.length === 1 ? bottomStory() : null;
    return !!story && indexOf(story) < countOf(story) - 1;
  }

  /**
   * The button at the bottom: on through the story while there is more of it,
   * then into the app. Under it, on the story, one quiet line of reassurance.
   */
  function drawCta() {
    var onwards = storyGoesOn();
    var onStory = stack.length === 1 && !!bottomStory();
    // The story's last page can name what its button starts.
    var story = onStory ? bottomStory() : null;
    var page = story ? trackOf(story).children[indexOf(story)] : null;
    var ctaId = !onwards && isOnboarding && page ? page.getAttribute('data-cta') : null;
    ctaLabel.textContent = onwards ? t('continue') : ctaId ? t(ctaId) : isOnboarding ? t('get_started') : t('done');
    // The story's button is words alone; the guide's "Done" keeps its tick.
    // An <svg> has no `hidden` property, so the attribute is set by hand.
    if (onStory) ctaIcon.setAttribute('hidden', '');
    else ctaIcon.removeAttribute('hidden');
    ctaIcon.innerHTML = ICONS[isOnboarding ? 'arrow' : 'check'];
    ctaIcon.classList.toggle('is-directional', isOnboarding);

    // The first-launch story has a look of its own (style.css, `.is-story`).
    app.classList.toggle('is-story', onStory && isOnboarding);
    postBars();
    footnote.hidden = !onStory;
    if (onStory) {
      footnote.innerHTML = onwards ? icon('lock') + '<span>' + text('trust_local_title') + '</span>' : '<span>' + text('ob_disclaimer') + '</span>';
    }
  }

  // ── The strips around the page ──────────────────────────────────────────

  // The app owns the strips above and below the page (behind the clock and
  // the home bar). When the screen being shown sets a ground of its own —
  // --bars and friends in style.css — the app is told, and paints the same
  // there; when it sets none, it is told that too, and keeps its own. Only a
  // change is sent.
  var barsProbe = null;
  var lastBars = '';

  /** A CSS colour as the browser resolves it — `rgb(…)` or `rgba(…)` — or ''. */
  function resolveColor(value) {
    if (!value) return '';
    if (!barsProbe) {
      barsProbe = document.createElement('span');
      barsProbe.hidden = true;
      document.body.appendChild(barsProbe);
    }
    barsProbe.style.color = '';
    barsProbe.style.color = value;
    return barsProbe.style.color ? window.getComputedStyle(barsProbe).color : '';
  }

  function postBars() {
    var style = window.getComputedStyle(app);
    var read = function (name) { return style.getPropertyValue(name).trim(); };
    var color = resolveColor(read('--bars'));
    var message = { type: 'bars' };
    if (color) {
      message.color = color;
      var dot = resolveColor(read('--bars-dot'));
      if (dot) {
        message.dot = dot;
        message.gap = parseFloat(read('--bars-dot-gap')) || 0;
        message.size = parseFloat(read('--bars-dot-size')) || 0;
      }
    }
    app.toggleAttribute('data-bars', !!color);
    var key = JSON.stringify(message);
    if (key === lastBars) return;
    lastBars = key;
    Bridge.post(message);
  }

  function onCta() {
    var story = stack.length === 1 ? bottomStory() : null;
    if (story) {
      var aim = aimOf(story);
      if (aim < countOf(story) - 1) {
        showSlide(story, aim + 1);
        return;
      }
      // Still sliding onto the last page: let it arrive and be read first.
      if (aim !== indexOf(story)) return;
    }
    finish('cta');
  }

  /** One step back: a screen if there is one above the first, else a page of the story. */
  function previous() {
    if (stack.length > 1) return pop();
    var story = bottomStory();
    if (story && aimOf(story) > 0) {
      showSlide(story, aimOf(story) - 1);
      return true;
    }
    return false;
  }

  function finish(reason) {
    // The app logs the walkthrough as completed on a page that reports itself
    // the last one. Nothing is last in a guide the user steers, so the moment
    // that counts is closing it on the button — never a skip, which is not a
    // walkthrough completed. The index has to differ from the one the app saw
    // last for it to read `last` at all.
    if (reason !== 'skip' && !ownScreen) Bridge.post({ type: 'page', index: depth() + 1, last: true, total: total });
    Bridge.post({ type: 'finish', reason: reason, index: depth() });
  }

  /**
   * "Got it", at the end of something read. On the guide it returns to the
   * start. On a page of its own inside the app there is nothing to return to
   * but the account the user was linking, so it goes there — ready to do what
   * they have just read.
   */
  function done() {
    if (ownScreen && Bridge.available) finish('done');
    else goHome();
  }

  // ── Wiring ──────────────────────────────────────────────────────────────

  function wire() {
    deck.addEventListener('click', function (event) {
      var target = event.target;
      if (!target || !target.closest) return;

      var picture = target.closest('.shot');
      if (picture) { lightbox.open(picture); return; }

      var arrow = target.closest('[data-slide]');
      if (arrow) {
        var stepper = arrow.closest('.stepper');
        var step = Number(arrow.getAttribute('data-slide'));
        if (step > 0 && stepper.classList.contains('is-last')) done();
        else showSlide(stepper, aimOf(stepper) + step);
        return;
      }

      var stepDot = target.closest('[data-step]');
      if (stepDot) { showSlide(stepDot.closest('.stepper'), Number(stepDot.getAttribute('data-step'))); return; }

      var dot = target.closest('[data-dot]');
      if (dot) { showSlide(dot.closest('.story'), Number(dot.getAttribute('data-dot'))); return; }

      var option = target.closest('[data-go]');
      if (option) { push(option.getAttribute('data-go')); return; }

      var video = target.closest('[data-video]');
      if (video) { playVideo(video); return; }

      if (target.closest('[data-done]')) done();
    });

    navBack.addEventListener('click', function () { pop(); });
    exitButton.addEventListener('click', function () { finish('skip'); });
    cta.addEventListener('click', onCta);

    document.addEventListener('keydown', function (event) {
      if (lightbox.isOpen()) {
        if (event.key === 'Escape') lightbox.close();
        return;
      }
      if (event.key === 'Escape') {
        if (!previous() && Bridge.available && !isOnboarding) finish('skip');
      }
    });
  }

  // ── Full-screen screenshot: pinch, drag, double-tap ─────────────────────

  var lightbox = (function () {
    var root = document.getElementById('lightbox');
    var image = document.getElementById('lightbox-img');
    var closeButton = document.getElementById('lightbox-close');

    var MAX_SCALE = 5;
    var DOUBLE_TAP_SCALE = 2.5;

    var scale = 1;
    var x = 0;
    var y = 0;
    var pointers = {};
    var pinchStart = null;
    var lastTap = 0;
    var open = false;

    function apply(animated) {
      image.style.transition = animated ? 'transform 0.28s cubic-bezier(0.22, 0.61, 0.36, 1)' : 'none';
      image.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')';
      root.classList.toggle('is-zoomed', scale > 1.01);
    }

    /** Where the picture really sits inside its box under `object-fit: contain`. */
    function contentRect(element) {
      var box = element.getBoundingClientRect();
      var natural = element.naturalWidth / element.naturalHeight;
      if (!natural || !isFinite(natural)) return box;
      var boxRatio = box.width / box.height;
      var width = natural > boxRatio ? box.width : box.height * natural;
      var height = natural > boxRatio ? box.width / natural : box.height;
      return {
        left: box.left + (box.width - width) / 2,
        top: box.top + (box.height - height) / 2,
        width: width,
        height: height,
      };
    }

    /** Keeps the picture from being dragged off the screen. */
    function clampPan() {
      var box = image.getBoundingClientRect();
      var width = image.offsetWidth * scale;
      var height = image.offsetHeight * scale;
      var slackX = Math.max(0, (width - window.innerWidth) / 2);
      var slackY = Math.max(0, (height - window.innerHeight) / 2);
      x = clamp(x, -slackX, slackX);
      y = clamp(y, -slackY, slackY);
      return box;
    }

    function reset() {
      scale = 1;
      x = 0;
      y = 0;
    }

    function openFrom(button) {
      var thumb = button.querySelector('img');
      image.src = thumb.currentSrc || thumb.src;
      image.alt = thumb.alt;
      root.hidden = false;
      open = true;
      reset();
      apply(false);

      // Fly out of the thumbnail: start on top of it, then settle into place.
      var from = contentRect(thumb);
      var to = contentRect(image);
      if (to.width > 0 && from.width > 0) {
        scale = from.width / to.width;
        x = from.left + from.width / 2 - (to.left + to.width / 2);
        y = from.top + from.height / 2 - (to.top + to.height / 2);
        apply(false);
        // Two frames: one to land the start pose, one to animate away from it.
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            reset();
            apply(true);
            root.classList.add('is-open');
          });
        });
      } else {
        root.classList.add('is-open');
      }

      document.body.style.overflow = 'hidden';
      Bridge.post({ type: 'zoom', open: true });
    }

    function close() {
      if (!open) return;
      open = false;
      Bridge.post({ type: 'zoom', open: false });
      root.classList.remove('is-open', 'is-zoomed');
      window.setTimeout(function () {
        if (open) return;
        root.hidden = true;
        image.removeAttribute('src');
      }, 260);
    }

    function distance(a, b) {
      return Math.hypot(a.x - b.x, a.y - b.y);
    }

    function pointerList() {
      return Object.keys(pointers).map(function (id) { return pointers[id]; });
    }

    root.addEventListener('pointerdown', function (event) {
      if (event.target === closeButton || closeButton.contains(event.target)) return;
      root.setPointerCapture(event.pointerId);
      pointers[event.pointerId] = { x: event.clientX, y: event.clientY };
      var list = pointerList();
      if (list.length === 2) {
        pinchStart = {
          distance: distance(list[0], list[1]),
          scale: scale,
          x: x,
          y: y,
          midX: (list[0].x + list[1].x) / 2,
          midY: (list[0].y + list[1].y) / 2,
        };
      }
    });

    root.addEventListener('pointermove', function (event) {
      if (!pointers[event.pointerId]) return;
      var previousPoint = pointers[event.pointerId];
      var moved = { x: event.clientX, y: event.clientY };
      pointers[event.pointerId] = moved;
      var list = pointerList();

      if (list.length >= 2 && pinchStart) {
        var current = distance(list[0], list[1]);
        var factor = current / (pinchStart.distance || 1);
        var wanted = clamp(pinchStart.scale * factor, 1, MAX_SCALE);
        // Zoom around the point between the fingers, so the picture does not
        // slide out from under them.
        var ratio = wanted / pinchStart.scale;
        var centreX = pinchStart.midX - window.innerWidth / 2;
        var centreY = pinchStart.midY - window.innerHeight / 2;
        scale = wanted;
        x = centreX - (centreX - pinchStart.x) * ratio;
        y = centreY - (centreY - pinchStart.y) * ratio;
        clampPan();
        apply(false);
        return;
      }

      if (list.length === 1 && scale > 1.01) {
        x += moved.x - previousPoint.x;
        y += moved.y - previousPoint.y;
        clampPan();
        apply(false);
      }
    });

    function endPointer(event) {
      delete pointers[event.pointerId];
      if (pointerList().length < 2) pinchStart = null;
      if (scale <= 1.01) {
        reset();
        apply(true);
      }
    }

    root.addEventListener('pointerup', function (event) {
      var wasSingle = pointerList().length === 1;
      endPointer(event);
      if (!wasSingle) return;

      var now = Date.now();
      if (now - lastTap < 300) {
        lastTap = 0;
        toggleZoom(event.clientX, event.clientY);
        return;
      }
      lastTap = now;
      // A plain tap only dismisses while the picture is not zoomed, so panning
      // stays safe. Waited out so a double-tap is not read as two taps.
      window.setTimeout(function () {
        if (lastTap !== now) return;
        if (scale <= 1.01) close();
      }, 300);
    });

    root.addEventListener('pointercancel', endPointer);

    function toggleZoom(pointX, pointY) {
      if (scale > 1.01) {
        reset();
      } else {
        var centreX = pointX - window.innerWidth / 2;
        var centreY = pointY - window.innerHeight / 2;
        scale = DOUBLE_TAP_SCALE;
        x = -centreX * (DOUBLE_TAP_SCALE - 1);
        y = -centreY * (DOUBLE_TAP_SCALE - 1);
        clampPan();
      }
      apply(true);
    }

    root.addEventListener('dblclick', function (event) {
      toggleZoom(event.clientX, event.clientY);
    });

    // A trackpad or mouse wheel zooms too, for anyone reading this on a laptop.
    root.addEventListener(
      'wheel',
      function (event) {
        if (!open) return;
        event.preventDefault();
        var wanted = clamp(scale * (event.deltaY < 0 ? 1.12 : 0.89), 1, MAX_SCALE);
        var ratio = wanted / scale;
        var centreX = event.clientX - window.innerWidth / 2;
        var centreY = event.clientY - window.innerHeight / 2;
        scale = wanted;
        x = centreX - (centreX - x) * ratio;
        y = centreY - (centreY - y) * ratio;
        if (scale <= 1.01) reset();
        clampPan();
        apply(false);
      },
      { passive: false }
    );

    closeButton.addEventListener('click', close);

    return {
      open: openFrom,
      close: close,
      isOpen: function () { return open; },
    };
  })();

  // ── What Flutter can call ───────────────────────────────────────────────

  window.Guide = {
    // The system back gesture: the picture first, then the way back.
    previous: function () {
      if (lightbox.isOpen()) {
        lightbox.close();
        return true;
      }
      return previous();
    },
    closeImage: function () { lightbox.close(); },
    goTo: function (id) { return typeof id === 'string' ? push(id) : false; },
    home: goHome,
    setTheme: function (theme) { applyTheme(theme); },
    getState: function () {
      var top = stack[stack.length - 1];
      return { index: depth(), screen: top ? top.id : null, total: total, last: false, platform: platform };
    },
    // Kept for app versions that predate the screens; the button does this now.
    next: function () { return false; },
  };

  // ── Go ──────────────────────────────────────────────────────────────────

  function build() {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.title = ownScreen ? t(screenDef(ownScreen).title) : t('guide_title');

    document.getElementById('brand-name').textContent = APP_NAME;
    document.getElementById('back-label').textContent = t('back');
    navBack.setAttribute('aria-label', t('back'));
    document.getElementById('lightbox-hint-text').textContent = t('pinch_hint');
    document.getElementById('lightbox-close').setAttribute('aria-label', t('done'));

    // The guide can be closed at any time. The walkthrough cannot be skipped:
    // its button is the only way through, so every page is seen once.
    exitButton.hidden = !Bridge.available || isOnboarding;
    exitButton.innerHTML = icon('close');
    exitButton.setAttribute('aria-label', t('done'));

    app.classList.remove('is-loading');
  }

  build();
  wire();
  push(firstScreen, false);

  // A support link can open the guide straight on the screen it is about, with
  // the first one still behind it to go back to.
  var deepLink = params.get('screen');
  if (deepLink && deepLink !== firstScreen) push(deepLink, false);

  Bridge.post({ type: 'ready', total: total, index: depth(), lang: lang, platform: platform });

  // The recordings are only reached a few taps in, so they are asked about
  // once everything on the first screen has arrived — on a slow line the first
  // page does not share the connection with requests it does not need yet.
  if (document.readyState === 'complete') findVideos();
  else window.addEventListener('load', findVideos);
})();
