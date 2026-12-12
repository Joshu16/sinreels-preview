// ==UserScript==
// @name         Sin Reels
// @namespace    sinreels.preview
// @version      1.0.0
// @description  Tapa los Reels en Instagram para que no se puedan ver.
// @match        https://www.instagram.com/*
// @match        https://instagram.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  if (window.__sinReelsCover) return;
  window.__sinReelsCover = true;

  var COVER_ID = "sinreels-cover";
  var STYLE_ID = "sinreels-cover-style";

  function demoPathFromUrl(url) {
    try {
      var u = new URL(url, location.href);
      if (/demo\.html$/i.test(u.pathname)) {
        return u.searchParams.get("r") || "/";
      }
      return u.pathname || "/";
    } catch (e) {
      return "/";
    }
  }

  function currentPath() {
    if (/demo\.html$/i.test(location.pathname)) {
      return new URLSearchParams(location.search).get("r") || "/";
    }
    return location.pathname || "/";
  }

  function isReelPath(path) {
    var p = (path || "/").toLowerCase();
    if (p === "/reels" || p.indexOf("/reels/") === 0) return true;
    if (p === "/reel" || p.indexOf("/reel/") === 0) return true;
    if (p.indexOf("/share/reel") === 0) return true;
    if (p === "/tv" || p.indexOf("/tv/") === 0) return true;
    if (/^\/[^/]+\/reels\/?$/.test(p)) return true;
    return false;
  }

  function isReelHref(href) {
    if (!href) return false;
    var path = demoPathFromUrl(href).toLowerCase();
    if (isReelPath(path)) return true;
    if (path.indexOf("/reel/") !== -1 || path.indexOf("/reels/") !== -1) return true;
    return false;
  }

  function isReelLabel(label) {
    var value = (label || "").trim().toLowerCase();
    if (!value) return false;
    return value === "reel" || value === "reels" || value === "clip" || /\breels?\b/.test(value);
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      "html.sinreels-covered body{visibility:hidden!important;}",
      "html.sinreels-covered video,html.sinreels-covered img{visibility:hidden!important;}",
      "#" + COVER_ID + "{visibility:visible!important;position:fixed;inset:0;z-index:2147483647;",
      "display:flex;align-items:center;justify-content:center;background:#111;color:#f5f5f5;",
      "font-family:-apple-system,BlinkMacSystemFont,sans-serif;text-align:center;padding:24px;}",
      "#" + COVER_ID + "[hidden]{display:none!important;}",
      "#" + COVER_ID + " div{max-width:280px;}",
      "#" + COVER_ID + " strong{display:block;font-size:22px;margin-bottom:8px;}",
      "#" + COVER_ID + " span{display:block;color:#cfcfcf;font-size:15px;line-height:1.4;}",
      ".sinreels-tile-cover{position:absolute;inset:0;z-index:5;background:#1a1a1a;color:#eee;",
      "display:flex;align-items:center;justify-content:center;text-align:center;padding:8px;",
      "font:600 13px -apple-system,BlinkMacSystemFont,sans-serif;pointer-events:none;}"
    ].join("");
    (document.documentElement || document.head).appendChild(style);
  }

  function pause(root) {
    var videos = (root || document).querySelectorAll("video");
    for (var i = 0; i < videos.length; i++) {
      try { videos[i].pause(); videos[i].muted = true; } catch (e) {}
    }
  }

  function showCover() {
    var el = document.getElementById(COVER_ID);
    if (!el) {
      el = document.createElement("div");
      el.id = COVER_ID;
      el.innerHTML = "<div><strong>Reel bloqueado</strong><span>Este Reel no se puede ver. El resto de Instagram sigue ahi.</span></div>";
      (document.documentElement || document.body).appendChild(el);
    }
    el.hidden = false;
  }

  function hideCover() {
    var el = document.getElementById(COVER_ID);
    if (el) el.hidden = true;
    document.documentElement.classList.remove("sinreels-covered");
  }

  function coverRoute() {
    injectStyle();
    if (!isReelPath(currentPath())) {
      hideCover();
      return false;
    }
    document.documentElement.classList.add("sinreels-covered");
    pause(document);
    showCover();
    return true;
  }

  function markCover(target) {
    if (!target || target === document.body || target === document.documentElement) return;
    if (target.querySelector && target.querySelector(":scope > .sinreels-tile-cover")) {
      pause(target);
      return;
    }
    var style = window.getComputedStyle(target);
    if (style.position === "static") target.style.position = "relative";
    var cover = document.createElement("div");
    cover.className = "sinreels-tile-cover";
    cover.textContent = "Reel bloqueado";
    target.appendChild(cover);
    target.setAttribute("data-sinreels-covered", "1");
    pause(target);
    var videos = target.querySelectorAll("video");
    for (var i = 0; i < videos.length; i++) {
      videos[i].style.visibility = "hidden";
    }
  }

  function coverInlineReels() {
    var links = document.querySelectorAll("a[href]");
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (!isReelHref(a.getAttribute("href")) && !isReelHref(a.href)) continue;
      var article = a.closest("article");
      markCover(article || a.parentElement || a);
    }
    var labeled = document.querySelectorAll("[aria-label]");
    for (var j = 0; j < labeled.length; j++) {
      if (!isReelLabel(labeled[j].getAttribute("aria-label"))) continue;
      var post = labeled[j].closest("article");
      if (post) markCover(post);
    }
  }

  function sweep() {
    if (coverRoute()) return;
    coverInlineReels();
  }

  document.addEventListener("play", function (event) {
    var node = event.target;
    if (!node || node.tagName !== "VIDEO") return;
    if (isReelPath(currentPath()) || (node.closest && node.closest("[data-sinreels-covered='1'], article"))) {
      var host = node.closest("[data-sinreels-covered='1']");
      if (isReelPath(currentPath()) || host) {
        try { node.pause(); } catch (e) {}
      }
    }
  }, true);

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      sweep();
    }, 30);
  }

  function wrap(name) {
    var original = history[name];
    history[name] = function () {
      var result = original.apply(this, arguments);
      setTimeout(sweep, 0);
      return result;
    };
  }
  wrap("pushState");
  wrap("replaceState");
  window.addEventListener("popstate", sweep);

  function start() {
    injectStyle();
    if (isReelPath(currentPath())) document.documentElement.classList.add("sinreels-covered");
    sweep();
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
    setInterval(sweep, 1000);
  }

  if (document.documentElement) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
