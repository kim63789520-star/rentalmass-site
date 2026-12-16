#!/usr/bin/env python3
"""렌탈몰라 상품 고정 페이지(/p/{ItemNo}.html) 생성기.

rm/data/items.json 의 전체 상품으로 /p/ 정적 페이지를 만든다.
- 페이지 틀: tools/p_template.html (머리말·메뉴·바닥글), 스타일: rm/pp.css
- 같은 품목 다른 상품 카드: cate/{품목코드}.html 의 상품 카드를 그대로 가져와 /p/ 주소로 바꿔 씀
- 함께 갱신: p/_list.json, sitemap.xml 의 /p/ 줄, cate/*.html 의 「상품별 요금 페이지」 목록
- 더 이상 items.json 에 없는 상품의 /p/ 파일은 지운다 (--keep-removed 로 끌 수 있음)

날짜 문구만 바뀌고 요금·내용이 같으면 파일을 다시 쓰지 않는다 (매일 돌려도 바뀐 상품만 커밋됨).
처음부터 다시 쓰려면 --force.

사용: python3 tools/build_p_pages.py [--force] [--keep-removed] [--dry-run]
"""
import argparse
import datetime as dt
import html
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://rentalmass.co.kr"
KST = dt.timezone(dt.timedelta(hours=9))

DATE_RE = re.compile(r"\d{4}년 \d{1,2}월 \d{1,2}일")


def p(*parts):
    return os.path.join(ROOT, *parts)


def esc(s):
    return html.escape(str(s or ""), quote=True)


def won(n):
    return "{:,}".format(int(n))


def ld(obj):
    return json.dumps(obj, ensure_ascii=False).replace("</", "<\\/")


def clean_name(name):
    # "[쿠쿠] 블랙스톤 밥솥" -> "쿠쿠 블랙스톤 밥솥"
    name = (name or "").strip()
    m = re.match(r"^\[([^\]]+)\]\s*(.*)$", name)
    if m:
        name = (m.group(1) + " " + m.group(2)).strip()
    return re.sub(r"\s+", " ", name)


def webp_path(img):
    if not img:
        return ""
    w = re.sub(r"\.(jpe?g|png|gif|webp)$", ".webp", img, flags=re.I)
    rel = "imageserver/webp/50/" + w
    return rel if os.path.exists(p(rel)) else ""


def asset_version():
    s = open(p("index.html"), encoding="utf-8").read()
    m = re.search(r"/rm/main\.css\?v=(\d+)", s)
    return m.group(1) if m else dt.datetime.now(KST).strftime("%Y%m%d%H%M")


def parse_cards(code):
    """cate 페이지의 상품 카드 (순서 유지) -> [(ItemNo, html)]"""
    f = p("cate", code + ".html")
    if not os.path.exists(f):
        return None, []
    s = open(f, encoding="utf-8").read()
    m = re.search(r'<div class="ct-grid">(.*?)</div>\s*\n', s, re.S)
    cards = []
    if m:
        for a in re.finditer(r'<a class="(pc[^"]*)" href="/(?:detail\.html\?item=|p/)([^"&.]+)(?:\.html)?">(.*?)</a>', m.group(1), re.S):
            no = a.group(2)
            cards.append((no, '<a class="%s" href="/p/%s.html">%s</a>' % (a.group(1), no, a.group(3))))
    return s, cards


def offers_of(v):
    """[(렌탈사, [(기간, 월요금, 카드할인시 or None)])] — 첫 번째가 대표 렌탈사"""
    brand = v.get("BrandName") or ""
    if v.get("Offers"):
        out = []
        for o in v["Offers"]:
            rows = []
            for t in o[2]:
                card = t[2] if (t[2] is not None and 0 < int(t[2]) < int(t[1])) else None
                rows.append((int(t[0]), int(t[1]), card))
            out.append((o[0], rows))
        out.sort(key=lambda x: 0 if x[0] == brand else 1)
        return out
    # 렌탈다사(숫자 번호) 상품: 대표 요금 한 줄만 (카드 할인은 MaxDiscountAmount 기준)
    fee = int(v.get("RentalFee") or 0)
    per = int(v.get("DutyUsePeriod") or 0)
    disc = int(v.get("MaxDiscountAmount") or 0)
    card = fee - disc if 0 < disc < fee else None
    return [(brand, [(per, fee, card)])]


def compare_period(v, per):
    """렌탈사를 가장 많이 비교할 수 있는 약정 기간 (같으면 대표 기간, 그다음 긴 기간)"""
    cnt = {}
    for o in v.get("Offers") or []:
        for t in {int(x[0]) for x in o[2]}:
            cnt[t] = cnt.get(t, 0) + 1
    if not cnt:
        return per
    return max(cnt, key=lambda t: (cnt[t], t == per, t))


