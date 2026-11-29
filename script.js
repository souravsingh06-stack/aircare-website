let data;
const $ = (id) => document.getElementById(id);

function getCategory(aqi) { return data.categories.find(c => aqi <= c.max) || data.categories[5]; }

// Convert a pollutant concentration to a CPCB sub-index (linear interpolation)
function subIndex(pollutant, conc) {
  const limits = data.breakpoints[pollutant];
  const i = limits.findIndex(l => conc <= l);
  if (i < 0) return 500;
  const low = i === 0 ? 0 : limits[i - 1];
  const [a, b] = data.indexRanges[i];
  return Math.round(a + (conc - low) / (limits[i] - low) * (b - a));
}

async function loadAir() {
  const city = data.cities[$("city").value];
  $("status").textContent = "Loading live data…";
  $("status").className = "";
  try {
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}` +
      `&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Server error " + res.status);
    const json = await res.json();
    const c = json.current;

    const aqi = Math.max(subIndex("pm2_5", c.pm2_5), subIndex("pm10", c.pm10));
    const cat = getCategory(aqi);
    $("aqi").textContent = aqi;
    $("aqi").style.color = cat.color;
    $("category").textContent = cat.name;
    $("category").style.background = cat.color;
    $("advice").textContent = cat.advice;
    $("updated").textContent = "Last updated: " + c.time.replace("T", " ") + " (local time)";
    $("card").classList.remove("hidden");
    document.body.style.borderTop = "8px solid " + cat.color;

    const names = { pm2_5: "PM2.5", pm10: "PM10", nitrogen_dioxide: "NO₂", sulphur_dioxide: "SO₂", carbon_monoxide: "CO", ozone: "Ozone" };
    $("pollutants").innerHTML = Object.keys(names)
      .map(k => `<div>${names[k]}<b>${c[k]}</b>${json.current_units[k]}</div>`).join("");
    $("status").textContent = "Showing data for " + city.name;
  } catch (e) {
    $("card").classList.add("hidden");
    $("pollutants").innerHTML = "";
    $("status").className = "error";
    $("status").textContent = "Could not load air quality data (" + e.message + "). Check your internet and try again.";
  }
}

function showTab(key) {
  const h = data.health[key];
  $("tabTitle").textContent = h.title;
  $("tabList").innerHTML = h.tips.map(t => `<li>${t}</li>`).join("");
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("active", b.dataset.tab === key));
}

async function init() {
  try {
    const r = await fetch("data.json");
    data = await r.json();
  } catch (e) {
    $("status").className = "error";
    $("status").textContent = "Could not load data.json. Open this site using VS Code 'Live Server' (not by double-clicking).";
    return;
  }
  $("city").innerHTML = data.cities.map((c, i) => `<option value="${i}">${c.name}</option>`).join("");
  $("city").addEventListener("change", loadAir);
  $("refresh").addEventListener("click", loadAir);
  document.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));
  $("themeBtn").addEventListener("click", () => {
    document.body.classList.toggle("dark");
    $("themeBtn").textContent = document.body.classList.contains("dark") ? "☀️" : "🌙";
  });
  $("scaleList").innerHTML = data.categories.map((c, i) =>
    `<div class="scale-item"><span style="background:${c.color}">${i === 0 ? 0 : data.categories[i - 1].max + 1}–${c.max}</span><div><b>${c.name}</b> – ${c.advice}</div></div>`).join("");
  showTab("asthma");
  loadAir();
  setInterval(loadAir, 15 * 60 * 1000); // auto refresh every 15 minutes
}
init();
