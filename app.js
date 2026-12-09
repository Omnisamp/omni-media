(function () {
  "use strict";

  const MEDIA_ROOT = (function () {
    const attr = document.body ? document.body.getAttribute("data-media-root") : null;
    if (attr !== null && attr !== "auto") {
      return attr;
    }
    const host = window.location.hostname || "";
    const path = window.location.pathname || "";
    if (host.endsWith("github.io") || path.indexOf("/omni-media") === 0) {
      return "";
    }
    return "media/";
  })();

  function mediaUrl(relPath) {
    if (!relPath) return "";
    if (/^https?:\/\//i.test(relPath)) return relPath;
    const base = MEDIA_ROOT + relPath.replace(/^\/+/, "");
    return base.indexOf("?") >= 0 ? base : base + "?v=3";
  }

  const state = {
    data: null,
    activeTab: "showcase",
    showcaseFilter: "ALL",
    showcaseSearch: "",
    showcaseLayout: "grid-2",
    seoFilter: "ALL",
    suiteFilter: "ALL",
    toolFilter: "ALL",
    auditSearch: "",
    auditDisp: "ALL",
    auditFolia: "ALL",
    auditLang: "ALL",
    auditSortKey: "readiness_score",
    auditSortDir: "desc",
    expandedAuditRows: new Set(),
    lightboxItems: [],
    lightboxIndex: 0,
    activeSvgText: "",
    toastTimer: null,
  };

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtNum(n) {
    if (n == null || Number.isNaN(Number(n))) return "-";
    return Number(n).toLocaleString("en-US");
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el.classList.add("hidden");
    }, 2200);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          showToast("Đã copy: " + label);
        },
        function () {
          fallbackCopy(text, label);
        }
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast("Đã copy: " + label);
    } catch (_err) {
      showToast("Không thể copy tự động");
    }
    document.body.removeChild(ta);
  }

  function initStaticMediaRefs() {
    document.querySelectorAll("[data-media-src]").forEach(function (el) {
      const rel = el.getAttribute("data-media-src");
      if (rel) el.setAttribute("src", mediaUrl(rel));
    });
    const footerMode = document.getElementById("footer-mode-label");
    if (footerMode) {
      footerMode.textContent = MEDIA_ROOT === ""
        ? "GitHub Pages Public Hub (omnisamp.github.io/omni-media)"
        : "Local Studio Portal (:8788) - Clean-Room Read-Only";
    }
  }

  function switchTab(tabId) {
    const valid = ["showcase", "seo-suite", "audit", "tools"];
    const next = valid.indexOf(tabId) >= 0 ? tabId : "showcase";
    state.activeTab = next;

    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      const isActive = btn.getAttribute("data-tab") === next;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    document.querySelectorAll(".tab-panel").forEach(function (panel) {
      panel.classList.toggle("active", panel.id === "tab-" + next);
    });

    if (window.location.hash !== "#" + next) {
      history.replaceState(null, "", "#" + next);
    }
  }

  function renderHeaderAndKpis() {
    const data = state.data;
    const k = data.kpis;
    const updatedEl = document.getElementById("header-updated");
    if (updatedEl) {
      updatedEl.textContent = data.meta.updated_utc;
    }

    const cards = [
      {
        label: "Plugin Build & Video Dài OpenScreen",
        value: k.built_and_recorded,
        pill: "5m23s - 8m42s",
        pillClass: "pill-green",
        sub: k.built_and_recorded_sub,
      },
      {
        label: "Dự Án Modrinth (JAR + Video + Bento)",
        value: k.modrinth_projects,
        pill: "11 PROJECTS",
        pillClass: "pill-blue",
        sub: k.modrinth_projects_sub,
      },
      {
        label: "File Media Công Khai GitHub Pages",
        value: k.public_media_files,
        pill: k.public_media_label,
        pillClass: "pill-green",
        sub: k.public_media_sub,
      },
      {
        label: "Logo Signature Không Dùng AI",
        value: fmtNum(k.signature_icons),
        pill: "Rule 6.2",
        pillClass: "pill-green",
        sub: k.signature_icons_sub,
      },
      {
        label: "Kiểm Toán OmniBundle.rar",
        value: fmtNum(k.audited_plugins),
        pill: fmtNum(k.total_loc) + " LOC",
        pillClass: "pill-neutral",
        sub: fmtNum(k.total_source_files) + " source files (" + k.folia_supported_count + " Folia, " + k.english_ready_count + " EN)",
      },
    ];

    const strip = document.getElementById("kpi-strip");
    strip.innerHTML = cards
      .map(function (c) {
        return (
          '<div class="kpi-card">' +
          '<div class="kpi-label">' + esc(c.label) + "</div>" +
          '<div class="kpi-value-row">' +
          '<span class="kpi-value">' + esc(c.value) + "</span>" +
          '<span class="pill ' + c.pillClass + ' mono">' + esc(c.pill) + "</span>" +
          "</div>" +
          '<div class="kpi-sub">' + esc(c.sub) + "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function findShowcase(slug) {
    return (state.data && state.data.showcases || []).find(function (s) {
      return s.slug === slug;
    }) || null;
  }

  /* TAB 1: 11 VIDEO SHOWCASE & YOUTUBE KIT */
  function renderShowcases() {
    const container = document.getElementById("showcase-grid");
    container.className = "showcase-grid " + state.showcaseLayout;

    const query = state.showcaseSearch.trim().toLowerCase();
    const list = state.data.showcases.filter(function (item) {
      if (state.showcaseFilter !== "ALL" && item.group !== state.showcaseFilter) {
        return false;
      }
      if (query) {
        const hay = [
          item.name,
          item.slug,
          item.seo_title,
          item.subtitle,
          item.tagline_vi,
          item.video.bgm_code,
          item.video.bgm_display,
          item.project_id,
          item.youtube_kit.tags_csv,
          item.merged_plugins.join(" "),
        ].join(" ").toLowerCase();
        if (hay.indexOf(query) === -1) return false;
      }
      return true;
    });

    if (!list.length) {
      container.innerHTML =
        '<div class="bento-card toolbar-card"><p class="section-subtitle">Không tìm thấy plugin phù hợp với bộ lọc hiện tại.</p></div>';
      return;
    }

    container.innerHTML = list
      .map(function (item) {
        const videoId = "video-" + item.slug;
        const mp4Src = (item.media_public && item.media_public.mp4) ? item.media_public.mp4 : mediaUrl(item.media_rel.mp4);
        const bento6in1Src = mediaUrl(item.media_rel.bento_6in1 || item.media_rel.bento_2x2);
        const bento2x2Src = mediaUrl(item.media_rel.bento_2x2);
        const bentoStripSrc = mediaUrl(item.media_rel.bento_strip);
        const webpSrc = mediaUrl(item.media_rel.webp);
        const iconPngSrc = mediaUrl(item.media_rel.icon_png);
        const durTotal = Math.round(item.video.duration_s || 0);
        const durLabel = Math.floor(durTotal / 60) + "m " + String(durTotal % 60).padStart(2, "0") + "s";

        const statusPill = item.modrinth_status === "LIVE"
          ? '<span class="pill pill-green mono">LIVE MODRINTH</span>'
          : '<span class="pill pill-blue mono">SUBMITTED MODRINTH</span>';

        const foliaPill = item.folia_ready
          ? '<span class="pill pill-blue mono">Folia Ready</span>'
          : '<span class="pill pill-neutral mono">Paper 1.21+</span>';

        const groupPill = item.group === "COMBINED_SUITE"
          ? '<span class="pill pill-neutral">Bộ Ghép (' + item.merged_plugins.length + ' modules)</span>'
          : item.group === "STANDALONE_FLAGSHIP"
            ? '<span class="pill pill-neutral">Flagship Độc Lập</span>'
            : '<span class="pill pill-green">Đã Xuất Bản</span>';

        const chaptersHtml = item.video.chapters
          .map(function (ch, idx) {
            const label = ch.feature_num === 0
              ? "Intro"
              : "0" + ch.feature_num + " - " + ch.title;
            return (
              '<button type="button" class="chapter-btn' + (idx === 0 ? " active" : "") + '" data-video-id="' + esc(videoId) + '" data-seek="' + esc(ch.start_s) + '" data-chapter-idx="' + idx + '" title="' + esc(ch.subtitle) + '">' +
              '<span class="chapter-time">' + esc(ch.timestamp_mmss) + "</span>" +
              "<span>" + esc(label) + "</span>" +
              "</button>"
            );
          })
          .join("");

        const tagsHtml = item.youtube_kit.tags
          .map(function (tag) {
            return '<span class="tag-chip">' + esc(tag) + "</span>";
          })
          .join("");

        return (
          '<article class="bento-card theater-card" id="card-' + esc(item.slug) + '">' +
          '<div class="theater-header">' +
          '<button type="button" class="icon-box" title="Xem SVG Vector Proof (Modrinth Rule 6.2)" data-svg-slug="' + esc(item.slug) + '">' +
          '<img src="' + esc(iconPngSrc) + '" alt="' + esc(item.name) + ' icon" class="pixel-art" loading="lazy">' +
          "</button>" +
          '<div class="theater-title-block">' +
          '<div class="theater-name-row">' +
          '<h3 class="theater-name">' + esc(item.name) + "</h3>" +
          '<span class="pill pill-neutral mono">' + esc(item.version) + "</span>" +
          statusPill +
          foliaPill +
          "</div>" +
          '<div class="theater-subtitle">' + esc(item.tagline_vi) + "</div>" +
          '<div class="theater-badges-row">' +
          groupPill +
          '<span class="pill pill-neutral mono">JAR: ' + esc(item.jar_size_label) + "</span>" +
          '<span class="pill pill-neutral mono">ID: ' + esc(item.project_id) + "</span>" +
          '<span class="pill pill-neutral mono">' + esc(item.mc_versions) + "</span>" +
          "</div>" +
          "</div>" +
          "</div>" +

          '<div class="video-stage">' +
          '<div class="video-shell">' +
          '<video id="' + esc(videoId) + '" controls playsinline preload="metadata" poster="' + esc(bento6in1Src) + '" data-slug="' + esc(item.slug) + '">' +
          '<source src="' + esc(mp4Src) + '" type="video/mp4">' +
          "Trình duyệt không hỗ trợ thẻ video HTML5." +
          "</video>" +
          "</div>" +

          '<div class="video-meta-bar">' +
          '<div class="video-meta-left">' +
          '<span class="pill pill-blue mono">BGM: ' + esc(item.video.bgm_code) + " - " + esc(item.youtube_kit.bgm_track) + "</span>" +
          '<span class="mono muted-sm">' + esc(item.video.width + "x" + item.video.height) + "@" + esc(Math.round(item.video.fps)) + "fps | " + esc(durLabel) + " | " + esc(item.video.size_mib.toFixed(1)) + " MiB</span>" +
          "</div>" +
          '<a class="btn-primary btn-sm" href="' + esc(mp4Src) + '" download="' + esc(item.slug + "_master_1080p.mp4") + '">Tải Bản Gốc Master 1080p (Đăng YouTube)</a>' +
          "</div>" +

          '<div class="chapter-bar" data-chapters-for="' + esc(videoId) + '">' +
          chaptersHtml +
          "</div>" +
          "</div>" +

          '<div class="media-strip-grid">' +
          '<button type="button" class="media-tile" data-lightbox-slug="' + esc(item.slug) + '" data-lightbox-index="0">' +
          '<div class="media-tile-thumb"><img src="' + esc(bento6in1Src) + '" alt="' + esc(item.name) + ' Bento 6-in-1" loading="lazy"></div>' +
          '<div class="media-tile-foot"><span class="media-tile-label">Bento 6-in-1 Overview</span><span class="media-tile-size">' + esc(item.video.bento_6in1_size || item.video.bento_2x2_size) + "</span></div>" +
          "</button>" +
          '<button type="button" class="media-tile" data-lightbox-slug="' + esc(item.slug) + '" data-lightbox-index="1">' +
          '<div class="media-tile-thumb"><img src="' + esc(bento2x2Src) + '" alt="' + esc(item.name) + ' Bento 2x2" loading="lazy"></div>' +
          '<div class="media-tile-foot"><span class="media-tile-label">Bento 4-in-1 (2x2)</span><span class="media-tile-size">' + esc(item.video.bento_2x2_size) + "</span></div>" +
          "</button>" +
          '<button type="button" class="media-tile" data-lightbox-slug="' + esc(item.slug) + '" data-lightbox-index="2">' +
          '<div class="media-tile-thumb"><img src="' + esc(bentoStripSrc) + '" alt="' + esc(item.name) + ' 3-Panel Strip" loading="lazy"></div>' +
          '<div class="media-tile-foot"><span class="media-tile-label">3-Panel Feature Strip</span><span class="media-tile-size">' + esc(item.video.bento_strip_size) + "</span></div>" +
          "</button>" +
          '<button type="button" class="media-tile" data-lightbox-slug="' + esc(item.slug) + '" data-lightbox-index="3">' +
          '<div class="media-tile-thumb"><img src="' + esc(webpSrc) + '" alt="' + esc(item.name) + ' Animated WebP" loading="lazy"></div>' +
          '<div class="media-tile-foot"><span class="media-tile-label">Animated WebP</span><span class="media-tile-size">' + esc(item.video.webp_size) + "</span></div>" +
          "</button>" +
          "</div>" +

          '<div class="theater-links-row">' +
          '<a class="btn-primary btn-sm" href="' + esc(item.modrinth_url) + '" target="_blank" rel="noopener noreferrer">Mở trên Modrinth</a>' +
          '<a class="btn-outline btn-sm" href="' + esc(item.media_public.mp4) + '" target="_blank" rel="noopener noreferrer">Link MP4 GitHub Pages</a>' +
          '<button type="button" class="btn-outline btn-sm" data-copy-embed="' + esc(item.slug) + '">Copy &lt;video width="100%"&gt;</button>' +
          '<button type="button" class="btn-subtle btn-sm" data-svg-slug="' + esc(item.slug) + '">Xem SVG Vector Proof</button>' +
          "</div>" +

          '<details class="yt-kit">' +
          "<summary>" +
          "<span>YouTube Upload Kit (Title, Description + 00:00 Chapters, Tags)</span>" +
          '<span class="pill pill-neutral mono">Mở rộng / Copy 1-click</span>' +
          "</summary>" +
          '<div class="yt-kit-body">' +
          '<div class="yt-field">' +
          '<div class="yt-field-head">' +
          '<span class="field-label">YouTube Title</span>' +
          '<button type="button" class="btn-outline btn-sm" data-copy-yt="title" data-slug="' + esc(item.slug) + '">Copy Title</button>' +
          "</div>" +
          '<div class="yt-value-box">' + esc(item.youtube_kit.title) + "</div>" +
          "</div>" +

          '<div class="yt-field">' +
          '<div class="yt-field-head">' +
          '<span class="field-label">YouTube Description + 00:00 Chapters</span>' +
          '<button type="button" class="btn-outline btn-sm" data-copy-yt="description" data-slug="' + esc(item.slug) + '">Copy Description</button>' +
          "</div>" +
          '<pre class="yt-desc-pre">' + esc(item.youtube_kit.description) + "</pre>" +
          "</div>" +

          '<div class="yt-field">' +
          '<div class="yt-field-head">' +
          '<span class="field-label">YouTube Tags (' + item.youtube_kit.tags.length + " tags)</span>" +
          '<div class="header-meta">' +
          '<a class="btn-subtle btn-sm" href="' + esc(bento6in1Src) + '" download="' + esc(item.slug + "_thumbnail_bento_6in1.png") + '">Tải Thumbnail 6-in-1</a>' +
          '<button type="button" class="btn-outline btn-sm" data-copy-yt="tags" data-slug="' + esc(item.slug) + '">Copy Tags (CSV)</button>' +
          "</div>" +
          "</div>" +
          '<div class="tag-cloud">' + tagsHtml + "</div>" +
          "</div>" +
          "</div>" +
          "</details>" +
          "</article>"
        );
      })
      .join("");

    bindVideoChapterSync();
  }

  function bindVideoChapterSync() {
    document.querySelectorAll("#showcase-grid video[data-slug]").forEach(function (videoEl) {
      if (videoEl.dataset.syncBound === "1") return;
      videoEl.dataset.syncBound = "1";
      const slug = videoEl.getAttribute("data-slug");
      const item = findShowcase(slug);
      if (!item) return;

      videoEl.addEventListener("timeupdate", function () {
        const now = videoEl.currentTime;
        const chapters = item.video.chapters;
        let activeIdx = 0;
        for (let i = 0; i < chapters.length; i++) {
          if (now + 0.15 >= chapters[i].start_s) {
            activeIdx = i;
          }
        }
        const bar = document.querySelector('[data-chapters-for="' + videoEl.id + '"]');
        if (!bar) return;
        bar.querySelectorAll(".chapter-btn").forEach(function (btn, idx) {
          btn.classList.toggle("active", idx === activeIdx);
        });
      });
    });
  }

  /* TAB 2: SEO MODRINTH & 9 NEW PLUGIN SUITES */
  function renderSeoTable() {
    const tbody = document.getElementById("seo-tbody");
    const rows = state.data.seo_benchmark.filter(function (r) {
      if (state.seoFilter === "TOP1") return r.is_top1;
      if (state.seoFilter === "IMPROVED") return r.improved;
      if (state.seoFilter === "OmniCraft") return r.target_plugin === "OmniCraft";
      if (state.seoFilter === "SLBossSpawner") return r.target_plugin === "SLBossSpawner";
      return true;
    });

    tbody.innerHTML = rows
      .map(function (r) {
        const beforeText = r.rank_before == null ? "Chưa xếp hạng" : "#" + r.rank_before;
        const afterBadge = r.rank_after === 1
          ? '<span class="pill pill-green mono">#1 TOP</span>'
          : r.rank_after != null && r.rank_after <= 5
            ? '<span class="pill pill-blue mono">#' + esc(r.rank_after) + "</span>"
            : '<span class="pill pill-neutral mono">#' + esc(r.rank_after) + "</span>";

        const deltaClass = r.improved ? "pill-green" : "pill-neutral";
        const targetClass = r.target_plugin === "OmniCraft" ? "pill-blue" : "pill-amber";

        return (
          "<tr>" +
          '<td class="mono"><strong>' + esc(r.query) + "</strong></td>" +
          '<td><span class="pill ' + targetClass + '">' + esc(r.target_plugin) + "</span></td>" +
          '<td class="num">' + esc(r.after_total == null ? "-" : fmtNum(r.after_total)) + "</td>" +
          '<td class="num muted-sm">' + esc(beforeText) + "</td>" +
          '<td class="num">' + afterBadge + "</td>" +
          '<td><span class="pill ' + deltaClass + ' mono">' + esc(r.delta) + "</span></td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function renderSuitesGrid() {
    const container = document.getElementById("suites-grid");
    const items = state.data.showcases.filter(function (item) {
      if (item.group === "LIVE") return false;
      if (state.suiteFilter !== "ALL" && item.group !== state.suiteFilter) return false;
      return true;
    });

    container.innerHTML = items
      .map(function (item) {
        const iconSrc = mediaUrl(item.media_rel.icon_png);
        const typePill = item.group === "COMBINED_SUITE"
          ? '<span class="pill pill-blue">Bộ Ghép Mới</span>'
          : '<span class="pill pill-amber">Flagship Độc Lập</span>';
        const foliaPill = item.folia_ready
          ? '<span class="pill pill-green mono">Folia Ready</span>'
          : '<span class="pill pill-neutral mono">Paper 1.21+</span>';

        const modulesHtml = item.merged_plugins.length
          ? '<div class="module-chips">' +
            item.merged_plugins.map(function (m) {
              return '<span class="tag-chip">' + esc(m) + "</span>";
            }).join("") +
            "</div>"
          : '<div class="muted-sm">Plugin độc lập trọn gói (không cần gộp thêm module)</div>';

        const cmdsHtml = item.commands
          .map(function (c) {
            return '<span class="tag-chip">' + esc(c) + "</span>";
          })
          .join("");

        return (
          '<article class="bento-card suite-card">' +
          '<div class="suite-head">' +
          '<button type="button" class="suite-icon-btn" title="Xem SVG Vector Proof" data-svg-slug="' + esc(item.slug) + '">' +
          '<img src="' + esc(iconSrc) + '" alt="' + esc(item.name) + '" class="pixel-art" loading="lazy">' +
          "</button>" +
          '<div class="theater-title-block">' +
          '<div class="theater-name-row">' +
          '<h3 class="tool-name">' + esc(item.name) + " " + esc(item.version) + "</h3>" +
          typePill +
          "</div>" +
          '<div class="theater-badges-row">' +
          '<span class="pill pill-amber mono">DRAFT: ' + esc(item.project_id) + "</span>" +
          foliaPill +
          "</div>" +
          "</div>" +
          "</div>" +

          '<div class="theater-subtitle">' + esc(item.tagline_vi) + "</div>" +

          '<div class="suite-meta-grid">' +
          '<div class="meta-kv"><span class="meta-k">Audit &amp; Build</span><span class="meta-v mono">' + esc(item.audit_badge) + "</span></div>" +
          '<div class="meta-kv"><span class="meta-k">Version ID / JAR Size</span><span class="meta-v mono">' + esc(item.version_id) + " (" + esc(item.jar_size_label) + ")</span></div>" +
          '<div class="meta-kv"><span class="meta-k">JAR Artifact Path</span><span class="meta-v mono">' + esc(item.jar_path) + "</span></div>" +
          '<div class="meta-kv"><span class="meta-k">Nhịp Submit Đề Xuất</span><span class="meta-v">' + esc(item.cadence_note) + "</span></div>" +
          "</div>" +

          '<div><div class="field-label" style="margin-bottom:5px;">' + (item.merged_plugins.length ? "Module Hợp Nhất (" + item.merged_plugins.length + ")" : "Kiến Trúc") + "</div>" + modulesHtml + "</div>" +

          '<div><div class="field-label" style="margin-bottom:5px;">Lệnh Chính</div><div class="module-chips">' + cmdsHtml + "</div></div>" +

          '<div class="suite-footer">' +
          '<a class="btn-primary btn-sm" href="' + esc(item.modrinth_url) + '" target="_blank" rel="noopener noreferrer">Mở Modrinth Draft</a>' +
          '<button type="button" class="btn-outline btn-sm" data-jump-video="' + esc(item.slug) + '">Xem Video &amp; YT Kit</button>' +
          "</div>" +
          "</article>"
        );
      })
      .join("");
  }

  /* TAB 3: AUDIT 31 PLUGINS */
  function getFilteredAuditPlugins() {
    const q = state.auditSearch.trim().toLowerCase();
    const list = state.data.audit_plugins.filter(function (p) {
      if (state.auditDisp !== "ALL" && p.recommended_disposition !== state.auditDisp) return false;
      if (state.auditFolia === "YES" && !p.folia_supported) return false;
      if (state.auditFolia === "NO" && p.folia_supported) return false;
      if (state.auditLang === "EN" && !p.english_ready) return false;
      if (state.auditLang === "VI" && p.english_ready) return false;
      if (q) {
        const hay = [
          p.name,
          p.dir_name,
          p.target_suite,
          p.commands.join(" "),
          p.summary_vi,
          p.summary_en,
          p.recommended_disposition,
        ].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    const key = state.auditSortKey;
    const dir = state.auditSortDir === "asc" ? 1 : -1;
    list.sort(function (a, b) {
      const av = a[key];
      const bv = b[key];
      if (typeof av === "number" && typeof bv === "number") {
        return (av - bv) * dir;
      }
      if (typeof av === "boolean" && typeof bv === "boolean") {
        return ((av ? 1 : 0) - (bv ? 1 : 0)) * dir;
      }
      return String(av || "").localeCompare(String(bv || "")) * dir;
    });

    return list;
  }

  function renderAuditTable() {
    const list = getFilteredAuditPlugins();
    const counter = document.getElementById("audit-counter");
    if (counter) {
      counter.textContent = list.length + " / " + state.data.audit_plugins.length + " plugins";
    }

    document.querySelectorAll("#audit-table thead th[data-sort]").forEach(function (th) {
      const key = th.getAttribute("data-sort");
      const ind = th.querySelector(".sort-ind");
      if (!ind) return;
      if (key === state.auditSortKey) {
        ind.textContent = state.auditSortDir === "asc" ? " [ASC]" : " [DESC]";
      } else {
        ind.textContent = "";
      }
    });

    const tbody = document.getElementById("audit-tbody");
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="9" class="muted-sm">Không có plugin nào khớp bộ lọc.</td></tr>';
      return;
    }

    tbody.innerHTML = list
      .map(function (p) {
        const isExpanded = state.expandedAuditRows.has(p.dir_name);
        const foliaPill = p.folia_supported
          ? '<span class="pill pill-green mono">YES</span>'
          : '<span class="pill pill-neutral mono">NO</span>';
        const enPill = p.english_ready
          ? '<span class="pill pill-green mono">EN OK</span>'
          : '<span class="pill pill-amber mono">' + (p.vi_src_files.length + p.vi_readme_files.length) + " VI</span>";
        const dispPillClass = p.recommended_disposition === "UPDATED_LIVE"
          ? "pill-green"
          : p.recommended_disposition === "STANDALONE_FLAGSHIP"
            ? "pill-blue"
            : "pill-neutral";
        const targetLabel = p.target_suite && p.target_suite !== "-"
          ? p.recommended_disposition + " -> " + p.target_suite
          : p.recommended_disposition;

        let html =
          '<tr class="audit-row" data-audit-plugin="' + esc(p.dir_name) + '">' +
          '<td><strong>' + esc(p.name) + '</strong> <span class="mono muted-sm">' + esc(p.version) + "</span></td>" +
          '<td class="num">' + esc(fmtNum(p.source_files)) + "</td>" +
          '<td class="num">' + esc(fmtNum(p.loc)) + "</td>" +
          '<td class="mono">' + esc(p.api_version) + "</td>" +
          "<td>" + foliaPill + "</td>" +
          "<td>" + enPill + "</td>" +
          '<td class="mono">' + esc(p.market_potential) + "</td>" +
          '<td class="num"><span class="score-bar-wrap"><span class="score-bar"><span class="score-fill" style="width:' + Math.min(100, Math.max(0, Number(p.readiness_score) || 0)) + '%"></span></span><span>' + esc(p.readiness_score) + "</span></span></td>" +
          '<td><span class="pill ' + dispPillClass + ' mono">' + esc(targetLabel) + "</span></td>" +
          "</tr>";

        if (isExpanded) {
          const viFiles = p.vi_src_files.concat(p.vi_readme_files);
          const viBlock = viFiles.length
            ? '<div class="meta-kv"><span class="meta-k">Tệp có vết tiếng Việt (Bản gốc Bundle)</span><span class="meta-v mono">' + esc(viFiles.join(", ")) + "</span></div>"
            : '<div class="meta-kv"><span class="meta-k">Tình trạng ngôn ngữ</span><span class="meta-v">100% English Ready</span></div>';

          html +=
            '<tr class="audit-detail-row"><td colspan="9">' +
            '<div class="audit-detail-grid">' +
            '<div class="meta-kv"><span class="meta-k">Tóm tắt (VI)</span><span class="meta-v">' + esc(p.summary_vi) + "</span></div>" +
            '<div class="meta-kv"><span class="meta-k">Architecture Summary (EN)</span><span class="meta-v">' + esc(p.summary_en) + "</span></div>" +
            '<div class="meta-kv"><span class="meta-k">Descriptor / Lệnh / Ngôn ngữ</span><span class="meta-v mono">' + esc(p.descriptor) + " | Cmds: " + esc(p.commands.join(", ") || "-") + " | Kotlin: " + p.kotlin_files + ", Java: " + p.java_files + "</span></div>" +
            '<div class="meta-kv"><span class="meta-k">Depend / Softdepend</span><span class="meta-v mono">Depend: ' + esc(p.depend.join(", ") || "None") + " | Soft: " + esc(p.softdepend.join(", ") || "None") + "</span></div>" +
            viBlock +
            "</div>" +
            "</td></tr>";
        }
        return html;
      })
      .join("");
  }

  /* TAB 4: ECOSYSTEM TOOLS, GITHUB PAGES CDN & ICONS WALL */
  function renderToolsAndCdn() {
    const toolsGrid = document.getElementById("tools-grid");
    const tools = state.data.tools.filter(function (t) {
      if (state.toolFilter === "ALL") return true;
      return t.type === state.toolFilter;
    });

    toolsGrid.innerHTML = tools
      .map(function (t) {
        const typeLabel = t.type === "git-repo"
          ? "Git Repo"
          : t.type === "cli-binary"
            ? "CLI Binary"
            : "OmniFactory Studio";
        const pillClass = t.type === "studio-script"
          ? "pill-green"
          : t.type === "cli-binary"
            ? "pill-blue"
            : "pill-neutral";

        const repoLink = t.repo_url
          ? '<a class="btn-outline btn-sm" href="' + esc(t.repo_url) + '" target="_blank" rel="noopener noreferrer">GitHub</a>'
          : '<span class="pill pill-green mono">Nội bộ Studio</span>';

        return (
          '<article class="bento-card tool-card">' +
          '<div class="tool-head">' +
          '<h3 class="tool-name mono">' + esc(t.name) + "</h3>" +
          '<span class="pill ' + pillClass + '">' + esc(typeLabel) + "</span>" +
          "</div>" +
          '<div class="theater-subtitle">' + esc(t.summary_vi) + "</div>" +
          '<div class="tool-path mono">' + esc(t.local_path) + "</div>" +
          '<div class="suite-footer">' +
          '<span class="mono muted-sm">' + esc(t.version) + (t.git_commit ? " | " + esc(t.git_commit) : "") + "</span>" +
          repoLink +
          "</div>" +
          "</article>"
        );
      })
      .join("");

    const cdn = state.data.cdn_inventory;
    const totalPill = document.getElementById("cdn-total-pill");
    if (totalPill) {
      totalPill.textContent = cdn.total_files + "/" + cdn.total_files + " HTTP 200 OK (" + cdn.total_label + ")";
    }

    const cdnBody = document.getElementById("cdn-tbody");
    cdnBody.innerHTML = cdn.plugins
      .map(function (p) {
        const a = p.assets;
        const stPill = p.status === "LIVE"
          ? '<span class="pill pill-green mono">LIVE</span>'
          : '<span class="pill pill-blue mono">SUBMITTED</span>';

        return (
          "<tr>" +
          '<td><strong>' + esc(p.name) + "</strong></td>" +
          "<td>" + stPill + "</td>" +
          '<td><a class="cdn-link-cell" href="' + esc(a.mp4.url) + '" target="_blank" rel="noopener noreferrer">MP4 (' + esc(a.mp4.size_label) + ")</a></td>" +
          '<td><a class="cdn-link-cell" href="' + esc(a.bento_2x2.url) + '" target="_blank" rel="noopener noreferrer">2x2 (' + esc(a.bento_2x2.size_label) + ")</a></td>" +
          '<td><a class="cdn-link-cell" href="' + esc(a.bento_strip.url) + '" target="_blank" rel="noopener noreferrer">Strip (' + esc(a.bento_strip.size_label) + ")</a></td>" +
          '<td><a class="cdn-link-cell" href="' + esc(a.webp.url) + '" target="_blank" rel="noopener noreferrer">WebP (' + esc(a.webp.size_label) + ")</a></td>" +
          '<td class="mono"><a href="' + esc(a.icon_png.url) + '" target="_blank" rel="noopener noreferrer">PNG</a> / <a href="' + esc(a.icon_svg.url) + '" target="_blank" rel="noopener noreferrer">SVG</a></td>' +
          '<td class="num">' + esc(p.total_label) + "</td>" +
          "</tr>"
        );
      })
      .join("");

    const iconsWall = document.getElementById("icons-wall-grid");
    iconsWall.innerHTML = state.data.showcases
      .map(function (item) {
        return (
          '<button type="button" class="icon-wall-tile" data-svg-slug="' + esc(item.slug) + '">' +
          '<img src="' + esc(mediaUrl(item.media_rel.icon_png)) + '" alt="' + esc(item.name) + '" class="pixel-art" loading="lazy">' +
          '<span class="icon-wall-name">' + esc(item.name) + "</span>" +
          '<span class="mono muted-sm">' + esc(fmtNum(item.video.icon_png_bytes)) + " B PNG | " + esc(fmtNum(item.video.icon_svg_bytes)) + " B SVG</span>" +
          "</button>"
        );
      })
      .join("");
  }

  /* LIGHTBOX MODAL */
  function openLightbox(slug, index) {
    const item = findShowcase(slug);
    if (!item) return;

    state.lightboxItems = [
      {
        title: item.name + " - Bento 6-in-1 Overview",
        caption: "Real in-game 6-panel full feature showcase (" + (item.video.bento_6in1_size || item.video.bento_2x2_size) + ")",
        src: mediaUrl(item.media_rel.bento_6in1 || item.media_rel.bento_2x2),
        cdnUrl: item.media_public.bento_6in1 || item.media_public.bento_2x2,
      },
      {
        title: item.name + " - Bento 4-in-1 (2x2)",
        caption: "Real in-game 4-panel GUI & gameplay overview (" + item.video.bento_2x2_size + ")",
        src: mediaUrl(item.media_rel.bento_2x2),
        cdnUrl: item.media_public.bento_2x2,
      },
      {
        title: item.name + " - 3-Panel Feature Strip",
        caption: "Side-by-side 3-panel live feature strip (" + item.video.bento_strip_size + ")",
        src: mediaUrl(item.media_rel.bento_strip),
        cdnUrl: item.media_public.bento_strip,
      },
      {
        title: item.name + " - Animated WebP Preview",
        caption: "Animated OpenScreen preview loop under 1.85 MB (" + item.video.webp_size + ")",
        src: mediaUrl(item.media_rel.webp),
        cdnUrl: item.media_public.webp,
      },
    ];
    state.lightboxIndex = Math.max(0, Math.min(state.lightboxItems.length - 1, index || 0));
    renderLightboxFrame();
    document.getElementById("lightbox-modal").classList.remove("hidden");
  }

  function renderLightboxFrame() {
    const entry = state.lightboxItems[state.lightboxIndex];
    if (!entry) return;
    document.getElementById("lightbox-title").textContent = entry.title;
    document.getElementById("lightbox-caption").textContent =
      entry.caption + " [" + (state.lightboxIndex + 1) + "/" + state.lightboxItems.length + "]";
    document.getElementById("lightbox-img").setAttribute("src", entry.src);
    document.getElementById("lightbox-cdn-link").setAttribute("href", entry.cdnUrl);
  }

  function closeLightbox() {
    document.getElementById("lightbox-modal").classList.add("hidden");
  }

  /* SVG VECTOR PROOF MODAL (MODRINTH RULE 6.2) */
  function openSvgModal(slug) {
    const item = findShowcase(slug);
    if (!item) return;

    const svgSrc = mediaUrl(item.media_rel.icon_svg);
    const pngSrc = mediaUrl(item.media_rel.icon_png);

    document.getElementById("svg-modal-title").textContent = item.name + " " + item.version + " - Signature Vector Proof";
    document.getElementById("svg-render-img").setAttribute("src", svgSrc);
    document.getElementById("svg-png-img").setAttribute("src", pngSrc);
    document.getElementById("svg-raw-link").setAttribute("href", svgSrc);
    document.getElementById("svg-file-meta").textContent = item.slug + ".svg (" + fmtNum(item.video.icon_svg_bytes) + " B)";
    document.getElementById("png-file-meta").textContent = item.slug + ".png (" + fmtNum(item.video.icon_png_bytes) + " B)";

    const pre = document.getElementById("svg-code-pre");
    pre.textContent = "Đang tải mã nguồn vector XML...";
    state.activeSvgText = "";
    document.getElementById("svg-modal").classList.remove("hidden");

    fetch(svgSrc)
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.text();
      })
      .then(function (xml) {
        state.activeSvgText = xml;
        pre.textContent = xml;
      })
      .catch(function (err) {
        pre.textContent = "Không thể tải mã nguồn SVG: " + err.message;
      });
  }

  function closeSvgModal() {
    document.getElementById("svg-modal").classList.add("hidden");
  }

  /* EVENT WIRING */
  function bindEvents() {
    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-tab"));
      });
    });

    // Tab 1 filters & layout switch
    document.querySelectorAll("[data-showcase-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.showcaseFilter = btn.getAttribute("data-showcase-filter");
        document.querySelectorAll("[data-showcase-filter]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderShowcases();
      });
    });

    document.querySelectorAll("[data-layout]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.showcaseLayout = btn.getAttribute("data-layout");
        document.querySelectorAll("[data-layout]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderShowcases();
      });
    });

    const showcaseSearch = document.getElementById("showcase-search");
    if (showcaseSearch) {
      showcaseSearch.addEventListener("input", function () {
        state.showcaseSearch = showcaseSearch.value;
        renderShowcases();
      });
    }

    // Tab 2 filters
    document.querySelectorAll("[data-seo-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.seoFilter = btn.getAttribute("data-seo-filter");
        document.querySelectorAll("[data-seo-filter]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderSeoTable();
      });
    });

    document.querySelectorAll("[data-suite-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.suiteFilter = btn.getAttribute("data-suite-filter");
        document.querySelectorAll("[data-suite-filter]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderSuitesGrid();
      });
    });

    // Tab 3 filters & sorting
    const auditSearch = document.getElementById("audit-search");
    if (auditSearch) {
      auditSearch.addEventListener("input", function () {
        state.auditSearch = auditSearch.value;
        renderAuditTable();
      });
    }

    document.querySelectorAll("[data-disp]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.auditDisp = btn.getAttribute("data-disp");
        document.querySelectorAll("[data-disp]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderAuditTable();
      });
    });

    document.querySelectorAll("[data-folia]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.auditFolia = btn.getAttribute("data-folia");
        document.querySelectorAll("[data-folia]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderAuditTable();
      });
    });

    document.querySelectorAll("[data-lang]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.auditLang = btn.getAttribute("data-lang");
        document.querySelectorAll("[data-lang]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderAuditTable();
      });
    });

    document.querySelectorAll("#audit-table thead th[data-sort]").forEach(function (th) {
      th.addEventListener("click", function () {
        const key = th.getAttribute("data-sort");
        if (state.auditSortKey === key) {
          state.auditSortDir = state.auditSortDir === "asc" ? "desc" : "asc";
        } else {
          state.auditSortKey = key;
          state.auditSortDir = key === "name" || key === "target_suite" ? "asc" : "desc";
        }
        renderAuditTable();
      });
    });

    // Tab 4 tool filters
    document.querySelectorAll("[data-tool-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.toolFilter = btn.getAttribute("data-tool-filter");
        document.querySelectorAll("[data-tool-filter]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        renderToolsAndCdn();
      });
    });

    // Global delegated clicks
    document.addEventListener("click", function (ev) {
      const target = ev.target;
      if (!(target instanceof Element)) return;

      const chapterBtn = target.closest(".chapter-btn[data-video-id]");
      if (chapterBtn) {
        const videoId = chapterBtn.getAttribute("data-video-id");
        const seek = Number(chapterBtn.getAttribute("data-seek")) || 0;
        const videoEl = document.getElementById(videoId);
        if (videoEl) {
          videoEl.currentTime = seek;
          videoEl.play().catch(function () {});
        }
        return;
      }

      const lbBtn = target.closest("[data-lightbox-slug]");
      if (lbBtn) {
        openLightbox(
          lbBtn.getAttribute("data-lightbox-slug"),
          Number(lbBtn.getAttribute("data-lightbox-index")) || 0
        );
        return;
      }

      const svgBtn = target.closest("[data-svg-slug]");
      if (svgBtn) {
        openSvgModal(svgBtn.getAttribute("data-svg-slug"));
        return;
      }

      const embedBtn = target.closest("[data-copy-embed]");
      if (embedBtn) {
        const item = findShowcase(embedBtn.getAttribute("data-copy-embed"));
        if (item) copyText(item.video.embed_html, item.name + " <video> embed HTML");
        return;
      }

      const ytBtn = target.closest("[data-copy-yt]");
      if (ytBtn) {
        const kind = ytBtn.getAttribute("data-copy-yt");
        const item = findShowcase(ytBtn.getAttribute("data-slug"));
        if (!item) return;
        if (kind === "title") copyText(item.youtube_kit.title, item.name + " YouTube Title");
        if (kind === "description") copyText(item.youtube_kit.description, item.name + " YouTube Description");
        if (kind === "tags") copyText(item.youtube_kit.tags_csv, item.name + " YouTube Tags");
        return;
      }

      const jumpBtn = target.closest("[data-jump-video]");
      if (jumpBtn) {
        const slug = jumpBtn.getAttribute("data-jump-video");
        state.showcaseFilter = "ALL";
        state.showcaseSearch = "";
        const searchEl = document.getElementById("showcase-search");
        if (searchEl) searchEl.value = "";
        document.querySelectorAll("[data-showcase-filter]").forEach(function (b) {
          b.classList.toggle("active", b.getAttribute("data-showcase-filter") === "ALL");
        });
        renderShowcases();
        switchTab("showcase");
        const card = document.getElementById("card-" + slug);
        if (card) {
          card.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }

      const auditRow = target.closest("tr.audit-row[data-audit-plugin]");
      if (auditRow) {
        const name = auditRow.getAttribute("data-audit-plugin");
        if (state.expandedAuditRows.has(name)) {
          state.expandedAuditRows.delete(name);
        } else {
          state.expandedAuditRows.add(name);
        }
        renderAuditTable();
      }
    });

    // Modal controls
    document.getElementById("lightbox-prev").addEventListener("click", function () {
      if (!state.lightboxItems.length) return;
      state.lightboxIndex = (state.lightboxIndex - 1 + state.lightboxItems.length) % state.lightboxItems.length;
      renderLightboxFrame();
    });
    document.getElementById("lightbox-next").addEventListener("click", function () {
      if (!state.lightboxItems.length) return;
      state.lightboxIndex = (state.lightboxIndex + 1) % state.lightboxItems.length;
      renderLightboxFrame();
    });
    document.getElementById("lightbox-close").addEventListener("click", closeLightbox);
    document.getElementById("lightbox-modal").addEventListener("click", function (ev) {
      if (ev.target === ev.currentTarget) closeLightbox();
    });

    document.getElementById("svg-modal-close").addEventListener("click", closeSvgModal);
    document.getElementById("svg-modal").addEventListener("click", function (ev) {
      if (ev.target === ev.currentTarget) closeSvgModal();
    });
    document.getElementById("svg-copy-btn").addEventListener("click", function () {
      if (state.activeSvgText) copyText(state.activeSvgText, "SVG Vector XML");
    });

    document.addEventListener("keydown", function (ev) {
      const lbOpen = !document.getElementById("lightbox-modal").classList.contains("hidden");
      const svgOpen = !document.getElementById("svg-modal").classList.contains("hidden");
      if (ev.key === "Escape") {
        if (lbOpen) closeLightbox();
        if (svgOpen) closeSvgModal();
      } else if (lbOpen && ev.key === "ArrowLeft") {
        state.lightboxIndex = (state.lightboxIndex - 1 + state.lightboxItems.length) % state.lightboxItems.length;
        renderLightboxFrame();
      } else if (lbOpen && ev.key === "ArrowRight") {
        state.lightboxIndex = (state.lightboxIndex + 1) % state.lightboxItems.length;
        renderLightboxFrame();
      }
    });
  }

  function bootstrap() {
    initStaticMediaRefs();
    bindEvents();

    const hashTab = (window.location.hash || "").replace(/^#/, "");
    if (["showcase", "seo-suite", "audit", "tools"].indexOf(hashTab) >= 0) {
      switchTab(hashTab);
    }

    fetch("data/portal_data.json", { cache: "no-cache" })
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.json();
      })
      .then(function (json) {
        state.data = json;
        renderHeaderAndKpis();
        renderShowcases();
        renderSeoTable();
        renderSuitesGrid();
        renderAuditTable();
        renderToolsAndCdn();
      })
      .catch(function (err) {
        const banner = document.getElementById("load-error");
        if (banner) {
          banner.textContent = "Lỗi tải dữ liệu portal_data.json: " + err.message;
          banner.classList.remove("hidden");
        }
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();
