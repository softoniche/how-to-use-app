// The guide itself: which screens exist and what is on them.
//
// It opens in one of two ways. On a fresh install (`mode=onboarding`) it is a
// short story — `welcome`, four swipeable pages, each showing one thing the app
// does, ending on "Get started". Opened later from Settings it is `home`, one
// page to scroll: what the app does, how it works, and why it is safe. Both lead
// to connecting an account, which is its own set of screens. Every piece of text
// is a string id from i18n.js, so a screen is written once and reads in all
// eleven languages.
//
// To change the guide, edit this file (and tools/sync_translations.py for new
// wording) — nothing else needs to be touched.
//
//   tone   primary | success | info      the accent the screen is painted in
//   full   true when a screen, block, page or item belongs to the full guide
//          only. With ?full=0 — what the app asks for when its extra features
//          are switched off — everything marked `full` disappears.
//   lite   the other way round: shown only with ?full=0.
//   platform  'android' or 'ios' on a block, an option or a slide, when it
//          applies to only one of them. In a video or image path, {platform} is
//          filled in instead, so the two phones are shown their own pictures.
//
// Blocks, in the order they are drawn:
//   story     swipeable full-height pages: a title, one line and a scene.
//             `cta` on the last page names its button.
//   hero      a big heading, its sentence, and small reassurance badges
//   showcase  feature cards, each with a live picture of what the app does
//   options   big tappable cards that open another screen (`go`);
//             `style: 'choice'` draws each as a question with "See the steps"
//   trust     the privacy panel
//   video     "Watch the video" — plays inline, hides itself if there is no file
//   slides    one screenshot at a time, with ‹ › and a numbered dot per step
//   steps     numbered instructions, each with an optional screenshot
//   list      icon + title + description rows, each with an optional screenshot
//   line      one short sentence with an icon, quiet, centred
//   faq       questions that open to their answer
//   done      the "Got it" button that returns to where reading started
//
// Scenes (`scene` on a story page or a showcase item) are drawn by app.js.
// The first-launch story: accounts · recovered · unseen · ghost_mode.
// The home page's cards: deleted · status · ticks.

