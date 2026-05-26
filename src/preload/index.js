import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('budget', {
  getAllMonths: () => ipcRenderer.invoke('budget:getAllMonths'),
  getMonth: (monthKey) => ipcRenderer.invoke('budget:getMonth', { monthKey }),
  saveMonth: (monthKey, data) => ipcRenderer.invoke('budget:saveMonth', { monthKey, data }),
  deleteMonth: (monthKey) => ipcRenderer.invoke('budget:deleteMonth', { monthKey }),
  getTemplates: () => ipcRenderer.invoke('budget:getTemplates'),
  saveTemplates: (templates) => ipcRenderer.invoke('budget:saveTemplates', { templates }),
  exportTemplates: () => ipcRenderer.invoke('budget:exportTemplates'),
  importTemplates: () => ipcRenderer.invoke('budget:importTemplates'),
  setArchived:     (monthKey, isArchived) => ipcRenderer.invoke('budget:setArchived', { monthKey, isArchived }),
  getUsers:        () => ipcRenderer.invoke('budget:getUsers'),
  saveUsers:       (users) => ipcRenderer.invoke('budget:saveUsers', { users }),
  getScenarios:    () => ipcRenderer.invoke('budget:getScenarios'),
  saveScenarios:   (scenarios) => ipcRenderer.invoke('budget:saveScenarios', { scenarios }),
  getPlanSettings: () => ipcRenderer.invoke('budget:getPlanSettings'),
  savePlanSettings:(settings) => ipcRenderer.invoke('budget:savePlanSettings', { settings })
})

contextBridge.exposeInMainWorld('windowControls', {
  minimize: () => ipcRenderer.invoke('window:minimize'),
  maximize: () => ipcRenderer.invoke('window:maximize'),
  close: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  onMaximizedChange: (cb) => {
    ipcRenderer.on('window:maximized', (_, val) => cb(val))
  }
})
