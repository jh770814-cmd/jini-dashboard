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

  const airClass = (grade) => {
    if (!grade) return "";
    if (grade === "좋음") return "good";
    if (grade === "보통") return "normal";
    return "bad";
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

    const records = $("#recordList");
    records.innerHTML = "";
    (blog.records || []).forEach((r) => {
      const li = el("li");
      li.append(el("span", null, r.date), el("b", null, `${Number(r.value).toLocaleString("ko-KR")}명`));
      records.append(li);
    });

    const posts = $("#postList");
    posts.innerHTML = "";
    (blog.recentPosts || []).forEach((p) => {
      const li = el("li");
      li.append(el("span", "tag", p.tag || ""), el("span", "title", p.title || ""));
      posts.append(li);
    });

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

  function renderWeather(weather) {
    const grid = $("#weatherGrid");
    grid.innerHTML = "";
    if (!weather) return;

    if (weather.date) $("#weatherDate").textContent = weather.dateLabel || weather.date;

    (weather.cities || []).forEach((city) => {
      const card = el("div", "weather-card");

      const top = el("div", "w-top");
      top.append(el("span", "w-city", city.name || ""), el("span", "w-emoji", city.emoji || "🌤️"));

      const temp = el("p", "w-temp");
      temp.append(document.createTextNode(String(city.now)), el("small", null, "°"));

      const cond = el("p", "w-cond", city.condition || "");

      const rows = el("div", "w-rows");
      const row = (label, value) => {
        const r = el("div", "w-row");
        r.append(el("span", null, label), el("b", null, value));
        return r;
      };
      rows.append(
        row("최고/최저", `${city.high}° / ${city.low}°`),
        row("체감", `${city.feels}°`),
        row("강수", `${city.precip}%`)
      );

      const airRow = (label, grade, value) => {
        const r = el("div", "w-row");
        r.append(el("span", null, label));
        r.append(el("span", `air ${airClass(grade)}`.trim(), `${grade} ${value}`));
        return r;
      };
      rows.append(
        airRow("PM10", city.airGrade, city.pm10),
        airRow("PM2.5", city.airGrade, city.pm25)
      );

      card.append(top, temp, cond, rows);
      if (city.note) card.append(el("p", "w-note", city.note));
      grid.append(card);
    });

    const attr = weather.attribution || {};
    if (attr.appleUrl) $("#appleAttr").href = attr.appleUrl;
    if (attr.air && attr.airUrl) {
      const a = $("#airAttr");
      a.href = attr.airUrl;
      a.textContent = attr.air;
    }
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
      renderWeather(data.weather);
      initCheers(data.cheers);
      initTodos(data.todosDefault);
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
