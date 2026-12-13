const STORAGE_KEY = "vardiya_raporlari_v1";

const dateInput = document.getElementById("reportDate");
const gunduzPanel = document.getElementById("tab-gunduz");
const gecePanel = document.getElementById("tab-gece");
const summaryContainer = document.getElementById("singlePageReport");

function todayStr() {
  const now = new Date();
  const tzOffset = now.getTimezoneOffset() * 60000;
  return new Date(now - tzOffset).toISOString().slice(0, 10);
}

dateInput.value = todayStr();

function loadAllData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function saveAllData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function getDayData(dateStr) {
  const all = loadAllData();
  if (!all[dateStr]) {
    all[dateStr] = {
      gunduz: [],
      gece: []
    };
    saveAllData(all);
  }
  return all[dateStr];
}

function updateShiftData(dateStr, shiftKey, shiftArray) {
  const all = loadAllData();
  if (!all[dateStr]) all[dateStr] = { gunduz: [], gece: [] };
  all[dateStr][shiftKey] = shiftArray;
  saveAllData(all);
}

function calcHours(startVal, endVal) {
  const s = parseFloat(startVal);
  const e = parseFloat(endVal);
  if (Number.isNaN(s) || Number.isNaN(e)) return null;
  return +(e - s).toFixed(2);
}

function calcShiftTotals(excavators) {
  let totalTrips = 0;
  let totalHours = 0;

  excavators.forEach((ex) => {
    const h = calcHours(ex.startHours, ex.endHours);
    if (h !== null && h >= 0) totalHours += h;
    (ex.trucks || []).forEach((tr) => {
      const t = parseInt(tr.trips, 10);
      if (!Number.isNaN(t) && t > 0) totalTrips += t;
    });
  });

  return {
    excavatorCount: excavators.length,
    totalTrips,
    totalHours: +totalHours.toFixed(2)
  };
}

