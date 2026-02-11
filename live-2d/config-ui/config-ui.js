const { ipcRenderer } = require('electron');

/**
 * 配置界面主控制器
 */
class ConfigUIController {
    constructor() {
        this.currentPage = 'startup';
        this.live2dRunning = false;
        this.config = {};
        
        this.init();
    }

    /**
     * 初始化界面
     */
    async init() {
        // 绑定侧边栏按钮事件
        this.bindSidebarEvents();
        
        // 加载配置
        await this.loadConfig();
        
        // 初始化Live2D状态
        await this.updateLive2DStatus();
        
        // 加载日志
        await this.loadLogs();
        
        // 设置定时刷新日志
        setInterval(() => this.refreshLogs(), 3000);
    }

    /**
     * 绑定侧边栏事件
     */
    bindSidebarEvents() {
        const sidebarBtns = document.querySelectorAll('.sidebar-btn');
        sidebarBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const page = e.target.getAttribute('data-page');
                this.switchPage(page);
            });
        });
    }

    /**
     * 切换页面
     */
    switchPage(pageName) {
        // 更新侧边栏按钮状态
        document.querySelectorAll('.sidebar-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-page="${pageName}"]`).classList.add('active');

        // 显示对应页面
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        document.getElementById(`${pageName}-page`).classList.add('active');

        this.currentPage = pageName;
    }

    /**
     * 加载配置
     */
    async loadConfig() {
        try {
            const result = await ipcRenderer.invoke('get-config');
            if (result.success) {
                this.config = result.config;
                this.populateConfigForm();
            }
        } catch (error) {
            console.error('加载配置失败:', error);
            this.showToast('加载配置失败', 'error');
        }
    }

    /**
     * 填充配置表单
     */
    populateConfigForm() {
        // LLM配置填充
        if (this.config && this.config.llm) {
            const providerSelect = document.getElementById('api-provider');
            const apiKeyInput = document.getElementById('api-key');
            const modelNameInput = document.getElementById('model-name');
            const toolsCheckbox = document.getElementById('enable-tools');
            const mcpCheckbox = document.getElementById('enable-mcp');

            if (providerSelect && this.config.llm.provider) {
                providerSelect.value = this.config.llm.provider;
            }
            if (apiKeyInput && this.config.llm.api_key) {
                apiKeyInput.value = this.config.llm.api_key;
            }
            if (modelNameInput && this.config.llm.model) {
                modelNameInput.value = this.config.llm.model;
            }
            if (toolsCheckbox) {
                toolsCheckbox.checked = this.config.llm.enable_tools || false;
            }
            if (mcpCheckbox) {
                mcpCheckbox.checked = this.config.llm.enable_mcp || false;
            }
        }
    }

    /**
     * 保存LLM配置
     */
    async saveLLMConfig() {
        try {
            // 获取当前完整配置
            const currentConfig = await ipcRenderer.invoke('get-config');
            if (!currentConfig.success) {
                this.showToast('无法获取当前配置', 'error');
                return;
            }

            // 创建要更新的配置部分
            const updatedLLMConfig = {
                provider: document.getElementById('api-provider').value,
                api_key: document.getElementById('api-key').value,
                model: document.getElementById('model-name').value,
                enable_tools: document.getElementById('enable-tools').checked,
                enable_mcp: document.getElementById('enable-mcp').checked
            };

            // 合并配置：保留原有配置，只更新LLM部分
            const newConfig = {
                ...currentConfig.config,
                llm: {
                    ...(currentConfig.config.llm || {}),
                    ...updatedLLMConfig
                }
            };

            const result = await ipcRenderer.invoke('save-config', newConfig);
            if (result.success) {
                this.showToast('配置保存成功', 'success');
                // 更新本地配置缓存
                this.config = newConfig;
            } else {
                this.showToast('配置保存失败', 'error');
            }
        } catch (error) {
            console.error('保存配置失败:', error);
            this.showToast('保存配置失败', 'error');
        }
    }

    /**
     * 更新Live2D状态
     */
    async updateLive2DStatus() {
        try {
            console.log('正在获取Live2D状态...');
            const result = await ipcRenderer.invoke('get-live2d-status');
            console.log('获取到的状态结果:', result);
            if (result.success) {
                this.live2dRunning = result.status;
                this.updateLive2DUIButton();
            }
        } catch (error) {
            console.error('获取Live2D状态失败:', error);
            // 设置默认状态
            this.live2dRunning = false;
            this.updateLive2DUIButton();
        }
    }

    /**
     * 更新Live2D控制按钮状态
     */
    updateLive2DUIButton() {
        const toggleBtn = document.getElementById('toggle-live2d-btn');
        const statusDiv = document.getElementById('live2d-status');

        if (this.live2dRunning) {
            toggleBtn.textContent = '停止桌宠';
            toggleBtn.className = 'control-btn btn-stop';
            statusDiv.textContent = '状态：桌宠运行中';
            statusDiv.className = 'status-indicator status-running';
        } else {
            toggleBtn.textContent = '启动桌宠';
            toggleBtn.className = 'control-btn btn-start';
            statusDiv.textContent = '状态：桌宠未启动';
            statusDiv.className = 'status-indicator status-stopped';
        }
    }

    /**
     * 切换Live2D状态
     */
    async toggleLive2D() {
        try {
            console.log('切换Live2D状态，当前状态:', this.live2dRunning);
            const shouldStart = !this.live2dRunning;
            console.log('将要执行操作:', shouldStart ? '启动' : '停止');
            
            const result = await ipcRenderer.invoke('toggle-live2d', shouldStart);
            console.log('操作结果:', result);
            
            if (result.success) {
                this.live2dRunning = shouldStart;
                this.updateLive2DUIButton();
                this.showToast(result.message, 'success');
                
                // 刷新日志
                setTimeout(() => this.refreshLogs(), 1000);
            } else {
                this.showToast(result.error || '操作失败', 'error');
            }
        } catch (error) {
            console.error('切换Live2D失败:', error);
            this.showToast('操作失败: ' + error.message, 'error');
        }
    }

    /**
     * 加载日志
     */
    async loadLogs() {
        try {
            console.log('开始加载日志...');
            const result = await ipcRenderer.invoke('load-logs');
            console.log('收到日志数据:', result);
            
            if (result.success) {
                this.displayLogs(result.logs);
            } else {
                console.error('加载日志失败:', result.error);
                this.displayErrorLog(result.error);
            }
        } catch (error) {
            console.error('加载日志异常:', error);
            this.displayErrorLog('加载日志时发生错误: ' + error.message);
        }
    }

    /**
     * 显示错误日志
     */
    displayErrorLog(errorMessage) {
        const logContainer = document.getElementById('log-container');
        const errorElement = document.createElement('div');
        errorElement.className = 'log-entry log-error';
        errorElement.textContent = `[错误] ${errorMessage}`;
        logContainer.innerHTML = '';
        logContainer.appendChild(errorElement);
    }

    /**
     * 显示日志
     */
    displayLogs(logs) {
        const runtimeLogContainer = document.getElementById('runtime-log-container');
        const toolLogContainer = document.getElementById('tool-log-container');
        console.log('准备显示日志，数据:', logs);
        
        if (!logs || Object.keys(logs).length === 0) {
            const emptyLog = document.createElement('div');
            emptyLog.className = 'log-entry log-info';
            emptyLog.textContent = '暂无日志数据';
            runtimeLogContainer.innerHTML = '';
            runtimeLogContainer.appendChild(emptyLog);
            
            const emptyToolLog = document.createElement('div');
            emptyToolLog.className = 'log-entry log-info';
            emptyToolLog.textContent = '暂无工具调用';
            toolLogContainer.innerHTML = '';
            toolLogContainer.appendChild(emptyToolLog);
            console.log('显示空日志提示');
            return;
        }

        runtimeLogContainer.innerHTML = '';
        toolLogContainer.innerHTML = '';

        // 分离runtime日志和工具日志
        const runtimeLogs = [];
        const toolLogs = [];
        
        Object.keys(logs).forEach(source => {
            console.log(`处理 ${source} 日志，条数:`, Array.isArray(logs[source]) ? logs[source].length : '非数组');
            
            if (Array.isArray(logs[source])) {
                logs[source].forEach((log, index) => {
                    // 根据内容判断是否为工具日志
                    if (this.isToolLog(log)) {
                        toolLogs.push({
                            source: source,
                            content: log,
                            timestamp: Date.now() - (logs[source].length - index) * 1000
                        });
                    } else {
                        runtimeLogs.push({
                            source: source,
                            content: log,
                            timestamp: Date.now() - (logs[source].length - index) * 1000
                        });
                    }
                });
            } else {
                // 如果不是数组，可能是字符串错误信息
                const logContent = String(logs[source]);
                if (this.isToolLog(logContent)) {
                    toolLogs.push({
                        source: source,
                        content: logContent,
                        timestamp: Date.now()
                    });
                } else {
                    runtimeLogs.push({
                        source: source,
                        content: logContent,
                        timestamp: Date.now()
                    });
                }
            }
        });

        console.log('分离后 - Runtime日志:', runtimeLogs.length, '条, 工具日志:', toolLogs.length, '条');

        // 显示Runtime日志
        this.displayLogEntries(runtimeLogs, runtimeLogContainer, 'runtime');
        
        // 显示工具日志
        this.displayLogEntries(toolLogs, toolLogContainer, 'tool');
        
        console.log('日志显示完成，Runtime:', runtimeLogs.length, '条, 工具:', toolLogs.length, '条');
    }

    /**
     * 判断是否为工具日志
     */
    isToolLog(logContent) {
        if (!logContent) return false;
        
        // 检查[TOOL]标记（与Python版本一致）
        if (logContent.includes('[TOOL]')) {
            return true;
        }
        
        // 检查工具相关关键词
        const toolKeywords = [
            'Function Call', 'function call',
            '工具调用', '函数调用',
            'tool_calls', 'function_name',
            'tool executed', 'tool execution',
            'handleToolCalls', 'callTool',
            '正在执行工具', '工具执行',
            'server-tools'
        ];
        
        return toolKeywords.some(keyword => logContent.includes(keyword));
    }

    /**
     * 显示日志条目
     */
    displayLogEntries(logEntries, container, type) {
        // 按时间排序
        logEntries.sort((a, b) => a.timestamp - b.timestamp);

        // 显示最近的100条日志
        const recentLogs = logEntries.slice(-100);
        console.log(`显示${type}日志条数:`, recentLogs.length);
        
        if (recentLogs.length === 0) {
            const emptyLog = document.createElement('div');
            emptyLog.className = 'log-entry log-info';
            emptyLog.textContent = type === 'tool' ? '暂无工具调用记录' : '暂无有效日志记录';
            container.appendChild(emptyLog);
            return;
        }

        recentLogs.forEach((logEntry, index) => {
            const logElement = document.createElement('div');
            logElement.className = `log-entry ${this.getLogTypeClass(logEntry.content)}`;
            
            // 格式化日志内容（保持完整内容）
            const formattedContent = this.formatLogContent(logEntry.content, logEntry.source);
            logElement.textContent = formattedContent;
            
            container.appendChild(logElement);
            console.log(`添加${type}日志条目 ${index + 1}/${recentLogs.length}:`, formattedContent.substring(0, 100) + (formattedContent.length > 100 ? '...' : ''));
        });

        // 滚动到底部
        container.scrollTop = container.scrollHeight;
    }

    /**
     * 获取日志类型样式类
     */
    getLogTypeClass(content) {
        if (content.includes('错误') || content.includes('error') || content.includes('失败')) {
            return 'log-error';
        } else if (content.includes('警告') || content.includes('warn')) {
            return 'log-warning';
        } else {
            return 'log-info';
        }
    }

    /**
     * 格式化日志内容（专注Live2D日志）
     */
    formatLogContent(content, source) {
        // Live2D日志不需要额外的来源标识
        return content;
    }

    /**
     * 刷新日志
     */
    async refreshLogs() {
        await this.loadLogs();
    }

    /**
     * 清空日志
     */
    clearLogs() {
        const logContainer = document.getElementById('log-container');
        logContainer.innerHTML = '<div class="log-entry log-info">日志已清空</div>';
        this.showToast('日志已清空', 'success');
    }

    /**
     * 显示提示消息
     */
    showToast(message, type = 'info') {
        // 创建提示元素
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        
        // 添加样式
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 12px 20px;
            border-radius: 8px;
            color: white;
            font-weight: bold;
            z-index: 10000;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            animation: slideIn 0.3s ease;
        `;
        
        // 根据类型设置背景色
        const colors = {
            success: '#4caf50',
            error: '#f44336',
            warning: '#ff9800',
            info: '#2196f3'
        };
        toast.style.backgroundColor = colors[type] || colors.info;
        
        // 添加到页面
        document.body.appendChild(toast);
        
        // 3秒后自动移除
        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }, 3000);
    }

    /**
     * 打开提示词广场
     */
    openPromptMarket() {
        this.showToast('提示词广场功能正在开发中', 'info');
    }

    /**
     * 打开对话记录
     */
    openChatHistory() {
        this.showToast('对话记录功能正在开发中', 'info');
    }
}

// 添加CSS动画
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// 初始化控制器
document.addEventListener('DOMContentLoaded', () => {
    const controller = new ConfigUIController();
    
    // 绑定全局函数
    window.toggleLive2D = () => controller.toggleLive2D();
    window.clearLogs = () => controller.clearLogs();
    window.refreshLogs = () => controller.refreshLogs();
    window.saveLLMConfig = () => controller.saveLLMConfig();
    window.openPromptMarket = () => controller.openPromptMarket();
    window.openChatHistory = () => controller.openChatHistory();
    
    // 绑定Live2D控制按钮
    document.getElementById('toggle-live2d-btn').addEventListener('click', () => {
        controller.toggleLive2D();
    });
});

// 添加一些实用的全局函数
window.utils = {
    formatDate: (date) => {
        return new Date(date).toLocaleString('zh-CN');
    },
    
    debounce: (func, wait) => {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
};