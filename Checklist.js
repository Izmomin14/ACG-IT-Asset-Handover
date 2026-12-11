(() => {
"use strict";

/* ---------- Login check (same users as script.js and Handover.js) ---------- */
const USERS = [
  { id: "Ashok.Vishawakarma", pass: "Acg#123",  name: "Ashok Vishwakarma" },
  { id: "Izhar.Momin",        pass: "Acg#123",  name: "Izhar Momin" },
  { id: "Acg.world",          pass: "Acg#1234", name: "ACG World" }
];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
let me = null;
try { const id = sessionStorage.getItem("acgUser"); me = USERS.find(u => u.id === id) || null; } catch (e) {}
if (!me) { location.replace("index.html"); return; }

const hr = new Date().getHours();
$("#greeting").textContent = `${hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening"}, ${me.name}`;
$("#navLinks").innerHTML = `
  <li><a class="nav-link" href="Handover.html">Handover</a></li>
  <li><a class="nav-link" href="#about">About Me</a></li>
  <li><button id="themeBtn" class="theme-sw" type="button" role="switch" aria-checked="false" title="Change background"><i class="bi bi-moon-stars-fill"></i><i class="bi bi-sun-fill"></i><span class="knob"></span></button></li>
  <li><button class="btn btn-outline-acg btn-sm" id="out" type="button">Log Out</button></li>`;
$("#out").onclick = () => { try { sessionStorage.removeItem("acgUser"); } catch (e) {} location.href = "index.html"; };

/* white background / black icons switch (remembered in this browser) */
let theme = "dark";
try { theme = localStorage.getItem("acgTheme") || "dark"; } catch (e) {}
const setTheme = t => { document.body.classList.toggle("light", t === "light"); $("#themeBtn").setAttribute("aria-checked", t === "light"); };
setTheme(theme);
$("#themeBtn").onclick = () => { theme = theme === "light" ? "dark" : "light"; setTheme(theme); try { localStorage.setItem("acgTheme", theme); } catch (e) {} };

/* ---------- Dropdown lists (AO = Add option; new items are saved in this browser) ---------- */
const LISTS = {
  atype: ["Laptop", "Desktop", "Thin Client", "Workstation"],
  etype: ["Employee", "Contract Associate"],
  desig: ["Engineer", "Manager", "Assistant Engineer", "Assistant Manager"],
  dept: ["Admin", "Sales", "CEO Office", "Assembly", "Technology Office", "SME", "SCM", "Finance", "Service", "Marketing", "Electronic", "Purchase"],
  company: ["ACG Inspection"],
  loc: [],
  mk: ["Dell", "HP"],                                                   // 2.1 Make (AO for more)
  model: ["Latitude 3420", "EliteBook 640", "Z4 G5", "Latitude 3450", "IPAD PRO13", "ProBook 4g1iR", "ProBook 4g1iR -32GB", "Probook 5g1ir", "Pro 14", "ProBook 4"],   // same as Handover
  proc: ["Core i5 10th Gen", "Core i5 11th Gen", "Core i5 12th Gen", "Core i5 13th Gen", "Core Ultra"],
  ram: ["8 GB", "16 GB", "32 GB", "64GB"],
  stor: ["256 GB SSD", "512 GB SSD", "1 TB SSD", "256 GB SSD + 1 TB HDD", "512 GB SSD + 1 TB HDD"],
  os: ["WIN 11 24H2"],
  dom: ["Acgiworld.com", "Workgroup"],
  acc: ["Bag", "Charger", "Mouse", "Keyboard"],                         // 2.9 (select many)
  em: ["Outlook E3"],
  off: ["O365 Office", "Open Office", "Libre Office"],
  od: ["Yes", "Mapped In D"],
  tm: ["Yes", "Both In Mobile and System"],
  yao: ["Yes"],                        // Yes + AO
  yna: ["Yes", "Not requested"],       // YNA = Yes, Not requested, AO
  yno: ["Yes", "No"],                  // Yes, No, AO
  ymid: ["Yes Mapped In D", "Yes Mapped In C", "No"],                   // 3.3 One Drive
  tvopt: ["Host", "license", "No"]                                      // 3.17 Teamviewer
};
let extra = {};
try { extra = JSON.parse(localStorage.getItem("acgLists") || "{}"); } catch (e) {}
const list = k => [...LISTS[k], ...(extra[k] || [])];

/* ---------- The form: 5 steps, every field has a number (Step.Field) ---------- */
const DOMAIN = "acg-world.com";
const hasOld = v => v.hasOld === "Old and New Asset";
const isEmp = v => v.etype === "Employee";
const row = (no, key, l, k, L, rq = "", both = false) => {
  const col = (c, nm) => {
    const show = c === "o" || both ? hasOld : undefined, req = rq.includes(c);
    if (k === "mandm") return [{ id: `${key}_${c}`, no, k: "pair", show },            // 2.1: Make and Model dropdowns joined into one value
      { id: `${key}_${c}_a`, no, l: `${l} (${nm}): Make`, k: "dd", L: "mk", req, show },
      { id: `${key}_${c}_b`, no, l: `${l} (${nm}): Model`, k: "dd", L: "model", req, show }];
    return [{ id: `${key}_${c}`, no, l: `${l} (${nm})`, k, L, req, show }];
  };
  const cols = [col("o", "Old"), col("n", "New")];
  return { row: 1, no, l, cols, subs: cols.flat() };
};
const sw = (no, key, l, L) => row(no, key, l, "dd", L);

const S = [
  { t: "Asset and User Details", ic: "person-badge", f: [
    { id: "date", no: "1.1", l: "Date", k: "date", req: 1 },
    { id: "atype", no: "1.2", l: "Asset Type", k: "dd", L: "atype", req: 1 },
    { id: "purpose", no: "1.3", l: "Purpose of Asset Installation", k: "radio", o: ["New Asset", "Replacement Asset", "Temporary Asset"], req: 1, full: 1 },
    { id: "dur", no: "1.4", l: "Temporary: duration till (date)", k: "date", req: 1, show: v => v.purpose === "Temporary Asset" },
    { id: "uname", no: "1.5", l: "Username (employee name)", k: "text", req: 1 },
    { id: "etype", no: "1.6", l: "Employee Type", k: "dd", L: "etype", req: 1 },
    { id: "code", no: "1.6b", l: "Employee Code", k: "text", req: 1, show: isEmp },
    { id: "ad", no: "1.7", l: "AD User login", k: "text", req: 1 },
    { id: "email", no: "1.8", l: "Email ID", k: "text", req: 1 },
    { id: "dept", no: "1.9", l: "Department", k: "dd", L: "dept", req: 1 },
    { id: "desig", no: "1.10", l: "Designation", k: "dd", L: "desig", req: 1 },
    { id: "grade", no: "1.11", l: "Grade", k: "text", req: 1 },
    { id: "payroll", no: "1.12", l: "Payroll Company Name", k: "dd", L: "company", req: 1 },
    { id: "loc", no: "1.13", l: "Location", k: "dd", L: "loc", req: 1 }
  ]},
  { t: "Asset Details", ic: "laptop", tbl: ["Old Asset", "New Asset"], oldCol: 1, f: [
    { id: "hasOld", no: "2.0", l: "Is there an Old Asset? (only a switch, not printed)", k: "radio", o: ["New Asset only", "Old and New Asset"], req: 1, full: 1 },
    row("2.1", "mm", "Make & Model", "mandm", null, "on"),
    row("2.2", "sn", "Serial No.", "text", null, "on"),
    row("2.3", "proc", "Processor", "dd", "proc", "n"), row("2.4", "ram", "RAM (Size & No. of RAM)", "dd", "ram", "n"),
    row("2.5", "stor", "Hard disk Type & Size", "dd", "stor", "n"),
    row("2.6", "os", "OS Type & Version", "dd", "os", "n"),
    row("2.7", "host", "Hostname", "text", null, "n"),
    row("2.8", "dom", "Domain name or Workgroup", "dd", "dom", "n"),
    row("2.9", "acc", "Other Hardware Accessories", "chips", "acc", "")
  ]},
  { t: "Software", ic: "windows", tbl: ["Old Asset", "New Asset"], oldCol: 1, mark: 1, f: [
    { sec: "Software Details" },
    sw("3.1", "s1", "Email Client (O365 Outlook/WML/Thunderbird)", "em"),
    sw("3.2", "s2", "O365 Office/Open Office/Libre Office", "off"),
    sw("3.3", "s3", "One Drive installation & configuration", "ymid"),
    sw("3.4", "s4", "MS Teams installation & configuration", "tm"),
    sw("3.5", "s5", "Sophos", "yao"), sw("3.6", "s6", "Disk Encryption", "yao"),
    sw("3.7", "s7", "Global Protect installation & configuration", "yna"), sw("3.8", "s8", "Adobe Reader", "yao"),
    sw("3.9", "s9", "SAP installation & Logon PAD Configuration", "yna"), sw("3.10", "s10", "SAP FTP File Replacement", "yna"),
    sw("3.11", "s11", "DMS Folder creation & access", "yna"), sw("3.12", "s12", "SAM Agent", "yno"),
    sw("3.13", "s13", "Patch Manager", "yno"), sw("3.14", "s14", "Cloud Protect (Depends on User license)", "yno"),
    sw("3.15", "s15", "Pea Zip", "yno"), sw("3.16", "s16", "Browser (Chrome/Mozilla)", "yno"),
    sw("3.17", "s17", "Teamviewer", "tvopt"),
    sw("3.18", "s18", "Cloud Strike", "yno"),
    sw("3.19", "s19", "Z SCALER", "yno"),
    sw("3.19A", "lm", "LogMeIn", "yno"),
    { sec: "Other Software (As per user requirement & HOD Approval)" },
    sw("3.20", "s20", "AutoCAD (Mention Software name & Version)", "yna"), sw("3.21", "s21", "Solid Edge (Version)", "yna"),
    sw("3.22", "s22", "COREL (Version)", "yna"), sw("3.23", "s23", "Adobe Software (Mention software name & Version)", "yna"),
    sw("3.24", "s24", "Eplan (Version)", "yna"), sw("3.25", "s25", "WVD", "yna"), sw("3.26", "s26", "DLP", "yna"),
    sw("3.27", "s27", "Other Software (Mention the Software Name)", "yna")
  ]},
  { t: "Backup and Restore", ic: "cloud-arrow-up", tbl: ["Backup of Current Asset", "Restore on New Asset"], onlyOld: 1, mark: 1, f: [
    row("4.1", "b1", "User Profile Data", "dd", "yno", "", true), row("4.2", "b2", "Internet favourites and bookmarks", "dd", "yno", "", true),
    row("4.3", "b3", "E-mail local address book, archive, and outlook data", "dd", "yno", "", true),
    row("4.4", "b4", "Standard Email Signature", "dd", "yno", "", true), row("4.5", "b5", "Printers/Scanner Details & Configuration", "dd", "yno", "", true),
    row("4.6", "b6", "SAP Login (SAPLOGIN.ini)", "dd", "yno", "", true), row("4.7", "b7", "File server Mapping Details", "dd", "yno", "", true)
  ]},
  { t: "Engineer Details", ic: "pen", f: [       // the User Sign Off part of the form is printed blank, the user fills it by hand
    { id: "eng", no: "5.1", l: "Engineer Name & Sign", k: "text", req: 1 },
    { id: "callid", no: "5.2", l: "IT Helpdesk Call ID", k: "text" }
  ]}
];
const flat = s => s.f.flatMap(x => x.row ? x.subs : x.k ? [x] : []);
const F = {}; S.forEach(s => flat(s).forEach(f => F[f.id] = f));
const V = {}, touched = new Set(), done = [false, false, false, false, false];
let cur = 0, reach = 0, fin = false, lastE = "";

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const dmy = d => d ? d.split("-").reverse().join("-") : "";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const adFrom = n => { const w = n.trim().toLowerCase().split(/\s+/).filter(Boolean); return w.length > 1 ? `${w[0]}.${w[w.length - 1]}` : (w[0] || ""); };

/* ---------- Build the page ---------- */
function ctl(f) {
  if (f.k === "chips") return `<div class="chips" data-id="${f.id}"></div>`;
  if (f.k === "dd") return `<div class="dd" data-id="${f.id}"><button type="button" class="dd-btn"><span>Select</span><i class="bi bi-chevron-down"></i></button><ul class="dd-list"></ul></div>`;
  if (f.k === "radio") return `<div class="rad">${f.o.map(o => `<label><input type="radio" name="${f.id}" value="${o}"><span>${o}</span></label>`).join("")}</div>`;
  return `<input class="form-control" id="${f.id}" type="${f.k === "date" ? "date" : "text"}" autocomplete="off">`;
}
const no = n => `<span class="no">${n}</span>`;
const fld = f => `<div class="fld${f.full ? " full" : ""}" data-f="${f.id}"><label>${no(f.no)}${f.l}${f.req ? '<b class="rq">*</b>' : ""}</label>${ctl(f)}</div>`;
const foot = (i, s) => `<div class="p-foot">
  <div class="clr"><button type="button" class="btn btn-ghost" data-a="clr"><i class="bi bi-eraser"></i>Clear Page</button>
  <button type="button" class="btn btn-ghost danger" data-a="all"><i class="bi bi-trash3"></i>Clear All</button>
  ${s.mark ? '<button type="button" class="btn btn-ghost" data-a="mark"><i class="bi bi-check2-all"></i>Mark all Yes</button>' : ""}</div>
  <div class="nv">${i ? '<button type="button" class="btn btn-ghost nbtn" data-a="prev"><i class="bi bi-arrow-left"></i>Previous</button>' : ""}
  <button type="button" class="btn btn-acg nbtn" data-a="next">${i === 4 ? "Complete" : "Next"}<i class="bi bi-${i === 4 ? "check2-circle" : "arrow-right"}"></i></button></div></div>`;

S.forEach((s, i) => {
  const normals = s.f.filter(x => x.k), rows = s.f.filter(x => !x.k);
  let html = `<h2 class="p-title"><i class="bi bi-${s.ic}"></i>${s.t}<small>Step ${i + 1} of 5</small></h2>`;
  if (s.onlyOld) html += '<div class="note" data-note><i class="bi bi-info-circle"></i>Backup and Restore is needed only when an Old Asset is replaced. Choose "Old and New Asset" in Step 2 to fill it.</div>';
  if (normals.length) html += `<div class="grid">${normals.map(fld).join("")}</div>`;
  if (rows.length) {
    html += `<div class="tbl${s.oldCol ? "" : " "}" data-tbl="${s.oldCol ? "old" : s.onlyOld ? "only" : ""}"><div class="th"></div><div class="th th-old">${s.tbl[0]}</div><div class="th">${s.tbl[1]}</div>`;
    rows.forEach(r => {
      if (r.sec) { html += `<div class="sec">${r.sec}</div>`; return; }
      html += `<div class="lab">${no(r.no)}${r.l}</div>` + r.cols.map(c => c[0].k === "pair"
        ? `<div class="cell pair" data-f="${c[0].id}">${c.slice(1).map(f => `<div class="sub" data-f="${f.id}">${ctl(f)}</div>`).join("")}</div>`
        : `<div class="cell" data-f="${c[0].id}">${ctl(c[0])}</div>`).join("");
    });
    html += "</div>";
  }
  $(`.panel[data-i="${i}"]`).innerHTML = html + foot(i, s);
});
$("#stepper").insertAdjacentHTML("beforeend", S.map((s, i) =>
  `<button type="button" class="st-node" data-i="${i}"><span class="st-c"><b>${i + 1}</b><i class="bi bi-check-lg"></i></span>
   <span class="st-t"><small>Step ${i + 1}</small><strong>${s.t}</strong><em>Done</em></span></button>`).join(""));

/* ---------- Values, auto-fill and visibility ---------- */
const vis = f => !f.show || f.show(V);
const el = id => $(`[data-f="${id}"]`);
const clean = id => el(id).classList.remove("bad");

function put(id, val) {
  const f = F[id]; V[id] = val;
  if (f.k === "pair") return;
  if (f.k === "dd") { const d = $(`.dd[data-id="${id}"]`); $("span", d).textContent = val || "Select"; d.classList.toggle("has", !!val); }
  else if (f.k === "radio") $$(`input[name="${id}"]`).forEach(r => r.checked = r.value === val);
  else if (f.k === "chips") chips(id);
  else $("#" + id).value = val || "";
}
function chips(id) {                          // tap to select many; selected values are printed separated by commas
  const sel = V[id] || [], all = [...list(F[id].L), ...sel.filter(v => !list(F[id].L).includes(v))];
  $(`.chips[data-id="${id}"]`).innerHTML = all.map(v => `<button type="button" class="chip${sel.includes(v) ? " on" : ""}" data-val="${esc(v)}">${esc(v)}</button>`).join("")
    + '<button type="button" class="chip add" data-add="1"><i class="bi bi-plus-lg"></i> AO</button>';
}
function auto(id, val) {                     // fills a field and highlights it; never overrides what you typed
  if (touched.has(id)) return;
  put(id, val); el(id).classList.toggle("auto", Array.isArray(val) ? val.length > 0 : !!val);
}
function edited(id) { touched.add(id); el(id).classList.remove("auto"); clean(id); }
function reset(f) {
  put(f.id, f.id === "date" ? today() : f.id === "eng" ? me.name : f.k === "chips" ? [] : ""); touched.delete(f.id);
  el(f.id).classList.remove("auto", "bad");
}
function derive() {
  const emp = isEmp(V);
  if (V.etype !== lastE) { lastE = V.etype; if (!touched.has("payroll")) put("payroll", emp ? "ACG Inspection" : ""); }
  auto("ad", emp ? (V.code || "").trim() : adFrom(V.uname || ""));
  auto("email", V.uname ? `${adFrom(V.uname)}@${DOMAIN}` : "");
  auto("grade", V.etype && !emp ? "Contract Associate" : "");
  if (emp && !touched.has("payroll")) auto("payroll", "ACG Inspection");
  auto("hasOld", V.purpose === "Replacement Asset" ? "Old and New Asset" : V.purpose ? "New Asset only" : "");
}
function sync() {
  S.forEach(s => flat(s).forEach(f => { el(f.id).hidden = !vis(f); }));
  const old = hasOld(V);
  $$('[data-tbl="old"]').forEach(t => t.classList.toggle("no-old", !old));
  $$('[data-tbl="only"]').forEach(t => { t.hidden = !old; });
  $$("[data-note]").forEach(n => { n.hidden = old; });
}
S.forEach(s => flat(s).forEach(reset));

/* Fill from the last Handover form made in this browser */
let H = null;
try { H = JSON.parse(localStorage.getItem("acgLastHandover") || "null"); } catch (e) {}
if (H && H.name) {
  auto("atype", H.device); auto("uname", H.name); auto("etype", H.etype); if (H.etype === "Employee") auto("code", H.code);
  auto("dept", H.dept); auto("desig", H.desig); auto("payroll", H.company);
  auto("purpose", H.purpose === "Temporary Asset" ? "Temporary Asset" : "New Asset");
  auto("mm_n_a", H.make); auto("mm_n_b", H.model); auto("sn_n", H.serial); auto("proc_n", H.proc); auto("ram_n", H.ram);
  auto("stor_n", H.stor); auto("host_n", H.host); auto("acc_n", H.acc && H.acc !== "-" ? H.acc.split(",").map(t => t.trim()).filter(Boolean) : []);
  lastE = V.etype;
  $("#imp").innerHTML = `Filled from the Handover form of <b>${esc(H.name)}</b>. Green fields were filled automatically and you can edit any of them.`;
  $("#imp").hidden = false;
}
derive(); sync();

/* ---------- Popup (every action uses this) ---------- */
const dlgEl = $("#dlg"), dlg = new bootstrap.Modal(dlgEl);
function ask(o) {
  return new Promise(res => {
    $("#dlgIc").className = "dlg-ic " + (o.type || "");
    $("#dlgIc").innerHTML = `<i class="bi bi-${o.ic || "info-circle"}"></i>`;
    $("#dlgT").textContent = o.t; $("#dlgP").innerHTML = o.p || ""; $("#dlgB").innerHTML = o.body || ""; $("#dlgErr").textContent = "";
    $("#dlgNo").hidden = !!o.hideCancel; $("#dlgNo").textContent = o.no || "Cancel"; $("#dlgOk").textContent = o.ok || "OK";
    let out = o.get ? null : false;
    const ok = () => {
      if (o.get) { const v = o.get(), e = o.check && o.check(v); if (e) { $("#dlgErr").textContent = e; return; } out = v; } else out = true;
      dlg.hide();
    };
    $("#dlgOk").onclick = ok; $("#dlgNo").onclick = () => dlg.hide();
    $("#dlgB").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); ok(); } };
    dlgEl.addEventListener("hidden.bs.modal", () => res(out), { once: true });
    dlgEl.addEventListener("shown.bs.modal", () => { const i = $("input", dlgEl); if (i) i.focus(); }, { once: true });
    dlg.show();
  });
}