function renderShiftEditor(panel, shiftKey, shiftLabel) {
  const dayData = getDayData(dateInput.value);
  const list = dayData[shiftKey] || [];

  panel.innerHTML = `
    <div class="card-header">
      <h2>${shiftLabel} — Ekskavatör ve Kamyon Kayıtları</h2>
      <button class="btn primary" id="addExcavator_${shiftKey}">+ Ekskavatör Ekle</button>
    </div>
    <div id="excavatorList_${shiftKey}"></div>
  `;

  document.getElementById(`addExcavator_${shiftKey}`).addEventListener("click", () => {
    const current = getDayData(dateInput.value)[shiftKey];
    current.push({
      id: Date.now() + Math.random(),
      code: "",
      startHours: "",
      endHours: "",
      trucks: [{ code: "", trips: "" }]
    });
    updateShiftData(dateInput.value, shiftKey, current);
    renderShiftEditor(panel, shiftKey, shiftLabel);
  });

  const listEl = document.getElementById(`excavatorList_${shiftKey}`);

  if (list.length === 0) {
    listEl.innerHTML = `<p>Bu vardiya için henüz ekskavatör eklenmedi. Yukarıdaki <strong>+ Ekskavatör Ekle</strong> butonuyla başlayabilirsin.</p>`;
    return;
  }

  list.forEach((ex, exIndex) => {
    const diff = calcHours(ex.startHours, ex.endHours);
    const exTrips = (ex.trucks || []).reduce((acc, tr) => acc + (parseInt(tr.trips, 10) || 0), 0);

    const card = document.createElement("div");
    card.className = "card";

    card.innerHTML = `
      <div class="card-header">
        <div>
          <strong>Ekskavatör #${exIndex + 1}</strong>
          <span class="badge">Çalışma: ${diff !== null ? diff + " saat" : "-"}</span>
          <span class="badge">Toplam Sefer: ${exTrips}</span>
        </div>
        <button class="btn danger small" data-remove-ex="${ex.id}">Ekskavatörü Sil</button>
      </div>

      <div class="grid-form">
        <div class="field">
          <label>Ekskavatör Kodu</label>
          <input type="text" placeholder="Örn: EX-01" value="${escapeAttr(ex.code)}" data-ex-field="code" data-id="${ex.id}" />
        </div>
        <div class="field">
          <label>Başlangıç Motor Saati</label>
          <input type="number" step="0.1" placeholder="Örn: 12450.5" value="${escapeAttr(ex.startHours)}" data-ex-field="startHours" data-id="${ex.id}" />
        </div>
        <div class="field">
          <label>Bitiş Motor Saati</label>
          <input type="number" step="0.1" placeholder="Örn: 12462.0" value="${escapeAttr(ex.endHours)}" data-ex-field="endHours" data-id="${ex.id}" />
        </div>
      </div>

      <div>
        <div class="card-header" style="border-bottom:none; padding-bottom:4px; margin-bottom:8px;">
          <strong>Çalışan Kamyonlar ve Sefer Sayıları</strong>
          <button class="btn secondary small" data-add-truck="${ex.id}">+ Kamyon Ekle</button>
        </div>
        <div id="trucks_${ex.id}"></div>
      </div>
    `;

    listEl.appendChild(card);

    const trucksEl = card.querySelector(`#trucks_${ex.id}`);
    (ex.trucks || []).forEach((tr, trIndex) => {
      const row = document.createElement("div");
      row.className = "truck-row";
      row.innerHTML = `
        <input type="text" placeholder="Kamyon Kodu (Örn: KM-04)" value="${escapeAttr(tr.code)}" data-tr-id="${ex.id}" data-tr-idx="${trIndex}" data-tr-field="code" />
        <input type="number" min="0" placeholder="Sefer Sayısı" value="${escapeAttr(tr.trips)}" data-tr-id="${ex.id}" data-tr-idx="${trIndex}" data-tr-field="trips" />
        <button class="btn danger small" data-del-tr-id="${ex.id}" data-del-tr-idx="${trIndex}">Sil</button>
      `;
      trucksEl.appendChild(row);
    });
  });

  // Ekskavatör silme
  panel.querySelectorAll("[data-remove-ex]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-remove-ex");
      const updated = getDayData(dateInput.value)[shiftKey].filter((item) => String(item.id) !== String(id));
      updateShiftData(dateInput.value, shiftKey, updated);
      renderShiftEditor(panel, shiftKey, shiftLabel);
    });
  });

  // Kamyon ekleme
  panel.querySelectorAll("[data-add-truck]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-add-truck");
      const current = getDayData(dateInput.value)[shiftKey];
      const target = current.find((item) => String(item.id) === String(id));
      if (target) {
        target.trucks.push({ code: "", trips: "" });
        updateShiftData(dateInput.value, shiftKey, current);
        renderShiftEditor(panel, shiftKey, shiftLabel);
      }
    });
  });

  // Kamyon silme
  panel.querySelectorAll("[data-del-tr-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-del-tr-id");
      const idx = parseInt(btn.getAttribute("data-del-tr-idx"), 10);
      const current = getDayData(dateInput.value)[shiftKey];
      const target = current.find((item) => String(item.id) === String(id));
      if (target) {
        target.trucks.splice(idx, 1);
        updateShiftData(dateInput.value, shiftKey, current);
        renderShiftEditor(panel, shiftKey, shiftLabel);
      }
    });
  });

  // Ekskavatör alan değişiklikleri (anlık kayıt + değişimde başlık/saat güncelleme)
  panel.querySelectorAll("[data-ex-field]").forEach((input) => {
    input.addEventListener("change", () => {
      const id = input.getAttribute("data-id");
      const field = input.getAttribute("data-ex-field");
      const current = getDayData(dateInput.value)[shiftKey];
      const target = current.find((item) => String(item.id) === String(id));
      if (target) {
        target[field] = input.value;
        updateShiftData(dateInput.value, shiftKey, current);
        renderShiftEditor(panel, shiftKey, shiftLabel);
      }
    });
  });

  // Kamyon alan değişiklikleri
  panel.querySelectorAll("[data-tr-field]").forEach((input) => {
    input.addEventListener("change", () => {
      const id = input.getAttribute("data-tr-id");
      const idx = parseInt(input.getAttribute("data-tr-idx"), 10);
      const field = input.getAttribute("data-tr-field");
      const current = getDayData(dateInput.value)[shiftKey];
      const target = current.find((item) => String(item.id) === String(id));
      if (target && target.trucks[idx]) {
        target.trucks[idx][field] = input.value;
        updateShiftData(dateInput.value, shiftKey, current);
        if (field === "trips") {
          renderShiftEditor(panel, shiftKey, shiftLabel);
        }
      }
    });
  });
}

function buildShiftReportHtml(label, excavators) {
  const totals = calcShiftTotals(excavators);

  if (!excavators || excavators.length === 0) {
    return `
      <div class="shift-block">
        <h3 class="shift-title">${label}</h3>
        <p>Bu vardiya için kayıt bulunmuyor.</p>
      </div>
    `;
  }

  const rows = excavators
    .map((ex) => {
      const diff = calcHours(ex.startHours, ex.endHours);
      const trucksText =
        (ex.trucks || [])
          .filter((t) => t.code || t.trips !== "")
          .map((t) => `${escapeHtml(t.code || "-")} (${t.trips || 0} sefer)`)
          .join(", ") || "-";

      const exTrips = (ex.trucks || []).reduce((s, t) => s + (parseInt(t.trips, 10) || 0), 0);

      return `
        <tr>
          <td><strong>${escapeHtml(ex.code || "-")}</strong></td>
          <td>${ex.startHours !== "" ? escapeHtml(ex.startHours) : "-"}</td>
          <td>${ex.endHours !== "" ? escapeHtml(ex.endHours) : "-"}</td>
          <td>${diff !== null ? diff + " saat" : "-"}</td>
          <td>${trucksText}</td>
          <td><strong>${exTrips}</strong></td>
        </tr>
      `;
    })
    .join("");

  return `
    <div class="shift-block">
      <h3 class="shift-title">${label}</h3>
      <table>
        <thead>
          <tr>
            <th>Ekskavatör Kodu</th>
            <th>Başlangıç Saat</th>
            <th>Bitiş Saat</th>
            <th>Çalışma Süresi</th>
            <th>Kamyonlar &amp; Seferler</th>
            <th>Toplam Sefer</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="totals-bar">
        <span>Ekskavatör Sayısı: ${totals.excavatorCount}</span>
        <span>Toplam Çalışma: ${totals.totalHours} saat</span>
        <span>Toplam Sefer: ${totals.totalTrips}</span>
      </div>
    </div>
  `;
}

