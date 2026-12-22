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
