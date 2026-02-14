class ExtensionPopup {
    constructor() {
        this.initializeElements();
        this.loadSettings();
        this.setupEventListeners();
        this.updateStats();
        this.simulateRecentActivity();
    }

    initializeElements() {
        this.mainToggle = document.getElementById('mainToggle');
        this.statusIndicator = document.getElementById('statusIndicator');
        this.statusText = document.getElementById('statusText');
        this.blockedCount = document.getElementById('blockedCount');
        this.warningCount = document.getElementById('warningCount');
        this.activityList = document.getElementById('activityList');
        this.settingsBtn = document.getElementById('settingsBtn');
        
        // Category toggles
        this.categoryToggles = {
            textAbuse: document.getElementById('textAbuse'),
            offensiveMemes: document.getElementById('offensiveMemes'),
            regionalLanguage: document.getElementById('regionalLanguage'),
            codeMixed: document.getElementById('codeMixed')
        };
        
        // Sensitivity selects
        this.sensitivitySelects = {
            textSensitivity: document.getElementById('textSensitivity'),
            memeSensitivity: document.getElementById('memeSensitivity'),
            languageSensitivity: document.getElementById('languageSensitivity'),
            codeMixedSensitivity: document.getElementById('codeMixedSensitivity')
        };
        
        // Action radio buttons
        this.actionRadios = document.querySelectorAll('input[name="action"]');
    }

    setupEventListeners() {
        // Main toggle
        this.mainToggle.addEventListener('change', (e) => {
            this.updateStatus(e.target.checked);
            this.saveSettings();
            this.sendMessageToContent({ action: 'toggle', enabled: e.target.checked });
        });

        // Category toggles
        Object.entries(this.categoryToggles).forEach(([key, toggle]) => {
            toggle.addEventListener('change', () => {
                this.saveSettings();
                this.sendSettingsToContent();
            });
        });

        // Sensitivity selects
        Object.entries(this.sensitivitySelects).forEach(([key, select]) => {
            select.addEventListener('change', () => {
                this.saveSettings();
                this.sendSettingsToContent();
            });
        });

        // Action radio buttons
        this.actionRadios.forEach(radio => {
            radio.addEventListener('change', () => {
                this.saveSettings();
                this.sendSettingsToContent();
            });
        });

        // Settings button
        this.settingsBtn.addEventListener('click', () => {
            chrome.tabs.create({ url: chrome.runtime.getURL('settings.html') });
        });
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.sync.get({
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
                warningsToday: 0
            });

            this.mainToggle.checked = result.enabled;
            this.updateStatus(result.enabled);
            
            // Set category toggles
            Object.entries(this.categoryToggles).forEach(([key, toggle]) => {
                toggle.checked = result[key];
            });
            
            // Set sensitivity selects
            Object.entries(this.sensitivitySelects).forEach(([key, select]) => {
                select.value = result[key.replace('Sensitivity', 'Sensitivity')];
            });
            
            // Set action radio
            this.actionRadios.forEach(radio => {
                radio.checked = radio.value === result.action;
            });
            
            // Update stats
            this.blockedCount.textContent = result.blockedToday;
            this.warningCount.textContent = result.warningsToday;
            
        } catch (error) {
            console.error('Error loading settings:', error);
        }
    }

    async saveSettings() {
        try {
            const settings = {
                enabled: this.mainToggle.checked,
                action: document.querySelector('input[name="action"]:checked').value
            };
            
            // Save category settings
            Object.entries(this.categoryToggles).forEach(([key, toggle]) => {
                settings[key] = toggle.checked;
            });
            
            // Save sensitivity settings
            Object.entries(this.sensitivitySelects).forEach(([key, select]) => {
                settings[key] = select.value;
            });
            
            await chrome.storage.sync.set(settings);
        } catch (error) {
            console.error('Error saving settings:', error);
        }
    }

    updateStatus(enabled) {
        const statusDot = this.statusIndicator.querySelector('.status-dot');
        if (enabled) {
            this.statusText.textContent = 'Active';
            statusDot.style.background = '#4ade80';
            statusDot.style.animation = 'pulse 2s infinite';
        } else {
            this.statusText.textContent = 'Disabled';
            statusDot.style.background = '#ef4444';
            statusDot.style.animation = 'none';
        }
    }

    async sendMessageToContent(message) {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            await chrome.tabs.sendMessage(tab.id, message);
        } catch (error) {
            console.log('Content script not ready or available');
        }
    }

    async sendSettingsToContent() {
        const settings = await this.getCurrentSettings();
        this.sendMessageToContent({ action: 'updateSettings', settings });
    }

    async getCurrentSettings() {
        const settings = {
            enabled: this.mainToggle.checked,
            action: document.querySelector('input[name="action"]:checked').value
        };
        
        Object.entries(this.categoryToggles).forEach(([key, toggle]) => {
            settings[key] = toggle.checked;
        });
        
        Object.entries(this.sensitivitySelects).forEach(([key, select]) => {
            settings[key] = select.value;
        });
        
        return settings;
    }

    async updateStats() {
        // Simulate real-time stats updates
        setInterval(async () => {
            try {
                const result = await chrome.storage.sync.get(['blockedToday', 'warningsToday']);
                this.blockedCount.textContent = result.blockedToday || 0;
                this.warningCount.textContent = result.warningsToday || 0;
            } catch (error) {
                console.error('Error updating stats:', error);
            }
        }, 5000);
    }

    simulateRecentActivity() {
        const activities = [
            {
                type: 'Abusive Comment',
                time: '2 minutes ago',
                site: 'twitter.com',
                severity: 'high',
                icon: '⚠️'
            },
            {
                type: 'Offensive Meme',
                time: '5 minutes ago',
                site: 'facebook.com',
                severity: 'medium',
                icon: '🚫'
            },
            {
                type: 'Regional Slang',
                time: '8 minutes ago',
                site: 'instagram.com',
                severity: 'low',
                icon: '🔍'
            }
        ];

        // Add some dynamic activity
        setTimeout(() => {
            const newActivity = {
                type: 'Code-Mixed Abuse',
                time: 'Just now',
                site: 'reddit.com',
                severity: 'high',
                icon: '⛔'
            };
            
            this.addActivityItem(newActivity);
            this.incrementStat('blocked');
        }, 3000);
    }

    addActivityItem(activity) {
        const activityItem = document.createElement('div');
        activityItem.className = 'activity-item';
        activityItem.innerHTML = `
            <div class="activity-icon ${activity.severity}-severity">${activity.icon}</div>
            <div class="activity-details">
                <span class="activity-type">${activity.type}</span>
                <span class="activity-time">${activity.time}</span>
                <span class="activity-site">${activity.site}</span>
            </div>
        `;
        
        this.activityList.insertBefore(activityItem, this.activityList.firstChild);
        
        // Keep only last 5 items
        const items = this.activityList.querySelectorAll('.activity-item');
        if (items.length > 5) {
            items[items.length - 1].remove();
        }
    }

    async incrementStat(type) {
        try {
            const key = type === 'blocked' ? 'blockedToday' : 'warningsToday';
            const result = await chrome.storage.sync.get(key);
            const newValue = (result[key] || 0) + 1;
            await chrome.storage.sync.set({ [key]: newValue });
            
            if (type === 'blocked') {
                this.blockedCount.textContent = newValue;
            } else {
                this.warningCount.textContent = newValue;
            }
        } catch (error) {
            console.error('Error incrementing stat:', error);
        }
    }
}

// Initialize the popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new ExtensionPopup();
});