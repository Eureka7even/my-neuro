const { BrowserWindow, ipcMain, app } = require('electron');
const path = require('path');
const fs = require('fs');

/**
 * 配置管理主窗口类
 * 负责创建和管理配置器主界面，集成Live2D控制功能
 */
class ConfigMainWindow {
    constructor() {
        this.mainWindow = null;
        this.live2dWindow = null;
        this.config = {};
        this.configPath = path.join(app.getAppPath(), 'config.json');
        
        // 初始化配置
        this.loadConfig();
        
        // 绑定IPC事件处理器
        this.setupIPCHandlers();
    }

    /**
     * 创建配置主窗口
     */
    createWindow() {
        if (this.mainWindow) {
            this.mainWindow.focus();
            return this.mainWindow;
        }

        const { width, height } = require('electron').screen.getPrimaryDisplay().workAreaSize;
        
        this.mainWindow = new BrowserWindow({
            width: Math.min(1200, width * 0.8),
            height: Math.min(800, height * 0.8),
            minWidth: 800,
            minHeight: 600,
            webPreferences: {
                nodeIntegration: true,
                contextIsolation: false,
                enableRemoteModule: true
            },
            title: 'AI桌宠控制中心',
            icon: path.join(__dirname, '../../fake_neuro.ico')
        });

        // 加载配置界面
        this.mainWindow.loadFile(path.join(__dirname, '../../config-ui/index.html'));

        // 窗口关闭事件
        this.mainWindow.on('closed', () => {
            this.mainWindow = null;
        });

        // 窗口最小化到托盘（可选）
        this.mainWindow.on('minimize', (event) => {
            // 可以在这里实现托盘最小化功能
        });

        return this.mainWindow;
    }

    /**
     * 加载配置文件
     */
    loadConfig() {
        try {
            if (fs.existsSync(this.configPath)) {
                const configData = fs.readFileSync(this.configPath, 'utf8');
                this.config = JSON.parse(configData);
            } else {
                // 创建默认配置
                this.config = this.getDefaultConfig();
                this.saveConfig();
            }
        } catch (error) {
            console.error('加载配置文件失败:', error);
            this.config = this.getDefaultConfig();
        }
    }

    /**
     * 保存配置文件
     */
    saveConfig() {
        try {
            fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), 'utf8');
            return true;
        } catch (error) {
            console.error('保存配置文件失败:', error);
            return false;
        }
    }

    /**
     * 获取默认配置
     */
    getDefaultConfig() {
        return {
            ui: {
                theme: 'light',
                window_size: { width: 1200, height: 800 }
            },
            live2d: {
                enabled: false,
                model_path: '',
                auto_start: false
            },
            services: {
                asr: { enabled: false },
                bert: { enabled: false },
                tts: { enabled: false }
            },
            llm: {
                provider: 'openai',
                api_key: '',
                model: 'gpt-4',
                enable_tools: false,
                enable_mcp: false
            }
        };
    }

    /**
     * 设置IPC事件处理器
     */
    setupIPCHandlers() {
        // 启动/停止Live2D
        ipcMain.handle('toggle-live2d', async (event, shouldStart) => {
            try {
                if (shouldStart) {
                    return await this.startLive2D();
                } else {
                    return await this.stopLive2D();
                }
            } catch (error) {
                return { success: false, error: error.message };
            }
        });

        // 获取Live2D状态
        ipcMain.handle('get-live2d-status', async () => {
            return {
                success: true,
                status: this.config.live2d ? this.config.live2d.enabled : false,
                processExists: this.live2dWindow !== null
            };
        });

        // 加载日志
        ipcMain.handle('load-logs', async () => {
            return await this.loadCompatibleLogs();
        });
    }

    /**
     * 启动Live2D
     */
    async startLive2D() {
        try {
            // 如果Live2D窗口已存在，先关闭
            if (this.live2dWindow) {
                await this.stopLive2D();
            }

            // 创建Live2D渲染窗口
            const { createLive2DWindow } = require('./live2d-window');
            this.live2dWindow = createLive2DWindow();

            // 更新配置状态
            if (!this.config.live2d) {
                this.config.live2d = { enabled: false, model_path: '', auto_start: false };
            }
            this.config.live2d.enabled = true;
            this.saveConfig();

            return { success: true, message: 'Live2D启动成功' };
        } catch (error) {
            console.error('启动Live2D失败:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 停止Live2D
     */
    async stopLive2D() {
        try {
            if (this.live2dWindow) {
                this.live2dWindow.destroy();
                this.live2dWindow = null;
            }

            // 更新配置状态
            this.config.live2d.enabled = false;
            this.saveConfig();

            return { success: true, message: 'Live2D已停止' };
        } catch (error) {
            console.error('停止Live2D失败:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 兼容模式日志加载（专注Live2D日志）
     */
    async loadCompatibleLogs() {
        try {
            console.log('开始加载Live2D相关日志...');
            const appPath = app.getAppPath();
            console.log('应用路径:', appPath);
            
            const logs = {};

            // 只关注Live2D核心日志
            const logFiles = {
                'runtime': path.join(appPath, 'runtime.log')  // Live2D主日志
            };

            for (const [key, filePath] of Object.entries(logFiles)) {
                console.log(`检查日志文件: ${filePath}`);
                
                if (fs.existsSync(filePath)) {
                    try {
                        // 读取最后100行日志
                        const content = fs.readFileSync(filePath, 'utf8');
                        const lines = content.split('\n').filter(line => line.trim()).slice(-100);
                        logs[key] = lines;
                        console.log(`成功读取 ${key} 日志，共 ${lines.length} 行`);
                    } catch (readError) {
                        console.error(`读取日志文件 ${filePath} 失败:`, readError);
                        logs[key] = [`读取日志文件失败: ${readError.message}`];
                    }
                } else {
                    console.log(`日志文件不存在: ${filePath}`);
                    logs[key] = [`日志文件不存在: ${path.basename(filePath)}`];
                }
            }

            console.log('Live2D日志加载完成');
            return { success: true, logs };
        } catch (error) {
            console.error('加载Live2D日志失败:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 获取窗口实例
     */
    getWindow() {
        return this.mainWindow;
    }

    /**
     * 检查窗口是否存在
     */
    isVisible() {
        return this.mainWindow !== null;
    }

    /**
     * 关闭窗口
     */
    close() {
        if (this.mainWindow) {
            this.mainWindow.close();
        }
    }
}

module.exports = { ConfigMainWindow };