def compare_rows(v, per):
    """같은 약정 기간 기준 렌탈사별 요금 (f_ 상품만) — 요금 낮은 순"""
    if not v.get("Offers"):
        return []
    rows = []
    for o in v["Offers"]:
        for t in o[2]:
            if int(t[0]) == per:
                rows.append((o[0], int(t[1])))
                break
    rows.sort(key=lambda r: r[1])
    return rows


def build_page(no, v, tpl, ver, date_txt, cate_ok, cards, cate_label="", dup_names=()):
    name = clean_name(v.get("ItemName"))
    model = (v.get("ModelName") or "").strip()
    maker = (v.get("ManufacturerName") or "").strip()
    code = v.get("CategoryCode") or ""
    cname = cate_label or (v.get("CategoryName") or "").replace("/", "·")
    url = "%s/p/%s.html" % (SITE, no)
    offs = offers_of(v)
    brand, rows = offs[0]
    fee = int(v.get("RentalFee") or 0)
    per = int(v.get("DutyUsePeriod") or 0)
    card = None
    for t, f, c in rows:
        if t == per:
            fee, card = f, c
            break
    else:
        if rows and not fee:
            per, fee, card = rows[0]
    if not rows:
        rows = [(per, fee, None)]
    img = webp_path(v.get("Image1"))
    img_abs = SITE + "/" + img if img else SITE + "/img/og_home.jpg"
    cper = compare_period(v, per)
    cmp_rows = compare_rows(v, cper)
    if len(cmp_rows) < 2:
        cmp_rows = []
    low = min([fee] + [f for _, f in cmp_rows])

    # 이름이 같은 상품이 여럿이면 제목에 모델명을 붙여 구분
    tname = name
    if name in dup_names and model and model not in name:
        tname = "%s %s" % (name, model)
    title = "%s 렌탈 월 %s원부터 | 렌탈몰라" % (tname, won(low))
    model_part = "(%s)" % model if model and model not in name else ""
    card_part = " 카드 할인 시 월 %s원(전월 실적 조건)." % won(card) if card else ""
    cmp_part = ", 같은 기간 렌탈사 %d곳 월 %s~%s원" % (len(cmp_rows), won(cmp_rows[0][1]), won(cmp_rows[-1][1])) if cmp_rows and cper == per else ""
    if cmp_rows and cper != per:
        cmp_part = ", %d개월 기준 렌탈사 %d곳 월 %s~%s원" % (cper, len(cmp_rows), won(cmp_rows[0][1]), won(cmp_rows[-1][1]))
    desc = "%s%s 렌탈 월 요금. %s %d개월 기준 월 %s원%s.%s %s 렌탈몰라 등록 기준." % (name, model_part, brand, per, won(fee), cmp_part, card_part, date_txt)

    head_meta = (
        "<title>%s</title>\n" % esc(title)
        + '<meta name="description" content="%s">\n' % esc(desc)
        + '<meta name="naver-site-verification" content="3a5370ab44181ddfb0cc49a7ea9ebc44431d8c65" />\n'
        + '<meta name="msvalidate.01" content="B89122FBC89FAF1B0A580AC02EC443B2" />\n'
        + '<link rel="canonical" href="%s">\n' % url
    )
    product = {
        "@context": "https://schema.org", "@type": "Product", "name": name, "image": img_abs, "sku": no,
    }
    if model:
        product["model"] = model
    if maker:
        product["brand"] = {"@type": "Brand", "name": maker}
    product["category"] = cname
    product["description"] = desc
    product["offers"] = {
        "@type": "Offer", "url": url, "priceCurrency": "KRW", "price": fee,
        "availability": "https://schema.org/InStock",
        "seller": {"@type": "Organization", "name": brand},
        "priceSpecification": {"@type": "UnitPriceSpecification", "price": fee, "priceCurrency": "KRW",
                               "referenceQuantity": {"@type": "QuantitativeValue", "value": 1, "unitCode": "MON"}},
    }
    crumbs = [("렌탈몰라", SITE + "/"), ("품목별 렌탈 요금", SITE + "/cate/")]
    if cate_ok:
        crumbs.append(("%s 렌탈" % cname, "%s/cate/%s.html" % (SITE, code)))
    crumbs.append((name, url))
    bc = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(crumbs)]}
    head_tags = (
        '<meta property="og:type" content="website"><meta property="og:site_name" content="렌탈몰라">'
        '<meta property="og:title" content="%s"><meta property="og:description" content="%s"><meta property="og:url" content="%s">\n'
        % (esc(title), esc(desc), url)
        + '<meta property="og:image" content="%s">\n' % img_abs
        + '<script type="application/ld+json">%s</script>\n' % ld(product)
        + '<script type="application/ld+json">%s</script>\n' % ld(bc)
    )

    bc_html = '<a href="/">렌탈몰라</a> › <a href="/cate/">품목별 렌탈 요금</a> › '
    if cate_ok:
        bc_html += '<a href="/cate/%s.html">%s</a> › ' % (code, esc(cname))
    bc_html += esc(model or name)
    ph = '<img src="/%s" alt="%s" width="236" height="236">' % (img, esc(name)) if img else ""
    cd = '<p class="pp-cd">카드 할인 시 월 %s원 (제휴카드 전월 실적 조건)</p>' % won(card) if card else ""

    lead = "%s 렌탈은 %s 렌탈몰라 등록 기준 <b>%s %d개월 월 %s원</b>입니다." % (esc(name), date_txt, esc(brand), per, won(fee))
    tables = ""
    if cmp_rows:
        lead += " %s %d개월 기준으로 렌탈사 %d곳의 요금은 월 %s원부터 %s원까지입니다." % (
            "같은" if cper == per else "", cper, len(cmp_rows), won(cmp_rows[0][1]), won(cmp_rows[-1][1]))
        lead = lead.replace("  ", " ")
        shown = cmp_rows[:3]
        more = len(cmp_rows) - len(shown)
        tables += ('<h2 class="pp-h">렌탈사별 월 요금 (%d개월 기준)</h2><table class="pp-tb"><thead><tr><th>렌탈사</th><th>월 요금</th></tr></thead><tbody>' % cper
                   + "".join('<tr><td>%s</td><td class=r>월 %s원</td></tr>' % (esc(b), won(f)) for b, f in shown)
                   + ('<tr><td colspan="2">외 %d곳은 자세히 보기에서 확인할 수 있어요</td></tr>' % more if more else "")
                   + "</tbody></table>")
    tables += ('<h2 class="pp-h">약정 기간별 월 요금 (%s)</h2><table class="pp-tb"><thead><tr><th>약정 기간</th><th>월 요금</th><th class="c">카드 할인 시 (전월 실적 조건)</th></tr></thead><tbody>' % esc(brand)
               + "".join('<tr><td>%d개월</td><td class=r>월 %s원</td><td class=\'r c\'>%s</td></tr>' % (t, won(f), ("월 %s원" % won(c)) if c else "-") for t, f, c in rows)
               + "</tbody></table>")

    same = [h for n, h in cards if n != no][:6]
    main = (
        '<article class="gd">\n'
        '  <p class="gd-bc">%s</p>\n' % bc_html
        + '  <div class="pp-top">\n'
        '    <div class="pp-ph">%s</div>\n' % ph
        + '    <div>\n'
        + ('      <p class="pp-mk">%s</p>\n' % esc(maker) if maker else "")
        + '      <h1 style="margin:0">%s</h1>\n' % esc(name)
        + ('      <p class="pp-md">모델명 %s</p>\n' % esc(model) if model else "")
        + '      <p class="pp-pr">월 <b>%s</b>원 <small>· %s %d개월</small></p>\n' % (won(fee), esc(brand), per)
        + '      %s\n' % cd
        + '      <a class="pp-go" href="/detail.html?item=%s">렌탈사별 요금 자세히 보기 · 신청 ›</a>\n' % esc(no)
        + '    </div>\n  </div>\n'
        + '  <p class="gd-lead">%s</p>\n' % lead
        + '  %s\n' % tables
        + '  <p class="gd-note">요금은 %s 렌탈몰라에 등록된 기본 월 요금입니다. 렌탈 기간 중 제품 소유권은 렌탈사에 있고, 약정 기간 안에 해지하면 위약금이 생길 수 있어요. 카드 할인은 제휴카드 전월 실적을 채웠을 때 기준이며, 실제 조건은 상담 때 계약 내용으로 다시 안내드려요.</p>\n' % date_txt
        + '  <div class="gd-cta"><b>%s, 내 조건으로 비교해 드릴까요?</b><div>\n' % esc(name)
        + '    <a class="k" href="http://pf.kakao.com/_xowzxhX/chat" target="_blank" rel="noopener">카톡으로 물어보기</a><a class="p" href="tel:01081757015">전화 상담 010-8175-7015</a></div></div>\n'
        + ('  <h2 class="pp-h">같은 품목 다른 상품</h2><div class="ct-grid">%s</div>\n' % "".join(same) if same else "")
        + ('  <p><a href="/cate/%s.html">%s 렌탈 요금 전체 비교 ›</a></p>\n' % (code, esc(cname)) if cate_ok else "")
        + '</article>'
    )
    out = tpl.replace("{{V}}", ver).replace("{{HEAD_META}}", head_meta).replace("{{HEAD_TAGS}}", head_tags)
    return out.replace("{{MAIN}}", main)


