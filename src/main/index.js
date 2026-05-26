import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'

let dataPath

function migrate(data) {
  if (!data.users) {
    const discovered = new Set()
    for (const month of Object.values(data.months ?? {})) {
      for (const key of Object.keys(month)) {
        if (key !== 'shared' && key !== '_archived') discovered.add(key)
      }
    }
    for (const key of Object.keys(data.templates ?? {})) {
      if (key !== 'shared' && key !== 'excludeFromSavingsRate') discovered.add(key)
    }
    const palette = ['#3D5A3E','#6B8F6C','#9AB89B','#C4882A','#8A8275','#5C7A8A','#A07850','#7A5C8A']
    data.users = Array.from(discovered).map((id, i) => ({
      id,
      name: id.charAt(0).toUpperCase() + id.slice(1),
      color: palette[i % palette.length],
    }))
  }

  const allPeople = [...data.users.map(u => u.id), 'shared']

  for (const month of Object.values(data.months ?? {})) {
    for (const p of allPeople) {
      if (!month[p]) month[p] = { income: [], assets: [], debt: [] }
      if (month[p].accounts !== undefined && month[p].assets === undefined) {
        month[p].assets = month[p].accounts
        delete month[p].accounts
      }
      if (!month[p].assets) month[p].assets = []
      if (!month[p].debt) month[p].debt = []
    }
  }

  if (data.templates) {
    for (const p of allPeople) {
      if (!data.templates[p]) data.templates[p] = { income: [], assets: [], debt: [] }
      if (data.templates[p].accounts !== undefined && data.templates[p].assets === undefined) {
        data.templates[p].assets = data.templates[p].accounts
        delete data.templates[p].accounts
      }
      if (!data.templates[p].assets) data.templates[p].assets = []
      if (!data.templates[p].debt) data.templates[p].debt = []
    }
  }

  if (!data.archived) data.archived = {}
  if (!data.scenarios) data.scenarios = []
  if (!data.planSettings) data.planSettings = {}

  for (const p of allPeople) {
    if (data.templates?.[p]?.debt) {
      data.templates[p].debt = data.templates[p].debt.map(item =>
        typeof item === 'string' ? { label: item, rate: null, period: null } : item
      )
    }
  }

  return data
}

function readData() {
  try {
    if (!existsSync(dataPath)) return { months: {} }
    return migrate(JSON.parse(readFileSync(dataPath, 'utf8')))
  } catch {
    return { months: {} }
  }
}

function writeData(data) {
  mkdirSync(join(dataPath, '..'), { recursive: true })
  writeFileSync(dataPath, JSON.stringify(data, null, 2), 'utf8')
}

function registerIpcHandlers() {
  ipcMain.handle('budget:getAllMonths', () => {
    const data = readData()
    // Auto-archive months older than 6 months
    const now = new Date()
    const cutoff = new Date(now.getFullYear(), now.getMonth() - 6, 1)
    const cutoffKey = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}`
    let dirty = false
    for (const key of Object.keys(data.months)) {
      if (key < cutoffKey && !data.archived[key]) {
        data.archived[key] = true
        dirty = true
      }
    }
    if (dirty) writeData(data)
    const months = {}
    for (const [key, month] of Object.entries(data.months)) {
      months[key] = data.archived[key] ? { ...month, _archived: true } : month
    }
    return months
  })

  ipcMain.handle('budget:setArchived', (_, { monthKey, isArchived }) => {
    const data = readData()
    if (isArchived) {
      data.archived[monthKey] = true
    } else {
      delete data.archived[monthKey]
    }
    writeData(data)
    return { success: true }
  })

  ipcMain.handle('budget:getMonth', (_, { monthKey }) => {
    const data = readData()
    return data.months[monthKey] ?? null
  })

  ipcMain.handle('budget:saveMonth', (_, { monthKey, data: monthData }) => {
    const data = readData()
    data.months[monthKey] = monthData
    writeData(data)
    return { success: true }
  })

  ipcMain.handle('budget:deleteMonth', (_, { monthKey }) => {
    const data = readData()
    delete data.months[monthKey]
    writeData(data)
    return { success: true }
  })

  ipcMain.handle('budget:getTemplates', () => {
    return readData().templates ?? null
  })

  ipcMain.handle('budget:saveTemplates', (_, { templates }) => {
    const data = readData()
    data.templates = templates
    writeData(data)
    return { success: true }
  })

  ipcMain.handle('budget:exportTemplates', async () => {
    const templates = readData().templates ?? null
    if (!templates) return { success: false, error: 'no templates' }
    const { filePath, canceled } = await dialog.showSaveDialog({
      title: 'Export Templates',
      defaultPath: 'budget-templates.json',
      filters: [{ name: 'JSON', extensions: ['json'] }]
    })
    if (canceled || !filePath) return { success: false, canceled: true }
    writeFileSync(filePath, JSON.stringify(templates, null, 2), 'utf8')
    return { success: true }
  })

  ipcMain.handle('budget:getScenarios', () => readData().scenarios ?? [])

  ipcMain.handle('budget:saveScenarios', (_, { scenarios }) => {
    const data = readData()
    data.scenarios = scenarios
    writeData(data)
    return { success: true }
  })

  ipcMain.handle('budget:getUsers', () => readData().users ?? [])

  ipcMain.handle('budget:saveUsers', (_, { users }) => {
    const data = readData()
    data.users = users
    writeData(data)
    return { success: true }
  })

  ipcMain.handle('budget:getPlanSettings', () => readData().planSettings ?? {})

  ipcMain.handle('budget:savePlanSettings', (_, { settings }) => {
    const data = readData()
    data.planSettings = settings
    writeData(data)
    return { success: true }
  })

  ipcMain.handle('budget:importTemplates', async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
      title: 'Import Templates',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile']
    })
    if (canceled || !filePaths.length) return { success: false, canceled: true }
    try {
      const templates = JSON.parse(readFileSync(filePaths[0], 'utf8'))
      return { success: true, templates }
    } catch {
      return { success: false, error: 'invalid file' }
    }
  })
}

function registerWindowControlHandlers(win) {
  ipcMain.handle('window:minimize', () => win.minimize())
  ipcMain.handle('window:maximize', () => {
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  ipcMain.handle('window:close', () => win.close())
  ipcMain.handle('window:isMaximized', () => win.isMaximized())

  win.on('maximize', () => win.webContents.send('window:maximized', true))
  win.on('unmaximize', () => win.webContents.send('window:maximized', false))
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    show: false,
    backgroundColor: '#131110',
    icon: join(__dirname, '../../icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false
    }
  })

  win.once('ready-to-show', () => win.show())

  registerWindowControlHandlers(win)

  if (process.env.NODE_ENV === 'development' && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  dataPath = join(app.getPath('userData'), 'budget-data.json')
  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
