/* ---------- Fixed logins (edit here only) ---------- */
const USERS = [
  { id: "Ashok.V", pass: "Acg#1234", name: "Ashok Viswakarma" },
  { id: "Izhar.Momin",        pass: "Acg#1234", name: "Izhar Momin" },
  { id: "Tech.F0rce",          pass: "Acg#1234", name: "Guest User" }
];
const SESSION_KEY = "acgUser";

const $ = id => document.getElementById(id);

/* ---------- Session ---------- */
function getUser() {
  try {
    const id = sessionStorage.getItem(SESSION_KEY);
    return USERS.find(u => u.id === id) || null;
  } catch (e) { return null; }
}
function setUser(id) {
  try {
    if (id) sessionStorage.setItem(SESSION_KEY, id);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch (e) {}
}

/* ---------- Greeting and navbar ---------- */
function greetingWord() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function render() {
  const user = getUser();
  $("greeting").textContent = user
    ? `${greetingWord()}, ${user.name}`
    : "Welcome to the ACG IT Asset Portal";

  const intro = `<li><a class="nav-link" href="#intro">Intro</a></li>
       <li><a class="nav-link" href="#offer">What It Offer</a></li>`;
  $("navLinks").innerHTML = user
    ? `${intro}
       <li><a class="nav-link" href="#about">About Me</a></li>
              <li><a class="nav-link" href="Handover.html">Handover</a></li>
       <li><a class="nav-link" href="checklist.html">Check List</a></li>
       <li><button class="btn btn-outline-acg btn-sm" id="logoutBtn" type="button">Log Out</button></li>`
    : `${intro}
       <li><button class="btn btn-acg btn-sm" id="loginBtn" type="button">Log In</button></li>`;

  $("heroLogin").hidden = !!user;
  $("actHandover").hidden = !user;
  $("actChecklist").hidden = !user;
}

/* ---------- Login modal ---------- */
const modal = () => bootstrap.Modal.getOrCreateInstance($("loginModal"));

function openLogin() {
  $("loginForm").reset();
  $("loginError").hidden = true;
  modal().show();
}

$("navLinks").addEventListener("click", e => {
  if (e.target.closest("#loginBtn")) openLogin();
  if (e.target.closest("#logoutBtn")) { setUser(null); render(); }
});
$("heroLogin").addEventListener("click", openLogin);
$("loginModal").addEventListener("shown.bs.modal", () => $("userId").focus());

$("loginForm").addEventListener("submit", e => {
  e.preventDefault();
  const id = $("userId").value.trim().toLowerCase();
  const pass = $("userPass").value;
  const user = USERS.find(u => u.id.toLowerCase() === id && u.pass === pass);
  if (!user) { $("loginError").hidden = false; return; }
  setUser(user.id);
  modal().hide();
  render();
});

/* ---------- Floating IT items in the background ---------- */
(function floatingItems() {
  const icons = ["laptop", "mouse", "keyboard", "display", "headset", "usb-drive",
                 "hdd", "printer", "router", "pc-display", "memory", "cpu", "plug", "webcam"];
  const bg = $("bg");
  for (let i = 0; i < 20; i++) {
    const el = document.createElement("i");
    el.className = `bi bi-${icons[i % icons.length]}` + (i % 5 === 0 ? " red" : "");
    el.style.left = Math.random() * 96 + "vw";
    el.style.fontSize = 28 + Math.random() * 40 + "px";
    el.style.animationDuration = 22 + Math.random() * 26 + "s";
    el.style.animationDelay = -Math.random() * 40 + "s";
    bg.appendChild(el);
  }
})();

render();
setInterval(render, 60000); // keeps the greeting correct as the day moves on

/* ---------- Scroll reveal (feature timeline, summary, about) ---------- */
(function reveal() {
  const words = document.querySelector(".reveal-words");
  if (words) {
    const list = words.textContent.trim().split(/\s+/);
    words.textContent = "";
    list.forEach((w, i) => {
      const s = document.createElement("span");
      s.textContent = w;
      s.style.setProperty("--i", i);
      words.append(s, " ");
    });
  }
  const tp = document.querySelector(".tp-list");
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add("in");
    io.unobserve(e.target);
    if (e.target.classList.contains("tp-item")) {
      const last = [...document.querySelectorAll(".tp-item.in")].pop();
      tp.style.setProperty("--fill", last.offsetTop + 33 + "px"); // line grows to the newest ACG node
    }
  }), { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".tp-item,.fade-up,.reveal-words").forEach(el => io.observe(el));
})();