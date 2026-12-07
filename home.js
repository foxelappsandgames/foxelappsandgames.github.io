// Ana sayfadaki harita: bir durağa dokununca tilki yürür ve o uygulamanın kartı açılır.
// JavaScript çalışmazsa bütün kartlar alt alta görünür.
(function () {
  "use strict";

  var scroller = document.querySelector(".map-scroll");
  var map = document.querySelector(".map");
  var cards = Array.prototype.slice.call(document.querySelectorAll(".app"));
  if (!scroller || !map || cards.length < 2) return;

  var SVG = "http://www.w3.org/2000/svg";
  var n = cards.length;
  var state = { t: 0, target: 0, open: 0, walking: false };
  var frame = 0;
  var wide = false;
  var stops = [];
  var paws = [];
  var fox = null;

  document.documentElement.classList.add("js");
  scroller.hidden = false;

  function bez(a, b, c, d, u) {
    var v = 1 - u;
    return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d;
  }

  // Telefonda yol yılan gibi kıvrılır: her sırada iki durak.
  function mobileX(i) { return i % 4 === 1 || i % 4 === 2 ? 74 : 26; }
  function mobileTop(i) { return Math.floor(i / 2) * 170 + 16; }
  function mobileCurve(i) {
    var x0 = mobileX(i), x1 = mobileX(i + 1);
    var y0 = mobileTop(i), y1 = mobileTop(i + 1);
    var sameRow = y0 === y1;
    var bulge = x0 > 50 ? 98 : 2;
    return {
      x: function (u) {
        return sameRow ? bez(x0, x0 + (x1 - x0) / 3, x1 - (x1 - x0) / 3, x1, u) : bez(x0, bulge, bulge, x1, u);
      },
      y: function (u, lift) {
        return bez(y0, sameRow ? y0 + lift : y0, sameRow ? y1 + lift : y1, y1, u);
      }
    };
  }
  function wideX(i) { return (i + 0.5) * 100 / (n + 1); }
  function wideTop(i) { return i % 2 ? 140 : 40; }
  function wideCurve(i, offset) {
    var x0 = wideX(i), x1 = wideX(i + 1), m = (x0 + x1) / 2;
    var y0 = wideTop(i) + offset, y1 = wideTop(i + 1) + offset;
    return {
      x: function (u) { return bez(x0, m, m, x1, u); },
      y: function (u) { return bez(y0, y0, y1, y1, u); }
    };
  }

  function paw() {
    var svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "paw");
    svg.setAttribute("aria-hidden", "true");
    [["ellipse", { cx: 12, cy: 16.5, rx: 6.5, ry: 5.5 }], ["circle", { cx: 4, cy: 10.5, r: 2.7 }],
      ["circle", { cx: 8.7, cy: 5, r: 2.9 }], ["circle", { cx: 15.3, cy: 5, r: 2.9 }],
      ["circle", { cx: 20, cy: 10.5, r: 2.7 }]].forEach(function (shape) {
      var el = document.createElementNS(SVG, shape[0]);
      Object.keys(shape[1]).forEach(function (key) { el.setAttribute(key, shape[1][key]); });
      svg.appendChild(el);
    });
    return svg;
  }

  // Patiler yürüyüş yönüne döner, sağlı sollu basar.
  function addPaws(curveX, curveY, segment, mapWidth) {
    [0.31, 0.44, 0.57, 0.7].forEach(function (u, j) {
      var dx = (curveX(u + 0.03) - curveX(u - 0.03)) / 100 * mapWidth;
      var dy = curveY(u + 0.03) - curveY(u - 0.03);
      var len = Math.hypot(dx, dy) || 1;
      var side = j % 2 ? 7 : -7;
      var el = paw();
      el.style.left = "calc(" + curveX(u) + "% + " + (-dy / len * side) + "px)";
      el.style.top = curveY(u) + dx / len * side + "px";
      el.style.transform = "translate(-50%,-50%) rotate(" + (Math.atan2(dy, dx) * 180 / Math.PI + 90) + "deg)";
      map.appendChild(el);
      paws.push({ el: el, at: segment + u });
    });
  }

  function build() {
    var width = document.documentElement.clientWidth;
    wide = width >= 900;
    var inner = Math.min(width, 1080) - 52;
    map.textContent = "";
    map.className = wide ? "map wide" : "map";
    map.style.height = wide ? "330px" : Math.ceil(n / 2) * 170 + "px";
    map.style.minWidth = wide ? (n + 1) * 170 + "px" : "";
    map.style.maxWidth = wide ? "" : "460px";
    map.style.marginTop = wide ? "" : "18px";
    scroller.style.overflowX = wide ? "auto" : "visible";
    scroller.style.paddingTop = wide ? "30px" : "0";
    paws = [];
    stops = [];

    var i;
    if (wide) {
      for (i = 0; i < n; i++) {
        var w = wideCurve(i, 62);
        addPaws(w.x, w.y, i, Math.max(inner, (n + 1) * 170));
      }
    } else {
      for (i = 0; i < n - 1; i++) {
        (function (c, segment) {
          addPaws(c.x, function (u) { return c.y(u, 18) + 48; }, segment, Math.min(inner, 460));
        })(mobileCurve(i), i);
      }
    }

    cards.forEach(function (card, index) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "stop";
      button.setAttribute("aria-controls", card.id);
      button.style.left = (wide ? wideX(index) : mobileX(index)) + "%";
      button.style.top = (wide ? wideTop(index) : mobileTop(index)) + "px";
      var img = document.createElement("img");
      img.src = card.querySelector("h3 img").getAttribute("src");
      img.alt = "";
      img.style.animationDelay = index * 0.5 + "s";
      var name = document.createElement("span");
      name.textContent = card.querySelector("h3 span").textContent;
      button.appendChild(img);
      button.appendChild(name);
      button.addEventListener("click", function () { walk(index); });
      map.appendChild(button);
      stops.push(button);
    });

    if (wide) {
      var next = document.createElement("span");
      next.className = "next";
      next.setAttribute("aria-hidden", "true");
      next.textContent = "?";
      next.style.left = wideX(n) + "%";
      next.style.top = wideTop(n) + 62 + "px";
      map.appendChild(next);
    }

    fox = document.createElement("div");
    fox.className = "walker";
    fox.setAttribute("aria-hidden", "true");
    var face = document.createElement("img");
    face.src = map.getAttribute("data-fox");
    face.alt = "";
    fox.appendChild(face);
    map.appendChild(fox);
    render();
  }

  function render() {
    var k = Math.max(0, Math.min(Math.floor(state.t), n - 2));
    var u = state.t - k;
    if (wide) {
      var w = wideCurve(k, 2);
      fox.style.left = "calc(" + w.x(u) + "% + 46px)";
      fox.style.top = w.y(u) + "px";
    } else {
      var c = mobileCurve(k);
      fox.style.left = "calc(" + c.x(u) + "% + 34px)";
      fox.style.top = c.y(u, 0) + 2 + "px";
    }
    fox.classList.toggle("walking", state.walking);
    paws.forEach(function (p) { p.el.classList.toggle("done", p.at <= state.t); });
    stops.forEach(function (button, i) { button.setAttribute("aria-pressed", String(state.target === i)); });
    cards.forEach(function (card, i) {
      var hide = state.open !== i;
      if (card.hidden !== hide) card.hidden = hide;
    });
  }

  function walk(i) {
    cancelAnimationFrame(frame);
    var from = state.t;
    var distance = Math.abs(i - from);
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm || distance < 0.01) {
      state = { t: i, target: i, open: i, walking: false };
      render();
      return;
    }
    var duration = Math.min(700 * distance, 1600);
    var start = null;
    state.target = i;
    state.walking = true;
    state.open = -1;
    render();
    frame = requestAnimationFrame(function step(now) {
      if (start === null) start = now;
      var k = Math.min((now - start) / duration, 1);
      state.t = from + (i - from) * k;
      if (k < 1) {
        render();
        frame = requestAnimationFrame(step);
      } else {
        state = { t: i, target: i, open: i, walking: false };
        render();
      }
    });
  }

  var lastWidth = document.documentElement.clientWidth;
  window.addEventListener("resize", function () {
    var width = document.documentElement.clientWidth;
    if (width !== lastWidth) {
      lastWidth = width;
      build();
    }
  });
  build();
})();
