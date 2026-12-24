/* 렌탈몰라 복제판 — 쉬운 상담 신청.
 * 신청 경로는 하나(상담 창)로 모은다: 첫 화면 간편 바 · 목록 안내 바 · 상품 카드 [상담 신청] · 모바일 하단 바 · 원래 떠 있는 상담 버튼.
 * 전송: /config.js TG.relay → 텔레그램 "[렌탈몰라] 상담 신청" (shim.js 와 같은 형식 — 알림톡 접수처 = 렌탈몰라) */
(function () {
  var PHONE = "010-8175-7015"; // 렌탈 번호
  var KAKAO = "http://pf.kakao.com/_xowzxhX/chat";
  var PHOTO = "/rm/profile.jpg";
  var KINDS = ["정수기", "공기청정기", "비데", "안마의자", "냉장고", "세탁기·건조기", "에어컨", "TV", "노트북", "기타"];
  var FIT = "36개월 이상 장기렌탈 · 렌탈사 심사 통과 후 설치";  // 문의 전 거르기 한 줄 (10-28)

  function el(html) { var d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function won(n) { return Number(n || 0).toLocaleString("ko-KR"); }
  // 할인 기간 요금 [기간 말, 그 뒤 요금(0=모름), 부터] → "처음 15개월 요금 · 그 뒤 월 38,900원" (12-24 대표님 · promo.py 와 같은 말)
  function promoText(p) { return p[0] + " 요금 · " + (/차$/.test(p[0]) ? "그 외 달" : "그 뒤") + (p[1] ? " 월 " + won(p[1]) + "원" + (p[2] ? "부터" : "") : " 요금은 상담 때 안내"); }
  function digits(s) { return String(s || "").replace(/\D/g, ""); }
  function validTel(s) { return /^01[016789]\d{7,8}$/.test(digits(s)); }
  function fmtTel(s) { var d = digits(s); return d.length === 11 ? d.replace(/(\d{3})(\d{4})(\d{4})/, "$1-$2-$3") : d.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3"); }
  function chips(list, multi) {
    return '<div class="rm-chips" data-multi="' + (multi ? 1 : 0) + '">' + list.map(function (k) {
      return '<button type="button" class="rm-chip" aria-pressed="false">' + esc(k) + "</button>";
    }).join("") + "</div>";
  }
  function picked(root) {
    return [].slice.call(root.querySelectorAll('.rm-chip[aria-pressed="true"]')).map(function (b) { return b.textContent; });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".rm-chip");
    if (!b) return;
    var box = b.parentNode;
    if (box.getAttribute("data-multi") !== "1") {
      [].forEach.call(box.querySelectorAll(".rm-chip"), function (x) { if (x !== b) x.setAttribute("aria-pressed", "false"); });
    }
    b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") === "true" ? "false" : "true");
  });
  // 번호 칸 — 치는 대로 010-1234-5678 꼴로
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (!t.classList || !t.classList.contains("rm-tel")) return;
    var d = digits(t.value).slice(0, 11);
    t.value = d.length < 4 ? d : d.length < 8 ? d.slice(0, 3) + "-" + d.slice(3) : d.slice(0, 3) + "-" + d.slice(3, d.length - 4) + "-" + d.slice(-4);
  });
  var AGREE = '<label class="rm-agree"><input type="checkbox" class="rm-ok"> 개인정보 수집·이용에 동의합니다(필수) ' +
              '<a href="/privacy.html" target="_blank" rel="noopener">보기</a></label>';

  function pageContext() {
    var q = {};
    location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (_, k, v) { q[k] = decodeURIComponent(v.replace(/\+/g, " ")); });
    if (q.search) return q.search;
    var t = document.querySelector(".js-listCateTitle");
    if (q.cate_code && t) return t.textContent.split(">").pop().trim();
    return "";
  }

  function send(f) {
    var lines = ["[렌탈몰라] 상담 신청", "이름: " + (f.name || "(미입력)"), "연락처: " + fmtTel(f.tel)];
    if (f.self) lines.push("구분: 셀프 가입 신청서");
    if (f.cust) lines.push("고객 구분: " + f.cust);
    if (f.time) lines.push("통화 가능: " + f.time);
    if (f.birth) lines.push("생년월일: " + f.birth);
    if (f.sex) lines.push("성별: " + f.sex);
    if (f.pay) lines.push("납부 방법: " + f.pay);
    if (f.when) lines.push("희망 설치: " + f.when);
    if (f.item && f.item.Pick) {  // 칸마다 한 줄 — 텔레그램에서 칸별로 눌러 복사 (중계 copyHtml_ · 10-27 대표님)
      lines.push("상품명: " + f.item.ItemName);
      if (f.item.ModelName) lines.push("모델명: " + f.item.ModelName);
      lines.push("렌탈사: " + f.item.BrandName);
      lines.push("렌탈기간: " + f.item.DutyUsePeriod + "개월");
      lines.push("월 렌탈료: " + won(f.item.RentalFee) + "원" + (f.item.Promo ? " (" + promoText(f.item.Promo) + ")" : ""));
      if (f.item.CardFee) lines.push("카드 할인 시: " + won(f.item.CardFee) + "원");
    } else if (f.item) {
      lines.push("상품: " + f.item.ItemName + (f.item.ModelName ? " (" + f.item.ModelName + ")" : "") +
        (f.item.RentalFee ? " · 월 " + won(f.item.RentalFee) + "원" + (f.item.Promo ? " (" + promoText(f.item.Promo) + ")" : "") : "") + (f.item.DutyUsePeriod ? " · " + f.item.DutyUsePeriod + "개월" : ""));
      if (f.item.ModelName) lines.push("모델명: " + f.item.ModelName);
    }
    if (f.addr) lines.push("주소: " + f.addr);
    if (f.kinds && f.kinds.length) lines.push("관심 품목: " + f.kinds.join(", "));
    lines.push("신청 위치: " + f.from);
    if (window.RM_SRC) lines.push("유입: " + window.RM_SRC());
    lines.push("페이지: " + location.href);
    var relay = (window.TG || {}).relay;
    if (!relay) return Promise.reject(new Error("relay"));
    return fetch(relay, { method: "POST", headers: { "Content-Type": "text/plain" },
                          body: JSON.stringify({ type: "lead", text: lines.join("\n") }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) throw new Error((d && d.why) || "fail");
        if (window.fbq) window.fbq("track", "Lead");
      });
  }

  function doneHTML() {
    return '<div class="rm-done"><div class="rm-ck">✓</div><b>상담 신청이 접수되었습니다</b>' +
           "<p>확인 후 남겨 주신 번호로 전화드리겠습니다.<br>급하시면 카톡으로 먼저 물어보셔도 돼요.</p>" +
           '<a class="rm-kakao" href="' + KAKAO + '" target="_blank" rel="noopener">카카오톡으로 문의하기</a></div>';
  }

  // 공통 제출: root 안의 .rm-tel · .rm-ok · .rm-msg · .rm-btn 을 읽는다
  function submit(root, extra, onDone) {
    var tel = root.querySelector(".rm-tel").value, msg = root.querySelector(".rm-msg"), btn = root.querySelector(".rm-btn"), btn0 = btn.textContent;
    var ok = root.querySelector(".rm-ok");
    // 11-20 대표님: 접수 성공·막힘을 방문기록에 남긴다(번호는 안 남김) — 보람 config.js의 "제출 …"과 같은 꼴
    function vlog(why) { try { if (window.RM_VLOG) window.RM_VLOG("클릭:제출 " + why + " " + location.pathname); } catch (e) {} }
    // 11-27 대표님: 이름 필수 — 이름이 없으면 상담 현황 정리가 어렵다
    var nameEl = root.querySelector(".rm-name"), name = nameEl ? nameEl.value.trim() : "";
    if (nameEl && !name) { vlog("이름없음"); msg.textContent = "이름을 적어 주세요."; nameEl.focus(); return; }
    if (!validTel(tel)) { vlog("번호오류(" + String(tel).replace(/\D/g, "").length + "자리)"); msg.textContent = "휴대폰 번호를 확인해 주세요."; root.querySelector(".rm-tel").focus(); return; }
    // 11-20 대표님: 동의 미체크로 막지 않는다 — 한 번 더 누르는 버튼을 '동의하고 신청하기'로 바꿔 그 클릭을 동의로 받는다(미리 체크 X)
    if (!ok.checked) {
      if (root.getAttribute("data-ask") !== "1") {
        root.setAttribute("data-ask", "1"); vlog("동의안함(재안내)");
        btn.textContent = "동의하고 신청하기";
        msg.textContent = "개인정보 수집·이용(아래 '보기')에 동의하시면 '동의하고 신청하기'를 한 번 더 눌러 주세요.";
        return;
      }
      ok.checked = true;
    }
    msg.textContent = "";
    btn.disabled = true; btn.textContent = "보내는 중…";
    send($.extend({ tel: tel, name: name }, extra())).then(function (r) { vlog("통과"); return onDone(r); }, function () {
      vlog("전송실패");
      btn.disabled = false; btn.textContent = btn0;
      msg.textContent = "전송에 실패했습니다. 잠시 후 다시 시도하시거나 카톡으로 문의해 주세요.";
    });
  }

  // ---------------- 상담 창 (하나)
  var sheet = el('<div class="rm-sheet" role="dialog" aria-modal="true" aria-labelledby="rm-sheet-t"><div class="rm-dim"></div>' +
    '<div class="rm-box"><button type="button" class="rm-x" aria-label="닫기">×</button><div class="rm-body"></div></div></div>');
  document.body.appendChild(sheet);
  var body = sheet.querySelector(".rm-body"), current = null;
  function closeSheet() { sheet.classList.remove("on"); }
  sheet.querySelector(".rm-dim").onclick = closeSheet;
  sheet.querySelector(".rm-x").onclick = closeSheet;
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });

  function openSheet(opt) {
    current = opt || {};
    var it = current.item, ctx = current.kind || pageContext();
    var head = '<div class="rm-who"><img src="' + PHOTO + '" alt="렌탈 상담 담당 김다혜"><div><b>렌탈 상담 담당 김다혜</b>' +
               "<span>확인 후 바로 연락드려요</span></div></div>";
    // 상세 '렌탈 신청'에서 기간까지 고르고 온 경우 — 빌리고 신청서처럼 렌탈사·기간·카드 할인 시 요금 (10-27 대표님)
    var what = it && it.Pick
      ? '<div class="rm-prod rm-pick">' + (it.Img ? '<img src="' + esc(it.Img) + '" alt="">' : "") + "<div><span>" + esc(it.ModelName || "") + "</span><b>" + esc(it.ItemName) + "</b>" +
        "<span>" + esc(it.BrandName) + " · 렌탈기간 " + esc(it.DutyUsePeriod) + "개월</span>" +
        "<em>월 렌탈료 " + won(it.RentalFee) + "원</em>" + (it.Promo ? "<span>" + esc(promoText(it.Promo)) + "</span>" : "") + (it.CardFee ? '<i>카드 할인 시 ' + won(it.CardFee) + "원</i>" : "") + "</div></div>"
      : it
      ? '<div class="rm-prod"><b>' + esc(it.ItemName) + "</b><span>" + esc(it.ModelName || "") +
        (it.RentalFee ? " · 월 " + won(it.RentalFee) + "원" + (it.Promo ? " (" + esc(promoText(it.Promo)) + ")" : "") : "") + (it.DutyUsePeriod ? " · " + esc(it.DutyUsePeriod) + "개월" : "") + "</span></div>"
      : "";  // 관심 품목 고르기 칸 뺌 — 번호만 (10-30 대표님 "이것도 빼"). 품목은 보던 페이지(ctx)로만 적는다
    sheet.classList.toggle("ap", !!(it && it.Pick));
    if (it && it.Pick) return openApply(it);
    // 이름 + 번호 (10-30엔 번호만이었으나 11-27 대표님 "이름 쓰게 해" — 상담 현황 정리용). 통화 시간 칸은 계속 뺌
    // PC에서 전화 버튼을 누른 경우 — 번호를 크게 보여 주고 바로 아래 번호 남기기 (11-11 대표님: PC 전화 클릭이 그냥 사라짐)
    var call = current.call ? '<div class="rm-call"><span>전화 상담</span><b>' + PHONE + "</b><small>휴대폰으로 거시거나, 아래에 번호를 남겨 주시면 바로 전화드려요</small></div>" : "";
    body.innerHTML = '<h4 id="rm-sheet-t">' + (it ? "이 상품 상담 신청" : "렌탈 상담 신청") + "</h4>" + call + head + (it ? what : "") +
      '<p class="rm-lbl">이름과 휴대폰 번호를 남겨 주세요</p><input class="rm-name" type="text" autocomplete="name" enterkeyhint="next" maxlength="20" placeholder="이름" aria-label="이름">' +
      '<input class="rm-tel" type="tel" inputmode="numeric" autocomplete="tel" enterkeyhint="send" maxlength="13" placeholder="010-0000-0000" aria-label="휴대폰 번호">' +
      (it ? "" : what) + AGREE + '<p class="rm-msg" aria-live="polite"></p>' +
      '<button type="button" class="rm-btn">상담 신청하기</button>' +
      '<p class="rm-note">' + FIT + "<br>상담만 받으셔도 돼요. 가입은 원하실 때만.</p>";
    if (!it && ctx) {
      [].forEach.call(body.querySelectorAll(".rm-chip"), function (b) {
        if (ctx.indexOf(b.textContent.split("·")[0]) >= 0 || b.textContent.indexOf(ctx) >= 0) b.setAttribute("aria-pressed", "true");
      });
    }
    body.querySelector(".rm-btn").onclick = function () {
      submit(body, function () {
        var kinds = (!it && ctx) ? [ctx] : [];
        return { item: it, kinds: kinds, from: current.from || "상담 창" };
      }, function () { body.innerHTML = doneHTML(); });
    };
    body.querySelector(".rm-tel").onkeydown = function (e) { if (e.key === "Enter") body.querySelector(".rm-btn").click(); };
    body.querySelector(".rm-name").onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); body.querySelector(".rm-tel").focus(); } };
    sheet.classList.add("on");
    setTimeout(function () { var t = body.querySelector(".rm-name"); if (t && window.innerWidth > 768) t.focus(); }, 50);
  }
  // 셀프 가입 — 상세 '셀프 가입 → 기간 고르기' 다음. 3단계(상품 확인 → 내 정보 → 접수) (12-03 대표님 "셀프가입 우리도 만들자")
  // 옛 '렌탈 신청서'(10-27)를 단계형으로 바꾼 것. 주민번호·카드번호·계좌번호는 받지 않는다 — 본인확인·심사는 렌탈사가 직접.
  function openApply(it) {
    var NAMES = ["상품 확인", "내 정보", "접수 완료"];
    var top = function (n) {   // 머리: 제목 + 단계 막대 3칸 + '1단계 · 상품 확인'
      return '<div class="sf-top"><h4 id="rm-sheet-t">셀프 가입</h4><p>전화 기다리지 않고, 신청서를 직접 씁니다</p></div>' +
        '<div class="sf-bar">' + [1, 2, 3].map(function (k) { return '<i class="' + (k <= n ? "on" : "") + '"></i>'; }).join("") + "</div>" +
        '<p class="sf-step"><b>' + n + "단계</b>" + NAMES[n - 1] + "<span>" + n + " / 3</span></p>";
    };
    var prod = '<div class="sf-prod">' + (it.Img ? '<img src="' + esc(it.Img) + '" alt="">' : "") +
      '<div class="sf-pt"><small>' + esc(it.ModelName || "") + "</small><b>" + esc(it.ItemName) + "</b>" +
      '<span class="sf-chips"><em>' + esc(it.BrandName) + "</em><em>" + esc(it.DutyUsePeriod) + "개월</em></span></div>" +
      '<div class="sf-fee"><span>' + (it.Promo ? esc(it.Promo[0]) + " " : "") + '월 렌탈료</span><b>' + won(it.RentalFee) + "원</b>" +
      (it.Promo ? '<small class="af">' + esc(promoText(it.Promo).split(" · ")[1]) + "</small>" : "") +
      (it.CardFee ? "<small>카드 할인 시 월 " + won(it.CardFee) + "원 (전월 실적 조건)</small>" : "") + "</div></div>";
    var fld = function (label, html, wide, need) {
      return '<label class="sf-f' + (wide ? " wide" : "") + '"><span>' + label + (need ? "<b>필수</b>" : "") + "</span>" + html + "</label>";
    };
    var sel = function (cls, first, opts) {
      return '<select class="' + cls + ' empty"><option value="">' + first + "</option>" + opts.map(function (o) { return "<option>" + o + "</option>"; }).join("") + "</select>";
    };
    var keep = {}, KEYS = ["cust", "name", "tel", "birth", "sex", "addr", "time"];
    // 12-03 대표님이 보낸 참고 화면처럼 — 고르는 칸은 내려 고르기 대신 눌러 고르는 단추(값은 숨긴 select 에 담아 나머지 코드는 그대로)
    var chip = function (cls, opts) {
      return '<select class="' + cls + ' sf-hid" tabindex="-1" aria-hidden="true"><option value=""></option>' + opts.map(function (o) { return "<option>" + o + "</option>"; }).join("") +
        '</select><div class="sf-chs" data-for="' + cls + '">' + opts.map(function (o) { return '<button type="button">' + o + "</button>"; }).join("") + "</div>";
    };
    var wireChips = function () {
      [].forEach.call(body.querySelectorAll(".sf-chs"), function (g) {
        var s0 = body.querySelector("select." + g.getAttribute("data-for")), bs = [].slice.call(g.querySelectorAll("button"));
        var paint = function () { bs.forEach(function (b) { b.classList.toggle("on", b.textContent === s0.value); }); };
        bs.forEach(function (b) { b.onclick = function () { s0.value = b.textContent; paint(); }; });
        paint();
      });
    };
    function step1() {
      body.innerHTML = top(1) + prod +
        '<ol class="sf-how"><li><b>신청서 작성</b><span>지금 여기서 · 1분</span></li>' +
        "<li><b>담당자 확인</b><span>내용을 확인하고 렌탈사에 접수</span></li>" +
        "<li><b>본인확인 · 심사</b><span>렌탈사가 직접 연락</span></li>" +
        "<li><b>설치</b><span>설치일을 잡아 방문</span></li></ol>" +
        '<button type="button" class="rm-btn sf-go">다음</button>' +
        '<p class="sf-note">' + FIT + "<br>신청서 작성만으로 계약되지 않으며, 심사 결과에 따라 가입이 어려울 수 있습니다.</p>";
      body.querySelector(".rm-btn").onclick = step2;
    }
    function step2() {   // 12-03 대표님: 필수 6가지 — 이름·폰번호·생년월일·성별·주소·가입 전화 받는 시간
      body.innerHTML = top(2) + '<div class="sf-form">' +
        fld("고객 구분", chip("rm-cust", ["개인", "개인사업자", "법인사업자", "외국인"]), true, true) +   // 12-03 대표님 "렌탈은 선택하게"
        fld("이름", '<input class="rm-name" type="text" autocomplete="name" maxlength="20" placeholder="홍길동">', false, true) +
        fld("휴대폰 번호", '<input class="rm-tel" type="tel" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="010-0000-0000">', false, true) +
        fld("생년월일", '<input class="rm-birth" type="text" inputmode="numeric" autocomplete="bday" maxlength="10" placeholder="예) 19850315">', false, true) +
        fld("성별", chip("rm-sex", ["남성", "여성"]), false, true) +
        fld("설치 주소", '<input class="rm-addr" type="text" autocomplete="street-address" maxlength="80" placeholder="예) 대전 서구 둔산로 100, 101동 1001호">', true, true) +
        fld("가입 전화 받는 시간", chip("rm-time", ["바로 가능", "오전 (9~12시)", "오후 (12~18시)"]), true, true) + "</div>" +
        '<p class="sf-safe">주민번호·카드번호·계좌번호는 받지 않습니다. 본인확인 때 렌탈사가 직접 안내합니다.</p>' +
        AGREE + '<p class="rm-msg" aria-live="polite"></p>' +
        '<div class="sf-two"><button type="button" class="sf-back">이전</button><button type="button" class="rm-btn sf-go">신청하기</button></div>';
      [].forEach.call(body.querySelectorAll("select"), function (x) { x.onchange = function () { x.classList.toggle("empty", !x.value); }; });
      KEYS.forEach(function (k) { var x = body.querySelector(".rm-" + k); if (keep[k]) { x.value = keep[k]; x.classList.remove("empty"); } });
      wireChips();
      var bEl = body.querySelector(".rm-birth");
      bEl.oninput = function () { var d = digits(bEl.value).slice(0, 8); bEl.value = d.length < 5 ? d : d.length < 7 ? d.slice(0, 4) + "." + d.slice(4) : d.slice(0, 4) + "." + d.slice(4, 6) + "." + d.slice(6); };
      function grab() { KEYS.forEach(function (k) { keep[k] = body.querySelector(".rm-" + k).value.trim(); }); }
      function need() {   // 이름·번호는 submit()이 본다. 나머지 필수 4가지
        var msg = body.querySelector(".rm-msg"), d = digits(keep.birth), y = +d.slice(0, 4), m = +d.slice(4, 6), dd = +d.slice(6, 8), now = new Date().getFullYear();
        function bad(k, t) { msg.textContent = t; body.querySelector(".rm-" + k).focus(); return true; }
        if (!keep.cust) { msg.textContent = "고객 구분을 골라 주세요."; return true; }
        if (!keep.name) return bad("name", "이름을 적어 주세요.");
        if (d.length !== 8 || y < now - 100 || y > now - 14 || m < 1 || m > 12 || dd < 1 || dd > 31) return bad("birth", "생년월일 8자리를 적어 주세요. 예) 19850315");
        if (!keep.sex) return bad("sex", "성별을 골라 주세요.");
        if (keep.addr.length < 5) return bad("addr", "설치 주소를 적어 주세요.");
        if (!keep.time) return bad("time", "가입 전화 받기 좋은 시간을 골라 주세요.");
        return false;
      }
      body.querySelector(".sf-back").onclick = function () { grab(); step1(); };
      body.querySelector(".rm-btn").onclick = function () {
        grab();
        if (need()) return;
        submit(body, function () {
          return { name: keep.name, time: keep.time, addr: keep.addr, birth: keep.birth, sex: keep.sex, cust: keep.cust, self: true,
                   item: it, kinds: [], from: (current.from || "렌탈 신청") + " · 셀프 가입" };
        }, step3);
      };
    }
    function step3() {
      body.innerHTML = top(3) + '<div class="sf-done"><i>✓</i><b>신청서가 접수되었습니다</b>' +
        "<p>담당자가 확인한 뒤 남겨 주신 번호로 연락드립니다.</p></div>" + prod +
        '<ol class="sf-how done"><li class="ok"><b>신청서 작성</b><span>완료</span></li>' +
        '<li class="now"><b>담당자 확인</b><span>확인 후 연락드려요</span></li>' +
        "<li><b>본인확인 · 심사</b><span>렌탈사가 직접 연락</span></li><li><b>설치</b><span>설치일을 잡아 방문</span></li></ol>" +
        '<div class="sf-two"><a class="sf-kk" href="' + KAKAO + '" target="_blank" rel="noopener">카톡 문의</a>' +
        '<button type="button" class="rm-btn sf-go sf-close">확인</button></div>';
      body.querySelector(".sf-close").onclick = closeSheet;
    }
    step1();
    sheet.classList.add("on");
  }
  window.RM_OPEN = openSheet;

  function itemOf(no) { return (window.RM_ITEMS || {})[String(no)] || null; }

  // ---------------- 첫 화면 간편 바
  var mainBar = document.getElementById("main_bar");
  if (mainBar && location.pathname.replace(/index\.html$/, "") === "/") {
    var q = el('<section class="rm-quick" aria-label="간편 상담 신청"><div class="rm-quick-in">' +
      '<div><h3>어떤 가전 알아보세요? <b>이름·번호만</b> 남겨 주세요</h3>' +
      '<p class="rm-lead">렌탈사·약정 기간별 월 요금을 담당자가 전화로 안내해 드려요.</p></div>' +
      '<div class="rm-who"><img src="' + PHOTO + '" alt="렌탈 상담 담당 김다혜"><div><b>담당 김다혜</b><span>확인 후 바로 연락드려요</span></div></div>' +
      chips(KINDS, true) +
      '<form novalidate><input class="rm-name" type="text" autocomplete="name" maxlength="20" placeholder="이름" aria-label="이름">' +
      '<input class="rm-tel" type="tel" inputmode="numeric" autocomplete="tel" placeholder="휴대폰 번호 (010-0000-0000)" aria-label="휴대폰 번호">' +
      '<button type="submit" class="rm-btn">상담 신청하기</button>' + AGREE + '<p class="rm-msg" aria-live="polite"></p></form></div></section>');
    mainBar.parentNode.insertBefore(q, mainBar.nextSibling);
    q.querySelector("form").onsubmit = function (e) {
      e.preventDefault();
      submit(q, function () { return { kinds: picked(q), from: "첫 화면 간편 신청" }; },
             function () { q.querySelector(".rm-quick-in").innerHTML = doneHTML(); });
    };
  }

  // ---------------- 목록 안내 바
  function listBar() {
    var title = document.querySelector("#list .js-listCateTitle");
    if (!title || document.querySelector(".rm-list-bar")) return;
    // 분류 이름이 아직 안 채워졌으면 다음 번에 (12-02 — 컴퓨터 목록이 '렌탈 고르기…'로 나오던 것)
    if (/[?&]cate_code=/.test(location.search) && !/[?&]search=/.test(location.search) && !title.textContent.trim()) return;
    var ctx = pageContext();
    // 휴대폰 첫 화면에 상품이 보이게 상세검색은 접어서 시작 (12-02 대표님 광고 보완 — 펼친 필터가 첫 화면을 다 차지)
    var fh = document.querySelector("#list .filter .filter_head");
    if (fh && window.innerWidth <= 768 && window.jQuery && !fh.classList.contains("filterUp")) window.jQuery(fh).trigger("click");
    var bar = el('<div class="rm-list-bar"><div><p><b>' + esc(ctx || "렌탈") + "</b> 고르기 어려우시면 이름·번호만 남겨 주세요.<br>" +
      "렌탈사·기간별 월 요금을 전화로 안내해 드려요.</p>" +
      '<button type="button" class="rm-btn">상담 신청</button></div></div>');
    title.parentNode.insertBefore(bar, title.nextSibling);
    bar.querySelector(".rm-btn").onclick = function () { openSheet({ kind: ctx, from: "목록 안내 바" }); };
  }

  // ---------------- 상품 카드 버튼
  function cardButtons() {
    [].forEach.call(document.querySelectorAll(".store_to_under"), function (card) {
      if (card.querySelector(".rm-ask")) return;
      var k = card.querySelector("[data-key]");
      if (!k) return;
      var no = k.getAttribute("data-key");
      var btn = el('<button type="button" class="rm-ask">상담 신청</button>');
      btn.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        openSheet({ item: itemOf(no) || { ItemName: (card.querySelector("h4") || {}).textContent || "상품 " + no }, from: "상품 카드" });
      };
      var spot = card.querySelector(".list_decs") || card;
      spot.appendChild(btn);
    });
  }
  // 첫 화면 품목 줄 제목 옆 'OO 전체보기' → 그 카테고리 목록 (2026-10-13 대표님)
  var MORE = { "정수기": "1000210010", "공기청정기": "1000110001", "냉난방기": "1000110009", "콤보&결합": "10010",
    "PC/노트북": "1000310002", "음식물 처리기": "1000210004", "전기자전거/스쿠터": "1000610008", "건강/미용기기": "10006",
    "생활가전": "10001", "냉장고": "1000210001", "TV": "1000310001", "가구": "10004" };
  function moreLinks() {
    [].forEach.call(document.querySelectorAll(".js-mainItemsLine .prd_tit_wrap"), function (w) {
      if (w.querySelector(".rm-more")) return;
      var h = w.querySelector("h2"), t = h && h.textContent.trim(), c = MORE[t];
      if (!c) return;
      w.appendChild(el('<a class="rm-more" href="/list.html?cate_code=' + c + '">' + esc(t) + ' 전체보기 <span aria-hidden="true">›</span></a>'));
    });
  }
  var pending = false;
  new MutationObserver(function () {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; cardButtons(); listBar(); moreLinks(); }, 120);
  }).observe(document.documentElement, { childList: true, subtree: true });

  // ---------------- 원래 떠 있는 상담 버튼 → 상담 창
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".js-consultSubmitOpen");
    if (!b || b.closest("#req_modal")) return; // 상품 모달의 렌탈 신청은 원래 흐름(상품·기간 포함)대로
    e.preventDefault(); e.stopImmediatePropagation();
    openSheet({ from: "떠 있는 상담 버튼" });
  }, true);

  // ---------------- 하단 바 — 전화 · 카톡 · 접수신청 (2026-10-16 대표님, PC·모바일 모두)
  var bottom = el('<nav class="rm-bottom" aria-label="빠른 상담"><a class="rm-b-tel" href="tel:' + digits(PHONE) + '">전화</a>' +
    '<a class="rm-b-kakao" href="' + KAKAO + '" target="_blank" rel="noopener">카톡</a>' +
    '<button type="button" class="rm-b-ask">접수신청</button></nav>');
  document.body.appendChild(bottom);
  bottom.querySelector(".rm-b-ask").onclick = function () { openSheet({ from: "모바일 하단 바" }); };

  // PC(마우스)에선 tel: 링크가 아무 일도 안 한다 → 상담 창 + 번호 크게 (11-11). 기록용 클릭 리스너는 막지 않는다
  var mouse = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (mouse) document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="tel:"]');
    if (!a) return;
    e.preventDefault();
    openSheet({ call: true, from: "PC 전화 버튼" });
  });

  // 이달의 추천 상품 — 탭 · 좌우 넘기기 · 견적 받기
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest(".rm-pop .rp-tabs button");
    if (t) {
      var pop = t.closest(".rm-pop");
      [].forEach.call(pop.querySelectorAll(".rp-tabs button"), function (b) { b.setAttribute("aria-selected", b === t ? "true" : "false"); });
      [].forEach.call(pop.querySelectorAll(".rp-list"), function (u) { u.hidden = u.getAttribute("data-i") !== t.getAttribute("data-i"); });
      return;
    }
    var a = e.target.closest && e.target.closest(".rm-pop .rp-arr");
    if (a) {
      var u = a.parentNode.querySelector(".rp-list:not([hidden])");
      u.scrollBy({ left: (a.classList.contains("next") ? 1 : -1) * u.clientWidth * 0.9, behavior: "smooth" });
      return;
    }
    var q = e.target.closest && e.target.closest(".rm-pop .rp-ask");
    if (q) {
      openSheet({ item: { ItemName: q.getAttribute("data-name"), ModelName: q.getAttribute("data-model"),
        RentalFee: q.getAttribute("data-fee"), DutyUsePeriod: q.getAttribute("data-term") }, from: "이달의 추천 상품" });
    }
  });

  // 첫 배너(24시간 자동 접수)를 누르면 바로 상담 창
  document.addEventListener("click", function (e) {
    var slide = e.target.closest && e.target.closest("#banner .swiper-slide");
    if (slide && slide.querySelector('img[src*="main_banner_rm24"]')) { e.preventDefault(); openSheet({ from: "첫 배너(24시간 접수)" }); }
  }, true);
})();

