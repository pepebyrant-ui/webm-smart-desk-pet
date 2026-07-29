const { app, BrowserWindow, Tray, Menu, ipcMain, dialog, screen } = require('electron');
const fs = require('fs');
const path = require('path');

let zhc_mainWindow;
let zhc_tray;

const zhc_configPath = path.join(app.getPath('userData'), 'pet-config.json');

function zhc_createWindow() {
  zhc_mainWindow = new BrowserWindow({
    width: 300,
    height: 300,
    x: 200,
    y: 200,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    hasShadow: false,
    resizable: false,
    skipTaskbar: true,
    title: '',
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  zhc_mainWindow.on('page-title-updated', (event) => {
    event.preventDefault();
  });

  zhc_mainWindow.loadFile('index.html');
  zhc_mainWindow.setMinimumSize(300, 300);
  zhc_mainWindow.setMaximumSize(300, 300);
  zhc_mainWindow.setIgnoreMouseEvents(false);

  zhc_mainWindow.on('resize', () => {
    zhc_mainWindow.setSize(300, 300);
  });

  zhc_mainWindow.webContents.on('did-finish-load', () => {
    const zhc_config = zhc_loadConfig();
    zhc_mainWindow.webContents.send('zhc_load-config', zhc_config);
  });

  zhc_createTray();
}

function zhc_loadConfig() {
  try {
    if (fs.existsSync(zhc_configPath)) {
      return JSON.parse(fs.readFileSync(zhc_configPath, 'utf-8'));
    }
  } catch (e) {}
  return null;
}

function zhc_createTray() {
  zhc_tray = new Tray(path.join(__dirname, 'icon.png'));
  const zhc_contextMenu = Menu.buildFromTemplate([
    {
      label: '显示/隐藏',
      click: () => {
        if (zhc_mainWindow.isVisible()) zhc_mainWindow.hide();
        else zhc_mainWindow.show();
      }
    },
    {
      label: '设置',
      click: () => {
        zhc_mainWindow.webContents.send('zhc_open-settings');
        zhc_mainWindow.show();
      }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => { zhc_mainWindow.close(); app.quit(); }
    }
  ]);
  zhc_tray.setToolTip('桌宠');
  zhc_tray.setContextMenu(zhc_contextMenu);
}

ipcMain.handle('zhc_save-config', async (event, zhc_configObj) => {
  fs.writeFileSync(zhc_configPath, JSON.stringify(zhc_configObj, null, 2));
  return true;
});

ipcMain.on('zhc_move-window', (event, deltaX, deltaY) => {
  if (!zhc_mainWindow) return;
  if (typeof deltaX !== 'number' || typeof deltaY !== 'number') return;
  if (!isFinite(deltaX) || !isFinite(deltaY)) return;
  const [x, y] = zhc_mainWindow.getPosition();
  const bounds = screen.getPrimaryDisplay().workArea;
  const maxX = bounds.x + bounds.width - 300;
  const maxY = bounds.y + bounds.height - 300;
  let newX = x + deltaX;
  let newY = y + deltaY;
  newX = Math.max(bounds.x, Math.min(newX, maxX));
  newY = Math.max(bounds.y, Math.min(newY, maxY));
  zhc_mainWindow.setPosition(Math.round(newX), Math.round(newY));
});

app.whenReady().then(zhc_createWindow);
app.on('window-all-closed', () => {});