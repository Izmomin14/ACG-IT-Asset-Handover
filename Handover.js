
(() => {
"use strict";

/* ---------- Login check ---------- */
const USERS = [
  { id: "Ashok.Vishawakarma", pass: "Acg#123", name: "Ashok Vishwakarma" },
  { id: "Izhar.Momin", pass: "Acg#123", name: "Izhar Momin" },
  { id: "Acg.world", pass: "Acg#1234", name: "ACG World" }
];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let me = null;

try {
  const id = sessionStorage.getItem("acgUser");
  me = USERS.find(u => u.id === id) || null;
} catch (e) {}

if (!me) {
  location.replace("index.html");
  return;
}

const h = new Date().getHours();

$("#greeting").textContent =
  `${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}, ${me.name}`;

$("#navLinks").innerHTML = `
  <li><a class="nav-link" href="checklist.html">Check List</a></li>
  <li><a class="nav-link" href="#about">About Me</a></li>
  <li><button class="btn btn-outline-acg btn-sm" id="out" type="button">Log Out</button></li>`;

$("#out").onclick = () => {
  try {
    sessionStorage.removeItem("acgUser");
  } catch (e) {}

  location.href = "index.html";
};


/* ---------- Dropdown lists ---------- */
const LISTS = {
  desig: ["Engineer", "Manager", "Assistant Engineer", "Assistant Manager"],
  dept: ["Admin", "Sales", "CEO Office", "Assembly", "Technology Office", "SME", "SCM", "Finance", "Service", "Marketing", "Electronic", "Purchase"],
  company: ["ACG Inspection"],
  device: ["Laptop", "Desktop"],
  make: ["Dell", "HP", "Lenovo", "Acer", "Asus"],
  model: ["Latitude 3420", "EliteBook 640", "Z4 G5", "Latitude 3450", "IPAD PRO13", "ProBook 4g1iR", "ProBook 4g1iR -32GB", "Probook 5g1ir", "Pro 14", "ProBook 4"],
  proc: ["Core i5 10th Gen", "Core i5 11th Gen", "Core i5 12th Gen", "Core i5 13th Gen", "Core Ultra"],
  ram: ["8 GB", "16 GB", "32 GB"],
  stor: ["250 GB SSD", "500 GB SSD", "1 TB SSD", "250 GB SSD + 1 TB HDD", "500 GB SSD + 1 TB HDD"],
  yn: ["Yes", "No"],
  pb: ["HP", "Dell", "Portronics"],
  mb: ["Dell", "HP"],
  acc: ["Bag", "Charger"]
};

let extra = {};

try {
  extra = JSON.parse(localStorage.getItem("acgLists") || "{}");
} catch (e) {}

const list = k => [...LISTS[k], ...(extra[k] || [])];


/* ---------- Form definition ---------- */
const S = [
  {
    t: "Employee Details",
    ic: "person-badge",
    f: [
      { id: "purpose", l: "Purpose of Asset Installation", k: "radio", o: ["New Asset", "Temporary Asset"], req: 1, full: 1 },
      { id: "date", l: "Date", k: "date", req: 1 },
      { id: "name", l: "Employee Name", k: "text", req: 1 },
      { id: "etype", l: "Employee Type", k: "radio", o: ["Employee", "Contract Associate"], req: 1 },
      { id: "code", l: "Employee Code", k: "text", req: 1, show: v => v.etype === "Employee" },
      { id: "desig", l: "Designation", k: "dd", L: "desig", req: 1 },
      { id: "dept", l: "Dept.", k: "dd", L: "dept", req: 1 },
      { id: "company", l: "Company Name", k: "dd", L: "company", req: 1 },
      { id: "ad", l: "AD Username", k: "text" }
    ]
  },
  {
    t: "Device Details",
    ic: "laptop",
    f: [
      { id: "device", l: "Device", k: "dd", L: "device", req: 1 },
      { id: "make", l: "Make", k: "dd", L: "make", req: 1 },
      { id: "model", l: "Model", k: "dd", L: "model", req: 1 },
      { id: "serial", l: "Serial Number", k: "text", req: 1 },
      { id: "adapter", l: "Adapter Serial No.", k: "text", show: v => v.device === "Laptop" },
      { id: "proc", l: "Processor", k: "dd", L: "proc", req: 1 },
      { id: "ram", l: "Memory (RAM)", k: "dd", L: "ram", req: 1 },
      { id: "stor", l: "Storage", k: "dd", L: "stor", req: 1 },
      { id: "host", l: "Hostname (type the number only)", k: "host", req: 1 },
      { id: "wstart", l: "Warranty Start", k: "date", req: 1 },
      { id: "wend", l: "Warranty End", k: "date", req: 1 }
    ]
  },
  {
    t: "Accessories and Final Details",
    ic: "keyboard",
    f: [
      { id: "mouse", l: "Mouse", k: "dd", L: "yn", req: 1 },
      { id: "mouseB", l: "Mouse Brand", k: "dd", L: "pb", req: 1, show: v => v.mouse === "Yes" },
      { id: "kb", l: "Keyboard", k: "dd", L: "yn", req: 1 },
      { id: "kbB", l: "Keyboard Brand", k: "dd", L: "pb", req: 1, show: v => v.kb === "Yes" },
      { id: "mon", l: "Monitor", k: "dd", L: "yn", req: 1 },
      { id: "monB", l: "Monitor Make", k: "dd", L: "mb", req: 1, show: v => v.mon === "Yes" },
      { id: "monS", l: "Monitor Serial No.", k: "text", req: 1, show: v => v.mon === "Yes" },
      { id: "acc", l: "Equipment Accessories", k: "chips", L: "acc", full: 1 },
      { id: "po", l: "P.O Number", k: "text" },
      { id: "asset", l: "Asset Code", k: "text" }
    ]
  }
];

const F = {};

S.forEach(s => s.f.forEach(f => F[f.id] = f));

const PRE = {
  Laptop: "INSPOLT",
  Desktop: "INSPODT"
};

const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 6e4)
    .toISOString()
    .slice(0, 10);

const esc = s =>
  String(s ?? "").replace(/[&<>"]/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;"
  }[c]));

