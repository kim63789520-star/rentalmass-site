// 상담폼 → 구글 앱스스크립트 → 텔레그램. 봇 토큰은 이 파일에 넣지 않는다(공개 파일).
window.TG = { relay: "https://script.google.com/macros/s/AKfycbzPiRuMQ0x3xVLYvB8nBHRTcAF5jetr6bpflzVI4V03divmkIv9EUDODWELyeOcYL7K/exec" };

/* 12-09 대표님 "베끼지 못하게" — 하단 정보 칸(footer)에 저작권·무단 복제 금지 한 줄. 이미 있으면 안 넣는다. */
(function () {
  function add() {
    var f = document.querySelector("footer");
    if (!f || /복제/.test(f.textContent)) return;
    var p = document.createElement("p");
    p.style.cssText = "margin:8px 0 0;font-size:12px;opacity:.75;";
    p.textContent = "© 렌탈몰라. 이 사이트의 글·사진·디자인을 허락 없이 복제·전재·재배포할 수 없습니다.";
    f.appendChild(p);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
})();