/* ---------- Add option (AO): new value first, then login check ---------- */
async function addItem(k, label) {
  const r = await ask({ ic: "plus-circle", t: `Add new option: ${label}`, p: "Type the new value for this list.", ok: "Next",
    body: '<input class="form-control" id="nv" placeholder="New value">',
    get: () => $("#nv").value.trim(), check: v => v ? "" : "Please type a value first." });
  if (!r) return null;
  const old = list(k).find(x => x.toLowerCase() === r.toLowerCase());
  if (old) { await ask({ ic: "info-circle", t: "Already in the list", p: `"${esc(old)}" is already available, so it was selected for you.`, hideCancel: 1 }); return old; }
  for (;;) {
    const c = await ask({ ic: "shield-lock", t: "Login needed to save", p: "Enter your login to add this new option.", ok: "Add Option",
      body: '<input class="form-control mb-2" id="cu" placeholder="Login ID"><input class="form-control" id="cp" type="password" placeholder="Password">',
      get: () => ({ u: $("#cu").value.trim().toLowerCase(), p: $("#cp").value }), check: v => v.u && v.p ? "" : "Enter both Login ID and Password." });
    if (!c) return null;
    if (USERS.some(x => x.id.toLowerCase() === c.u && x.pass === c.p)) break;
    await ask({ type: "err", ic: "x-circle", t: "Wrong login", p: "Login ID or password is wrong.", ok: "Try again", hideCancel: 1 });
  }
  extra[k] = [...(extra[k] || []), r];
  try { localStorage.setItem("acgLists", JSON.stringify(extra)); } catch (e) {}
  await ask({ type: "ok", ic: "check-circle", t: "Option added", p: `"${esc(r)}" is now in the list.`, hideCancel: 1 });
  return r;
}
function fillDD(id) {
  const k = F[id].L;
  $(`.dd[data-id="${id}"] .dd-list`).innerHTML = list(k).map((x, i) => `<li data-v="${i}" class="${V[id] === x ? "sel" : ""}">${V[id] === x ? '<i class="bi bi-check2"></i>' : ""}${esc(x)}</li>`).join("")
    + '<li class="add" data-add="1"><i class="bi bi-plus-circle"></i>Add option (AO)</li>';
}