const V = {};

let cur = 0;
let reach = 0;
let fin = false;
let adTouched = false;

const done = [false, false, false];


/* ---------- Build the page ---------- */
function fld(f) {
  const r = f.req ? '<b class="rq">*</b>' : "";

  let c;

  if (f.k === "dd") {
    c = `<div class="dd" data-id="${f.id}">
      <button type="button" class="dd-btn">
        <span>Select</span>
        <i class="bi bi-chevron-down"></i>
      </button>
      <ul class="dd-list"></ul>
    </div>`;
  }

  else if (f.k === "radio") {
    c = `<div class="rad">
      ${f.o.map(o => `
        <label>
          <input type="radio" name="${f.id}" value="${o}">
          <span>${o}</span>
        </label>
      `).join("")}
    </div>`;
  }

  else if (f.k === "chips") {
    c = `<div class="chips" data-id="${f.id}"></div>`;
  }

  else if (f.k === "host") {
    c = `<div class="hostbox">
      <span id="hpre">INSPO</span>
      <input class="form-control" id="host"
        inputmode="numeric" maxlength="4" placeholder="e.g. 455">
    </div>`;
  }

  else {
    c = `<input class="form-control" id="${f.id}"
      type="${f.k === "date" ? "date" : "text"}"
      autocomplete="off">`;
  }

  return `
    <div class="fld${f.full ? " full" : ""}" data-f="${f.id}">
      <label>${f.l}${r}</label>
      ${c}
    </div>`;
}

