// rentalmass 목록 화면(/list.html) — 품목(cate_code) · 검색(search) · 전체 상품을 첫 화면과 같은 카드로 그린다
// (12-03 대표님 "1번 고쳐" — 옛 복제판 목록 대신). 틀 = build_main.py list_page()
// 자료: rm/data/find.json [번호, 상품명, 모델, 품목, 제조사, 렌탈사, 월요금, 개월, 카드할인 시, 사진, 렌탈사 수, 기간별, 비교]
//       rm/data/lcat/<품목>.json {Filter, POPULAR, fsets} · rm/data/cats.json {코드: [이름, 윗 코드]}
(function () {
  var qs = new URLSearchParams(location.search);
  var code = qs.get("cate_code") || "", q = (qs.get("search") || "").trim();
  var V = window.RM_BUILD || "";
  var el = function (id) { return document.getElementById(id); };
  var grid = el("lsGrid"), PER = 24;
  var st = { shown: PER, sort: "pop", sel: {}, open: false };
  var base = [], groups = [], KEY = "rm_ls:" + location.search;

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function won(n) { return Number(n || 0).toLocaleString("ko-KR"); }
  function norm(s) { return String(s || "").toLowerCase().replace(/\s+/g, ""); }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(16); }
  function load(p) { return fetch("/rm/data/" + p + "?v=" + V).then(function (r) { if (!r.ok) throw new Error(p); return r.json(); }); }

  // 카드 — build_main.py card() 와 같은 모양
  function card(r) {
    var no = r[0], name = r[1], model = String(r[2] || "").split(",")[0].trim().slice(0, 28), maker = r[4], co = r[5], fee = r[6], months = r[7], cd = r[8], img = r[9], nco = r[10], cmp = r[12];
    var ph = '<span class="pc-ph"><img src="/' + esc(img) + '" alt="' + esc(name) + '" loading="lazy" width="220" height="220"></span>';
    if (cmp && cmp.length) {
      var rows = cmp[4] || [];
      var box = '<span class="pc-cmp"><span class="pc-c1"><span><em>' + esc(rows[0][0]) + '</em><i>' + cmp[1] + '곳 중 최저</i></span><b>' + won(rows[0][1]) + '원</b></span>'
        + rows.slice(1).map(function (x) { return '<span class="pc-c2"><em>' + esc(x[0]) + '</em><b>' + won(x[1]) + '원</b></span>'; }).join("")
        + (cmp[1] > rows.length ? '<span class="pc-c3">외 ' + (cmp[1] - rows.length) + '곳</span>' : "") + '</span>';
      var note = '<span class="pc-nt">' + cmp[0] + '개월 기준' + (cmp[5] != null ? ' · 카드 할인 시 <b>월 ' + won(cmp[5]) + '원</b> (전월 실적 조건)' : "") + '</span>';
      return '<a class="pc pc-x" href="/detail.html?item=' + esc(no) + '">' + ph + '<span class="pc-bd"><span class="pc-mk">' + esc(maker) + '</span><span class="pc-nm">' + esc(name) + '</span>'
        + '<span class="pc-md">' + esc(model) + '</span>' + box + note + '<span class="pc-go">요금 비교하기 →</span></span></a>';
    }
    var pr = r[13], af = pr ? '<span class="pc-af"><b>' + esc(pr[0]) + '</b> 요금 · ' + (/차$/.test(pr[0]) ? "그 외 달" : "그 뒤") + (pr[1] ? ' 월 ' + won(pr[1]) + '원' + (pr[2] ? '부터' : '') : ' 요금은 상담 때 안내') + '</span>' : "";  // 할인 기간 요금 (12-24)
    var badge = nco > 1 ? '<span class="b b-co">렌탈사 ' + nco + '곳 비교</span>' : '<span class="b b-one">' + esc(co) + '</span>';
    return '<a class="pc" href="/detail.html?item=' + esc(no) + '">' + ph + '<span class="pc-bd"><span class="pc-bs">' + badge + '</span>'
      + '<span class="pc-md">' + esc(model) + '</span><span class="pc-nm">' + esc(name) + '</span>'
      + '<span class="pc-pr"><small>월</small><b>' + won(fee) + '</b><small>원</small>' + (months ? '<em>' + months + '개월</em>' : "") + '</span>' + af
      + (cd ? '<span class="pc-cd">' + (pr ? '할인 기간 ' : '') + '카드 할인 시 월 ' + won(cd) + '원</span>' : '<span class="pc-cd none"></span>') + '</span></a>';
  }

  // ---- 조건 묶음: [{name, opts: [{label, test(row)}]}] — 묶음 안은 '또는', 묶음끼리는 '그리고'
  function topCount(idx, n) {
    var c = {};
    base.forEach(function (r) { if (r[idx]) c[r[idx]] = (c[r[idx]] || 0) + 1; });
    return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).slice(0, n).map(function (k) {
      return { label: k, test: function (r) { return r[idx] === k; } };
    });
  }
  function feeGroup() {
    var cuts = [[0, 20000, "2만 원 이하"], [20000, 40000, "2만~4만 원"], [40000, 60000, "4만~6만 원"], [60000, 100000, "6만~10만 원"], [100000, 1e9, "10만 원 이상"]];
    var opts = cuts.map(function (c) { return { label: c[2], test: function (r) { return r[6] > c[0] && r[6] <= c[1]; } }; })
      .filter(function (o) { return base.some(o.test); });
    return opts.length > 1 ? { name: "월 요금", opts: opts } : null;
  }
  function catGroups(d) {
    return (d.Filter || []).map(function (f) {
      var codes = String(f.FilterCodeList || "").split('"^"'), vals = String(f.FilterValueList || "").split('"^"');
      var opts = codes.map(function (c, i) {
        var set = {};
        (d.fsets[f.PropertyNo + ":" + c] || []).forEach(function (n) { set[n] = 1; });
        return { label: vals[i] || c, test: function (r) { return set[r[0]] === 1; } };
      }).filter(function (o) { return o.label && base.some(o.test); });
      return { name: f.PropertyName === "브랜드" ? "렌탈사" : f.PropertyName, opts: opts };
    }).filter(function (g) { return g.opts.length > 1; });
  }

  function current() {
    var rows = base.filter(function (r) {
      return groups.every(function (g, gi) {
        var on = st.sel[gi];
        if (!on || !on.length) return true;
        return on.some(function (oi) { return g.opts[oi] && g.opts[oi].test(r); });
      });
    });
    if (st.sort === "low" || st.sort === "high") {
      var dir = st.sort === "low" ? 1 : -1;
      rows = rows.map(function (r, i) { return [r, i]; }).sort(function (a, b) { return (a[0][6] - b[0][6]) * dir || a[1] - b[1]; }).map(function (x) { return x[0]; });
    } else if (st.sort === "cmp") {
      rows = rows.map(function (r, i) { return [r, i]; }).sort(function (a, b) { return (b[0][10] - a[0][10]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
    } else {
      // 추천순: 세 칸에 한 칸은 렌탈사 요금 비교가 있는 상품 — 첫 줄이 1곳짜리만이라 「N곳 중 최저」가 안 보이던 것(12-21 대표님 ㅇㅇ)
      var c = [], o = [], out = [];
      rows.forEach(function (r) { (r[12] && r[12].length ? c : o).push(r); });
      while (c.length || o.length) out.push((out.length % 3 === 0 && c.length) || !o.length ? c.shift() : o.shift());
      rows = out;
    }
    return rows;
  }

  function drawFilters() {
    var box = el("lsFilters");
    if (!groups.length) { box.hidden = true; return; }
    var SHOW = 3;
    box.hidden = false;
    box.innerHTML = groups.map(function (g, gi) {
      var on = st.sel[gi] || [];
      return '<div class="ls-f' + (gi >= SHOW && !st.open ? " hide" : "") + '"><b>' + esc(g.name) + '</b><div class="ls-chs">'
        + g.opts.map(function (o, oi) { return '<button type="button" data-g="' + gi + '" data-o="' + oi + '"' + (on.indexOf(oi) >= 0 ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(o.label) + '</button>'; }).join("")
        + '</div></div>';
    }).join("") + (groups.length > SHOW ? '<button type="button" class="ls-tg" id="lsTg">' + (st.open ? "조건 접기 ▲" : "조건 더 보기 (" + (groups.length - SHOW) + ") ▼") + '</button>' : "");
  }
  function drawPicked() {
    var out = [];
    groups.forEach(function (g, gi) { (st.sel[gi] || []).forEach(function (oi) { if (g.opts[oi]) out.push('<button type="button" data-g="' + gi + '" data-o="' + oi + '">' + esc(g.opts[oi].label) + ' <i>×</i></button>'); }); });
    el("lsPicked").innerHTML = out.length ? out.join("") + '<button type="button" class="rs" id="lsReset">전체 해제</button>' : "";
  }
  function draw() {
    var rows = current(), n = Math.min(st.shown, rows.length);
    grid.innerHTML = rows.slice(0, n).map(card).join("");
    el("lsCount").innerHTML = "상품 <b>" + won(rows.length) + "</b>개" + (rows.length !== base.length ? " · 전체 " + won(base.length) + "개 중" : "");
    el("lsEmpty").hidden = rows.length > 0;
    el("lsSort").style.display = rows.length ? "" : "none";
    el("lsReset2").hidden = !Object.keys(st.sel).some(function (k) { return st.sel[k].length; });
    var more = el("lsMore");
    more.hidden = n >= rows.length;
    more.textContent = "더 보기 (" + won(rows.length - n) + "개 남음)";
    [].forEach.call(el("lsSort").children, function (b) { b.classList.toggle("on", b.dataset.s === st.sort); });
    drawPicked();
  }
  function toggle(gi, oi) {
    var a = st.sel[gi] || (st.sel[gi] = []), k = a.indexOf(oi);
    if (k >= 0) a.splice(k, 1); else a.push(oi);
    st.shown = PER; drawFilters(); draw();
  }
  function reset() { st.sel = {}; st.shown = PER; drawFilters(); draw(); }

  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("button") : null;
    if (!t) return;
    if (t.id === "lsTg") { st.open = !st.open; drawFilters(); return; }
    if (t.id === "lsReset" || t.id === "lsReset2") { reset(); return; }
    if (t.id === "lsMore") { st.shown += PER; draw(); return; }
    if (t.parentNode && t.parentNode.id === "lsSort") { st.sort = t.dataset.s; st.shown = PER; draw(); return; }
    if (t.dataset.g != null && (t.closest("#lsFilters") || t.closest("#lsPicked"))) toggle(+t.dataset.g, +t.dataset.o);
  });

  // 상세를 보고 뒤로 오면 보던 자리 그대로 (조건·정렬·더 보기 수·스크롤)
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify({ shown: st.shown, sort: st.sort, sel: st.sel, open: st.open, y: window.scrollY })); } catch (e) {} }
  window.addEventListener("pagehide", save);
  var back = null;
  try {
    var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
    if (nav && nav.type === "back_forward") back = JSON.parse(sessionStorage.getItem(KEY) || "null");
  } catch (e) {}

  // ---- 머리: 위치 · 제목 · 세부 품목
  function head(cats) {
    var bread = '<a href="/">홈</a><span>›</span>', title = "전체 상품", sub = "";
    if (code && cats[code]) {
      var me = cats[code], par = me[1] && cats[me[1]] ? me[1] : "";
      title = me[0];
      bread += (par ? '<a href="/list.html?cate_code=' + par + '">' + esc(cats[par][0]) + '</a><span>›</span>' : "") + "<b>" + esc(title) + "</b>";
      var top = par || code;
      var kids = Object.keys(cats).filter(function (c) { return cats[c][1] === top; });
      if (kids.length > 1) {
        sub = '<a href="/list.html?cate_code=' + top + '"' + (top === code ? ' class="on"' : "") + '>' + esc(cats[top][0]) + ' 전체</a>'
          + kids.map(function (c) { return '<a href="/list.html?cate_code=' + c + '"' + (c === code ? ' class="on"' : "") + '>' + esc(cats[c][0]) + '</a>'; }).join("");
      }
      document.title = title + " 렌탈 요금 비교 | 렌탈몰라";
      [].forEach.call(document.querySelectorAll(".mh-cat a[data-c]"), function (a) { if (a.dataset.c === code || a.dataset.c === par) { a.classList.add("on"); var bx = a.parentNode; if (bx.scrollWidth > bx.clientWidth) bx.scrollLeft = a.offsetLeft - 16; } });
    } else if (q) {
      title = "‘" + q + "’ 검색 결과";
      bread += "<b>검색</b>";
      document.title = q + " 검색 | 렌탈몰라";
    } else {
      bread += "<b>전체 상품</b>";
      var tops = Object.keys(cats).filter(function (c) { return !cats[c][1]; });
      sub = '<a href="/list.html" class="on">전체</a>' + tops.map(function (c) { return '<a href="/list.html?cate_code=' + c + '">' + esc(cats[c][0]) + '</a>'; }).join("");
    }
    el("lsBread").innerHTML = bread;
    el("lsTitle").textContent = title;
    var s = el("lsSub");
    s.innerHTML = sub; s.hidden = !sub;
    var on = s.querySelector(".on");
    if (on && on.scrollIntoView && s.scrollWidth > s.clientWidth) s.scrollLeft = on.offsetLeft - 16;
  }

  function searchRows(find, by) {
    var words = q.toLowerCase().split(/\s+/).filter(Boolean).map(norm);
    var local = function () { return find.filter(function (r) { var hay = norm([r[1], r[2], r[3], r[4], r[5]].join(" ")); return words.every(function (w) { return hay.indexOf(w) >= 0; }); }); };
    return load("search/" + hash(norm(q)) + ".json").then(function (d) {   // 미리 모아 둔 검색어면 그 순서대로
      if (norm(d.q) !== norm(q)) throw new Error("hash");
      var rows = (d.POPULAR || []).map(function (n) { return by[n]; }).filter(Boolean);
      return rows.length ? rows : local();
    }).catch(local);
  }

  Promise.all([load("find.json"), load("cats.json").catch(function () { return {}; }), code ? load("lcat/" + code + ".json").catch(function () { return null; }) : null]).then(function (r) {
    var find = r[0], cats = r[1], cat = r[2], by = {};
    find.forEach(function (x) { by[x[0]] = x; });
    head(cats);
    var p;
    if (code) p = Promise.resolve(cat ? cat.POPULAR.map(function (n) { return by[n]; }).filter(Boolean) : []);
    else if (q) p = searchRows(find, by);
    else p = Promise.resolve(find);
    return p.then(function (rows) {
      base = rows;
      groups = code && cat ? catGroups(cat) : [{ name: "품목", opts: topCount(3, 14) }, { name: "제조사", opts: topCount(4, 14) }].filter(function (g) { return g.opts.length > 1; });
      var fg = feeGroup();
      if (fg && !groups.some(function (g) { return g.name === "렌탈료"; })) groups.splice(Math.min(2, groups.length), 0, fg);
      if (back) { st.shown = back.shown || PER; st.sort = back.sort || "pop"; st.sel = back.sel || {}; st.open = !!back.open; }
      drawFilters(); draw();
      if (back && back.y) window.scrollTo(0, back.y);
    });
  }).catch(function () {
    el("lsCount").textContent = "상품을 불러오지 못했습니다. 새로 고침해 주세요.";
  });
})();