/* ---------- Events ---------- */
const form = $("#hform");
form.addEventListener("submit", e => e.preventDefault());
const closeDD = () => $$(".dd.open").forEach(d => d.classList.remove("open"));
document.addEventListener("click", e => { if (!e.target.closest(".dd")) closeDD(); });
form.addEventListener("input", e => {
  const id = e.target.id; if (!id || !F[id]) return;
  V[id] = e.target.value; edited(id); derive(); sync();
});
form.addEventListener("change", e => {
  if (e.target.type === "radio") { V[e.target.name] = e.target.value; edited(e.target.name); derive(); sync(); }
});
form.addEventListener("click", async e => {
  const b = e.target.closest(".dd-btn");
  if (b) { const d = b.parentElement, was = d.classList.contains("open"); closeDD(); if (!was) { fillDD(d.dataset.id); d.classList.add("open"); } return; }
  const li = e.target.closest(".dd-list li");
  if (li) {
    const id = li.closest(".dd").dataset.id; closeDD();
    if (li.dataset.add) { const n = await addItem(F[id].L, F[id].l); if (n) { put(id, n); edited(id); derive(); sync(); } }
    else { put(id, list(F[id].L)[+li.dataset.v]); edited(id); derive(); sync(); }
    return;
  }
  const ch = e.target.closest(".chip");
  if (ch) {
    const id = ch.parentElement.dataset.id, k = F[id].L, sel = V[id] || [];
    if (ch.dataset.add) { const n = await addItem(k, "accessory"); if (n && !sel.includes(n)) { V[id] = [...sel, n]; chips(id); edited(id); } }
    else { const v = ch.dataset.val; V[id] = sel.includes(v) ? sel.filter(t => t !== v) : [...sel, v]; chips(id); edited(id); }
    return;
  }
  const a = e.target.closest("[data-a]");
  if (a) ({ next, prev: () => go(cur - 1, -1), clr: clearPage, all: clearAll, mark: markYes })[a.dataset.a]();
});
$("#stepper").addEventListener("click", e => {
  const n = e.target.closest(".st-node"); if (!n) return;
  const i = +n.dataset.i; if (i <= reach) { fin = false; go(i, i < cur ? -1 : 1); }
});

