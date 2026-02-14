class ContentModerator {
    constructor() {
        this.settings = {
            enabled: true,
            textAbuse: true,
            offensiveMemes: true,
            regionalLanguage: true,
            codeMixed: true,
            textSensitivity: 'medium',
            memeSensitivity: 'medium',
            languageSensitivity: 'medium',
            codeMixedSensitivity: 'medium',
            action: 'blur'
        };
        
        this.observer = null;
        this.processedElements = new WeakSet();
        this.detectionQueue = [];
        this.isProcessing = false;
        
        // Pattern databases for different types of content
        this.patterns = {
            abusive: {
                low: /\b(stupid|dumb|idiot)\b/gi,
                medium: /\b(hate|stupid|dumb|idiot|loser|pathetic)\b/gi,
                high: /\b(hate|stupid|dumb|idiot|loser|pathetic|moron|scum|trash|worthless)\b/gi
            },
            regional: {
                // Sample patterns for code-mixed and regional language abuse
                low: /\b(bakwas|faltu|pagal)\b/gi,
                medium: /\b(bakwas|faltu|pagal|bewakoof|nalayak)\b/gi,
                high: /\b(bakwas|faltu|pagal|bewakoof|nalayak|kamina|harami)\b/gi
            },
            spam: {
                low: /(.)\1{4,}/g, // Repeated characters
                medium: /((.)\2{2,}.*){2,}/g,
                high: /[A-Z]{5,}|(.)\1{6,}/g
            }
        };
        
        this.initializeExtension();
    }

    async initializeExtension() {
        await this.loadSettings();
        this.setupMessageListener();
        this.startMonitoring();
        this.createWarningOverlay();
        console.log('SafeGuard Content Moderator initialized');
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.sync.get(this.settings);
            this.settings = { ...this.settings, ...result };
        } catch (error) {
            console.error('Error loading settings:', error);
        }
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            switch (message.action) {
                case 'toggle':
                    this.settings.enabled = message.enabled;
                    if (message.enabled) {
                        this.startMonitoring();
                    } else {
                        this.stopMonitoring();
                    }
                    break;
                    
                case 'updateSettings':
                    this.settings = { ...this.settings, ...message.settings };
                    break;
                    
                default:
                    break;
            }
        });
    }

    startMonitoring() {
        if (!this.settings.enabled) return;
        
        // Initial scan of existing content
        this.scanExistingContent();
        
        // Set up mutation observer for new content
        this.observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.type === 'childList') {
                    mutation.addedNodes.forEach((node) => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            this.queueElementForAnalysis(node);
                        }
                    });
                }
            });
        });

        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });
        
        // Process queue periodically
        this.startQueueProcessor();
    }

    stopMonitoring() {
        if (this.observer) {
            this.observer.disconnect();
            this.observer = null;
        }
        this.detectionQueue = [];
    }

    scanExistingContent() {
        const textElements = document.querySelectorAll('p, div, span, h1, h2, h3, h4, h5, h6, li, blockquote, article');
        const imageElements = document.querySelectorAll('img, canvas, video');
        
        textElements.forEach(el => this.queueElementForAnalysis(el));
        imageElements.forEach(el => this.queueElementForAnalysis(el));
    }

    queueElementForAnalysis(element) {
        if (this.processedElements.has(element) || !this.isContentElement(element)) {
            return;
        }
        
        this.detectionQueue.push({
            element,
            timestamp: Date.now()
        });
    }

    isContentElement(element) {
        // Skip elements that are likely not user content
        const skipTags = ['script', 'style', 'nav', 'header', 'footer', 'aside'];
        const skipClasses = ['ad', 'advertisement', 'nav', 'menu', 'header', 'footer'];
        
        if (skipTags.includes(element.tagName.toLowerCase())) {
            return false;
        }
        
        const className = element.className.toLowerCase();
        if (skipClasses.some(cls => className.includes(cls))) {
            return false;
        }
        
        // Must have meaningful text content or be an image
        const hasText = element.textContent.trim().length > 5;
        const isImage = element.tagName.toLowerCase() === 'img';
        
        return hasText || isImage;
    }

    startQueueProcessor() {
        if (this.isProcessing) return;
        
        this.isProcessing = true;
        
        const processNext = () => {
            if (!this.settings.enabled || this.detectionQueue.length === 0) {
                setTimeout(processNext, 100);
                return;
            }
            
            const item = this.detectionQueue.shift();
            if (item && item.element.isConnected) {
                this.analyzeElement(item.element);
            }
            
            // Process next item with small delay to prevent blocking
            setTimeout(processNext, 50);
        };
        
        processNext();
    }

    async analyzeElement(element) {
        if (this.processedElements.has(element)) {
            return;
        }
        
        this.processedElements.add(element);
        
        try {
            let detected = false;
            let detectionType = '';
            let severity = 'low';
            
            // Analyze text content
            if (element.textContent.trim()) {
                const textAnalysis = this.analyzeTextContent(element.textContent);
                if (textAnalysis.detected) {
                    detected = true;
                    detectionType = textAnalysis.type;
                    severity = textAnalysis.severity;
                }
            }
            
            // Analyze images (memes)
            if (element.tagName.toLowerCase() === 'img' && this.settings.offensiveMemes) {
                const imageAnalysis = await this.analyzeImageContent(element);
                if (imageAnalysis.detected) {
                    detected = true;
                    detectionType = imageAnalysis.type;
                    severity = Math.max(severity, imageAnalysis.severity);
                }
            }
            
            if (detected) {
                this.handleDetectedContent(element, detectionType, severity);
                this.logDetection(detectionType, window.location.hostname, severity);
            }
            
        } catch (error) {
            console.error('Error analyzing element:', error);
        }
    }

    analyzeTextContent(text) {
        const result = { detected: false, type: '', severity: 'low' };
        
        // Check for abusive text
        if (this.settings.textAbuse) {
            const abusiveCheck = this.checkPatterns(text, this.patterns.abusive, this.settings.textSensitivity);
            if (abusiveCheck.detected) {
                result.detected = true;
                result.type = 'Abusive Text';
                result.severity = abusiveCheck.severity;
            }
        }
        
        // Check for regional language abuse
        if (this.settings.regionalLanguage && !result.detected) {
            const regionalCheck = this.checkPatterns(text, this.patterns.regional, this.settings.languageSensitivity);
            if (regionalCheck.detected) {
                result.detected = true;
                result.type = 'Regional Language Abuse';
                result.severity = regionalCheck.severity;
            }
        }
        
        // Check for code-mixed content
        if (this.settings.codeMixed && !result.detected) {
            const codeMixedCheck = this.detectCodeMixed(text);
            if (codeMixedCheck.detected) {
                result.detected = true;
                result.type = 'Code-Mixed Abuse';
                result.severity = codeMixedCheck.severity;
            }
        }
        
        return result;
    }

    checkPatterns(text, patterns, sensitivity) {
        const pattern = patterns[sensitivity];
        const matches = text.match(pattern);
        
        return {
            detected: matches && matches.length > 0,
            severity: sensitivity,
            matches: matches || []
        };
    }

    detectCodeMixed(text) {
        // Simple heuristic for code-mixed content
        const hasLatin = /[a-zA-Z]/.test(text);
        const hasNonLatin = /[^\x00-\x7F]/.test(text);
        const hasAbusive = /\b(bad|hate|stupid)\b/gi.test(text);
        
        return {
            detected: hasLatin && hasNonLatin && hasAbusive,
            severity: 'medium'
        };
    }

    async analyzeImageContent(imgElement) {
        // Simulate OCR and image analysis
        // In a real implementation, this would use Tesseract.js for OCR
        // and a CNN model for offensive image detection
        
        const result = { detected: false, type: '', severity: 'low' };
        
        try {
            // Simulate OCR text extraction from image
            const extractedText = await this.simulateOCR(imgElement);
            
            if (extractedText) {
                const textAnalysis = this.analyzeTextContent(extractedText);
                if (textAnalysis.detected) {
                    result.detected = true;
                    result.type = 'Offensive Meme';
                    result.severity = textAnalysis.severity;
                }
            }
            
            // Simulate image content analysis
            const imageAnalysis = this.simulateImageAnalysis(imgElement);
            if (imageAnalysis.detected) {
                result.detected = true;
                result.type = 'Offensive Image';
                result.severity = imageAnalysis.severity;
            }
            
        } catch (error) {
            console.error('Error analyzing image:', error);
        }
        
        return result;
    }

    async simulateOCR(imgElement) {
        // Simulate OCR processing delay
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // In a real implementation, you would use Tesseract.js here
        // For demo purposes, we'll simulate finding text in some images
        const src = imgElement.src || '';
        if (src.includes('meme') || imgElement.alt.includes('meme')) {
            return 'This is some extracted text from meme that might be offensive';
        }
        
        return '';
    }

    simulateImageAnalysis(imgElement) {
        // Simulate CNN-based image analysis
        const src = imgElement.src || '';
        const alt = imgElement.alt || '';
        
        // Simple heuristics for demo
        const offensiveKeywords = ['hate', 'violence', 'offensive'];
        const hasOffensiveKeywords = offensiveKeywords.some(keyword => 
            src.toLowerCase().includes(keyword) || alt.toLowerCase().includes(keyword)
        );
        
        return {
            detected: hasOffensiveKeywords,
            severity: hasOffensiveKeywords ? 'high' : 'low'
        };
    }

    handleDetectedContent(element, type, severity) {
        switch (this.settings.action) {
            case 'blur':
                this.blurContent(element, type, severity);
                break;
            case 'hide':
                this.hideContent(element, type, severity);
                break;
            case 'warn':
                this.addWarning(element, type, severity);
                break;
        }
    }

    blurContent(element, type, severity) {
        element.style.filter = 'blur(5px)';
        element.style.transition = 'filter 0.3s ease';
        element.style.cursor = 'pointer';
        element.title = `Content filtered: ${type} (${severity} severity)`;
        
        element.addEventListener('click', () => {
            element.style.filter = 'none';
            element.title = 'Content unblurred';
        }, { once: true });
        
        // Add visual indicator
        this.addFilterIndicator(element, type, severity);
    }

    hideContent(element, type, severity) {
        const placeholder = document.createElement('div');
        placeholder.className = 'safeguard-hidden-content';
        placeholder.innerHTML = `
            <div class="safeguard-placeholder">
                <div class="safeguard-icon">🛡️</div>
                <div class="safeguard-message">
                    <strong>Content Hidden</strong>
                    <p>${type} detected (${severity} severity)</p>
                    <button class="safeguard-show-btn">Show Content</button>
                </div>
            </div>
        `;
        
        const showBtn = placeholder.querySelector('.safeguard-show-btn');
        showBtn.addEventListener('click', () => {
            element.style.display = '';
            placeholder.remove();
        });
        
        element.style.display = 'none';
        element.parentNode.insertBefore(placeholder, element);
    }

    addWarning(element, type, severity) {
        const warning = document.createElement('div');
        warning.className = `safeguard-warning safeguard-warning-${severity}`;
        warning.innerHTML = `
            <div class="safeguard-warning-content">
                <span class="safeguard-warning-icon">⚠️</span>
                <span class="safeguard-warning-text">
                    ${type} detected (${severity} severity)
                </span>
                <button class="safeguard-warning-close">×</button>
            </div>
        `;
        
        const closeBtn = warning.querySelector('.safeguard-warning-close');
        closeBtn.addEventListener('click', () => warning.remove());
        
        element.parentNode.insertBefore(warning, element);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (warning.parentNode) {
                warning.remove();
            }
        }, 5000);
    }

    addFilterIndicator(element, type, severity) {
        const indicator = document.createElement('div');
        indicator.className = `safeguard-filter-indicator safeguard-${severity}`;
        indicator.innerHTML = `
            <span class="safeguard-indicator-icon">🛡️</span>
            <span class="safeguard-indicator-text">${type}</span>
        `;
        
        // Position indicator
        element.style.position = 'relative';
        indicator.style.position = 'absolute';
        indicator.style.top = '10px';
        indicator.style.right = '10px';
        indicator.style.zIndex = '10000';
        
        element.appendChild(indicator);
    }

    createWarningOverlay() {
        // Inject CSS for warning styles
        const style = document.createElement('style');
        style.textContent = `
            .safeguard-hidden-content {
                background: #f8fafc;
                border: 2px dashed #cbd5e1;
                border-radius: 8px;
                padding: 20px;
                margin: 10px 0;
                text-align: center;
            }
            
            .safeguard-placeholder {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 15px;
            }
            
            .safeguard-icon {
                font-size: 24px;
            }
            
            .safeguard-message strong {
                display: block;
                margin-bottom: 5px;
                color: #1e293b;
            }
            
            .safeguard-message p {
                margin: 0 0 10px 0;
                color: #64748b;
                font-size: 14px;
            }
            
            .safeguard-show-btn {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                border: none;
                padding: 8px 16px;
                border-radius: 6px;
                cursor: pointer;
                font-size: 14px;
                font-weight: 500;
            }
            
            .safeguard-show-btn:hover {
                opacity: 0.9;
            }
            
            .safeguard-warning {
                background: #fef3c7;
                border: 1px solid #f59e0b;
                border-radius: 6px;
                padding: 12px;
                margin: 5px 0;
                animation: safeguard-slide-in 0.3s ease;
            }
            
            .safeguard-warning-high {
                background: #fef2f2;
                border-color: #dc2626;
            }
            
            .safeguard-warning-content {
                display: flex;
                align-items: center;
                gap: 10px;
            }
            
            .safeguard-warning-text {
                flex: 1;
                font-size: 14px;
                font-weight: 500;
            }
            
            .safeguard-warning-close {
                background: none;
                border: none;
                font-size: 18px;
                cursor: pointer;
                padding: 0;
                width: 24px;
                height: 24px;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            
            .safeguard-filter-indicator {
                background: rgba(0, 0, 0, 0.8);
                color: white;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 12px;
                display: flex;
                align-items: center;
                gap: 4px;
                pointer-events: none;
            }
            
            .safeguard-high {
                background: rgba(220, 38, 38, 0.9);
            }
            
            .safeguard-medium {
                background: rgba(245, 158, 11, 0.9);
            }
            
            @keyframes safeguard-slide-in {
                from {
                    opacity: 0;
                    transform: translateY(-10px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }
        `;
        
        document.head.appendChild(style);
    }

    async logDetection(type, site, severity) {
        try {
            // Update daily stats
            const today = new Date().toDateString();
            const result = await chrome.storage.sync.get([
                'lastStatsDate',
                'blockedToday',
                'warningsToday'
            ]);
            
            // Reset stats if it's a new day
            if (result.lastStatsDate !== today) {
                await chrome.storage.sync.set({
                    lastStatsDate: today,
                    blockedToday: 0,
                    warningsToday: 0
                });
            }
            
            // Increment appropriate counter
            const key = this.settings.action === 'warn' ? 'warningsToday' : 'blockedToday';
            const currentCount = result[key] || 0;
            await chrome.storage.sync.set({
                [key]: currentCount + 1
            });
            
        } catch (error) {
            console.error('Error logging detection:', error);
        }
    }
}

// Initialize content moderator when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        new ContentModerator();
    });
} else {
    new ContentModerator();
}