const foot = i => `
  <div class="p-foot">
    <div class="clr">
      <button type="button" class="btn btn-ghost" data-a="clr">
        <i class="bi bi-eraser"></i>Clear Page
      </button>
      <button type="button" class="btn btn-ghost danger" data-a="all">
        <i class="bi bi-trash3"></i>Clear All
      </button>
    </div>
    <div class="nv">
      ${i ? `
        <button type="button" class="btn btn-ghost nbtn" data-a="prev">
          <i class="bi bi-arrow-left"></i>Previous
        </button>` : ""}
      <button type="button" class="btn btn-acg nbtn" data-a="next">
        ${i === 2 ? "Complete" : "Next"}
        <i class="bi bi-${i === 2 ? "check2-circle" : "arrow-right"}"></i>
      </button>
    </div>
  </div>`;

S.forEach((s, i) => {
  $(`.panel[data-i="${i}"]`).innerHTML = `
    <h2 class="p-title">
      <i class="bi bi-${s.ic}"></i>${s.t}
      <small>Step ${i + 1} of 3</small>
    </h2>
    <div class="grid">${s.f.map(fld).join("")}</div>
    ${foot(i)}`;
});

$("#stepper").insertAdjacentHTML(
  "beforeend",
  S.map((s, i) => `
    <button type="button" class="st-node" data-i="${i}">
      <span class="st-c">
        <b>${i + 1}</b>
        <i class="bi bi-check-lg"></i>
      </span>
      <span class="st-t">
        <small>Step ${i + 1}</small>
        <strong>${s.t}</strong>
        <em>Done</em>
      </span>
    </button>
  `).join("")
);


/* ---------- Values and UI ---------- */
const vis = f => !f.show || f.show(V);

const autoAD = () => {
  if (!adTouched) {
    put(
      "ad",
      V.etype === "Employee"
        ? (V.code || "").trim()
        : V.etype
          ? adFrom(V.name || "")
          : ""
    );
  }
};

const adFrom = n => {
  const w = n.trim().toLowerCase().split(/\s+/).filter(Boolean);

  return w.length > 1
    ? `${w[0]}.${w[w.length - 1]}`
    : (w[0] || "");
};

const clean = id =>
  $(`[data-f="${id}"]`).classList.remove("bad");

function put(id, val) {
  const f = F[id];

  V[id] = val;

  if (f.k === "dd") {
    const d = $(`.dd[data-id="${id}"]`);
    $("span", d).textContent = val || "Select";
    d.classList.toggle("has", !!val);
  }

  else if (f.k === "radio") {
    $$(`input[name="${id}"]`).forEach(
      r => r.checked = r.value === val
    );
  }

  else if (f.k === "chips") {
    chips(id);
  }

  else {
    $("#" + id).value = val || "";
  }
}

function chips(id) {
  const sel = V[id] || [];

  $(`.chips[data-id="${id}"]`).innerHTML =
    list(F[id].L).map((x, i) => `
      <button type="button"
        class="chip${sel.includes(x) ? " on" : ""}"
        data-v="${i}">
        ${esc(x)}
      </button>
    `).join("") +
    `<button type="button" class="chip add" data-add="1">
      <i class="bi bi-plus-lg"></i> Add another
    </button>`;
}

function fillDD(id) {
  const k = F[id].L;

  $(`.dd[data-id="${id}"] .dd-list`).innerHTML =
    list(k).map((x, i) => `
      <li data-v="${i}" class="${V[id] === x ? "sel" : ""}">
        ${V[id] === x ? '<i class="bi bi-check2"></i>' : ""}
        ${esc(x)}
      </li>
    `).join("") +
    `<li class="add" data-add="1">
      <i class="bi bi-plus-circle"></i>Add another
    </li>`;
}

function reset(f) {
  put(
    f.id,
    f.id === "date"
      ? today()
      : f.id === "company"
        ? "ACG Inspection"
        : f.k === "chips"
          ? []
          : ""
  );

  clean(f.id);
}

