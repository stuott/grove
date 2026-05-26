import { useState, useEffect } from 'react'
import { useUsers, USER_COLORS } from '../context/UsersContext'

export default function People() {
  const { users, saveUsers } = useUsers()
  const [local, setLocal] = useState(users)
  const [saveState, setSaveState] = useState('idle')

  useEffect(() => { setLocal(users) }, [users])

  const update = (id, patch) =>
    setLocal(prev => prev.map(u => u.id === id ? { ...u, ...patch } : u))

  const handleAdd = () => {
    const usedColors = local.map(u => u.color)
    const color = USER_COLORS.find(c => !usedColors.includes(c))
      ?? USER_COLORS[local.length % USER_COLORS.length]
    const name = 'New Person'
    const id = `person-${Date.now()}`
    setLocal(prev => [...prev, { id, name, color }])
    setSaveState('idle')
  }

  const handleRemove = (id) => {
    if (local.length <= 1) return
    setLocal(prev => prev.filter(u => u.id !== id))
    setSaveState('idle')
  }

  const handleSave = async () => {
    setSaveState('saving')
    await saveUsers(local)
    setSaveState('saved')
    setTimeout(() => setSaveState('idle'), 2000)
  }

  const isDirty = JSON.stringify(local) !== JSON.stringify(users)

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-5">
        <div className="text-stone text-xs uppercase tracking-widest">people</div>
        <button
          onClick={handleSave}
          disabled={saveState === 'saving' || !isDirty}
          className={`px-4 py-1.5 rounded text-sm border transition-colors duration-150 ${
            saveState === 'saved'
              ? 'border-sage text-sage'
              : isDirty
                ? 'border-mist text-bark hover:border-moss hover:text-moss'
                : 'border-mist text-stone opacity-40 cursor-default'
          }`}
        >
          {saveState === 'saved' ? '✓ saved' : saveState === 'saving' ? 'saving...' : 'save changes'}
        </button>
      </div>

      <div className="space-y-3 max-w-lg">
        {local.map((user) => (
          <div key={user.id} className="bg-warm-white border border-mist rounded-[14px] p-4 flex items-center gap-4">
            {/* Name */}
            <input
              type="text"
              value={user.name}
              onChange={e => update(user.id, { name: e.target.value })}
              className="flex-1 bg-cream border border-mist text-bark text-sm rounded px-3 py-1.5 focus:outline-none focus:border-moss transition-colors duration-150"
            />

            {/* Color picker */}
            <div className="flex items-center gap-1.5">
              {USER_COLORS.map(color => (
                <button
                  key={color}
                  onClick={() => update(user.id, { color })}
                  title={color}
                  className="w-4 h-4 rounded-full transition-transform duration-100 hover:scale-110"
                  style={{
                    background: color,
                    outline: user.color === color ? `2px solid ${color}` : 'none',
                    outlineOffset: 2,
                  }}
                />
              ))}
            </div>

            {/* Delete */}
            <button
              onClick={() => handleRemove(user.id)}
              disabled={local.length <= 1}
              title={local.length <= 1 ? 'at least one person required' : 'remove'}
              className="text-stone opacity-40 hover:opacity-100 hover:text-amber w-5 text-center leading-none text-base shrink-0 transition-all duration-150 disabled:cursor-default disabled:hover:opacity-40 disabled:hover:text-stone"
            >×</button>
          </div>
        ))}

        <button
          onClick={handleAdd}
          className="w-full text-sm text-stone hover:text-moss border border-mist hover:border-moss rounded-[14px] px-4 py-3 transition-colors duration-150"
        >
          + add person
        </button>

        <div className="bg-warm-white border border-mist rounded-[14px] p-4 flex items-center gap-3 opacity-50">
          <span className="flex-1 text-stone text-sm">Shared</span>
          <span className="text-stone text-xs">always present — joint accounts &amp; debts</span>
        </div>
      </div>
    </div>
  )
}
