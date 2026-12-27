/* =========================================================
   شهر بشهر — منطق التطبيق
   كل البيانات على الموبايل (localStorage). مفيش سيرفر،
   مفيش حسابات، مفيش أي طلب شبكة.
   ========================================================= */
(function () {
  'use strict';

  var STORE_KEY = 'shahr-b-shahr.v1';
  var APP_VERSION = '1.0.0';

  /* ---------------- أدوات صغيرة ---------------- */
  function uid() {
    return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  /* ---------------- التواريخ ---------------- */
  var LOCALE = 'ar-EG-u-nu-latn';
  var fmtDayNum = new Intl.DateTimeFormat(LOCALE, { day: 'numeric' });
  var fmtMonthShort = new Intl.DateTimeFormat(LOCALE, { month: 'long' });
  var fmtWeekday = new Intl.DateTimeFormat(LOCALE, { weekday: 'long' });
  var fmtClock = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit' });

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayISO(d) {
    var now = d || new Date();
    return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
  }

  function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function dateOf(appt) {
    var parts = String(appt.date || '').split('-');
    var time = String(appt.time || '00:00').split(':');
    return new Date(
      Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]),
      Number(time[0] || 0), Number(time[1] || 0)
    );
  }

  function dayDiff(isoDate) {
    var parts = String(isoDate).split('-');
    var target = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return Math.round((startOfDay(target) - startOfDay(new Date())) / 86400000);
  }

  function relativeDay(isoDate) {
    var diff = dayDiff(isoDate);
    if (diff === 0) return 'النهارده';
    if (diff === 1) return 'بكرة';
    if (diff === 2) return 'بعد بكرة';
    if (diff === -1) return 'امبارح';
    if (diff > 2) return 'بعد ' + diff + (diff <= 10 ? ' أيام' : ' يوم');
    return 'فات ' + Math.abs(diff) + (Math.abs(diff) <= 10 ? ' أيام' : ' يوم');
  }

  function longDate(isoDate) {
    var d = dateOf({ date: isoDate, time: '00:00' });
    return fmtWeekday.format(d) + ' ' + fmtDayNum.format(d) + ' ' + fmtMonthShort.format(d);
  }

  function clockLabel(time) {
    if (!time) return '';
    var parts = String(time).split(':');
    var d = new Date(2000, 0, 1, Number(parts[0] || 0), Number(parts[1] || 0));
    return fmtClock.format(d);
  }

  /* ---------------- أيقونات ---------------- */
  var PATHS = {
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    back: '<path d="M9 5l7 7-7 7"/>',
    chev: '<path d="M14 6l-6 6 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    trash: '<path d="M4 7h16M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7m-8 0l.8 12a2 2 0 0 0 2 1.9h4.4a2 2 0 0 0 2-1.9L17 7"/>',
    phone: '<path d="M6.6 3.5h2.2l1.7 4.2-2 1.4a12 12 0 0 0 5.4 5.4l1.4-2 4.2 1.7v2.2a2.4 2.4 0 0 1-2.6 2.4A16.6 16.6 0 0 1 4.2 6.1 2.4 2.4 0 0 1 6.6 3.5z"/>',
    calendar: '<rect x="3.5" y="5.5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10.5h17"/>',
    list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.7" cy="6.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.7" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4.7" cy="17.5" r="1.1" fill="currentColor" stroke="none"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="8.5" cy="11" r="2.2"/><path d="M5.5 16.2c.5-1.4 1.7-2.1 3-2.1s2.5.7 3 2.1M14.5 10h4M14.5 13.5h4"/>',
    download: '<path d="M12 4v10m0 0l-3.6-3.6M12 14l3.6-3.6M5 17.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-1.5"/>',
    upload: '<path d="M12 15V5m0 0L8.4 8.6M12 5l3.6 3.6M5 17.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-1.5"/>',
    pause: '<rect x="8" y="5" width="3" height="14" rx="1.4" fill="currentColor" stroke="none"/><rect x="13" y="5" width="3" height="14" rx="1.4" fill="currentColor" stroke="none"/>',
    edit: '<path d="M4 20h4l10-10a2.6 2.6 0 0 0-3.7-3.7L4.3 16.3 4 20z"/>',
    heart: '<path d="M12 20s-7.2-4.4-7.2-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7.2 2.8C19.2 15.6 12 20 12 20z"/>',
    bag: '<path d="M4.5 8.5h15l-1.1 11a2 2 0 0 1-2 1.8H7.6a2 2 0 0 1-2-1.8L4.5 8.5z"/><path d="M9 8.5V6a3 3 0 0 1 6 0v2.5"/>',
    bottle: '<path d="M10 3h4v2.5h-4zM9.5 5.5h5a2.5 2.5 0 0 1 2.5 2.5v10.5a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 7 18.5V8a2.5 2.5 0 0 1 2.5-2.5z"/><path d="M9 10h6M9 13.5h6M9 17h4"/>',
    crib: '<path d="M4 8h16v9H4zM4 12h16M8 8v9M12 8v9M16 8v9M5.5 17v3M18.5 17v3"/>',
    cart: '<path d="M3 5h2.2l2.3 10.4h10.2L20 7.5H6.4"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
    folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h3.6l2 2.4h7.4a2 2 0 0 1 2 2v8.6a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    crown: '<path d="M4 17.5l-1.2-9 5 3.6L12 5l4.2 7.1 5-3.6-1.2 9z"/>',
    spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M18 6l-2 2M8 16l-2 2"/>',
    note: '<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14 3.5V8h4.5M9 12.5h6M9 16h4"/>',
    shield: '<path d="M12 3.5l7 2.5v6c0 4-3 7-7 8.5-4-1.5-7-4.5-7-8.5V6z"/>',
    drop: '<path d="M12 3.5s6 6.4 6 10.2A6 6 0 0 1 6 13.7C6 9.9 12 3.5 12 3.5z"/>',
    camera: '<path d="M3.5 8.5h3.2l1.6-2.2h7.4l1.6 2.2h3.2v10.5H3.5z"/><circle cx="12" cy="13.4" r="3.3"/>'
  };

  function icon(name, cls) {
    var body = PATHS[name] || '';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' +
      (cls ? ' class="' + cls + '"' : '') + '>' + body + '</svg>';
  }

  /* ---------------- البيانات الافتراضية ---------------- */
  var LIST_DEFS = [
    {
      id: 'hospital',
      title: 'شنطة المستشفى',
      icon: 'bag',
      items: [
        'قميص نوم قطن (2)',
        'برنس حمام',
        'شبشب للحمام',
        'فوط صحية كبيرة (باكيت)',
        'ملابس داخلية قطن (3)',
        'حمالات صدر للرضاعة (2)',
        'فوط للصدر (باكيت)',
        'مشط وشامبو وصابون',
        'فرشاة سنان ومعجون',
        'كريم مرطب للجسم',
        'كوباية وشلمونة',
        'كيس للملابس المتسخة',
        'شاحن تليفون طويل',
        'ملف الأوراق والتحاليل',
        'لبس الخروج',
        'سناكس ومياه'
      ]
    },
    {
      id: 'baby',
      title: 'شنطة البيبي',
      icon: 'bottle',
      items: [
        'بادي نص كم (3)',
        'بادي كم طويل (3)',
        'بنطلون (2)',
        'قبعة (2)',
        'جوارب (3)',
        'قفازات (2)',
        'بافتة قطن (2)',
        'لفة بيبي (2)',
        'فوط بيبي مقاس صغير (باكيت)',
        'مناديل مبللة',
        'كريم ترطيب للبيبي',
        'كيس للملابس',
        'شنطة صغيرة للخروج'
      ]
    },
    {
      id: 'room',
      title: 'أوضة البيبي',
      icon: 'crib',
      items: [
        'سرير بيبي ومرتبة',
        'ملاءة (2)',
        'شرشف مطاطي (2)',
        'بطانية خفيفة',
        'ناموسية',
        'ستارة تعتيم',
        'أباجورة هادية',
        'كومودينو جانب السرير',
        'كرسي هزاز',
        'سلة مهملات بغطا',
        'سجادة صغيرة',
        'رفوف تنظيم'
      ]
    },
    {
      id: 'shopping',
      title: 'المشتريات',
      icon: 'cart',
      items: [
        'عربية بيبي',
        'كرسي سيارة للبيبي',
        'شنطة تغيير',
        'حمالة بيبي',
        'ببرونة (2)',
        'حوض استحمام صغير',
        'منشفة بغطا رأس',
        'صابون وشامبو للبيبي',
        'مقص أظافر للبيبي',
        'فرشاة شعر ناعمة',
        'مناديل قطن',
        'مروحة هادية'
      ]
    },
    {
      id: 'papers',
      title: 'الأوراق الرسمية',
      icon: 'folder',
      items: [
        'شهادة الميلاد (أصل وكوبي)',
        'بطاقة الرقم القومي (الأم)',
        'بطاقة الرقم القومي (الأب)',
        'قسيمة الجواز',
        'كارت التأمين',
        'ملف التحاليل والسونار',
        'كارت متابعة الحمل',
        'ورق حجز المستشفى',
        'إيصالات الدفع',
        'صور شخصية (2)'
      ]
    }
  ];

  var BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  function emptyEmergency() {
    return {
      bloodType: '',
      doctorName: '',
      doctorPhone: '',
      hospitalName: '',
      hospitalPhone: '',
      hospitalAddress: '',
      contactName: '',
      contactPhone: ''
    };
  }

  function defaultState() {
    return {
      version: 1,
      welcomeSeen: false,
      paused: false,
      appointments: [],
      lists: LIST_DEFS.map(function (def) {
        return {
          id: def.id,
          items: def.items.map(function (text) { return { id: uid(), text: text, done: false }; })
        };
      }),
      emergency: emptyEmergency()
    };
  }

  /* ---------------- التخزين ---------------- */
  var state = defaultState();

  function normalize(raw) {
    var base = defaultState();
    if (!raw || typeof raw !== 'object') return base;

    var out = {
      version: 1,
      welcomeSeen: !!raw.welcomeSeen,
      paused: !!raw.paused,
      appointments: [],
      lists: [],
      emergency: emptyEmergency()
    };

    if (Array.isArray(raw.appointments)) {
      out.appointments = raw.appointments.filter(function (a) {
        return a && typeof a.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.date);
      }).map(function (a) {
        return {
          id: String(a.id || uid()),
          type: ['زيارة', 'تحليل', 'أشعة'].indexOf(a.type) >= 0 ? a.type : 'زيارة',
          date: a.date,
          time: typeof a.time === 'string' && /^\d{2}:\d{2}$/.test(a.time) ? a.time : '',
          place: String(a.place || ''),
          note: String(a.note || ''),
          createdAt: Number(a.createdAt) || Date.now()
        };
      });
    }

    LIST_DEFS.forEach(function (def) {
      var found = Array.isArray(raw.lists) ? raw.lists.filter(function (l) { return l && l.id === def.id; })[0] : null;
      if (found && Array.isArray(found.items)) {
        out.lists.push({
          id: def.id,
          items: found.items.filter(function (it) { return it && typeof it.text === 'string'; }).map(function (it) {
            return { id: String(it.id || uid()), text: it.text, done: !!it.done };
          })
        });
      } else {
        out.lists.push(base.lists.filter(function (l) { return l.id === def.id; })[0]);
      }
    });

    if (raw.emergency && typeof raw.emergency === 'object') {
      Object.keys(out.emergency).forEach(function (key) {
        if (typeof raw.emergency[key] === 'string') out.emergency[key] = raw.emergency[key];
      });
    }

    return out;
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) state = normalize(JSON.parse(raw));
    } catch (err) {
      state = defaultState();
    }
  }

  var saveFailed = false;
  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      saveFailed = false;
      return true;
    } catch (err) {
      if (!saveFailed) {
        saveFailed = true;
        toast('مش قادر أحفظ على الموبايل. جرّبي تفضي مساحة شوية.');
      }
      return false;
    }
  }

  function listById(id) {
    return state.lists.filter(function (l) { return l.id === id; })[0] || null;
  }

  function listMeta(id) {
    return LIST_DEFS.filter(function (d) { return d.id === id; })[0] || { title: 'قايمة', icon: 'list' };
  }

  /* ---------------- توست + تأكيد ---------------- */
  var toastTimer = null;
  function toast(message) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.setAttribute('data-show', '1');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.removeAttribute('data-show'); }, 2600);
  }

  function confirmSheet(opts) {
    return new Promise(function (resolve) {
      var wrap = document.createElement('div');
      wrap.className = 'sheet-backdrop';
      wrap.innerHTML =
        '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">' +
          '<h2 class="sheet__title" id="sheet-title">' + esc(opts.title) + '</h2>' +
          (opts.text ? '<p class="sheet__text">' + esc(opts.text) + '</p>' : '') +
          '<div class="sheet__actions">' +
            '<button type="button" class="btn btn--' + (opts.danger ? 'danger' : 'primary') + ' btn--block" data-yes>' +
              esc(opts.confirm || 'أيوه') + '</button>' +
            '<button type="button" class="btn btn--ghost btn--block" data-no>' +
              esc(opts.cancel || 'لا، خلاص') + '</button>' +
          '</div>' +
        '</div>';

      function close(result) {
        document.removeEventListener('keydown', onKey);
        wrap.remove();
        resolve(result);
      }
      function onKey(e) { if (e.key === 'Escape') close(false); }

      wrap.addEventListener('click', function (e) {
        if (e.target === wrap) return close(false);
        if (e.target.closest('[data-yes]')) return close(true);
        if (e.target.closest('[data-no]')) return close(false);
      });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(wrap);
      var yes = wrap.querySelector('[data-yes]');
      if (yes) yes.focus();
    });
  }

  /* ---------------- الراوتر ---------------- */
  var appEl = document.getElementById('app');
  var stack = [];
  var HOME = '/appointments';

  function currentPath() { return stack.length ? stack[stack.length - 1] : HOME; }

  function parsePath(path) {
    var parts = path.replace(/^\/+/, '').split('/');
    return { name: parts[0] || 'appointments', a: parts[1] || '', b: parts[2] || '' };
  }

  function go(path) {
    if (path === currentPath()) { render(); return; }
    stack.push(path);
    history.pushState({ i: stack.length - 1, path: path }, '', '#' + path);
    render();
  }

  function replaceTo(path) {
    if (stack.length) stack[stack.length - 1] = path;
    else stack.push(path);
    history.replaceState({ i: stack.length - 1, path: path }, '', '#' + path);
    render();
  }

  function back(fallback) {
    if (stack.length > 1) { history.back(); return; }
    if (fallback) { replaceTo(fallback); return; }
    render();
  }

  window.addEventListener('popstate', function (e) {
    var st = e.state || {};
    var idx = typeof st.i === 'number' ? st.i : 0;
    stack = stack.slice(0, idx);
    if (st.path) stack.push(st.path);
    if (!stack.length) stack.push(HOME);
    render();
  });

  window.addEventListener('hashchange', function () {
    var path = (location.hash || '').replace(/^#/, '') || HOME;
    if (path === currentPath()) return;
    stack.push(path);
    history.replaceState({ i: stack.length - 1, path: path }, '', '#' + path);
    render();
  });

  /* ---------------- عناصر مشتركة ---------------- */
  function topbar(opts) {
    var backBtn = opts.back === false
      ? '<span class="icon-btn icon-btn--ghost icon-btn--placeholder" aria-hidden="true"></span>'
      : '<button type="button" class="icon-btn" data-back aria-label="رجوع">' + icon('back') + '</button>';

    var action = opts.gear
      ? '<button type="button" class="icon-btn" data-nav="/settings" aria-label="الإعدادات">' + icon('gear') + '</button>'
      : '<span class="icon-btn icon-btn--ghost icon-btn--placeholder" aria-hidden="true"></span>';

    return '<header class="topbar">' + backBtn +
      '<div class="topbar__main">' +
        '<h1 class="topbar__title">' + esc(opts.title) + '</h1>' +
        (opts.sub ? '<span class="topbar__sub">' + esc(opts.sub) + '</span>' : '') +
      '</div>' + action + '</header>';
  }

  function tabbar(active) {
    var tabs = [
      { path: '/appointments', label: 'مواعيدي', ic: 'calendar' },
      { path: '/lists', label: 'قوايمي', ic: 'list' },
      { path: '/prescriptions', label: 'روشتاتي', ic: 'camera' },
      { path: '/emergency', label: 'الطوارئ', ic: 'card' }
    ];
    return '<nav class="tabbar" aria-label="أقسام التطبيق">' + tabs.map(function (t) {
      return '<button type="button" class="tabbar__item" data-nav="' + t.path + '"' +
        (t.path === active ? ' aria-current="page"' : '') + '>' +
        icon(t.ic) + '<span>' + t.label + '</span></button>';
    }).join('') + '</nav>';
  }

  /* ---------------- شاشة الترحيب ---------------- */
  function viewWelcome() {
    return {
      title: 'أهلاً',
      html:
        '<div class="screen screen--plain">' +
          '<div class="welcome">' +
            '<div class="welcome__mark">' +
              '<span class="welcome__crown">' + icon('crown') + '</span>' +
              icon('heart') +
            '</div>' +
            '<h1 class="welcome__name">شهر بشهر</h1>' +
            '<p class="welcome__line">ورقك ومواعيدك في مكان واحد</p>' +
            '<div class="welcome__spacer"></div>' +
            '<button type="button" class="btn btn--primary btn--block" data-action="start">يلا نبدأ</button>' +
            '<p class="welcome__note">كل حاجة بتتسجل على موبايلك وبس، من غير حساب ومن غير إنترنت.</p>' +
          '</div>' +
        '</div>'
    };
  }

  /* ---------------- مواعيدي ---------------- */
  function byDateTime(a, b) { return dateOf(a) - dateOf(b); }

  function splitAppointments() {
    var now = Date.now();
    var all = state.appointments.slice().sort(byDateTime);
    var upcoming = all.filter(function (a) { return dateOf(a).getTime() >= now; });
    var past = all.filter(function (a) { return dateOf(a).getTime() < now; }).reverse();
    return { upcoming: upcoming, past: past };
  }

  function typeBadge(type) {
    return '<span class="appt__type" data-type="' + esc(type) + '">' + esc(type) + '</span>';
  }

  function nextCard(appt) {
    return '<button type="button" class="next" data-nav="/appointments/edit/' + esc(appt.id) + '">' +
      '<div class="next__head">' +
        '<span class="next__label">' + icon('spark') + 'الموعد الجاي</span>' +
        '<span class="next__count">' + esc(relativeDay(appt.date)) + '</span>' +
      '</div>' +
      '<div class="next__type">' + esc(appt.type) + '</div>' +
      (appt.place ? '<div class="next__place">' + esc(appt.place) + '</div>' : '') +
      '<div class="next__when">' + esc(longDate(appt.date)) +
        (appt.time ? ' · ' + esc(clockLabel(appt.time)) : '') + '</div>' +
      (appt.note ? '<div class="next__note">' + esc(appt.note) + '</div>' : '') +
      '</button>';
  }

  function apptRow(appt, isPast) {
    var d = dateOf(appt);
    return '<button type="button" class="card appt' + (isPast ? ' appt--past' : '') + '" ' +
      'data-nav="/appointments/edit/' + esc(appt.id) + '">' +
      '<span class="appt__date">' +
        '<span class="appt__day">' + esc(fmtDayNum.format(d)) + '</span>' +
        '<span class="appt__month">' + esc(fmtMonthShort.format(d)) + '</span>' +
      '</span>' +
      '<span class="appt__body">' +
        '<span class="appt__row">' + typeBadge(appt.type) + '</span>' +
        '<span class="appt__place">' + esc(appt.place || 'من غير مكان') + '</span>' +
        '<span class="appt__meta">' + esc(relativeDay(appt.date)) +
          (appt.time ? ' · ' + esc(clockLabel(appt.time)) : '') + '</span>' +
      '</span>' +
      '<span class="appt__chev">' + icon('chev') + '</span>' +
      '</button>';
  }

  function soonBanner(appt) {
    var diff = dateOf(appt).getTime() - Date.now();
    if (diff < 0 || diff > 24 * 60 * 60 * 1000) return '';
    var hours = Math.floor(diff / 3600000);
    var mins = Math.round((diff % 3600000) / 60000);
    var when;
    if (diff < 60 * 60 * 1000) {
      when = 'فاضل ' + Math.max(mins, 1) + ' دقيقة على موعدك';
    } else if (hours < 2) {
      when = 'فاضل ساعة على موعدك';
    } else if (hours < 3) {
      when = 'فاضل ساعتين على موعدك';
    } else if (hours < 4) {
      when = 'فاضل ' + hours + ' ساعات على موعدك';
    } else {
      when = 'موعدك النهارده' + (appt.time ? ' الساعة ' + clockLabel(appt.time) : '');
    }

    return '<div class="soon">' +
      '<span class="soon__icon">' + icon('calendar') + '</span>' +
      '<span class="soon__body">' +
        '<span class="soon__title">' + esc(when) + '</span>' +
        '<span class="soon__sub">' + esc(appt.type) + (appt.place ? ' — ' + esc(appt.place) : '') + '</span>' +
      '</span></div>';
  }

  function viewAppointments() {
    var split = splitAppointments();
    var upcoming = split.upcoming;
    var past = split.past;
    var body = '';

    if (upcoming.length) body += soonBanner(upcoming[0]);

    if (upcoming.length) {
      body += nextCard(upcoming[0]);
      body += '<button type="button" class="btn btn--primary btn--block btn--add" data-nav="/appointments/new">' +
        icon('plus') + 'ضيفي موعد</button>';

      if (upcoming.length > 1) {
        body += '<h2 class="section-title">مواعيد جاية كمان</h2><div class="stack">' +
          upcoming.slice(1).map(function (a) { return apptRow(a, false); }).join('') + '</div>';
      }
    } else {
      body += '<div class="empty">' +
        '<span class="empty__icon">' + icon('calendar') + '</span>' +
        '<p class="empty__title">مفيش مواعيد لسه</p>' +
        '<p class="empty__text">أول ما تضيفي موعد، هيظهر هنا فوق وبيبان فاضل عليه قد إيه.</p>' +
        '</div>' +
        '<button type="button" class="btn btn--primary btn--block btn--add" data-nav="/appointments/new">' +
        icon('plus') + 'ضيفي موعد</button>';
    }

    if (past.length) {
      body += '<h2 class="section-title">اللي فات</h2><div class="stack">' +
        past.map(function (a) { return apptRow(a, true); }).join('') + '</div>';
    }

    return {
      title: 'مواعيدي',
      html: '<div class="screen has-tabs">' + topbar({ title: 'مواعيدي', gear: true, back: false }) +
        '<main class="page">' + body + '</main>' + tabbar('/appointments') + '</div>'
    };
  }

  /* ---------------- إضافة / تعديل موعد ---------------- */
  function findAppointment(id) {
    return state.appointments.filter(function (a) { return a.id === id; })[0] || null;
  }

  function nextRoundHour() {
    var d = new Date();
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 1);
    return pad2(d.getHours()) + ':00';
  }

  function viewAppointmentForm(id) {
    var appt = id ? findAppointment(id) : null;
    if (id && !appt) {
      replaceTo('/appointments');
      return null;
    }
    var isEdit = !!appt;
    var data = appt || { type: 'زيارة', date: todayISO(), time: nextRoundHour(), place: '', note: '' };

    var types = ['زيارة', 'تحليل', 'أشعة'].map(function (t) {
      return '<label class="segmented__opt">' +
        '<input type="radio" name="type" value="' + t + '"' + (data.type === t ? ' checked' : '') + '>' +
        '<span>' + t + '</span></label>';
    }).join('');

    var html =
      '<div class="screen screen--inner">' +
        topbar({ title: isEdit ? 'تعديل الموعد' : 'موعد جديد' }) +
        '<form class="form" id="appt-form" novalidate>' +
          '<div class="field">' +
            '<span class="field__label">نوع الموعد</span>' +
            '<div class="segmented">' + types + '</div>' +
          '</div>' +
          '<div class="field field--row">' +
            '<div>' +
              '<label class="field__label" for="f-date">التاريخ</label>' +
              '<input class="input" id="f-date" name="date" type="date" value="' + esc(data.date) + '" required>' +
            '</div>' +
            '<div>' +
              '<label class="field__label" for="f-time">الوقت</label>' +
              '<input class="input" id="f-time" name="time" type="time" value="' + esc(data.time) + '">' +
            '</div>' +
          '</div>' +
          '<p class="error-text" id="date-error" role="alert">اكتبي التاريخ الأول.</p>' +
          '<div class="field">' +
            '<label class="field__label" for="f-place">المكان</label>' +
            '<input class="input" id="f-place" name="place" type="text" value="' + esc(data.place) + '" ' +
              'placeholder="زي: عيادة د. منى - شارع الجيش" autocomplete="off">' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="f-note">ملاحظة</label>' +
            '<textarea class="textarea" id="f-note" name="note" placeholder="أي حاجة تحبي تفتكريها">' +
              esc(data.note) + '</textarea>' +
          '</div>' +
          '<div class="form__actions">' +
            '<button type="submit" class="btn btn--primary btn--block">' +
              (isEdit ? 'احفظي التعديل' : 'احفظي الموعد') + '</button>' +
            (isEdit ? '<button type="button" class="btn btn--soft btn--block" data-action="add-calendar" ' +
              'data-id="' + esc(appt.id) + '">' + icon('calendar') + 'ضيفيه للتقويم</button>' : '') +
            (isEdit ? '<a class="btn btn--ghost btn--block" target="_blank" rel="noopener" href="' +
              esc(googleCalendarURL(appt)) + '">' + icon('note') + 'جوجل كالندر</a>' : '') +
            (isEdit ? '<button type="button" class="btn btn--danger btn--block" data-action="delete-appt" ' +
              'data-id="' + esc(appt.id) + '">احذفي الموعد</button>' : '') +
          '</div>' +
          (isEdit ? '<p class="settings-note">التنبيه بيجي من تقويم موبايلك نفسه، مش من التطبيق — ' +
            'كده بيوصلك حتى لو التطبيق مقفول.</p>' : '') +
        '</form>' +
      '</div>';

    return { title: isEdit ? 'تعديل الموعد' : 'موعد جديد', html: html };
  }

  /* ---------------- قوايمي ---------------- */
  function listStats(list) {
    var total = list.items.length;
    var done = list.items.filter(function (i) { return i.done; }).length;
    return { total: total, done: done, left: total - done, pct: total ? Math.round((done / total) * 100) : 0 };
  }

  function viewLists() {
    var cards = LIST_DEFS.map(function (def) {
      var list = listById(def.id);
      var s = listStats(list);
      var done = s.total > 0 && s.left === 0;
      return '<button type="button" class="card list-card' + (done ? ' list-card--done' : '') + '" ' +
        'data-nav="/lists/' + def.id + '">' +
        '<span class="list-card__head">' +
          '<span class="list-card__icon">' + icon(def.icon) + '</span>' +
          '<span class="list-card__title">' + esc(def.title) + '</span>' +
          '<span class="list-card__count">' + (done ? 'خلصت' : 'فاضل ' + s.left) + '</span>' +
        '</span>' +
        '<span class="progress"><span class="progress__bar" style="width:' + s.pct + '%"></span></span>' +
        '<span class="list-card__foot">' +
          '<span>' + (done ? 'كل اللي فيها تمام' : 'خلصت ' + s.done + ' من ' + s.total) + '</span>' +
          '<span>' + s.pct + '%</span>' +
        '</span>' +
        '</button>';
    }).join('');

    return {
      title: 'قوايمي',
      html: '<div class="screen has-tabs">' + topbar({ title: 'قوايمي', sub: '5 قوايم جاهزة، علّمي اللي خلص', gear: true, back: false }) +
        '<main class="page"><div class="stack">' + cards + '</div></main>' +
        tabbar('/lists') + '</div>'
    };
  }

  function viewListDetail(id) {
    var list = listById(id);
    if (!list) { replaceTo('/lists'); return null; }
    var meta = listMeta(id);
    var s = listStats(list);
    var done = s.total > 0 && s.left === 0;

    var items = list.items.length
      ? list.items.map(function (item) { return itemRowHTML(id, item); }).join('')
      : '<div class="empty"><p class="empty__title">القايمة فاضية</p>' +
        '<p class="empty__text">ضيفي أول بند من تحت.</p></div>';

    return {
      title: meta.title,
      html:
        '<div class="screen screen--inner">' +
          topbar({ title: meta.title }) +
          '<div class="list-head">' +
            '<div class="list-head__row">' +
              '<span class="list-head__title">' + (done ? 'خلصت كلها' : 'فاضل ' + s.left + ' من ' + s.total) + '</span>' +
              '<span class="list-head__remain">' + s.pct + '%</span>' +
            '</div>' +
            '<div class="progress' + (done ? ' progress--done' : '') + '">' +
              '<div class="progress__bar" style="width:' + s.pct + '%"></div></div>' +
          '</div>' +
          '<div class="items">' + items + '</div>' +
          '<form class="item-new" id="item-form">' +
            '<input class="input" id="item-input" type="text" placeholder="بند جديد…" autocomplete="off" ' +
              'aria-label="بند جديد">' +
            '<button type="submit" class="btn btn--primary btn--sm">ضيفي</button>' +
          '</form>' +
        '</div>'
    };
  }

  /* ---------------- بطاقة الطوارئ ---------------- */
  function telHref(phone) {
    var clean = String(phone || '').replace(/[^\d+]/g, '');
    return clean ? 'tel:' + clean : '';
  }

  function callButton(phone, label) {
    var href = telHref(phone);
    if (!href) {
      return '<span class="call-btn" aria-disabled="true">' + icon('phone') + 'مفيش رقم لسه</span>';
    }
    return '<a class="call-btn" href="' + esc(href) + '">' + icon('phone') + 'اتصلي ' + esc(label) + '</a>';
  }

  function viewEmergency() {
    var e = state.emergency;
    var hasAnything = Object.keys(e).some(function (k) { return e[k]; });

    var html =
      '<div class="screen has-tabs">' +
        topbar({ title: 'بطاقة الطوارئ', gear: true, back: false }) +
        '<main class="page">' +
          '<div class="blood">' +
            '<span class="blood__icon">' + icon('drop') + '</span>' +
            '<span class="blood__label">فصيلة الدم</span>' +
            '<span class="blood__value"' + (e.bloodType ? '' : ' data-empty="1"') + '>' +
              esc(e.bloodType || 'لسه') + '</span>' +
          '</div>';

    html += '<div class="stack contact-stack">' +
      '<div class="contact-card">' +
        '<div class="contact-card__role">الدكتور</div>' +
        '<div class="contact-card__name"' + (e.doctorName ? '' : ' data-empty="1"') + '>' +
          esc(e.doctorName || 'لسه مكتوب') + '</div>' +
        (e.doctorPhone ? '<div class="contact-card__meta"><span class="num" dir="ltr">' + esc(e.doctorPhone) + '</span></div>' : '') +
        callButton(e.doctorPhone, 'بالدكتور') +
      '</div>' +
      '<div class="contact-card">' +
        '<div class="contact-card__role">المستشفى</div>' +
        '<div class="contact-card__name"' + (e.hospitalName ? '' : ' data-empty="1"') + '>' +
          esc(e.hospitalName || 'لسه مكتوب') + '</div>' +
        (e.hospitalAddress ? '<div class="contact-card__meta">' + esc(e.hospitalAddress) + '</div>' : '') +
        (e.hospitalPhone ? '<div class="contact-card__meta"><span class="num" dir="ltr">' + esc(e.hospitalPhone) + '</span></div>' : '') +
        callButton(e.hospitalPhone, 'بالمستشفى') +
      '</div>' +
      '<div class="contact-card">' +
        '<div class="contact-card__role">شخص للطوارئ</div>' +
        '<div class="contact-card__name"' + (e.contactName ? '' : ' data-empty="1"') + '>' +
          esc(e.contactName || 'لسه مكتوب') + '</div>' +
        (e.contactPhone ? '<div class="contact-card__meta"><span class="num" dir="ltr">' + esc(e.contactPhone) + '</span></div>' : '') +
        callButton(e.contactPhone, 'بيه') +
      '</div>' +
      '</div>';

    html += '<div class="form__actions">' +
      '<button type="button" class="btn btn--soft btn--block" data-nav="/emergency/edit">' +
        icon('edit') + (hasAnything ? 'تعديل البطاقة' : 'اكملي البطاقة') + '</button>' +
      '</div>';

    if (!hasAnything) {
      html += '<p class="settings-note">البطاقة دي بتتفتح بسرعة وقت الحاجة، عشان كده خليها مكتملة.</p>';
    }

    html += '</main>' + tabbar('/emergency') + '</div>';

    return { title: 'بطاقة الطوارئ', html: html };
  }

  function viewEmergencyEdit() {
    var e = state.emergency;
    var bloodOptions = '<option value="">اختاري</option>' + BLOOD_TYPES.map(function (b) {
      return '<option value="' + b + '"' + (e.bloodType === b ? ' selected' : '') + '>' + b + '</option>';
    }).join('');

    var html =
      '<div class="screen screen--inner">' +
        topbar({ title: 'تعديل البطاقة' }) +
        '<form class="form" id="emergency-form" novalidate>' +
          '<div class="field">' +
            '<label class="field__label" for="e-blood">فصيلة الدم</label>' +
            '<select class="select" id="e-blood" name="bloodType">' + bloodOptions + '</select>' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="e-doctor-name">اسم الدكتور</label>' +
            '<input class="input" id="e-doctor-name" name="doctorName" type="text" value="' + esc(e.doctorName) + '" autocomplete="off">' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="e-doctor-phone">تليفون الدكتور</label>' +
            '<input class="input" id="e-doctor-phone" name="doctorPhone" type="tel" inputmode="tel" value="' + esc(e.doctorPhone) + '">' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="e-hosp-name">اسم المستشفى</label>' +
            '<input class="input" id="e-hosp-name" name="hospitalName" type="text" value="' + esc(e.hospitalName) + '" autocomplete="off">' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="e-hosp-phone">تليفون المستشفى</label>' +
            '<input class="input" id="e-hosp-phone" name="hospitalPhone" type="tel" inputmode="tel" value="' + esc(e.hospitalPhone) + '">' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="e-hosp-address">عنوان المستشفى</label>' +
            '<input class="input" id="e-hosp-address" name="hospitalAddress" type="text" value="' + esc(e.hospitalAddress) + '" autocomplete="off">' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="e-contact-name">شخص للطوارئ</label>' +
            '<input class="input" id="e-contact-name" name="contactName" type="text" value="' + esc(e.contactName) + '" autocomplete="off">' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label" for="e-contact-phone">تليفونه</label>' +
            '<input class="input" id="e-contact-phone" name="contactPhone" type="tel" inputmode="tel" value="' + esc(e.contactPhone) + '">' +
          '</div>' +
          '<div class="form__actions">' +
            '<button type="submit" class="btn btn--primary btn--block">احفظي البطاقة</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    return { title: 'تعديل البطاقة', html: html };
  }

  /* ---------------- الإعدادات ---------------- */
  function viewSettings() {
    var html =
      '<div class="screen screen--inner">' +
        topbar({ title: 'الإعدادات' }) +
        '<main class="page">' +
          '<h2 class="section-title">نسخة تقرّيها أو تطبعيها</h2>' +
          '<div class="settings-group">' +
            '<button type="button" class="settings-row" data-action="print-doc">' +
              '<span class="settings-row__icon">' + icon('note') + '</span>' +
              '<span class="settings-row__body">' +
                '<span class="settings-row__title">نسخة للقراءة (PDF)</span>' +
                '<span class="settings-row__sub">ورقة مرتبة فيها كل حاجة — للطباعة أو الحفظ</span>' +
              '</span>' +
              '<span class="settings-row__chev">' + icon('chev') + '</span>' +
            '</button>' +
          '</div>' +

          '<h2 class="section-title">نسخة احتياطية للاسترجاع</h2>' +
          '<div class="settings-group">' +
            '<button type="button" class="settings-row" data-action="export">' +
              '<span class="settings-row__icon">' + icon('download') + '</span>' +
              '<span class="settings-row__body">' +
                '<span class="settings-row__title">نزّلي نسخة احتياطية</span>' +
                '<span class="settings-row__sub">ملف JSON للاسترجاع، فيه صورك كمان</span>' +
              '</span>' +
              '<span class="settings-row__chev">' + icon('chev') + '</span>' +
            '</button>' +
            '<button type="button" class="settings-row" data-action="share-backup">' +
              '<span class="settings-row__icon">' + icon('upload') + '</span>' +
              '<span class="settings-row__body">' +
                '<span class="settings-row__title">شاركي النسخة الاحتياطية</span>' +
                '<span class="settings-row__sub">تبعتيها واتساب أو درايف بضغطة</span>' +
              '</span>' +
              '<span class="settings-row__chev">' + icon('chev') + '</span>' +
            '</button>' +
            '<button type="button" class="settings-row" data-action="import">' +
              '<span class="settings-row__icon">' + icon('upload') + '</span>' +
              '<span class="settings-row__body">' +
                '<span class="settings-row__title">استيراد من نسخة</span>' +
                '<span class="settings-row__sub">يقرا ملف JSON ويرجّع بياناتك وصورك</span>' +
              '</span>' +
              '<span class="settings-row__chev">' + icon('chev') + '</span>' +
            '</button>' +
          '</div>' +
          '<p class="settings-note">ملف الـJSON للاسترجاع بس، مش للقراءة. ' +
            'اللي بتقرّيه أو تطبعيه هو «نسخة للقراءة» اللي فوق. ' +
            'الملفات بتنزل على موبايلك، ومش بتتبعت لأي مكان.</p>' +

          '<h2 class="section-title">على راحتك</h2>' +
          '<div class="settings-group">' +
            '<button type="button" class="settings-row" data-action="pause">' +
              '<span class="settings-row__icon">' + icon('pause') + '</span>' +
              '<span class="settings-row__body">' +
                '<span class="settings-row__title">إيقاف مؤقت</span>' +
                '<span class="settings-row__sub">تقفلي الشاشة بهدوء لحد ما ترجعي</span>' +
              '</span>' +
              '<span class="settings-row__chev">' + icon('chev') + '</span>' +
            '</button>' +
          '</div>' +

          '<div class="about">' +
            '<div class="about__name">شهر بشهر</div>' +
            '<div>ورقك ومواعيدك في مكان واحد</div>' +
            '<div>الإصدار <span class="num" dir="ltr">' + APP_VERSION + '</span></div>' +
          '</div>' +
        '</main>' +
      '</div>';

    return { title: 'الإعدادات', html: html };
  }

  /* ---------------- الإيقاف المؤقت ---------------- */
  function viewPaused() {
    return {
      title: 'إيقاف مؤقت',
      html:
        '<div class="screen screen--plain">' +
          '<div class="paused">' +
            '<div class="paused__mark">' + icon('heart') + '</div>' +
            '<h1 class="paused__title">مفيش حاجة اتمسحت.</h1>' +
            '<p class="paused__text">لما تحبي ترجعي، كل حاجة زي ما هي.</p>' +
            '<button type="button" class="btn btn--soft" data-action="resume">رجوع</button>' +
          '</div>' +
        '</div>'
    };
  }

  /* ---------------- الرسم ---------------- */
  var lastRenderDay = todayISO();

  function render() {
    var path = currentPath();
    var r = parsePath(path);

    if (state.paused && r.name !== 'paused') { replaceTo('/paused'); return; }
    if (!state.paused && r.name === 'paused') { replaceTo(HOME); return; }
    if (!state.welcomeSeen && r.name !== 'welcome') { replaceTo('/welcome'); return; }

    var view = null;
    if (r.name === 'welcome') view = viewWelcome();
    else if (r.name === 'appointments') {
      if (r.a === 'new') view = viewAppointmentForm(null);
      else if (r.a === 'edit') view = viewAppointmentForm(r.b);
      else view = viewAppointments();
    } else if (r.name === 'lists') {
      view = r.a ? viewListDetail(r.a) : viewLists();
    } else if (r.name === 'prescriptions') {
      if (r.a === 'new') view = viewPhotoNew();
      else if (r.a === 'view') view = viewPhotoView(r.b);
      else view = viewPrescriptions();
    } else if (r.name === 'print') {
      view = viewPrint();
    } else if (r.name === 'emergency') {
      view = r.a === 'edit' ? viewEmergencyEdit() : viewEmergency();
    } else if (r.name === 'settings') {
      view = viewSettings();
    } else if (r.name === 'paused') {
      view = viewPaused();
    } else {
      replaceTo(HOME);
      return;
    }

    if (!view) return;

    appEl.innerHTML = view.html;
    document.title = 'شهر بشهر — ' + view.title;
    window.scrollTo(0, 0);
    lastRenderDay = todayISO();

    if (r.name === 'print' && autoPrintPending) {
      autoPrintPending = false;
      printNow();
    }
  }

  function fallbackFor(path) {
    var r = parsePath(path);
    if (r.name === 'lists') return '/lists';
    if (r.name === 'emergency') return '/emergency';
    if (r.name === 'prescriptions') return '/prescriptions';
    if (r.name === 'print') return HOME;
    if (r.name === 'appointments') return '/appointments';
    if (r.name === 'settings') return HOME;
    return HOME;
  }

  /* ---------------- أفعال ---------------- */
  function itemRowHTML(listId, item) {
    return '<div class="item' + (item.done ? ' item--done' : '') + '" data-item="' + esc(item.id) + '">' +
      '<button type="button" class="item__check" data-action="toggle-item" data-list="' + esc(listId) + '" ' +
        'data-item="' + esc(item.id) + '" aria-label="' + (item.done ? 'شيل العلامة' : 'علّمي إنه خلص') + '">' +
        icon('check') + '</button>' +
      '<span class="item__text">' + esc(item.text) + '</span>' +
      '<button type="button" class="item__del" data-action="delete-item" data-list="' + esc(listId) + '" ' +
        'data-item="' + esc(item.id) + '" aria-label="احذفي البند">' + icon('trash') + '</button>' +
      '</div>';
  }

  function refreshListProgress(list) {
    var s = listStats(list);
    var head = document.querySelector('.list-head');
    if (!head) return;
    var titleEl = head.querySelector('.list-head__title');
    var pctEl = head.querySelector('.list-head__remain');
    var bar = head.querySelector('.progress__bar');
    var wrap = head.querySelector('.progress');
    var done = s.total > 0 && s.left === 0;
    if (titleEl) titleEl.textContent = done ? 'خلصت كلها' : 'فاضل ' + s.left + ' من ' + s.total;
    if (pctEl) pctEl.textContent = s.pct + '%';
    if (bar) bar.style.width = s.pct + '%';
    if (wrap) wrap.classList.toggle('progress--done', done);
  }

  function toggleItem(btn) {
    var list = listById(btn.getAttribute('data-list'));
    if (!list) return;
    var id = btn.getAttribute('data-item');
    var item = list.items.filter(function (i) { return i.id === id; })[0];
    if (!item) return;
    item.done = !item.done;
    save();
    var row = btn.closest('.item');
    if (row) row.classList.toggle('item--done', item.done);
    btn.setAttribute('aria-label', item.done ? 'شيل العلامة' : 'علّمي إنه خلص');
    refreshListProgress(list);
  }

  function deleteItem(btn) {
    var list = listById(btn.getAttribute('data-list'));
    if (!list) return;
    var id = btn.getAttribute('data-item');
    list.items = list.items.filter(function (i) { return i.id !== id; });
    save();
    var row = btn.closest('.item');
    if (row) row.remove();
    refreshListProgress(list);
    toast('البند اتحذف');
  }

  function addItem(form) {
    var list = listById(parsePath(currentPath()).a);
    var input = form.querySelector('#item-input');
    if (!list || !input) return;
    var text = input.value.trim();
    if (!text) { input.focus(); return; }
    var item = { id: uid(), text: text, done: false };
    list.items.push(item);
    save();
    var host = document.querySelector('.items');
    if (host) {
      var empty = host.querySelector('.empty');
      if (empty) empty.remove();
      host.insertAdjacentHTML('beforeend', itemRowHTML(list.id, item));
      var row = host.lastElementChild;
      if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
    }
    input.value = '';
    input.focus();
    refreshListProgress(list);
  }

  function saveAppointment(form) {
    var data = new FormData(form);
    var date = String(data.get('date') || '');
    var error = form.querySelector('#date-error');

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      if (error) error.setAttribute('data-show', '1');
      var dateInput = form.querySelector('#f-date');
      if (dateInput) dateInput.focus();
      return;
    }
    if (error) error.removeAttribute('data-show');

    var r = parsePath(currentPath());
    var existing = r.a === 'edit' ? findAppointment(r.b) : null;
    var payload = {
      type: String(data.get('type') || 'زيارة'),
      date: date,
      time: String(data.get('time') || ''),
      place: String(data.get('place') || '').trim(),
      note: String(data.get('note') || '').trim()
    };

    if (existing) {
      Object.keys(payload).forEach(function (k) { existing[k] = payload[k]; });
    } else {
      state.appointments.push({
        id: uid(), type: payload.type, date: payload.date, time: payload.time,
        place: payload.place, note: payload.note, createdAt: Date.now()
      });
    }

    save();
    toast(existing ? 'التعديل اتحفظ' : 'الموعد اتحفظ');
    replaceTo('/appointments');
  }

  function saveEmergency(form) {
    var data = new FormData(form);
    Object.keys(state.emergency).forEach(function (key) {
      state.emergency[key] = String(data.get(key) || '').trim();
    });
    save();
    toast('البطاقة اتحفظت');
    replaceTo('/emergency');
  }

  async function buildBackupPayload() {
    var photoRows = [];
    for (var i = 0; i < photos.length; i++) {
      var photo = photos[i];
      try {
        photoRows.push({
          id: photo.id,
          type: photo.type,
          date: photo.date,
          note: photo.note,
          createdAt: photo.createdAt,
          dataUrl: await blobToDataURL(photo.blob)
        });
      } catch (err) { /* صورة مش مقروءة، نكمّل */ }
    }

    return {
      app: 'شهر بشهر',
      kind: 'shahr-b-shahr-backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      data: state,
      photos: photoRows
    };
  }

  async function exportBackup() {
    var payload = await buildBackupPayload();
    var blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    downloadBlob(blob, 'shahr-b-shahr-' + todayISO() + '.json');
    toast('النسخة نزلت على موبايلك');
  }

  async function shareBackup() {
    var payload = await buildBackupPayload();
    var blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    var name = 'shahr-b-shahr-' + todayISO() + '.json';
    var file;
    try {
      file = new File([blob], name, { type: 'application/json' });
    } catch (err) { file = null; }

    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'نسخة احتياطية — شهر بشهر' });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    downloadBlob(blob, name);
    toast('الملف نزل على موبايلك — ابعته من هناك');
  }

  function shareApp() {
    var url = location.origin + location.pathname;
    if (navigator.share) {
      navigator.share({ title: 'شهر بشهر', text: 'ورقك ومواعيدك في مكان واحد', url: url })
        .catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        toast('اللينك اتنسخ');
      }).catch(function () { toast(url); });
      return;
    }
    toast(url);
  }

  function startImport() {
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { applyImport(String(reader.result || '')); };
      reader.onerror = function () { toast('مش قادر أقرا الملف'); };
      reader.readAsText(file);
    });
    input.click();
  }

  async function restorePhotos(rows) {
    await dbClear();
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (!row || !row.dataUrl) continue;
      try {
        await dbPut({
          id: String(row.id || uid()),
          type: PHOTO_TYPES.indexOf(row.type) >= 0 ? row.type : 'روشتة',
          date: String(row.date || todayISO()),
          note: String(row.note || ''),
          createdAt: Number(row.createdAt) || Date.now(),
          blob: dataURLToBlob(row.dataUrl)
        });
      } catch (err) { /* سيب الباقي يكمّل */ }
    }
  }

  async function applyImport(text) {
    var parsed = null;
    try { parsed = JSON.parse(text); } catch (err) { toast('الملف مش مقروء'); return; }

    var raw = parsed && parsed.data ? parsed.data : parsed;
    if (!raw || !Array.isArray(raw.appointments) || !Array.isArray(raw.lists)) {
      toast('الملف ده مش نسخة من شهر بشهر');
      return;
    }

    var hasPhotos = !!(parsed && Array.isArray(parsed.photos));
    var photoRows = hasPhotos ? parsed.photos : [];

    var ok = await confirmSheet({
      title: 'نرجّع النسخة دي؟',
      text: 'هيتم استبدال اللي على الموبايل باللي في الملف. اللي عندك دلوقتي هيتغيّر.',
      confirm: 'أيوه، رجّعيها',
      cancel: 'لا، سيبها'
    });
    if (!ok) return;

    state = normalize(raw);
    state.welcomeSeen = true;
    state.paused = false;
    save();

    if (hasPhotos) {
      try { await restorePhotos(photoRows); } catch (err) { /* الصور مش كلها، البيانات رجعت */ }
    }
    await loadPhotos();

    toast('رجعت البيانات');
    replaceTo(HOME);
  }

  /* ---------------- روشتاتي: صور على الجهاز (IndexedDB) ---------------- */
  var DB_NAME = 'shahr-b-shahr';
  var DB_STORE = 'photos';
  var dbPromise = null;
  var photos = [];
  var photoUrls = {};
  var pendingPhoto = null;
  var autoPrintPending = false;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) { reject(new Error('no-idb')); return; }
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    return dbPromise;
  }

  function dbAll() {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var req = db.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function dbPut(record) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(record);
        tx.oncomplete = function () { resolve(record); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function dbDelete(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(id);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function dbClear() {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).clear();
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function sortPhotos() {
    photos.sort(function (a, b) {
      var byDate = String(b.date || '').localeCompare(String(a.date || ''));
      if (byDate !== 0) return byDate;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  function loadPhotos() {
    return dbAll().then(function (rows) {
      photos = rows || [];
      sortPhotos();
      Object.keys(photoUrls).forEach(function (id) { URL.revokeObjectURL(photoUrls[id]); });
      photoUrls = {};
      photos.forEach(function (p) {
        if (p.blob) photoUrls[p.id] = URL.createObjectURL(p.blob);
      });
    }).catch(function () {
      photos = [];
      photoUrls = {};
    });
  }

  function findPhoto(id) {
    return photos.filter(function (p) { return p.id === id; })[0] || null;
  }

  function fileToBlob(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 1600;
        var w = img.naturalWidth || 0;
        var h = img.naturalHeight || 0;
        var scale = Math.min(1, max / Math.max(w, h));
        if (!w || !h) { URL.revokeObjectURL(url); resolve(file); return; }
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob(function (blob) { resolve(blob || file); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  function blobToDataURL(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(blob);
    });
  }

  function dataURLToBlob(dataUrl) {
    var parts = String(dataUrl).split(',');
    var mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/jpeg';
    var binary = atob(parts[1] || '');
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  var PHOTO_TYPES = ['روشتة', 'تحليل', 'تقرير'];

  function shortDate(iso) {
    if (!iso) return '';
    var d = dateOf({ date: iso, time: '00:00' });
    return fmtDayNum.format(d) + ' ' + fmtMonthShort.format(d);
  }

  /* ---------------- التقويم: ملف ics ولينك جوجل ---------------- */
  function icsEscape(value) {
    return String(value == null ? '' : value)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function icsStamp(date) {
    return date.getUTCFullYear() +
      pad2(date.getUTCMonth() + 1) + pad2(date.getUTCDate()) + 'T' +
      pad2(date.getUTCHours()) + pad2(date.getUTCMinutes()) + pad2(date.getUTCSeconds()) + 'Z';
  }

  function icsLocal(date) {
    return date.getFullYear() + pad2(date.getMonth() + 1) + pad2(date.getDate()) + 'T' +
      pad2(date.getHours()) + pad2(date.getMinutes()) + '00';
  }

  function icsDateOnly(date) {
    return date.getFullYear() + pad2(date.getMonth() + 1) + pad2(date.getDate());
  }

  function buildICS(appt) {
    var start = dateOf(appt);
    var end = new Date(start.getTime() + 60 * 60 * 1000);
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Shahr B Shahr//Organizer//AR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:' + appt.id + '@shahr-b-shahr',
      'DTSTAMP:' + icsStamp(new Date()),
      appt.time ? 'DTSTART:' + icsLocal(start) : 'DTSTART;VALUE=DATE:' + icsDateOnly(start),
      appt.time ? 'DTEND:' + icsLocal(end) : 'DTEND;VALUE=DATE:' + icsDateOnly(new Date(start.getTime() + 86400000)),
      'SUMMARY:' + icsEscape(appt.type + (appt.place ? ' — ' + appt.place : '')),
      appt.place ? 'LOCATION:' + icsEscape(appt.place) : '',
      appt.note ? 'DESCRIPTION:' + icsEscape(appt.note) : '',
      'BEGIN:VALARM',
      'TRIGGER:-PT2H',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + icsEscape('فاضل ساعتين على الموعد'),
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    return lines.filter(function (l) { return !!l; }).join('\r\n');
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }

  function addToCalendar(appt) {
    var ics = buildICS(appt);
    downloadBlob(new Blob([ics], { type: 'text/calendar;charset=utf-8' }),
      'shahr-b-shahr-' + appt.date + '.ics');
    toast('الملف نزل — افتحيه واختاري «إضافة للتقويم»');
  }

  function googleCalendarURL(appt) {
    var start = dateOf(appt);
    var end = new Date(start.getTime() + 60 * 60 * 1000);
    var dates = appt.time
      ? icsStamp(start) + '/' + icsStamp(end)
      : icsDateOnly(start) + '/' + icsDateOnly(new Date(start.getTime() + 86400000));
    var text = appt.type + (appt.place ? ' — ' + appt.place : '');
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      '&text=' + encodeURIComponent(text) +
      '&dates=' + dates +
      (appt.place ? '&location=' + encodeURIComponent(appt.place) : '') +
      (appt.note ? '&details=' + encodeURIComponent(appt.note) : '');
  }

  /* ---------------- روشتاتي: الشاشات ---------------- */
  function viewPrescriptions() {
    var body = '';

    if (photos.length) {
      body += '<button type="button" class="btn btn--primary btn--block" data-nav="/prescriptions/new">' +
        icon('camera') + 'ضيفي صورة</button>';
      body += '<div class="photo-grid">' + photos.map(function (p) {
        return '<button type="button" class="photo-card" data-nav="/prescriptions/view/' + esc(p.id) + '">' +
          '<span class="photo-card__img" style="background-image:url(&quot;' + esc(photoUrls[p.id] || '') + '&quot;)"></span>' +
          '<span class="photo-card__body">' +
            '<span class="photo-card__type" data-type="' + esc(p.type) + '">' + esc(p.type) + '</span>' +
            '<span class="photo-card__date">' + esc(shortDate(p.date)) + '</span>' +
            (p.note ? '<span class="photo-card__note">' + esc(p.note) + '</span>' : '') +
          '</span>' +
          '</button>';
      }).join('') + '</div>';
    } else {
      body += '<div class="empty">' +
        '<span class="empty__icon">' + icon('camera') + '</span>' +
        '<p class="empty__title">مفيش صور لسه</p>' +
        '<p class="empty__text">صوّري الروشتة أو التحليل أو التقرير، وهتلاقيه هنا مرتب بالأحدث.</p>' +
        '</div>' +
        '<button type="button" class="btn btn--primary btn--block" data-nav="/prescriptions/new">' +
        icon('camera') + 'ضيفي صورة</button>' +
        '<p class="settings-note">الصور بتتخزن على موبايلك وبس. خدي نسخة احتياطية كل فترة عشان تفضل معاك.</p>';
    }

    return {
      title: 'روشتاتي',
      html: '<div class="screen has-tabs">' +
        topbar({ title: 'روشتاتي', sub: photos.length ? photos.length + ' صورة على موبايلك' : 'صور الروشتات والتحاليل', gear: true, back: false }) +
        '<main class="page">' + body + '</main>' +
        tabbar('/prescriptions') + '</div>'
    };
  }

  function viewPhotoNew() {
    var types = PHOTO_TYPES.map(function (t) {
      return '<label class="segmented__opt">' +
        '<input type="radio" name="type" value="' + t + '"' + (t === 'روشتة' ? ' checked' : '') + '>' +
        '<span>' + t + '</span></label>';
    }).join('');

    return {
      title: 'صورة جديدة',
      html:
        '<div class="screen screen--inner">' +
          topbar({ title: 'صورة جديدة' }) +
          '<form class="form" id="photo-form" novalidate>' +
            '<div class="field">' +
              '<span class="field__label">الصورة</span>' +
              '<label class="photo-pick" for="photo-input">' +
                '<input id="photo-input" type="file" accept="image/*" capture="environment">' +
                '<span class="photo-pick__hint" id="photo-hint">' + icon('camera') + 'صوري أو اختاري صورة من الموبايل</span>' +
                '<img class="photo-pick__preview" id="photo-preview" alt="" hidden>' +
              '</label>' +
              '<p class="error-text" id="photo-error" role="alert">اختاري صورة الأول.</p>' +
            '</div>' +
            '<div class="field">' +
              '<span class="field__label">النوع</span>' +
              '<div class="segmented">' + types + '</div>' +
            '</div>' +
            '<div class="field">' +
              '<label class="field__label" for="p-date">التاريخ</label>' +
              '<input class="input" id="p-date" name="date" type="date" value="' + esc(todayISO()) + '">' +
            '</div>' +
            '<div class="field">' +
              '<label class="field__label" for="p-note">ملاحظة</label>' +
              '<input class="input" id="p-note" name="note" type="text" placeholder="زي: روشتة د. منى" autocomplete="off">' +
            '</div>' +
            '<div class="form__actions">' +
              '<button type="submit" class="btn btn--primary btn--block">احفظي الصورة</button>' +
            '</div>' +
          '</form>' +
        '</div>'
    };
  }

  function viewPhotoView(id) {
    var photo = findPhoto(id);
    if (!photo) { replaceTo('/prescriptions'); return null; }

    return {
      title: photo.type,
      html:
        '<div class="screen screen--inner">' +
          topbar({ title: photo.type }) +
          '<main class="page">' +
            '<div class="photo-full"><img src="' + esc(photoUrls[photo.id] || '') + '" alt="' + esc(photo.type) + '"></div>' +
            '<div class="photo-meta">' +
              '<span class="photo-card__type" data-type="' + esc(photo.type) + '">' + esc(photo.type) + '</span>' +
              '<span class="photo-meta__date">' + esc(longDate(photo.date)) + '</span>' +
              (photo.note ? '<p class="photo-meta__note">' + esc(photo.note) + '</p>' : '') +
            '</div>' +
            '<div class="form__actions">' +
              '<button type="button" class="btn btn--danger btn--block" data-action="delete-photo" ' +
                'data-id="' + esc(photo.id) + '">احذفي الصورة</button>' +
            '</div>' +
          '</main>' +
        '</div>'
    };
  }

  /* ---------------- نسخة للقراءة (طباعة / PDF) ---------------- */
  function viewPrint() {
    var now = Date.now();
    var all = state.appointments.slice().sort(byDateTime);
    var upcoming = all.filter(function (a) { return dateOf(a).getTime() >= now; });
    var past = all.filter(function (a) { return dateOf(a).getTime() < now; }).reverse();

    function apptBlock(a) {
      return '<div class="p-appt">' +
        '<div class="p-appt__when">' + esc(longDate(a.date)) + (a.time ? ' · ' + esc(clockLabel(a.time)) : '') + '</div>' +
        '<div class="p-appt__what">' + esc(a.type) + (a.place ? ' — ' + esc(a.place) : '') + '</div>' +
        (a.note ? '<div class="p-appt__note">' + esc(a.note) + '</div>' : '') +
        '</div>';
    }

    var apptsHtml = '';
    if (upcoming.length) {
      apptsHtml += '<h3 class="p-sub">المواعيد الجاية</h3>' + upcoming.map(apptBlock).join('');
    }
    if (past.length) {
      apptsHtml += '<h3 class="p-sub">مواعيد فاتت</h3>' + past.map(apptBlock).join('');
    }
    if (!all.length) apptsHtml = '<p class="p-empty">مفيش مواعيد مسجلة.</p>';

    var listsHtml = LIST_DEFS.map(function (def) {
      var list = listById(def.id);
      var s = listStats(list);
      return '<section class="p-list">' +
        '<h3 class="p-list__title">' + esc(def.title) +
          '<span class="p-list__count">' + (s.total && s.left === 0 ? 'خلصت' : 'فاضل ' + s.left + ' من ' + s.total) + '</span>' +
        '</h3>' +
        '<ul class="p-items">' + list.items.map(function (item) {
          return '<li class="' + (item.done ? 'is-done' : '') + '">' +
            '<span class="p-box">' + (item.done ? '✓' : '') + '</span>' +
            '<span>' + esc(item.text) + '</span></li>';
        }).join('') + '</ul>' +
        '</section>';
    }).join('');

    var e = state.emergency;
    var emergencyHtml = '<div class="p-emergency">' +
      '<div><span class="p-label">فصيلة الدم</span><span class="p-value">' + esc(e.bloodType || '—') + '</span></div>' +
      '<div><span class="p-label">الدكتور</span><span class="p-value">' + esc(e.doctorName || '—') +
        (e.doctorPhone ? ' · ' + esc(e.doctorPhone) : '') + '</span></div>' +
      '<div><span class="p-label">المستشفى</span><span class="p-value">' + esc(e.hospitalName || '—') +
        (e.hospitalPhone ? ' · ' + esc(e.hospitalPhone) : '') + '</span></div>' +
      (e.hospitalAddress ? '<div><span class="p-label">العنوان</span><span class="p-value">' + esc(e.hospitalAddress) + '</span></div>' : '') +
      '<div><span class="p-label">شخص للطوارئ</span><span class="p-value">' + esc(e.contactName || '—') +
        (e.contactPhone ? ' · ' + esc(e.contactPhone) : '') + '</span></div>' +
      '</div>';

    var photosHtml = photos.length
      ? '<div class="p-photos">' + photos.map(function (p) {
          return '<figure class="p-photo">' +
            '<img src="' + esc(photoUrls[p.id] || '') + '" alt="">' +
            '<figcaption>' + esc(p.type) + ' · ' + esc(shortDate(p.date)) +
              (p.note ? ' · ' + esc(p.note) : '') + '</figcaption>' +
            '</figure>';
        }).join('') + '</div>'
      : '<p class="p-empty">مفيش صور.</p>';

    return {
      title: 'نسخة للقراءة',
      html:
        '<div class="screen screen--plain print-screen">' +
          '<div class="print-bar no-print">' +
            '<button type="button" class="icon-btn" data-back aria-label="رجوع">' + icon('back') + '</button>' +
            '<div class="print-bar__actions">' +
              '<button type="button" class="btn btn--primary btn--sm" data-action="print-now">' +
                icon('download') + 'احفظي PDF</button>' +
              '<button type="button" class="btn btn--soft btn--sm" data-action="share-page">' +
                icon('upload') + 'مشاركة</button>' +
            '</div>' +
          '</div>' +
          '<article class="print-sheet">' +
            '<header class="p-head">' +
              '<div class="p-brand">شهر بشهر</div>' +
              '<div class="p-tag">ورقك ومواعيدك في مكان واحد</div>' +
              '<div class="p-date">اتطبع في ' + esc(longDate(todayISO())) + '</div>' +
            '</header>' +
            '<h2 class="p-title">مواعيدي</h2>' + apptsHtml +
            '<h2 class="p-title">قوايمي</h2>' + listsHtml +
            '<h2 class="p-title">بطاقة الطوارئ</h2>' + emergencyHtml +
            '<h2 class="p-title">روشتاتي</h2>' + photosHtml +
            '<footer class="p-foot">شهر بشهر — منظّم ورق الحمل والولادة</footer>' +
          '</article>' +
        '</div>'
    };
  }

  function printNow() {
    var images = Array.prototype.slice.call(document.querySelectorAll('.print-sheet img'));
    var waits = images.map(function (img) {
      if (img.complete) return Promise.resolve();
      return new Promise(function (resolve) {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      });
    });
    Promise.all(waits).then(function () {
      setTimeout(function () { window.print(); }, 120);
    });
  }

  function onPhotoPicked(input) {
    var file = input.files && input.files[0];
    if (!file) return;
    pendingPhoto = file;
    var preview = document.getElementById('photo-preview');
    var hint = document.getElementById('photo-hint');
    if (preview) {
      preview.src = URL.createObjectURL(file);
      preview.hidden = false;
    }
    if (hint) hint.hidden = true;
    var error = document.getElementById('photo-error');
    if (error) error.removeAttribute('data-show');
  }

  async function savePhotoForm(form) {
    var error = form.querySelector('#photo-error');
    if (!pendingPhoto) {
      if (error) error.setAttribute('data-show', '1');
      return;
    }
    var data = new FormData(form);
    var type = String(data.get('type') || 'روشتة');
    var date = String(data.get('date') || todayISO());
    var note = String(data.get('note') || '').trim();

    var blob;
    try {
      blob = await fileToBlob(pendingPhoto);
    } catch (err) {
      blob = pendingPhoto;
    }

    try {
      await dbPut({ id: uid(), type: type, date: date, note: note, createdAt: Date.now(), blob: blob });
    } catch (err) {
      toast('مش قادر أحفظ الصورة. جرّبي تفضي مساحة شوية.');
      return;
    }

    pendingPhoto = null;
    await loadPhotos();
    toast('الصورة اتحفظت');
    replaceTo('/prescriptions');
  }

  /* ---------------- الأحداث ---------------- */
  document.addEventListener('click', function (e) {
    var target = e.target;
    if (!(target instanceof Element)) return;

    var nav = target.closest('[data-nav]');
    if (nav) {
      e.preventDefault();
      go(nav.getAttribute('data-nav'));
      return;
    }

    var backBtn = target.closest('[data-back]');
    if (backBtn) {
      e.preventDefault();
      back(fallbackFor(currentPath()));
      return;
    }

    var act = target.closest('[data-action]');
    if (!act) return;
    var action = act.getAttribute('data-action');

    if (action === 'start') {
      state.welcomeSeen = true;
      save();
      go('/appointments');
    } else if (action === 'toggle-item') {
      toggleItem(act);
    } else if (action === 'delete-item') {
      deleteItem(act);
    } else if (action === 'delete-appt') {
      var id = act.getAttribute('data-id');
      confirmSheet({
        title: 'تحذفي الموعد ده؟',
        text: 'هيختفي من مواعيدك.',
        confirm: 'أيوه، احذفيه',
        cancel: 'لا، سيبيه',
        danger: true
      }).then(function (ok) {
        if (!ok) return;
        state.appointments = state.appointments.filter(function (a) { return a.id !== id; });
        save();
        toast('الموعد اتحذف');
        replaceTo('/appointments');
      });
    } else if (action === 'export') {
      exportBackup();
    } else if (action === 'import') {
      startImport();
    } else if (action === 'add-calendar') {
      var calId = act.getAttribute('data-id');
      var calAppt = findAppointment(calId);
      if (calAppt) addToCalendar(calAppt);
    } else if (action === 'share-backup') {
      shareBackup();
    } else if (action === 'share-page') {
      shareApp();
    } else if (action === 'print-doc') {
      autoPrintPending = true;
      go('/print');
    } else if (action === 'print-now') {
      printNow();
    } else if (action === 'delete-photo') {
      var photoId = act.getAttribute('data-id');
      confirmSheet({
        title: 'تحذفي الصورة دي؟',
        text: 'هتختفي من روشتاتك.',
        confirm: 'أيوه، احذفيها',
        cancel: 'لا، سيبها',
        danger: true
      }).then(function (ok) {
        if (!ok) return;
        dbDelete(photoId).then(function () {
          return loadPhotos();
        }).then(function () {
          toast('الصورة اتحذفت');
          replaceTo('/prescriptions');
        });
      });
    } else if (action === 'pause') {
      state.paused = true;
      save();
      go('/paused');
    } else if (action === 'resume') {
      state.paused = false;
      save();
      replaceTo(HOME);
    }
  });

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.id === 'appt-form') { e.preventDefault(); saveAppointment(form); }
    else if (form.id === 'item-form') { e.preventDefault(); addItem(form); }
    else if (form.id === 'emergency-form') { e.preventDefault(); saveEmergency(form); }
    else if (form.id === 'photo-form') { e.preventDefault(); savePhotoForm(form); }
  });

  document.addEventListener('change', function (e) {
    var target = e.target;
    if (target instanceof HTMLInputElement && target.id === 'photo-input') {
      onPhotoPicked(target);
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && todayISO() !== lastRenderDay) render();
  });

  /* ---------------- التشغيل ---------------- */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').catch(function () { /* أوفلاين لسه شغال من الكاش */ });
  }

  function init() {
    loadState();
    var initial = (location.hash || '').replace(/^#/, '') || HOME;
    if (!state.welcomeSeen) initial = '/welcome';
    stack = [initial];
    history.replaceState({ i: 0, path: initial }, '', '#' + initial);
    registerSW();
    loadPhotos().then(function () { render(); });
  }

  init();
})();