/* 방문·상담 버튼 기록 (11-06 대표님 — 부정클릭 확인·광고 효과. 처리방침 6항)
 * 10-28에 배포본 rm/easy.js에만 넣어 다음 날 자동 업데이트로 지워졌다 — 고칠 땐 이 파일(site_src)만 고친다.
 * 사이트 밖에서 들어온 첫 화면만 IP와 함께 남긴다. 버튼 기록엔 IP 없음. 분석 scripts/ads/visit_log.py */
(function () {
  var u = (window.TG || {}).relay; if (!u || /^\/bohum/.test(location.pathname)) return;
  var q = location.search, ref = document.referrer || "";
  var ad = /NaPm=|n_media=|n_query=|n_keyword=/.test(q) || /adcr\.naver|ad\.search\.naver/.test(ref) ||
           (/search\.naver/.test(ref) && /^\/list\.html/.test(location.pathname) && /cate_code=/.test(q)); // 13번 도착 페이지: 추적값이 안 붙어 검색 유입+목록으로 추정
  function send(page, ip) {
    // 버튼 기록엔 처음 들어올 때의 유입(광고 키워드)을 붙인다 — 다른 페이지로 옮겨 가서 눌러도 어느 키워드인지 남게 (11-11 대표님 "판단하게 해")
    var qq = ip === undefined && window.RM_SRC ? "유입=" + window.RM_SRC() + " " + q : q;
    var body = JSON.stringify({ site: location.host, page: page.slice(0, 120), q: qq.slice(0, 400), ref: ref.slice(0, 300),
                                ad: ip !== undefined && ad ? 1 : 0, ip: ip || "", ua: navigator.userAgent.slice(0, 200) });
    try { if (navigator.sendBeacon && navigator.sendBeacon(u, new Blob([body], { type: "text/plain" }))) return; } catch (e) {}
    try { fetch(u, { method: "POST", mode: "no-cors", keepalive: true, headers: { "Content-Type": "text/plain" }, body: body }); } catch (e) {}
  }
  window.RM_VLOG = function (page) { send(page); };  // 11-20 접수 결과 기록용(상담창 submit에서 부름)
  var external = true; try { external = !ref || new URL(ref).host !== location.host; } catch (e) {}
  // 상품 보고 뒤로 온 것·새로고침은 새로 들어온 게 아니다 — 광고 클릭으로 또 세서 진짜 손님이 차단되던 것 (12-22 대표님 "해결해")
  var again = false; try { again = /back_forward|reload/.test((performance.getEntriesByType("navigation")[0] || {}).type || ""); } catch (e) {}
  if (external && !again) fetch("https://api.ipify.org?format=json").then(function (r) { return r.json(); }).catch(function () { return {}; })
    .then(function (j) { send(location.pathname, (j && j.ip) || ""); });
  // 상품을 눌러 본 기록 (12-22 대표님 "어디서 나가는지 보이게") — 사이트 안에서 상세를 열 때 "클릭:상품 <번호>". IP 없음·광고 표시 없음(자동 차단에 안 셈), 같은 상품은 한 번만
  if (!external && /^\/detail\.html/.test(location.pathname)) try {
    var it = (new URLSearchParams(q).get("item") || "").slice(0, 20), sk = "rm_seen_" + it;
    if (it && !sessionStorage.getItem(sk)) { sessionStorage.setItem(sk, "1"); send("클릭:상품 " + it); }
  } catch (e) {}
  // 메뉴로 들어온 화면 기록 (12-24 대표님 「특가전 사람들이 사용하는지 봐바」) — 밖에서 들어온 첫 화면만 남아 메뉴로 본 화면을 셀 수 없었다. IP 없음, 한 번 들어온 동안 같은 화면은 한 번만
  if (!external && !again && /^\/(special|sangjo|card|business)\.html$|^\/(internet|grade|guide|toss)\/(index\.html)?$/.test(location.pathname)) try {
    var mk = "rm_menu_" + location.pathname;
    if (!sessionStorage.getItem(mk)) { sessionStorage.setItem(mk, "1"); send("클릭:메뉴 " + location.pathname); }
  } catch (e) {}
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a,button"); if (!a) return;
    var h = a.getAttribute("href") || "", t = (a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 20);
    if (/kakao/i.test(h)) send("클릭:카톡" + (a.hasAttribute("data-fav") ? "(안내창)" : "") + " " + location.pathname);  // 즐겨찾기 안내창은 따로
    else if (/^tel:/i.test(h)) send("클릭:전화 " + location.pathname);
    else if (/rm-btn|rm-b-ask|rm-ask|dt-btn-ask/.test(a.className + " " + a.id) || /상담 신청|접수신청|렌탈 신청/.test(t)) send("클릭:신청 " + t + " " + location.pathname);
  }, true);
})();

