/* 렌탈몰라 복제판 — 유입 경로 기억 (2026-10-17 대표님, 렌탈앤캐시 참고).
 * 바깥에서 들어온 순간의 검색어·광고 표시(네이버 n_keyword·utm)와 들어온 곳을 기억했다가
 * 상담 알림에 "유입: …" 한 줄로 붙인다. 사이트 안에서 페이지를 옮겨 다녀도 유지된다.
 * easy.js · shim.js 가 window.RM_SRC() 로 읽는다. 저장이 막힌 브라우저면 지금 주소만 본다. */
(function () {
  var KEY = "rm_src";
  var q = {};
  location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (_, k, v) {
    try { q[k] = decodeURIComponent(v.replace(/\+/g, " ")); } catch (e) { q[k] = v; }
  });
  var ref = "";
  try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
  if (ref === location.hostname) ref = "";

  function where(host) {
    if (/(^|\.)search\.naver\.com$/.test(host)) return "네이버 검색";
    if (/blog\.naver\.com$/.test(host)) return "네이버 블로그";
    if (/naver\.com$/.test(host)) return "네이버";
    if (/google\./.test(host)) return "구글";
    if (/daum\.net$|kakao\.com$/.test(host)) return "다음·카카오";
    if (/facebook\.com$|instagram\.com$/.test(host)) return "메타(페북·인스타)";
    if (/(^|\.)flowitgo\.com$/.test(host)) return "예전 주소(flowitgo)";
    return host;
  }

  var now = null;
  if (q.utm_source === "flowitgo") {
    // 예전 플로우잇고 주소(flowitgo.com · m.flowitgo.com)가 ?utm_source=flowitgo 를 붙여 넘겨준다 (11-27 대표님)
    now = { how: "예전 주소(flowitgo" + (q.utm_medium ? " " + q.utm_medium : "") + ")", kw: "" };
    var showOld = function () {
      if (document.getElementById("rm-old-flow")) return;
      var d = document.createElement("div");
      d.id = "rm-old-flow";
      d.setAttribute("role", "status");
      d.style.cssText = "position:relative;z-index:9999;background:#1f5fd6;color:#fff;font-size:14px;line-height:1.5;padding:10px 44px 10px 16px;text-align:center;word-break:keep-all";
      d.innerHTML = '플로우잇고 서비스가 종료되어 렌탈몰라로 안내해 드려요. 렌탈 요금 비교·상담은 여기서 받으실 수 있어요.' +
        '<button type="button" aria-label="닫기" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;color:#fff;font-size:22px;line-height:1;padding:6px 10px;cursor:pointer">×</button>';
      d.querySelector("button").onclick = function () { d.parentNode.removeChild(d); };
      document.body.insertBefore(d, document.body.firstChild);
    };
    if (document.body) showOld(); else document.addEventListener("DOMContentLoaded", showOld);
  } else if (q.n_media || q.n_keyword || q.n_query) {
    now = { how: "네이버 광고", kw: q.n_keyword || q.n_query || "", rank: q.n_rank || "", ad: ((q.n_ad || "").match(/(\d+)$/) || ["", ""])[1].replace(/^0+/, "") };
  } else if (q.utm_source) {
    now = { how: q.utm_source + (q.utm_medium ? "/" + q.utm_medium : ""), kw: q.utm_term || "", camp: [q.utm_campaign, q.utm_content].filter(Boolean).join(" / ") };
  } else if (ref) {
    now = { how: where(ref), kw: "" };
  }

  var saved = null;
  try {
    // 뒤로 오기·새로고침이면 처음 들어온 기록을 그대로 둔다 (12-22)
    var old = JSON.parse(localStorage.getItem(KEY) || "null");
    if (now && old && old.how === now.how && old.kw === now.kw && /back_forward|reload/.test((performance.getEntriesByType("navigation")[0] || {}).type || "")) now = null;
  } catch (e) {}
  try {
    if (now) { now.at = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace("T", " "); localStorage.setItem(KEY, JSON.stringify(now)); }
    saved = JSON.parse(localStorage.getItem(KEY) || "null");
  } catch (e) { saved = now; }

  // 어떤 광고 문구를 눌렀나 (12-22 대표님) — 광고 번호 → 제목 표(scripts/ads/ad_names.py). 도착 화면이 광고에 적힌 것과 다르면(서브링크 등) 그것도
  if (now && now.ad) fetch("/rm/ad_names.json").then(function (r) { return r.json(); }).then(function (d) {
    var x = d[now.ad]; if (!x) return;
    now.adt = x[0].replace(/\{keyword:([^}]*)\}/i, function (_, k) { return now.kw || k; });
    if (q.search && q.search !== x[1]) now.to = q.search;
    saved = now;
    try { localStorage.setItem(KEY, JSON.stringify(now)); } catch (e) {}
  }).catch(function () {});

  window.RM_SRC = function () {
    var s = saved || now;
    if (!s) return "직접 방문(주소 입력·즐겨찾기)";
    return s.how + (s.kw ? " · 검색어 " + s.kw : "") + (s.rank ? " · " + s.rank + "위" : "") +
           (s.camp ? " · " + s.camp : "") + (s.at ? " (" + s.at + " 들어옴)" : "") +
           (s.adt ? " · 광고 「" + s.adt + "」" : "") + (s.to ? " · 도착 「" + s.to + "」" : "");
  };
})();