window.GUIDE_CONTENT = (function () {
  // The three things to know before connecting, in order.
  var journey = [
    { title: 'connect_title', desc: 'journey_connect_desc' },
    { title: 'ready_open_title', desc: 'ready_open_desc' },
    { title: 'saved_open_title', desc: 'saved_open_desc' },
  ];

  // What someone about to link their account worries about, answered before
  // they have to ask.
  var faq = {
    type: 'faq',
    label: 'faq_title',
    items: [
      { q: 'faq_safe_q', a: 'faq_safe_a' },
      { q: 'faq_phone_q', a: 'faq_phone_a' },
      { q: 'faq_notice_q', a: 'faq_notice_a' },
      { q: 'faq_loading_q', a: 'faq_loading_a' },
    ],
  };

  var connectOption = {
    type: 'options',
    items: [{ icon: 'link', title: 'home_connect_title', desc: 'home_connect_desc', go: 'connect', accent: true }],
  };

  var badges = [
    { icon: 'shield-check', text: 'trust_official_title' },
    { icon: 'lock', text: 'trust_local_title', full: true },
    { icon: 'phone', text: 'privacy_device_title', lite: true },
  ];

  return {
    // Where the guide opens: `home` from Settings, `onboarding` on a fresh
    // install. ?screen=<id> can open it somewhere else.
    home: 'home',
    onboarding: 'welcome',

    screens: {
      // ── First launch: four pages, then on to the app. ──
      // Short, like the store's best: a big promise on top, two phones showing
      // it under it, one button. What people install the app for comes first
      // (several accounts), then the three things it does for them, and the
      // last page names what its button starts. In a title or a subtitle, the
      // words between *stars* are highlighted: keep them on what the user
      // would lose or be seen doing, not on the feature's name. There is no
      // "Skip": every page is seen once.
      //
      // Each scene is drawn in app.js on a fixed 360-wide board that is scaled
      // to the room the page has, so every phone looks the same.
      welcome: {
        tone: 'primary',
        label: 'guide_title',
        blocks: [
          {
            type: 'story',
            pages: [
              { full: true, scene: 'accounts', title: 'ob_accounts_title', subtitle: 'ob_accounts_desc' },
              { full: true, scene: 'recovered', title: 'ob_recover_title', subtitle: 'ob_recover_desc' },
              { full: true, scene: 'unseen', title: 'ob_status_title', subtitle: 'ob_status_desc' },
              { full: true, scene: 'ghost_mode', title: 'ob_ghost_title', subtitle: 'ob_ghost_desc', cta: 'ob_connect_cta' },
              // With the extra features off this is the only page: nothing is
              // recovered then, so it promises nothing about it.
              { lite: true, scene: 'privacy', title: 'ob_privacy_title', subtitle: 'ob_privacy_desc', go: 'connect' },
            ],
          },
        ],
      },

      // ── From Settings: everything on one page to scroll. ──
      home: {
        tone: 'primary',
        label: 'guide_title',
        blocks: [
          { type: 'hero', title: 'hero_title', subtitle: 'hero_subtitle', badges: badges, full: true },
          { type: 'hero', title: 'hero_title_lite', subtitle: 'hero_subtitle_lite', badges: badges, lite: true },
          {
            type: 'showcase',
            full: true,
            items: [
              { scene: 'deleted', title: 'feature_deleted', desc: 'show_deleted_desc', go: 'saved' },
              { scene: 'status', title: 'feature_status_download', desc: 'show_status_desc', go: 'statuses' },
              { scene: 'ticks', title: 'feature_ticks', desc: 'show_ticks_desc', go: 'toolbar' },
            ],
          },
          { type: 'steps', label: 'journey_title', full: true, items: journey },
          connectOption,
          {
            type: 'trust',
            icon: 'shield-check',
            title: 'trust_title',
            items: [
              { icon: 'link', title: 'trust_official_title', desc: 'trust_official_desc' },
              { icon: 'lock', title: 'trust_local_title', desc: 'trust_local_desc', full: true },
              { icon: 'phone', title: 'privacy_device_title', desc: 'privacy_device_desc', lite: true },
              { icon: 'shield', title: 'privacy_control_title', desc: 'trust_control_desc' },
            ],
          },
        ],
      },

      // ── Connecting · which of the two flows is theirs. ──
      // A title, the two questions, one line of reassurance, and the questions
      // people ask — nothing else, so the choice is the only thing to read.
      connect: {
        tone: 'primary',
        // The same words the user tapped, so the answer plainly belongs to it.
        title: 'home_connect_title',
        blocks: [
          {
            type: 'options',
            style: 'choice',
            items: [
              { icon: 'phone', title: 'connect_here_q', desc: 'connect_here_how', go: 'connect_here' },
              { icon: 'devices', title: 'connect_other_q', desc: 'connect_qr_desc', go: 'connect_other' },
            ],
          },
          { type: 'line', icon: 'lock', text: 'connect_safe_line' },
          faq,
        ],
      },

      // ── Connecting · the account is on this phone: log in with the number. ──
      // `bar`: the title sits in the top bar, between back and close, and the
      // steps start at the top of the screen.
      connect_here: {
        tone: 'primary',
        title: 'connect_phone_title',
        bar: true,
        blocks: [
          // Every tap, as a picture of the phone reading this, with the place to
          // tap outlined, numbered and pointed at. Both phones start at the
          // number screen; they part ways at the menu that leads to Linked
          // devices (⋮ on Android, the Settings tab on iOS) and at the paste.
          {
            type: 'slides',
            items: [
              { image: 'assets/img/connection-steps/{platform}/01-enter-number.jpg', text: 'step_enter_number' },
              { image: 'assets/img/connection-steps/{platform}/02-open-whatsapp.jpg', text: 'step_open_with_whatsapp' },
              { image: 'assets/img/connection-steps/android/03-linked-devices.jpg', text: 'step_linked_devices_android', platform: 'android' },
              { image: 'assets/img/connection-steps/ios/03-linked-devices.jpg', text: 'step_linked_devices_ios', platform: 'ios' },
              { image: 'assets/img/connection-steps/{platform}/04-link-a-device.jpg', text: 'step_link_a_device' },
              { image: 'assets/img/connection-steps/{platform}/05-link-with-number.jpg', text: 'step_link_with_number' },
              { image: 'assets/img/connection-steps/android/06-paste-code.jpg', text: 'step_paste_code_keyboard', platform: 'android' },
              { image: 'assets/img/connection-steps/ios/06-paste-code.jpg', text: 'step_paste_code_ios', platform: 'ios' },
            ],
          },
          // {platform} is android or ios, so each phone is shown its own
          // recording. Drop the file in and the card appears by itself; while
          // there is none, nobody sees a button that does nothing. Under the
          // steps, so the way on is the first thing on the screen.
          { type: 'video', src: 'assets/video/{platform}/connect-this-phone.mp4' },
        ],
      },

      // ── Connecting · the account is on another phone: scan the QR code. ──
      // The same stepper as above. The first picture is this phone; the rest
      // are the other one, shown on the reader's own platform (the caption
      // names both ways into Linked devices, since the other phone may not be).
      connect_other: {
        tone: 'primary',
        title: 'connect_qr_title',
        bar: true,
        blocks: [
          {
            type: 'slides',
            items: [
              { image: 'assets/img/connection-steps/{platform}/qr-01-log-in-with-qr.jpg', text: 'qr_step_open' },
              { image: 'assets/img/connection-steps/{platform}/qr-02-linked-devices.jpg', text: 'qr_step_linked' },
              { image: 'assets/img/connection-steps/{platform}/qr-03-link-a-device.jpg', text: 'step_link_a_device' },
              { image: 'assets/img/connection-steps/{platform}/qr-04-scan.jpg', text: 'qr_step_scan' },
            ],
          },
          { type: 'video', src: 'assets/video/{platform}/connect-other-phone.mp4' },
        ],
      },

      // ── The three feature pages, opened from the home page's cards. ──
      // The same stepper as connecting: the title in the top bar, then one
      // picture of the app's own screen and one sentence per tap. A page with
      // a single picture has no arrows to page through, just "Got it".

      // Where deleted and edited messages end up.
      saved: {
        full: true,
        tone: 'primary',
        title: 'toolbar_saved_title',
        bar: true,
        blocks: [
          { type: 'slides', items: [{ image: 'assets/img/features/saved-messages.jpg', text: 'feat_saved_step' }] },
          { type: 'done' },
        ],
      },

      // Saving a status.
      statuses: {
        full: true,
        tone: 'primary',
        title: 'status_title',
        bar: true,
        blocks: [
          {
            type: 'slides',
            items: [
              { image: 'assets/img/features/status-tab.jpg', text: 'feat_status_tab' },
              { image: 'assets/img/features/status-save.jpg', text: 'feat_status_save' },
            ],
          },
        ],
      },

      // The buttons on top of the account: Ghost mode first, since the card
      // that opens this page is the one about blue ticks.
      toolbar: {
        full: true,
        tone: 'primary',
        title: 'toolbar_title',
        bar: true,
        blocks: [
          {
            type: 'slides',
            items: [
              { image: 'assets/img/features/ghost-mode.jpg', text: 'feat_ghost_step' },
              { image: 'assets/img/features/saved-messages.jpg', text: 'feat_saved_step' },
              { image: 'assets/img/features/lock-keyboard.jpg', text: 'toolbar_lock_how' },
            ],
          },
        ],
      },
    },
  };
})();

