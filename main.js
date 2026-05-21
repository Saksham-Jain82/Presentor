const { app, BrowserWindow, ipcMain, systemPreferences } = require('electron');
const path = require('path');
const robot = require('robotjs');

async function createWindow() {
    if (process.platform === 'darwin') {
        const status = await systemPreferences.askForMediaAccess('camera');
        console.log('Camera access status:', status);
    }

    const mainWindow = new BrowserWindow({
        width: 800,
        height: 600,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            backgroundThrottling: false
        }
    });

    mainWindow.loadFile('index.html');

    // Open the DevTools for debugging
    mainWindow.webContents.openDevTools();
}

app.whenReady().then(() => {
    createWindow();

    app.on('activate', function () {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') app.quit();
});

// IPC Handler for presence state changes
ipcMain.on('user-presence-changed', (event, action) => {
    if (action === 'play') {
        console.log("Playing media via robotjs...");
        robot.keyTap("audio_play");
    } else if (action === 'pause') {
        console.log("Pausing media via robotjs...");
        robot.keyTap("audio_pause");
    }
});