/* 검색 낱말 사전 — 말로 찾기(/find.html)와 목록 검색(/list.html?search=)이 같이 쓴다 (12-24)
 * RM_WORDS(말): 흔한 오타·줄임말을 상품 자료에 있는 말로 바꾼다. RM_GUIDE(말): 따로 모아 둔 화면(상조·인터넷) 안내, 없으면 null. */
(function () {
  var D = [[/에어콘|애어컨|에어컨디셔너/g, "에어컨"], [/비대(?!면|칭|위)기?/g, "비데"], [/테레비전?|텔레비[전젼]|탤런비전|티브이|티비/g, "TV"], [/엘지|엘쥐/g, "LG"],
    [/식세기|식기\s+세척기/g, "식기세척기"], [/공청기|공기\s+청정기/g, "공기청정기"], [/음처기|음식물\s+처리기/g, "음식물처리기"], [/김냉|김치\s+냉장고/g, "김치냉장고"],
    [/냉온풍기|냉난방\s+기/g, "냉난방기"], [/안마\s+의자|안마으자/g, "안마의자"], [/메트리스|매트래스|메트래스|매트릭스/g, "매트리스"], [/쇼파/g, "소파"],
    [/전동\s*자전거|전기\s+자전거/g, "전기자전거"], [/정수\s+기/g, "정수기"], [/커피\s+머신|커피머쉰/g, "커피머신"], [/인덕숀/g, "인덕션"], [/로보트/g, "로봇"],
    [/런닝\s*머쉰|러닝\s*머쉰|런닝\s+머신|러닝\s+머신|트레드밀/g, "런닝머신"], [/에스케이/g, "SK"], [/쿡쿠/g, "쿠쿠"], [/노트\s+북|놋북/g, "노트북"]];
  window.RM_WORDS = function (q) {
    q = String(q || "");
    D.forEach(function (d) { q = q.replace(d[0], d[1]); });
    return q.replace(/\s+/g, " ").trim();
  };
  window.RM_GUIDE = function (q) {
    q = String(q || "");
    var sj = /보람\s*상조(피플|개발)?|상조|가전\s*결합|결합\s*상품|소노\s*아임레디|아임레디|더\s*리본|태양라이프/g, net = /인터넷|와이파이|iptv|유플러스|(^|\s)(kt|sk|skt|lg|엘지)(?=\s*(인터넷|와이파이|iptv))/gi;
    if (sj.test(q)) return { rest: q.replace(sj, " ").trim(), t: "상조가전결합 상품은 따로 모아 뒀어요", d: "상조회사별 월 납입금과 만기 조건을 한 화면에서 볼 수 있어요.", href: "/sangjo.html", go: "상조가전결합 보기" };
    if (/인터넷|와이파이|iptv/i.test(q)) return { rest: q.replace(net, " ").replace(/가입|설치|요금제?|결합/g, " ").trim(), t: "인터넷·TV 가입은 따로 안내해 드려요", d: "KT, LG U+, SK 요금표와 사은품을 볼 수 있어요.", href: "/internet/", go: "인터넷·TV 보기" };
    return null;
  };
})();
