// يقلل إيماءات الجوال (خصوصاً الآيفون) اللي تخرب التحكم داخل الألعاب:
// تكبير بإصبعين، تكبير بالضغط مرتين، تحديد النص والمكبّر عند الضغط المطوّل،
// قائمة حفظ الصور، سحب الصفحة والارتداد، وسحب الصور.
// حقول الكتابة (الاسم والرمز) تبقى شغالة طبيعي.
(function () {
  var css = [
    'html,body{touch-action:manipulation;overscroll-behavior:none;-webkit-text-size-adjust:100%;text-size-adjust:100%}',
    '*{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}',
    'img,svg,canvas{-webkit-user-drag:none;user-drag:none}',
    'button,a,[role=button],canvas{touch-action:manipulation}',
    'input,textarea,[contenteditable=true]{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}'
  ].join('\n');
  var st = document.createElement('style');
  st.setAttribute('data-nogesture', '');
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  var isField = function (t) {
    return t && t.closest && t.closest('input,textarea,select,[contenteditable=true]');
  };
  var stop = function (e) { if (e.cancelable) e.preventDefault(); };
  var opt = { passive: false };

  // تكبير بإصبعين في سفاري الآيفون
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) {
    document.addEventListener(ev, stop, opt);
  });
  // أكثر من إصبع يتحرك = تكبير؛ نمنعه بدون ما نلمس اللمس الفردي (التمرير والأزرار شغالة)
  document.addEventListener('touchmove', function (e) {
    if (e.touches && e.touches.length > 1) stop(e);
    else if (typeof e.scale === 'number' && e.scale !== 1) stop(e);
  }, opt);
  // قائمة الضغط المطوّل وتحديد النص وسحب الصور
  document.addEventListener('contextmenu', function (e) { if (!isField(e.target)) stop(e); }, opt);
  document.addEventListener('selectstart', function (e) { if (!isField(e.target)) stop(e); }, opt);
  document.addEventListener('dragstart', function (e) { if (!isField(e.target)) stop(e); }, opt);
  // ctrl/⌘ + عجلة أو + و − (تكبير المتصفح بالكيبورد أو اللوحة)
  document.addEventListener('wheel', function (e) { if (e.ctrlKey) stop(e); }, opt);
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].indexOf(e.key) >= 0) stop(e);
  });
})();
