// Entry point: load data, draw the sidebar, route to pages.
import { D, load, parseHash, h, esc, date, closeDrawer, runDefs, PUB } from "./lib.js";
import { runsList, runPage, runTab, sandboxPage } from "./pages/runs.js";
import { sandboxDetail } from "./pages/sandboxes.js";
import { harnessPage } from "./pages/harness.js";
import { rag } from "./pages/rag.js";
import { memorization } from "./pages/memorization.js";
import { log } from "./pages/log.js";
import { backlog } from "./pages/backlog.js";
import { progress } from "./pages/progress.js";
import { overview } from "./pages/overview.js";

// a folder in the sidebar: chevron, label, count; children shown when open
function folder(key, label, href, count, kids, active) {
  const open = localStorage.getItem(`open-${key}`) !== "0";
  return `<div class="tree ${open ? "open" : ""} ${active === key ? "on" : ""}" data-key="${key}" data-href="${href}" role="button" aria-expanded="${open}">
      <span class="chev"><svg width="9" height="9" viewBox="0 0 10 10"><path d="M3 1.5 L7 5 L3 8.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></span><span>${esc(label)}</span><small>${count}</small></div>
    <div class="kids ${open ? "open" : ""}">${kids}</div>`;
}

function side(active) {
  const p = D.project, el = document.getElementById("side");
  const link = (href, label, key, small = "") => `<a class="nl ${key === active ? "on" : ""}" href="${href}">${esc(label)}${small ? `<small>${small}</small>` : ""}</a>`;
  el.innerHTML = `
    <a class="brand" href="#/">${esc(p.name)}</a>
    ${PUB() ? link("#/", "Overview", "overview") : ""}
    ${folder("runs", "Runs", PUB() ? "#/runs" : "#/", runDefs().length, runDefs().map((r) => link(`#/run/${r.id}`, `Run ${r.id}`, `run${r.id}`, PUB() ? "" : date(r.date, { month: "short", day: "numeric" }))).join(""), active)}
    <div class="grp">Reference</div>
    ${link("#/harness", "Harness", "harness", p.harness_versions.find((v) => v.status === "current")?.id || "")}
    ${folder("rag", "Retrieval", "#/rag", D.rag.sources.length, D.rag.sources.map((x) => link(`#/rag/${x.id}`, x.name, `rag-${x.id}`)).join(""), active)}
    ${link("#/memorization", "Memorization", "memorization")}
    <div class="grp">Project</div>
    ${link("#/progress", "Progress", "progress", (p.progress || []).length)}
    ${PUB() ? "" : link("#/backlog", "Backlog", "backlog", (p.backlog || []).filter((x) => x.status === "open" || x.status === "doing").length)}
    ${link("#/log", "Log", "log")}
    <div class="side-foot">
      <div class="row"><span>data</span><span>${date(p.built, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span></div>
      <div class="row"><span>commit</span><span>${p.git}${p.dirty ? "*" : ""}</span></div>
      <div class="row" style="margin-top:6px"><span></span><button class="theme-btn" id="theme">${document.documentElement.dataset.theme === "light" ? "dark mode" : "light mode"}</button></div>
    </div>`;
  // like a folder: closed -> open and go to its page; open on its page -> close; open elsewhere -> go to its page
  el.querySelectorAll(".tree").forEach((t) => (t.onclick = () => {
    const key = t.dataset.key, open = localStorage.getItem(`open-${key}`) !== "0", here = active === key;
    if (!open) localStorage.setItem(`open-${key}`, "1");
    else if (here) localStorage.setItem(`open-${key}`, "0");
    if (!here) location.hash = t.dataset.href; else side(active);
  }));
  el.querySelector("#theme").onclick = () => {
    const t = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = t;
    localStorage.setItem("theme", t);
    route();
  };
}

async function route() {
  const { parts, q } = parseHash();
  const app = document.getElementById("app");
  const head = parts[0] || "";
  closeDrawer();
  side(head === "run" ? `run${parts[1]}` : head === "rag" && parts[1] ? `rag-${parts[1]}` : head || (PUB() ? "overview" : "runs"));
  const page = document.createElement("div");
  page.className = "page";
  app.replaceChildren(page);
  try {
    if (head === "run" && (parts[2] === "events" || parts[2] === "universe")) await runTab(page, +parts[1], parts[2], q);
    else if (head === "run" && parts[2]) await sandboxDetail(page, parts[2], { ...q, rid: parts[1] });
    else if (head === "run") await runPage(page, +parts[1]);
    else if (head === "sandbox") sandboxPage(page, parts[1]);
    else if (head === "harness") await harnessPage(page, parts[1], parts[2] || "", q);
    else if (head === "rag") await rag(page, parts[1]);
    else if (head === "universe" || head === "events") location.replace(`#/run/${runDefs()[0].id}/${head}`);
    else if (head === "memorization") await memorization(page, q);
    else if (head === "log") await log(page, q);
    else if (head === "backlog" && !PUB()) await backlog(page);
    else if (head === "progress") progress(page);
    else if (PUB() && !head) await overview(page);
    else await runsList(page);
  } catch (err) {
    console.error(err);
    page.append(h(`<div class="callout rule"><b>This page could not be drawn.</b> ${esc(err.message)}</div>`));
  }
  window.scrollTo(0, 0);
}

async function main() {
  const [project, runs, ev, companies, ragData, mem] = await Promise.all(
    ["project.json", "runs.json", "events.json", "companies.json", "rag.json", "memorization.json"].map(load));
  Object.assign(D, { project, runs, events: ev, companies, rag: ragData, mem });
  D.eventById = Object.fromEntries(ev.map((e) => [e.id, e]));
  window.addEventListener("hashchange", route);
  document.getElementById("drawer-bg").onclick = closeDrawer;
  route();
}

main().catch((err) => {
  document.getElementById("app").innerHTML = `<div class="page"><div class="callout rule"><b>No data.</b> Run <span class="mono">uv run python site/build.py</span>, then <span class="mono">python3 site/serve.py</span>. (${esc(err.message)})</div></div>`;
});
