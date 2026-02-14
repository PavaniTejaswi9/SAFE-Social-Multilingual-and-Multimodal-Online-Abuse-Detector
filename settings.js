class AdvancedSettings {
    constructor() {
        this.initializeElements();
        this.loadSettings();
        this.setupEventListeners();
        this.setupSliders();
        this.isModified = false;
    }

    initializeElements() {
        // Language settings
        this.primaryLanguages = document.getElementById('primaryLanguages');
        this.enableCodeMixed = document.getElementById('enableCodeMixedDetection');
        this.slangSensitivity = document.getElementById('slangSensitivity');
        this.slangValue = document.querySelector('#slangSensitivity + .slider-value');

        // Model settings
        this.textModel = document.getElementById('textModel');
        this.imageModel = document.getElementById('imageModel');
        this.ocrModel = document.getElementById('ocrModel');

        // Performance settings
        this.processingSpeed = document.getElementById('processingSpeed');
        this.batchSize = document.getElementById('batchSize');
        this.enableCaching = document.getElementById('enableCaching');
        this.cacheExpiry = document.getElementById('cacheExpiry');

        // Site settings
        this.siteToggles = document.querySelectorAll('.site-item .toggle-switch input');
        this.siteSensitivitySelects = document.querySelectorAll('.site-sensitivity');

        // Privacy settings
        this.enableAnalytics = document.getElementById('enableAnalytics');
        this.localProcessing = document.getElementById('localProcessing');

        // Advanced settings
        this.developerMode = document.getElementById('developerMode');
        this.customRules = document.getElementById('customRules');
        this.apiEndpoint = document.getElementById('apiEndpoint');

        // Buttons
        this.exportDataBtn = document.getElementById('exportDataBtn');
        this.clearDataBtn = document.getElementById('clearDataBtn');
        this.addSiteBtn = document.getElementById('addSiteBtn');
        this.resetBtn = document.getElementById('resetBtn');
        this.saveBtn = document.getElementById('saveBtn');

        // Modal elements
        this.modalOverlay = document.getElementById('modalOverlay');
        this.modalTitle = document.getElementById('modalTitle');
        this.modalMessage = document.getElementById('modalMessage');
        this.modalConfirm = document.getElementById('modalConfirm');
        this.modalCancel = document.getElementById('modalCancel');
        this.modalClose = document.getElementById('modalClose');
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.sync.get({
                // Language settings
                primaryLanguages: ['en', 'hi'],
                enableCodeMixed: true,
                slangSensitivity: 5,

                // Model settings
                textModel: true,
                imageModel: true,
                ocrModel: true,

                // Performance settings
                processingSpeed: 'balanced',
                batchSize: 10,
                enableCaching: true,
                cacheExpiry: 24,

                // Site settings
                siteSettings: {},

                // Privacy settings
                enableAnalytics: true,
                localProcessing: true,

                // Advanced settings
                developerMode: false,
                customRules: '',
                apiEndpoint: ''
            });

            this.applySettings(result);
            this.isModified = false;
            this.updateSaveButton();

        } catch (error) {
            console.error('Error loading settings:', error);
            this.showToast('Error loading settings', 'error');
        }
    }

    applySettings(settings) {
        // Language settings
        Array.from(this.primaryLanguages.options).forEach(option => {
            option.selected = settings.primaryLanguages.includes(option.value);
        });
        this.enableCodeMixed.checked = settings.enableCodeMixed;
        this.slangSensitivity.value = settings.slangSensitivity;
        this.slangValue.textContent = settings.slangSensitivity;

        // Model settings
        this.textModel.checked = settings.textModel;
        this.imageModel.checked = settings.imageModel;
        this.ocrModel.checked = settings.ocrModel;

        // Performance settings
        this.processingSpeed.value = settings.processingSpeed;
        this.batchSize.value = settings.batchSize;
        this.enableCaching.checked = settings.enableCaching;
        this.cacheExpiry.value = settings.cacheExpiry;

        // Privacy settings
        this.enableAnalytics.checked = settings.enableAnalytics;
        this.localProcessing.checked = settings.localProcessing;

        // Advanced settings
        this.developerMode.checked = settings.developerMode;
        this.customRules.value = settings.customRules;
        this.apiEndpoint.value = settings.apiEndpoint;

        // Apply site-specific settings
        this.applySiteSettings(settings.siteSettings);
    }

    applySiteSettings(siteSettings) {
        this.siteToggles.forEach(toggle => {
            const siteItem = toggle.closest('.site-item');
            const siteName = siteItem.querySelector('.site-name').textContent;
            const setting = siteSettings[siteName];
            
            if (setting) {
                toggle.checked = setting.enabled;
                const sensitivitySelect = siteItem.querySelector('.site-sensitivity');
                sensitivitySelect.value = setting.sensitivity;
            }
        });
    }

    setupEventListeners() {
        // Track changes for unsaved indicator
        const inputs = this.getAllInputs();
        inputs.forEach(input => {
            input.addEventListener('change', () => {
                this.isModified = true;
                this.updateSaveButton();
            });
        });

        // Button event listeners
        this.exportDataBtn.addEventListener('click', () => this.exportData());
        this.clearDataBtn.addEventListener('click', () => this.confirmClearData());
        this.addSiteBtn.addEventListener('click', () => this.showAddSiteModal());
        this.resetBtn.addEventListener('click', () => this.confirmReset());
        this.saveBtn.addEventListener('click', () => this.saveSettings());

        // Modal event listeners
        this.modalCancel.addEventListener('click', () => this.hideModal());
        this.modalClose.addEventListener('click', () => this.hideModal());
        this.modalOverlay.addEventListener('click', (e) => {
            if (e.target === this.modalOverlay) this.hideModal();
        });

        // Prevent window close if unsaved changes
        window.addEventListener('beforeunload', (e) => {
            if (this.isModified) {
                e.preventDefault();
                e.returnValue = 'You have unsaved changes. Are you sure you want to leave?';
            }
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey) {
                if (e.key === 's') {
                    e.preventDefault();
                    this.saveSettings();
                }
            }
        });
    }

    setupSliders() {
        // Slang sensitivity slider
        this.slangSensitivity.addEventListener('input', (e) => {
            this.slangValue.textContent = e.target.value;
        });
    }

    getAllInputs() {
        return [
            this.primaryLanguages,
            this.enableCodeMixed,
            this.slangSensitivity,
            this.textModel,
            this.imageModel,
            this.ocrModel,
            this.processingSpeed,
            this.batchSize,
            this.enableCaching,
            this.cacheExpiry,
            ...this.siteToggles,
            ...this.siteSensitivitySelects,
            this.enableAnalytics,
            this.localProcessing,
            this.developerMode,
            this.customRules,
            this.apiEndpoint
        ];
    }

    updateSaveButton() {
        if (this.isModified) {
            this.saveBtn.style.background = 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)';
            this.saveBtn.textContent = 'Save Changes *';
        } else {
            this.saveBtn.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
            this.saveBtn.textContent = 'Save Settings';
        }
    }

    async saveSettings() {
        try {
            const settings = this.gatherSettings();
            await chrome.storage.sync.set(settings);
            
            this.isModified = false;
            this.updateSaveButton();
            this.showToast('Settings saved successfully!', 'success');

            // Notify content scripts of changes
            chrome.runtime.sendMessage({
                action: 'settingsUpdated',
                settings: settings
            });

        } catch (error) {
            console.error('Error saving settings:', error);
            this.showToast('Error saving settings', 'error');
        }
    }

    gatherSettings() {
        // Language settings
        const primaryLanguages = Array.from(this.primaryLanguages.selectedOptions)
            .map(option => option.value);
        
        // Site settings
        const siteSettings = {};
        this.siteToggles.forEach(toggle => {
            const siteItem = toggle.closest('.site-item');
            const siteName = siteItem.querySelector('.site-name').textContent;
            const sensitivitySelect = siteItem.querySelector('.site-sensitivity');
            
            siteSettings[siteName] = {
                enabled: toggle.checked,
                sensitivity: sensitivitySelect.value
            };
        });

        return {
            // Language settings
            primaryLanguages,
            enableCodeMixed: this.enableCodeMixed.checked,
            slangSensitivity: parseInt(this.slangSensitivity.value),

            // Model settings
            textModel: this.textModel.checked,
            imageModel: this.imageModel.checked,
            ocrModel: this.ocrModel.checked,

            // Performance settings
            processingSpeed: this.processingSpeed.value,
            batchSize: parseInt(this.batchSize.value),
            enableCaching: this.enableCaching.checked,
            cacheExpiry: parseInt(this.cacheExpiry.value),

            // Site settings
            siteSettings,

            // Privacy settings
            enableAnalytics: this.enableAnalytics.checked,
            localProcessing: this.localProcessing.checked,

            // Advanced settings
            developerMode: this.developerMode.checked,
            customRules: this.customRules.value,
            apiEndpoint: this.apiEndpoint.value
        };
    }

    async exportData() {
        try {
            const data = await chrome.runtime.sendMessage({ action: 'exportData' });
            const blob = new Blob([JSON.stringify(data, null, 2)], 
                { type: 'application/json' });
            
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `safeguard-data-${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            this.showToast('Data exported successfully!', 'success');
        } catch (error) {
            console.error('Error exporting data:', error);
            this.showToast('Error exporting data', 'error');
        }
    }

    confirmClearData() {
        this.showModal(
            'Clear All Data',
            'This will permanently delete all SafeGuard data including settings, statistics, and detection history. This action cannot be undone.',
            () => this.clearAllData()
        );
    }

    async clearAllData() {
        try {
            await chrome.storage.sync.clear();
            await chrome.storage.local.clear();
            
            this.showToast('All data cleared successfully!', 'success');
            setTimeout(() => {
                window.location.reload();
            }, 1500);
            
        } catch (error) {
            console.error('Error clearing data:', error);
            this.showToast('Error clearing data', 'error');
        }
    }

    confirmReset() {
        this.showModal(
            'Reset Settings',
            'This will reset all settings to their default values. Your statistics and detection history will be preserved.',
            () => this.resetToDefaults()
        );
    }

    async resetToDefaults() {
        try {
            // Keep some data but reset settings
            const dataToKeep = await chrome.storage.sync.get([
                'blockedToday',
                'warningsToday',
                'totalBlocked',
                'totalWarnings',
                'detectionHistory',
                'installDate',
                'lastStatsDate'
            ]);

            await chrome.storage.sync.clear();
            await chrome.storage.sync.set(dataToKeep);
            
            this.showToast('Settings reset to defaults!', 'success');
            setTimeout(() => {
                window.location.reload();
            }, 1500);
            
        } catch (error) {
            console.error('Error resetting settings:', error);
            this.showToast('Error resetting settings', 'error');
        }
    }

    showAddSiteModal() {
        // This would implement a modal to add custom sites
        // For now, we'll show a simple prompt
        const siteUrl = prompt('Enter the site URL or domain (e.g., example.com):');
        if (siteUrl) {
            this.addCustomSite(siteUrl);
        }
    }

    addCustomSite(url) {
        // Create new site item
        const siteList = document.querySelector('.site-list');
        const siteItem = document.createElement('div');
        siteItem.className = 'site-item';
        siteItem.innerHTML = `
            <div class="site-info">
                <img src="https://www.google.com/s2/favicons?domain=${url}" alt="${url}" class="site-icon">
                <span class="site-name">${url}</span>
            </div>
            <div class="site-controls">
                <select class="site-sensitivity">
                    <option value="low">Low</option>
                    <option value="medium" selected>Medium</option>
                    <option value="high">High</option>
                </select>
                <label class="toggle-switch">
                    <input type="checkbox" checked>
                    <span class="slider-toggle"></span>
                </label>
                <button class="remove-site-btn" onclick="this.closest('.site-item').remove()">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </div>
        `;
        
        siteList.insertBefore(siteItem, this.addSiteBtn);
        
        // Add event listeners to new elements
        const newToggle = siteItem.querySelector('input[type="checkbox"]');
        const newSelect = siteItem.querySelector('.site-sensitivity');
        
        newToggle.addEventListener('change', () => {
            this.isModified = true;
            this.updateSaveButton();
        });
        
        newSelect.addEventListener('change', () => {
            this.isModified = true;
            this.updateSaveButton();
        });
        
        this.isModified = true;
        this.updateSaveButton();
        this.showToast(`Added ${url} to monitored sites`, 'success');
    }

    showModal(title, message, onConfirm) {
        this.modalTitle.textContent = title;
        this.modalMessage.textContent = message;
        this.modalOverlay.classList.add('active');
        
        this.modalConfirm.onclick = () => {
            this.hideModal();
            onConfirm();
        };
    }

    hideModal() {
        this.modalOverlay.classList.remove('active');
        this.modalConfirm.onclick = null;
    }

    showToast(message, type = 'info') {
        // Create toast notification
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <div class="toast-content">
                <span class="toast-icon">
                    ${type === 'success' ? '✓' : type === 'error' ? '✗' : 'ℹ'}
                </span>
                <span class="toast-message">${message}</span>
            </div>
        `;
        
        // Add toast styles if not already present
        if (!document.querySelector('.toast-styles')) {
            const style = document.createElement('style');
            style.className = 'toast-styles';
            style.textContent = `
                .toast {
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    padding: 12px 20px;
                    border-radius: 8px;
                    color: white;
                    font-weight: 500;
                    z-index: 10000;
                    animation: toast-in 0.3s ease-out, toast-out 0.3s ease-in 2.7s forwards;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
                }
                .toast-success { background: #16a34a; }
                .toast-error { background: #dc2626; }
                .toast-info { background: #667eea; }
                .toast-content {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }
                @keyframes toast-in {
                    from { opacity: 0; transform: translateX(100px); }
                    to { opacity: 1; transform: translateX(0); }
                }
                @keyframes toast-out {
                    from { opacity: 1; transform: translateX(0); }
                    to { opacity: 0; transform: translateX(100px); }
                }
            `;
            document.head.appendChild(style);
        }
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 3000);
    }
}

// Initialize advanced settings when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    new AdvancedSettings();
});

// Add CSS for remove buttons
const removeButtonStyles = document.createElement('style');
removeButtonStyles.textContent = `
    .remove-site-btn {
        background: none;
        border: none;
        color: #dc2626;
        cursor: pointer;
        padding: 4px;
        border-radius: 4px;
        transition: background-color 0.2s;
    }
    .remove-site-btn:hover {
        background: #fef2f2;
    }
    .remove-site-btn svg {
        width: 16px;
        height: 16px;
    }
`;
document.head.appendChild(removeButtonStyles);