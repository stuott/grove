import { createContext, useContext, useState, useEffect } from 'react'

export const USER_COLORS = [
  '#3D5A3E', '#6B8F6C', '#9AB89B', '#C4882A',
  '#8A8275', '#5C7A8A', '#A07850', '#7A5C8A',
]

const SHARED = { id: 'shared', name: 'Shared', color: '#8A8275' }

const UsersContext = createContext(null)

export const useUsers = () => useContext(UsersContext)

export function UsersProvider({ children }) {
  const [users, setUsers]   = useState([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    window.budget.getUsers().then((u) => {
      setUsers(u ?? [])
      setLoaded(true)
    })
  }, [])

  const saveUsers = async (next) => {
    setUsers(next)
    await window.budget.saveUsers(next)
  }

  const addUser = async (name) => {
    const usedColors = users.map(u => u.color)
    const color = USER_COLORS.find(c => !usedColors.includes(c))
      ?? USER_COLORS[users.length % USER_COLORS.length]
    const id = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
      || `person-${Date.now()}`
    await saveUsers([...users, { id, name, color }])
  }

  const removeUser = async (id) => {
    await saveUsers(users.filter(u => u.id !== id))
  }

  const allPeople = [...users, SHARED]

  return (
    <UsersContext.Provider value={{ users, allPeople, loaded, addUser, removeUser, saveUsers }}>
      {children}
    </UsersContext.Provider>
  )
}
