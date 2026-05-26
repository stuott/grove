import { useEffect, useState, useMemo } from "react";
import { useUsers } from "../context/UsersContext";

const emptyTemplates = (allPeople) =>
  Object.fromEntries(allPeople.map((p) => [p.id, { income: [], assets: [], debt: [] }]));

const emptyExclusions = (allPeople) =>
  Object.fromEntries(allPeople.map((p) => [p.id, []]));

function LabelList({ items, onChange, excluded, onToggleExclude }) {
  return (
    <div>
      {items.length === 0 && (
        <p className="text-stone text-sm italic pl-1 mb-2 opacity-60">no entries</p>
      )}
      {items.map((label, i) => {
        const isExcluded = excluded?.includes(label);
        return (
          <div key={i} className="flex gap-2 items-center mb-1.5">
            <input
              type="text"
              value={label}
              onChange={(e) =>
                onChange(items.map((v, j) => (j === i ? e.target.value : v)))
              }
              placeholder="label"
              className="flex-1 bg-cream border border-mist text-bark placeholder-stone text-sm rounded px-2 py-1 focus:outline-none focus:border-moss transition-colors duration-150"
            />
            {onToggleExclude && (
              <button
                onClick={() => onToggleExclude(label)}
                title={
                  isExcluded
                    ? "excluded from savings rate — click to include"
                    : "included in savings rate — click to exclude"
                }
                className={`text-xs w-5 text-center shrink-0 transition-colors duration-150 ${isExcluded ? "text-amber" : "text-stone opacity-40 hover:opacity-80"}`}
              >
                %
              </button>
            )}
            <button
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              className="text-stone opacity-40 hover:opacity-100 hover:text-amber w-5 text-center leading-none text-base shrink-0 transition-all duration-150"
            >
              ×
            </button>
          </div>
        );
      })}
      <button
        onClick={() => onChange([...items, ""])}
        className="text-sm text-stone hover:text-moss border border-mist hover:border-moss rounded px-2 py-0.5 transition-colors duration-150 mt-1"
      >
        + add
      </button>
    </div>
  );
}

function DebtLabelList({ items, onChange, excluded, onToggleExclude }) {
  return (
    <div>
      {items.length === 0 && (
        <p className="text-stone text-sm italic pl-1 mb-2 opacity-60">no entries</p>
      )}
      {items.map((item, i) => {
        const isExcluded = excluded?.includes(item.label);
        const update = (patch) =>
          onChange(items.map((v, j) => (j === i ? { ...v, ...patch } : v)));
        return (
          <div key={i} className="flex gap-2 items-center mb-1.5">
            <input
              type="text"
              value={item.label}
              onChange={(e) => update({ label: e.target.value })}
              placeholder="label"
              className="flex-1 bg-cream border border-mist text-bark placeholder-stone text-sm rounded px-2 py-1 focus:outline-none focus:border-moss transition-colors duration-150"
            />
            <input
              type="number"
              value={item.rate ?? ""}
              onChange={(e) => update({ rate: e.target.value === "" ? null : parseFloat(e.target.value) })}
              placeholder="rate %"
              className="w-16 bg-cream border border-mist text-bark placeholder-stone text-sm rounded px-2 py-1 focus:outline-none focus:border-moss text-right transition-colors duration-150"
            />
            <input
              type="number"
              value={item.period ?? ""}
              onChange={(e) => update({ period: e.target.value === "" ? null : parseInt(e.target.value, 10) })}
              placeholder="mo"
              className="w-14 bg-cream border border-mist text-bark placeholder-stone text-sm rounded px-2 py-1 focus:outline-none focus:border-moss text-right transition-colors duration-150"
            />
            {onToggleExclude && (
              <button
                onClick={() => onToggleExclude(item.label)}
                title={isExcluded ? "excluded from savings rate — click to include" : "included in savings rate — click to exclude"}
                className={`text-xs w-5 text-center shrink-0 transition-colors duration-150 ${isExcluded ? "text-amber" : "text-stone opacity-40 hover:opacity-80"}`}
              >%</button>
            )}
            <button
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              className="text-stone opacity-40 hover:opacity-100 hover:text-amber w-5 text-center leading-none text-base shrink-0 transition-all duration-150"
            >×</button>
          </div>
        );
      })}
      <button
        onClick={() => onChange([...items, { label: "", rate: null, period: null }])}
        className="text-sm text-stone hover:text-moss border border-mist hover:border-moss rounded px-2 py-0.5 transition-colors duration-150 mt-1"
      >+ add</button>
    </div>
  );
}

function TypeSection({ title, accentColor, items, onChange, excluded, onToggleExclude, isDebt }) {
  return (
    <div className="flex-1 min-w-0">
      <div className={`text-xs uppercase tracking-widest mb-3 ${accentColor}`}>
        {title}
        {isDebt && <span className="text-stone text-xs normal-case tracking-normal ml-2 opacity-60">rate % · mo remaining</span>}
      </div>
      {isDebt ? (
        <DebtLabelList items={items} onChange={onChange} excluded={excluded} onToggleExclude={onToggleExclude} />
      ) : (
        <LabelList items={items} onChange={onChange} excluded={excluded} onToggleExclude={onToggleExclude} />
      )}
    </div>
  );
}