// Line icons, drawn on a 24×24 grid. Stroked rather than filled so one set
// works at every size and follows the accent colour of the screen it sits on.
window.GUIDE_ICONS = {
  shield: '<path d="M12 3.2l7 2.6v5.6c0 4.3-2.9 7.5-7 8.9-4.1-1.4-7-4.6-7-8.9V5.8l7-2.6z"/>',
  'shield-check': '<path d="M12 3.2l7 2.6v5.6c0 4.3-2.9 7.5-7 8.9-4.1-1.4-7-4.6-7-8.9V5.8l7-2.6z"/><path d="M9.2 11.9l2.1 2.1 3.9-4.2"/>',
  phone: '<rect x="7" y="2.6" width="10" height="18.8" rx="2.6"/><path d="M10.6 18.6h2.8"/>',
  devices: '<rect x="2.8" y="4.4" width="9.4" height="15.2" rx="2.4"/><rect x="14.6" y="8.4" width="6.6" height="11.2" rx="2"/><path d="M6.4 17.2h2.2"/><path d="M17.2 17h1.4"/>',
  moon: '<path d="M20.2 14.8A8.6 8.6 0 0 1 9.2 3.8a8.6 8.6 0 1 0 11 11z"/>',
  clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.2V12l3.2 1.9"/>',
  download: '<path d="M12 3.8v10.4"/><path d="M8 10.3l4 4 4-4"/><path d="M5 19.4h14"/>',
  restore: '<path d="M20.3 12a8.4 8.4 0 1 1-2.6-6.1"/><path d="M20.4 4.2v4.7h-4.7"/>',
  lock: '<rect x="4.8" y="10.4" width="14.4" height="10.2" rx="2.6"/><path d="M8.4 10.4V7.7a3.6 3.6 0 0 1 7.2 0v2.7"/>',
  link: '<path d="M10.4 13.6a3.9 3.9 0 0 0 5.6 0l2.4-2.4a3.9 3.9 0 0 0-5.6-5.6l-1.3 1.3"/><path d="M13.6 10.4a3.9 3.9 0 0 0-5.6 0l-2.4 2.4a3.9 3.9 0 0 0 5.6 5.6l1.3-1.3"/>',
  bookmark: '<path d="M6.8 4.6h10.4v15.4L12 16.4l-5.2 3.6V4.6z"/>',
  bulb: '<path d="M12 3.2a5.9 5.9 0 0 1 3.6 10.6c-.6.5-1 1.2-1.1 2H9.5c-.1-.8-.5-1.5-1.1-2A5.9 5.9 0 0 1 12 3.2z"/><path d="M9.7 18.6h4.6"/><path d="M10.7 21h2.6"/>',
  sliders: '<path d="M4 8.5h7.9"/><path d="M16.5 8.5h3.5"/><path d="M4 15.5h3.5"/><path d="M12.1 15.5H20"/><circle cx="14.2" cy="8.5" r="2.3"/><circle cx="9.8" cy="15.5" r="2.3"/>',
  play: '<path d="M8.4 5.4l10 6.6-10 6.6z"/>',
  check: '<path d="M5.2 12.4l4.6 4.6L18.8 7.6"/>',
  arrow: '<path d="M4.6 12h13.8"/><path d="M13 6.5l5.5 5.5-5.5 5.5"/>',
  'arrow-down': '<path d="M12 4.6v13.8"/><path d="M6.5 13l5.5 5.5 5.5-5.5"/>',
  close: '<path d="M6.2 6.2l11.6 11.6"/><path d="M17.8 6.2L6.2 17.8"/>',
  chevron: '<path d="M9.6 5.6l6.4 6.4-6.4 6.4"/>',
  'eye-off': '<path d="M10.6 6A9.8 9.8 0 0 1 12 5.8c5.4 0 9.2 6.2 9.2 6.2a16 16 0 0 1-2.4 3"/><path d="M6.4 7.6A16 16 0 0 0 2.8 12s3.8 6.2 9.2 6.2a9 9 0 0 0 4.4-1.2"/><path d="M3.5 3.5l17 17"/><path d="M10 10a2.7 2.7 0 0 0 4 4"/>',
  ghost: '<path d="M5 20V11a7 7 0 0 1 14 0v9l-2.3-1.6L14.3 20 12 18.4 9.7 20l-2.4-1.6L5 20z"/><circle cx="9.5" cy="11" r="0.6"/><circle cx="14.5" cy="11" r="0.6"/>',
  blocked: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
  video: '<rect x="2.8" y="6.2" width="12.8" height="11.6" rx="2.6"/><path d="M15.6 10.4l5.6-3.4v10l-5.6-3.4"/>',
  call: '<path d="M6.4 3.6h3l1.6 4.2-2.2 1.5a11 11 0 0 0 5.9 5.9l1.5-2.2 4.2 1.6v3a1.8 1.8 0 0 1-1.9 1.8A16.6 16.6 0 0 1 4.6 5.5a1.8 1.8 0 0 1 1.8-1.9z"/>',
  ticks: '<path d="M1.8 12.6l3.6 3.6 7.4-8.4"/><path d="M10.4 16.2l1 .6 7.4-9"/>',
  'zoom-in':'<circle cx="10.8" cy="10.8" r="6.6"/><path d="M15.6 15.6l4.4 4.4"/><path d="M10.8 8.2v5.2"/><path d="M8.2 10.8h5.2"/>',
};
