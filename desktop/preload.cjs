const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
	readDatabase: () => ipcRenderer.invoke('database:read'),
	writeDatabase: (data) => ipcRenderer.invoke('database:write', data),
	/** Asks where to save. Returns false when cancelled. */
	saveTextFile: (name, text) => ipcRenderer.invoke('file:save', name, text)
});
