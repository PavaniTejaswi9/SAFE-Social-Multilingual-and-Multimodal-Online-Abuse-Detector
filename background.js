class BackgroundService {
    constructor() {
        this.setupEventListeners();
        this.initializeExtension();
    }

    setupEventListeners() {
        // Handle extension installation/update
        chrome.runtime.onInstalled.addListener((details) => {
            if (details.reason === 'install') {
                this.handleFirstInstall();
            } else if (details.reason === 'update') {
                this.handleExtensionUpdate();
            }
        });

        // Handle tab updates
        chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
            if (changeInfo.status === 'complete' && tab.url) {
                this.handleTabUpdate(tabId, tab);
            }
        });

        // Handle messages from content scripts and popup
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true; // Keep message channel open for async response
        });

        // Handle storage changes
        chrome.storage.onChanged.addListener((changes, namespace) => {
            this.handleStorageChange(changes, namespace);
        });

        // Handle alarm events for periodic tasks
        chrome.alarms.onAlarm.addListener((alarm) => {
            this.handleAlarm(alarm);
        });
    }

    async initializeExtension() {
        // Set default settings if not already set
        const defaultSettings = {
            enabled: true,
            textAbuse: true,
            offensiveMemes: true,
            regionalLanguage: true,
            codeMixed: true,
            textSensitivity: 'medium',
            memeSensitivity: 'medium',
            languageSensitivity: 'medium',
            codeMixedSensitivity: 'medium',
            action: 'blur',
            blockedToday: 0,
            warningsToday: 0,
            totalBlocked: 0,
            totalWarnings: 0,
            lastStatsDate: new Date().toDateString(),
            supportedSites: [
                'twitter.com',
                'x.com',
                'facebook.com',
                'instagram.com',
                'reddit.com',
                'youtube.com',
                'tiktok.com',
                'linkedin.com'
            ]
        };

        try {
            const result = await chrome.storage.sync.get(Object.keys(defaultSettings));
            const settingsToSet = {};
            
            Object.keys(defaultSettings).forEach(key => {
                if (result[key] === undefined) {
                    settingsToSet[key] = defaultSettings[key];
                }
            });

            if (Object.keys(settingsToSet).length > 0) {
                await chrome.storage.sync.set(settingsToSet);
                console.log('SafeGuard: Default settings initialized');
            }

            // Set up daily reset alarm
            chrome.alarms.create('dailyReset', {
                when: this.getNextMidnight(),
                periodInMinutes: 24 * 60 // 24 hours
            });

            // Set up periodic cleanup
            chrome.alarms.create('cleanup', {
                delayInMinutes: 30,
                periodInMinutes: 60 // 1 hour
            });

        } catch (error) {
            console.error('SafeGuard: Error initializing extension:', error);
        }
    }

    handleFirstInstall() {
        // Show welcome page or tutorial
        chrome.tabs.create({
            url: chrome.runtime.getURL('welcome.html')
        });
        
        // Set installation date
        chrome.storage.sync.set({
            installDate: new Date().toISOString(),
            version: chrome.runtime.getManifest().version
        });

        console.log('SafeGuard: Extension installed successfully');
    }

    handleExtensionUpdate() {
        const manifest = chrome.runtime.getManifest();
        chrome.storage.sync.set({
            version: manifest.version,
            lastUpdateDate: new Date().toISOString()
        });

        console.log(`SafeGuard: Extension updated to version ${manifest.version}`);
    }

    async handleTabUpdate(tabId, tab) {
        try {
            // Check if the site is supported
            const result = await chrome.storage.sync.get(['enabled', 'supportedSites']);
            
            if (!result.enabled) {
                return;
            }

            const url = new URL(tab.url);
            const isSupported = result.supportedSites.some(site => 
                url.hostname.includes(site)
            );

            // Update badge to show if extension is active on this site
            if (isSupported) {
                chrome.action.setBadgeText({
                    text: 'ON',
                    tabId: tabId
                });
                chrome.action.setBadgeBackgroundColor({
                    color: '#4ade80',
                    tabId: tabId
                });
            } else {
                chrome.action.setBadgeText({
                    text: '',
                    tabId: tabId
                });
            }

            // Inject content script if not already injected
            if (isSupported) {
                chrome.scripting.executeScript({
                    target: { tabId: tabId },
                    files: ['content.js']
                }).catch(() => {
                    // Content script might already be injected
                });
            }

        } catch (error) {
            console.error('SafeGuard: Error handling tab update:', error);
        }
    }

    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.action) {
                case 'logDetection':
                    await this.logDetection(message.data);
                    sendResponse({ success: true });
                    break;

                case 'getStats':
                    const stats = await this.getStats();
                    sendResponse(stats);
                    break;

                case 'resetStats':
                    await this.resetDailyStats();
                    sendResponse({ success: true });
                    break;

                case 'exportData':
                    const exportData = await this.exportUserData();
                    sendResponse(exportData);
                    break;

                case 'updateBadge':
                    await this.updateBadge(sender.tab.id, message.data);
                    sendResponse({ success: true });
                    break;

                default:
                    sendResponse({ error: 'Unknown action' });
            }
        } catch (error) {
            console.error('SafeGuard: Error handling message:', error);
            sendResponse({ error: error.message });
        }
    }

    async logDetection(data) {
        const { type, site, severity, timestamp } = data;
        
        // Update daily and total counters
        const result = await chrome.storage.sync.get([
            'blockedToday',
            'warningsToday',
            'totalBlocked',
            'totalWarnings',
            'lastStatsDate',
            'detectionHistory'
        ]);

        const today = new Date().toDateString();
        let blockedToday = result.blockedToday || 0;
        let warningsToday = result.warningsToday || 0;
        let totalBlocked = result.totalBlocked || 0;
        let totalWarnings = result.totalWarnings || 0;

        // Reset daily stats if it's a new day
        if (result.lastStatsDate !== today) {
            blockedToday = 0;
            warningsToday = 0;
        }

        // Increment appropriate counters
        if (data.action === 'warn') {
            warningsToday++;
            totalWarnings++;
        } else {
            blockedToday++;
            totalBlocked++;
        }

        // Store detection in history (keep last 100)
        const history = result.detectionHistory || [];
        history.unshift({
            type,
            site,
            severity,
            timestamp: timestamp || Date.now(),
            action: data.action || 'block'
        });
        
        if (history.length > 100) {
            history.length = 100;
        }

        await chrome.storage.sync.set({
            blockedToday,
            warningsToday,
            totalBlocked,
            totalWarnings,
            lastStatsDate: today,
            detectionHistory: history
        });
    }

    async getStats() {
        const result = await chrome.storage.sync.get([
            'blockedToday',
            'warningsToday',
            'totalBlocked',
            'totalWarnings',
            'lastStatsDate',
            'detectionHistory',
            'installDate'
        ]);

        return {
            today: {
                blocked: result.blockedToday || 0,
                warnings: result.warningsToday || 0
            },
            total: {
                blocked: result.totalBlocked || 0,
                warnings: result.totalWarnings || 0
            },
            history: result.detectionHistory || [],
            installDate: result.installDate,
            lastUpdate: result.lastStatsDate
        };
    }

    async resetDailyStats() {
        await chrome.storage.sync.set({
            blockedToday: 0,
            warningsToday: 0,
            lastStatsDate: new Date().toDateString()
        });
    }

    async exportUserData() {
        const data = await chrome.storage.sync.get();
        return {
            exportDate: new Date().toISOString(),
            version: chrome.runtime.getManifest().version,
            data: data
        };
    }

    async updateBadge(tabId, data) {
        const { count, status } = data;
        
        if (status === 'active') {
            chrome.action.setBadgeText({
                text: count > 0 ? count.toString() : '',
                tabId: tabId
            });
            chrome.action.setBadgeBackgroundColor({
                color: count > 0 ? '#dc2626' : '#4ade80',
                tabId: tabId
            });
        } else {
            chrome.action.setBadgeText({
                text: 'OFF',
                tabId: tabId
            });
            chrome.action.setBadgeBackgroundColor({
                color: '#6b7280',
                tabId: tabId
            });
        }
    }

    handleStorageChange(changes, namespace) {
        if (namespace === 'sync') {
            // Notify all content scripts of setting changes
            chrome.tabs.query({}, (tabs) => {
                tabs.forEach(tab => {
                    chrome.tabs.sendMessage(tab.id, {
                        action: 'settingsChanged',
                        changes: changes
                    }).catch(() => {
                        // Tab might not have content script
                    });
                });
            });
        }
    }

    async handleAlarm(alarm) {
        switch (alarm.name) {
            case 'dailyReset':
                await this.resetDailyStats();
                console.log('SafeGuard: Daily stats reset');
                break;

            case 'cleanup':
                await this.performCleanup();
                console.log('SafeGuard: Cleanup performed');
                break;

            default:
                break;
        }
    }

    async performCleanup() {
        try {
            // Clean up old detection history (keep last 30 days)
            const result = await chrome.storage.sync.get('detectionHistory');
            const history = result.detectionHistory || [];
            const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
            
            const cleanedHistory = history.filter(item => 
                item.timestamp > thirtyDaysAgo
            );

            if (cleanedHistory.length !== history.length) {
                await chrome.storage.sync.set({
                    detectionHistory: cleanedHistory
                });
                console.log(`SafeGuard: Cleaned ${history.length - cleanedHistory.length} old detection records`);
            }

            // Clear any temporary data
            await chrome.storage.local.clear();

        } catch (error) {
            console.error('SafeGuard: Error during cleanup:', error);
        }
    }

    getNextMidnight() {
        const now = new Date();
        const midnight = new Date(now);
        midnight.setHours(24, 0, 0, 0); // Next midnight
        return midnight.getTime();
    }
}

// Initialize background service
new BackgroundService();