def norm(s):
    s = DATE_RE.sub("", s)
    return re.sub(r"\?v=\d+", "", s)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true", help="내용이 같아도 모든 페이지를 다시 씀")
    ap.add_argument("--keep-removed", action="store_true", help="items.json 에서 빠진 상품의 /p/ 파일을 지우지 않음")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    items = json.load(open(p("rm/data/items.json"), encoding="utf-8"))
    tpl = open(p("tools/p_template.html"), encoding="utf-8").read()
    ver = asset_version()
    now = dt.datetime.now(KST)
    date_txt = "%d년 %d월 %d일" % (now.year, now.month, now.day)
    iso = now.strftime("%Y-%m-%d")

    cate_html, cate_cards, cate_label = {}, {}, {}
    for v in items.values():
        c = v.get("CategoryCode") or ""
        if c not in cate_html:
            cate_html[c], cate_cards[c] = parse_cards(c)
            m = re.search(r"<title>(.+?) 렌탈 요금 비교", cate_html[c] or "")
            cate_label[c] = html.unescape(m.group(1)) if m else ""
    seen = {}
    for v in items.values():
        n = clean_name(v.get("ItemName"))
        seen[n] = seen.get(n, 0) + 1
    dup_names = {n for n, k in seen.items() if k > 1}

    os.makedirs(p("p"), exist_ok=True)
    old_list = {}
    if os.path.exists(p("p/_list.json")):
        for u, d in json.load(open(p("p/_list.json"), encoding="utf-8")):
            old_list[u] = d

    written = same = 0
    lst = []
    for no, v in items.items():
        if not re.fullmatch(r"(f_)?\d+", no):
            continue
        c = v.get("CategoryCode") or ""
        page = build_page(no, v, tpl, ver, date_txt, cate_html.get(c) is not None, cate_cards.get(c) or [],
                          cate_label.get(c, ""), dup_names)
        f = p("p", no + ".html")
        url = "%s/p/%s.html" % (SITE, no)
        changed = True
        if not a.force and os.path.exists(f):
            if norm(open(f, encoding="utf-8").read()) == norm(page):
                changed = False
        if changed:
            written += 1
            if not a.dry_run:
                with open(f, "w", encoding="utf-8") as fh:
                    fh.write(page)
        else:
            same += 1
        lst.append([url, iso if changed or url not in old_list else old_list[url]])

    keep = set(items)
    removed = [fn for fn in os.listdir(p("p")) if fn.endswith(".html") and fn[:-5] not in keep]
    if not a.keep_removed and not a.dry_run:
        for fn in removed:
            os.remove(p("p", fn))

    if not a.dry_run:
        with open(p("p/_list.json"), "w", encoding="utf-8") as fh:
            json.dump(lst, fh, ensure_ascii=False)
        update_sitemap(lst)
        update_cate_lists(items, cate_html)
    print("상품 %d개 · 새로 쓴 페이지 %d · 그대로 %d · 지운 페이지 %d%s" % (
        len(lst), written, same, 0 if a.keep_removed else len(removed), " (dry-run)" if a.dry_run else ""))