/* 즐겨찾기 안내 (11-20 대표님 "3번 유지") — 같은 브라우저로 광고 타고 3번째 들어올 때부터, 하루 1번만, 작은 띠 한 줄.
 * 아래 상담 바를 가리지 않게 화면 맨 위에 얇게. ×로 닫기·10초 뒤 사라짐. 저장은 이 브라우저 localStorage만. */
(function () {
  try {
    var q = location.search, ref = document.referrer || "";
    var ad = /NaPm=|n_media=|n_query=|n_keyword=/.test(q) || /adcr\.naver|ad\.search\.naver/.test(ref);
    if (!ad || /^\/(bohum|boram22)\//.test(location.pathname)) return;  // 보험 페이지엔 안 띄움(카톡 채널 다름)
    var ls = window.localStorage, n = (parseInt(ls.getItem("fav_adn") || "0", 10) || 0) + 1;
    ls.setItem("fav_adn", String(n));
    var d = new Date(), today = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
    if (n < 3 || ls.getItem("fav_day") === today) return;
    ls.setItem("fav_day", today);
    var show = function () {
      var b = document.createElement("div");
      b.setAttribute("role", "status");
      b.style.cssText = "position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:2147483000;width:calc(100% - 24px);max-width:460px;" +
        "box-sizing:border-box;display:flex;align-items:center;gap:8px;background:#fff;color:#333;border:1px solid #e5e5e5;border-radius:999px;" +
        "box-shadow:0 4px 14px rgba(0,0,0,.12);padding:6px 6px 6px 14px;font:13px/1.3 -apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;";
      var m = document.createElement("span");
      m.style.cssText = "flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
      m.textContent = "또 와 주셨네요! 즐겨찾기(★) 해 두시면 바로 와요";
      b.appendChild(m);
      var k = document.createElement("a");
      k.href = "http://pf.kakao.com/_xowzxhX/chat"; k.target = "_blank"; k.rel = "noopener"; k.setAttribute("data-fav", "1");
      k.textContent = "카톡 문의";
      k.style.cssText = "flex:none;background:#fee500;color:#3c1e1e;border-radius:999px;padding:6px 10px;font-weight:700;text-decoration:none;";
      k.onclick = function () { b.remove(); };
      b.appendChild(k);
      var x = document.createElement("button");
      x.type = "button"; x.setAttribute("aria-label", "닫기"); x.textContent = "×";
      x.style.cssText = "flex:none;border:0;background:none;font-size:18px;line-height:1;color:#999;padding:4px 6px;cursor:pointer;font-family:inherit;";
      x.onclick = function () { b.remove(); };
      b.appendChild(x);
      document.body.appendChild(b);
      setTimeout(function () { if (b.parentNode) b.remove(); }, 10000);
    };
    if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
  } catch (e) {}
})();

/* AI 채팅 (12-01 대표님 "사이드톡처럼 해봐") — 오른쪽 아래 'AI 상담' → 중계(TG.relay) {type:"chat"} → Claude.
 * 렌탈 페이지에서만(보험·상조 페이지 X). 번호·이름은 채팅으로 받지 않고 상담 창(RM_OPEN)으로 넘긴다.
 * 중계가 꺼져 있으면(키 없음·하루 상한) 상담 신청·카톡 버튼만 보여 준다. 대화는 이 탭(sessionStorage)에만. */
(function () {
  var relay = (window.TG || {}).relay;
  if (!relay || /^\/(bohum|boram|go|dada|the|sono|rental)\b/.test(location.pathname)) return;
  var KAKAO = "http://pf.kakao.com/_xowzxhX/chat", PHONE = "010-8175-7015";
  var ss = window.sessionStorage, st;
  try { st = JSON.parse(ss.getItem("rm_chat") || "null"); } catch (e) {}
  if (!st || !st.sid) st = { sid: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), msgs: [] };
  function save() { try { ss.setItem("rm_chat", JSON.stringify(st)); } catch (e) {} }
  function vlog(w) { try { if (window.RM_VLOG) window.RM_VLOG("AI채팅:" + w + " " + location.pathname); } catch (e) {} }
  function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  var fab = mk("button", "rm-ai-fab"); fab.type = "button"; fab.setAttribute("aria-label", "AI 상담 열기");
  fab.innerHTML = '<em><span class="d"></span>실시간</em><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="currentColor" d="M12 3C6.9 3 3 6.5 3 10.9c0 2.5 1.3 4.700 3.300 6.100L5.500 21l4.200-2.300c.700.100 1.500.200 2.300.200 5.100 0 9-3.500 9-7.900S17.100 3 12 3zm-4 9.200a1.300 1.300 0 110-2.600 1.300 1.300 0 010 2.600zm4 0a1.300 1.300 0 110-2.600 1.300 1.300 0 010 2.600zm4 0a1.300 1.300 0 110-2.600 1.300 1.300 0 010 2.600z"/></svg>AI 상담';
  var box = mk("section", "rm-ai"); box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "AI 렌탈 상담");
  box.innerHTML = '<header><div><b>AI 렌탈 상담</b><small>24시간 · 정확한 조건은 담당자가 확인해 드려요</small></div>' +
    '<button type="button" class="x" aria-label="닫기">×</button></header>' +
    '<div class="log" aria-live="polite"></div>' +
    '<div class="qk"></div>' +
    '<form><input type="text" maxlength="300" placeholder="궁금한 걸 물어보세요" aria-label="질문"><button type="submit">보내기</button></form>' +
    '<p class="ft">AI가 답합니다. 개인정보(주민번호·카드)는 적지 마세요.</p>';
  document.body.appendChild(fab); document.body.appendChild(box);
  // 12-03 대표님 시안: 아래 바가 있는 화면(휴대폰·상세)은 AI 상담을 바 안 한 칸으로 — 떠 있는 버튼이 화면을 가리지 않게
  var bar = document.querySelector(".rm-bottom");
  if (bar) {
    var cell = mk("button", "rm-b-ai"); cell.type = "button"; cell.innerHTML = '<span class="d"></span>AI상담';
    bar.insertBefore(cell, bar.querySelector(".rm-b-ask")); bar.classList.add("ai4");
    document.body.classList.add("rm-ai-inbar"); cell.onclick = function () { open(); };
  }
  var log = box.querySelector(".log"), qk = box.querySelector(".qk"), form = box.querySelector("form"), inp = form.querySelector("input");

  function goApply() {  // 모바일은 채팅이 화면을 덮으니 닫고 상담 창
    vlog("신청버튼");
    if (window.innerWidth <= 768) { box.classList.remove("on"); fab.classList.remove("hide"); }
    if (window.RM_OPEN) window.RM_OPEN({ from: "AI 채팅" });
  }
  function applyBtns(el) {
    var w = mk("div", "acts");
    var a = mk("button", "ap", "상담 신청하기"); a.type = "button";
    a.onclick = goApply;
    var k = mk("a", "kk", "카톡 상담"); k.href = KAKAO; k.target = "_blank"; k.rel = "noopener";
    w.appendChild(a); w.appendChild(k); el.appendChild(w);
  }
  function bubble(role, text, apply) {
    var b = mk("div", "m " + (role === "user" ? "u" : "a"));
    if (role !== "user") { b.appendChild(mk("span", "av", "?")); b.appendChild(mk("b", "nm", "렌탈몰라 AI")); }  // 12-03 카톡 느낌: 얼굴 자리 + 이름
    b.appendChild(mk("p", null, text));
    if (apply) applyBtns(b);
    log.appendChild(b); log.scrollTop = log.scrollHeight;
    return b;
  }
  function render() {
    log.innerHTML = "";
    bubble("assistant", "안녕하세요, 렌탈몰라 AI 상담이에요. 렌탈 심사·요금·설치처럼 궁금한 걸 편하게 물어보세요.");
    st.msgs.forEach(function (m) { bubble(m.role, m.content, m.apply); });
    qk.innerHTML = "";
    if (!st.msgs.length) ["신용이 낮아도 렌탈 되나요?", "설치비가 따로 있나요?", "중도 해지하면 어떻게 돼요?", "사업자도 렌탈 되나요?"].forEach(function (t) {
      var c = mk("button", null, t); c.type = "button"; c.onclick = function () { ask(t); }; qk.appendChild(c);
    });
  }
  function pageInfo() {
    var h = document.querySelector(".dt-title, h1, .prd_tit, .js-listCateTitle");
    return { path: location.pathname + location.search.slice(0, 80), title: document.title, item: h ? h.textContent.replace(/\s+/g, " ").trim().slice(0, 200) : "" };
  }
  var busy = false;
  function ask(q) {
    q = String(q || "").trim(); if (!q || busy) return;
    qk.innerHTML = "";
    // 채팅에 번호를 적으면 보내지 않고 상담 창으로 (동의 받고 접수)
    if (/01[016789][- .]?\d{3,4}[- .]?\d{4}/.test(q)) {
      bubble("user", q.replace(/\d/g, "*"));
      bubble("assistant", "번호는 채팅 말고 상담 신청 창에 남겨 주시면 동의 받고 바로 연락드려요.", true);
      goApply();
      return;
    }
    st.msgs.push({ role: "user", content: q }); save(); bubble("user", q);
    var wait = bubble("assistant", "답을 찾고 있어요…"); wait.classList.add("w");
    busy = true; form.querySelector("button").disabled = true;
    if (st.msgs.length === 1) vlog("첫질문");
    fetch(relay, { method: "POST", headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ type: "chat", sid: st.sid, page: pageInfo(),
        msgs: st.msgs.slice(-16).map(function (m) { return { role: m.role, content: m.content }; }) }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        wait.remove();
        if (!d || !d.ok) throw new Error((d && d.why) || "fail");
        st.msgs.push({ role: "assistant", content: d.text, apply: !!d.apply }); save();
        bubble("assistant", d.text, d.apply);
      })
      .catch(function (e) {
        if (wait.parentNode) wait.remove();
        st.msgs.pop(); save();
        vlog("실패(" + e.message + ")");
        bubble("assistant", "지금은 AI 답변이 어려워요. 상담 신청을 남기시거나 카톡·전화(" + PHONE + ")로 물어봐 주세요.", true);
      })
      .then(function () { busy = false; form.querySelector("button").disabled = false; });
  }
  form.onsubmit = function (e) { e.preventDefault(); var q = inp.value; inp.value = ""; ask(q); };
  function open() { box.classList.add("on"); fab.classList.add("hide"); render(); vlog("열기"); if (window.innerWidth > 768) inp.focus(); }
  fab.onclick = open;
  box.querySelector(".x").onclick = function () { box.classList.remove("on"); fab.classList.remove("hide"); };
})();

