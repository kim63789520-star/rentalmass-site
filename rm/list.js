// 모양 = 빌리고 목록 화면 그대로 (12-24 대표님 「빌리고랑 똑같이 만들어 · 빠짐없이」): 세부 칸 → 스마트필터 → 조건 입력 띠 → 전체 N·정렬 → 상품
// rentalmass 목록 화면(/list.html) — 품목(cate_code) · 검색(search) · 전체 상품을 첫 화면과 같은 카드로 그린다
// (12-03 대표님 "1번 고쳐" — 옛 복제판 목록 대신). 틀 = build_main.py list_page()
// 자료: rm/data/find.json [번호, 상품명, 모델, 품목, 제조사, 렌탈사, 월요금, 개월, 카드할인 시, 사진, 렌탈사 수, 기간별, 비교]
//       rm/data/lcat/<품목>.json {rows: 상품 줄, facets: [[묶음, [[값, [rows 자리]]…]]…], biz: 업소용 자리} (facets.py · 12-24 상세검색 표)
//       rm/data/cats.json {코드: [이름, 윗 코드]}
// 품목 고정 화면(/cate/<품목>.html)도 이 파일을 쓴다 — window.RM_LS = {code, home:1} 이면 머리말은 그대로 두고 표·상품만 채운다
(function () {
  var qs = new URLSearchParams(location.search);
  var LS = window.RM_LS || null;
  var code = LS ? LS.code : qs.get("cate_code") || "", q = LS ? "" : (qs.get("search") || "").trim();
  var V = window.RM_BUILD || "";
  var el = function (id) { return document.getElementById(id); };
  var grid = el("lsGrid"), PER = 24;
  var st = { shown: PER, sort: "pop", sel: {}, more: {} };
  var base = [], groups = [], pin = [];
  function key() { return "rm_ls:" + location.pathname + location.search; }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function won(n) { return Number(n || 0).toLocaleString("ko-KR"); }
  var KAKAO = "http://pf.kakao.com/_xowzxhX/chat";
  var words = function (s) { return window.RM_WORDS ? window.RM_WORDS(s) : s; };   // 말로 찾기와 같은 낱말 사전 (src.js)
  function norm(s) { return String(s || "").toLowerCase().replace(/\s+/g, ""); }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(16); }
  function load(p) { return fetch("/rm/data/" + p + "?v=" + V).then(function (r) { if (!r.ok) throw new Error(p); return r.json(); }); }

  // 카드 — build_main.py card() 와 같은 모양
  function card(r) {
    var href = '/detail.html?item=' + esc(r[0]) + (r.co ? '&amp;co=' + encodeURIComponent(r.co) + (r[7] ? '&amp;m=' + r[7] : "") : "");   // 조건으로 고른 카드는 그 렌탈사·기간을 상세에 넘긴다 (등급 화면과 같게) (12-24)
    var no = r[0], name = r[1], model = String(r[2] || "").split(",")[0].trim().slice(0, 28), maker = r[4], co = r[5], fee = r[6], months = r[7], cd = r[8], img = r[9], nco = r[10], cmp = r[12];
    var ph = '<span class="pc-ph"><img src="' + (/^http/.test(img) ? "" : "/") + esc(img) + '" alt="' + esc(name) + '" loading="lazy" width="220" height="220"></span>';
    if (cmp && cmp.length) {
      var rows = cmp[4] || [];
      var box = '<span class="pc-cmp"><span class="pc-c1"><span><em>' + esc(rows[0][0]) + '</em><i>' + cmp[1] + '곳 중 최저</i></span><b>' + won(rows[0][1]) + '원</b></span>'
        + rows.slice(1).map(function (x) { return '<span class="pc-c2"><em>' + esc(x[0]) + '</em><b>' + won(x[1]) + '원</b></span>'; }).join("")
        + (cmp[1] > rows.length ? '<span class="pc-c3">외 ' + (cmp[1] - rows.length) + '곳</span>' : "") + '</span>';
      var note = '<span class="pc-nt">' + cmp[0] + '개월 기준' + (cmp[5] != null ? ' · 카드 할인 시 <b>월 ' + won(cmp[5]) + '원</b> (전월 실적 조건)' : "") + '</span>';
      return '<a class="pc pc-x" href="' + href + '">' + ph + '<span class="pc-bd"><span class="pc-mk">' + esc(maker) + '</span><span class="pc-nm">' + esc(name) + '</span>'
        + '<span class="pc-md">' + esc(model) + '</span>' + box + note + '<span class="pc-go">요금 비교하기 →</span></span></a>';
    }
    var pr = r[13], af = pr ? '<span class="pc-af"><b>' + esc(pr[0]) + '</b> 요금 · ' + (/차$/.test(pr[0]) ? "그 외 달" : "그 뒤") + (pr[1] ? ' 월 ' + won(pr[1]) + '원' + (pr[2] ? '부터' : '') : ' 요금은 상담 때 안내') + '</span>' : "";  // 할인 기간 요금 (12-24)
    var badge = nco > 1 ? '<span class="b b-co">렌탈사 ' + nco + '곳 비교</span>' : '<span class="b b-one">' + esc(co) + '</span>';
    var sj = r[14];   // 상조가전결합 [상세 주소(통합관 상품만), 구좌·만기 줄] (sangjo_all.py)
    return '<a class="pc" href="' + (sj && sj[0] ? esc(sj[0]) : href) + '">' + ph + '<span class="pc-bd"><span class="pc-bs">' + badge + '</span>'
      + '<span class="pc-md">' + esc(model) + '</span><span class="pc-nm">' + esc(name) + '</span>'
      + '<span class="pc-pr"><small>월</small><b>' + won(fee) + '</b><small>원</small>' + (months ? '<em>' + months + '개월</em>' : "") + '</span>' + af
      + (r.ask ? '<span class="pc-nt">접수 조건은 상담으로 확인</span>' : sj ? '<span class="pc-nt">' + esc(sj[1]) + '</span>' : cd ? '<span class="pc-cd">' + (pr ? '할인 기간 ' : '') + '카드 할인 시 월 ' + won(cd) + '원</span>' : '<span class="pc-cd none"></span>') + '</span></a>';
  }

  // ---- 조건 묶음: [{name, opts: [{label, has: {상품번호: 1}}]}] — 묶음 안은 '또는', 묶음끼리는 '그리고'
  var MK = { "LG전자": "LG", "삼성전자": "삼성", "오텍캐리어": "캐리어" };
  function byValue(name, keys, n, sortKey) {
    var c = {};
    base.forEach(function (r) { keys(r).forEach(function (k) { if (k) (c[k] = c[k] || {})[r[0]] = 1; }); });
    var size = function (k) { return Object.keys(c[k]).length; };
    var ks = Object.keys(c).sort(sortKey || function (a, b) { return size(b) - size(a); }).slice(0, n);
    return { name: name, opts: ks.map(function (k) { return { label: k, has: c[k] }; }) };
  }
  function feeGroup() {   // 빌리고 스마트필터와 같은 구간 (facets.py FEE 와 같게)
    var cuts = [[0, 9999, "1만원이하"], [10000, 19999, "1만원대"], [20000, 29999, "2만원대"], [30000, 39999, "3만원대"], [40000, 49999, "4만원대"], [50000, 79999, "5~7만원대"], [80000, 99999, "8~10만원대"], [100000, 1e9, "10만원이상대"]];
    return byValue("렌탈료", function (r) { return cuts.filter(function (c) { return r[6] >= c[0] && r[6] <= c[1]; }).map(function (c) { return c[2]; }); }, 9,
      function (a, b) { var ix = function (l) { return cuts.findIndex(function (c) { return c[2] === l; }); }; return ix(a) - ix(b); });
  }
  function coGroup() { return byValue("렌탈사", function (r) { return [r[5]]; }, 40); }
  function plainGroups() {   // 검색·전체 상품 — 품목이 섞여 있어 스펙 묶음은 없다
    return [coGroup(), byValue("브랜드", function (r) { return [MK[r[4]] || r[4]]; }, 40), feeGroup(), byValue("품목", function (r) { return [r[3]]; }, 40),
      byValue("약정 기간", function (r) { return (r[11] || []).map(function (t) { return t[0] + "개월"; }); }, 12, function (a, b) { return parseInt(a, 10) - parseInt(b, 10); })];
  }
  function catGroups(d) {
    var ok = {};
    base.forEach(function (r) { ok[r[0]] = 1; });
    return d.facets.map(function (g) {
      if (el0 && g[0] === "렌탈사") return coGroup();   // 조건을 넣었으면 그 조건으로 되는 렌탈사·요금 기준
      if (el0 && g[0] === "렌탈료") return feeGroup();
      return { name: g[0], opts: g[1].map(function (o) {
        var has = {};
        o[1].forEach(function (i) { var no = d.rows[i][0]; if (ok[no]) has[no] = 1; });
        return { label: o[0], has: has };
      }).filter(function (o) { return Object.keys(o.has).length; }) };
    });
  }
  function passes(r, skip) {
    return groups.every(function (g, gi) {
      var on = st.sel[gi];
      if (gi === skip || !on || !on.length) return true;
      return on.some(function (oi) { return g.opts[oi] && g.opts[oi].has[r[0]]; });
    });
  }
  // 값 옆 숫자 = 다른 묶음에서 고른 조건까지 맞는 상품 수 (누르면 나올 개수)
  function counts() {
    var plain = !Object.keys(st.sel).some(function (k) { return st.sel[k].length; });
    return groups.map(function (g, gi) {
      if (plain) return g.opts.map(function (o) { return Object.keys(o.has).length; });
      var rows = base.filter(function (r) { return passes(r, gi); });
      return g.opts.map(function (o) { return rows.reduce(function (n, r) { return n + (o.has[r[0]] ? 1 : 0); }, 0); });
    });
  }

  // ---- 고른 조건을 주소에 남긴다 (?f=온도:냉수+온수;제조사:코웨이|LG) — 그 화면 그대로 손님에게 보낼 수 있게
  function readUrl() {
    var u = new URLSearchParams(location.search), f = u.get("f") || "", s = u.get("s") || "";
    st.sel = {}; lost = {};
    f.split(";").forEach(function (part) {
      var k = part.indexOf(":"), name = part.slice(0, k), vals = part.slice(k + 1).split("|");
      groups.forEach(function (g, gi) {
        if (g.name !== name) return;
        var on = [];
        g.opts.forEach(function (o, oi) { if (vals.indexOf(o.label) >= 0) on.push(oi); });
        if (on.length) st.sel[gi] = on;
      });
      // 조건을 넣어 이 화면에서 빠진 값(예: 7등급에 코웨이)은 말없이 풀지 않고 기억해 두었다가 알려 준다 (12-24)
      if (el0 && name) {
        var g = groups.filter(function (x) { return x.name === name; })[0];
        var gone = vals.filter(function (v) { return v && !(g && g.opts.some(function (o) { return o.label === v; })); });
        if (gone.length) lost[name] = gone;
      }
    });
    if (/^(low|high|new)$/.test(s)) st.sort = s;
  }
  function writeUrl() {
    var p = new URLSearchParams(location.search), f = [];
    var keep = {}; Object.keys(lost).forEach(function (k) { keep[k] = lost[k]; });
    groups.forEach(function (g, gi) { var on = st.sel[gi], v = on && on.length ? on.map(function (oi) { return g.opts[oi].label; }) : [];
      if (keep[g.name]) { v = v.concat(keep[g.name]); delete keep[g.name]; }
      if (v.length) f.push(g.name + ":" + v.join("|")); });
    Object.keys(keep).forEach(function (k) { f.push(k + ":" + keep[k].join("|")); });
    if (f.length) p.set("f", f.join(";")); else p.delete("f");
    if (st.sort !== "pop") p.set("s", st.sort); else p.delete("s");
    var t = p.toString();
    try { history.replaceState(history.state, "", location.pathname + (t ? "?" + t : "") + location.hash); } catch (e) {}
    markTabs();
  }

  function current() {
    var pinned = [];
    var rows = base.filter(function (r) { return passes(r, -1); });
    if (st.sort === "low" || st.sort === "high") {
      var dir = st.sort === "low" ? 1 : -1;
      rows = rows.map(function (r, i) { return [r, i]; }).sort(function (a, b) { return (a[0][6] - b[0][6]) * dir || a[1] - b[1]; }).map(function (x) { return x[0]; });
    } else if (st.sort === "new") {   // 등록 번호가 큰 순 — 날짜가 있는 빌리고 상품(f_) 먼저, 번호만 있는 상품은 그 뒤
      var no = function (r) { var f = String(r[0]).indexOf("f_") === 0; return (f ? 1e9 : 0) + Number(String(r[0]).replace("f_", "")); };
      rows = rows.slice().sort(function (a, b) { return no(b) - no(a); });
    } else {
      // 추천순: 세 칸에 한 칸은 렌탈사 요금 비교가 있는 상품 — 첫 줄이 1곳짜리만이라 「N곳 중 최저」가 안 보이던 것(12-21 대표님 ㅇㅇ)
      var c = [], o = [], out = [], at = {};
      if (pin.length) {  // 품목 고정 화면 — 처음부터 보이던 「많이 보는 상품」을 앞에 그대로 둔다
        rows.forEach(function (r) { at[r[0]] = r; });
        var head = pin.map(function (n) { return at[n]; }).filter(Boolean);
        rows = rows.filter(function (r) { return pin.indexOf(r[0]) < 0; });
        pinned = head;
      }
      rows.forEach(function (r) { (r[12] && r[12].length ? c : o).push(r); });
      while (c.length || o.length) out.push((out.length % 3 === 0 && c.length) || !o.length ? c.shift() : o.shift());
      rows = pinned.concat(out);
    }
    if (el0) rows = rows.filter(function (r) { return !r.ask; }).concat(rows.filter(function (r) { return r.ask; }));   // 상담으로 확인할 상품은 늘 뒤에
    return rows;
  }

  var HEAD = "<div class=\"ls-ft\"><b><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M2 5h5m5 0h10M2 12h11m5 0h4M2 19h3m5 0h12\"/><circle cx=\"9.5\" cy=\"5\" r=\"2.5\"/><circle cx=\"15.5\" cy=\"12\" r=\"2.5\"/><circle cx=\"7.5\" cy=\"19\" r=\"2.5\"/></svg>스마트필터</b><button type=\"button\" class=\"ls-rs\" id=\"lsReset3\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M20 12a8 8 0 1 1-2.6-5.9M20 3v4.5h-4.5\"/></svg><span>선택</span>초기화</button></div>";   // facets.py HEAD 와 같은 머리
  function drawFilters() {
    var box = el("lsFilters");
    if (!groups.length) { box.hidden = true; return; }
    var MAX = 18, cn = counts();
    box.hidden = false;
    box.className = "ls-filters";   // 12-24 대표님 「스마트필터 열어놔 고정으로」 — 휴대폰도 모든 줄을 늘 펴 둔다
    box.innerHTML = HEAD + groups.map(function (g, gi) {
      var on = st.sel[gi] || [], left = g.opts.length - MAX, full = left < 2 || st.more[gi];
      return '<div class="ls-f"><b>' + esc(g.name) + '</b><div class="ls-chs">'
        + g.opts.map(function (o, oi) {
          var is = on.indexOf(oi) >= 0, z = !cn[gi][oi] && !is;
          return '<button type="button" data-g="' + gi + '" data-o="' + oi + '" data-n="' + cn[gi][oi] + '" class="' + (is ? "on" : "") + (z ? " z" : "") + (oi >= MAX && !full && !is ? " x" : "") + '" aria-pressed="' + is + '"' + (z ? " disabled" : "") + '>' + esc(o.label) + '</button>';
        }).join("") + (left < 2 ? "" : '<button type="button" class="ls-pm" data-m="' + gi + '" aria-expanded="' + !!st.more[gi] + '">' + (st.more[gi] ? "접기" : "더보기") + '</button>') + '</div></div>';
    }).join("");
  }
  function drawPicked() {
    var out = [];
    groups.forEach(function (g, gi) { (st.sel[gi] || []).forEach(function (oi) { if (g.opts[oi]) out.push('<button type="button" data-g="' + gi + '" data-o="' + oi + '">' + esc(g.opts[oi].label) + ' <i>×</i></button>'); }); });
    el("lsPicked").innerHTML = out.length ? out.join("") + '<button type="button" class="rs" id="lsReset">전체 해제</button>' : "";
  }
  function draw() {
    var rows = current(), n = Math.min(st.shown, rows.length);
    var na = rows.filter(function (r) { return r.ask; }).length, first = rows.length - na;   // first = 상담으로 확인 묶음이 시작하는 자리
    grid.innerHTML = rows.slice(0, n).map(function (r, i) {
      return (na && i === first ? '<p class="ls-askh" style="grid-column:1/-1;margin:' + (i ? "22px" : "0") + ' 0 0;font-size:15px;line-height:1.5;color:#5f636b;word-break:keep-all"><b style="display:block;font-size:17px;color:#222">상담으로 확인 ' + won(na) + '개</b>렌탈사마다 보는 기준이 달라, 접수되는지 상담에서 확인해 드리는 상품이에요.</p>' : "") + card(r);
    }).join("");
    var any = Object.keys(st.sel).some(function (k) { return st.sel[k].length; });
    el("lsCount").innerHTML = (any ? "선택한 조건 " : "전체 ") + "<b>" + won(rows.length) + "</b>";
    el("lsEmpty").hidden = rows.length > 0;
    el("lsSortM").value = st.sort;
    el("lsReset2").hidden = !any;
    var more = el("lsMore");
    more.hidden = n >= rows.length;
    more.textContent = "더 보기 (" + won(rows.length - n) + "개 남음)";
    [].forEach.call(el("lsSort").children, function (b) { b.classList.toggle("on", b.dataset.s === st.sort); });
    drawPicked();
  }
  function toggle(gi, oi) {
    var a = st.sel[gi] || (st.sel[gi] = []), k = a.indexOf(oi);
    if (k >= 0) a.splice(k, 1); else a.push(oi);
    if (groups[gi]) delete lost[groups[gi].name];
    st.shown = PER; drawLine(); redraw();
  }
  // 휴대폰은 값 줄이 옆으로 밀리므로 다시 그려도 밀어 둔 자리를 지킨다
  function redraw() {
    var rows = el("lsFilters").querySelectorAll(".ls-chs"), x = [].map.call(rows, function (r) { return r.scrollLeft; });
    drawFilters(); draw(); writeUrl();
    [].forEach.call(el("lsFilters").querySelectorAll(".ls-chs"), function (r, i) { if (x[i]) r.scrollLeft = x[i]; });
  }
  function reset() { st.sel = {}; lost = {}; st.shown = PER; drawLine(); redraw(); }

  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("button") : null;
    if (!t) return;
    if (t.dataset.m != null) { st.more[t.dataset.m] = !st.more[t.dataset.m]; drawFilters(); return; }
    if (t.id === "cfGo") { cfOpen(); return; }
    if (t.id === "cfOff") { cfSave(null); return; }
    if (t.id === "lsReset3" || t.id === "lsReset" || t.id === "lsReset2") { reset(); return; }
    if (t.id === "lsMore") { st.shown += PER; draw(); return; }
    if (t.parentNode && t.parentNode.id === "lsSort") { st.sort = t.dataset.s; st.shown = PER; draw(); writeUrl(); return; }
    if (t.dataset.g != null && (t.closest("#lsFilters") || t.closest("#lsPicked"))) toggle(+t.dataset.g, +t.dataset.o);
  });

  el("lsSortM").addEventListener("change", function () { st.sort = this.value; st.shown = PER; draw(); writeUrl(); });

  // 세부 칸 — ?f=종류:로봇청소기 처럼 값 하나로 가는 칸은 지금 조건과 같을 때 칠한다
  function markTabs() {
    var f = new URLSearchParams(location.search).get("f") || "", s = el("lsSub");
    if (!s || !s.children.length) return;
    var as = [].slice.call(s.children), me = as.filter(function (a) { return a.dataset.c === code && a.dataset.f && a.dataset.f === f; })[0]
      || as.filter(function (a) { return a.dataset.c === code && !a.dataset.f; })[0];
    as.forEach(function (a) { a.classList.toggle("on", a === me); if (a === me) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (LS && me) { h0 = h0 || el("lsTitle").textContent; el("lsTitle").textContent = me.dataset.f ? (LS.sj ? me.textContent + " 가전결합" : /^(전체|기타)$/.test(me.textContent) ? h0 : tabName(me.textContent)) : h0; }
  }
  var h0 = "";
  function tabName(t) { return (code === "1000210010" ? t + " 정수기" : code === "1000110010" && !/에어컨/.test(t) ? t + " 에어컨" : code === "1000110009" && !/냉난방기/.test(t) ? t + " 냉난방기" : t) + " 렌탈"; }

  // ---- 「조건 입력하고 맞춤 상품 보기」 — 신용카드 · 태어난 해 · 신용점수 3개를 받아 접수해 볼 수 있는 렌탈사 상품만 남긴다
  // 기준 자료 rm/data/elig.json (build_grade_page.elig — 등급별 가전 /grade/ 와 같은 기준). 답은 이 브라우저에만 두고 주소·서버로 보내지 않는다
  var lost = {};
  var el0 = null, elig = null, all = [], catD = null, CF = null;
  try { CF = JSON.parse(sessionStorage.getItem("rm_cf") || "null"); } catch (e) {}
  var PT = { n: ["900~1000", "870~899", "840~869", "805~839", "750~804", "665~749", "600~664", "515~599", "445~514", "0~444"], k: ["942~1000", "891~941", "832~890", "768~831", "698~767", "630~697", "530~629", "454~529", "335~453", "0~334"] };
  function cfRow(r) {
    var a = elig[r[0]] || [];
    var age = new Date().getFullYear() - CF.y;   // 생일을 모르니 만 나이·연 나이 중 하나라도 맞으면 보여 준다
    var o = a.filter(function (x) { return x[3] >= CF.g && age >= x[4] && age - 1 <= x[5]; })[0];
    if (!o) return CF.g <= 6 ? cfAsk(r) : null;   // 7등급부터는 기준을 아는 렌탈사만 (12-09 대표님)
    var c = r.slice(), same = o[0] === r[5] && o[1] === r[6];
    c[5] = o[0]; c[6] = o[1]; c[7] = o[2]; c[8] = CF.card && same ? r[8] : null; c[10] = 1; c[11] = [[o[2], o[1]]]; c[12] = null; c[13] = o[6] || null; c.co = o[0];
    return c;
  }
  // 그 상품의 접수 기준이 자료에 없는 렌탈사(코웨이·청호나이스·쿠쿠·SK매직 등) — 지우지 않고 「상담으로 확인」으로 뒤에 남긴다 (12-24)
  function cfAsk(r) {
    var has = function (co) { return (elig[r[0]] || []).some(function (x) { return x[0] === co; }); };
    var cmp = r[12] && r[12].length ? r[12] : null, o = !has(r[5]) ? [r[5], r[6]] : cmp && (cmp[4] || []).filter(function (x) { return !has(x[0]); })[0];
    if (!o) return null;
    var c = r.slice(), same = o[0] === r[5];
    c[5] = o[0]; c[6] = o[1]; c[7] = same ? r[7] : cmp[0]; c[8] = CF.card && same ? r[8] : null; c[10] = 1; c[11] = same && !(r[10] > 1) ? r[11] : [[c[7], c[6]]]; c[12] = null; c[13] = same ? r[13] : null;
    c.co = o[0]; c.ask = 1;
    return c;
  }
  function setBase() {
    el0 = CF && elig && !(LS && LS.sj) ? CF : null;   // 상조가전결합엔 렌탈사 접수 조건을 안 건다
    base = el0 ? all.map(cfRow).filter(Boolean) : all;
    groups = (catD ? catGroups(catD) : plainGroups()).filter(function (g) { return g.opts.length > 1; });
    readUrl();
    drawLine();
  }
  function drawLine() {
    var L = el("cfLine"); if (!L) return;
    L.classList.toggle("on", !!el0);
    L.innerHTML = !el0 ? '<b>접수해 볼 수 있는 상품만 <span class="pcx">모아서 </span>보여드릴게요.</b><span><button type="button" id="cfGo">조건 입력하<span class="pcx">고 맞춤 상품 보</span>기</button></span>'
      : drawOn();
    var k = el("cfAsk"); if (k) k.onclick = function () { if (window.RM_OPEN) window.RM_OPEN({ from: "맞춤 상품 보기" }); else location.href = "/find.html"; };
    var kk = el("cfKk"); if (kk) kk.onclick = function () { window.open(KAKAO, "_blank", "noopener"); };
  }
  function drawOn() {
    var na = base.filter(function (r) { return r.ask; }).length, ok = base.length - na;
    var gone = Object.keys(lost).map(function (k) { return lost[k].join(", "); }).join(", ");
    return '<b>' + el0.y + '년생 · ' + (el0.g ? el0.g + '등급' : '점수 모름') + ' · 신용카드 ' + (el0.card ? '있음' : '없음') + ' <i>' + (ok ? '접수해 볼 수 있는 상품 ' + won(ok) + '개' + (na ? ' · 상담으로 확인 ' + won(na) + '개' : '') : na ? '상담으로 확인할 상품 ' + won(na) + '개' : '이 품목은 상담으로 되는 곳을 찾아 드려요') + '</i>'
      + (gone ? '<small style="color:#222">고르신 ‘' + esc(gone) + '’ 상품은 입력하신 내용으로 바로 보여 드리기 어려워 목록에서 빠져 있어요. 상담으로 확인해 드릴게요.</small>' : '')
      + '<small>실제 승인은 렌탈사 심사로 정해져요.</small></b>'
        + '<span>' + (gone || !base.length ? '<button type="button" id="cfKk">카톡 상담</button>' : '') + (base.length || gone ? '' : '<button type="button" id="cfAsk">상담 신청</button>') + '<button type="button" id="cfGo">조건 바꾸기</button><button type="button" class="off" id="cfOff">해제</button></span>';
  }
  function getElig() { return elig ? Promise.resolve() : load("elig.json").then(function (d) { elig = d; }); }
  function cfSave(v) {
    CF = v;
    try { if (v) sessionStorage.setItem("rm_cf", JSON.stringify(v)); else sessionStorage.removeItem("rm_cf"); } catch (e) {}
    return (v ? getElig() : Promise.resolve()).then(function () { st.shown = PER; setBase(); drawFilters(); draw(); writeUrl(); }).catch(function () { CF = null; });
  }
  function cfOpen() {
    var d = document.createElement("dialog"), step = 0, kind = "n", v = { card: CF ? CF.card : 1, y: CF ? CF.y : 0, g: CF ? CF.g : 0 }, now = new Date().getFullYear();
    d.className = "cf"; d.setAttribute("aria-label", "맞춤 상품 조건");
    function show() {
      var b = "";
      if (step === 0) b = '<h2>혹시 신용카드 있으세요?</h2><p>알려주시면 카드 할인 요금까지 맞춰 보여 드려요.</p><div class="cf-ox"><button type="button" data-v="1"><i class="o"></i>신용카드가 있어요</button><button type="button" data-v="0"><i class="no"></i>신용카드가 없어요</button></div>';
      if (step === 1) { b = '<h2>몇 년생이세요?</h2><p>렌탈사마다 가입할 수 있는 나이가 달라요.</p><select aria-label="태어난 해"><option value="">연도</option>'; for (var y = now - 18; y >= now - 91; y--) b += '<option' + (y === v.y ? " selected" : "") + '>' + y + '</option>'; b += '</select><button type="button" class="nx" data-v="y">다음</button>'; }
      if (step === 2) b = '<h2>신용점수가 어느 쯤이세요?</h2><p>토스, 카카오뱅크에서 무료로 볼 수 있어요.</p><div class="cf-k"><button type="button" data-k="n"' + (kind === "n" ? ' class="on"' : "") + '>NICE</button><button type="button" data-k="k"' + (kind === "k" ? ' class="on"' : "") + '>KCB</button></div><div class="cf-g">'
        + PT[kind].map(function (t, i) { return '<button type="button" data-v="' + (i + 1) + '">' + t.replace("~", "~") + '점</button>'; }).join("") + '</div><button type="button" class="nx no" data-v="0">잘 모르겠어요</button>';
      d.innerHTML = '<div class="cf-top"><button type="button" class="bk" aria-label="앞으로"' + (step ? "" : " disabled") + '>‹</button><button type="button" class="cl" aria-label="닫기">×</button></div><small>' + ["3개만 골라주시면 돼요", "2개 남았어요", "마지막이에요"][step] + '</small><div class="cf-pr">' + [0, 1, 2].map(function (i) { return '<i' + (i <= step ? ' class="on"' : "") + '></i>'; }).join("") + '</div>' + b;
    }
    d.addEventListener("click", function (e) {
      if (e.target === d) { d.close(); return; }
      var t = e.target.closest("button"); if (!t) return;
      e.stopPropagation();
      if (t.className === "cl") { d.close(); return; }
      if (t.className === "bk") { step--; show(); return; }
      if (t.dataset.k) { kind = t.dataset.k; show(); return; }
      if (step === 0) v.card = +t.dataset.v;
      if (step === 1) { v.y = +d.querySelector("select").value; if (!v.y) { d.querySelector("select").focus(); return; } }
      if (step === 2) { v.g = +t.dataset.v; d.close(); cfSave(v); return; }
      step++; show();
    });
    d.addEventListener("close", function () { d.remove(); });
    document.body.appendChild(d); show(); d.tabIndex = -1; d.showModal(); d.focus();
  }

  // 상세를 보고 뒤로 오면 보던 자리 그대로 (조건·정렬·더 보기 수·스크롤)
  function save() { try { sessionStorage.setItem(key(), JSON.stringify({ shown: st.shown, sort: st.sort, sel: st.sel, y: window.scrollY })); } catch (e) {} }
  window.addEventListener("pagehide", save);
  var back = null;
  try {
    var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (nav && nav.type === "back_forward") back = JSON.parse(sessionStorage.getItem(key()) || "null");
  } catch (e) {}

  // ---- 머리: 위치 · 제목 · 세부 품목
  var GR = {}, ORD = [].map.call(document.querySelectorAll(".mh-cat a[data-c]"), function (a) { return a.dataset.c; });
  function groupKey() { var g = qs.get("g"); return !GR._home ? "" : g && GR[g] && GR[g].subs ? g : GR[code] ? code : GR._home[code] || ""; }
  function subHtml(gr) { return gr.subs.map(function (x) { return '<a href="' + esc(x[1]) + '" data-c="' + esc(x[2]) + '" data-f="' + esc(x[3]) + '">' + esc(x[0]) + '</a>'; }).join(""); }
  // 다른 묶음 칸에서 넘어온 품목 고정 화면(주방가전 → 정수기) — 세부 칸과 위쪽 줄 표시를 그 묶음으로 바꾼다
  function borrow() {
    var key = groupKey(), gr = GR[key]; if (!gr || !el("lsSub")) return;
    el("lsSub").innerHTML = subHtml(gr);
    [].forEach.call(document.querySelectorAll(".mh-cat a"), function (a) { a.classList.toggle("on", a.getAttribute("href") === gr.subs[0][1]); });
  }
  function head(cats) {
    var bread = '<a href="/">홈</a><span>›</span>', title = "전체 상품", sub = "";
    var key = groupKey(), gr = key && GR[key];
    if (code && (cats[code] || gr)) {
      title = GR[code] ? GR[code].name : cats[code][0];
      bread += (gr && key !== code ? '<a href="' + esc(gr.subs[0][1]) + '">' + esc(gr.name) + '</a><span>›</span>' : "") + "<b>" + esc(title) + "</b>";
      if (gr) sub = subHtml(gr);
      document.title = title + " 렌탈 요금 비교 | 렌탈몰라";
      [].forEach.call(document.querySelectorAll(".mh-cat a[data-c]"), function (a) { if (a.dataset.c === key) a.classList.add("on"); });
    } else if (q) {
      title = "‘" + q + "’ 검색 결과";
      bread += "<b>검색</b>";
      document.title = q + " 검색 | 렌탈몰라";
      var gd = window.RM_GUIDE && window.RM_GUIDE(q), fl = el("lsFilters");
      if (gd && fl) {   // 상조·인터넷은 따로 모아 둔 화면으로 안내 (12-24)
        var tip = document.createElement("div"); tip.className = "cf-line on"; tip.id = "lsTip";
        tip.innerHTML = "<b>" + esc(gd.t) + "<small>" + esc(gd.d) + '</small></b><span><button type="button">' + esc(gd.go) + " ›</button></span>";
        tip.querySelector("button").onclick = function () { location.href = gd.href; };
        fl.parentNode.insertBefore(tip, fl);
      }
      var fa = document.querySelector('#lsEmpty a[href="/find.html"]'); if (fa) fa.href = "/find.html?q=" + encodeURIComponent(q);
    } else {
      bread += "<b>전체 상품</b>";
      sub = '<a href="/list.html" data-c="" data-f="" class="on">전체</a>' + Object.keys(GR).filter(function (k) { return GR[k].subs; }).sort(function (a, b) { return ORD.indexOf(a) - ORD.indexOf(b); }).map(function (k) { return '<a href="' + esc(GR[k].subs[0][1]) + '">' + esc(GR[k].name) + '</a>'; }).join("");
    }
    el("lsBread").innerHTML = bread;
    el("lsTitle").textContent = title;
    var s = el("lsSub");
    s.innerHTML = sub; s.hidden = !sub;
  }

  function searchRows(find, by) {
    var q2 = words(q), scan = function (s) { var ws = s.split(/\s+/).filter(Boolean).map(norm);
      return ws.length ? find.filter(function (r) { var hay = norm([r[1], r[2], r[3], r[4], r[5]].join(" ")).replace(/러닝머신/g, "런닝머신"); return ws.every(function (w) { return hay.indexOf(w) >= 0; }); }) : []; };
    var local = function () {   // 붙여 쓴 말(삼성냉장고)은 그대로 찾아 없을 때만 아는 품목·브랜드 말로 떼어 다시 찾는다
      var out = scan(q2);
      return out.length ? out : scan(q2.replace(/김치냉장고|냉장고|냉동고|식기세척기|공기청정기|음식물처리기|전기자전거|안마의자|커피머신|런닝머신|냉난방기|에어컨|정수기|세탁기|건조기|청소기|매트리스|노트북|비데|소파|침대|TV|LG|SK매직|삼성|코웨이|쿠쿠|청호나이스|청호|코지마|파나소닉|로보락/gi, " $& "));
    };
    return load("search/" + hash(norm(q)) + ".json").catch(function () { if (norm(q2) === norm(q)) throw new Error("none"); return load("search/" + hash(norm(q2)) + ".json"); }).then(function (d) {   // 미리 모아 둔 검색어면 그 순서대로
      if (norm(d.q) !== norm(q) && norm(d.q) !== norm(q2)) throw new Error("hash");
      var rows = (d.POPULAR || []).map(function (n) { return by[n]; }).filter(Boolean);
      return rows.length ? rows : local();
    }).catch(local);
  }

  // 품목은 그 품목 상품만 든 작은 파일로 그린다 — 전체 목록(find.json 2MB)은 검색·전체 상품에서만 받는다
  if (LS && !LS.sj) pin = [].map.call(grid.querySelectorAll('a[href*="item="]'), function (a) { return a.getAttribute("href").split("item=")[1]; });
  Promise.all([LS ? {} : load("cats.json").catch(function () { return {}; }), code ? load("lcat/" + code + ".json").catch(function () { return null; }) : null, code ? null : load("find.json"), LS && !qs.get("g") ? {} : load("groups.json").catch(function () { return {}; }), CF ? getElig().catch(function () { CF = null; }) : null]).then(function (r) {
    var cats = r[0], cat = r[1], find = r[2], by = {};
    if (LS && !(cat && cat.rows)) throw new Error("lcat");
    GR = r[3];
    if (!LS) head(cats); else if (qs.get("g")) borrow();
    var mo = document.querySelector(".mh-cat a.on");
    if (mo && mo.parentNode.scrollWidth > mo.parentNode.clientWidth) mo.parentNode.scrollLeft = mo.offsetLeft - 16;
    var p;
    if (code) {
      var biz = {};
      if (LS && LS.home && cat) cat.biz.forEach(function (i) { biz[i] = 1; });
      p = Promise.resolve(cat && cat.rows ? cat.rows.filter(function (x, i) { return !biz[i]; }) : []);
    } else {
      find.forEach(function (x) { by[x[0]] = x; });
      p = q ? searchRows(find, by) : Promise.resolve(find);
    }
    return p.then(function (rows) {
      all = rows; catD = code && cat && cat.facets ? cat : null;
      setBase();
      if (back) { st.shown = back.shown || PER; st.sort = back.sort || st.sort; st.sel = back.sel || st.sel; }
      drawFilters(); draw(); markTabs();
      if (back && back.y) window.scrollTo(0, back.y);
    });
  }).catch(function () {
    if (LS) { el("lsFilters").hidden = true; return; }  // 품목 고정 화면은 처음 박힌 상품이라도 그대로 보인다
    el("lsCount").textContent = "상품을 불러오지 못했습니다. 새로 고침해 주세요.";
  });
})();
