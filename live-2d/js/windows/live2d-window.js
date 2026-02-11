const { BrowserWindow, screen } = require('electron');
const path = require('path');

/**
 * Live2D渲染窗口创建函数
 * 负责创建和配置Live2D显示窗口
 */
function createLive2DWindow() {
    const primaryDisplay = screen.getPrimaryDisplay();
    const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;

    const live2dWindow = new BrowserWindow({
        width: screenWidth,
        height: screenHeight,
        transparent: true,
        frame: false,
        alwaysOnTop: true,
        backgroundColor: '#00000000',
        hasShadow: false,
        focusable: true,
        type: 'desktop',
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            enableRemoteModule: true,
            zoomFactor: 1.0,
            enableWebSQL: true
        },
        resizable: true,
        movable: true,
        skipTaskbar: true,
        maximizable: false,
    });

    // 设置窗口属性
    live2dWindow.setAlwaysOnTop(true, 'screen-saver');
    live2dWindow.setIgnoreMouseEvents(true, { forward: true });
    live2dWindow.setMenu(null);
    live2dWindow.setPosition(0, 0);

    // 加载Live2D界面
    live2dWindow.loadFile(path.join(__dirname, '../../index.html'));

    // 防止窗口最小化
    live2dWindow.on('minimize', (event) => {
        event.preventDefault();
        live2dWindow.restore();
    });

    // 限制窗口移动范围
    live2dWindow.on('will-move', (event, newBounds) => {
        const { width, height } = primaryDisplay.workAreaSize;
        if (newBounds.x < 0 || newBounds.y < 0 || 
            newBounds.x + newBounds.width > width || 
            newBounds.y + newBounds.height > height) {
            event.preventDefault();
        }
    });

    // 确保窗口始终保持最前
    live2dWindow.on('blur', () => {
        ensureTopMost(live2dWindow);
    });

    // 定期检查并确保窗口最前
    setInterval(() => {
        ensureTopMost(live2dWindow);
    }, 1000);

    return live2dWindow;
}

/**
 * 确保窗口保持最前
 */
function ensureTopMost(win) {
    if (win && !win.isDestroyed() && !win.isAlwaysOnTop()) {
        win.setAlwaysOnTop(true, 'screen-saver');
    }
}

module.exports = { createLive2DWindow };