/* 뒤로 가기 = 열린 창만 닫기 (12-03 대표님 "뒤로 가기 누르면 해당 창만 지워지고 메인 화면이 나왔으면")
 * 상담 창(.rm-sheet)·AI 채팅(.rm-ai)이 열리면 방문 기록에 한 칸을 넣고, 뒤로 가기를 누르면 그 칸만 빠지면서 창을 닫는다. */
(function () {
  if (!window.history || !history.pushState || !window.MutationObserver) return;
  var pushed = false;
  function els() { return [].slice.call(document.querySelectorAll(".rm-sheet, .rm-ai")); }
  function anyOn() { return els().some(function (e) { return e.classList.contains("on"); }); }
  function sync() {
    var on = anyOn();
    if (on && !pushed) { pushed = true; try { history.pushState({ rmov: 1 }, ""); } catch (e) { pushed = false; } }
    else if (!on && pushed) { pushed = false; try { history.back(); } catch (e) {} }  // × 로 닫았으면 넣어 둔 칸을 뺀다
  }
  window.addEventListener("popstate", function () {
    if (!pushed) return;
    pushed = false;
    els().forEach(function (e) { e.classList.remove("on"); });
    var fab = document.querySelector(".rm-ai-fab"); if (fab) fab.classList.remove("hide");
  });
  function start() { new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["class"], subtree: true }); }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();