function renderSinglePageSummary() {
  const d = dateInput.value;
  const dayData = getDayData(d);
  const gTot = calcShiftTotals(dayData.gunduz);
  const nTot = calcShiftTotals(dayData.gece);
  const grandTrips = gTot.totalTrips + nTot.totalTrips;
  const grandHours = +(gTot.totalHours + nTot.totalHours).toFixed(2);

  summaryContainer.innerHTML = `
    <div class="card-header" style="margin-bottom:18px;">
      <div>
        <h2 style="margin:0;">Günlük Vardiya Raporu — ${escapeHtml(d)}</h2>
        <small style="color:var(--muted);">Gündüz ve Gece Vardiyaları Tek Sayfa Görünümü</small>
      </div>
      <div class="badge">Günlük Toplam: ${grandHours} Saat | ${grandTrips} Sefer</div>
    </div>
    ${buildShiftReportHtml("Gündüz Vardiyası", dayData.gunduz)}
    ${buildShiftReportHtml("Gece Vardiyası", dayData.gece)}
  `;
}

function buildPlainTextReport() {
  const d = dateInput.value;
  const dayData = getDayData(d);
  const lines = [`GÜNLÜK VARDİYA RAPORU (${d})`, "========================================"];

  [
    ["GÜNDÜZ VARDİYASI", dayData.gunduz],
    ["GECE VARDİYASI", dayData.gece]
  ].forEach(([title, list]) => {
    lines.push(`\n[${title}]`);
    if (!list.length) {
      lines.push("Kayıt yok.");
      return;
    }
    list.forEach((ex) => {
      const diff = calcHours(ex.startHours, ex.endHours);
      const trucks = (ex.trucks || [])
        .filter((t) => t.code || t.trips !== "")
        .map((t) => `${t.code || "-"}: ${t.trips || 0} sefer`)
        .join(" | ");
      lines.push(
        `- Ekskavatör: ${ex.code || "-"} | Saat: ${ex.startHours || "-"} -> ${ex.endHours || "-"} (${diff !== null ? diff + " sa" : "-"}) | Kamyonlar: ${trucks || "-"}`
      );
    });
    const tot = calcShiftTotals(list);
    lines.push(`Vardiya Toplamı -> Ekskavatör: ${tot.excavatorCount}, Süre: ${tot.totalHours} sa, Sefer: ${tot.totalTrips}`);
  });

  return lines.join("\n");
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttr(str) {
  return escapeHtml(str);
}

// Sekme geçişleri
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));

    btn.classList.add("active");
    const target = btn.getAttribute("data-tab");
    document.getElementById(`tab-${target}`).classList.add("active");

    if (target === "ozet") {
      renderSinglePageSummary();
    } else if (target === "gunduz") {
      renderShiftEditor(gunduzPanel, "gunduz", "Gündüz Vardiyası");
    } else if (target === "gece") {
      renderShiftEditor(gecePanel, "gece", "Gece Vardiyası");
    }
  });
});

dateInput.addEventListener("change", () => {
  renderShiftEditor(gunduzPanel, "gunduz", "Gündüz Vardiyası");
  renderShiftEditor(gecePanel, "gece", "Gece Vardiyası");
  renderSinglePageSummary();
});

document.getElementById("refreshSummaryBtn").addEventListener("click", renderSinglePageSummary);
document.getElementById("printBtn").addEventListener("click", () => window.print());

document.getElementById("copyTextBtn").addEventListener("click", async () => {
  const text = buildPlainTextReport();
  try {
    await navigator.clipboard.writeText(text);
    alert("Rapor metni panoya kopyalandı.");
  } catch {
    alert("Kopyalama başarısız oldu; rapor alanından elle kopyalayabilirsin.");
  }
});

document.getElementById("clearDayBtn").addEventListener("click", () => {
  if (!confirm(`${dateInput.value} tarihine ait tüm gündüz ve gece kayıtları silinsin mi?`)) return;
  const all = loadAllData();
  delete all[dateInput.value];
  saveAllData(all);
  renderShiftEditor(gunduzPanel, "gunduz", "Gündüz Vardiyası");
  renderShiftEditor(gecePanel, "gece", "Gece Vardiyası");
  renderSinglePageSummary();
});

// İlk yükleme
renderShiftEditor(gunduzPanel, "gunduz", "Gündüz Vardiyası");
renderShiftEditor(gecePanel, "gece", "Gece Vardiyası");
renderSinglePageSummary();