def update_sitemap(lst):
    f = p("sitemap.xml")
    s = open(f, encoding="utf-8").read()
    lines = s.split("\n")
    keep = [l for l in lines if "/p/" not in l]
    new = ["  <url><loc>%s</loc><lastmod>%s</lastmod></url>" % (u, d) for u, d in lst]
    # /p/ 줄은 </urlset> 바로 앞에 모아 둔다
    end = max(i for i, l in enumerate(keep) if "</urlset>" in l)
    out = keep[:end] + new + keep[end:]
    with open(f, "w", encoding="utf-8") as fh:
        fh.write("\n".join(out))


def update_cate_lists(items, cate_html):
    by_cat = {}
    for no, v in items.items():
        by_cat.setdefault(v.get("CategoryCode") or "", []).append((int(v.get("RentalFee") or 0), no, clean_name(v.get("ItemName"))))
    for code, s in cate_html.items():
        if s is None or code not in by_cat:
            continue
        rows = sorted(by_cat[code])
        links = " · ".join('<a href="/p/%s.html">%s</a>' % (no, esc(n)) for _, no, n in rows)
        block = '<details class="ct-pp"><summary>상품별 요금 페이지 %s개</summary><p>%s</p></details>' % (won(len(rows)), links)
        s2, k = re.subn(r'<details class="ct-pp">.*?</details>', lambda m: block, s, count=1, flags=re.S)
        if k and s2 != s:
            with open(p("cate", code + ".html"), "w", encoding="utf-8") as fh:
                fh.write(s2)


if __name__ == "__main__":
    sys.exit(main())