function sync() {
  S.forEach(s => {
    s.f.forEach(f => {
      $(`[data-f="${f.id}"]`).hidden = !vis(f);
    });
  });

  $("#hpre").textContent = PRE[V.device] || "INSPO";
}

S.forEach(s => s.f.forEach(reset));
sync();


/* ---------- Popup ---------- */
const dlgEl = $("#dlg");
const dlg = new bootstrap.Modal(dlgEl);

function ask(o) {
  return new Promise(res => {

    $("#dlgIc").className = "dlg-ic " + (o.type || "");
    $("#dlgIc").innerHTML = `<i class="bi bi-${o.ic || "info-circle"}"></i>`;

    $("#dlgT").textContent = o.t;
    $("#dlgP").innerHTML = o.p || "";
    $("#dlgB").innerHTML = o.body || "";
    $("#dlgErr").textContent = "";

    $("#dlgNo").hidden = !!o.hideCancel;
    $("#dlgNo").textContent = o.no || "Cancel";
    $("#dlgOk").textContent = o.ok || "OK";

    let out = o.get ? null : false;

    const ok = () => {
      if (o.get) {
        const v = o.get();
        const e = o.check && o.check(v);

        if (e) {
          $("#dlgErr").textContent = e;
          return;
        }

        out = v;
      } else {
        out = true;
      }

      dlg.hide();
    };

    $("#dlgOk").onclick = ok;
    $("#dlgNo").onclick = () => dlg.hide();

    $("#dlgB").onkeydown = e => {
      if (e.key === "Enter") {
        e.preventDefault();
        ok();
      }
    };

    dlgEl.addEventListener(
      "hidden.bs.modal",
      () => res(out),
      { once: true }
    );

    dlgEl.addEventListener(
      "shown.bs.modal",
      () => {
        const i = $("input", dlgEl);
        if (i) i.focus();
      },
      { once: true }
    );

    dlg.show();
  });
}


/* ---------- Add another ---------- */
async function addItem(k, label) {

  const r = await ask({
    ic: "plus-circle",
    t: `Add new ${label}`,
    p: "Type the new value for this list.",
    ok: "Next",
    body: '<input class="form-control" id="nv" placeholder="New value">',
    get: () => $("#nv").value.trim(),
    check: v => v ? "" : "Please type a value first."
  });

  if (!r) return null;

  const old = list(k).find(
    x => x.toLowerCase() === r.toLowerCase()
  );

  if (old) {
    await ask({
      ic: "info-circle",
      t: "Already in the list",
      p: `"${esc(old)}" is already available, so it was selected for you.`,
      hideCancel: 1
    });

    return old;
  }

  for (;;) {

    const c = await ask({
      ic: "shield-lock",
      t: "Login needed to save",
      p: "Enter your login to add this new item.",
      ok: "Add Item",
      body: `
        <input class="form-control mb-2" id="cu" placeholder="Login ID">
        <input class="form-control" id="cp" type="password" placeholder="Password">
      `,
      get: () => ({
        u: $("#cu").value.trim().toLowerCase(),
        p: $("#cp").value
      }),
      check: v =>
        v.u && v.p
          ? ""
          : "Enter both Login ID and Password."
    });

    if (!c) return null;

    if (USERS.some(
      x => x.id.toLowerCase() === c.u && x.pass === c.p
    )) {
      break;
    }

    await ask({
      type: "err",
      ic: "x-circle",
      t: "Wrong login",
      p: "Login ID or password is wrong.",
      ok: "Try again",
      hideCancel: 1
    });
  }

  extra[k] = [...(extra[k] || []), r];

  try {
    localStorage.setItem("acgLists", JSON.stringify(extra));
  } catch (e) {}

  await ask({
    type: "ok",
    ic: "check-circle",
    t: "Item added",
    p: `"${esc(r)}" is now in the list.`,
    hideCancel: 1
  });

  return r;
}


