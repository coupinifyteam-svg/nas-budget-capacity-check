import { estimateNas } from "./nas-budget.mjs?v=20261213";

const form = document.querySelector("form");
const fields = form.elements;
const modes = document.querySelectorAll("[data-mode]");
const el = id => document.getElementById(id);
const text = (id, value) => { el(id).textContent = value; };
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const money = cents => usd.format(cents / 100);
const cents = key => Math.round(fields[key].valueAsNumber * 100);
let selected = "raid1";

function update() {
  const invalid = !form.checkValidity();
  el("breakdown").hidden = invalid;
  el("status").hidden = invalid;
  for (const button of modes) {
    button.setAttribute("aria-pressed", button.dataset.mode === selected);
  }
  if (invalid) {
    for (const key of ["basic","raid1","basic-unit","raid1-unit"]) text(key, "—");
    text("delta", "Check the highlighted fields. Enter zero for any costs that do not apply.");
    return;
  }
  const common = {
    budgetCents: cents("budget"), enclosureCents: cents("enclosure"),
    pricePerDriveCents: cents("price"), capacityPerDriveTB: fields.tb.valueAsNumber,
    shippingCents: cents("ship"), accessoryCents: cents("extras"), taxBps: cents("rate")
  };
  const results = {};
  for (const mode of ["basic", "raid1"]) {
    const r = results[mode] = estimateNas({ ...common, mode });
    text(mode, money(r.totalCents));
    text(mode + "-unit", money(r.perTBCents) + " / TB");
  }
  const r = results[selected];
  const extra = results.raid1.totalCents - results.basic.totalCents;
  text("delta", (extra ? "RAID 1 costs " + money(extra) + " more." : "Both setups cost the same.") +
    " Both give you " + r.usableTB + " TB before overhead.");
  const name = selected === "basic" ? "One drive" : "RAID 1";
  const left = r.headroomCents;
  text("status", name + (left === 0 ? " is exactly on budget" :
    " is " + money(Math.abs(left)) + (left < 0 ? " over budget" : " under budget")));
  el("status").classList.toggle("over", left < 0);
  text("focus", name + " cost breakdown");
  const parts = [common.enclosureCents, r.driveCostCents, common.shippingCents + common.accessoryCents, r.taxCents];
  document.querySelectorAll(".bar i").forEach((bar, i) => {
    bar.style.width = 100 * parts[i] / (r.totalCents || 1) + "%";
    text("cost" + i, money(parts[i]));
  });
  text("metric0", r.usableTB + " TB (" + (r.usableTiB < .005 ? "<0.01" : r.usableTiB.toFixed(2)) + " TiB)");
  text("metric1", r.rawTB + " TB");
  text("metric2", r.minOverageCents ? "Short " + money(r.minOverageCents) + " even at $0" : money(r.enclosureBudgetCents));
}

const results = el("results");
const guide = results.querySelector(".guide");
const breakdown = el("breakdown");
const clearance = 96;
const gap = 12;
let compared = false;

// Reserve the bottom of the screen for the Read the Docs flyout.
function arrangeResults(reveal) {
  if (breakdown.hidden) return;
  const height = document.documentElement.clientHeight;
  const moved = guide.nextElementSibling === breakdown;
  const fullHeight = results.getBoundingClientRect().height - (moved ? gap : 0);
  const compact = fullHeight + clearance > height;
  if (compact !== moved) {
    const focused = document.activeElement === guide;
    results.insertBefore(guide, compact ? breakdown : null);
    guide.style.marginBottom = compact ? gap + "px" : "";
    if (focused) guide.focus({ preventScroll: true });
  }
  if (!reveal) return;
  results.style.scrollMarginBottom = clearance + "px";
  results.scrollIntoView({ block: compact ? "start" : "nearest" });
  // In landscape even the summary and link may not fit above the flyout.
  if (guide.getBoundingClientRect().bottom > height - clearance + 1) {
    guide.style.scrollMarginBottom = clearance + "px";
    guide.scrollIntoView({ block: "end" });
  }
}

window.addEventListener("resize", () => {
  if (!compared) return;
  const box = results.getBoundingClientRect();
  const visible = box.bottom > 0 && box.top < document.documentElement.clientHeight;
  arrangeResults(visible && results.contains(document.activeElement));
});

form.addEventListener("input", update);
form.addEventListener("reset", () => { selected = "raid1"; requestAnimationFrame(update); });
form.addEventListener("submit", event => {
  event.preventDefault();
  update();
  compared = true;
  results.focus({ preventScroll: true });
  arrangeResults(true);
});
for (const button of modes) button.onclick = () => { selected = button.dataset.mode; update(); };
form.querySelector("[type=submit]").disabled = false;
update();
