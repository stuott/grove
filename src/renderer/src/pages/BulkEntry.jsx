import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useUsers } from "../context/UsersContext";

// ─── helpers ──────────────────────────────────────────────────────────────────

function fmtMonthKey(key) {
  const [year, month] = key.split("-");
  return new Date(year, month - 1).toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
  });
}

function fmtMonthFull(key) {
  const [year, month] = key.split("-");
  return new Date(year, month - 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function offsetMonth(key, delta) {
  const [year, month] = key.split("-").map(Number);
  const d = new Date(year, month - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function generateDefaultMonths() {
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
    );
  }
  return months;
}

const SECTIONS = [
  { type: "income", label: "Income", color: "#8C7B6B" },
  { type: "assets", label: "Assets", color: "#6B8F6C" },
  { type: "debt",   label: "Debt",   color: "#C4882A" },
];

function buildRows(templates, people) {
  const rows = [];
  for (const { key: person, label: personLabel } of people) {
    const tmpl = templates[person] || { income: [], assets: [], debt: [] };
    for (const { type, label: typeLabel } of SECTIONS) {
      if ((tmpl[type] || []).length === 0) continue;
      if (person === "shared" && type === "income") continue;
      rows.push({
        type: "section",
        key: `${person}-${type}-hdr`,
        label: `${personLabel} — ${typeLabel}`,
      });
      tmpl[type].forEach((item) => {
        const label = typeof item === "string" ? item : item.label;
        rows.push({
          type: "data",
          key: `${person}-${type}-${label}`,
          person,
          dataType: type,
          label,
        });
      });
    }
  }
  return rows;
}

// ─── memoized cell ────────────────────────────────────────────────────────────

const BulkCell = memo(function BulkCell({
  monthKey, person, dataType, label, value, prevValue, onSetValue,
}) {
  const cur = parseFloat(value) || 0;
  const prev = prevValue !== null ? parseFloat(prevValue) || 0 : null;
  const delta = prev !== null ? cur - prev : null;
  return (
    <td className="px-1 py-1" style={{ minWidth: 90 }}>
      <div className="flex flex-col">
        <input
          type="number"
          value={value}
          onChange={(e) => onSetValue(monthKey, person, dataType, label, e.target.value)}
          placeholder="—"
          className="w-full bg-transparent border border-transparent hover:border-mist focus:border-moss focus:bg-warm-white text-bark text-right text-sm rounded px-2 py-0.5 focus:outline-none placeholder-stone transition-colors duration-150"
        />
        {delta !== null && delta !== 0 && (
          <div
            className={`text-center leading-none pb-0.5 ${delta > 0 ? "text-sage" : "text-amber"}`}
            style={{ fontSize: 10 }}
          >
            {delta > 0 ? "+" : ""}
            {delta.toLocaleString("en-US")}
          </div>
        )}
      </div>
    </td>
  );
});

// ─── import parsing ───────────────────────────────────────────────────────────

function parseMonthKey(raw) {
  if (!raw && raw !== 0) return null;
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}$/.test(s)) return s;
  const serial = parseFloat(s);
  if (!isNaN(serial) && serial > 40000 && !/[a-z]/i.test(s)) {
    const d = new Date(Math.round((serial - 25569) * 86400 * 1000));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  }
  const MONTH_NAMES = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12 };
  const named = s.match(/^(\w{3,})\s+'?(\d{2,4})$/);
  if (named) {
    const m = MONTH_NAMES[named[1].toLowerCase().slice(0, 3)];
    if (m) {
      const y = named[2].length === 2 ? 2000 + parseInt(named[2]) : parseInt(named[2]);
      return `${y}-${String(m).padStart(2, "0")}`;
    }
  }
  const slashed = s.match(/^(\d{1,2})[\/\-](\d{4})$/);
  if (slashed) return `${slashed[2]}-${String(slashed[1]).padStart(2, "0")}`;
  const yearFirst = s.match(/^(\d{4})[\/\-](\d{1,2})$/);
  if (yearFirst) return `${yearFirst[1]}-${String(yearFirst[2]).padStart(2, "0")}`;
  const d = new Date(s);
  if (!isNaN(d)) return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  return null;
}

