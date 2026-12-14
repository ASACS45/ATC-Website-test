/* ARISE Treatment Center: site script. No dependencies, no network requests.
   Everything here is an enhancement: with script off, all content, links and both main actions still work. */
(function () {
  'use strict';
  window.ariseReady = true;

  var doc = document;
  var root = doc.documentElement;
  // The head script marks the page "js" and takes the mark back after four seconds if this file has not
  // arrived. On a slow connection it may arrive later still, so the mark is put back here.
  root.classList.add('js');
  var $ = function (sel, el) { return (el || doc).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); };
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var hasIO = 'IntersectionObserver' in window;

  /* ---------- header: clear over the home hero, solid once the page moves ---------- */
  var header = $('[data-header]');
  if (header) {
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 24); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- menu (phones and tablets) ---------- */
  var toggle = $('[data-menu-toggle]');
  var menu = $('[data-menu]');
  if (toggle && menu && header) {
    // Everything outside the open menu is inert, the skip link included (its target would be inert too).
    var outside = $$('.skip-link, main, .site-footer, [data-action-bar]');
    var label = $('.menu-toggle-label', toggle);
    var isOpen = function () { return toggle.getAttribute('aria-expanded') === 'true'; };
    var setMenu = function (open, returnFocus) {
      toggle.setAttribute('aria-expanded', String(open));
      if (label) label.textContent = open ? 'Close' : 'Menu';
      menu.hidden = !open;
      header.classList.toggle('is-open', open);
      doc.body.classList.toggle('menu-open', open);
      outside.forEach(function (el) { el.inert = open; });
      if (!open && returnFocus) toggle.focus();
    };
    toggle.addEventListener('click', function () { setMenu(!isOpen()); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    // While the menu is open, focus cycles through the menu button and the menu's own links and buttons:
    // Tab from the last item returns to the button, Shift+Tab from the button goes to the last item.
    doc.addEventListener('keydown', function (e) {
      if (!isOpen()) return;
      if (e.key === 'Escape') { setMenu(false, true); return; }
      if (e.key !== 'Tab') return;
      var items = $$('a, button', menu);
      var last = items[items.length - 1];
      if (e.shiftKey && doc.activeElement === toggle && last) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); toggle.focus(); }
    });
    window.matchMedia('(min-width: 1140px)').addEventListener('change', function (e) { if (e.matches) setMenu(false); });
  }

  /* ---------- action bar: shown on phones whenever no other copy of the two main actions is on screen ---------- */
  var bar = $('[data-action-bar]');
  if (bar) {
    var showBar = function (show) { bar.classList.toggle('is-visible', show); };
    var groups = $$('[data-actions]');
    if (hasIO && groups.length) {
      var visible = new Set();
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { en.isIntersecting ? visible.add(en.target) : visible.delete(en.target); });
        showBar(visible.size === 0);
      });
      groups.forEach(function (g) { io.observe(g); });
    } else {
      showBar(true);
    }
  }

  /* ---------- hero: slow drift on the poster, or the video when the file is there ---------- */
  var media = $('[data-hero-media]');
  if (media) {
    var video = $('[data-hero-video]', media);
    var pauseBtn = $('[data-hero-pause]');
    var userPaused = false;
    var inView = true;
    var conn = navigator.connection || {};
    var allowed = function () {
      return !reducedMotion.matches && !conn.saveData && !/(^|-)2g$|3g/.test(conn.effectiveType || '');
    };
    // The button says what it will do: pause while things move, play once they are still.
    var sync = function () {
      media.classList.toggle('is-paused', userPaused);
      if (!pauseBtn) return;
      pauseBtn.hidden = reducedMotion.matches || (!!video && !allowed()); // nothing moves, so there is nothing to pause
      pauseBtn.setAttribute('aria-label', userPaused ? 'Play background motion' : 'Pause background motion');
      var path = $('path', pauseBtn);
      if (path) path.setAttribute('d', userPaused ? 'M4.5 2.5v11l9-5.5z' : 'M4 2.5h3v11H4zM9 2.5h3v11H9z');
    };
    var start = function () {
      if (!video || !allowed() || userPaused) return;
      if (!video.currentSrc && !video.getAttribute('src')) {
        var wide = window.matchMedia('(min-width: 768px)').matches;
        var src = wide ? video.dataset.srcWide : (video.dataset.srcSmall || video.dataset.srcWide);
        if (!src) return;
        video.src = src;
      }
      video.muted = true;
      var p = video.play();
      if (p && p.then) {
        p.then(function () { video.classList.add('is-playing'); }).catch(function (err) {
          // The browser refused to start it by itself: the poster stays and the button offers to play.
          if (err && err.name === 'NotAllowedError') { userPaused = true; sync(); }
        });
      }
    };
    var stop = function () { if (video) video.pause(); };
    if (video) {
      var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 600); };
      if (doc.readyState === 'complete') idle(start);
      else window.addEventListener('load', function () { idle(start); }, { once: true });
      doc.addEventListener('visibilitychange', function () { doc.hidden ? stop() : (inView && start()); });
      if (hasIO) new IntersectionObserver(function (entries) { inView = entries[0].isIntersecting; inView ? start() : stop(); }).observe(video);
    }
    reducedMotion.addEventListener('change', function () { reducedMotion.matches ? stop() : start(); sync(); });
    if (pauseBtn) {
      pauseBtn.addEventListener('click', function () {
        userPaused = !userPaused;
        userPaused ? stop() : start();
        sync();
      });
    }
    sync();
  }

  /* ---------- reveals: a slow fade as a block comes into view ----------
     Blocks already on screen are left alone, so nothing visible is ever hidden and then shown. */
  var reveals = $$('[data-reveal]');
  if (reveals.length && hasIO && !reducedMotion.matches) {
    var vh = window.innerHeight;
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.remove('is-waiting');
        ro.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el) {
      if (el.getBoundingClientRect().top < vh * 0.92) return;
      el.classList.add('is-waiting');
      ro.observe(el);
    });
    var show = function (el, instant) {
      if (instant) el.classList.add('is-instant'); // no fade: whoever asked for it needs to see it now
      el.classList.remove('is-waiting');
      ro.unobserve(el);
    };
    // Keyboard focus can land in a block that is still waiting (the browser scrolls the control just into
    // view at the bottom edge, inside the margin above) or one that is still fading in. Any block focus
    // enters is shown at once and in full, so the focus ring is never invisible or faint.
    doc.addEventListener('focusin', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-reveal]') : null;
      while (el) { show(el, true); el = el.parentElement && el.parentElement.closest('[data-reveal]'); }
    });
    // If anything is still waiting when the page is printed, show it.
    window.addEventListener('beforeprint', function () { reveals.forEach(function (el) { show(el, true); }); });
  }
})();

/* Carousels: the row already scrolls by itself. This adds the two buttons and the "2 / 3" count. */
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('[data-carousel]'), function (root) {
    var track = root.querySelector('[data-carousel-track]');
    var nav = root.querySelector('[data-carousel-nav]');
    var prev = root.querySelector('[data-carousel-prev]');
    var next = root.querySelector('[data-carousel-next]');
    var count = root.querySelector('[data-carousel-count]');
    var slides = track ? track.children : [];
    if (!track || !nav || slides.length < 2) return;
    nav.hidden = false;
    var step = function () { return slides[1].offsetLeft - slides[0].offsetLeft; };
    var index = function () { return Math.min(slides.length - 1, Math.max(0, Math.round(track.scrollLeft / step()))); };
    var atEnd = function () { return track.scrollLeft + track.clientWidth >= track.scrollWidth - 2; };
    var update = function () {
      var i = atEnd() ? slides.length - 1 : index();
      count.textContent = (i + 1) + ' / ' + slides.length;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = atEnd();
    };
    prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: 'smooth' }); });
    next.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: 'smooth' }); });
    var ticking = false;
    track.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () { ticking = false; update(); });
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  });
})();
