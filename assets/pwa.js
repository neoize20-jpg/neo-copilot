(function () {
  'use strict';
  var deferred = null;
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  function showButtons() {
    var btns = document.querySelectorAll('[data-install]');
    for (var i = 0; i < btns.length; i++) btns[i].hidden = standalone;
  }
  function guide() {
    var m = document.getElementById('pwaGuide');
    if (!m) {
      m = el('<div class="pwa-modal" id="pwaGuide" role="dialog" aria-modal="true"><div class="pwa-card">' +
        '<h3>앱으로 설치하기</h3>' +
        '<p>설치하면 PC 바탕화면·시작 메뉴에 NEO Copilot 아이콘이 생기고, 브라우저 탭 없이 별도 창으로 열립니다. 사이트가 업데이트되면 설치된 앱에도 자동으로 반영돼요.</p>' +
        '<div class="pwa-box"><b>Chrome</b><ol><li>주소창 오른쪽의 <b>설치 아이콘(모니터 모양 ⊕)</b>을 누르거나</li><li>오른쪽 위 <b>⋮ 메뉴 → 전송, 저장, 공유 → 페이지를 앱으로 설치</b>(또는 <b>NEO Copilot 설치</b>)를 누르세요.</li></ol></div>' +
        '<div class="pwa-box"><b>Edge</b><ol><li>주소창 오른쪽의 <b>앱 설치 아이콘</b>을 누르거나</li><li><b>⋯ 메뉴 → 앱 → 이 사이트를 앱으로 설치</b>를 누르세요.</li></ol></div>' +
        '<div class="pwa-box"><b>iPhone·iPad (Safari)</b><ol><li>공유 버튼 → <b>홈 화면에 추가</b>. 단, iOS에서는 회의 오디오 캡처가 지원되지 않습니다.</li></ol></div>' +
        '<div class="pwa-foot"><button class="btn primary" data-pwa-close>확인</button></div></div></div>');
      document.body.appendChild(m);
      m.addEventListener('click', function (e) { if (e.target === m || (e.target.closest && e.target.closest('[data-pwa-close]'))) m.classList.remove('open'); });
    }
    m.classList.add('open');
  }
  function toastUpdate(reg) {
    if (document.getElementById('pwaUpdate')) return;
    var t = el('<div class="pwa-toast" id="pwaUpdate"><span>새 버전이 있어요</span><button class="btn small primary">새로고침</button></div>');
    t.querySelector('button').onclick = function () {
      if (reg.waiting) reg.waiting.postMessage('SKIP_WAITING'); else location.reload();
    };
    document.body.appendChild(t);
  }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; showButtons(); });
  window.addEventListener('appinstalled', function () { deferred = null; standalone = true; showButtons(); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-install]');
    if (!b) return;
    if (deferred) { deferred.prompt(); deferred.userChoice.then(function () { deferred = null; }); }
    else guide();
  });
  document.addEventListener('DOMContentLoaded', showButtons);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (reg) {
        window.NEO_SW = reg;
        if (reg.waiting && navigator.serviceWorker.controller) toastUpdate(reg);
        reg.addEventListener('updatefound', function () {
          var nw = reg.installing; if (!nw) return;
          nw.addEventListener('statechange', function () { if (nw.state === 'installed' && navigator.serviceWorker.controller) toastUpdate(reg); });
        });
        setInterval(function () { reg.update().catch(function () {}); }, 30 * 60 * 1000);
      }).catch(function (err) { console.warn('SW registration failed', err); });
      var reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (reloading || !window.NEO_SW_UPDATING) return; reloading = true; location.reload();
      });
    });
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#pwaUpdate button')) window.NEO_SW_UPDATING = true; }, true);
  }
})();
