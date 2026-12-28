(() => {
  const socket = io({
    transports: ['websocket', 'polling'],
    upgrade: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2500,
    reconnectionDelayMax: 12000,
    randomizationFactor: 0.5
  });
  let currentRoomId = null;

  const I18N = {
    en: {
      online: 'online',
      quietZoneMsg: 'You are temporarily in the Quiet Zone due to reports.',
      heroTitle: 'Talk to a random stranger, instantly.',
      heroSub: 'Text only. Free forever. Zero signup.',
      strangersOnline: 'strangers online now',
      startChatting: 'Start chatting',
      zeroHistory: 'Private & Ephemeral',
      check1: 'No account needed',
      check2: 'Temporary chats',
      check3: 'Auto-deleted on exit',
      heroFootnote: 'Every chat vanishes as soon as you both leave. Reported sessions may be reviewed for community safety. Ages 18+ only.',
      faqTitle: 'Frequently Asked Questions',
      faq1Q: 'Is Two Strangers BD Live free with no signup?',
      faq1A: 'Yes, Two Strangers BD Live is 100% free and requires no account, email, or phone number.',
      faq2Q: 'Are my chat messages saved anywhere?',
      faq2A: 'No. Conversations are ephemeral and deleted immediately when either user leaves.',
      faq3Q: 'Can I match with Bangladesh or Worldwide users?',
      faq3A: 'Yes! On the setup screen you can choose Worldwide or Only Bangladesh and optionally add shared interest tags.',
      beforeYouStart: 'Quick Chat Rules',
      r1: 'You must be 18 or older to chat here.',
      r2: 'No harassment, threats, bullying, or hate speech.',
      r3: 'Keep it clean—no explicit or sexual content.',
      r4: 'Avoid sharing phone numbers, links, or personal info.',
      r5: 'No promotions, scams, or spam links.',
      r6: 'Report rule breakers anytime to keep chats safe.',
      whoToMeet: 'Who do you want to meet?',
      regionGlobal: 'Worldwide',
      regionBD: 'Only Bangladesh',
      matchInterests: 'Match by interests',
      matchInterestsSub: 'Meet people who like what you like',
      addBtn: 'Add',
      backHome: 'Back to home',
      endChat: 'End chat',
      reportStranger: 'Report stranger',
      blockStranger: 'Block & skip',
      saveChat: 'Save chat (.txt)',
      friendsMenu: 'Friends',
      settingsTitle: 'Settings',
      darkMode: 'Dark mode',
      lookingForStranger: 'Looking for someone to chat with...',
      cancel: 'Cancel',
      strangerTyping: 'Stranger is typing...',
      next: 'Next',
      confirmNext: 'Sure?',
      agePopupTitle: 'Confirm you are 18+',
      ageCheckText: 'I am <strong>18 or older</strong> and agree to the rules,',
      andWord: 'and',
      ageError: 'Please check the box to confirm you are 18 or older.',
      continueToChat: 'Start chatting',
      reportModalTitle: 'Report stranger',
      reportDesc: 'Select a reason. This will immediately end your current chat.',
      reasonHarassment: 'Harassment or hate speech',
      reasonNSFW: 'Sexual / explicit content',
      reasonSpam: 'Spam or scam links',
      reasonUnderage: 'Underage user',
      submitReport: 'Report & leave',
      statusSearching: 'Looking for a stranger...',
      statusConnected: 'Chatting with a stranger',
      statusReconnecting: 'Reconnecting...',
      statusDisconnected: 'Stranger disconnected',
      matchedNotice: 'Connected with a random stranger. Say hi!',
      matchedShared: 'Shared interests:',
      strangerLeft: 'Stranger has disconnected.',
      reportSent: 'Report submitted. You have been disconnected.',
      warnRateLimit: 'You are sending messages too fast. Please slow down.',
      warnProfanity: 'Warning: Your message was not sent because it contains restricted words.',
      findNewStranger: 'Find new stranger',
      inputPlaceholder: 'Type a message',
      inputPlaceholderOff: 'Chat ended. Click Next to find someone new.'
    },
    bn: {
      online: 'অনলাইন',
      quietZoneMsg: 'রিপোর্টের কারণে আপনি সাময়িকভাবে Quiet Zone-এ আছেন।',
      heroTitle: 'একজন অপরিচিত মানুষের সাথে কথা বলুন।',
      heroSub: 'শুধুমাত্র টেক্সট। কোনো সাইন-আপ নেই।',
      strangersOnline: 'জন এখন অনলাইনে আছেন',
      startChatting: 'চ্যাট শুরু করুন',
      zeroHistory: 'প্রাইভেট ও ইফেমেরাল',
      check1: 'কোনো অ্যাকাউন্ট লাগে না',
      check2: 'সাময়িক চ্যাট',
      check3: 'বের হলেই মুছে যায়',
      heroFootnote: 'দুজন চ্যাট ছেড়ে বের হলেই সব মেসেজ মুছে যায়। নিরাপত্তার জন্য রিপোর্ট করা চ্যাট পর্যালোচনা করা হতে পারে। শুধুমাত্র ১৮+।',
      faqTitle: 'সাধারণ জিজ্ঞাসা (FAQ)',
      faq1Q: 'Two Strangers BD কি ফ্রি এবং সাইন-আপ লাগে?',
      faq1A: 'হ্যাঁ, এটি ১০০% ফ্রি এবং কোনো অ্যাকাউন্ট, ইমেইল বা ফোন নম্বর লাগে না।',
      faq2Q: 'আমার চ্যাটের মেসেজ কি কোথাও সেভ থাকে?',
      faq2A: 'না। যে কেউ চ্যাট ছাড়লেই মেসেজ সাথে সাথে মুছে যায়।',
      faq3Q: 'বাংলাদেশ বা বিশ্বব্যাপী ম্যাচ করা যাবে?',
      faq3A: 'হ্যাঁ! সেটআপ স্ক্রিন থেকে Worldwide বা Only Bangladesh এবং পছন্দের টপিক বেছে নিতে পারবেন।',
      beforeYouStart: 'চ্যাট শুরুর নিয়মাবলী',
      r1: 'এখানে চ্যাট করতে আপনার বয়স ১৮ বা তার বেশি হতে হবে।',
      r2: 'কোনো হয়রানি, হুমকি বা গালিগালাজ করা যাবে না।',
      r3: 'শালীন থাকুন—কোনো অশ্লীল কনটেন্ট দেবেন না।',
      r4: 'ফোন নম্বর, লিংক বা ব্যক্তিগত তথ্য শেয়ার করা থেকে বিরত থাকুন।',
      r5: 'কোনো প্রমোশন, স্ক্যাম বা স্প্যাম লিংক নিষিদ্ধ।',
      r6: 'নিয়ম ভাঙলে যেকোনো সময় রিপোর্ট করুন।',
      whoToMeet: 'কার সাথে কথা বলতে চান?',
      regionGlobal: 'Worldwide',
      regionBD: 'Only Bangladesh',
      matchInterests: 'পছন্দের টপিকে ম্যাচ করুন',
      matchInterestsSub: 'একই আগ্রহের মানুষের সাথে কথা বলুন',
      addBtn: 'যোগ করুন',
      backHome: 'হোমে ফিরে যান',
      endChat: 'চ্যাট শেষ করুন',
      reportStranger: 'রিপোর্ট করুন',
      blockStranger: 'ব্লক ও স্কিপ',
      saveChat: 'চ্যাট সেভ করুন (.txt)',
      friendsMenu: 'বন্ধুরা (Friends)',
      settingsTitle: 'সেটিংস',
      darkMode: 'ডার্ক মোড',
      lookingForStranger: 'কথা বলার জন্য কাউকে খোঁজা হচ্ছে...',
      cancel: 'বাতিল',
      strangerTyping: 'অপরিচিত ব্যক্তি টাইপ করছেন...',
      next: 'পরবর্তী',
      confirmNext: 'নিশ্চিত?',
      agePopupTitle: 'আপনার বয়স ১৮+ নিশ্চিত করুন',
      ageCheckText: 'আমার বয়স <strong>১৮ বা তার বেশি</strong> এবং আমি নিয়মাবলী,',
      andWord: 'এবং',
      ageError: 'বয়স ১৮+ নিশ্চিত করতে অনুগ্রহ করে বক্সে টিক দিন।',
      continueToChat: 'চ্যাট শুরু করুন',
      reportModalTitle: 'রিপোর্ট করুন',
      reportDesc: 'কারণ নির্বাচন করুন। এতে বর্তমান চ্যাটটি সাথে সাথে বন্ধ হয়ে যাবে।',
      reasonHarassment: 'হয়রানি বা অশালীন ভাষা',
      reasonNSFW: 'অশ্লীল / অনুপযুক্ত কনটেন্ট',
      reasonSpam: 'স্প্যাম বা স্ক্যাম লিংক',
      reasonUnderage: 'অপ্রাপ্তবয়স্ক ব্যবহারকারী',
      submitReport: 'রিপোর্ট ও বিদায়',
      statusSearching: 'অপরিচিত কাউকে খোঁজা হচ্ছে...',
      statusConnected: 'অপরিচিত ব্যক্তির সাথে চ্যাট চলছে',
      statusReconnecting: 'রিকানেক্ট হচ্ছে...',
      statusDisconnected: 'সংযোগ বিচ্ছিন্ন হয়েছে',
      matchedNotice: 'একজন অপরিচিত ব্যক্তির সাথে সংযোগ হয়েছে। হ্যালো বলুন!',
      matchedShared: 'কমন টপিক:',
      strangerLeft: 'অপরিচিত ব্যক্তি চ্যাট ছেড়ে চলে গেছেন।',
      reportSent: 'রিপোর্ট জমা হয়েছে এবং চ্যাট বিচ্ছিন্ন করা হয়েছে।',
      warnRateLimit: 'আপনি খুব দ্রুত মেসেজ পাঠাচ্ছেন। একটু ধীরে লিখুন।',
      warnProfanity: 'সতর্কবার্তা: আপত্তিকর শব্দ থাকায় আপনার মেসেজটি পাঠানো হয়নি।',
      findNewStranger: 'নতুন কাউকে খুঁজুন',
      inputPlaceholder: 'মেসেজ লিখুন',
      inputPlaceholderOff: 'চ্যাট শেষ। নতুন কাউকে খুঁজতে Next চাপুন।'
    }
  };

  const ICEBREAKERS = {
    en: [
      'Hey! How is your day going?',
      'Tea or coffee — which side are you on?',
      'What movie or series did you enjoy lately?',
      'Night owl or early bird?',
      'What song is stuck in your head right now?'
    ],
    bn: [
      'হ্যালো! দিনকাল কেমন যাচ্ছে?',
      'চা নাকি কফি — কোনটা বেশি পছন্দ?',
      'সম্প্রতি দেখা সবচেয়ে ভালো মুভি কোনটা?',
      'রাত জাগা মানুষ নাকি সকালের পাখি?',
      'বৃষ্টির দিনে খিচুড়ি নাকি ঝালমুড়ি?'
    ]
  };

  let lang = localStorage.getItem('tsbd_lang') || 'en';
  let theme = localStorage.getItem('tsbd_theme') || 'light';
  let soundEnabled = localStorage.getItem('tsbd_sound') !== 'false';
  let ageVerified = sessionStorage.getItem('tsbd_age_ok') !== 'false';

  let selectedRegion = 'global';
  let interests = [];
  let chatState = 'lobby'; // 'lobby' | 'setup' | 'searching' | 'connected' | 'disconnected'
  let sessionLog = [];
  let skipConfirmPending = false;
  let skipConfirmTimeout = null;
  let typingTimeout = null;
  let isCurrentlyTyping = false;
  let quietCountdownInterval = null;
  let reconnectSafetyTimer = null;

  const el = {
    topFloating: document.getElementById('topFloating'),
    langToggle: document.getElementById('langToggle'),
    langLabel: document.getElementById('langLabel'),
    themeToggle: document.getElementById('themeToggle'),
    sunIcon: document.getElementById('sunIcon'),
    moonIcon: document.getElementById('moonIcon'),
    quietZoneBanner: document.getElementById('quietZoneBanner'),
    quietZoneTimer: document.getElementById('quietZoneTimer'),

    landingView: document.getElementById('landingView'),
    setupView: document.getElementById('setupView'),
    chatView: document.getElementById('chatView'),
    homeNativeAdMount: document.getElementById('homeNativeAdMount'),
    setupNativeAdMount: document.getElementById('setupNativeAdMount'),

    onlineCount: document.getElementById('onlineCount'),
    chatOnlineCount: document.getElementById('chatOnlineCount'),
    goToSetupBtn: document.getElementById('goToSetupBtn'),
    goToSetupArrowBtn: document.getElementById('goToSetupArrowBtn'),
    backToHomeBtn: document.getElementById('backToHomeBtn'),

    regionBtns: document.querySelectorAll('.region-pill-btn'),
    toggleInterestsBtn: document.getElementById('toggleInterestsBtn'),
    interestsDrawer: document.getElementById('interestsDrawer'),
    interestInput: document.getElementById('interestInput'),
    tagsList: document.getElementById('tagsList'),
    quickChips: document.querySelectorAll('.chip'),
    startFromSetupBtn: document.getElementById('startFromSetupBtn'),

    statusDot: document.getElementById('statusDot'),
    chatStatusTitle: document.getElementById('chatStatusTitle'),
    chatRegionBadge: document.getElementById('chatRegionBadge'),
    chatMenuBtn: document.getElementById('chatMenuBtn'),
    chatMenuDropdown: document.getElementById('chatMenuDropdown'),
    menuBackHome: document.getElementById('menuBackHome'),
    menuEndChat: document.getElementById('menuEndChat'),
    menuReport: document.getElementById('menuReport'),
    menuBlock: document.getElementById('menuBlock'),
    menuSaveChat: document.getElementById('menuSaveChat'),
    menuOpenSettings: document.getElementById('menuOpenSettings'),
    settingsModal: document.getElementById('settingsModal'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    themeSegBtns: document.querySelectorAll('.theme-seg-btn'),
    sheetRegionRow: document.getElementById('sheetRegionRow'),
    sheetRegionVal: document.getElementById('sheetRegionVal'),
    sheetInterestsRow: document.getElementById('sheetInterestsRow'),
    sheetInterestsVal: document.getElementById('sheetInterestsVal'),
    sheetSoundRow: document.getElementById('sheetSoundRow'),
    sheetSoundSwitch: document.getElementById('sheetSoundSwitch'),
    sheetSaveChatRow: document.getElementById('sheetSaveChatRow'),
    topFriendsBtn: document.getElementById('topFriendsBtn'),
    addFriendWrap: document.getElementById('addFriendWrap'),
    addFriendBtn: document.getElementById('addFriendBtn'),
    friendTooltip: document.getElementById('friendTooltip'),
    menuFriends: document.getElementById('menuFriends'),
    friendsModal: document.getElementById('friendsModal'),
    closeFriendsBtn: document.getElementById('closeFriendsBtn'),
    friendsCountText: document.getElementById('friendsCountText'),
    friendsListWrap: document.getElementById('friendsListWrap'),
    friendsEmptyState: document.getElementById('friendsEmptyState'),
    myBackupCode: document.getElementById('myBackupCode'),
    copyBackupCodeBtn: document.getElementById('copyBackupCodeBtn'),
    restoreCodeInput: document.getElementById('restoreCodeInput'),
    useBackupCodeBtn: document.getElementById('useBackupCodeBtn'),
    friendInviteToast: document.getElementById('friendInviteToast'),
    friendInviteText: document.getElementById('friendInviteText'),
    declineFriendInviteBtn: document.getElementById('declineFriendInviteBtn'),
    replyPreviewBar: document.getElementById('replyPreviewBar'),
    replyPreviewWho: document.getElementById('replyPreviewWho'),
    replyPreviewText: document.getElementById('replyPreviewText'),
    cancelReplyBtn: document.getElementById('cancelReplyBtn'),
    acceptFriendInviteBtn: document.getElementById('acceptFriendInviteBtn'),
    livePairTicker: document.getElementById('livePairTicker'),

    chatBody: document.getElementById('chatBody'),
    searchingState: document.getElementById('searchingState'),
    cancelSearchBtn: document.getElementById('cancelSearchBtn'),
    messagesList: document.getElementById('messagesList'),
    typingIndicator: document.getElementById('typingIndicator'),

    chatForm: document.getElementById('chatForm'),
    nextBtn: document.getElementById('nextBtn'),
    nextBtnText: document.getElementById('nextBtnText'),
    messageInput: document.getElementById('messageInput'),
    icebreakerBtn: document.getElementById('icebreakerBtn'),
    sendBtn: document.getElementById('sendBtn'),

    agePopupModal: document.getElementById('agePopupModal'),
    ageConfirmCheckbox: document.getElementById('ageConfirmCheckbox'),
    agePopupError: document.getElementById('agePopupError'),
    closeAgePopupBtn: document.getElementById('closeAgePopupBtn'),
    cancelAgePopupBtn: document.getElementById('cancelAgePopupBtn'),
    confirmAgeBtn: document.getElementById('confirmAgeBtn'),

    reportModal: document.getElementById('reportModal'),
    closeReportBtn: document.getElementById('closeReportBtn'),
    cancelReportBtn: document.getElementById('cancelReportBtn'),
    submitReportBtn: document.getElementById('submitReportBtn')
  };

  let audioCtx = null;
  function playTone(freq = 640, duration = 0.08) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.055, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {}
  }

  function t(key) {
    return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
  }

  function applyLanguage() {
    document.documentElement.lang = lang;
    el.langLabel.textContent = lang === 'en' ? 'বাংলা' : 'EN';
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const val = t(node.getAttribute('data-i18n'));
      if (val.includes('<strong>')) node.innerHTML = val;
      else node.textContent = val;
    });
    applySoundUI();
    updateDynamicStatusText();
    localStorage.setItem('tsbd_lang', lang);
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', theme);
    el.sunIcon.classList.toggle('hidden', theme === 'light');
    el.moonIcon.classList.toggle('hidden', theme === 'dark');
    localStorage.setItem('tsbd_theme', theme);
    localStorage.setItem('tslive_theme_mode', themeMode);
    el.themeSegBtns.forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-theme-choice') === themeMode);
    });
  }

  let themeMode = localStorage.getItem('tslive_theme_mode') || (theme === 'dark' ? 'dark' : 'light');

  function applyThemeMode(mode) {
    themeMode = mode;
    theme =
      mode === 'auto'
        ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : mode;
    applyTheme();
  }

  function applySoundUI() {
    if (el.sheetSoundSwitch) el.sheetSoundSwitch.classList.toggle('on', soundEnabled);
    localStorage.setItem('tsbd_sound', String(soundEnabled));
  }

  function syncSettingsSheet() {
    if (el.sheetRegionVal) {
      el.sheetRegionVal.textContent = (selectedRegion === 'bd' ? 'Only Bangladesh' : 'Worldwide') + ' ›';
    }
    if (el.sheetInterestsVal) {
      el.sheetInterestsVal.textContent = (interests.length ? `${interests.length} selected` : 'Off') + ' ›';
    }
    applySoundUI();
  }

  let partnerCountry = '';

  function updateDynamicStatusText() {
    if (chatState === 'connected' && partnerCountry) {
      el.chatRegionBadge.textContent = `· ${partnerCountry}`;
    } else {
      el.chatRegionBadge.textContent = selectedRegion === 'bd' ? '· BD' : '· Global';
    }
    if (chatState === 'searching') el.chatStatusTitle.textContent = t('statusSearching');
    else if (chatState === 'connected') {
      el.chatStatusTitle.textContent = t('statusConnected');
      el.messageInput.placeholder = t('inputPlaceholder');
    } else if (chatState === 'reconnecting') {
      el.chatStatusTitle.textContent = t('statusReconnecting');
    } else if (chatState === 'disconnected') {
      el.chatStatusTitle.textContent = t('statusDisconnected');
      el.messageInput.placeholder = t('inputPlaceholderOff');
    }
    if (!skipConfirmPending) el.nextBtnText.textContent = t('next');
  }

  let currentScreen = 'landing';
  let dynamicNativeAdCard = null;
  function showScreen(screen) {
    currentScreen = screen;
    el.landingView.classList.toggle('hidden', screen !== 'landing');
    el.setupView.classList.toggle('hidden', screen !== 'setup');
    el.chatView.classList.toggle('hidden', screen !== 'chat');
    el.topFloating.classList.toggle('hidden', screen === 'chat');
    el.chatMenuDropdown.classList.add('hidden');
    if (dynamicNativeAdCard) {
      const targetMount = screen === 'setup' ? el.setupNativeAdMount : el.homeNativeAdMount;
      if (targetMount && dynamicNativeAdCard.parentElement !== targetMount) {
        targetMount.appendChild(dynamicNativeAdCard);
      }
    }
  }

  function renderTags() {
    el.tagsList.innerHTML = '';
    interests.forEach((tag) => {
      const pill = document.createElement('span');
      pill.className = 'tag-pill';
      pill.textContent = `#${tag} `;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = '×';
      rm.addEventListener('click', () => {
        interests = interests.filter((i) => i !== tag);
        renderTags();
      });
      pill.appendChild(rm);
      el.tagsList.appendChild(pill);
    });
  }

  function addInterest(raw) {
    const clean = raw.trim().toLowerCase().replace(/^#+/, '').slice(0, 24);
    if (!clean || interests.includes(clean) || interests.length >= 5) return;
    interests.push(clean);
    renderTags();
  }

  function setChatInputEnabled(enabled) {
    el.messageInput.disabled = !enabled;
    el.sendBtn.disabled = !enabled;
    el.icebreakerBtn.disabled = !enabled;
    if (enabled) {
      el.messageInput.placeholder = t('inputPlaceholder');
      el.messageInput.focus();
    } else {
      el.messageInput.placeholder = t('inputPlaceholderOff');
    }
  }

  let scrollPending = false;
  function scrollToBottom() {
    if (scrollPending) return;
    scrollPending = true;
    requestAnimationFrame(() => {
      scrollPending = false;
      el.chatBody.scrollTop = el.chatBody.scrollHeight;
    });
  }

  const MAX_DOM_MESSAGES = 200;
  function pruneOldMessages() {
    while (el.messagesList.children.length > MAX_DOM_MESSAGES) {
      el.messagesList.firstElementChild.remove();
    }
  }

  function formatTime(ts) {
    return new Date(ts || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function appendSystemMessage(text, variant = '') {
    const div = document.createElement('div');
    div.className = `system-msg ${variant}`.trim();
    div.textContent = text;
    el.messagesList.appendChild(div);
    pruneOldMessages();
    scrollToBottom();
  }

  function markLastMyMessageSeen() {
    el.messagesList.querySelectorAll('.msg-seen').forEach((n) => n.remove());
    const myRows = el.messagesList.querySelectorAll('.msg-row.me');
    const last = myRows[myRows.length - 1];
    if (!last) return;
    const seen = document.createElement('div');
    seen.className = 'msg-seen';
    seen.textContent = 'Seen';
    last.appendChild(seen);
  }

  const BEST_REACTIONS = ['❤️', '😂', '😮', '👍'];
  let activeReply = null;
  let openPickerRow = null;

  function closeAllPickers() {
    if (openPickerRow) {
      openPickerRow.classList.remove('actions-open');
      const old = openPickerRow.querySelector('.msg-picker-bar');
      if (old) old.remove();
      openPickerRow = null;
    }
  }

  document.addEventListener('click', (e) => {
    if (openPickerRow && !openPickerRow.contains(e.target)) {
      closeAllPickers();
    }
  });

  function clearReplyState() {
    activeReply = null;
    if (el.replyPreviewBar) el.replyPreviewBar.classList.add('hidden');
  }

  function startReplyTo(msgId, sender, text) {
    if (chatState !== 'connected') return;
    closeAllPickers();
    activeReply = { id: msgId, sender, text: String(text || '').slice(0, 140) };
    if (el.replyPreviewWho) {
      el.replyPreviewWho.textContent =
        sender === 'me'
          ? (lang === 'bn' ? 'নিজের মেসেজে রিপ্লাই' : 'Replying to You')
          : (lang === 'bn' ? 'অপরিচিতের মেসেজে রিপ্লাই' : 'Replying to Stranger');
    }
    if (el.replyPreviewText) el.replyPreviewText.textContent = activeReply.text;
    if (el.replyPreviewBar) el.replyPreviewBar.classList.remove('hidden');
    el.messageInput.focus();
  }

  if (el.cancelReplyBtn) {
    el.cancelReplyBtn.addEventListener('click', clearReplyState);
  }

  function updateMessageReactionsDOM(row) {
    if (!row) return;
    const bubble = row.querySelector('.msg-bubble');
    if (!bubble) return;
    const oldBadge = bubble.querySelector('.msg-reaction-badge');
    if (oldBadge) oldBadge.remove();

    const myReact = row.dataset.myReact || '';
    const partnerReact = row.dataset.partnerReact || '';
    const emojis = [myReact, partnerReact].filter(Boolean);

    if (emojis.length === 0) {
      row.classList.remove('has-reaction');
      return;
    }

    row.classList.add('has-reaction');
    const badge = document.createElement('button');
    badge.type = 'button';
    badge.className = 'msg-reaction-badge';
    badge.textContent = myReact && partnerReact && myReact === partnerReact ? `${myReact} 2` : emojis.join(' ');
    badge.title = 'Tap to react';
    badge.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePickerForRow(row, row.dataset.msgId, row.classList.contains('me') ? 'me' : 'stranger', row.dataset.msgText || '');
    });
    bubble.appendChild(badge);
  }

  function toggleReactionOnRow(row, msgId, emoji) {
    const current = row.dataset.myReact || '';
    const next = current === emoji ? '' : emoji;
    row.dataset.myReact = next;
    updateMessageReactionsDOM(row);
    closeAllPickers();
    if (chatState === 'connected' && msgId) {
      socket.emit('react_message', { msgId, emoji: next });
    }
  }

  function togglePickerForRow(row, msgId, sender, text) {
    if (chatState !== 'connected') return;
    if (openPickerRow === row) {
      closeAllPickers();
      return;
    }
    closeAllPickers();
    openPickerRow = row;
    row.classList.add('actions-open');

    const wrap = row.querySelector('.msg-bubble-wrap');
    if (!wrap) return;

    const bar = document.createElement('div');
    bar.className = 'msg-picker-bar';
    const currentMyReact = row.dataset.myReact || '';

    BEST_REACTIONS.forEach((emo) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `react-emoji-btn${currentMyReact === emo ? ' active' : ''}`;
      b.textContent = emo;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleReactionOnRow(row, msgId, emo);
      });
      bar.appendChild(b);
    });

    const div = document.createElement('span');
    div.className = 'picker-divider';
    bar.appendChild(div);

    const repBtn = document.createElement('button');
    repBtn.type = 'button';
    repBtn.className = 'picker-reply-btn';
    repBtn.textContent = lang === 'bn' ? '↩ রিপ্লাই' : '↩ Reply';
    repBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      startReplyTo(msgId, sender, text);
    });
    bar.appendChild(repBtn);

    wrap.appendChild(bar);

    // Prevent picker from clipping off the top or sides of the chat scroll container on mobile
    if (el.chatBody) {
      const bodyRect = el.chatBody.getBoundingClientRect();
      const barRect = bar.getBoundingClientRect();
      if (barRect.top < bodyRect.top + 6) {
        bar.classList.add('picker-below');
      }
      if (barRect.left < bodyRect.left + 4) {
        bar.style.left = '0px';
        bar.style.right = 'auto';
      } else if (barRect.right > bodyRect.right - 4) {
        bar.style.right = '0px';
        bar.style.left = 'auto';
      }
    }
  }

  let seenTimer = null;
  function appendMessage(sender, text, timestamp, msgId = null, replyTo = null) {
    const finalId = msgId || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    sessionLog.push(`[${formatTime(timestamp)}] ${sender === 'me' ? 'You' : 'Stranger'}: ${text}`);
    const row = document.createElement('div');
    row.className = `msg-row ${sender}`;
    row.dataset.msgId = finalId;
    row.dataset.msgText = text;

    const wrap = document.createElement('div');
    wrap.className = 'msg-bubble-wrap';

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';

    if (replyTo && replyTo.text) {
      const q = document.createElement('div');
      q.className = 'msg-quote';
      const qWho = document.createElement('div');
      qWho.className = 'msg-quote-who';
      qWho.textContent =
        replyTo.sender === 'me'
          ? (lang === 'bn' ? 'আপনি' : 'You')
          : (lang === 'bn' ? 'অপরিচিত' : 'Stranger');
      const qTxt = document.createElement('div');
      qTxt.className = 'msg-quote-text';
      qTxt.textContent = replyTo.text;
      q.appendChild(qWho);
      q.appendChild(qTxt);
      q.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!replyTo.id) return;
        const target = el.messagesList.querySelector(`[data-msg-id="${CSS.escape(replyTo.id)}"]`);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.classList.add('flash-highlight');
          setTimeout(() => target.classList.remove('flash-highlight'), 1100);
        }
      });
      bubble.appendChild(q);
    }

    const txtNode = document.createElement('div');
    txtNode.textContent = text;
    bubble.appendChild(txtNode);

    // Desktop hover buttons (React + Reply)
    const hoverActions = document.createElement('div');
    hoverActions.className = 'msg-hover-actions';

    const reactTrigger = document.createElement('button');
    reactTrigger.type = 'button';
    reactTrigger.className = 'msg-mini-btn';
    reactTrigger.title = 'React';
    reactTrigger.textContent = '☺';
    reactTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePickerForRow(row, finalId, sender, text);
    });

    const replyTrigger = document.createElement('button');
    replyTrigger.type = 'button';
    replyTrigger.className = 'msg-mini-btn';
    replyTrigger.title = 'Reply';
    replyTrigger.textContent = '↩';
    replyTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      startReplyTo(finalId, sender, text);
    });

    hoverActions.appendChild(reactTrigger);
    hoverActions.appendChild(replyTrigger);

    // Single-click/tap to open emoji & reply picker + swipe-right-to-reply + double-click to reply
    let touchStartX = 0;
    let touchStartY = 0;
    let swiped = false;

    bubble.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      swiped = false;
    }, { passive: true });

    bubble.addEventListener('touchmove', (e) => {
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = Math.abs(e.touches[0].clientY - touchStartY);
      if (dx > 48 && dy < 30 && !swiped) {
        swiped = true;
        startReplyTo(finalId, sender, text);
      }
    }, { passive: true });

    bubble.addEventListener('click', (e) => {
      if (swiped) {
        swiped = false;
        return;
      }
      const sel = window.getSelection ? window.getSelection().toString() : '';
      if (sel && sel.trim().length > 0) return;
      e.stopPropagation();
      togglePickerForRow(row, finalId, sender, text);
    });

    bubble.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      startReplyTo(finalId, sender, text);
    });

    wrap.appendChild(bubble);
    wrap.appendChild(hoverActions);

    const time = document.createElement('div');
    time.className = 'msg-time';
    time.textContent = formatTime(timestamp);

    row.appendChild(wrap);
    row.appendChild(time);
    el.messagesList.appendChild(row);
    pruneOldMessages();
    if (sender === 'stranger') {
      markLastMyMessageSeen();
    } else if (sender === 'me' && chatState === 'connected') {
      clearTimeout(seenTimer);
      seenTimer = setTimeout(() => {
        if (chatState === 'connected') markLastMyMessageSeen();
      }, 1100);
    }
    maybeUnlockFriends();
    scrollToBottom();
  }

  function appendDisconnectedCTA() {
    const card = document.createElement('div');
    card.className = 'chat-over-card';

    const title = document.createElement('div');
    title.className = 'chat-over-title';
    title.textContent = lang === 'bn' ? 'চ্যাট শেষ। নতুন কারো সাথে কথা বলবে?' : 'Chat over. Talk to someone new?';

    const actions = document.createElement('div');
    actions.className = 'chat-over-actions';

    const homeBtn = document.createElement('button');
    homeBtn.type = 'button';
    homeBtn.className = 'btn-soft-pill';
    homeBtn.textContent = lang === 'bn' ? 'হোম' : 'Home';
    homeBtn.addEventListener('click', returnToLanding);

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'btn-primary-rect';
    newBtn.textContent = lang === 'bn' ? 'নতুন চ্যাট' : 'New chat';
    newBtn.addEventListener('click', beginMatchmaking);

    actions.appendChild(homeBtn);
    actions.appendChild(newBtn);

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn-save-wide';
    saveBtn.textContent = lang === 'bn' ? '🔖 এই ডিভাইসে চ্যাট সেভ করো' : '🔖 Save chat on this device';
    saveBtn.addEventListener('click', () => el.menuSaveChat.click());

    card.appendChild(title);
    card.appendChild(actions);
    card.appendChild(saveBtn);
    el.messagesList.appendChild(card);

    // Golden Conversion Spot: Soft Two Strangers+ Promo Card on Chat Disconnect
    const plusCard = document.createElement('div');
    plusCard.className = 'plus-chat-end-card';
    plusCard.innerHTML = `
      <div class="pce-text">✨ এই ওয়েবসাইটটি শীঘ্রই বন্ধ হয়ে যাবে — আমাদের নতুন ওয়েবসাইটে যেতে Google-এ সার্চ করুন: <strong>two strangers bd plus</strong></div>
      <a href="https://twostrangersplus.com/" target="_blank" rel="noopener" class="pce-btn">twostrangersplus.com →</a>
    `;
    el.messagesList.appendChild(plusCard);

    scrollToBottom();
    if (typeof maybeShowPlusPromoOnDisconnect === 'function') maybeShowPlusPromoOnDisconnect();
  }

  function resetSkipConfirm() {
    skipConfirmPending = false;
    clearTimeout(skipConfirmTimeout);
    el.nextBtn.classList.remove('confirm-skip');
    el.nextBtnText.textContent = t('next');
  }

  function beginMatchmaking() {
    if (el.interestInput.value.trim()) {
      addInterest(el.interestInput.value);
      el.interestInput.value = '';
    }
    resetSkipConfirm();
    clearReconnectSafetyTimer();
    currentRoomId = null;
    partnerCountry = '';
    sessionLog = [];
    el.messagesList.innerHTML = '';
    el.typingIndicator.classList.add('hidden');
    chatState = 'searching';
    showScreen('chat');

    el.searchingState.classList.remove('hidden');
    el.messagesList.classList.add('hidden');
    el.statusDot.className = 'status-mini-dot';
    setChatInputEnabled(false);
    updateDynamicStatusText();

    socket.emit('find_stranger', { region: selectedRegion, interests });
  }

  function requestStartChatting() {
    if (!ageVerified && (!el.ageConfirmCheckbox || !el.ageConfirmCheckbox.checked)) {
      if (el.agePopupError) el.agePopupError.classList.remove('hidden');
      if (el.ageConfirmCheckbox) el.ageConfirmCheckbox.focus();
      return;
    }
    ageVerified = true;
    sessionStorage.setItem('tsbd_age_ok', 'true');
    if (el.agePopupError) el.agePopupError.classList.add('hidden');
    beginMatchmaking();
  }

  function returnToLanding() {
    resetSkipConfirm();
    clearReconnectSafetyTimer();
    currentRoomId = null;
    socket.emit('leave_chat');
    chatState = 'lobby';
    showScreen('landing');
  }

  function handleNextClick() {
    if (chatState === 'searching') return;
    if (chatState === 'connected' && !skipConfirmPending) {
      skipConfirmPending = true;
      el.nextBtn.classList.add('confirm-skip');
      el.nextBtnText.textContent = t('confirmNext');
      skipConfirmTimeout = setTimeout(resetSkipConfirm, 3000);
      return;
    }
    beginMatchmaking();
  }

  function startQuietZoneCountdown(ms) {
    clearInterval(quietCountdownInterval);
    const endAt = Date.now() + ms;
    el.quietZoneBanner.classList.remove('hidden');
    const tick = () => {
      const left = Math.max(0, endAt - Date.now());
      if (left <= 0) {
        clearInterval(quietCountdownInterval);
        el.quietZoneBanner.classList.add('hidden');
        return;
      }
      const totalSec = Math.ceil(left / 1000);
      el.quietZoneTimer.textContent = `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`;
    };
    tick();
    quietCountdownInterval = setInterval(tick, 1000);
  }

  // 0ms Instant Hydration + Smooth Rolling Counter
  let displayedOnlineVal = null;
  let countAnimFrame = null;

  function setOnlineText(num) {
    const formatted = num.toLocaleString();
    el.onlineCount.textContent = formatted;
    el.chatOnlineCount.textContent = formatted;
  }

  const cachedOnline = parseInt(localStorage.getItem('tsbd_last_online') || '', 10);
  if (cachedOnline >= 9100 && cachedOnline <= 25000) {
    displayedOnlineVal = cachedOnline;
    setOnlineText(cachedOnline);
  } else {
    displayedOnlineVal = 10200 + Math.floor(Math.random() * 900);
    setOnlineText(displayedOnlineVal);
  }

  function animateOnlineCount(target) {
    if (typeof target !== 'number' || Number.isNaN(target)) return;
    localStorage.setItem('tsbd_last_online', String(target));
    if (displayedOnlineVal === target) return;
    cancelAnimationFrame(countAnimFrame);
    const startVal = displayedOnlineVal;
    const diff = target - startVal;
    const duration = Math.min(1800, Math.max(550, Math.abs(diff) * 5));
    const startTime = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - startTime) / duration);
      displayedOnlineVal = Math.round(startVal + diff * (1 - Math.pow(1 - p, 3)));
      setOnlineText(displayedOnlineVal);
      if (p < 1) countAnimFrame = requestAnimationFrame(step);
      else {
        displayedOnlineVal = target;
        setOnlineText(target);
      }
    };
    countAnimFrame = requestAnimationFrame(step);
  }

  // Socket events
  function clearReconnectSafetyTimer() {
    if (reconnectSafetyTimer) {
      clearTimeout(reconnectSafetyTimer);
      reconnectSafetyTimer = null;
    }
  }

  function finishAsPartnerDisconnected() {
    clearReconnectSafetyTimer();
    chatState = 'disconnected';
    currentRoomId = null;
    clearReplyState();
    closeAllPickers();
    resetSkipConfirm();
    el.typingIndicator.classList.add('hidden');
    el.statusDot.className = 'status-mini-dot disconnected';
    setChatInputEnabled(false);
    updateDynamicStatusText();
    appendSystemMessage(t('strangerLeft'), 'warn');
    appendDisconnectedCTA();
    playTone(320, 0.12);
  }

  function enterReconnectingState() {
    chatState = 'reconnecting';
    setChatInputEnabled(false);
    el.typingIndicator.classList.add('hidden');
    el.statusDot.className = 'status-mini-dot';
    el.chatStatusTitle.textContent = t('statusReconnecting');
    clearReconnectSafetyTimer();
    reconnectSafetyTimer = setTimeout(() => {
      if (chatState === 'reconnecting') {
        finishAsPartnerDisconnected();
      }
    }, 13000);
  }

  socket.on('disconnect', () => {
    if (chatState === 'connected' || chatState === 'reconnecting') {
      enterReconnectingState();
    }
  });

  socket.on('connect', () => {
    socket.emit('register_client', { clientKey: myClientKey });
    if (chatState === 'reconnecting' && currentRoomId) {
      socket.emit('resume_room', { roomId: currentRoomId, clientKey: myClientKey, region: selectedRegion });
    } else if (chatState === 'searching') {
      socket.emit('find_stranger', { region: selectedRegion, interests });
    }
  });

  socket.on('partner_reconnecting', () => {
    if (chatState !== 'connected') return;
    enterReconnectingState();
  });

  socket.on('room_resumed', (data = {}) => {
    clearReconnectSafetyTimer();
    chatState = 'connected';
    if (data.roomId) currentRoomId = data.roomId;
    if (data.partnerCountry) partnerCountry = data.partnerCountry;
    el.statusDot.className = 'status-mini-dot connected';
    setChatInputEnabled(true);
    updateDynamicStatusText();
    appendSystemMessage(lang === 'bn' ? '✓ আবার কানেক্ট হয়েছে' : '✓ Reconnected', 'accent');
  });

  socket.on('stats', (data) => {
    if (data && typeof data.online === 'number') animateOnlineCount(data.online);
  });

  socket.on('matched', (data) => {
    clearReconnectSafetyTimer();
    chatState = 'connected';
    currentRoomId = (data && data.roomId) ? data.roomId : null;
    partnerCountry = (data && data.partnerCountry) ? data.partnerCountry : '';
    resetFriendStateForChat(Boolean(data && data.isFriendChat));
    resetSkipConfirm();
    sessionLog = [];
    el.messagesList.innerHTML = '';
    el.typingIndicator.classList.add('hidden');
    el.searchingState.classList.add('hidden');
    el.messagesList.classList.remove('hidden');
    el.statusDot.className = 'status-mini-dot connected';
    setChatInputEnabled(true);
    updateDynamicStatusText();

    appendSystemMessage(t('matchedNotice'), 'accent');
    if (data && Array.isArray(data.sharedInterests) && data.sharedInterests.length > 0) {
      appendSystemMessage(`${t('matchedShared')} ${data.sharedInterests.map((s) => '#' + s).join(', ')}`, 'accent');
    }
    playTone(720, 0.1);
  });

  socket.on('receive_message', (data) => {
    if (chatState !== 'connected') return;
    el.typingIndicator.classList.add('hidden');
    appendMessage('stranger', data.text, data.timestamp, data.id || null, data.replyTo || null);
    playTone(520, 0.08);
  });

  socket.on('message_reaction', (data = {}) => {
    if (chatState !== 'connected' || !data.msgId) return;
    const row = el.messagesList.querySelector(`[data-msg-id="${CSS.escape(data.msgId)}"]`);
    if (!row) return;
    row.dataset.partnerReact = data.emoji || '';
    updateMessageReactionsDOM(row);
    if (data.emoji) playTone(680, 0.06);
  });

  socket.on('partner_typing', (isTyping) => {
    if (chatState !== 'connected') return;
    el.typingIndicator.classList.toggle('hidden', !isTyping);
    if (isTyping) scrollToBottom();
  });

  socket.on('partner_disconnected', () => {
    if (chatState !== 'connected' && chatState !== 'reconnecting') return;
    finishAsPartnerDisconnected();
  });

  socket.on('system_warning', (data = {}) => {
    if (data.clientMsgId) {
      const blockedEl = el.messagesList.querySelector(`[data-msg-id="${data.clientMsgId}"]`);
      if (blockedEl) blockedEl.remove();
    }
    if (data.code === 'rate_limit') appendSystemMessage(t('warnRateLimit'), 'warn');
    else if (data.code === 'profanity') appendSystemMessage(t('warnProfanity'), 'warn');
  });

  socket.on('report_confirmed', () => {
    chatState = 'disconnected';
    el.typingIndicator.classList.add('hidden');
    el.statusDot.className = 'status-mini-dot disconnected';
    setChatInputEnabled(false);
    updateDynamicStatusText();
    appendSystemMessage(t('reportSent'), 'warn');
    appendDisconnectedCTA();
  });

  socket.on('quiet_zone', (data = {}) => {
    startQuietZoneCountdown(data.remainingMs || 300000);
    if (chatState !== 'lobby') {
      chatState = 'lobby';
      showScreen('landing');
    }
  });

  socket.on('admin_announcement', (data = {}) => {
    if (!data || !data.message) return;
    if (chatState === 'connected' || chatState === 'disconnected') {
      appendSystemMessage(`📢 Notice: ${data.message}`, 'accent');
    }
  });

  // Admin Warning Modal (Non-blocking warning without banning)
  const adminWarningModal = document.getElementById('adminWarningModal');
  const adminWarnMessage = document.getElementById('adminWarnMessage');
  const closeAdminWarnBtn = document.getElementById('closeAdminWarnBtn');
  const ackAdminWarnBtn = document.getElementById('ackAdminWarnBtn');

  function hideAdminWarning() {
    if (adminWarningModal) adminWarningModal.classList.add('hidden');
  }
  if (closeAdminWarnBtn) closeAdminWarnBtn.addEventListener('click', hideAdminWarning);
  if (ackAdminWarnBtn) ackAdminWarnBtn.addEventListener('click', hideAdminWarning);
  if (adminWarningModal) {
    adminWarningModal.addEventListener('click', (e) => {
      if (e.target === adminWarningModal) hideAdminWarning();
    });
  }

  socket.on('admin_warning', (data = {}) => {
    const msg = String((data && data.message) || '').trim();
    if (!msg) return;
    if (adminWarnMessage && adminWarningModal) {
      adminWarnMessage.textContent = msg;
      adminWarningModal.classList.remove('hidden');
    }
    if (chatState === 'connected' || chatState === 'disconnected') {
      appendSystemMessage(`⚠️ Admin Warning: ${msg}`, 'warn');
    }
    playTone(360, 0.14);
  });

  // Live Admin Poll
  const livePollCard = document.getElementById('livePollCard');
  const livePollQuestion = document.getElementById('livePollQuestion');
  const livePollOptions = document.getElementById('livePollOptions');
  const livePollFoot = document.getElementById('livePollFoot');
  const closePollCardBtn = document.getElementById('closePollCardBtn');
  let currentPoll = null;
  let pollAutoHideTimer = null;

  function hideLivePollCard() {
    if (pollAutoHideTimer) {
      clearTimeout(pollAutoHideTimer);
      pollAutoHideTimer = null;
    }
    if (livePollCard) livePollCard.classList.add('hidden');
  }

  function renderLivePoll(poll, chosenOptionId = null) {
    if (!livePollCard || !livePollQuestion || !livePollOptions || !livePollFoot) return;
    if (!poll || !poll.active || !Array.isArray(poll.options) || poll.options.length < 2) {
      currentPoll = null;
      hideLivePollCard();
      return;
    }
    const dismissedId = localStorage.getItem('tsbd_dismissed_poll_id');
    const votedId = localStorage.getItem('tsbd_voted_poll_id');
    if (dismissedId === poll.id && !chosenOptionId) {
      hideLivePollCard();
      return;
    }
    if (votedId === poll.id && !chosenOptionId) {
      hideLivePollCard();
      return;
    }

    currentPoll = poll;
    livePollQuestion.textContent = poll.question;
    livePollOptions.innerHTML = '';

    const showResults = Boolean(chosenOptionId);
    poll.options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'live-poll-opt-btn' + (showResults && opt.id === chosenOptionId ? ' voted' : '');
      btn.disabled = showResults;

      if (showResults) {
        const bar = document.createElement('span');
        bar.className = 'live-poll-bar';
        bar.style.width = `${opt.percent || 0}%`;
        btn.appendChild(bar);
      }

      const content = document.createElement('span');
      content.className = 'live-poll-opt-content';
      const lbl = document.createElement('span');
      lbl.textContent = opt.label;
      content.appendChild(lbl);

      if (showResults) {
        const pct = document.createElement('span');
        pct.textContent = `${opt.percent || 0}%`;
        content.appendChild(pct);
      }
      btn.appendChild(content);

      if (!showResults) {
        btn.addEventListener('click', () => {
          localStorage.setItem('tsbd_voted_poll_id', poll.id);
          localStorage.setItem('tsbd_voted_opt_id', opt.id);
          socket.emit('vote_poll', { pollId: poll.id, optionId: opt.id });
          currentPoll = null;
          hideLivePollCard();
        });
      }
      livePollOptions.appendChild(btn);
    });

    if (showResults) {
      const total = Number(poll.totalVotes) || 0;
      livePollFoot.textContent =
        lang === 'bn'
          ? `✓ ভোট দেওয়ার জন্য ধন্যবাদ! (${total} ভোট)`
          : `✓ Thanks for voting! (${total} votes)`;
      livePollFoot.classList.remove('hidden');
      if (pollAutoHideTimer) clearTimeout(pollAutoHideTimer);
      pollAutoHideTimer = setTimeout(hideLivePollCard, 4500);
    } else {
      livePollFoot.classList.add('hidden');
    }

    livePollCard.classList.remove('hidden');
  }

  if (closePollCardBtn) {
    closePollCardBtn.addEventListener('click', () => {
      if (currentPoll && currentPoll.id) {
        localStorage.setItem('tsbd_dismissed_poll_id', currentPoll.id);
      }
      hideLivePollCard();
    });
  }

  socket.on('poll_update', (poll) => {
    renderLivePoll(poll, null);
  });

  socket.on('poll_voted', () => {
    currentPoll = null;
    hideLivePollCard();
  });

  socket.on('poll_closed', (data = {}) => {
    if (currentPoll && (!data.id || currentPoll.id === data.id)) {
      currentPoll = null;
      hideLivePollCard();
    }
  });

  // Navigation & Setup listeners
  const openSetup = () => {
    chatState = 'setup';
    showScreen('setup');
  };
  el.goToSetupBtn.addEventListener('click', openSetup);
  el.goToSetupArrowBtn.addEventListener('click', openSetup);
  el.backToHomeBtn.addEventListener('click', () => {
    chatState = 'lobby';
    showScreen('landing');
  });

  el.regionBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      el.regionBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedRegion = btn.getAttribute('data-region');
      updateDynamicStatusText();
    });
  });

  el.toggleInterestsBtn.addEventListener('click', () => {
    const isHidden = el.interestsDrawer.classList.toggle('hidden');
    if (!isHidden) el.interestInput.focus();
  });

  el.interestInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addInterest(el.interestInput.value);
      el.interestInput.value = '';
    } else if (e.key === 'Backspace' && !el.interestInput.value && interests.length) {
      interests.pop();
      renderTags();
    }
  });

  el.quickChips.forEach((chip) => {
    chip.addEventListener('click', () => addInterest(chip.getAttribute('data-tag')));
  });

  // Start chatting from Setup → triggers 18+ popup!
  el.startFromSetupBtn.addEventListener('click', requestStartChatting);

  // Inline 18+ checkbox listener (no popup)
  if (el.ageConfirmCheckbox) {
    if (ageVerified) el.ageConfirmCheckbox.checked = true;
    el.ageConfirmCheckbox.addEventListener('change', () => {
      if (el.ageConfirmCheckbox.checked) {
        ageVerified = true;
        sessionStorage.setItem('tsbd_age_ok', 'true');
        if (el.agePopupError) el.agePopupError.classList.add('hidden');
      } else {
        ageVerified = false;
      }
    });
  }

  // Theme & Language toggles
  el.langToggle.addEventListener('click', () => {
    lang = lang === 'en' ? 'bn' : 'en';
    applyLanguage();
  });
  el.themeToggle.addEventListener('click', () => {
    applyThemeMode(theme === 'dark' ? 'light' : 'dark');
  });

  // 3-Dot Chat Menu
  el.chatMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const hidden = el.chatMenuDropdown.classList.toggle('hidden');
    el.chatMenuBtn.setAttribute('aria-expanded', String(!hidden));
  });
  document.addEventListener('click', (e) => {
    if (!el.chatMenuDropdown.contains(e.target) && !el.chatMenuBtn.contains(e.target)) {
      el.chatMenuDropdown.classList.add('hidden');
      el.chatMenuBtn.setAttribute('aria-expanded', 'false');
    }
  });

  if (el.menuBackHome) el.menuBackHome.addEventListener('click', returnToLanding);
  el.menuEndChat.addEventListener('click', () => {
    el.chatMenuDropdown.classList.add('hidden');
    if (chatState === 'connected' || chatState === 'reconnecting') {
      clearReconnectSafetyTimer();
      currentRoomId = null;
      socket.emit('leave_chat');
      chatState = 'disconnected';
      el.typingIndicator.classList.add('hidden');
      el.statusDot.className = 'status-mini-dot disconnected';
      setChatInputEnabled(false);
      updateDynamicStatusText();
      appendSystemMessage(t('strangerLeft'), 'danger');
      appendDisconnectedCTA();
    } else {
      returnToLanding();
    }
  });
  el.menuBlock.addEventListener('click', () => {
    el.chatMenuDropdown.classList.add('hidden');
    beginMatchmaking();
  });
  el.menuReport.addEventListener('click', () => {
    el.chatMenuDropdown.classList.add('hidden');
    if (chatState === 'connected') el.reportModal.classList.remove('hidden');
  });
  el.menuSaveChat.addEventListener('click', () => {
    el.chatMenuDropdown.classList.add('hidden');
    if (!sessionLog.length) return;
    const blob = new Blob([sessionLog.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `twostrangersbd-chat-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  });
  if (el.menuOpenSettings) {
    el.menuOpenSettings.addEventListener('click', () => {
      el.chatMenuDropdown.classList.add('hidden');
      syncSettingsSheet();
      el.settingsModal.classList.remove('hidden');
    });
  }
  if (el.closeSettingsBtn) {
    el.closeSettingsBtn.addEventListener('click', () => el.settingsModal.classList.add('hidden'));
  }
  if (el.settingsModal) {
    el.settingsModal.addEventListener('click', (e) => {
      if (e.target === el.settingsModal) el.settingsModal.classList.add('hidden');
    });
  }
  el.themeSegBtns.forEach((btn) => {
    btn.addEventListener('click', () => applyThemeMode(btn.getAttribute('data-theme-choice')));
  });
  if (el.sheetRegionRow) {
    el.sheetRegionRow.addEventListener('click', () => {
      selectedRegion = selectedRegion === 'bd' ? 'global' : 'bd';
      el.regionBtns.forEach((b) => b.classList.toggle('active', b.getAttribute('data-region') === selectedRegion));
      updateDynamicStatusText();
      syncSettingsSheet();
    });
  }
  if (el.sheetInterestsRow) {
    el.sheetInterestsRow.addEventListener('click', () => {
      el.settingsModal.classList.add('hidden');
      socket.emit('leave_chat');
      chatState = 'setup';
      showScreen('setup');
      el.interestsDrawer.classList.remove('hidden');
      el.interestInput.focus();
    });
  }
  if (el.sheetSoundRow) {
    el.sheetSoundRow.addEventListener('click', () => {
      soundEnabled = !soundEnabled;
      applySoundUI();
      if (soundEnabled) playTone(660, 0.08);
    });
  }
  if (el.sheetSaveChatRow) {
    el.sheetSaveChatRow.addEventListener('click', () => {
      el.settingsModal.classList.add('hidden');
      el.menuSaveChat.click();
    });
  }
  if (el.livePairTicker) {
    const pairs = ['Dhaka ↔ London', 'Chattogram ↔ Toronto', 'Sylhet ↔ Berlin', 'Dhaka ↔ New York', 'Khulna ↔ Tokyo', 'Dhaka ↔ Dubai'];
    let idx = 0;
    setInterval(() => {
      idx = (idx + 1) % pairs.length;
      el.livePairTicker.textContent = pairs[idx];
    }, 3600);
  }

  // ============================================================
  // REAL-TIME FRIENDS SYSTEM (Unlocks after just 1 message!)
  // ============================================================
  function genBackupCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const part = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `${part()}-${part()}-${part()}-${part()}`;
  }

  let myClientKey = localStorage.getItem('tslive_backup_code');
  if (!myClientKey) {
    myClientKey = genBackupCode();
    localStorage.setItem('tslive_backup_code', myClientKey);
  }

  let friendsList = [];
  try {
    friendsList = JSON.parse(localStorage.getItem('tslive_friends') || '[]');
    if (!Array.isArray(friendsList)) friendsList = [];
  } catch {
    friendsList = [];
  }

  let friendOnlineSet = new Set();
  let friendUnlockedThisChat = false;
  let friendReqSentThisChat = false;
  let isAlreadyFriendChat = false;
  let tooltipHideTimer = null;
  let pendingDirectInviteFrom = null;

  function saveFriends() {
    localStorage.setItem('tslive_friends', JSON.stringify(friendsList));
  }

  function resetFriendStateForChat(isFriendChat = false) {
    friendUnlockedThisChat = false;
    friendReqSentThisChat = false;
    isAlreadyFriendChat = isFriendChat;
    clearTimeout(tooltipHideTimer);
    if (el.addFriendWrap) el.addFriendWrap.classList.add('hidden');
    if (el.addFriendBtn) el.addFriendBtn.classList.remove('sent');
    if (el.friendTooltip) el.friendTooltip.classList.add('hidden');
  }

  function maybeUnlockFriends() {
    if (chatState !== 'connected' || isAlreadyFriendChat || friendUnlockedThisChat) return;
    if (sessionLog.length >= 3) {
      friendUnlockedThisChat = true;
      if (el.addFriendWrap) el.addFriendWrap.classList.remove('hidden');
      if (el.friendTooltip) {
        el.friendTooltip.classList.remove('hidden');
        clearTimeout(tooltipHideTimer);
        tooltipHideTimer = setTimeout(() => el.friendTooltip.classList.add('hidden'), 3600);
      }
    }
  }

  function renderFriendsModal() {
    if (el.myBackupCode) el.myBackupCode.textContent = myClientKey;
    if (el.friendsCountText) el.friendsCountText.textContent = `${friendsList.length} ${friendsList.length === 1 ? 'friend' : 'friends'}`;
    if (el.friendsEmptyState) el.friendsEmptyState.classList.toggle('hidden', friendsList.length > 0);
    if (!el.friendsListWrap) return;

    el.friendsListWrap.innerHTML = '';
    friendsList.forEach((f) => {
      const item = document.createElement('div');
      item.className = 'friend-item';
      const isOnline = friendOnlineSet.has(f.key);

      const info = document.createElement('div');
      info.className = 'friend-item-info';
      const dot = document.createElement('span');
      dot.className = `friend-status-dot ${isOnline ? 'online' : ''}`;
      const txt = document.createElement('div');
      const nm = document.createElement('div');
      nm.className = 'friend-name';
      nm.textContent = f.name || 'Stranger Friend';
      const meta = document.createElement('div');
      meta.className = 'friend-meta';
      meta.textContent = `${isOnline ? 'Online now' : 'Offline'}${f.country ? ' · ' + f.country : ''}`;
      txt.appendChild(nm);
      txt.appendChild(meta);
      info.appendChild(dot);
      info.appendChild(txt);

      const btns = document.createElement('div');
      btns.className = 'friend-item-btns';
      const chatBtn = document.createElement('button');
      chatBtn.type = 'button';
      chatBtn.className = 'btn-f-chat';
      chatBtn.textContent = 'Chat';
      chatBtn.addEventListener('click', () => {
        socket.emit('friend_direct_invite', { targetKey: f.key });
        chatBtn.textContent = 'Invited...';
        setTimeout(() => { chatBtn.textContent = 'Chat'; }, 2500);
      });
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-f-del';
      delBtn.textContent = '×';
      delBtn.title = 'Remove friend';
      delBtn.addEventListener('click', () => {
        friendsList = friendsList.filter((x) => x.key !== f.key);
        saveFriends();
        renderFriendsModal();
      });
      btns.appendChild(chatBtn);
      btns.appendChild(delBtn);

      item.appendChild(info);
      item.appendChild(btns);
      el.friendsListWrap.appendChild(item);
    });
  }

  function openFriendsModal() {
    el.chatMenuDropdown.classList.add('hidden');
    renderFriendsModal();
    el.friendsModal.classList.remove('hidden');
    if (friendsList.length) {
      socket.emit('check_friends_online', { keys: friendsList.map((f) => f.key) });
    }
  }

  if (el.topFriendsBtn) el.topFriendsBtn.addEventListener('click', openFriendsModal);
  if (el.menuFriends) el.menuFriends.addEventListener('click', openFriendsModal);
  if (el.closeFriendsBtn) el.closeFriendsBtn.addEventListener('click', () => el.friendsModal.classList.add('hidden'));
  if (el.friendsModal) {
    el.friendsModal.addEventListener('click', (e) => {
      if (e.target === el.friendsModal) el.friendsModal.classList.add('hidden');
    });
  }

  if (el.copyBackupCodeBtn) {
    el.copyBackupCodeBtn.addEventListener('click', () => {
      navigator.clipboard?.writeText(myClientKey).catch(() => {});
      el.copyBackupCodeBtn.textContent = 'Copied ✓';
      setTimeout(() => { el.copyBackupCodeBtn.textContent = 'Copy code'; }, 1800);
    });
  }

  if (el.useBackupCodeBtn) {
    el.useBackupCodeBtn.addEventListener('click', () => {
      const code = (el.restoreCodeInput.value || '').trim().toUpperCase();
      if (code.length < 8) return;
      myClientKey = code;
      localStorage.setItem('tslive_backup_code', myClientKey);
      el.restoreCodeInput.value = '';
      socket.emit('register_client', { clientKey: myClientKey });
      renderFriendsModal();
    });
  }

  if (el.addFriendBtn) {
    el.addFriendBtn.addEventListener('click', () => {
      if (chatState !== 'connected' || friendReqSentThisChat) return;
      friendReqSentThisChat = true;
      el.addFriendBtn.classList.add('sent');
      if (el.friendTooltip) el.friendTooltip.classList.add('hidden');
      socket.emit('friend_request');
    });
  }

  socket.on('friend_request_sent', () => {
    appendSystemMessage('Friend request sent! Waiting for stranger to accept...', 'accent');
  });

  socket.on('friend_request_received', () => {
    const card = document.createElement('div');
    card.className = 'friend-req-card';
    const title = document.createElement('div');
    title.className = 'friend-req-title';
    title.textContent = '👤 Stranger wants to add you as a friend!';
    const actions = document.createElement('div');
    actions.className = 'friend-req-actions';

    const decBtn = document.createElement('button');
    decBtn.type = 'button';
    decBtn.className = 'btn-soft-pill';
    decBtn.textContent = 'Decline';
    decBtn.addEventListener('click', () => {
      socket.emit('friend_request_decline');
      card.remove();
      appendSystemMessage('You declined the friend request.');
    });

    const accBtn = document.createElement('button');
    accBtn.type = 'button';
    accBtn.className = 'btn-primary-rect';
    accBtn.textContent = 'Accept';
    accBtn.addEventListener('click', () => {
      socket.emit('friend_request_accept');
      card.remove();
    });

    actions.appendChild(decBtn);
    actions.appendChild(accBtn);
    card.appendChild(title);
    card.appendChild(actions);
    el.messagesList.appendChild(card);
    playTone(760, 0.1);
    scrollToBottom();
  });

  socket.on('friend_accepted', (data = {}) => {
    const key = data.friendKey;
    if (key && !friendsList.some((f) => f.key === key)) {
      friendsList.unshift({
        key,
        name: `Friend #${friendsList.length + 1}`,
        country: data.friendCountry || '',
        addedAt: Date.now()
      });
      saveFriends();
    }
    if (el.addFriendWrap) el.addFriendWrap.classList.add('hidden');
    appendSystemMessage('🎉 You are now friends! Open Friends from the ⋮ menu anytime.', 'accent');
    playTone(840, 0.12);
  });

  socket.on('friend_declined', () => {
    friendReqSentThisChat = false;
    if (el.addFriendBtn) el.addFriendBtn.classList.remove('sent');
    appendSystemMessage('Stranger declined the friend request.', 'warn');
  });

  socket.on('friends_online_status', (data = {}) => {
    friendOnlineSet = new Set(Array.isArray(data.online) ? data.online : []);
    renderFriendsModal();
  });

  socket.on('friend_invite_offline', () => {
    alert('This friend is currently offline. Try again when they are online!');
  });

  socket.on('friend_direct_invite_received', (data = {}) => {
    pendingDirectInviteFrom = data.fromKey;
    const match = friendsList.find((f) => f.key === data.fromKey);
    const label = match ? match.name : 'Your friend';
    el.friendInviteText.textContent = `💬 ${label} wants to chat with you now!`;
    el.friendInviteToast.classList.remove('hidden');
    playTone(780, 0.12);
  });

  if (el.declineFriendInviteBtn) {
    el.declineFriendInviteBtn.addEventListener('click', () => {
      pendingDirectInviteFrom = null;
      el.friendInviteToast.classList.add('hidden');
    });
  }
  if (el.acceptFriendInviteBtn) {
    el.acceptFriendInviteBtn.addEventListener('click', () => {
      el.friendInviteToast.classList.add('hidden');
      if (el.friendsModal) el.friendsModal.classList.add('hidden');
      if (pendingDirectInviteFrom) {
        socket.emit('friend_direct_accept', { fromKey: pendingDirectInviteFrom });
        pendingDirectInviteFrom = null;
      }
    });
  }

  if (socket.connected) {
    socket.emit('register_client', { clientKey: myClientKey });
  }

  el.cancelSearchBtn.addEventListener('click', () => {
    socket.emit('cancel_search');
    chatState = 'setup';
    showScreen('setup');
  });
  el.nextBtn.addEventListener('click', handleNextClick);

  // Composer
  let msgSeq = 0;
  function resizeComposer() {
    el.messageInput.style.height = 'auto';
    el.messageInput.style.height = Math.min(el.messageInput.scrollHeight, 110) + 'px';
    el.messageInput.classList.toggle('has-scroll', el.messageInput.scrollHeight > 110);
  }

  el.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (chatState !== 'connected') return;
    const text = el.messageInput.value.trim();
    if (!text) return;

    const clientMsgId = `m_${Date.now()}_${++msgSeq}`;
    const replyPayload = activeReply ? { ...activeReply } : null;
    appendMessage('me', text, Date.now(), clientMsgId, replyPayload);
    socket.emit('send_message', { text, clientMsgId, replyTo: replyPayload });
    clearReplyState();
    el.messageInput.value = '';
    resizeComposer();

    if (isCurrentlyTyping) {
      isCurrentlyTyping = false;
      socket.emit('typing', false);
    }
  });

  el.messageInput.addEventListener('input', () => {
    resizeComposer();
    if (chatState !== 'connected') return;
    if (!isCurrentlyTyping) {
      isCurrentlyTyping = true;
      socket.emit('typing', true);
    }
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      isCurrentlyTyping = false;
      socket.emit('typing', false);
    }, 1400);
  });

  el.messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      el.chatForm.requestSubmit();
    }
  });

  el.icebreakerBtn.addEventListener('click', () => {
    if (chatState !== 'connected') return;
    const pool = ICEBREAKERS[lang] || ICEBREAKERS.en;
    el.messageInput.value = pool[Math.floor(Math.random() * pool.length)];
    el.messageInput.focus();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (activeReply) return clearReplyState();
      if (el.agePopupModal && !el.agePopupModal.classList.contains('hidden')) return closeAgePopup();
      if (!el.reportModal.classList.contains('hidden')) return el.reportModal.classList.add('hidden');
      if (chatState === 'connected' || chatState === 'disconnected') handleNextClick();
    }
  });

  const closeReport = () => el.reportModal.classList.add('hidden');
  el.closeReportBtn.addEventListener('click', closeReport);
  el.cancelReportBtn.addEventListener('click', closeReport);
  el.submitReportBtn.addEventListener('click', () => {
    const selected = document.querySelector('input[name="reportReason"]:checked');
    socket.emit('report_stranger', { reason: selected ? selected.value : 'other' });
    closeReport();
  });

  // Keep chat room pinned to exact visible viewport on mobile (keyboard open/close + old Android fallback)
  function syncChatViewport() {
    const vv = window.visualViewport;
    const h = vv ? Math.round(vv.height) : window.innerHeight;
    const top = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;
    document.documentElement.style.setProperty('--chat-vh', h + 'px');
    document.documentElement.style.setProperty('--chat-top', top + 'px');
    if (el.chatBody && !el.chatView.classList.contains('hidden')) {
      el.chatBody.scrollTop = el.chatBody.scrollHeight;
    }
  }
  syncChatViewport();
  window.addEventListener('resize', syncChatViewport);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncChatViewport);
    window.visualViewport.addEventListener('scroll', syncChatViewport);
  }

  // Immediately notify partner when tab is actually closed/reloaded (does NOT fire on mobile minimize/Recent apps)
  window.addEventListener('beforeunload', () => {
    if (
      (chatState === 'connected' || chatState === 'reconnecting' || chatState === 'searching') &&
      socket.connected
    ) {
      socket.emit('leave_chat');
    }
  });

  // Instant socket wake-up when returning from mobile Recent apps
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !socket.connected) {
      socket.connect();
    }
  });

  // Dynamic Admin-controlled Social Bar & Native Banner loader (instant ON/OFF without Cloudflare purge)
  (async function loadAdminControlledAds() {
    try {
      const res = await fetch('/api/ads-config', { cache: 'no-store' });
      const data = await res.json();
      if (data && data.socialBarEnabled && data.socialBarSrc) {
        const s = document.createElement('script');
        s.setAttribute('data-cfasync', 'false');
        s.src = data.socialBarSrc;
        document.body.appendChild(s);
      }
      if (data && data.nativeBannerEnabled && data.nativeBannerSrc && data.nativeBannerKey) {
        if (el.homeNativeAdMount) el.homeNativeAdMount.classList.remove('hidden');
        if (el.setupNativeAdMount) el.setupNativeAdMount.classList.remove('hidden');
        const card = document.createElement('div');
        card.id = 'sharedNativeAd';
        card.className = 'native-ad-card';
        card.setAttribute('aria-label', 'Sponsored');
        card.innerHTML = `<span class="ad-label">Sponsored</span><div id="container-${data.nativeBannerKey}"></div>`;
        const ns = document.createElement('script');
        ns.async = true;
        ns.setAttribute('data-cfasync', 'false');
        ns.src = data.nativeBannerSrc;
        card.appendChild(ns);
        dynamicNativeAdCard = card;
        const mount = currentScreen === 'setup' ? el.setupNativeAdMount : el.homeNativeAdMount;
        if (mount) mount.appendChild(card);
      }
    } catch {}
  })();

  // Soft Two Strangers+ Promo Top Bar & Occasional Dismissible Popup (Soft Mode Only)
  const plusTopBar = document.getElementById('plusTopBar');
  const closePlusTopBarBtn = document.getElementById('closePlusTopBarBtn');
  const plusPromoModal = document.getElementById('plusPromoModal');
  const closePlusPromoBtn = document.getElementById('closePlusPromoBtn');

  if (sessionStorage.getItem('plus_bar_closed') === '1' && plusTopBar) {
    plusTopBar.classList.add('hidden');
    document.body.classList.remove('has-plus-bar');
  }
  if (closePlusTopBarBtn && plusTopBar) {
    closePlusTopBarBtn.addEventListener('click', () => {
      plusTopBar.classList.add('hidden');
      document.body.classList.remove('has-plus-bar');
      sessionStorage.setItem('plus_bar_closed', '1');
    });
  }

  let plusPromoDisconnectCount = 0;
  let lastPlusPromoTs = Number(sessionStorage.getItem('plus_promo_last_ts') || 0);
  const PLUS_PROMO_COOLDOWN_MS = 5 * 60 * 1000; // Every 5 minutes

  function showPlusPromoModal() {
    if (!plusPromoModal || !plusPromoModal.classList.contains('hidden')) return;
    if (el.agePopupModal && !el.agePopupModal.classList.contains('hidden')) return;
    if (el.reportModal && !el.reportModal.classList.contains('hidden')) return;
    if (el.friendsModal && !el.friendsModal.classList.contains('hidden')) return;
    lastPlusPromoTs = Date.now();
    sessionStorage.setItem('plus_promo_last_ts', String(lastPlusPromoTs));
    plusPromoModal.classList.remove('hidden');
  }

  function closePlusPromoModal() {
    if (plusPromoModal) plusPromoModal.classList.add('hidden');
  }

  function maybeShowPlusPromoOnDisconnect() {
    plusPromoDisconnectCount += 1;
    if (Date.now() - lastPlusPromoTs >= PLUS_PROMO_COOLDOWN_MS) {
      setTimeout(() => {
        if (chatState === 'disconnected') showPlusPromoModal();
      }, 900);
    }
  }

  // First gentle reminder 20s after visit, then repeat every 5 minutes (always dismissible via X)
  setTimeout(() => {
    if (Date.now() - lastPlusPromoTs >= PLUS_PROMO_COOLDOWN_MS) {
      showPlusPromoModal();
    }
  }, 20000);
  setInterval(() => {
    if (Date.now() - lastPlusPromoTs >= PLUS_PROMO_COOLDOWN_MS) {
      showPlusPromoModal();
    }
  }, 30000);

  if (closePlusPromoBtn) closePlusPromoBtn.addEventListener('click', closePlusPromoModal);
  if (plusPromoModal) {
    plusPromoModal.addEventListener('click', (e) => {
      if (e.target === plusPromoModal) closePlusPromoModal();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && plusPromoModal && !plusPromoModal.classList.contains('hidden')) {
      closePlusPromoModal();
    }
  });

  // Show soft welcome promo once ~6s after arrival (never interrupts active chat)
  if (Date.now() - lastPlusPromoTs >= PLUS_PROMO_COOLDOWN_MS) {
    setTimeout(() => {
      if (chatState === 'lobby') showPlusPromoModal();
    }, 6000);
  }

  applyTheme();
  applyLanguage();
})();
