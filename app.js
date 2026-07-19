// ============================================================
// app.js - Rotaract District 3206 Event Report System
// Logo: width=297px (3.09"), height=60px (0.63") at 96dpi
// Browser-compatible: Packer.toBlob() not toBuffer()
// ============================================================

(function () {
  "use strict";

  // ============================================================
  // CONFIG
  // ============================================================
  var CONFIG = {
    SUPABASE_URL: "https://ryzngiauqxosdjopherr.supabase.co",
    SUPABASE_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ5em5naWF1cXhvc2Rqb3BoZXJyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQzNjM5NjgsImV4cCI6MjA5OTkzOTk2OH0.RxBUNsogwx2HB81_smGZGc-SR6A0ENkmKQ_LWQ3lUjo",
    LOGO_URL: "https://res.cloudinary.com/eeui4hil/image/upload/v1784396567/LOGO_SET_-_PRIMARY_COLOR_b1bib7.png",
    // Logo dimensions: exactly 3.09" wide x 0.63" tall at 96 dpi
    // 3.09 x 96 = 296.64 → 297 px wide
    // 0.63 x 96 =  60.48 →  60 px tall
    LOGO_PX_W: 297,
    LOGO_PX_H: 60,
    ORG_NAME:      "ROTARACT DISTRICT ORGANISATION",
    DISTRICT_NAME: "ROTARY INTERNATIONAL DISTRICT 3206",
    REGION:        "(COIMBATORE | PALAKKAD)",
    // A4 page geometry in twips (1 inch = 1440 twips)
    PAGE_W:  12240,   // 8.5"
    PAGE_H:  15840,   // 11"
    MARGIN:   1080,   // 0.75" margins for content pages
    BODY_W:  10080,   // PAGE_W - 2 * MARGIN = 10080 twips
    // Font sizes in half-points (1 pt = 2 half-points)
    ORG_SIZE:      36,   // 18 pt
    DISTRICT_SIZE: 24,   // 12 pt
    REGION_SIZE:   20,   // 10 pt
    BODY_SIZE:     20,   // 10 pt
    TBL_HDR_SIZE:  18,   //  9 pt
    TBL_ROW_SIZE:  18,   //  9 pt
    SECTION_SIZE:  24,   // 12 pt
    COVER_TITLE:   52,   // 26 pt
    COVER_BADGE:   32,   // 16 pt
    FOOTER_SIZE:   16,   //  8 pt
  };

  CONFIG.REST_URL      = CONFIG.SUPABASE_URL + "/rest/v1";
  CONFIG.FUNCTIONS_URL = CONFIG.SUPABASE_URL + "/functions/v1";
  CONFIG.STORAGE_URL   = CONFIG.SUPABASE_URL + "/storage/v1";
  CONFIG.HEADERS = {
    apikey:        CONFIG.SUPABASE_KEY,
    Authorization: "Bearer " + CONFIG.SUPABASE_KEY,
    "Content-Type": "application/json",
    Prefer:        "return=representation",
  };

  // ============================================================
  // COLOURS (no leading #)
  // ============================================================
  var C = {
    ROYAL:   "1A3A8C",
    ROYAL_D: "0D2463",
    ROYAL_M: "1E4DB7",
    ROYAL_L: "2563EB",
    B50:     "EFF6FF",
    B100:    "DBEAFE",
    B200:    "BFDBFE",
    B300:    "93C5FD",
    GOLD:    "D4AF37",
    GOLD_L:  "F0D060",
    WHITE:   "FFFFFF",
    DARK:    "1F2937",
    GRAY:    "4B5563",
    LGRAY:   "6B7280",
    GREEN:   "16A34A",
    GREEN_L: "DCFCE7",
  };

  var MONTHS = [
    "January","February","March","April","May","June",
    "July","August","September","October","November","December"
  ];

  // ============================================================
  // SUPABASE REST CLIENT
  // ============================================================
  var SB = {
    _req: async function (method, path, body) {
      var opts = { method: method, headers: Object.assign({}, CONFIG.HEADERS) };
      if (body) opts.body = JSON.stringify(body);
      if (method === "DELETE") opts.headers["Prefer"] = "return=minimal";
      var res = await fetch(CONFIG.REST_URL + path, opts);
      if (!res.ok) {
        var e = await res.json().catch(function () { return {}; });
        throw new Error(e.message || e.details || method + " failed: " + res.status);
      }
      if (method === "DELETE") return true;
      return res.json();
    },
    get:   function (t, q)     { return this._req("GET",    "/" + t + (q ? "?" + q : "")); },
    post:  function (t, d)     { return this._req("POST",   "/" + t, d); },
    patch: function (t, id, d) { return this._req("PATCH",  "/" + t + "?id=eq." + id, d); },
    del:   function (t, id)    { return this._req("DELETE", "/" + t + "?id=eq." + id); },
    rpc: async function (fn, params) {
      var res = await fetch(CONFIG.REST_URL + "/rpc/" + fn, {
        method: "POST",
        headers: CONFIG.HEADERS,
        body: JSON.stringify(params || {}),
      });
      if (!res.ok) {
        var e = await res.json().catch(function () { return {}; });
        throw new Error(e.message || e.details || "RPC " + fn + " failed: " + res.status);
      }
      return res.json();
    },
    upload: async function (bucket, path, file) {
      var res = await fetch(CONFIG.STORAGE_URL + "/object/" + bucket + "/" + path, {
        method: "POST",
        headers: {
          apikey:        CONFIG.SUPABASE_KEY,
          Authorization: "Bearer " + CONFIG.SUPABASE_KEY,
          "Content-Type": file.type,
          "x-upsert": "true",
        },
        body: file,
      });
      if (!res.ok) throw new Error("Upload failed: " + res.status);
      return CONFIG.STORAGE_URL + "/object/public/" + bucket + "/" + path;
    },
  };

  // ============================================================
  // UTILITIES
  // ============================================================
  var Utils = {
    esc: function (s) {
      if (!s) return "";
      return String(s).replace(/[&<>"']/g, function (c) {
        return { "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c];
      });
    },
    fmtDate: function (d) {
      if (!d) return "-";
      return new Date(d + "T00:00:00").toLocaleDateString("en-IN", {
        day: "2-digit", month: "long", year: "numeric",
      });
    },
    fmtDateShort: function (d) {
      if (!d) return "-";
      return new Date(d + "T00:00:00").toLocaleDateString("en-IN", {
        day: "2-digit", month: "short", year: "numeric",
      });
    },
    fmtTime: function (t) {
      if (!t) return "";
      var p = t.split(":");
      var h = parseInt(p[0]);
      var m = p[1];
      var ap = h >= 12 ? "PM" : "AM";
      if (h > 12) h -= 12;
      if (h === 0) h = 12;
      return h.toString().padStart(2, "0") + ":" + m + " " + ap;
    },
    fmtCur: function (n) {
      return "Rs. " + parseFloat(n || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    },
    sanitize: function (s) {
      return s.replace(/[^a-zA-Z0-9\s]/g, "").replace(/\s+/g, "_").toLowerCase();
    },
    monthName: function (m) {
      return MONTHS[(m - 1)] || "";
    },
    getIdFromUrl: function () {
      return new URLSearchParams(window.location.search).get("id");
    },
  };

  // ============================================================
  // UI HELPERS
  // ============================================================
  var UI = {
    spin: function (text) {
      var ids = ["spinnerOverlay", "spOv", "sp"];
      ids.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) { el.classList.add("active"); el.classList.add("on"); }
      });
      var txtIds = ["spinnerText", "spTxt", "spT"];
      txtIds.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.textContent = text || "Loading...";
      });
    },
    unspin: function () {
      var ids = ["spinnerOverlay", "spOv", "sp"];
      ids.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) { el.classList.remove("active"); el.classList.remove("on"); }
      });
    },
    toast: function (type, title, msg, dur) {
      dur = dur || 4500;
      var iconMap    = { ok:"fa-check", s:"fa-check", success:"fa-check", err:"fa-times", e:"fa-times", error:"fa-times", warn:"fa-exclamation", w:"fa-exclamation", warning:"fa-exclamation" };
      var classMap   = { ok:"t-ok", s:"t-ok", success:"t-ok", err:"t-err", e:"t-err", error:"t-err", warn:"t-w", w:"t-w", warning:"t-w" };
      var ico = iconMap[type]  || "fa-info";
      var cls = classMap[type] || "t-ok";
      var container = document.getElementById("toastContainer") ||
                      document.getElementById("toastBox") ||
                      document.getElementById("tBox");
      if (!container) { console.log(type + ": " + title + " - " + msg); return; }
      var t = document.createElement("div");
      t.className = "toast " + cls;
      t.innerHTML =
        '<div class="toast-icon t-i"><i class="fas ' + ico + '"></i></div>' +
        '<div class="toast-text t-t"><strong>' + Utils.esc(title) + "</strong><span>" + Utils.esc(msg) + "</span></div>" +
        '<button class="toast-close-btn t-x" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>';
      container.appendChild(t);
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { t.classList.add("show"); });
      });
      setTimeout(function () {
        t.classList.remove("show");
        setTimeout(function () { if (t.parentElement) t.remove(); }, 400);
      }, dur);
    },
  };

  // ============================================================
  // EXCEL PARSER
  // ============================================================
  var XL = {
    read: function (file, callback) {
      if (typeof XLSX === "undefined") {
        callback(new Error("XLSX library not loaded. Include xlsx.full.min.js"));
        return;
      }
      var r = new FileReader();
      r.onload = function (e) {
        try {
          var wb   = XLSX.read(e.target.result, { type: "binary" });
          var ws   = wb.Sheets[wb.SheetNames[0]];
          var data = XLSX.utils.sheet_to_json(ws, { defval: "" });
          callback(null, data);
        } catch (ex) { callback(ex); }
      };
      r.onerror = function () { callback(new Error("File read failed")); };
      r.readAsBinaryString(file);
    },
    agenda: function (rows) {
      return rows.map(function (r, i) {
        return {
          sno:         parseInt(r["S.No"] || r["sno"] || r["Sno"] || r["s.no"] || (i + 1)),
          time_slot:   String(r["Time"] || r["time"] || r["Time Slot"] || r["time_slot"] || ""),
          agenda_item: String(r["Agenda"] || r["agenda"] || r["Event Agenda"] || r["agenda_item"] || r["Description"] || ""),
        };
      }).filter(function (a) { return a.agenda_item; });
    },
    finance: function (rows) {
      return rows.map(function (r, i) {
        return {
          sno:        parseInt(r["S.No"] || r["sno"] || r["Sno"] || (i + 1)),
          particular: String(r["Particular"] || r["particular"] || r["Particulars"] || r["Description"] || ""),
          amount_rs:  parseFloat(r["Amount"] || r["amount"] || r["Amount (in Rs.)"] || r["amount_rs"] || 0),
        };
      }).filter(function (f) { return f.particular; });
    },
    sponsor: function (rows) {
      return rows.map(function (r, i) {
        return {
          sno:           parseInt(r["S.No"] || r["sno"] || (i + 1)),
          sponsor_name:  String(r["Sponsor Name"] || r["sponsor_name"] || r["Name"] || ""),
          sponsor_amount: parseFloat(r["Sponsor Amount"] || r["sponsor_amount"] || r["Amount"] || 0),
          sponsor_type:  "cash",
        };
      }).filter(function (s) { return s.sponsor_name; });
    },
    participants: function (rows) {
      return rows.map(function (r, i) {
        return {
          sno:              parseInt(r["S.No"] || r["sno"] || (i + 1)),
          participant_name: String(r["Name"] || r["name"] || r["Participant Name"] || ""),
          club_name:        String(r["Club"] || r["club"] || r["Club Name"] || ""),
          portfolio:        String(r["Portfolio"] || r["portfolio"] || r["Role"] || ""),
        };
      }).filter(function (p) { return p.participant_name; });
    },
  };

  // ============================================================
  // DOCX HELPERS — shared between single and monthly generators
  // ============================================================
  var DH = {

    // Load docx library from CDN if not present
    loadLib: function () {
      return new Promise(function (resolve, reject) {
        if (typeof docx !== "undefined") { resolve(); return; }
        var s = document.createElement("script");
        s.src = "https://unpkg.com/docx@8.5.0/build/index.umd.js";
        s.onload = resolve;
        s.onerror = function () { reject(new Error("Failed to load docx@8.5.0")); };
        document.head.appendChild(s);
      });
    },

    // CRITICAL: toBlob() for browser — toBuffer() is Node.js only
    pack: async function (doc) {
      return await docx.Packer.toBlob(doc);
    },

    // Fetch image bytes
    fetchImg: async function (url) {
      try {
        var res = await fetch(url, {
          headers: { Accept: "image/*" },
          signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) return null;
        return new Uint8Array(await res.arrayBuffer());
      } catch { return null; }
    },

    // Download blob
    dlBlob: function (blob, filename) {
      var url = URL.createObjectURL(blob);
      var a   = document.createElement("a");
      a.href = url; a.download = filename; a.style.display = "none";
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 300);
    },

    // ── BORDER HELPERS ──
    thickB: function (color) {
      return { style: docx.BorderStyle.SINGLE, size: 24, color: color || C.ROYAL };
    },
    thinB: function (color) {
      return { style: docx.BorderStyle.SINGLE, size: 4,  color: color || C.B300  };
    },
    cellBdr: function (color) {
      var b = DH.thinB(color);
      return { top: b, bottom: b, left: b, right: b };
    },
    noBdr: function () {
      var b = { style: docx.BorderStyle.NONE, size: 0, color: C.WHITE };
      return { top: b, bottom: b, left: b, right: b };
    },

    // Page borders: thick 24pt royal blue all 4 sides on every page
    pageBorders: function () {
      var b = DH.thickB(C.ROYAL);
      return {
        pageBorderTop:    b,
        pageBorderBottom: b,
        pageBorderLeft:   b,
        pageBorderRight:  b,
        offsetFrom: "page",
        display:    "allPages",
      };
    },

    // Section properties for A4 with thick blue page borders
    secProps: function (type) {
      return {
        page: {
          size:    { width: CONFIG.PAGE_W, height: CONFIG.PAGE_H },
          margin:  { top: CONFIG.MARGIN, right: CONFIG.MARGIN, bottom: CONFIG.MARGIN, left: CONFIG.MARGIN },
          borders: DH.pageBorders(),
        },
        ...(type ? { type: type } : {}),
      };
    },

    // ── TEXT RUN ──
    R: function (text, o) {
      o = o || {};
      return new docx.TextRun({
        text:    text,
        font:    "Calibri",
        size:    o.size   !== undefined ? o.size   : CONFIG.BODY_SIZE,
        bold:    o.bold   !== undefined ? o.bold   : false,
        color:   o.color  || C.DARK,
        italics: o.italic || false,
        underline: o.underline
          ? { type: docx.UnderlineType.SINGLE, color: o.color || C.ROYAL }
          : undefined,
      });
    },

    // Centred paragraph
    cPara: function (children, spacing) {
      return new docx.Paragraph({
        alignment: docx.AlignmentType.CENTER,
        spacing:   spacing || { before: 0, after: 0 },
        children:  children,
      });
    },

    // Empty spacer paragraph
    spacer: function (before, after) {
      return new docx.Paragraph({ spacing: { before: before || 0, after: after || 0 }, children: [] });
    },

    // Section heading bar — full-width royal blue
    sectionBar: function (title, subtitle) {
      var out = [
        new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing:   { before: 200, after: 0 },
          shading:   { type: docx.ShadingType.SOLID, color: C.ROYAL },
          children:  [DH.R(title.toUpperCase(), { size: CONFIG.SECTION_SIZE, bold: true, color: C.WHITE })],
        }),
      ];
      if (subtitle) {
        out.push(new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing:   { before: 0, after: 0 },
          shading:   { type: docx.ShadingType.SOLID, color: C.ROYAL_M },
          children:  [DH.R(subtitle, { size: 18, italic: true, color: C.WHITE })],
        }));
      }
      out.push(new docx.Paragraph({
        spacing: { before: 0, after: 160 },
        shading: { type: docx.ShadingType.SOLID, color: C.ROYAL },
        children: [DH.R(" ", { size: 4 })],
      }));
      return out;
    },

    // Sub-heading
    subHeading: function (text) {
      return new docx.Paragraph({
        spacing:  { before: 200, after: 80 },
        children: [DH.R(text, { size: CONFIG.BODY_SIZE, bold: true, color: C.ROYAL, underline: true })],
      });
    },

    // Bullet point
    bulletItem: function (text) {
      return new docx.Paragraph({
        spacing: { before: 40, after: 40 },
        indent:  { left: 360, hanging: 240 },
        children: [
          DH.R("\u2022  ", { size: CONFIG.BODY_SIZE, bold: true, color: C.ROYAL }),
          DH.R(text,       { size: CONFIG.BODY_SIZE }),
        ],
      });
    },

    // ── TABLE CELL HELPERS ──
    // All tables use BODY_W = 10080 twips (fixed layout)

    hdrCell: function (text, width) {
      return new docx.TableCell({
        shading:       { type: docx.ShadingType.SOLID, color: C.ROYAL },
        width:         { size: width, type: docx.WidthType.DXA },
        verticalAlign: docx.VerticalAlign.CENTER,
        borders: {
          top:    DH.thinB(C.WHITE),
          bottom: DH.thinB(C.WHITE),
          left:   DH.thinB(C.WHITE),
          right:  DH.thinB(C.WHITE),
        },
        margins: { top: 80, bottom: 80, left: 120, right: 120 },
        children: [DH.cPara([DH.R(text, { size: CONFIG.TBL_HDR_SIZE, bold: true, color: C.WHITE })])],
      });
    },

    dataCell: function (text, width, rowIdx, align, bold) {
      var bg = rowIdx % 2 === 0 ? C.B50 : C.WHITE;
      return new docx.TableCell({
        shading:       { type: docx.ShadingType.SOLID, color: bg },
        width:         { size: width, type: docx.WidthType.DXA },
        verticalAlign: docx.VerticalAlign.CENTER,
        borders:       DH.cellBdr(C.B300),
        margins:       { top: 60, bottom: 60, left: 120, right: 120 },
        children: [new docx.Paragraph({
          alignment: align || docx.AlignmentType.LEFT,
          children:  [DH.R(text || "-", { size: CONFIG.TBL_ROW_SIZE, bold: bold || false, color: C.DARK })],
        })],
      });
    },

    // Info table: label (blue bg) | value (light bg)
    infoCell: function (text, width, isLabel, rowIdx) {
      var bg = isLabel
        ? (rowIdx % 2 === 0 ? C.ROYAL   : C.ROYAL_M)
        : (rowIdx % 2 === 0 ? C.B100    : C.WHITE);
      var tc = isLabel ? C.WHITE : C.DARK;
      return new docx.TableCell({
        shading:       { type: docx.ShadingType.SOLID, color: bg },
        width:         { size: width, type: docx.WidthType.DXA },
        verticalAlign: docx.VerticalAlign.CENTER,
        borders:       DH.cellBdr(isLabel ? C.WHITE : C.B300),
        margins:       { top: 80, bottom: 80, left: 120, right: 120 },
        children: [new docx.Paragraph({
          children: [DH.R(text || "-", { size: CONFIG.TBL_ROW_SIZE, bold: isLabel, color: tc })],
        })],
      });
    },

    // Gold total row
    totalRow: function (label, amount, colSpan) {
      return new docx.TableRow({
        children: [
          new docx.TableCell({
            columnSpan: colSpan - 1,
            shading:    { type: docx.ShadingType.SOLID, color: C.ROYAL_D },
            borders:    DH.cellBdr(C.ROYAL),
            margins:    { top: 100, bottom: 100, left: 120, right: 120 },
            children:   [new docx.Paragraph({
              alignment: docx.AlignmentType.RIGHT,
              children:  [DH.R(label, { size: CONFIG.BODY_SIZE, bold: true, color: C.WHITE })],
            })],
          }),
          new docx.TableCell({
            shading:  { type: docx.ShadingType.SOLID, color: C.GOLD },
            borders:  DH.cellBdr(C.ROYAL),
            margins:  { top: 100, bottom: 100, left: 120, right: 120 },
            children: [new docx.Paragraph({
              alignment: docx.AlignmentType.RIGHT,
              children:  [DH.R(Utils.fmtCur(amount), { size: CONFIG.BODY_SIZE, bold: true, color: C.ROYAL_D })],
            })],
          }),
        ],
      });
    },

    // Fixed-width table at BODY_W
    fixedTable: function (rows) {
      return new docx.Table({
        layout: docx.TableLayoutType.FIXED,
        width:  { size: CONFIG.BODY_W, type: docx.WidthType.DXA },
        rows:   rows,
      });
    },

    // Wrap table with spacers
    wrapTable: function (tbl) {
      return [DH.spacer(80), tbl, DH.spacer(80)];
    },

    // ── LOGO PARAGRAPH ──
    // Width: 297px (3.09"), Height: 60px (0.63") — exact as requested
    logoPara: function (imgData, borderBottom) {
      var children = imgData
        ? [new docx.ImageRun({
            data:           imgData,
            transformation: { width: CONFIG.LOGO_PX_W, height: CONFIG.LOGO_PX_H },
            type:           "png",
          })]
        : [DH.R(CONFIG.ORG_NAME + " | " + CONFIG.DISTRICT_NAME, {
            size: 18, bold: true, color: C.WHITE,
          })];
      return new docx.Paragraph({
        alignment: docx.AlignmentType.CENTER,
        spacing:   { before: 0, after: 0 },
        shading:   imgData ? undefined : { type: docx.ShadingType.SOLID, color: C.ROYAL },
        border:    borderBottom
          ? { bottom: { style: docx.BorderStyle.THICK, size: 12, color: C.ROYAL } }
          : undefined,
        children:  children,
      });
    },

    // ── ORG NAME BLOCK ──
    // 18pt / 12pt / 10pt matching preview.html exactly
    orgBlock: function (withBorder) {
      return [
        new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing:   { before: 60, after: 0 },
          children:  [DH.R(CONFIG.ORG_NAME,      { size: CONFIG.ORG_SIZE,      bold: true, color: C.ROYAL_D })],
        }),
        new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing:   { before: 0, after: 0 },
          children:  [DH.R(CONFIG.DISTRICT_NAME, { size: CONFIG.DISTRICT_SIZE, bold: true, color: C.ROYAL_M })],
        }),
        new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing:   { before: 0, after: 80 },
          border:    withBorder
            ? { bottom: { style: docx.BorderStyle.THICK, size: 12, color: C.ROYAL } }
            : undefined,
          children:  [DH.R(CONFIG.REGION, { size: CONFIG.REGION_SIZE, italic: true, color: C.ROYAL_M })],
        }),
      ];
    },

    // ── PAGE HEADER (logo + org names, appears on every content page) ──
    makeHeader: function (imgData) {
      var children = [DH.logoPara(imgData, false)].concat(DH.orgBlock(true));
      return new docx.Header({ children: children });
    },

    // ── PAGE FOOTER ──
    makeFooter: function (label) {
      return new docx.Footer({
        children: [new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing:   { before: 60 },
          border:    { top: { style: docx.BorderStyle.SINGLE, size: 6, color: C.ROYAL } },
          children:  [
            DH.R(label + "  |  District 3206  |  Page ", { size: CONFIG.FOOTER_SIZE, color: C.GRAY }),
            new docx.TextRun({ children: [docx.PageNumber.CURRENT], font: "Calibri", size: CONFIG.FOOTER_SIZE, bold: true, color: C.ROYAL }),
            DH.R(" of ", { size: CONFIG.FOOTER_SIZE, color: C.GRAY }),
            new docx.TextRun({ children: [docx.PageNumber.TOTAL_PAGES], font: "Calibri", size: CONFIG.FOOTER_SIZE, bold: true, color: C.ROYAL }),
          ],
        })],
      });
    },

    // ── AGENDA SECTION ──
    // 3 columns only: S.No | Time | Event Agenda (NO Speaker column)
    buildAgenda: function (title, subtitle, items) {
      if (!items || !items.length) return [];
      var SNO  = 800;
      var TIME = 2200;
      var AGN  = CONFIG.BODY_W - SNO - TIME;
      var rows = [
        new docx.TableRow({
          tableHeader: true,
          children: [
            DH.hdrCell("S.No", SNO),
            DH.hdrCell("Time", TIME),
            DH.hdrCell("Event Agenda", AGN),
          ],
        }),
      ];
      items.forEach(function (item, i) {
        rows.push(new docx.TableRow({ children: [
          DH.dataCell(String(item.sno),         SNO,  i, docx.AlignmentType.CENTER),
          DH.dataCell(item.time_slot  || "-",   TIME, i, docx.AlignmentType.CENTER),
          DH.dataCell(item.agenda_item || "-",  AGN,  i, docx.AlignmentType.LEFT),
        ]}));
      });
      return DH.sectionBar("AGENDA - " + title, subtitle).concat(DH.wrapTable(DH.fixedTable(rows)));
    },

    // ── INCOME SECTION ──
    buildIncome: function (fin) {
      if (!fin || !fin.items || !fin.items.length) return [];
      var SNO  = 800;
      var AMT  = 2400;
      var PART = CONFIG.BODY_W - SNO - AMT;
      var rows = [
        new docx.TableRow({ tableHeader: true, children: [
          DH.hdrCell("S.No", SNO),
          DH.hdrCell("Particular", PART),
          DH.hdrCell("Amount (in Rs.)", AMT),
        ]}),
      ];
      fin.items.forEach(function (it, i) {
        rows.push(new docx.TableRow({ children: [
          DH.dataCell(String(it.sno),         SNO,  i, docx.AlignmentType.CENTER),
          DH.dataCell(it.particular || "-",   PART, i, docx.AlignmentType.LEFT),
          DH.dataCell(Utils.fmtCur(it.amount_rs), AMT, i, docx.AlignmentType.RIGHT),
        ]}));
      });
      rows.push(DH.totalRow("TOTAL INCOME", fin.total, 3));
      return DH.sectionBar("INCOME DETAILS", "Financial Statement - Income")
               .concat(DH.wrapTable(DH.fixedTable(rows)));
    },

    // ── EXPENDITURE + NET BALANCE SECTION ──
    buildExpenditure: function (expFin, incFin) {
      if (!expFin || !expFin.items || !expFin.items.length) return [];
      var SNO  = 800;
      var AMT  = 2400;
      var PART = CONFIG.BODY_W - SNO - AMT;
      var HALF = Math.floor(CONFIG.BODY_W / 2);
      var net  = (incFin ? incFin.total : 0) - (expFin ? expFin.total : 0);
      var rows = [
        new docx.TableRow({ tableHeader: true, children: [
          DH.hdrCell("S.No", SNO),
          DH.hdrCell("Particular", PART),
          DH.hdrCell("Amount (in Rs.)", AMT),
        ]}),
      ];
      expFin.items.forEach(function (it, i) {
        rows.push(new docx.TableRow({ children: [
          DH.dataCell(String(it.sno),            SNO,  i, docx.AlignmentType.CENTER),
          DH.dataCell(it.particular || "-",      PART, i, docx.AlignmentType.LEFT),
          DH.dataCell(Utils.fmtCur(it.amount_rs), AMT, i, docx.AlignmentType.RIGHT),
        ]}));
      });
      rows.push(DH.totalRow("TOTAL EXPENDITURE", expFin.total, 3));

      // Financial summary box
      var goldBdr = {
        top:    DH.thickB(C.GOLD),
        bottom: DH.thickB(C.GOLD),
        left:   DH.thickB(C.GOLD),
        right:  DH.thickB(C.GOLD),
      };
      function fCell(text, bg, tc, align, bold) {
        return new docx.TableCell({
          shading:  { type: docx.ShadingType.SOLID, color: bg },
          width:    { size: HALF, type: docx.WidthType.DXA },
          borders:  DH.cellBdr(C.ROYAL),
          margins:  { top: 120, bottom: 120, left: 160, right: 160 },
          children: [new docx.Paragraph({
            alignment: align || docx.AlignmentType.LEFT,
            children:  [DH.R(text, { size: CONFIG.BODY_SIZE, bold: bold || false, color: tc })],
          })],
        });
      }
      var summaryRows = [
        new docx.TableRow({ children: [
          fCell("Total Income",      C.ROYAL_L, C.WHITE, docx.AlignmentType.LEFT,  true),
          fCell(Utils.fmtCur(incFin ? incFin.total : 0), C.B50, C.ROYAL_D, docx.AlignmentType.RIGHT, true),
        ]}),
        new docx.TableRow({ children: [
          fCell("Total Expenditure", C.ROYAL_M, C.WHITE, docx.AlignmentType.LEFT,  true),
          fCell(Utils.fmtCur(expFin ? expFin.total : 0), C.WHITE, C.ROYAL_D, docx.AlignmentType.RIGHT, true),
        ]}),
        new docx.TableRow({ children: [
          new docx.TableCell({
            shading:  { type: docx.ShadingType.SOLID, color: C.ROYAL_D },
            width:    { size: HALF, type: docx.WidthType.DXA },
            borders:  goldBdr,
            margins:  { top: 140, bottom: 140, left: 160, right: 160 },
            children: [new docx.Paragraph({
              children: [DH.R("NET BALANCE", { size: 22, bold: true, color: C.GOLD_L })],
            })],
          }),
          new docx.TableCell({
            shading:  { type: docx.ShadingType.SOLID, color: C.ROYAL_D },
            width:    { size: HALF, type: docx.WidthType.DXA },
            borders:  goldBdr,
            margins:  { top: 140, bottom: 140, left: 160, right: 160 },
            children: [new docx.Paragraph({
              alignment: docx.AlignmentType.RIGHT,
              children:  [DH.R(Utils.fmtCur(net), { size: 22, bold: true, color: net >= 0 ? C.GOLD_L : "FCA5A5" })],
            })],
          }),
        ]}),
      ];

      return DH.sectionBar("EXPENDITURE DETAILS", "Financial Statement - Expenditure")
               .concat(DH.wrapTable(DH.fixedTable(rows)))
               .concat([DH.subHeading("FINANCIAL SUMMARY")])
               .concat(DH.wrapTable(DH.fixedTable(summaryRows)));
    },

    // ── SPONSORSHIP SECTION ──
    buildSponsorship: function (fin) {
      if (!fin || !fin.items || !fin.items.length) return [];
      var SNO  = 800;
      var AMT  = 2800;
      var NAME = CONFIG.BODY_W - SNO - AMT;
      var rows = [
        new docx.TableRow({ tableHeader: true, children: [
          DH.hdrCell("S.No", SNO),
          DH.hdrCell("Sponsor Name", NAME),
          DH.hdrCell("Sponsor Amount (in Rs.)", AMT),
        ]}),
      ];
      fin.items.forEach(function (it, i) {
        rows.push(new docx.TableRow({ children: [
          DH.dataCell(String(it.sno),              SNO,  i, docx.AlignmentType.CENTER),
          DH.dataCell(it.sponsor_name || "-",      NAME, i, docx.AlignmentType.LEFT),
          DH.dataCell(Utils.fmtCur(it.sponsor_amount), AMT, i, docx.AlignmentType.RIGHT),
        ]}));
      });
      rows.push(DH.totalRow("TOTAL SPONSORSHIP", fin.total, 3));
      return DH.sectionBar("SPONSORSHIP DETAILS", "Our Valued Sponsors and Partners")
               .concat(DH.wrapTable(DH.fixedTable(rows)));
    },

    // ── PARTICIPANTS SECTION ──
    buildParticipants: function (pts) {
      if (!pts || !pts.items || !pts.items.length) return [];
      var SNO  = 800;
      var PORT = 2000;
      var NAME = Math.floor((CONFIG.BODY_W - SNO - PORT) / 2);
      var CLUB = CONFIG.BODY_W - SNO - NAME - PORT;
      var rows = [
        new docx.TableRow({ tableHeader: true, children: [
          DH.hdrCell("S.No", SNO),
          DH.hdrCell("Name", NAME),
          DH.hdrCell("Club", CLUB),
          DH.hdrCell("Portfolio", PORT),
        ]}),
      ];
      pts.items.forEach(function (p, i) {
        rows.push(new docx.TableRow({ children: [
          DH.dataCell(String(p.sno),              SNO,  i, docx.AlignmentType.CENTER),
          DH.dataCell(p.participant_name || "-",  NAME, i, docx.AlignmentType.LEFT),
          DH.dataCell(p.club_name        || "-",  CLUB, i, docx.AlignmentType.LEFT),
          DH.dataCell(p.portfolio        || "-",  PORT, i, docx.AlignmentType.LEFT),
        ]}));
      });
      // Total row
      rows.push(new docx.TableRow({ children: [
        new docx.TableCell({
          columnSpan: 3,
          shading:    { type: docx.ShadingType.SOLID, color: C.ROYAL_D },
          borders:    DH.cellBdr(C.ROYAL),
          margins:    { top: 80, bottom: 80, left: 120, right: 120 },
          children:   [new docx.Paragraph({
            alignment: docx.AlignmentType.RIGHT,
            children:  [DH.R("TOTAL PARTICIPANTS", { size: CONFIG.BODY_SIZE, bold: true, color: C.WHITE })],
          })],
        }),
        new docx.TableCell({
          shading:  { type: docx.ShadingType.SOLID, color: C.GOLD },
          borders:  DH.cellBdr(C.ROYAL),
          margins:  { top: 80, bottom: 80, left: 120, right: 120 },
          children: [DH.cPara([DH.R(String(pts.total_count || 0), { size: CONFIG.BODY_SIZE, bold: true, color: C.ROYAL_D })])],
        }),
      ]}));
      return DH.sectionBar("PARTICIPANTS LIST", "Total Participants: " + (pts.total_count || 0))
               .concat(DH.wrapTable(DH.fixedTable(rows)));
    },

    // ── PHOTOS SECTION ──
    // 3-column grid, fills BODY_W, NO captions
    buildPhotos: async function (photos) {
      if (!photos || !photos.length) return [];
      var COLS   = 3;
      var CELL_W = Math.floor(CONFIG.BODY_W / COLS);
      var PX_W   = Math.round(CELL_W * 96 / 1440);
      var PX_H   = Math.round(PX_W * 3 / 4);
      var GAP    = 80;
      var pData  = await Promise.all(
        photos.slice(0, 20).map(async function (p) {
          return { url: p.photo_url, img: await DH.fetchImg(p.photo_url) };
        })
      );
      var out = DH.sectionBar("LIVE ACTION PHOTOGRAPHS", "Event Gallery");
      for (var i = 0; i < pData.length; i += COLS) {
        var row   = pData.slice(i, i + COLS);
        var cells = row.map(function (p) {
          return new docx.TableCell({
            width:         { size: CELL_W, type: docx.WidthType.DXA },
            verticalAlign: docx.VerticalAlign.CENTER,
            borders:       DH.cellBdr(C.B200),
            margins:       { top: GAP, bottom: GAP, left: GAP, right: GAP },
            children: p.img
              ? [new docx.Paragraph({
                  alignment: docx.AlignmentType.CENTER,
                  children:  [new docx.ImageRun({
                    data:           p.img,
                    transformation: { width: PX_W, height: PX_H },
                    type:           "jpeg",
                  })],
                })]
              : [DH.spacer()],
          });
        });
        while (cells.length < COLS) {
          cells.push(new docx.TableCell({
            width:   { size: CELL_W, type: docx.WidthType.DXA },
            borders: DH.noBdr(),
            children: [DH.spacer()],
          }));
        }
        out = out.concat(DH.wrapTable(DH.fixedTable([new docx.TableRow({ children: cells })])));
      }
      return out;
    },

    // ── FINAL PAGE ──
    buildFinal: function (ev) {
      var HALF = Math.floor(CONFIG.BODY_W / 2);
      var out  = [];
      if (ev.acknowledgements || ev.conclusions || ev.any_other_information) {
        out = out.concat(DH.sectionBar("ACKNOWLEDGEMENTS AND CONCLUSION"));
        if (ev.acknowledgements) {
          out.push(DH.subHeading("Acknowledgements"));
          out.push(new docx.Paragraph({
            alignment: docx.AlignmentType.JUSTIFIED,
            spacing:   { before: 60, after: 60, line: 280 },
            indent:    { firstLine: 432 },
            children:  [DH.R(ev.acknowledgements, { size: CONFIG.BODY_SIZE })],
          }));
        }
        if (ev.conclusions) {
          out.push(DH.subHeading("Conclusion"));
          out.push(new docx.Paragraph({
            alignment: docx.AlignmentType.JUSTIFIED,
            spacing:   { before: 60, after: 60, line: 280 },
            indent:    { firstLine: 432 },
            children:  [DH.R(ev.conclusions, { size: CONFIG.BODY_SIZE })],
          }));
        }
        if (ev.any_other_information) {
          out.push(DH.subHeading("Any Other Information"));
          out.push(new docx.Paragraph({
            alignment: docx.AlignmentType.JUSTIFIED,
            spacing:   { before: 60, after: 60, line: 280 },
            indent:    { firstLine: 432 },
            children:  [DH.R(ev.any_other_information, { size: CONFIG.BODY_SIZE })],
          }));
        }
      }
      // Signature block
      out.push(DH.spacer(600));
      out.push(new docx.Table({
        layout:  docx.TableLayoutType.FIXED,
        width:   { size: CONFIG.BODY_W, type: docx.WidthType.DXA },
        rows:    [new docx.TableRow({ children: [
          new docx.TableCell({
            width:   { size: HALF, type: docx.WidthType.DXA },
            borders: DH.noBdr(),
            children: [
              DH.cPara([DH.R("________________________", { size: CONFIG.BODY_SIZE, color: C.ROYAL })]),
              DH.cPara([DH.R("Event Director / In-Charge", { size: CONFIG.BODY_SIZE, bold: true, color: C.ROYAL_D })], { before: 40, after: 0 }),
              DH.cPara([DH.R("Rotaract District 3206", { size: 18, color: C.GRAY })]),
            ],
          }),
          new docx.TableCell({
            width:   { size: HALF, type: docx.WidthType.DXA },
            borders: DH.noBdr(),
            children: [
              DH.cPara([DH.R("________________________", { size: CONFIG.BODY_SIZE, color: C.ROYAL })]),
              DH.cPara([DH.R("District Rotaract Representative", { size: CONFIG.BODY_SIZE, bold: true, color: C.ROYAL_D })], { before: 40, after: 0 }),
              DH.cPara([DH.R("Rotary International District 3206", { size: 18, color: C.GRAY })]),
            ],
          }),
        ]})],
      }));
      out.push(DH.spacer(300));
      out.push(new docx.Paragraph({
        alignment: docx.AlignmentType.CENTER,
        shading:   { type: docx.ShadingType.SOLID, color: C.ROYAL },
        children:  [DH.R(
          "  Service Above Self  |  Rotaract District Organisation  |  Rotary International District 3206  ",
          { size: 16, italic: true, color: C.WHITE }
        )],
      }));
      return out;
    },
  };

  // ============================================================
  // SINGLE EVENT DOCX GENERATOR
  // ============================================================
  var DocxGenerator = {

    generate: async function (eventId) {
      if (!eventId) { UI.toast("error", "Error", "No event ID"); return; }
      UI.spin("Generating DOCX...");

      // Try edge function first
      try {
        var fn = await DocxGenerator._tryEdge(eventId, "single");
        UI.unspin();
        UI.toast("success", "Downloaded", fn);
        return;
      } catch (edgeErr) {
        console.warn("Edge function failed:", edgeErr.message, "— using client fallback");
      }

      // Client-side fallback using Packer.toBlob()
      try {
        UI.spin("Generating locally...");
        await DH.loadLib();
        var data = await SB.rpc("get_complete_event_report", { p_event_id: eventId });
        if (!data || data.error) throw new Error(data ? data.error : "No event data");
        if (!data.event)         throw new Error("Event not found");
        var blob     = await DocxGenerator._buildBlob(data);
        var filename = Utils.sanitize(data.event.event_name) + "_report_" +
                       new Date().toISOString().split("T")[0] + ".docx";
        DH.dlBlob(blob, filename);
        UI.toast("success", "Downloaded", filename);
      } catch (err) {
        UI.toast("error", "DOCX Failed", err.message);
      } finally {
        UI.unspin();
      }
    },

    _tryEdge: async function (id, type) {
      var body = type === "monthly" ? { monthly_report_id: id } : { event_id: id };
      var controller = new AbortController();
      var timeout    = setTimeout(function () { controller.abort(); }, 45000);
      try {
        var res = await fetch(CONFIG.FUNCTIONS_URL + "/generate-docx", {
          method:  "POST",
          headers: { Authorization: "Bearer " + CONFIG.SUPABASE_KEY, "Content-Type": "application/json" },
          body:    JSON.stringify(body),
          signal:  controller.signal,
        });
        clearTimeout(timeout);
        if (!res.ok) {
          var errData;
          try { errData = await res.json(); } catch (x) { errData = {}; }
          throw new Error(errData.error || errData.message || "HTTP " + res.status);
        }
        var ct = res.headers.get("Content-Type") || "";
        if (ct.indexOf("application/json") !== -1) {
          var jd = await res.json();
          throw new Error(jd.error || jd.message || "JSON error from edge function");
        }
        var blob = await res.blob();
        if (blob.size < 200) throw new Error("Generated file is too small");
        var cd = res.headers.get("Content-Disposition") || "";
        var fn = type === "monthly" ? "monthly_report.docx" : "event_report.docx";
        var m  = cd.match(/filename="?([^"]+)"?/); if (m) fn = m[1];
        DH.dlBlob(blob, fn);
        return fn;
      } catch (err) {
        clearTimeout(timeout);
        if (err.name === "AbortError") throw new Error("Edge function timed out");
        throw err;
      }
    },

    _buildBlob: async function (data) {
      var ev       = data.event;
      var logoData = await DH.fetchImg(CONFIG.LOGO_URL);
      var header   = DH.makeHeader(logoData);
      var footer   = DH.makeFooter(ev.event_name);
      var sections = [];

      function cSec(children, isFirst) {
        return {
          properties: Object.assign({}, DH.secProps(isFirst ? undefined : docx.SectionType.NEXT_PAGE)),
          headers:    { default: header },
          footers:    { default: footer },
          children:   children,
        };
      }

      // COVER PAGE — no header/footer
      var coverCh = [];
      if (logoData) {
        coverCh.push(new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing:   { before: 0, after: 120 },
          border:    { bottom: { style: docx.BorderStyle.THICK, size: 12, color: C.ROYAL } },
          children:  [new docx.ImageRun({ data: logoData, transformation: { width: CONFIG.LOGO_PX_W, height: CONFIG.LOGO_PX_H }, type: "png" })],
        }));
      }
      coverCh = coverCh.concat([
        DH.cPara([DH.R(CONFIG.ORG_NAME,      { size: CONFIG.ORG_SIZE,      bold: true, color: C.ROYAL_D })], { before: 160, after: 0 }),
        DH.cPara([DH.R(CONFIG.DISTRICT_NAME, { size: CONFIG.DISTRICT_SIZE, bold: true, color: C.ROYAL_M })], { before: 0,   after: 0 }),
        new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing:   { before: 0, after: 240 },
          border:    { bottom: { style: docx.BorderStyle.SINGLE, size: 4, color: C.B300 } },
          children:  [DH.R(CONFIG.REGION, { size: CONFIG.REGION_SIZE, italic: true, color: C.LGRAY })],
        }),
        DH.cPara([DH.R("\u2501".repeat(32), { size: 14, color: C.GOLD })], { before: 0, after: 120 }),
      ]);
      if (ev.host_clubs && ev.host_clubs.length) {
        coverCh.push(DH.cPara([DH.R("HOSTED BY", { size: 16, bold: true, color: C.LGRAY })], { before: 0, after: 40 }));
        coverCh.push(DH.cPara([DH.R(ev.host_clubs.join("  &  "), { size: 22, bold: true, color: C.ROYAL })], { before: 0, after: 200 }));
      }
      coverCh.push(new docx.Paragraph({
        alignment: docx.AlignmentType.CENTER,
        spacing:   { before: 200, after: 140 },
        border: {
          top:    { style: docx.BorderStyle.DOUBLE, size: 8, color: C.ROYAL },
          bottom: { style: docx.BorderStyle.DOUBLE, size: 8, color: C.ROYAL },
        },
        children: [DH.R(ev.event_name.toUpperCase(), { size: CONFIG.COVER_TITLE, bold: true, color: C.ROYAL_D })],
      }));
      if (ev.event_tagline) {
        coverCh.push(DH.cPara([DH.R('"' + ev.event_tagline + '"', { size: 28, italic: true, color: C.ROYAL_M })], { before: 80, after: 240 }));
      }
      coverCh.push(
        new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing:   { before: 200, after: 200 },
          shading:   { type: docx.ShadingType.SOLID, color: C.ROYAL_D },
          children:  [DH.R("   EVENT REPORT   ", { size: CONFIG.COVER_BADGE, bold: true, color: C.WHITE })],
        }),
        DH.cPara([DH.R("Date  :  " + Utils.fmtDate(ev.event_date) + (ev.event_end_date && ev.event_end_date !== ev.event_date ? "  to  " + Utils.fmtDate(ev.event_end_date) : ""), { size: 22, bold: true, color: C.ROYAL })], { before: 60, after: 60 }),
        DH.cPara([DH.R("Time  :  " + Utils.fmtTime(ev.event_time) + (ev.event_end_time ? "  -  " + Utils.fmtTime(ev.event_end_time) : ""), { size: 22, bold: true, color: C.ROYAL })], { before: 0, after: 60 }),
        DH.cPara([DH.R("Venue  :  " + ev.event_venue, { size: 22, bold: true, color: C.ROYAL })], { before: 0, after: 200 })
      );

      sections.push({
        properties: Object.assign({}, DH.secProps(), { type: docx.SectionType.NEXT_PAGE }),
        children:   coverCh,
      });

      // EVENT DETAILS
      var LBL  = Math.round(CONFIG.BODY_W * 0.36);
      var VAL  = CONFIG.BODY_W - LBL;
      var info = [
        ["Event Name",            ev.event_name || "-"],
        ["Date",                  Utils.fmtDate(ev.event_date) + (ev.event_end_date && ev.event_end_date !== ev.event_date ? " to " + Utils.fmtDate(ev.event_end_date) : "")],
        ["Time",                  Utils.fmtTime(ev.event_time) + (ev.event_end_time ? " to " + Utils.fmtTime(ev.event_end_time) : "")],
        ["Venue",                 (ev.event_venue || "") + (ev.event_venue_address ? ", " + ev.event_venue_address : "")],
        ["Category",              ev.event_category || "-"],
        ["Host Club(s)",          (ev.host_clubs || []).join(", ") || "-"],
        ["Chief Guest",           (ev.chief_guest || "-") + (ev.chief_guest_designation ? ", " + ev.chief_guest_designation : "")],
        ["Expected Participants", String(ev.expected_participants || 0)],
        ["Actual Participants",   String(ev.actual_participants   || 0)],
        ["Number of Clubs",       String(ev.number_of_clubs       || 0)],
        ["Report Prepared By",    ev.report_prepared_by || "-"],
        ["Report Status",         (ev.report_status || "draft").toUpperCase()],
      ];
      var detailCh = DH.sectionBar("EVENT DETAILS", ev.event_name).concat(
        DH.wrapTable(DH.fixedTable(info.map(function (pair, i) {
          return new docx.TableRow({ children: [DH.infoCell(pair[0], LBL, true, i), DH.infoCell(pair[1], VAL, false, i)] });
        })))
      );

      var ics = ev.event_incharges || [];
      if (ics.length) {
        var icW = [600, 2600, 2600, 3000, 2000];
        detailCh = detailCh.concat(DH.sectionBar("EVENT IN-CHARGES")).concat(
          DH.wrapTable(DH.fixedTable(
            [new docx.TableRow({ children: ["#","Name","Role","Club","Contact"].map(function (h, i) { return DH.hdrCell(h, icW[i]); }) })].concat(
              ics.map(function (ic, i) {
                return new docx.TableRow({ children: [
                  DH.dataCell(String(i + 1), icW[0], i, docx.AlignmentType.CENTER),
                  DH.dataCell(ic.name    || "-", icW[1], i),
                  DH.dataCell(ic.role    || "-", icW[2], i),
                  DH.dataCell(ic.club    || "-", icW[3], i),
                  DH.dataCell(ic.contact || ic.email || "-", icW[4], i),
                ]});
              })
            )
          ))
        );
      }

      var gs = ev.special_guests || [];
      if (gs.length) {
        var gW = [600, 5000, 5200];
        detailCh = detailCh.concat(DH.sectionBar("SPECIAL GUESTS")).concat(
          DH.wrapTable(DH.fixedTable(
            [new docx.TableRow({ children: ["#","Name","Designation"].map(function (h, i) { return DH.hdrCell(h, gW[i]); }) })].concat(
              gs.map(function (g, i) {
                return new docx.TableRow({ children: [
                  DH.dataCell(String(i + 1), gW[0], i, docx.AlignmentType.CENTER),
                  DH.dataCell(g.name        || "-", gW[1], i),
                  DH.dataCell(g.designation || "-", gW[2], i),
                ]});
              })
            )
          ))
        );
      }

      detailCh = detailCh.concat(DH.sectionBar("EVENT DESCRIPTION"));
      var paras = (ev.event_description || "").split("\n\n").filter(function (p) { return p.trim(); });
      if (!paras.length && ev.event_description) paras = [ev.event_description];
      paras.forEach(function (p) {
        detailCh.push(new docx.Paragraph({
          alignment: docx.AlignmentType.JUSTIFIED,
          spacing:   { before: 80, after: 80, line: 280 },
          indent:    { firstLine: 432 },
          children:  [DH.R(p.trim(), { size: CONFIG.BODY_SIZE })],
        }));
      });
      if (ev.event_objectives && ev.event_objectives.length) {
        detailCh.push(DH.subHeading("OBJECTIVES"));
        ev.event_objectives.forEach(function (o) { detailCh.push(DH.bulletItem(o)); });
      }
      if (ev.event_outcomes && ev.event_outcomes.length) {
        detailCh.push(DH.subHeading("OUTCOMES AND HIGHLIGHTS"));
        ev.event_outcomes.forEach(function (o) { detailCh.push(DH.bulletItem(o)); });
      }
      sections.push(cSec(detailCh, true));

      // POSTERS
      var posters = data.posters || [];
      if (posters.length) {
        var psCh = DH.sectionBar("EVENT POSTERS");
        var psData = await Promise.all(posters.slice(0, 4).map(async function (p) {
          return { title: p.poster_title, img: await DH.fetchImg(p.poster_url) };
        }));
        var CELL_W = Math.floor(CONFIG.BODY_W / 2);
        var IPXW   = Math.round(CELL_W * 96 / 1440);
        var IPXH   = Math.round(IPXW * 4 / 3);
        for (var ri = 0; ri < psData.length; ri += 2) {
          var rowPs = psData.slice(ri, ri + 2);
          var cells = rowPs.map(function (p) {
            var kids = [];
            if (p.img) kids.push(new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, spacing: { before: 80, after: 60 }, children: [new docx.ImageRun({ data: p.img, transformation: { width: IPXW, height: IPXH }, type: "png" })] }));
            if (p.title) kids.push(new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, shading: { type: docx.ShadingType.SOLID, color: C.ROYAL }, children: [DH.R(p.title, { size: 18, bold: true, color: C.WHITE })], spacing: { before: 0, after: 60 } }));
            return new docx.TableCell({ width: { size: CELL_W, type: docx.WidthType.DXA }, verticalAlign: docx.VerticalAlign.TOP, borders: DH.cellBdr(C.ROYAL), margins: { top: 120, bottom: 120, left: 160, right: 160 }, children: kids.length ? kids : [DH.spacer()] });
          });
          while (cells.length < 2) cells.push(new docx.TableCell({ width: { size: CELL_W, type: docx.WidthType.DXA }, borders: DH.noBdr(), children: [DH.spacer()] }));
          psCh = psCh.concat(DH.wrapTable(DH.fixedTable([new docx.TableRow({ children: cells })])));
        }
        sections.push(cSec(psCh));
      }

      // AGENDA
      var ag      = data.agenda || {};
      var agTypes = [
        { key: "inauguration",   title: "INAUGURATION CEREMONY",  sub: "Opening Ceremony Schedule" },
        { key: "event_schedule", title: "EVENT SCHEDULE",          sub: "Main Event Programme" },
        { key: "valedictory",    title: "VALEDICTORY CEREMONY",    sub: "Closing Ceremony Schedule" },
      ];
      agTypes.forEach(function (a) {
        var items = ag[a.key] || [];
        if (items.length) sections.push(cSec(DH.buildAgenda(a.title, a.sub, items)));
      });

      // FINANCIALS
      var fin = data.financials || {};
      var incCh = DH.buildIncome(fin.income);
      if (incCh.length) sections.push(cSec(incCh));
      var expCh = DH.buildExpenditure(fin.expenditure, fin.income);
      if (expCh.length) sections.push(cSec(expCh));
      var spCh = DH.buildSponsorship(fin.sponsorship);
      if (spCh.length) sections.push(cSec(spCh));

      // PARTICIPANTS
      var ptCh = DH.buildParticipants(data.participants);
      if (ptCh.length) sections.push(cSec(ptCh));

      // PHOTOS
      var phCh = await DH.buildPhotos(data.photos);
      if (phCh.length) sections.push(cSec(phCh));

      // FINAL
      sections.push(cSec(DH.buildFinal(ev)));

      var doc = new docx.Document({
        title:       ev.event_name,
        description: "Event Report - " + ev.event_name + " - Rotaract District 3206",
        creator:     CONFIG.ORG_NAME,
        sections:    sections,
      });
      return await DH.pack(doc);   // Packer.toBlob — browser compatible
    },
  };

  // ============================================================
  // MONTHLY REPORT DOCX GENERATOR
  // ============================================================
  var MonthlyDocx = {

    generate: async function (monthlyId) {
      if (!monthlyId) { UI.toast("error", "Error", "No monthly report ID"); return; }
      UI.spin("Generating Monthly DOCX...");

      // Try edge function first
      try {
        var fn = await DocxGenerator._tryEdge(monthlyId, "monthly");
        UI.unspin();
        UI.toast("success", "Downloaded", fn);
        return;
      } catch (edgeErr) {
        console.warn("Edge function failed for monthly:", edgeErr.message, "— using client fallback");
      }

      // Client-side fallback
      try {
        UI.spin("Generating monthly report locally...");
        await DH.loadLib();
        var fullData = await SB.rpc("get_monthly_report_full", { p_monthly_id: monthlyId });
        if (!fullData || fullData.error) throw new Error(fullData ? fullData.error : "No data returned");
        if (!fullData.monthly_report)    throw new Error("monthly_report key missing from response");
        var blob     = await MonthlyDocx._buildBlob(fullData);
        var mr       = fullData.monthly_report;
        var mn       = Utils.monthName(mr.report_month);
        var filename = mn.toLowerCase() + "_" + mr.report_year + "_monthly_report.docx";
        DH.dlBlob(blob, filename);
        UI.toast("success", "Downloaded", filename);
      } catch (err) {
        UI.toast("error", "Monthly DOCX Failed", err.message);
      } finally {
        UI.unspin();
      }
    },

    _buildBlob: async function (fullData) {
      var mr        = fullData.monthly_report;
      var indexData = fullData.index || {};
      var evReports = fullData.event_reports || [];
      var mn        = Utils.monthName(mr.report_month);
      var logoData  = await DH.fetchImg(CONFIG.LOGO_URL);
      var header    = DH.makeHeader(logoData);
      var footer    = DH.makeFooter(mn + " " + mr.report_year + " Monthly Report");
      var sections  = [];

      function cSec(children, isFirst) {
        return {
          properties: Object.assign({}, DH.secProps(isFirst ? undefined : docx.SectionType.NEXT_PAGE)),
          headers:    { default: header },
          footers:    { default: footer },
          children:   children,
        };
      }

      // ── MONTHLY COVER (no header/footer) ──
      var cvCh = [];
      if (logoData) {
        cvCh.push(new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing:   { before: 0, after: 120 },
          border:    { bottom: { style: docx.BorderStyle.THICK, size: 12, color: C.ROYAL } },
          children:  [new docx.ImageRun({ data: logoData, transformation: { width: CONFIG.LOGO_PX_W, height: CONFIG.LOGO_PX_H }, type: "png" })],
        }));
      }
      cvCh = cvCh.concat([
        DH.cPara([DH.R(CONFIG.ORG_NAME,      { size: CONFIG.ORG_SIZE,      bold: true, color: C.ROYAL_D })], { before: 120, after: 0 }),
        DH.cPara([DH.R(CONFIG.DISTRICT_NAME, { size: CONFIG.DISTRICT_SIZE, bold: true, color: C.ROYAL_M })], { before: 0,   after: 0 }),
        new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, spacing: { before: 0, after: 200 }, border: { bottom: { style: docx.BorderStyle.SINGLE, size: 4, color: C.B300 } }, children: [DH.R(CONFIG.REGION, { size: CONFIG.REGION_SIZE, italic: true, color: C.LGRAY })] }),
        DH.cPara([DH.R("\u2501".repeat(32), { size: 14, color: C.GOLD })], { before: 0, after: 200 }),
        new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, spacing: { before: 120, after: 120 }, shading: { type: docx.ShadingType.SOLID, color: C.ROYAL_M }, children: [DH.R("   MONTHLY REPORT   ", { size: 26, bold: true, color: C.WHITE })] }),
        new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, spacing: { before: 200, after: 120 }, border: { top: { style: docx.BorderStyle.DOUBLE, size: 8, color: C.ROYAL }, bottom: { style: docx.BorderStyle.DOUBLE, size: 8, color: C.ROYAL } }, children: [DH.R(mn.toUpperCase() + " " + mr.report_year, { size: 60, bold: true, color: C.ROYAL_D })] }),
        DH.cPara([DH.R(mr.report_title || (mn + " " + mr.report_year + " Monthly Report"), { size: 24, bold: true, color: C.ROYAL })], { before: 100, after: 40 }),
      ]);
      if (mr.report_subtitle) {
        cvCh.push(DH.cPara([DH.R(mr.report_subtitle, { size: CONFIG.BODY_SIZE, italic: true, color: C.ROYAL_M })], { before: 0, after: 100 }));
      }

      // Stats box — 4 columns
      var QW = Math.floor(CONFIG.BODY_W / 4);
      var inc = parseFloat(mr.total_income || 0);
      var exp = parseFloat(mr.total_expenditure || 0);
      cvCh.push(DH.spacer(200));
      cvCh.push(new docx.Table({
        layout: docx.TableLayoutType.FIXED,
        width:  { size: CONFIG.BODY_W, type: docx.WidthType.DXA },
        rows:   [new docx.TableRow({ children: [
          ["Total Events", String(mr.total_events || 0), C.ROYAL],
          ["Participants",  String(mr.total_participants || 0), C.ROYAL_M],
          ["Total Income",  Utils.fmtCur(inc), C.ROYAL],
          ["Net Balance",   Utils.fmtCur(inc - exp), C.ROYAL_D],
        ].map(function (s) {
          return new docx.TableCell({
            shading:  { type: docx.ShadingType.SOLID, color: s[2] },
            width:    { size: QW, type: docx.WidthType.DXA },
            borders:  DH.cellBdr(C.WHITE),
            margins:  { top: 160, bottom: 160, left: 120, right: 120 },
            children: [
              DH.cPara([DH.R(s[0], { size: 16, bold: true, color: C.WHITE })]),
              DH.cPara([DH.R(s[1], { size: 22, bold: true, color: C.GOLD_L })], { before: 40, after: 0 }),
            ],
          });
        })})]
      }));
      cvCh.push(DH.spacer(200));
      if (mr.prepared_by) {
        cvCh.push(DH.cPara([DH.R("Prepared by: " + mr.prepared_by, { size: CONFIG.BODY_SIZE, color: C.GRAY })], { before: 100, after: 40 }));
      }
      cvCh.push(DH.cPara([DH.R("Generated on: " + Utils.fmtDate(new Date().toISOString().split("T")[0]), { size: 18, color: C.LGRAY })], { before: 0, after: 0 }));

      sections.push({
        properties: Object.assign({}, DH.secProps(), { type: docx.SectionType.NEXT_PAGE }),
        children:   cvCh,
      });

      // ── INDEX / TOC ──
      var indexItems = indexData.index || [];
      var idxCh = DH.sectionBar(mn.toUpperCase() + " " + mr.report_year + " - TABLE OF CONTENTS", "Index of Events");
      if (indexItems.length) {
        var SNO  = 700;
        var DATE = 1600;
        var CAT  = 2000;
        var PAGE = 1000;
        var NAME = CONFIG.BODY_W - SNO - DATE - CAT - PAGE;
        var idxRows = [
          new docx.TableRow({ tableHeader: true, children: [
            DH.hdrCell("S.No", SNO), DH.hdrCell("Event Name", NAME),
            DH.hdrCell("Date", DATE), DH.hdrCell("Category", CAT), DH.hdrCell("Page No.", PAGE),
          ]}),
        ];
        indexItems.forEach(function (it, i) {
          idxRows.push(new docx.TableRow({ children: [
            DH.dataCell(String(it.sno),                  SNO,  i, docx.AlignmentType.CENTER, true),
            DH.dataCell(it.event_name      || "-",       NAME, i, docx.AlignmentType.LEFT),
            DH.dataCell(Utils.fmtDateShort(it.event_date), DATE, i, docx.AlignmentType.CENTER),
            DH.dataCell(it.event_category  || "-",       CAT,  i, docx.AlignmentType.LEFT),
            DH.dataCell(String(it.start_page),           PAGE, i, docx.AlignmentType.CENTER, true),
          ]}));
        });
        idxRows.push(new docx.TableRow({ children: [
          new docx.TableCell({ columnSpan: 4, shading: { type: docx.ShadingType.SOLID, color: C.ROYAL_D }, borders: DH.cellBdr(C.ROYAL), margins: { top: 80, bottom: 80, left: 120, right: 120 }, children: [new docx.Paragraph({ alignment: docx.AlignmentType.RIGHT, children: [DH.R("TOTAL EVENTS IN THIS REPORT", { size: CONFIG.BODY_SIZE, bold: true, color: C.WHITE })] })] }),
          new docx.TableCell({ shading: { type: docx.ShadingType.SOLID, color: C.GOLD }, borders: DH.cellBdr(C.ROYAL), margins: { top: 80, bottom: 80, left: 120, right: 120 }, children: [DH.cPara([DH.R(String(indexItems.length), { size: CONFIG.BODY_SIZE, bold: true, color: C.ROYAL_D })])] }),
        ]}));
        idxCh = idxCh.concat(DH.wrapTable(DH.fixedTable(idxRows)));
      }

      // Monthly stats summary
      var HALF = Math.floor(CONFIG.BODY_W / 2);
      idxCh = idxCh.concat(DH.sectionBar("MONTHLY STATISTICS SUMMARY"));
      var stats = [
        ["Total Events Covered",     String(mr.total_events       || 0)],
        ["Total Participants",        String(mr.total_participants || 0)],
        ["Total Clubs",               String(mr.total_clubs        || 0)],
        ["Total Income",              Utils.fmtCur(mr.total_income       || 0)],
        ["Total Expenditure",         Utils.fmtCur(mr.total_expenditure  || 0)],
        ["Net Balance",               Utils.fmtCur((mr.total_income || 0) - (mr.total_expenditure || 0))],
      ];
      idxCh = idxCh.concat(DH.wrapTable(DH.fixedTable(
        stats.map(function (s, i) {
          return new docx.TableRow({ children: [DH.infoCell(s[0], HALF, true, i), DH.infoCell(s[1], HALF, false, i)] });
        })
      )));
      if (mr.summary_notes) {
        idxCh.push(DH.subHeading("Summary Notes"));
        idxCh.push(new docx.Paragraph({ alignment: docx.AlignmentType.JUSTIFIED, spacing: { before: 60, after: 60, line: 280 }, indent: { firstLine: 432 }, children: [DH.R(mr.summary_notes, { size: CONFIG.BODY_SIZE })] }));
      }
      sections.push(cSec(idxCh, true));

      // ── INDIVIDUAL EVENTS ──
      for (var ei = 0; ei < evReports.length; ei++) {
        var evData = evReports[ei];
        if (!evData || !evData.event) continue;
        var ev = evData.event;

        // Separator
        sections.push(cSec([
          DH.spacer(200),
          new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, spacing: { before: 200, after: 0 }, shading: { type: docx.ShadingType.SOLID, color: C.ROYAL_D }, children: [DH.R(" ", { size: 8 })] }),
          new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, spacing: { before: 0, after: 0 }, shading: { type: docx.ShadingType.SOLID, color: C.ROYAL_D }, children: [DH.R("EVENT " + (ei + 1) + "  |  " + ev.event_name.toUpperCase(), { size: 24, bold: true, color: C.WHITE }), DH.R("  |  " + Utils.fmtDateShort(ev.event_date), { size: 18, color: C.B300 })] }),
          new docx.Paragraph({ spacing: { before: 0, after: 200 }, shading: { type: docx.ShadingType.SOLID, color: C.ROYAL_D }, children: [DH.R(" ", { size: 8 })] }),
        ]));

        // Event cover (condensed)
        var ecCh = [];
        if (logoData) ecCh.push(new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, spacing: { before: 0, after: 80 }, border: { bottom: { style: docx.BorderStyle.SINGLE, size: 6, color: C.ROYAL } }, children: [new docx.ImageRun({ data: logoData, transformation: { width: CONFIG.LOGO_PX_W, height: CONFIG.LOGO_PX_H }, type: "png" })] }));
        if (ev.host_clubs && ev.host_clubs.length) {
          ecCh.push(DH.cPara([DH.R("HOSTED BY", { size: 16, bold: true, color: C.LGRAY })], { before: 100, after: 40 }));
          ecCh.push(DH.cPara([DH.R(ev.host_clubs.join("  &  "), { size: 20, bold: true, color: C.ROYAL })], { before: 0, after: 120 }));
        }
        ecCh.push(new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, spacing: { before: 120, after: 80 }, border: { top: { style: docx.BorderStyle.DOUBLE, size: 6, color: C.ROYAL }, bottom: { style: docx.BorderStyle.DOUBLE, size: 6, color: C.ROYAL } }, children: [DH.R(ev.event_name.toUpperCase(), { size: 40, bold: true, color: C.ROYAL_D })] }));
        if (ev.event_tagline) ecCh.push(DH.cPara([DH.R('"' + ev.event_tagline + '"', { size: 22, italic: true, color: C.ROYAL_M })], { before: 60, after: 100 }));
        ecCh.push(
          new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, spacing: { before: 80, after: 80 }, shading: { type: docx.ShadingType.SOLID, color: C.ROYAL_D }, children: [DH.R("  EVENT REPORT  ", { size: 26, bold: true, color: C.WHITE })] }),
          DH.cPara([DH.R("Date  :  " + Utils.fmtDate(ev.event_date), { size: CONFIG.BODY_SIZE, bold: true, color: C.ROYAL })], { before: 60, after: 40 }),
          DH.cPara([DH.R("Time  :  " + Utils.fmtTime(ev.event_time) + (ev.event_end_time ? " - " + Utils.fmtTime(ev.event_end_time) : ""), { size: CONFIG.BODY_SIZE, bold: true, color: C.ROYAL })], { before: 0, after: 40 }),
          DH.cPara([DH.R("Venue  :  " + ev.event_venue, { size: CONFIG.BODY_SIZE, bold: true, color: C.ROYAL })], { before: 0, after: 200 })
        );
        sections.push(cSec(ecCh));

        // Details — reuse from DocxGenerator
        var LBL2 = Math.round(CONFIG.BODY_W * 0.36);
        var VAL2 = CONFIG.BODY_W - LBL2;
        var info2 = [
          ["Event Name",    ev.event_name || "-"],
          ["Date",          Utils.fmtDate(ev.event_date)],
          ["Time",          Utils.fmtTime(ev.event_time)],
          ["Venue",         (ev.event_venue || "") + (ev.event_venue_address ? ", " + ev.event_venue_address : "")],
          ["Category",      ev.event_category || "-"],
          ["Actual Participants", String(ev.actual_participants || 0)],
          ["Status",        (ev.report_status || "draft").toUpperCase()],
        ];
        var detCh2 = DH.sectionBar("EVENT DETAILS", ev.event_name).concat(
          DH.wrapTable(DH.fixedTable(info2.map(function (pair, i) {
            return new docx.TableRow({ children: [DH.infoCell(pair[0], LBL2, true, i), DH.infoCell(pair[1], VAL2, false, i)] });
          })))
        );
        detCh2 = detCh2.concat(DH.sectionBar("EVENT DESCRIPTION"));
        var paras2 = (ev.event_description || "").split("\n\n").filter(function (p) { return p.trim(); });
        if (!paras2.length && ev.event_description) paras2 = [ev.event_description];
        paras2.forEach(function (p) { detCh2.push(new docx.Paragraph({ alignment: docx.AlignmentType.JUSTIFIED, spacing: { before: 80, after: 80, line: 280 }, indent: { firstLine: 432 }, children: [DH.R(p.trim(), { size: CONFIG.BODY_SIZE })] })); });
        if (ev.event_objectives && ev.event_objectives.length) { detCh2.push(DH.subHeading("OBJECTIVES")); ev.event_objectives.forEach(function (o) { detCh2.push(DH.bulletItem(o)); }); }
        sections.push(cSec(detCh2));

        // Posters
        var ps2 = evData.posters || [];
        if (ps2.length) {
          var psCh2 = DH.sectionBar("EVENT POSTERS");
          var psD2  = await Promise.all(ps2.slice(0, 4).map(async function (p) { return { title: p.poster_title, img: await DH.fetchImg(p.poster_url) }; }));
          var CW2   = Math.floor(CONFIG.BODY_W / 2);
          var IPW2  = Math.round(CW2 * 96 / 1440);
          var IPH2  = Math.round(IPW2 * 4 / 3);
          for (var ri2 = 0; ri2 < psD2.length; ri2 += 2) {
            var rPsRow = psD2.slice(ri2, ri2 + 2);
            var rCells = rPsRow.map(function (p) {
              var kids = [];
              if (p.img)   kids.push(new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, spacing: { before: 80, after: 60 }, children: [new docx.ImageRun({ data: p.img, transformation: { width: IPW2, height: IPH2 }, type: "png" })] }));
              if (p.title) kids.push(new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, shading: { type: docx.ShadingType.SOLID, color: C.ROYAL }, children: [DH.R(p.title, { size: 18, bold: true, color: C.WHITE })], spacing: { before: 0, after: 60 } }));
              return new docx.TableCell({ width: { size: CW2, type: docx.WidthType.DXA }, verticalAlign: docx.VerticalAlign.TOP, borders: DH.cellBdr(C.ROYAL), margins: { top: 120, bottom: 120, left: 160, right: 160 }, children: kids.length ? kids : [DH.spacer()] });
            });
            while (rCells.length < 2) rCells.push(new docx.TableCell({ width: { size: CW2, type: docx.WidthType.DXA }, borders: DH.noBdr(), children: [DH.spacer()] }));
            psCh2 = psCh2.concat(DH.wrapTable(DH.fixedTable([new docx.TableRow({ children: rCells })])));
          }
          sections.push(cSec(psCh2));
        }

        // Agenda
        var ag2 = evData.agenda || {};
        var agTypes2 = [
          { key: "inauguration",   title: "INAUGURATION CEREMONY",  sub: "Opening Ceremony Schedule" },
          { key: "event_schedule", title: "EVENT SCHEDULE",          sub: "Main Event Programme" },
          { key: "valedictory",    title: "VALEDICTORY CEREMONY",    sub: "Closing Ceremony Schedule" },
        ];
        agTypes2.forEach(function (a) {
          var items2 = ag2[a.key] || [];
          if (items2.length) sections.push(cSec(DH.buildAgenda(a.title, a.sub, items2)));
        });

        // Financials
        var fin2 = evData.financials || {};
        var iC2 = DH.buildIncome(fin2.income);          if (iC2.length) sections.push(cSec(iC2));
        var eC2 = DH.buildExpenditure(fin2.expenditure, fin2.income); if (eC2.length) sections.push(cSec(eC2));
        var sC2 = DH.buildSponsorship(fin2.sponsorship); if (sC2.length) sections.push(cSec(sC2));

        // Participants
        var ptC2 = DH.buildParticipants(evData.participants);
        if (ptC2.length) sections.push(cSec(ptC2));

        // Photos
        var phC2 = await DH.buildPhotos(evData.photos);
        if (phC2.length) sections.push(cSec(phC2));

        // Final
        sections.push(cSec(DH.buildFinal(ev)));
      }

      // Monthly closing page
      sections.push(cSec([
        DH.spacer(200),
        new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, spacing: { before: 200, after: 200 }, shading: { type: docx.ShadingType.SOLID, color: C.ROYAL_D }, children: [DH.R(mn.toUpperCase() + " " + mr.report_year, { size: 52, bold: true, color: C.GOLD_L })] }),
        DH.cPara([DH.R("Monthly Event Report", { size: 28, bold: true, color: C.ROYAL })], { before: 100, after: 100 }),
        DH.cPara([DH.R(evReports.length + " Events  |  " + (mr.total_participants || 0) + " Participants  |  " + (mr.total_clubs || 0) + " Clubs", { size: CONFIG.BODY_SIZE, color: C.GRAY })], { before: 0, after: 300 }),
        new docx.Paragraph({ alignment: docx.AlignmentType.CENTER, shading: { type: docx.ShadingType.SOLID, color: C.ROYAL }, children: [DH.R("  Service Above Self  |  Rotaract District Organisation  |  Rotary International District 3206  ", { size: 16, italic: true, color: C.WHITE })] }),
      ]));

      var doc = new docx.Document({
        title:       mn + " " + mr.report_year + " Monthly Report",
        description: "Monthly Combined Event Report - " + mn + " " + mr.report_year,
        creator:     CONFIG.ORG_NAME,
        sections:    sections,
      });
      return await DH.pack(doc);   // Packer.toBlob — browser compatible
    },
  };

  // ============================================================
  // EXPOSE GLOBALS
  // ============================================================
  window.RotaractApp = {
    CONFIG:        CONFIG,
    C:             C,
    SB:            SB,
    Utils:         Utils,
    UI:            UI,
    XL:            XL,
    DH:            DH,
    DocxGenerator: DocxGenerator,
    MonthlyDocx:   MonthlyDocx,
    // Legacy aliases so existing HTML pages keep working
    SupabaseClient: SB,
    ExcelParser:    XL,
    DataManager: {
      loadEvent: function (id) {
        return SB.get("events", "id=eq." + id).then(function (d) {
          if (!d || !d.length) throw new Error("Event not found");
          return d[0];
        });
      },
      loadCompleteReport: function (id) {
        return SB.rpc("get_complete_event_report", { p_event_id: id });
      },
      validateReport: function (id) {
        return SB.rpc("validate_event_report", { p_event_id: id });
      },
    },
  };

  // Convenience globals used directly in HTML onclick handlers
  window.generateDocx = function (eventId) {
    if (!eventId) eventId = Utils.getIdFromUrl();
    if (!eventId) { UI.toast("error", "Error", "No event ID"); return; }
    DocxGenerator.generate(eventId);
  };
  window.generateMonthlyDocx = function (monthlyId) {
    if (!monthlyId) { UI.toast("error", "Error", "No monthly report ID"); return; }
    MonthlyDocx.generate(monthlyId);
  };

  window.showToast  = UI.toast.bind(UI);
  window.showSpinner = UI.spin.bind(UI);
  window.hideSpinner = UI.unspin.bind(UI);

  console.log(
    "%c Rotaract District 3206 - app.js v3.0 loaded | Logo: " + CONFIG.LOGO_PX_W + "x" + CONFIG.LOGO_PX_H + "px ",
    "background:#1a3a8c;color:#fff;padding:6px 14px;border-radius:4px;font-weight:bold"
  );
})();