function normalizePerson(raw, people) {
  if (!raw) return null;
  const r = String(raw).trim().toLowerCase();
  if (r === "shared" || r === "joint" || r === "both" || r === "together") return "shared";
  for (const p of people) {
    const name = p.label.toLowerCase();
    if (r === name || r === name.split(" ")[0] || r === p.key) return p.key;
  }
  return null;
}

function normalizeType(raw) {
  if (!raw) return null;
  const r = String(raw).trim().toLowerCase();
  if (r.includes("income") || r.includes("earn") || r.includes("salary") || r.includes("wage")) return "income";
  if (r.includes("debt") || r.includes("loan") || r.includes("liab") || r.includes("mortgage") || r.includes("credit")) return "debt";
  if (r.includes("asset") || r.includes("account") || r.includes("saving") || r.includes("invest") || r.includes("balance") || r.includes("check") || r.includes("401") || r.includes("ira")) return "assets";
  return null;
}

function parseImportRows(sheetRows, people) {
  if (!sheetRows || sheetRows.length < 2) return { error: "Sheet is empty or has no data rows." };
  let headerIdx = -1;
  let colMap = {};
  for (let i = 0; i < Math.min(5, sheetRows.length); i++) {
    const row = (sheetRows[i] || []).map((c) => String(c ?? "").toLowerCase().trim());
    const monthCol = row.findIndex((h) => h === "month" || h === "date");
    if (monthCol !== -1) {
      headerIdx = i;
      colMap = {
        month:  monthCol,
        person: row.findIndex((h) => ["person","who","name","owner"].includes(h)),
        type:   row.findIndex((h) => ["type","category","kind"].includes(h)),
        label:  row.findIndex((h) => ["label","account","description","item","source"].includes(h)),
        amount: row.findIndex((h) => ["amount","value","balance","total"].includes(h)),
      };
      break;
    }
  }
  if (headerIdx === -1) return { error: "Could not find a header row. Expected a row with columns: Month, Person, Type, Label, Amount." };
  if (colMap.amount === -1) return { error: 'Could not find an "Amount" column in the header row.' };

  const entries = [];
  for (let i = headerIdx + 1; i < sheetRows.length; i++) {
    const row = sheetRows[i];
    if (!row || row.length === 0) continue;
    const monthKey = parseMonthKey(row[colMap.month]);
    if (!monthKey) continue;
    const rawAmount = row[colMap.amount];
    const amount = parseFloat(rawAmount);
    if (isNaN(amount) || rawAmount === "" || rawAmount == null) continue;
    const person = colMap.person >= 0 ? normalizePerson(row[colMap.person], people) : null;
    const type   = colMap.type   >= 0 ? normalizeType(row[colMap.type])     : null;
    const label  = colMap.label  >= 0 ? String(row[colMap.label] ?? "").trim() : "";
    if (!person || !type || !label) continue;
    entries.push({ monthKey, person, type, label, amount });
  }

  if (entries.length === 0) return { error: "No valid data rows found. Check that Person, Type, and Label columns are filled in." };

  const allKeys = [...people.map(p => p.key), "shared"];
  const monthData = {};
  for (const e of entries) {
    if (!monthData[e.monthKey]) {
      monthData[e.monthKey] = Object.fromEntries(
        allKeys.map(k => [k, { income: [], assets: [], debt: [] }])
      );
    }
    if (!monthData[e.monthKey][e.person]) continue;
    const arr = monthData[e.monthKey][e.person][e.type];
    const existing = arr.find((x) => x.label === e.label);
    if (existing) { existing.amount = e.amount; }
    else { arr.push({ id: crypto.randomUUID(), label: e.label, amount: e.amount }); }
  }

  const summary = Object.entries(monthData)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, data]) => {
      let count = 0;
      for (const p of allKeys)
        for (const t of ["income","assets","debt"])
          count += (data[p]?.[t] ?? []).length;
      return { key, label: fmtMonthFull(key), count };
    });

  return { monthData, summary, totalEntries: entries.length };
}