/* ---------- Events ---------- */
const form = $("#hform");

const closeDD = () =>
  $$(".dd.open").forEach(d => d.classList.remove("open"));

document.addEventListener("click", e => {
  if (!e.target.closest(".dd")) closeDD();
});

form.addEventListener("input", e => {

  const t = e.target;
  const id = t.id;

  if (!id || !F[id]) return;

  let v = t.value;

  if (id === "host") {
    v = t.value = v.replace(/\D/g, "").slice(0, 4);
  }

  V[id] = v;
  clean(id);

  if (id === "ad") adTouched = true;

  if (id === "name" || id === "code") autoAD();
});

form.addEventListener("change", e => {

  if (e.target.type === "radio") {

    V[e.target.name] = e.target.value;
    clean(e.target.name);

    sync();

    if (e.target.name === "etype") autoAD();
  }
});

form.addEventListener("click", async e => {

  const b = e.target.closest(".dd-btn");

  if (b) {

    const d = b.parentElement;
    const was = d.classList.contains("open");

    closeDD();

    if (!was) {
      fillDD(d.dataset.id);
      d.classList.add("open");
    }

    return;
  }

  const li = e.target.closest(".dd-list li");

  if (li) {

    const d = li.closest(".dd");
    const id = d.dataset.id;

    closeDD();

    if (li.dataset.add) {

      const n = await addItem(F[id].L, F[id].l);

      if (n) {
        put(id, n);
        clean(id);
        sync();
      }

    } else {

      put(id, list(F[id].L)[+li.dataset.v]);
      clean(id);
      sync();
    }

    return;
  }

  const ch = e.target.closest(".chip");

  if (ch) {

    const id = ch.parentElement.dataset.id;
    const k = F[id].L;

    if (ch.dataset.add) {

      const n = await addItem(k, "accessory");

      if (n) {
        V[id] = [...(V[id] || []), n];
        chips(id);
      }

    } else {

      const x = list(k)[+ch.dataset.v];
      const s = V[id] || [];

      V[id] = s.includes(x)
        ? s.filter(y => y !== x)
        : [...s, x];

      chips(id);
    }

    return;
  }

  const a = e.target.closest("[data-a]");

  if (!a) return;

  ({
    next,
    prev: () => go(cur - 1, -1),
    clr: clearPage,
    all: clearAll
  })[a.dataset.a]();
});

$("#stepper").addEventListener("click", e => {

  const n = e.target.closest(".st-node");

  if (!n) return;

  const i = +n.dataset.i;

  if (i <= reach) {
    fin = false;
    go(i, i < cur ? -1 : 1);
  }
});


/* ---------- Steps ---------- */
const IC = [
  ["person-badge", "building", "person-vcard", "people", "briefcase", "card-checklist"],
  ["laptop", "pc-display", "cpu", "memory", "hdd", "motherboard"],
  ["mouse", "keyboard", "display", "headset", "bag", "plug"]
];

function bgIcons(i) {

  const b = $("#bg");

  b.classList.add("fade");

  setTimeout(() => {

    b.innerHTML = "";

    for (let k = 0; k < 20; k++) {

      const el = document.createElement("i");

      el.className =
        `bi bi-${IC[i][k % 6]}` +
        (k % 5 === 0 ? " red" : "");

      el.style.cssText =
        `left:${Math.random() * 96}vw;` +
        `font-size:${28 + Math.random() * 40}px;` +
        `animation-duration:${22 + Math.random() * 26}s;` +
        `animation-delay:-${Math.random() * 40}s`;

      b.appendChild(el);
    }

    b.classList.remove("fade");

  }, 350);
}

function paint() {

  $$(".st-node").forEach((n, i) => {

    n.classList.toggle("done", done[i]);
    n.classList.toggle("act", i === cur && !fin);

  });

  $("#stFill").style.width = reach / 2 * 100 + "%";

  $("#ball").style.left =
    `calc(16.666% + ${cur * 33.333}%)`;
}