function PersonPanel({ displayName, accentColor, accentStyle, data, onChange, excluded, onToggleExclude }) {
  return (
    <div className="flex-1 min-w-0 bg-warm-white border border-mist rounded-[14px] p-5">
      <h2 className={`text-xs uppercase tracking-widest mb-5 ${accentColor}`} style={accentStyle}>
        {displayName}
      </h2>
      <div className="space-y-5">
        <TypeSection
          title="Income Sources"
          accentColor="text-stone"
          items={data.income}
          onChange={(income) => onChange({ ...data, income })}
        />
        <div className="border-t border-mist" />
        <TypeSection
          title="Assets"
          accentColor="text-sage"
          items={data.assets}
          onChange={(assets) => onChange({ ...data, assets })}
          excluded={excluded}
          onToggleExclude={onToggleExclude}
        />
        <div className="border-t border-mist" />
        <TypeSection
          title="Debt"
          accentColor="text-amber"
          items={data.debt}
          onChange={(debt) => onChange({ ...data, debt })}
          isDebt
        />
      </div>
    </div>
  );
}

function SharedPanel({ data, onChange, excluded, onToggleExclude }) {
  return (
    <div className="bg-warm-white border border-mist rounded-[14px] p-5">
      <h2 className="text-stone text-xs uppercase tracking-widest mb-5">
        Shared
      </h2>
      <div className="flex gap-8">
        <TypeSection
          title="Assets"
          accentColor="text-sage"
          items={data.assets}
          onChange={(assets) => onChange({ ...data, assets })}
          excluded={excluded}
          onToggleExclude={onToggleExclude}
        />
        <div className="border-l border-mist" />
        <TypeSection
          title="Debt"
          accentColor="text-amber"
          items={data.debt}
          onChange={(debt) => onChange({ ...data, debt })}
          isDebt
        />
      </div>
    </div>
  );
}

export default function Accounts() {
  const { users, allPeople, loaded: usersLoaded } = useUsers();
  const [templates, setTemplates] = useState({});
  const [exclusions, setExclusions] = useState({});
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState("idle");
  const [importError, setImportError] = useState(null);

  useEffect(() => {
    if (!usersLoaded) return;
    window.budget.getTemplates().then((t) => {
      setTemplates(t || emptyTemplates(allPeople));
      setExclusions((t && t.excludeFromSavingsRate) || emptyExclusions(allPeople));
      setLoading(false);
    });
  }, [usersLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async () => {
    setSaveState("saving");
    await window.budget.saveTemplates({ ...templates, excludeFromSavingsRate: exclusions });
    setSaveState("saved");
    setTimeout(() => setSaveState("idle"), 2000);
  };

  const toggleExclude = (person, label) => {
    setExclusions((prev) => {
      const current = prev[person] || [];
      return {
        ...prev,
        [person]: current.includes(label)
          ? current.filter((l) => l !== label)
          : [...current, label],
      };
    });
  };

  const set = (key) => (data) =>
    setTemplates((prev) => ({ ...prev, [key]: data }));

  return (
    <div className="p-6">
      <div className="text-stone text-xs uppercase tracking-widest mb-2">
        account templates
      </div>

      {(loading || !usersLoaded) ? (
        <div className="text-stone text-sm opacity-60">loading...</div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {users.map((user) => (
              <PersonPanel
                key={user.id}
                displayName={user.name}
                accentColor=""
                accentStyle={{ color: user.color }}
                data={templates[user.id] || { income: [], assets: [], debt: [] }}
                onChange={set(user.id)}
                excluded={exclusions[user.id]}
                onToggleExclude={(label) => toggleExclude(user.id, label)}
              />
            ))}
          </div>
          <SharedPanel
            data={templates.shared || { income: [], assets: [], debt: [] }}
            onChange={set("shared")}
            excluded={exclusions.shared}
            onToggleExclude={(label) => toggleExclude("shared", label)}
          />
          <div className="flex justify-between items-center">
            <div className="flex gap-2 items-center">
              <button
                onClick={async () => {
                  setImportError(null);
                  const result = await window.budget.importTemplates();
                  if (result.success) {
                    setTemplates(result.templates);
                    setExclusions(result.templates.excludeFromSavingsRate || emptyExclusions());
                  } else if (result.error) {
                    setImportError(result.error);
                  }
                }}
                className="px-4 py-1.5 rounded text-sm border border-mist text-stone hover:border-stone hover:text-bark transition-colors duration-150"
              >
                import
              </button>
              <button
                onClick={() => window.budget.exportTemplates()}
                className="px-4 py-1.5 rounded text-sm border border-mist text-stone hover:border-stone hover:text-bark transition-colors duration-150"
              >
                export
              </button>
              {importError && (
                <span className="text-amber text-sm">{importError}</span>
              )}
            </div>
            <button
              onClick={handleSave}
              disabled={saveState === "saving"}
              className={`px-4 py-1.5 rounded text-sm border transition-colors duration-150 ${
                saveState === "saved"
                  ? "border-sage text-sage"
                  : "border-mist text-bark hover:border-moss hover:text-moss"
              }`}
            >
              {saveState === "saved"
                ? "✓ saved"
                : saveState === "saving"
                  ? "saving..."
                  : "save templates"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