// ─── merge helpers ────────────────────────────────────────────────────────────

function mergeMonthData(existing, imported, allKeys) {
  const result = {};
  for (const person of allKeys) {
    result[person] = {};
    for (const type of ["income","assets","debt"]) {
      const existingItems = existing?.[person]?.[type] ?? [];
      const importedItems = imported?.[person]?.[type] ?? [];
      const merged = existingItems.map((item) => {
        const match = importedItems.find((i) => i.label === item.label);
        return match ? { ...item, amount: match.amount } : item;
      });
      for (const importedItem of importedItems) {
        if (!existingItems.find((i) => i.label === importedItem.label)) merged.push(importedItem);
      }
      result[person][type] = merged;
    }
  }
  return result;
}

// ─── template download ────────────────────────────────────────────────────────

async function downloadTemplate(people) {
  const XLSX = await import("xlsx");
  const month = "2026-01";
  const amounts = [5000, 4200, 6000, 3500, 4800];
  const rows = [["Month","Person","Type","Label","Amount"]];
  people.forEach((p, i) => {
    rows.push([month, p.label, "income", "Salary", amounts[i] ?? 5000]);
    rows.push([month, p.label, "assets", "Checking", 3200]);
    rows.push([month, p.label, "assets", "401k", 45000]);
    rows.push([month, p.label, "debt", "Car Loan", 15000]);
  });
  rows.push([month, "Shared", "assets", "Joint Checking", 5000]);
  rows.push([month, "Shared", "debt", "Mortgage", 350000]);
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [{ wch:12 },{ wch:12 },{ wch:10 },{ wch:22 },{ wch:12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Budget Import");
  XLSX.writeFile(wb, "budget-import-template.xlsx");
}

// ─── component ────────────────────────────────────────────────────────────────

export default function BulkEntry() {
  const { allPeople, loaded: usersLoaded } = useUsers();
  const PEOPLE = useMemo(
    () => allPeople.map(p => ({ key: p.id, label: p.name })),
    [allPeople]
  );
  const allKeys = useMemo(() => PEOPLE.map(p => p.key), [PEOPLE]);

  const [templates, setTemplates] = useState({});
  const [loading, setLoading] = useState(true);
  const [allMonthKeys, setAllMonthKeys] = useState(generateDefaultMonths());
  const [archivedKeys, setArchivedKeys] = useState({});
  const [showArchived, setShowArchived] = useState(false);
  const [values, setValues] = useState({});
  const [saveState, setSaveState] = useState("idle");
  const [importPreview, setImportPreview] = useState(null);
  const [importState, setImportState] = useState("idle");
  const fileInputRef = useRef(null);

  const valuesRef    = useRef(values);
  const monthsRef    = useRef([]);
  const templatesRef = useRef(templates);
  const peopleRef    = useRef(PEOPLE);
  const isDirtyRef   = useRef(false);

  const months = showArchived
    ? allMonthKeys
    : allMonthKeys.filter((k) => !archivedKeys[k]);

  useEffect(() => { valuesRef.current = values; }, [values]);
  useEffect(() => { monthsRef.current = months; }, [months]);
  useEffect(() => { templatesRef.current = templates; }, [templates]);
  useEffect(() => { peopleRef.current = PEOPLE; }, [PEOPLE]);

  useEffect(() => {
    return () => {
      if (!isDirtyRef.current) return;
      const v = valuesRef.current;
      const m = monthsRef.current;
      const t = templatesRef.current;
      const p = peopleRef.current;
      for (const monthKey of m) {
        const mv = v[monthKey];
        if (!mv) continue;
        let hasData = false;
        for (const { key: person } of p)
          for (const { type } of SECTIONS)
            if (Object.values(mv[person]?.[type] || {}).some((val) => parseFloat(val) > 0))
              hasData = true;
        if (!hasData) continue;
        const monthData = {};
        for (const { key: person } of p) {
          monthData[person] = {};
          for (const { type } of SECTIONS) {
            monthData[person][type] = (t[person]?.[type] || []).map((item) => {
              const label = typeof item === "string" ? item : item.label;
              return { id: crypto.randomUUID(), label, amount: parseFloat(mv?.[person]?.[type]?.[label] || "0") || 0 };
            });
          }
        }
        window.budget.saveMonth(monthKey, monthData);
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!usersLoaded) return;
    Promise.all([window.budget.getTemplates(), window.budget.getAllMonths()]).then(([tmpl, allMonths]) => {
      const t = tmpl || Object.fromEntries(allKeys.map(k => [k, { income: [], assets: [], debt: [] }]));
      setTemplates(t);
      const archived = {};
      const monthSet = new Set(generateDefaultMonths());
      Object.entries(allMonths || {}).forEach(([k, m]) => {
        monthSet.add(k);
        if (m._archived) archived[k] = true;
      });
      const sorted = Array.from(monthSet).sort();
      setAllMonthKeys(sorted);
      setArchivedKeys(archived);
      const initial = {};
      sorted.forEach((monthKey) => {
        const monthData = allMonths?.[monthKey];
        if (!monthData) return;
        initial[monthKey] = {};
        for (const { key: person } of PEOPLE) {
          initial[monthKey][person] = { income: {}, assets: {}, debt: {} };
          for (const { type } of SECTIONS) {
            (monthData[person]?.[type] || []).forEach((item) => {
              initial[monthKey][person][type][item.label] = item.amount > 0 ? String(item.amount) : "";
            });
          }
        }
      });
      setValues(initial);
      setLoading(false);
    });
  }, [usersLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const getValue = (monthKey, person, dataType, label) =>
    values[monthKey]?.[person]?.[dataType]?.[label] ?? "";

  const setValue = useCallback((monthKey, person, dataType, label, val) => {
    isDirtyRef.current = true;
    setValues((prev) => ({
      ...prev,
      [monthKey]: {
        ...prev[monthKey],
        [person]: {
          ...prev[monthKey]?.[person],
          [dataType]: { ...prev[monthKey]?.[person]?.[dataType], [label]: val },
        },
      },
    }));
  }, []);

  const handleSave = async () => {
    setSaveState("saving");
    for (const monthKey of months) {
      const mv = values[monthKey];
      if (!mv) continue;
      let hasData = false;
      for (const { key: p } of PEOPLE)
        for (const { type } of SECTIONS)
          if (Object.values(mv[p]?.[type] || {}).some((v) => parseFloat(v) > 0))
            hasData = true;
      if (!hasData) continue;
      const monthData = {};
      for (const { key: person } of PEOPLE) {
        monthData[person] = {};
        for (const { type } of SECTIONS) {
          monthData[person][type] = (templates[person]?.[type] || []).map((item) => {
            const label = typeof item === "string" ? item : item.label;
            return { id: crypto.randomUUID(), label, amount: parseFloat(mv?.[person]?.[type]?.[label] || "0") || 0 };
          });
        }
      }
      await window.budget.saveMonth(monthKey, monthData);
    }
    isDirtyRef.current = false;
    setSaveState("saved");
    setTimeout(() => setSaveState("idle"), 2000);
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    const XLSX = await import("xlsx");
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const wb = XLSX.read(data, { type: "array", cellDates: false });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
        const result = parseImportRows(rows, PEOPLE);
        setImportPreview(result);
      } catch (err) {
        setImportPreview({ error: `Failed to read file: ${err.message}` });
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const applyImport = async () => {
    if (!importPreview?.monthData) return;
    setImportState("applying");
    const mergedMonthData = {};
    for (const [monthKey, importedData] of Object.entries(importPreview.monthData)) {
      const existing = await window.budget.getMonth(monthKey);
      mergedMonthData[monthKey] = mergeMonthData(existing, importedData, allKeys);
      await window.budget.saveMonth(monthKey, mergedMonthData[monthKey]);
    }
    const newMonthKeys = Object.keys(mergedMonthData);
    setAllMonthKeys((prev) => Array.from(new Set([...prev, ...newMonthKeys])).sort());
    setValues((prev) => {
      const next = { ...prev };
      for (const [monthKey, monthData] of Object.entries(mergedMonthData)) {
        next[monthKey] = {};
        for (const { key: person } of PEOPLE) {
          next[monthKey][person] = { income: {}, assets: {}, debt: {} };
          for (const { type } of SECTIONS) {
            (monthData[person]?.[type] || []).forEach((item) => {
              next[monthKey][person][type][item.label] = item.amount > 0 ? String(item.amount) : "";
            });
          }
        }
      }
      return next;
    });
    setImportState("done");
    setTimeout(() => { setImportPreview(null); setImportState("idle"); }, 1500);
  };

  const rows = useMemo(() => buildRows(templates, PEOPLE), [templates, PEOPLE]);
  const hasTemplates = useMemo(() => rows.some((r) => r.type === "data"), [rows]);

  const btnClass = "text-sm text-stone hover:text-bark border border-mist hover:border-stone rounded px-2 py-1 transition-colors duration-150";

  if (loading) return <div className="p-6 text-stone text-sm">loading...</div>

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <span className="text-stone text-xs uppercase tracking-widest">data entry</span>
        <div className="flex items-center gap-2">
          <button onClick={() => setAllMonthKeys((prev) => [offsetMonth(prev[0], -1), ...prev])} className={btnClass}>
            ← earlier
          </button>
          <button onClick={() => setAllMonthKeys((prev) => [...prev, offsetMonth(prev[prev.length - 1], 1)])} className={btnClass}>
            later →
          </button>
          {Object.keys(archivedKeys).length > 0 && (
            <button onClick={() => setShowArchived((v) => !v)} className={btnClass}>
              {showArchived ? "hide archived" : "show archived"}
            </button>
          )}

          <div className="w-px h-4 bg-mist mx-1" />

          <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFileSelect} className="hidden" />
          <button onClick={() => fileInputRef.current?.click()} className={btnClass}>
            ↑ import excel
          </button>
          <button onClick={() => downloadTemplate(PEOPLE)} title="Download a sample .xlsx showing the expected format" className={btnClass}>
            ↓ template
          </button>

          <div className="w-px h-4 bg-mist mx-1" />

          <button
            onClick={handleSave}
            disabled={saveState === "saving"}
            className={`px-4 py-1.5 rounded text-sm border transition-colors duration-150 ${
              saveState === "saved"
                ? "border-sage text-sage"
                : "border-mist text-bark hover:border-moss hover:text-moss"
            }`}
          >
            {saveState === "saved" ? "✓ saved" : saveState === "saving" ? "saving..." : "save all"}
          </button>
        </div>
      </div>

      {/* Import preview */}
      {importPreview && (
        <div className="bg-warm-white border border-mist rounded-[14px] p-5 mb-5">
          <div className="flex items-center justify-between mb-4">
            <span className="text-stone text-xs uppercase tracking-widest">import preview</span>
            <button onClick={() => setImportPreview(null)} className="text-stone opacity-40 hover:opacity-100 text-base leading-none px-1 transition-all duration-150">×</button>
          </div>
          {importPreview.error ? (
            <div className="text-amber text-sm">{importPreview.error}</div>
          ) : importState === "done" ? (
            <div className="text-sage text-sm">✓ Import applied successfully.</div>
          ) : (
            <>
              <p className="text-stone text-sm mb-4">
                Found <span className="text-bark">{importPreview.summary.length} months</span>{" "}
                with <span className="text-bark">{importPreview.totalEntries} entries</span>.
              </p>
              <div className="border border-mist rounded-lg overflow-hidden mb-4">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-mist">
                      <th className="text-left px-3 py-2 text-stone text-xs uppercase tracking-widest font-medium">month</th>
                      <th className="text-right px-3 py-2 text-stone text-xs uppercase tracking-widest font-medium">entries</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importPreview.summary.map((row) => (
                      <tr key={row.key} className="border-b border-mist last:border-0">
                        <td className="px-3 py-2 text-bark">{row.label}</td>
                        <td className="px-3 py-2 text-right text-stone">{row.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex gap-3 justify-end">
                <button onClick={() => setImportPreview(null)} className="px-3 py-1.5 text-sm text-stone hover:text-bark border border-mist rounded transition-colors duration-150">
                  cancel
                </button>
                <button
                  onClick={applyImport}
                  disabled={importState === "applying"}
                  className="px-4 py-1.5 text-sm border border-moss text-moss hover:bg-[rgba(61,90,62,0.08)] rounded transition-colors duration-150"
                >
                  {importState === "applying" ? "applying..." : "apply import"}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Format hint */}
      {!importPreview && (
        <p className="text-stone text-sm mb-4 opacity-60">
          Expected columns: <span className="opacity-100">Month · Person · Type · Label · Amount</span> — download the template for a sample.
        </p>
      )}

      {/* Data entry grid */}
      {!hasTemplates ? (
        <div className="bg-warm-white border border-mist rounded-[14px] p-10 text-center">
          <p className="text-stone text-sm mb-2">no account templates defined</p>
          <p className="text-stone text-sm opacity-60">go to accounts to set up your income, assets, and debt first</p>
        </div>
      ) : (
        <div className="bg-warm-white border border-mist rounded-[14px] overflow-hidden">
          <div className="overflow-x-auto">
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--mist)" }}>
                  <th
                    className="text-left px-4 py-2.5 text-stone text-xs uppercase tracking-widest font-medium bg-warm-white"
                    style={{ minWidth: 180, position: "sticky", left: 0, zIndex: 10 }}
                  >
                    account
                  </th>
                  {months.map((m) => (
                    <th
                      key={m}
                      className={`text-center px-2 py-2.5 text-xs uppercase tracking-widest font-medium bg-warm-white ${archivedKeys[m] ? "text-stone opacity-40" : "text-stone"}`}
                      style={{ minWidth: 90 }}
                    >
                      {fmtMonthKey(m)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  if (row.type === "section") {
                    return (
                      <tr key={row.key} style={{ background: "var(--mist)", borderBottom: "1px solid var(--fern)" }}>
                        <td
                          colSpan={months.length + 1}
                          className="px-4 py-1.5 text-bark uppercase tracking-widest"
                          style={{ fontSize: 12, position: "sticky", left: 0 }}
                        >
                          {row.label}
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={row.key} style={{ borderBottom: "1px solid var(--mist)" }}>
                      <td
                        className="px-4 py-1 text-bark text-sm bg-warm-white"
                        style={{ minWidth: 180, position: "sticky", left: 0, zIndex: 5 }}
                      >
                        {row.label}
                      </td>
                      {months.map((monthKey, monthIdx) => {
                        const prevMonthKey = monthIdx > 0 ? months[monthIdx - 1] : null;
                        return (
                          <BulkCell
                            key={monthKey}
                            monthKey={monthKey}
                            person={row.person}
                            dataType={row.dataType}
                            label={row.label}
                            value={getValue(monthKey, row.person, row.dataType, row.label)}
                            prevValue={prevMonthKey ? getValue(prevMonthKey, row.person, row.dataType, row.label) : null}
                            onSetValue={setValue}
                          />
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