function go(n, dir = 1) {

  cur = n;
  reach = Math.max(reach, n);

  form.style.setProperty("--dir", dir);

  $$(".panel").forEach(p => p.classList.remove("on"));

  $(`.panel[data-i="${n}"]`).classList.add("on");

  document.body.dataset.step = n;

  bgIcons(n);
  paint();

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

function check(i) {

  const m = [];

  S[i].f.forEach(f => {

    if (vis(f) && f.req) {

      const v = V[f.id];

      if (!v || !String(v).trim()) {
        m.push([f.id, f.l]);
      }
    }
  });

  if (i === 1) {

    if (V.host && !/^\d{3,4}$/.test(V.host)) {
      m.push(["host", "Hostname number must be 3 or 4 digits"]);
    }

    if (V.wstart && V.wend && V.wend < V.wstart) {
      m.push(["wend", "Warranty End is before Warranty Start"]);
    }
  }

  return m;
}

async function warn(m) {

  m.forEach(x => {
    $(`[data-f="${x[0]}"]`).classList.add("bad");
  });

  await ask({
    type: "warn",
    ic: "exclamation-triangle",
    t: "Please complete this section",
    hideCancel: 1,
    p: `These need your attention:
      <ul class="dl">
        ${m.map(x => `<li>${esc(x[1])}</li>`).join("")}
      </ul>`
  });

  const f = $(".fld.bad");

  if (f) {
    f.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }
}

async function next() {

  const m = check(cur);

  if (m.length) return warn(m);

  done[cur] = true;

  if (cur < 2) {
    go(cur + 1, 1);
  } else {
    finish();
  }
}

async function finish() {

  for (let i = 0; i < 3; i++) {

    const m = check(i);

    if (m.length) {
      done[i] = false;
      go(i, -1);
      return warn(m);
    }
  }

  fin = true;
  paint();

  try {
    localStorage.setItem(
      "acgLastHandover",
      JSON.stringify({
        ...payload(),
        etype: V.etype
      })
    );
  } catch (e) {}

  await ask({
    type: "ok",
    ic: "check-circle-fill",
    t: "Handover form completed",
    hideCancel: 1,
    ok: "Continue",
    p: "All three sections are filled. You can now download the PDF."
  });

  $$(".panel").forEach(p => p.classList.remove("on"));

  $("#done").classList.add("on");

  $("#doneTxt").textContent =
    `${V.name} | ${hostFull()} | Sr no ${V.serial}`;

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

async function clearPage() {

  if (!await ask({
    type: "warn",
    ic: "eraser",
    t: "Clear this page?",
    ok: "Yes, clear",
    no: "Keep",
    p: `Everything on <b>${S[cur].t}</b> will be removed. Date and Company go back to their defaults.`
  })) return;

  S[cur].f.forEach(reset);

  if (cur === 0) adTouched = false;

  done[cur] = false;

  sync();
  paint();
}

async function clearAll() {

  if (!await ask({
    type: "err",
    ic: "trash3",
    t: "Clear all pages?",
    ok: "Yes, clear all",
    no: "Keep",
    p: "All details on all three sections will be removed and you will start from Step 1."
  })) return;

  S.forEach(s => s.f.forEach(reset));

  adTouched = false;

  done.fill(false);
  reach = 0;
  fin = false;

  sync();
  go(0, -1);
}

$("#editBtn").onclick = () => {
  fin = false;
  go(2, -1);
};

$("#newBtn").onclick = clearAll;


/* ---------- PDF generation and browser download ---------- */

// When opened through Flask, use the same website address.
// When opened through VS Code Live Server, use Flask on port 5000.
const API =
  location.port === "5000"
    ? ""
    : "http://localhost:5000";

const hostFull = () =>
  (PRE[V.device] || "INSPO") + (V.host || "");

const dmy = d =>
  d ? d.split("-").reverse().join("-") : "";

const dash = (c, y = "-") =>
  (c && String(c).trim()) || y;


// Data sent to app.py.
const payload = () => ({

  purpose: V.purpose,
  date: dmy(V.date),
  name: V.name.trim(),

  code: V.etype === "Employee"
    ? V.code
    : "Contract Associate",

  desig: V.desig,
  dept: V.dept,
  company: V.company,

  device: V.device,
  make: V.make,
  model: V.model,

  serial: V.serial,

  adapter: V.device === "Laptop"
    ? dash(V.adapter)
    : "-",

  proc: V.proc,
  ram: V.ram,
  stor: V.stor,

  mouse: V.mouse === "Yes"
    ? V.mouseB
    : "-",

  kb: V.kb === "Yes"
    ? V.kbB
    : "-",

  monMake: V.mon === "Yes"
    ? V.monB
    : "-",

  monSerial: V.mon === "Yes"
    ? V.monS
    : "-",

  ad: dash(V.ad),
  host: hostFull(),

  acc: dash((V.acc || []).join(", ")),

  notes: [
    V.po && "PO: " + V.po.trim(),
    V.asset && "Asset Code: " + V.asset.trim()
  ].filter(Boolean).join(" / ") || "-",

  wstart: dmy(V.wstart),
  wend: dmy(V.wend)
});


// Hide old server-folder controls if they still exist in the HTML.
if ($("#pickBtn")) {
  $("#pickBtn").hidden = true;
}

if ($("#savePath")) {
  $("#savePath").hidden = true;
}


// Convert the API response into a downloadable PDF.
async function downloadPDF(endpoint, data, filename) {

  const response = await fetch(API + endpoint, {

    method: "POST",

    headers: {
      "Content-Type": "application/json"
    },

    body: JSON.stringify({
      data: data
    })

  });

  // If Python returns an error, display its message.
  if (!response.ok) {

    let message = `Server error: HTTP ${response.status}`;

    try {
      const errorData = await response.json();

      if (errorData.error) {
        message = errorData.error;
      }

    } catch (e) {}

    throw new Error(message);
  }

  const blob = await response.blob();

  if (!blob.size) {
    throw new Error("The generated PDF is empty.");
  }

  // Check that the server actually returned a PDF.
  if (
    blob.type &&
    !blob.type.includes("pdf") &&
    !blob.type.includes("octet-stream")
  ) {
    throw new Error("The server did not return a valid PDF.");
  }

  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");

  a.href = url;
  a.download = filename;

  document.body.appendChild(a);

  a.click();

  a.remove();

  // Release the temporary browser URL.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}


// Handover PDF download button.
$("#dlBtn").onclick = async () => {

  const b = $("#dlBtn");
  const old = b.innerHTML;

  b.disabled = true;

  b.innerHTML =
    '<span class="spinner-border spinner-border-sm me-2"></span>Creating PDF...';

  try {

    const employee = (
      V.name || "Employee"
    ).trim().replace(/[\\/:*?"<>|]/g, "");

    const filename =
      `${employee || "Employee"}_handover_form.pdf`;

    await downloadPDF(
      "/api/generate",
      payload(),
      filename
    );

    await ask({
      type: "ok",
      ic: "check-circle",
      t: "PDF downloaded",
      hideCancel: 1,
      p: "Your handover form has been downloaded to your device."
    });

  } catch (e) {

    await ask({
      type: "err",
      ic: "x-circle",
      t: "Could not download the PDF",
      hideCancel: 1,
      p: `${esc(e.message)}
        <br><br>
        Make sure the Python app is running locally, or that the deployed backend is available.`
    });

  } finally {

    b.disabled = false;
    b.innerHTML = old;

  }
};


// Start the form.
go(0);
paint();

})();
