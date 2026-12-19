'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const listeners = { esc: [], focus: [] };
ipcRenderer.on('desktop:esc', () => listeners.esc.forEach((f) => f()));
ipcRenderer.on('desktop:focus', (_e, on) => listeners.focus.forEach((f) => f(on)));

contextBridge.exposeInMainWorld('__7pmDesktop', {
  platform: process.platform,
  loadSave: () => ipcRenderer.invoke('save:load'),
  saveSet: (key, value) => ipcRenderer.invoke('save:set', key, value),
  // 설정 메뉴: 전체화면·창 크기 (메인 프로세스가 값을 검증한다)
  getWindowState: () => ipcRenderer.invoke('desktop:getWindowState'),
  setFullScreen: (on) => ipcRenderer.invoke('desktop:setFullScreen', !!on),
  setWindowSize: (w, h) => ipcRenderer.invoke('desktop:setWindowSize', w, h),
  quitConfirm: () => ipcRenderer.invoke('app:quitConfirm'),
  onEsc: (f) => { listeners.esc.push(f); },
  onFocus: (f) => { listeners.focus.push(f); },
  steam: {
    available: ipcRenderer.sendSync('steam:available'),
    unlock: (id) => ipcRenderer.invoke('steam:unlock', String(id)),
  },
});