/* ---------- Steps ---------- */
const IC = [["person-badge", "building", "person-vcard", "people", "briefcase", "card-checklist"],
            ["laptop", "pc-display", "cpu", "memory", "hdd", "motherboard"],
            ["windows", "microsoft", "shield-check", "cloud-arrow-down", "browser-chrome", "hdd-network"],
            ["cloud-arrow-up", "folder-check", "hdd", "journal-check", "person-check", "laptop"],
            ["pen", "clipboard-check", "patch-check", "journal-check", "shield-check", "check2-all"]];
function bgIcons(i) {
  const b = $("#bg"); b.classList.add("fade");
  setTimeout(() => {
    b.innerHTML = "";
    for (let k = 0; k < 20; k++) {
      const x = document.createElement("i");
      x.className = `bi bi-${IC[i][k % 6]}` + (k % 5 === 0 ? " red" : "");
      x.style.cssText = `left:${Math.random() * 96}vw;font-size:${28 + Math.random() * 40}px;animation-duration:${22 + Math.random() * 26}s;animation-delay:-${Math.random() * 40}s`;
      b.appendChild(x);
    }
    b.classList.remove("fade");
  }, 350);
}
function paint() {
  $$(".st-node").forEach((n, i) => { n.classList.toggle("done", done[i]); n.classList.toggle("act", i === cur && !fin); });
  $("#stFill").style.width = reach / 4 * 100 + "%";
  $("#ball").style.left = `calc(10% + ${cur * 20}%)`;
}
function go(n, dir = 1) {
  cur = n; reach = Math.max(reach, n); form.style.setProperty("--dir", dir);
  $$(".panel").forEach(p => p.classList.remove("on"));
  $(`.panel[data-i="${n}"]`).classList.add("on");
  document.body.dataset.step = n; bgIcons(n); paint(); sync();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function check(i) {
  const m = [];
  flat(S[i]).forEach(f => {
    if (!vis(f) || !f.req) return;
    if (S[i].onlyOld && !hasOld(V)) return;
    const v = V[f.id]; if (!v || !String(v).trim()) m.push([f.id, `${f.no}  ${f.l}`]);
  });
  return m;
}
async function warn(m) {
  m.forEach(x => el(x[0]).classList.add("bad"));
  await ask({ type: "warn", ic: "exclamation-triangle", t: "Please complete this step", hideCancel: 1,
    p: `These need your attention:<ul class="dl">${m.map(x => `<li>${esc(x[1])}</li>`).join("")}</ul>` });
  const f = $(".bad"); if (f) f.scrollIntoView({ behavior: "smooth", block: "center" });
}
async function next() {
  const m = check(cur); if (m.length) return warn(m);
  done[cur] = true;
  if (cur < 4) go(cur + 1, 1); else finish();
}
async function finish() {
  for (let i = 0; i < 5; i++) { const m = check(i); if (m.length) { done[i] = false; go(i, -1); return warn(m); } }
  fin = true; paint();
  await ask({ type: "ok", ic: "check-circle-fill", t: "Check List completed", hideCancel: 1, ok: "Continue",
    p: "All steps are filled. Choose where to save the PDF, then create it." });
  $$(".panel").forEach(p => p.classList.remove("on")); $("#done").classList.add("on");
  $("#doneTxt").textContent = `${V.uname} | ${V.atype} | ${V.purpose}`;
  window.scrollTo({ top: 0, behavior: "smooth" });
}
async function markYes() {
  if (!await ask({ type: "warn", ic: "check2-all", t: "Mark all as Yes?", ok: "Yes, mark all", no: "Cancel",
    p: `Every dropdown on <b>${S[cur].t}</b> that has a Yes option will be set to Yes. You can change any of them afterwards.` })) return;
  flat(S[cur]).forEach(f => { const y = f.k === "dd" && vis(f) ? list(f.L).find(o => /^yes/i.test(o)) : null; if (y) { put(f.id, y); edited(f.id); } });
  sync();
}
async function clearPage() {
  if (!await ask({ type: "warn", ic: "eraser", t: "Clear this page?", ok: "Yes, clear", no: "Keep",
    p: `Everything on <b>${S[cur].t}</b> will be removed. Date and Engineer name go back to their defaults.` })) return;
  flat(S[cur]).forEach(reset); done[cur] = false; derive(); sync(); paint();
}
async function clearAll() {
  if (!await ask({ type: "err", ic: "trash3", t: "Clear all pages?", ok: "Yes, clear all", no: "Keep",
    p: "All details on all five steps will be removed and you will start from Step 1." })) return;
  S.forEach(s => flat(s).forEach(reset)); $("#imp").hidden = true; lastE = "";
  done.fill(false); reach = 0; fin = false; derive(); sync(); go(0, -1);
}
$("#editBtn").onclick = () => { fin = false; go(4, -1); };
$("#newBtn").onclick = clearAll;

/* ---------- Save the PDF through the Python app (app.py) ---------- */
const API = location.port === "5500" ? "http://localhost:5000" : "";
const x = (v, y = "-") => Array.isArray(v) ? (v.join(", ") || y) : ((v && String(v).trim()) || y);
const payload = () => {
  const old = hasOld(V), two = k => [old ? x(V[k + "_o"]) : "-", x(V[k + "_n"])];
  const mm = c => x([V[`mm_${c}_a`], V[`mm_${c}_b`]].filter(Boolean).join(" "));      // Make + Model in one cell
  const c = { u_name: x(V.uname), u_code: isEmp(V) ? x(V.code) : x(V.etype), u_ad: x(V.ad), u_email: x(V.email), u_dept: x(V.dept),
    u_desig: x(V.desig) + (V.grade && V.grade.trim() ? ", " + V.grade.trim() : ""), u_pay: x(V.payroll), u_loc: x(V.loc) };
  c.a_mm = [old ? mm("o") : "-", mm("n")];
  [["a_sn", "sn"], ["a_proc", "proc"], ["a_ram", "ram"], ["a_hdd", "stor"], ["a_os", "os"], ["a_host", "host"],
   ["a_dom", "dom"], ["a_acc", "acc"]].forEach(([p, k]) => c[p] = two(k));
  for (let i = 1; i <= 27; i++) c["s" + i] = two("s" + i);
  const lm = two("lm");                                    // LogMeIn is printed in the Teamviewer cells
  c.s17 = c.s17.map((t, j) => lm[j] === "-" ? t : (t === "-" ? `LogMeIn: ${lm[j]}` : `${t} / LogMeIn: ${lm[j]}`));
  for (let i = 1; i <= 7; i++) c["b" + i] = old ? [x(V["b" + i + "_o"]), x(V["b" + i + "_n"])] : ["New Asset", "New Asset"];
  return { date: dmy(V.date), atype: V.atype, purpose: V.purpose, dur: V.dur ? "Till " + dmy(V.dur) : "", cells: c,
    engineer: x(V.eng), callid: x(V.callid), name: x(V.uname) };       // User Sign Off is left blank on the PDF
};
const serverHelp = "Make sure the Python app is running (<b>python app.py</b> or start.bat), then try again.";


$("#pickBtn").hidden = true;
$("#savePath").closest(".fld, .form-group, .save-row")?.classList.add("d-none");

$("#dlBtn").onclick = async () => {
  const b = $("#dlBtn"), old = b.innerHTML;
  b.disabled = true;
  b.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Creating PDF...';

  try {
    const r = await fetch(API + "/api/generate-checklist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: payload() })
    });

    if (!r.ok) {
      let message = "Checklist PDF generation failed.";
      try {
        const j = await r.json();
        message = j.error || message;
      } catch (_) {}
      throw new Error(message);
    }

    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Checklist_${(V.uname || "Form").replace(/[^a-z0-9_-]/gi, "_")}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    await ask({
      type: "ok",
      ic: "check-circle",
      t: "PDF downloaded",
      hideCancel: 1,
      p: "Your checklist PDF has been downloaded."
    });
  } catch (e) {
    await ask({
      type: "err",
      ic: "x-circle",
      t: "Could not download PDF",
      hideCancel: 1,
      p: `${esc(e.message)}<br><br>${serverHelp}`
    });
  } finally {
    b.disabled = false;
    b.innerHTML = old;
  }
};

  const b = $("#dlBtn"), old = b.innerHTML;
  b.disabled = true; b.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Creating PDF...';
  try {
    const r = await fetch(API + "/api/generate-checklist", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dir: $("#savePath").value.trim(), data: payload() }) });
    const raw = await r.text();
    let j; try { j = JSON.parse(raw); } catch (e) { throw new Error(`The server did not reply properly (HTTP ${r.status}). ${raw.slice(0, 120) || "Empty reply."}`); }
    if (!j.ok) throw new Error(j.error || "Unknown error");
    await ask({ type: "ok", ic: "check-circle", t: "PDF saved", hideCancel: 1, p: `Your check list was saved here:<br><b>${esc(j.path)}</b>` });
  } catch (e) {
    await ask({ type: "err", ic: "x-circle", t: "Could not save the PDF", hideCancel: 1, p: `${esc(e.message)}<br><br>${serverHelp}` });
  } finally { b.disabled = false; b.innerHTML = old; }
};

go(0); paint();
})();
