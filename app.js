/* 지니 대시보드 — data.json 만 갱신하면 화면이 바뀝니다. */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };

  // 서울 기준 오늘 날짜 (YYYY-MM-DD)
  const seoulToday = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
    }).format(new Date());
    return parts; // en-CA gives YYYY-MM-DD
  };

  const seoulWeekday = () =>
    new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", weekday: "short" }).format(new Date());

  const parseDate = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };

  const daysUntil = (iso) => {
    if (!iso) return null;
    const today = seoulToday();
    return Math.round((parseDate(iso) - parseDate(today)) / 86400000);
  };

  const ddayLabel = (iso) => {
    const diff = daysUntil(iso);
    if (diff === null) return null;
    if (diff > 0) return `D-${diff}`;
    if (diff === 0) return "D-DAY";
    return "마감";
  };

  /* ---------- 렌더 ---------- */

  function renderHeader(data) {
    const meta = data.meta || {};
    if (meta.updatedAt) {
      $("#updatedPill").textContent = `${meta.updatedAt} 업데이트`;
      $("#footerUpdated").textContent = `마지막 업데이트 ${meta.updatedAt}`;
    }
    if (meta.updatedLabel) {
      $("#footerUpdated").title = meta.updatedLabel;
    }
  }

  function countUp(node, target) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || target < 10) { node.textContent = target; return; }
    const start = performance.now();
    const dur = 900;
    const from = Math.max(0, Math.round(target * 0.55));
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      node.textContent = Math.round(from + (target - from) * eased);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function renderBlog(blog) {
    const current = blog.current || {};
    const value = Number(current.value) || 0;

    $("#currentVisitors").textContent = "0";
    countUp($("#currentVisitors"), value);
    $("#currentCaption").textContent = current.label || "";

    const goalBox = $("#goals");
    goalBox.innerHTML = "";
    const isWeekend = ["Sat", "Sun"].includes(seoulWeekday());

    (blog.goals || []).forEach((goal) => {
      const target = Number(goal.target) || 0;
      const pct = target ? (value / target) * 100 : 0;
      const width = Math.min(100, pct);

      const wrap = el("div", `goal tone-${goal.tone || "sky"}`);
      if ((goal.id === "weekday" && !isWeekend) || (goal.id === "weekend" && isWeekend)) {
        wrap.classList.add("is-today");
      }

      const top = el("div", "goal-top");
      const label = el("span", "goal-label", goal.label || "");
      const right = el("span", "goal-pct", `${Math.round(pct)}%`);
      top.append(label, right);

      const mid = el("div", "goal-top");
      mid.style.marginTop = "-2px";
      const tgt = el("span", "goal-target");
      tgt.innerHTML = `현재 <b>${value.toLocaleString("ko-KR")}</b> / 목표 ${target.toLocaleString("ko-KR")}명`;
      const hint = el("span", "goal-target", goal.hint || "");
      mid.append(tgt, hint);

      const bar = el("div", "bar");
      const fill = el("span");
      bar.append(fill);

      wrap.append(top, mid, bar);
      goalBox.append(wrap);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => { fill.style.width = `${width}%`; });
      });
    });

    renderRecordChart(blog.records);

    const badges = $("#badgeGrid");
    badges.innerHTML = "";
    (blog.badges || []).forEach((b) => {
      const row = el("div", "badge");
      row.append(el("span", "ico", b.icon || "🏅"));
      const body = el("div", "b-body");
      body.append(
        el("span", "b-name", b.platform || ""),
        el("span", "b-grade", b.grade || ""),
        el("span", "b-detail", b.detail || "")
      );
      row.append(body);
      badges.append(row);
    });

    const link = $(".text-link");
    if (blog.url) link.href = blog.url;
  }

  /* ---------- 최근 기록 그래프 ---------- */

  const SVG_NS = "http://www.w3.org/2000/svg";
  const r2 = (v) => Math.round(v * 100) / 100;

  const svgNode = (tag, attrs) => {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    return node;
  };

  // 위쪽 모서리만 둥근 막대
  const barPath = (x, y, bw, bh, r) => {
    const rr = Math.max(0, Math.min(r, bw / 2, bh));
    const bottom = y + bh;
    return `M${r2(x)},${r2(bottom)}` +
      `L${r2(x)},${r2(y + rr)}` +
      `Q${r2(x)},${r2(y)} ${r2(x + rr)},${r2(y)}` +
      `L${r2(x + bw - rr)},${r2(y)}` +
      `Q${r2(x + bw)},${r2(y)} ${r2(x + bw)},${r2(y + rr)}` +
      `L${r2(x + bw)},${r2(bottom)}Z`;
  };

  // 과장 없이 부드럽게 잇는 단조 3차 곡선
  const smoothPath = (pts) => {
    const n = pts.length;
    if (n === 0) return "";
    if (n === 1) return `M${r2(pts[0].x)},${r2(pts[0].y)}`;
    if (n === 2) return `M${r2(pts[0].x)},${r2(pts[0].y)}L${r2(pts[1].x)},${r2(pts[1].y)}`;

    const dx = [];
    const slope = [];
    for (let i = 0; i < n - 1; i++) {
      dx[i] = pts[i + 1].x - pts[i].x;
      slope[i] = (pts[i + 1].y - pts[i].y) / (dx[i] || 1);
    }
    const m = new Array(n);
    m[0] = slope[0];
    for (let i = 1; i < n - 1; i++) {
      if (slope[i - 1] * slope[i] <= 0) {
        m[i] = 0;
      } else {
        const w1 = 2 * dx[i] + dx[i - 1];
        const w2 = dx[i] + 2 * dx[i - 1];
        m[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
      }
    }
    m[n - 1] = slope[n - 2];

    let d = `M${r2(pts[0].x)},${r2(pts[0].y)}`;
    for (let i = 0; i < n - 1; i++) {
      const c1x = pts[i].x + dx[i] / 3;
      const c1y = pts[i].y + (m[i] * dx[i]) / 3;
      const c2x = pts[i + 1].x - dx[i] / 3;
      const c2y = pts[i + 1].y - (m[i + 1] * dx[i]) / 3;
      d += `C${r2(c1x)},${r2(c1y)} ${r2(c2x)},${r2(c2y)} ${r2(pts[i + 1].x)},${r2(pts[i + 1].y)}`;
    }
    return d;
  };

  let recordCache = [];
  let recordChartWidth = 0;
  let recordResizeTimer = 0;
  let recordChartReady = false;

  function renderRecordChart(records) {
    const host = $("#recordChart");
    if (!host) return;
    if (Array.isArray(records)) recordCache = records;

    const summary = $("#recordSummary");
    const rows = (recordCache || [])
      .map((r) => ({
        date: String((r && r.date) || "").trim(),
        value: Number(r && r.value),
        highlight: !!(r && r.highlight),
      }))
      .filter((r) => r.date && Number.isFinite(r.value) && r.value >= 0);

    host.innerHTML = "";
    if (!rows.length) {
      if (summary) summary.textContent = "";
      recordChartWidth = 0;
      return;
    }

    // data.json 은 최신순이므로 시간순(왼쪽 과거 → 오른쪽 최근)으로
    rows.reverse();

    const nums = rows.map((row) => row.value);
    const maxValue = Math.max.apply(null, nums);
    const avg = Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
    if (summary) {
      summary.textContent = `평균 ${avg.toLocaleString("ko-KR")} · 최고 ${maxValue.toLocaleString("ko-KR")}`;
    }

    let width = Math.round(host.getBoundingClientRect().width);
    if (!width || width < 120) width = 292;
    recordChartWidth = width;

    const height = 180;
    const padTop = 34;
    const padBottom = 30;
    const plotH = height - padTop - padBottom;
    const baseY = padTop + plotH;
    const n = rows.length;
    const padX = Math.min(6, Math.round(width * 0.02));
    const slot = (width - padX * 2) / n;
    const centerOf = (i) => padX + slot * (i + 0.5);
    const barW = Math.max(13, Math.min(30, slot * 0.5));
    const niceMax = Math.max(100, Math.ceil((maxValue * 1.05) / 50) * 50);
    const yOf = (v) => baseY - (Math.min(v, niceMax) / niceMax) * plotH;

    const svg = svgNode("svg", {
      width: String(width),
      height: String(height),
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": `최근 ${n}일 하루 방문자 기록. ` +
        rows.map((row) => `${row.date} ${row.value.toLocaleString("ko-KR")}명`).join(", ") + ".",
    });
    svg.setAttribute("class", "record-svg" + (recordChartReady ? " no-anim" : ""));

    const title = svgNode("title");
    title.textContent = `최근 ${n}일 하루 방문자 기록`;
    svg.append(title);

    /* 그라데이션 */
    const defs = svgNode("defs");
    const makeGrad = (id, stops, vertical) => {
      const g = svgNode("linearGradient", {
        id,
        x1: "0", y1: "0",
        x2: vertical ? "0" : "1",
        y2: vertical ? "1" : "0",
      });
      stops.forEach(([offset, color]) => {
        g.append(svgNode("stop", { offset, "stop-color": color }));
      });
      defs.append(g);
    };
    makeGrad("recBarFill", [["0", "#ff9ec6"], ["1", "#ffc8dd"]], true);
    makeGrad("recBarHot", [["0", "#ff8a6f"], ["1", "#ffbea8"]], true);
    makeGrad("recLine", [["0", "#ef7fa6"], ["1", "#e2658f"]], true);
    svg.append(defs);

    /* 가로 안내선 */
    const grid = svgNode("g", { "aria-hidden": "true" });
    for (let v = 200; v < niceMax; v += 200) {
      grid.append(svgNode("line", {
        x1: "6", x2: String(width - 6), y1: String(r2(yOf(v))), y2: String(r2(yOf(v))),
        stroke: "rgba(190, 133, 160, 0.18)", "stroke-width": "1", "stroke-dasharray": "3 5",
      }));
    }
    grid.append(svgNode("line", {
      x1: "6", x2: String(width - 6), y1: String(baseY), y2: String(baseY),
      stroke: "rgba(190, 133, 160, 0.30)", "stroke-width": "1",
    }));
    svg.append(grid);

    /* 막대 */
    const bars = svgNode("g");
    const points = [];
    rows.forEach((row, i) => {
      const cx = centerOf(i);
      const top = yOf(row.value);
      const bh = Math.max(2, baseY - top);
      const isHot = i === n - 1 || row.highlight;
      const bar = svgNode("path", {
        d: barPath(cx - barW / 2, baseY - bh, barW, bh, Math.min(7, barW / 2)),
        fill: isHot ? "url(#recBarHot)" : "url(#recBarFill)",
      });
      bar.setAttribute("class", "rec-bar");
      bar.style.animationDelay = `${100 + i * 55}ms`;
      bars.append(bar);
      points.push({ x: cx, y: baseY - bh });
    });
    svg.append(bars);

    /* 꺾은선 + 점 */
    const line = svgNode("path", {
      d: smoothPath(points),
      fill: "none",
      stroke: "url(#recLine)",
      "stroke-width": "2.4",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    });
    line.setAttribute("class", "rec-line");
    svg.append(line);

    const dots = svgNode("g");
    points.forEach((p, i) => {
      const isLast = i === n - 1;
      const dot = svgNode("circle", {
        cx: String(r2(p.x)), cy: String(r2(p.y)),
        r: isLast ? "4.6" : "3.4",
        fill: isLast ? "#ee7597" : "#ffffff",
        stroke: isLast ? "#ffffff" : "#e2658f",
        "stroke-width": "2",
      });
      dot.setAttribute("class", "rec-dot");
      dot.style.animationDelay = `${420 + i * 55}ms`;
      dots.append(dot);
    });
    svg.append(dots);

    /* 숫자 · 날짜 라벨 */
    const labels = svgNode("g");
    rows.forEach((row, i) => {
      const cx = centerOf(i);
      const isHot = i === n - 1 || row.highlight;
      const label = row.value.toLocaleString("ko-KR");
      const labelY = Math.max(isHot ? 17 : 13, points[i].y - (isHot ? 16 : 13));

      if (isHot) {
        const pillW = Math.max(30, label.length * 7.4 + 12);
        labels.append(svgNode("rect", {
          x: String(r2(cx - pillW / 2)), y: String(r2(labelY - 12)),
          width: String(r2(pillW)), height: "17", rx: "8.5",
          fill: "#f07a9b",
          class: "rec-pill",
        }));
        const hotText = svgNode("text", {
          x: String(r2(cx)), y: String(r2(labelY)),
          "text-anchor": "middle",
          "font-size": "11", "font-weight": "800",
          fill: "#ffffff",
          class: "rec-num",
        });
        hotText.textContent = label;
        labels.append(hotText);
      } else {
        const num = svgNode("text", {
          x: String(r2(cx)), y: String(r2(labelY)),
          "text-anchor": "middle",
          "font-size": "11", "font-weight": "700",
          fill: "#8d3a5f",
          class: "rec-num",
        });
        num.textContent = label;
        labels.append(num);
      }

      const date = svgNode("text", {
        x: String(r2(cx)), y: String(baseY + 19),
        "text-anchor": "middle",
        "font-size": "10",
        "font-weight": i === n - 1 ? "800" : "600",
        fill: i === n - 1 ? "#c0447a" : "#8b97a8",
        class: "rec-date",
      });
      date.textContent = row.date;
      labels.append(date);
    });
    svg.append(labels);

    host.append(svg);
    recordChartReady = true;
  }

  function watchRecordChart() {
    const host = $("#recordChart");
    if (!host || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      const width = Math.round(host.getBoundingClientRect().width);
      if (!width || Math.abs(width - recordChartWidth) < 2) return;
      clearTimeout(recordResizeTimer);
      recordResizeTimer = setTimeout(() => renderRecordChart(), 160);
    });
    ro.observe(host);
  }

  function renderCampaigns(campaigns) {
    const list = $("#campaignList");
    const count = $("#campaignCount");
    list.innerHTML = "";

    const sorted = [...(campaigns || [])].sort((a, b) => {
      if (a.due && b.due) return parseDate(a.due) - parseDate(b.due);
      if (a.due) return -1;
      if (b.due) return 1;
      return 0;
    });

    const openCount = sorted.filter((c) => {
      const diff = daysUntil(c.due);
      return diff === null || diff >= 0;
    }).length;
    if (count) count.textContent = `${openCount}건 진행 중`;

    sorted.forEach((c) => {
      const li = el("li", "campaign");
      const diff = daysUntil(c.due);
      const urgent = diff !== null && diff >= 0 && diff <= 2;
      if (urgent) li.classList.add("urgent");

      const body = el("div", "c-body");
      body.append(
        el("span", "c-type", c.type || "진행"),
        el("span", "c-title", c.title || ""),
        el("span", "c-note", c.note || "")
      );

      const right = el("div", "c-right");
      const label = ddayLabel(c.due);
      if (label) {
        const dday = el("span", "dday", label);
        if (diff !== null && diff < 0) dday.classList.add("past");
        else if (urgent) dday.classList.add("soon");
        right.append(dday);
      }
      const status = el("span", `status ${c.state || ""}`.trim(), c.status || "");
      right.append(status);

      li.append(body, right);
      list.append(li);
    });
  }

  /* ---------- 응원 문구 ---------- */

  function initCheers(cheers) {
    const card = $("#roomCard");
    const bubble = $("#cheer");
    if (!card || !bubble) return;

    const phrases = (cheers && cheers.length) ? cheers : [bubble.textContent];
    let order = phrases.map((_, i) => i);
    let last = -1;

    const nextIndex = () => {
      if (order.length === 0) order = phrases.map((_, i) => i);
      const pickAt = Math.floor(Math.random() * order.length);
      const idx = order.splice(pickAt, 1)[0];
      last = idx;
      return idx;
    };

    const cheerUp = () => {
      const idx = nextIndex();
      bubble.textContent = phrases[idx];
      bubble.classList.remove("pop");
      void bubble.offsetWidth;
      bubble.classList.add("pop");
    };

    card.addEventListener("click", cheerUp);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); cheerUp(); }
    });
  }

  /* ---------- 할 일 ---------- */

  function initTodos(defaults) {
    const KEY = `jini.todos.${seoulToday()}`;
    const list = $("#todoList");
    const form = $("#todoForm");
    const input = $("#todoInput");
    const count = $("#todoCount");
    const bar = $("#todoBar");
    const empty = $("#todoEmpty");

    const load = () => {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) { /* 저장소를 못 쓰면 기본값으로 */ }
      return (defaults || []).map((t) => ({ text: t.text, done: !!t.done }));
    };

    let items = load();

    const save = () => {
      try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (_) {}
    };

    const paint = () => {
      list.innerHTML = "";
      items.forEach((item, i) => {
        const li = el("li", "todo");
        const label = el("label");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = !!item.done;
        cb.setAttribute("aria-label", item.text);
        cb.addEventListener("change", () => {
          items[i].done = cb.checked;
          save(); paint();
        });
        const box = el("span", "box");
        const txt = el("span", "txt", item.text);
        label.append(cb, box, txt);

        const del = el("button", "del", "×");
        del.type = "button";
        del.setAttribute("aria-label", `${item.text} 삭제`);
        del.addEventListener("click", () => {
          items.splice(i, 1);
          save(); paint();
        });

        li.append(label, del);
        list.append(li);
      });

      const done = items.filter((t) => t.done).length;
      count.textContent = `${done}/${items.length}`;
      bar.style.width = items.length ? `${(done / items.length) * 100}%` : "0%";

      if (items.length === 0) {
        empty.textContent = "할 일을 하나 추가해 보세요 :)";
        empty.hidden = false;
      } else if (done === items.length) {
        empty.textContent = "오늘 할 일을 모두 끝냈어요. 최고! 🎉";
        empty.hidden = false;
      } else {
        empty.hidden = true;
      }
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      items.push({ text, done: false });
      input.value = "";
      save(); paint();
    });

    paint();
  }

  /* ---------- 시작 ---------- */

  async function boot() {
    try {
      const res = await fetch("data.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      renderHeader(data);
      renderBlog(data.blog || {});
      renderCampaigns(data.campaigns || []);
      initCheers(data.cheers);
      initTodos(data.todosDefault);
      watchRecordChart();
    } catch (err) {
      console.error(err);
      $("#loadError").hidden = false;
      // 데이터가 없어도 할 일은 쓸 수 있게
      initTodos([]);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