/* 목록 화면 카드에도 렌탈사별 요금 비교 상자 (12-03 대표님 "최저 몇 곳 ㄱㄱ") — /rm/data/cmp.json {상품번호: [개월, 렌탈사 수, 최저, 최고, [[렌탈사, 요금]...], 카드 할인 시]}
 * 목록은 옛 화면이 그리는 카드라, 그려진 뒤에 상자만 끼워 넣는다(첫 화면 카드 .pc-cmp 와 같은 모양). */
(function () {
  if (!/\/list\.html$/.test(location.pathname) || !window.fetch || !window.MutationObserver) return;
  var CMP = null, wait = false;
  function won(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function esc(t) { var d = document.createElement("i"); d.textContent = t; return d.innerHTML; }
  function paint() {
    wait = false;
    if (!CMP) return;
    [].forEach.call(document.querySelectorAll("li.list_box:not([data-rmcmp])"), function (li) {
      var img = li.querySelector(".list_image[data-key]"), info = li.querySelector(".list_info");
      if (!img || !info) return;
      li.setAttribute("data-rmcmp", "1");
      var c = CMP[img.getAttribute("data-key")];
      if (!c) return;
      var rows = c[4], h = '<span class="pc-c1"><span><em>' + esc(rows[0][0]) + '</em><i>' + c[1] + '곳 중 최저</i></span><b>' + won(rows[0][1]) + '원</b></span>';
      rows.slice(1).forEach(function (r) { h += '<span class="pc-c2"><em>' + esc(r[0]) + '</em><b>' + won(r[1]) + '원</b></span>'; });
      if (c[1] > rows.length) h += '<span class="pc-c3">외 ' + (c[1] - rows.length) + '곳</span>';
      var box = document.createElement("div"); box.className = "rm-lcmp";
      box.innerHTML = '<span class="pc-cmp">' + h + '</span><span class="pc-nt">' + c[0] + '개월 기준' +
        (c[5] != null ? ' · 카드 할인 시 <b>월 ' + won(c[5]) + '원</b> (전월 실적 조건)' : '') + '</span>';
      info.parentNode.insertBefore(box, info);
      li.classList.add("rm-has-cmp");
    });
  }
  fetch("/rm/data/cmp.json").then(function (r) { return r.json(); }).then(function (d) { CMP = d; paint(); }).catch(function () {});
  new MutationObserver(function () { if (!wait) { wait = true; setTimeout(paint, 150); } }).observe(document.documentElement, { childList: true, subtree: true });
})();
