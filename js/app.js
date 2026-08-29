/**
 * VEENA PHONEX - Complete POS & Billing Application Logic
 * High-performance, offline-first client application
 */

class MobileBillingApp {
    constructor() {
        this.currentTab = 'pos';
        this.cartItems = [];
        this.selectedPayMode = 'Cash';
        this.activeBill = null;
        this.activePrintFormat = 'thermal'; // 'thermal' or 'a4'
        this.shopSettings = {};
        this.theme = localStorage.getItem('vp_theme') || 'dark';
    }

    async init() {
        try {
            await window.db.init();
            this.applyTheme(this.theme);
            await this.loadShopSettings();
            await this.initPosView();
            this.setupAutoCapitalization();
            this.setupKeyboardShortcuts();
            this.updateTodaySaleBadge();
            this.showToast('VEENA PHONEX Billing Software Taiyar Hai!', 'success');
        } catch (err) {
            console.error('Initialization error:', err);
            this.showToast('Database start karne me samasya aayi: ' + err.message, 'error');
        }
    }

    // ==========================================
    // AUTO CAPITALIZATION UTILITY (e.g. deepak kumar -> Deepak Kumar)
    // ==========================================
    toTitleCase(str) {
        if (!str || typeof str !== 'string') return '';
        return str.replace(/\b[a-z]/g, char => char.toUpperCase());
    }

    setupAutoCapitalization() {
        const ids = ['custName', 'custAddress', 'itemName', 'billWarrantyNotes', 'billNotes', 'prodName', 'prodBrand'];
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('input', () => {
                    const start = el.selectionStart;
                    const end = el.selectionEnd;
                    const originalVal = el.value;
                    const titleCased = this.toTitleCase(originalVal);
                    if (originalVal !== titleCased) {
                        el.value = titleCased;
                        if (start !== null && end !== null) {
                            el.setSelectionRange(start, end);
                        }
                    }
                });
                el.addEventListener('blur', () => {
                    el.value = this.toTitleCase(el.value.trim());
                });
            }
        });
    }

    // ==========================================
    // THEME & NAVIGATION
    // ==========================================
    applyTheme(theme) {
        this.theme = theme;
        localStorage.setItem('vp_theme', theme);
        const icon = document.getElementById('themeIcon');
        if (theme === 'light') {
            document.body.classList.add('light-theme');
            if (icon) icon.className = 'fa-solid fa-sun';
        } else {
            document.body.classList.remove('light-theme');
            if (icon) icon.className = 'fa-solid fa-moon';
        }
    }

    toggleTheme() {
        const next = this.theme === 'dark' ? 'light' : 'dark';
        this.applyTheme(next);
    }

    toggleSidebar() {
        const sidebar = document.getElementById('appSidebar');
        if (sidebar) sidebar.classList.toggle('mobile-open');
    }

    async switchTab(tabId) {
        this.currentTab = tabId;

        // Update nav item active states
        const navItems = document.querySelectorAll('.nav-item');
        const tabIndexMap = { 'pos': 0, 'history': 1, 'inventory': 2, 'khata': 3, 'analytics': 4, 'settings': 5 };
        navItems.forEach((el, idx) => {
            if (idx === tabIndexMap[tabId]) el.classList.add('active');
            else el.classList.remove('active');
        });

        // Hide all views & show current
        const views = document.querySelectorAll('.view-section');
        views.forEach(v => v.classList.remove('active'));
        const targetView = document.getElementById(`${tabId}View`);
        if (targetView) targetView.classList.add('active');

        // Update Header Title
        const titles = {
            'pos': '<i class="fa-solid fa-file-invoice-dollar text-primary"></i> Naya Bill Banayein (POS)',
            'history': '<i class="fa-solid fa-clock-rotate-left text-primary"></i> Purane Bills & History Record',
            'inventory': '<i class="fa-solid fa-boxes-stacked text-primary"></i> Stock & Inventory Management',
            'khata': '<i class="fa-solid fa-book-bookmark text-primary"></i> Grahak Khata & Udhar Ledger',
            'analytics': '<i class="fa-solid fa-chart-pie text-primary"></i> Bikri Aur Munafa Hisaab (Analytics)',
            'settings': '<i class="fa-solid fa-gear text-primary"></i> Dukan Ki Settings & Data Backup'
        };
        const headerTitleEl = document.getElementById('pageHeaderTitle');
        if (headerTitleEl) headerTitleEl.innerHTML = titles[tabId] || 'VEENA PHONEX';

        // Close mobile sidebar if open
        const sidebar = document.getElementById('appSidebar');
        if (sidebar) sidebar.classList.remove('mobile-open');

        // Refresh Tab Data
        if (tabId === 'history') await this.filterBills();
        else if (tabId === 'inventory') await this.renderInventory();
        else if (tabId === 'khata') await this.renderKhata();
        else if (tabId === 'analytics') await this.renderAnalytics();
        else if (tabId === 'settings') await this.loadSettingsForm();
    }

    // ==========================================
    // SETTINGS MANAGEMENT
    // ==========================================
    async loadShopSettings() {
        this.shopSettings = await window.db.getAllSettings();
        const sidebarName = document.getElementById('sidebarShopName');
        if (sidebarName) sidebarName.textContent = this.shopSettings.shopName || 'VEENA PHONEX';
        this.activePrintFormat = this.shopSettings.defaultPrintMode || 'thermal';
    }

    async loadSettingsForm() {
        await this.loadShopSettings();
        document.getElementById('setShopName').value = this.shopSettings.shopName || '';
        document.getElementById('setTagline').value = this.shopSettings.tagline || '';
        document.getElementById('setAddress').value = this.shopSettings.address || '';
        document.getElementById('setPhone1').value = this.shopSettings.phone1 || '';
        document.getElementById('setPhone2').value = this.shopSettings.phone2 || '';
        document.getElementById('setGstin').value = this.shopSettings.gstin || '';
        document.getElementById('setUpiId').value = this.shopSettings.upiId || '';
        document.getElementById('setUpiName').value = this.shopSettings.upiName || '';
        document.getElementById('setInvoicePrefix').value = this.shopSettings.invoicePrefix || 'VP-';
        document.getElementById('setDefaultPrintMode').value = this.shopSettings.defaultPrintMode || 'thermal';
        document.getElementById('setTerms').value = this.shopSettings.termsConditions || '';
        document.getElementById('setBankDetails').value = this.shopSettings.bankDetails || '';
    }

    async handleSaveSettings(e) {
        e.preventDefault();
        const settings = {
            shopName: document.getElementById('setShopName').value.trim() || 'VEENA PHONEX',
            tagline: document.getElementById('setTagline').value.trim(),
            address: document.getElementById('setAddress').value.trim(),
            phone1: document.getElementById('setPhone1').value.trim(),
            phone2: document.getElementById('setPhone2').value.trim(),
            gstin: document.getElementById('setGstin').value.trim(),
            upiId: document.getElementById('setUpiId').value.trim(),
            upiName: document.getElementById('setUpiName').value.trim(),
            invoicePrefix: document.getElementById('setInvoicePrefix').value.trim() || 'VP-',
            defaultPrintMode: document.getElementById('setDefaultPrintMode').value,
            termsConditions: document.getElementById('setTerms').value.trim(),
            bankDetails: document.getElementById('setBankDetails').value.trim()
        };

        for (const [key, val] of Object.entries(settings)) {
            await window.db.setSetting(key, val);
        }

        await this.loadShopSettings();
        this.showToast('Shop Settings safaltapurvak save ho gayi!', 'success');
    }

    // ==========================================
    // POS BILLING ENGINE & LIVE CALCULATOR
    // ==========================================
    async initPosView() {
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('posBillDate').value = today;

        // Auto assign next bill invoice no
        const nextNo = await window.db.generateNextInvoiceNumber();
        document.getElementById('posBillNoDisplay').textContent = nextNo;

        this.cartItems = [];
        this.selectedPayMode = 'Cash';
        this.setPayMode('Cash');
        this.renderPosCartTable();
        this.updateLiveItemCalc();
    }

    onCategoryChange() {
        const cat = document.getElementById('itemCategory').value;
        const imeiGroup = document.getElementById('imeiGroup');
        const imeiInput = document.getElementById('itemImei');

        if (cat === 'Mobile') {
            imeiGroup.style.display = 'flex';
            imeiInput.placeholder = '15 Digit IMEI / Serial Number *';
        } else {
            imeiGroup.style.display = 'flex';
            imeiInput.placeholder = 'Serial No (Optional)';
        }
        this.updateLiveItemCalc();
    }

    // Live calculation as user types Rate / Qty / Discount / GST
    updateLiveItemCalc() {
        const qty = parseFloat(document.getElementById('itemQty').value) || 1;
        const rate = parseFloat(document.getElementById('itemRate').value) || 0;
        const discount = parseFloat(document.getElementById('itemDiscount').value) || 0;
        const taxPercent = parseFloat(document.getElementById('itemTax').value) || 0;

        const baseAmount = rate * qty;
        const discounted = Math.max(0, baseAmount - discount);
        const taxAmount = (discounted * taxPercent) / 100;
        const total = discounted + taxAmount;

        const formulaEl = document.getElementById('liveCalcFormula');
        const totalEl = document.getElementById('liveCalcTotal');

        if (formulaEl) {
            let formulaText = `${qty} Nag x ₹${rate.toFixed(2)} = ₹${baseAmount.toFixed(2)}`;
            if (discount > 0) formulaText += ` - ₹${discount.toFixed(2)} (Chhoot)`;
            if (taxPercent > 0) formulaText += ` + ${taxPercent}% GST (₹${taxAmount.toFixed(2)})`;
            formulaEl.textContent = formulaText;
        }

        if (totalEl) {
            totalEl.textContent = `Item Total: ₹ ${total.toFixed(2)}`;
        }
    }

    handleAddItem(e) {
        if (e) e.preventDefault();
        const category = document.getElementById('itemCategory').value;
        let name = this.toTitleCase(document.getElementById('itemName').value.trim());
        const imei = document.getElementById('itemImei').value.trim();
        const qty = parseInt(document.getElementById('itemQty').value, 10) || 1;
        const rate = parseFloat(document.getElementById('itemRate').value) || 0;
        const discount = parseFloat(document.getElementById('itemDiscount').value) || 0;
        const taxPercent = parseFloat(document.getElementById('itemTax').value) || 0;

        if (!name) {
            name = `${category} Item`;
        }

        if (rate <= 0) {
            this.showToast('Kripya Rate / Price (₹) daalein!', 'error');
            document.getElementById('itemRate').focus();
            return;
        }

        // Calculate single item total
        const baseAmount = rate * qty;
        const discounted = Math.max(0, baseAmount - discount);
        const taxAmount = (discounted * taxPercent) / 100;
        const itemTotal = discounted + taxAmount;

        const cartItem = {
            id: Date.now() + Math.random().toString(36).substr(2, 4),
            category,
            name,
            imei,
            qty,
            rate,
            discount,
            taxPercent,
            taxAmount,
            total: itemTotal
        };

        this.cartItems.push(cartItem);
        this.renderPosCartTable();

        // Reset Add Item inputs
        document.getElementById('itemName').value = '';
        document.getElementById('itemImei').value = '';
        document.getElementById('itemQty').value = '1';
        document.getElementById('itemRate').value = '';
        document.getElementById('itemDiscount').value = '0';
        document.getElementById('itemTax').value = '0';
        this.updateLiveItemCalc();
        document.getElementById('itemName').focus();

        this.showToast(`${name} (₹${itemTotal.toFixed(2)}) Bill me add ho gaya!`, 'success');
    }

    removeCartItem(index) {
        this.cartItems.splice(index, 1);
        this.renderPosCartTable();
        this.showToast('Item hata diya gaya', 'info');
    }

    changeCartItemQty(index, delta) {
        if (!this.cartItems[index]) return;
        const item = this.cartItems[index];
        const newQty = Math.max(1, (item.qty || 1) + delta);
        item.qty = newQty;

        const baseAmount = item.rate * newQty;
        const discounted = Math.max(0, baseAmount - (item.discount || 0));
        item.taxAmount = (discounted * (item.taxPercent || 0)) / 100;
        item.total = discounted + item.taxAmount;

        this.renderPosCartTable();
    }

    renderPosCartTable() {
        const tbody = document.getElementById('posItemsBody');
        const countBadge = document.getElementById('posItemCountBadge');
        if (!tbody) return;

        countBadge.textContent = `${this.cartItems.length} Item${this.cartItems.length !== 1 ? 's' : ''}`;

        if (this.cartItems.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; color: var(--text-dim); padding: 28px; font-size: 14px;">
                        <i class="fa-solid fa-cart-shopping" style="font-size: 24px; margin-bottom: 8px; display: block; opacity: 0.4;"></i>
                        Koi item add nahi kiya gaya hai. Upar se Rate aur Qty daal kar <strong>"Bill Me Add Karein"</strong> dabayein!
                    </td>
                </tr>
            `;
            this.calculatePosTotals();
            return;
        }

        tbody.innerHTML = this.cartItems.map((item, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>
                    <div style="font-weight: 700; color: var(--text-main); font-size: 14px;">${item.name}</div>
                    ${item.imei ? `<span class="imei-badge"><i class="fa-solid fa-barcode"></i> IMEI: ${item.imei}</span>` : ''}
                </td>
                <td><span class="badge badge-paid">${item.category}</span></td>
                <td>
                    <div style="display: inline-flex; align-items: center; gap: 4px;">
                        <button type="button" class="btn btn-outline btn-sm" style="padding: 2px 8px;" onclick="app.changeCartItemQty(${index}, -1)">-</button>
                        <span style="font-weight: 800; min-width: 20px; text-align: center;">${item.qty}</span>
                        <button type="button" class="btn btn-outline btn-sm" style="padding: 2px 8px;" onclick="app.changeCartItemQty(${index}, 1)">+</button>
                    </div>
                </td>
                <td class="amount-cell" style="font-weight: 600;">₹${item.rate.toFixed(2)}</td>
                <td class="amount-cell text-warning">${item.discount > 0 ? `-₹${item.discount.toFixed(2)}` : '₹0'}</td>
                <td>${item.taxPercent > 0 ? `${item.taxPercent}%` : '-'}</td>
                <td class="amount-cell" style="color: var(--accent-cyan); font-weight: 800; font-size: 14.5px;">₹${item.total.toFixed(2)}</td>
                <td>
                    <button type="button" class="btn-remove-row" onclick="app.removeCartItem(${index})" title="Item Hatayein">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
            </tr>
        `).join('');

        this.calculatePosTotals();
    }

    calculatePosTotals() {
        let subtotal = 0;
        let totalDiscount = 0;
        let totalTax = 0;
        let grandTotal = 0;

        for (const item of this.cartItems) {
            subtotal += (item.rate * item.qty);
            totalDiscount += (item.discount || 0);
            totalTax += (item.taxAmount || 0);
            grandTotal += item.total;
        }

        const subEl = document.getElementById('posSubTotalDisplay');
        const discEl = document.getElementById('posDiscountDisplay');
        const taxEl = document.getElementById('posTaxDisplay');
        const grandEl = document.getElementById('posGrandTotalDisplay');

        if (subEl) subEl.textContent = `₹ ${subtotal.toFixed(2)}`;
        if (discEl) discEl.textContent = `- ₹ ${totalDiscount.toFixed(2)}`;
        if (taxEl) taxEl.textContent = `+ ₹ ${totalTax.toFixed(2)}`;
        if (grandEl) grandEl.textContent = `₹ ${grandTotal.toFixed(2)}`;

        // Auto set paid amount based on payment mode if not touched
        const paidInput = document.getElementById('posPaidAmount');
        if (paidInput) {
            if (this.selectedPayMode === 'Credit') {
                paidInput.value = 0;
            } else {
                paidInput.value = grandTotal.toFixed(2);
            }
        }

        this.calculateChange();
    }

    setPayMode(mode) {
        this.selectedPayMode = mode;
        const buttons = document.querySelectorAll('.pay-mode-btn');
        buttons.forEach(btn => {
            if (btn.getAttribute('data-mode') === mode) btn.classList.add('active');
            else btn.classList.remove('active');
        });

        const grandTotal = this.cartItems.reduce((acc, it) => acc + it.total, 0);
        const paidInput = document.getElementById('posPaidAmount');
        if (paidInput) {
            if (mode === 'Credit') {
                paidInput.value = 0;
            } else {
                paidInput.value = grandTotal.toFixed(2);
            }
        }
        this.calculateChange();
    }

    calculateChange() {
        const grandTotal = this.cartItems.reduce((acc, it) => acc + it.total, 0);
        const paid = parseFloat(document.getElementById('posPaidAmount').value) || 0;
        const balance = Math.max(0, grandTotal - paid);

        const balEl = document.getElementById('posBalanceAmount');
        if (balEl) {
            balEl.value = `₹ ${balance.toFixed(2)}`;
            if (balance > 0) {
                balEl.style.color = '#f87171'; // Red for due
            } else {
                balEl.style.color = '#34d399'; // Green for cleared
            }
        }
    }

    async processBill(shouldPrint = false, shouldWhatsApp = false) {
        if (this.cartItems.length === 0) {
            this.showToast('Kripya bill me kam se kam 1 item add karein!', 'error');
            return;
        }

        const rawCustName = document.getElementById('custName').value.trim();
        const custName = this.toTitleCase(rawCustName || 'Cash Customer');
        const custPhone = document.getElementById('custPhone').value.trim();
        const custAddress = this.toTitleCase(document.getElementById('custAddress').value.trim());
        const billDate = document.getElementById('posBillDate').value || new Date().toISOString().split('T')[0];
        const invoiceNo = document.getElementById('posBillNoDisplay').textContent;
        const warrantyNotes = this.toTitleCase(document.getElementById('billWarrantyNotes').value.trim());
        const notes = this.toTitleCase(document.getElementById('billNotes').value.trim());

        let subtotal = 0;
        let totalDiscount = 0;
        let totalTax = 0;
        let grandTotal = 0;

        for (const item of this.cartItems) {
            subtotal += (item.rate * item.qty);
            totalDiscount += (item.discount || 0);
            totalTax += (item.taxAmount || 0);
            grandTotal += item.total;
        }

        const paidAmount = parseFloat(document.getElementById('posPaidAmount').value) || 0;
        const balanceAmount = Math.max(0, grandTotal - paidAmount);

        let paymentStatus = 'PAID';
        if (balanceAmount >= grandTotal && paidAmount === 0) paymentStatus = 'UNPAID';
        else if (balanceAmount > 0) paymentStatus = 'PARTIAL';

        const billData = {
            invoiceNo,
            date: billDate,
            time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
            customerName: custName,
            customerPhone: custPhone,
            customerAddress: custAddress,
            items: [...this.cartItems],
            subtotal,
            totalDiscount,
            totalTax,
            grandTotal,
            paidAmount,
            balanceAmount,
            paymentMode: this.selectedPayMode,
            paymentStatus,
            warrantyNotes,
            notes
        };

        try {
            const savedBill = await window.db.saveBill(billData);
            this.activeBill = savedBill;

            this.showToast(`Bill #${invoiceNo} Safaltapurvak Save Ho Gaya!`, 'success');
            await this.updateTodaySaleBadge();

            if (shouldPrint) {
                this.openBillModal(savedBill.id, this.shopSettings.defaultPrintMode || 'thermal');
            } else if (shouldWhatsApp) {
                this.shareBillWhatsAppDirect(savedBill);
            }

            // Reset POS form for next bill
            await this.resetPosForm();

        } catch (err) {
            console.error('Error saving bill:', err);
            this.showToast('Bill save karne me samasya aayi: ' + err.message, 'error');
        }
    }

    async resetPosForm() {
        document.getElementById('custName').value = '';
        document.getElementById('custPhone').value = '';
        document.getElementById('custAddress').value = '';
        document.getElementById('billWarrantyNotes').value = '';
        document.getElementById('billNotes').value = '';
        document.getElementById('posAddItemForm').reset();
        await this.initPosView();
    }

    // ==========================================
    // UNIVERSAL PRINT & PREVIEW ENGINE
    // ==========================================
    async openBillModal(billId, format) {
        const bill = typeof billId === 'object' ? billId : await window.db.get('bills', billId);
        if (!bill) {
            this.showToast('Bill nahi mila!', 'error');
            return;
        }

        this.activeBill = bill;
        const defaultFmt = format || this.shopSettings.defaultPrintMode || 'a4';
        this.activePrintFormat = defaultFmt;

        document.getElementById('modalBillNo').textContent = bill.invoiceNo;
        this.switchPrintFormat(defaultFmt);
        this.openModal('billPrintModal');
    }

    switchPrintFormat(format) {
        let fmt = format;
        if (fmt === 'thermal') fmt = 'thermal80';
        this.activePrintFormat = fmt;

        const btnA4 = document.getElementById('btnFormatA4');
        const btnA5 = document.getElementById('btnFormatA5');
        const btnT80 = document.getElementById('btnFormatThermal80');
        const btnT58 = document.getElementById('btnFormatThermal58');

        if (btnA4) btnA4.className = `print-format-btn ${fmt === 'a4' ? 'active' : ''}`;
        if (btnA5) btnA5.className = `print-format-btn ${fmt === 'a5' ? 'active' : ''}`;
        if (btnT80) btnT80.className = `print-format-btn ${fmt === 'thermal80' ? 'active' : ''}`;
        if (btnT58) btnT58.className = `print-format-btn ${fmt === 'thermal58' ? 'active' : ''}`;

        this.renderBillPreview();
    }

    renderBillPreview() {
        const container = document.getElementById('printableBillArea');
        if (!container || !this.activeBill) return;

        const bill = this.activeBill;
        const shop = this.shopSettings;
        const fmt = this.activePrintFormat;

        if (fmt === 'thermal58') {
            // 1. THERMAL 58mm (2-INCH MINI BLUETOOTH / POS)
            container.innerHTML = `
                <div class="receipt-thermal-58">
                    <div class="shop-name">${shop.shopName || 'VEENA PHONEX'}</div>
                    <div class="shop-sub">${shop.tagline || 'Mobile Store & Repairs'}</div>
                    <div class="shop-sub">${shop.address || ''}</div>
                    <div class="shop-sub">Mob: ${shop.phone1 || ''}</div>
                    ${shop.gstin ? `<div class="shop-sub">GSTIN: ${shop.gstin}</div>` : ''}

                    <div class="divider"></div>

                    <div class="info-row">
                        <span><strong>Bill:</strong> ${bill.invoiceNo}</span>
                        <span>${bill.date}</span>
                    </div>
                    <div class="info-row">
                        <span><strong>Cust:</strong> ${bill.customerName}</span>
                    </div>
                    ${bill.customerPhone ? `<div class="info-row"><span><strong>Mob:</strong> ${bill.customerPhone}</span></div>` : ''}

                    <div class="divider"></div>

                    <table class="thermal-table">
                        <thead>
                            <tr>
                                <th>Item</th>
                                <th style="text-align:center;">Q</th>
                                <th style="text-align:right;">Amt</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${bill.items.map(item => `
                                <tr>
                                    <td>
                                        <strong>${item.name}</strong>
                                        ${item.imei ? `<span class="item-imei-text">IMEI: ${item.imei}</span>` : ''}
                                    </td>
                                    <td style="text-align:center;">${item.qty}</td>
                                    <td style="text-align:right;">₹${item.total.toFixed(2)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>

                    <div class="divider"></div>

                    <div class="info-row total-highlight">
                        <span>TOTAL:</span>
                        <span>₹${bill.grandTotal.toFixed(2)}</span>
                    </div>
                    <div class="info-row">
                        <span>Paid (${bill.paymentMode}):</span>
                        <span>₹${bill.paidAmount.toFixed(2)}</span>
                    </div>
                    ${bill.balanceAmount > 0 ? `
                        <div class="info-row" style="color: #dc2626; font-weight: bold;">
                            <span>Due (Baaki):</span>
                            <span>₹${bill.balanceAmount.toFixed(2)}</span>
                        </div>
                    ` : ''}

                    ${bill.warrantyNotes ? `
                        <div class="divider"></div>
                        <div style="font-size: 9.5px;"><strong>Warranty:</strong> ${bill.warrantyNotes}</div>
                    ` : ''}

                    <div class="thermal-qr-box">
                        <div id="thermalQrContainer"></div>
                        <span style="font-size: 9px; color: #333; margin-top: 2px;">Scan & Pay UPI</span>
                    </div>

                    <div class="divider"></div>
                    <div class="thermal-footer">
                        <p>*** DHANYAWAD ***</p>
                    </div>
                </div>
            `;
            setTimeout(() => this.generateUpiQrCode('thermalQrContainer', bill.grandTotal, bill.invoiceNo, 80), 50);

        } else if (fmt === 'thermal80' || fmt === 'thermal') {
            // 2. THERMAL 80mm (3-INCH STANDARD POS)
            container.innerHTML = `
                <div class="receipt-thermal-80">
                    <div class="shop-name">${shop.shopName || 'VEENA PHONEX'}</div>
                    <div class="shop-sub">${shop.tagline || 'All Types of Mobiles & Accessories'}</div>
                    <div class="shop-sub">${shop.address || ''}</div>
                    <div class="shop-sub">Mob: ${shop.phone1 || ''} ${shop.phone2 ? '/ ' + shop.phone2 : ''}</div>
                    ${shop.gstin ? `<div class="shop-sub">GSTIN: ${shop.gstin}</div>` : ''}

                    <div class="divider"></div>

                    <div class="info-row">
                        <span><strong>Bill No:</strong> ${bill.invoiceNo}</span>
                        <span><strong>Date:</strong> ${bill.date}</span>
                    </div>
                    <div class="info-row">
                        <span><strong>Customer:</strong> ${bill.customerName}</span>
                        <span>${bill.time || ''}</span>
                    </div>
                    ${bill.customerPhone ? `<div class="info-row"><span><strong>Mobile:</strong> ${bill.customerPhone}</span></div>` : ''}

                    <div class="divider"></div>

                    <table class="thermal-table">
                        <thead>
                            <tr>
                                <th style="width: 50%;">Item / Model</th>
                                <th style="text-align: center;">Qty</th>
                                <th style="text-align: right;">Rate</th>
                                <th style="text-align: right;">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${bill.items.map(item => `
                                <tr>
                                    <td>
                                        <strong>${item.name}</strong>
                                        ${item.imei ? `<span class="item-imei-text">IMEI: ${item.imei}</span>` : ''}
                                    </td>
                                    <td style="text-align: center;">${item.qty}</td>
                                    <td style="text-align: right;">₹${item.rate}</td>
                                    <td style="text-align: right;">₹${item.total.toFixed(2)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>

                    <div class="divider"></div>

                    <div class="info-row">
                        <span>Sub Total:</span>
                        <span>₹${bill.subtotal.toFixed(2)}</span>
                    </div>
                    ${bill.totalDiscount > 0 ? `
                        <div class="info-row">
                            <span>Discount:</span>
                            <span>-₹${bill.totalDiscount.toFixed(2)}</span>
                        </div>
                    ` : ''}
                    ${bill.totalTax > 0 ? `
                        <div class="info-row">
                            <span>GST/Tax:</span>
                            <span>+₹${bill.totalTax.toFixed(2)}</span>
                        </div>
                    ` : ''}
                    <div class="info-row total-highlight">
                        <span>GRAND TOTAL:</span>
                        <span>₹${bill.grandTotal.toFixed(2)}</span>
                    </div>
                    <div class="info-row">
                        <span>Payment Mode:</span>
                        <span><strong>${bill.paymentMode}</strong></span>
                    </div>
                    <div class="info-row">
                        <span>Paid Amount:</span>
                        <span>₹${bill.paidAmount.toFixed(2)}</span>
                    </div>
                    ${bill.balanceAmount > 0 ? `
                        <div class="info-row" style="color: #dc2626; font-weight: bold;">
                            <span>Baaki Udhar (Due):</span>
                            <span>₹${bill.balanceAmount.toFixed(2)}</span>
                        </div>
                    ` : ''}

                    ${bill.warrantyNotes ? `
                        <div class="divider"></div>
                        <div style="font-size: 11px;"><strong>Warranty:</strong> ${bill.warrantyNotes}</div>
                    ` : ''}

                    <div class="thermal-qr-box">
                        <div id="thermalQrContainer"></div>
                        <span style="font-size: 10px; color: #444; margin-top: 4px;">Scan & Pay via UPI</span>
                    </div>

                    <div class="divider"></div>
                    <div class="thermal-footer">
                        <p style="font-size: 10px;">${shop.termsConditions ? shop.termsConditions.split('\n')[0] : 'Goods once sold will not be taken back.'}</p>
                        <p style="font-weight: 700; margin-top: 4px;">*** DHANYAWAD / VISIT AGAIN ***</p>
                    </div>
                </div>
            `;
            setTimeout(() => this.generateUpiQrCode('thermalQrContainer', bill.grandTotal, bill.invoiceNo, 100), 50);

        } else if (fmt === 'a5') {
            // 3. A5 HALF-PAGE INVOICE (LASER / INKJET PAPER SAVER)
            container.innerHTML = `
                <div class="receipt-a5">
                    <div class="a5-header">
                        <div>
                            <div class="a5-shop-title">${shop.shopName || 'VEENA PHONEX'}</div>
                            <div class="a5-shop-meta">${shop.tagline || 'Mobile Store & Services'}</div>
                            <div class="a5-shop-meta">${shop.address || ''} | Mob: ${shop.phone1 || ''}</div>
                            ${shop.gstin ? `<div class="a5-shop-meta"><strong>GSTIN:</strong> ${shop.gstin}</div>` : ''}
                        </div>
                        <div class="a5-invoice-badge">
                            <h2>RETAIL INVOICE</h2>
                            <p style="font-size: 11.5px; font-weight: 700;">No: ${bill.invoiceNo}</p>
                            <p style="font-size: 10.5px; color: #64748b;">Date: ${bill.date}</p>
                        </div>
                    </div>

                    <div class="a5-meta-grid">
                        <div>
                            <strong>Billed To:</strong> ${bill.customerName}
                            ${bill.customerPhone ? `<br>Mobile: ${bill.customerPhone}` : ''}
                        </div>
                        <div style="text-align: right;">
                            <strong>Mode:</strong> ${bill.paymentMode} | <strong>Status:</strong> ${bill.paymentStatus}
                            ${bill.warrantyNotes ? `<br>Warranty: ${bill.warrantyNotes}` : ''}
                        </div>
                    </div>

                    <table class="a5-table">
                        <thead>
                            <tr>
                                <th>#</th>
                                <th>Description & IMEI</th>
                                <th style="text-align:center;">Qty</th>
                                <th>Rate</th>
                                <th>Disc</th>
                                <th style="text-align:right;">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${bill.items.map((item, idx) => `
                                <tr>
                                    <td>${idx + 1}</td>
                                    <td>
                                        <strong>${item.name}</strong>
                                        ${item.imei ? `<span style="display:block; font-size:10px; font-family:monospace; color:#4338ca;">IMEI: ${item.imei}</span>` : ''}
                                    </td>
                                    <td style="text-align:center;">${item.qty}</td>
                                    <td>₹${item.rate}</td>
                                    <td>${item.discount > 0 ? `₹${item.discount}` : '-'}</td>
                                    <td style="text-align:right; font-weight:700;">₹${item.total.toFixed(2)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>

                    <div class="a5-summary-grid">
                        <div style="display: flex; gap: 10px; align-items: center; background: #f8fafc; padding: 6px 10px; border-radius: 4px; border: 1px solid #e2e8f0;">
                            <div id="a5QrContainer"></div>
                            <div style="font-size: 10px; color: #475569;">
                                <strong>UPI:</strong> ${shop.upiId || 'shop@upi'}<br>
                                Scan & Pay Online
                            </div>
                        </div>

                        <div class="a5-totals-box">
                            <div class="a5-totals-row">
                                <span>Sub Total:</span>
                                <span>₹${bill.subtotal.toFixed(2)}</span>
                            </div>
                            <div class="a5-totals-row grand-total">
                                <span>Grand Total:</span>
                                <span>₹${bill.grandTotal.toFixed(2)}</span>
                            </div>
                            <div class="a5-totals-row">
                                <span>Paid: ₹${bill.paidAmount.toFixed(2)}</span>
                                ${bill.balanceAmount > 0 ? `<span style="color:#dc2626; font-weight:700;">Due: ₹${bill.balanceAmount.toFixed(2)}</span>` : '<span style="color:#059669; font-weight:700;">PAID</span>'}
                            </div>
                        </div>
                    </div>

                    <div style="display: flex; justify-content: space-between; align-items: flex-end; font-size: 9.5px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 6px;">
                        <div>* Goods once sold will not be taken back. Original bill required for warranty.</div>
                        <div style="text-align: right; font-weight: 700; color: #1e1b4b;">For ${shop.shopName || 'VEENA PHONEX'}</div>
                    </div>
                </div>
            `;
            setTimeout(() => this.generateUpiQrCode('a5QrContainer', bill.grandTotal, bill.invoiceNo, 65), 50);

        } else {
            // 4. A4 FULL-PAGE TAX INVOICE (LASER / INKJET STANDARD)
            container.innerHTML = `
                <div class="receipt-a4">
                    <div class="a4-header">
                        <div>
                            <div class="a4-shop-title">${shop.shopName || 'VEENA PHONEX'}</div>
                            <div class="a4-shop-tagline">${shop.tagline || 'All Types of Mobiles, Accessories & Repairs'}</div>
                            <div class="a4-shop-meta">${shop.address || ''}</div>
                            <div class="a4-shop-meta">Phone: ${shop.phone1 || ''} ${shop.phone2 ? ' | ' + shop.phone2 : ''} | Email: ${shop.email || ''}</div>
                            ${shop.gstin ? `<div class="a4-shop-meta"><strong>GSTIN:</strong> ${shop.gstin}</div>` : ''}
                        </div>
                        <div class="a4-invoice-badge">
                            <h2>RETAIL TAX INVOICE</h2>
                            <p style="font-size: 13px; font-weight: 700; color: #334155;">Invoice No: ${bill.invoiceNo}</p>
                            <p style="font-size: 12px; color: #64748b;">Date: ${bill.date} | ${bill.time || ''}</p>
                        </div>
                    </div>

                    <div class="a4-meta-grid">
                        <div class="a4-meta-col">
                            <h4>Billed To (Customer Details):</h4>
                            <p><strong>Name:</strong> ${bill.customerName}</p>
                            <p><strong>Mobile:</strong> ${bill.customerPhone || 'N/A'}</p>
                            <p><strong>Address:</strong> ${bill.customerAddress || 'N/A'}</p>
                        </div>
                        <div class="a4-meta-col">
                            <h4>Invoice & Payment Details:</h4>
                            <p><strong>Payment Mode:</strong> ${bill.paymentMode}</p>
                            <p><strong>Payment Status:</strong> <span class="badge ${bill.paymentStatus === 'PAID' ? 'badge-paid' : 'badge-unpaid'}">${bill.paymentStatus}</span></p>
                            ${bill.warrantyNotes ? `<p><strong>Warranty:</strong> ${bill.warrantyNotes}</p>` : ''}
                        </div>
                    </div>

                    <table class="a4-table">
                        <thead>
                            <tr>
                                <th style="width: 5%;">#</th>
                                <th style="width: 45%;">Item Description & IMEI Number</th>
                                <th style="width: 10%;">Qty</th>
                                <th style="width: 15%;">Rate (₹)</th>
                                <th style="width: 10%;">Discount</th>
                                <th style="width: 15%; text-align: right;">Amount (₹)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${bill.items.map((item, idx) => `
                                <tr>
                                    <td>${idx + 1}</td>
                                    <td>
                                        <strong>${item.name}</strong>
                                        <div style="font-size: 11px; color: #475569; margin-top: 2px;">
                                            Category: ${item.category} ${item.imei ? ` | <span style="font-family: monospace; font-weight: 700; color: #4f46e5;">IMEI: ${item.imei}</span>` : ''}
                                        </div>
                                    </td>
                                    <td>${item.qty}</td>
                                    <td>₹${item.rate.toFixed(2)}</td>
                                    <td>${item.discount > 0 ? `₹${item.discount}` : '-'}</td>
                                    <td style="text-align: right; font-weight: 700;">₹${item.total.toFixed(2)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>

                    <div class="a4-summary-container">
                        <div class="a4-payment-info">
                            <div class="a4-qr-wrap" id="a4QrContainer"></div>
                            <div>
                                <h5 style="font-size: 12px; font-weight: 700; margin-bottom: 4px; color: #1e293b;">Scan & Pay Online</h5>
                                <p style="font-size: 11px; color: #64748b;">UPI ID: <strong>${shop.upiId || 'shop@upi'}</strong></p>
                                <p style="font-size: 11px; color: #64748b; white-space: pre-line; margin-top: 4px;">${shop.bankDetails || ''}</p>
                            </div>
                        </div>

                        <div class="a4-totals-box">
                            <div class="a4-totals-row">
                                <span>Sub Total:</span>
                                <span>₹${bill.subtotal.toFixed(2)}</span>
                            </div>
                            ${bill.totalDiscount > 0 ? `
                                <div class="a4-totals-row">
                                    <span>Discount:</span>
                                    <span>-₹${bill.totalDiscount.toFixed(2)}</span>
                                </div>
                            ` : ''}
                            ${bill.totalTax > 0 ? `
                                <div class="a4-totals-row">
                                    <span>Tax / GST:</span>
                                    <span>+₹${bill.totalTax.toFixed(2)}</span>
                                </div>
                            ` : ''}
                            <div class="a4-totals-row grand-total">
                                <span>Grand Total:</span>
                                <span>₹${bill.grandTotal.toFixed(2)}</span>
                            </div>
                            <div class="a4-totals-row" style="margin-top: 6px;">
                                <span>Paid Amount:</span>
                                <span style="font-weight: 700; color: #059669;">₹${bill.paidAmount.toFixed(2)}</span>
                            </div>
                            ${bill.balanceAmount > 0 ? `
                                <div class="a4-totals-row" style="color: #dc2626; font-weight: 700;">
                                    <span>Baaki Udhar (Due):</span>
                                    <span>₹${bill.balanceAmount.toFixed(2)}</span>
                                </div>
                            ` : ''}
                        </div>
                    </div>

                    <div class="a4-terms-signature">
                        <div class="a4-terms">
                            <h5>Terms & Conditions:</h5>
                            <ol>
                                ${(shop.termsConditions || 'Goods once sold will not be taken back.').split('\n').map(t => `<li>${t}</li>`).join('')}
                            </ol>
                        </div>
                        <div class="a4-signature-box">
                            <div class="sig-line"></div>
                            <span>For ${shop.shopName || 'VEENA PHONEX'}</span>
                            <span style="font-size: 10px; color: #64748b;">(Authorized Signatory)</span>
                        </div>
                    </div>
                </div>
            `;
            setTimeout(() => this.generateUpiQrCode('a4QrContainer', bill.grandTotal, bill.invoiceNo, 95), 50);
        }

        // Sync to isolated native print container
        setTimeout(() => {
            const printWrapper = document.getElementById('printAreaWrapper');
            if (printWrapper && container) {
                printWrapper.innerHTML = container.innerHTML;
            }
        }, 100);
    }

    printCurrentBill() {
        const container = document.getElementById('printableBillArea');
        const printWrapper = document.getElementById('printAreaWrapper');
        if (container && printWrapper) {
            printWrapper.innerHTML = container.innerHTML;
        }
        window.print();
    }

    generateUpiQrCode(elementId, amount, invoiceNo, size = 100) {
        const el = document.getElementById(elementId);
        if (!el || typeof QRCode === 'undefined') return;
        el.innerHTML = '';

        const upiId = this.shopSettings.upiId || '9876543210@paytm';
        const upiName = encodeURIComponent(this.shopSettings.upiName || this.shopSettings.shopName || 'VEENA PHONEX');
        const upiUrl = `upi://pay?pa=${upiId}&pn=${upiName}&am=${amount.toFixed(2)}&cu=INR&tn=Bill-${invoiceNo}`;

        try {
            new QRCode(el, {
                text: upiUrl,
                width: size,
                height: size,
                colorDark: '#000000',
                colorLight: '#ffffff'
            });
        } catch (e) {
            console.error('QR code render error:', e);
        }
    }

    // ==========================================
    // WHATSAPP BILL SHARE
    // ==========================================
    shareCurrentBillWhatsApp() {
        if (!this.activeBill) return;
        this.shareBillWhatsAppDirect(this.activeBill);
    }

    shareBillWhatsAppDirect(bill) {
        let phone = (bill.customerPhone || '').replace(/\D/g, '');
        if (phone.length === 10) phone = '91' + phone;

        const shop = this.shopSettings;
        let itemLines = bill.items.map((it, i) => `${i + 1}. *${it.name}* ${it.imei ? `(IMEI: ${it.imei})` : ''} - Qty: ${it.qty} x ₹${it.rate} = ₹${it.total}`).join('\n');

        const message = `*${shop.shopName || 'VEENA PHONEX'} - INVOICE*
--------------------------------
🧾 *Bill No:* ${bill.invoiceNo}
📅 *Date:* ${bill.date}
👤 *Customer:* ${bill.customerName}
${bill.customerPhone ? `📞 *Mobile:* ${bill.customerPhone}\n` : ''}--------------------------------
*ITEMS PURCHASED:*
${itemLines}
--------------------------------
💰 *Grand Total:* ₹${bill.grandTotal.toFixed(2)}
💵 *Paid Amount:* ₹${bill.paidAmount.toFixed(2)}
${bill.balanceAmount > 0 ? `⚠️ *Baaki Udhar (Due):* ₹${bill.balanceAmount.toFixed(2)}\n` : '✅ *Payment:* Fully Paid\n'}💳 *Payment Mode:* ${bill.paymentMode}
${bill.warrantyNotes ? `🛡️ *Warranty:* ${bill.warrantyNotes}\n` : ''}--------------------------------
📍 *Address:* ${shop.address || ''}
📞 *Helpline:* ${shop.phone1 || ''}

_Thank you for shopping with ${shop.shopName || 'VEENA PHONEX'}! Visit again._`;

        const waUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}` : `https://wa.me/?text=${encodeURIComponent(message)}`;
        window.open(waUrl, '_blank');
    }

    // ==========================================
    // BILL HISTORY & SEARCH
    // ==========================================
    async filterBills() {
        const query = (document.getElementById('historySearchInput').value || '').trim().toLowerCase();
        const dateFilter = document.getElementById('historyDateFilter').value;
        const statusFilter = document.getElementById('historyStatusFilter').value;

        const allBills = await window.db.getAll('bills');
        allBills.sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date));

        const todayStr = new Date().toISOString().split('T')[0];
        const yesterdayDate = new Date();
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yesterdayStr = yesterdayDate.toISOString().split('T')[0];
        const currentMonthStr = todayStr.substring(0, 7);

        const filtered = allBills.filter(bill => {
            // Search Query Filter (Bill No, Customer Name, Mobile, or IMEI)
            if (query) {
                const matchInvoice = (bill.invoiceNo || '').toLowerCase().includes(query);
                const matchName = (bill.customerName || '').toLowerCase().includes(query);
                const matchPhone = (bill.customerPhone || '').toLowerCase().includes(query);
                const matchImei = (bill.items || []).some(item => (item.imei || '').toLowerCase().includes(query));
                const matchItemName = (bill.items || []).some(item => (item.name || '').toLowerCase().includes(query));

                if (!matchInvoice && !matchName && !matchPhone && !matchImei && !matchItemName) return false;
            }

            // Date Filter
            if (dateFilter === 'today' && bill.date !== todayStr) return false;
            if (dateFilter === 'yesterday' && bill.date !== yesterdayStr) return false;
            if (dateFilter === 'this_month' && (!bill.date || !bill.date.startsWith(currentMonthStr))) return false;

            // Status Filter
            if (statusFilter !== 'all' && bill.paymentStatus !== statusFilter) return false;

            return true;
        });

        this.renderHistoryTable(filtered);
    }

    renderHistoryTable(bills) {
        const tbody = document.getElementById('historyTableBody');
        if (!tbody) return;

        let totalBilled = 0;
        let totalPaid = 0;
        let totalDue = 0;

        for (const b of bills) {
            totalBilled += (b.grandTotal || 0);
            totalPaid += (b.paidAmount || 0);
            totalDue += (b.balanceAmount || 0);
        }

        document.getElementById('histStatCount').textContent = bills.length;
        document.getElementById('histStatTotal').textContent = `₹ ${totalBilled.toLocaleString('en-IN')}`;
        document.getElementById('histStatPaid').textContent = `₹ ${totalPaid.toLocaleString('en-IN')}`;
        document.getElementById('histStatDue').textContent = `₹ ${totalDue.toLocaleString('en-IN')}`;

        if (bills.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; color: var(--text-dim); padding: 32px;">
                        Koi bill nahi mila. Filter badal kar dekhein ya naya bill banayein!
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = bills.map(bill => {
            const statusClass = bill.paymentStatus === 'PAID' ? 'badge-paid' : (bill.paymentStatus === 'PARTIAL' ? 'badge-partial' : 'badge-unpaid');
            const itemsSummary = bill.items.map(it => it.name + (it.imei ? ` [IMEI: ${it.imei}]` : '')).join(', ');

            return `
                <tr>
                    <td><strong>${bill.invoiceNo}</strong></td>
                    <td>
                        <div>${bill.date}</div>
                        <div style="font-size: 11px; color: var(--text-dim);">${bill.time || ''}</div>
                    </td>
                    <td>
                        <div style="font-weight: 600;">${bill.customerName}</div>
                        <div style="font-size: 12px; color: var(--text-muted);">${bill.customerPhone || 'No Mobile'}</div>
                    </td>
                    <td style="max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${itemsSummary}">
                        ${itemsSummary}
                    </td>
                    <td class="amount-cell" style="font-weight: 700;">₹${bill.grandTotal.toFixed(2)}</td>
                    <td class="amount-cell text-success">₹${bill.paidAmount.toFixed(2)}</td>
                    <td class="amount-cell ${bill.balanceAmount > 0 ? 'text-warning' : ''}">₹${bill.balanceAmount.toFixed(2)}</td>
                    <td><span class="badge ${statusClass}">${bill.paymentStatus}</span></td>
                    <td>
                        <div class="action-btn-group">
                            <button class="btn btn-outline btn-sm" onclick="app.openBillModal(${bill.id}, 'thermal')" title="Thermal Print">
                                <i class="fa-solid fa-receipt"></i>
                            </button>
                            <button class="btn btn-outline btn-sm" onclick="app.openBillModal(${bill.id}, 'a4')" title="A4 Print">
                                <i class="fa-solid fa-file-lines"></i>
                            </button>
                            <button class="btn btn-success btn-sm" onclick="app.shareBillByIdWhatsApp(${bill.id})" title="WhatsApp">
                                <i class="fa-brands fa-whatsapp"></i>
                            </button>
                            <button class="btn btn-danger-outline btn-sm" onclick="app.deleteBill(${bill.id})" title="Bill Delete">
                                <i class="fa-solid fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    async shareBillByIdWhatsApp(id) {
        const bill = await window.db.get('bills', id);
        if (bill) {
            this.shareBillWhatsAppDirect(bill);
        } else {
            this.showToast('Bill nahi mila!', 'error');
        }
    }

    async getBillById(id) {
        return window.db.get('bills', id);
    }

    async deleteBill(id) {
        const confirmDel = confirm('Kya aap sach me is bill ko delete karna chahte hain? Isse stock wapas jud jayega.');
        if (!confirmDel) return;

        const bill = await window.db.get('bills', id);
        if (bill) {
            // Reverse stock
            await window.db.adjustInventoryStock(bill.items, true);
            await window.db.delete('bills', id);
            this.showToast('Bill delete kar diya gaya', 'info');
            await this.filterBills();
            await this.updateTodaySaleBadge();
        }
    }

    async exportBillsToCSV() {
        const bills = await window.db.getAll('bills');
        if (bills.length === 0) {
            this.showToast('Export karne ke liye koi bill nahi hai', 'info');
            return;
        }

        let csv = 'Invoice No,Date,Time,Customer Name,Mobile,Items,Grand Total,Paid Amount,Balance Due,Payment Mode,Payment Status\n';
        for (const b of bills) {
            const items = b.items.map(i => `${i.name} (Qty:${i.qty} IMEI:${i.imei || 'NA'})`).join('; ');
            csv += `"${b.invoiceNo}","${b.date}","${b.time || ''}","${b.customerName}","${b.customerPhone || ''}","${items.replace(/"/g, '""')}","${b.grandTotal}","${b.paidAmount}","${b.balanceAmount}","${b.paymentMode}","${b.paymentStatus}"\n`;
        }

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `VEENA_PHONEX_Bills_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.showToast('Excel CSV download ho gaya!', 'success');
    }

    // ==========================================
    // INVENTORY & STOCK
    // ==========================================
    async renderInventory() {
        const query = (document.getElementById('inventorySearchInput').value || '').trim().toLowerCase();
        const catFilter = document.getElementById('inventoryCategoryFilter').value;

        const allProducts = await window.db.getAll('inventory');
        const filtered = allProducts.filter(p => {
            if (catFilter !== 'all' && p.category !== catFilter) return false;
            if (query) {
                const matchName = (p.name || '').toLowerCase().includes(query);
                const matchBrand = (p.brand || '').toLowerCase().includes(query);
                const matchModel = (p.model || '').toLowerCase().includes(query);
                const matchBarcode = (p.barcode || '').toLowerCase().includes(query);
                const matchImei = (p.imeiList || []).some(im => im.toLowerCase().includes(query));
                if (!matchName && !matchBrand && !matchModel && !matchBarcode && !matchImei) return false;
            }
            return true;
        });

        const tbody = document.getElementById('inventoryTableBody');
        if (!tbody) return;

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; color: var(--text-dim); padding: 32px;">
                        Koi product nahi mila. Naya product add karein!
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map((p, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>
                    <strong style="color: var(--text-main);">${p.name}</strong>
                    ${p.barcode ? `<div style="font-size: 11px; color: var(--text-dim);">Code: ${p.barcode}</div>` : ''}
                </td>
                <td><span class="badge badge-paid">${p.category}</span></td>
                <td>${p.brand || '-'} / ${p.model || '-'}</td>
                <td class="amount-cell">₹${p.purchasePrice ? p.purchasePrice.toFixed(2) : '0.00'}</td>
                <td class="amount-cell" style="font-weight: 700; color: var(--accent-cyan);">₹${p.salePrice.toFixed(2)}</td>
                <td>
                    <span class="badge ${p.stockQty > 2 ? 'badge-paid' : 'badge-unpaid'}" style="font-size: 13px;">
                        ${p.stockQty} Nag
                    </span>
                </td>
                <td style="max-width: 200px; font-size: 11px; font-family: var(--font-mono); color: #818cf8;">
                    ${(p.imeiList && p.imeiList.length > 0) ? p.imeiList.join(', ') : '-'}
                </td>
                <td>
                    <div class="action-btn-group">
                        <button class="btn btn-outline btn-sm" onclick="app.editProduct(${p.id})" title="Edit">
                            <i class="fa-solid fa-pen-to-square"></i>
                        </button>
                        <button class="btn btn-danger-outline btn-sm" onclick="app.deleteProduct(${p.id})" title="Delete">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    openAddProductModal() {
        document.getElementById('productModalTitle').innerHTML = '<i class="fa-solid fa-box text-primary"></i> Naya Product Jodein';
        document.getElementById('productForm').reset();
        document.getElementById('prodEditId').value = '';
        this.openModal('productModal');
    }

    async editProduct(id) {
        const prod = await window.db.get('inventory', id);
        if (!prod) return;

        document.getElementById('productModalTitle').innerHTML = '<i class="fa-solid fa-pen-to-square text-primary"></i> Product Edit Karein';
        document.getElementById('prodEditId').value = prod.id;
        document.getElementById('prodCategory').value = prod.category || 'Mobile';
        document.getElementById('prodName').value = prod.name || '';
        document.getElementById('prodBrand').value = prod.brand || '';
        document.getElementById('prodBarcode').value = prod.barcode || '';
        document.getElementById('prodPurchasePrice').value = prod.purchasePrice || 0;
        document.getElementById('prodSalePrice').value = prod.salePrice || 0;
        document.getElementById('prodStockQty').value = prod.stockQty || 0;
        document.getElementById('prodImeis').value = (prod.imeiList || []).join(', ');

        this.openModal('productModal');
    }

    async handleSaveProduct(e) {
        e.preventDefault();
        const editId = document.getElementById('prodEditId').value;
        const category = document.getElementById('prodCategory').value;
        const name = this.toTitleCase(document.getElementById('prodName').value.trim());
        const brand = this.toTitleCase(document.getElementById('prodBrand').value.trim());
        const barcode = document.getElementById('prodBarcode').value.trim();
        const purchasePrice = parseFloat(document.getElementById('prodPurchasePrice').value) || 0;
        const salePrice = parseFloat(document.getElementById('prodSalePrice').value) || 0;
        const stockQty = parseInt(document.getElementById('prodStockQty').value, 10) || 0;
        const imeisRaw = document.getElementById('prodImeis').value.trim();

        const imeiList = imeisRaw ? imeisRaw.split(',').map(s => s.trim()).filter(Boolean) : [];

        const prodData = {
            category,
            name,
            brand,
            barcode,
            purchasePrice,
            salePrice,
            stockQty,
            imeiList,
            updatedAt: new Date().toISOString()
        };

        if (editId) {
            prodData.id = parseInt(editId, 10);
            await window.db.put('inventory', prodData);
            this.showToast('Product update ho gaya!', 'success');
        } else {
            await window.db.add('inventory', prodData);
            this.showToast('Naya Product stock me add ho gaya!', 'success');
        }

        this.closeModal('productModal');
        await this.renderInventory();
    }

    async deleteProduct(id) {
        if (!confirm('Kya aap sach me is product ko stock se delete karna chahte hain?')) return;
        await window.db.delete('inventory', id);
        this.showToast('Product delete ho gaya', 'info');
        await this.renderInventory();
    }

    // Quick Product Selector for POS
    async openProductSelectModal() {
        this.openModal('productSelectModal');
        await this.renderQuickProductList();
    }

    async renderQuickProductList() {
        const query = (document.getElementById('quickProdSearchInput').value || '').trim().toLowerCase();
        const products = await window.db.getAll('inventory');

        const filtered = products.filter(p => {
            if (query) {
                return (p.name || '').toLowerCase().includes(query) || (p.brand || '').toLowerCase().includes(query) || (p.barcode || '').toLowerCase().includes(query);
            }
            return true;
        });

        const tbody = document.getElementById('quickProductListBody');
        if (!tbody) return;

        if (filtered.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-dim); padding: 20px;">Koi product nahi mila.</td></tr>';
            return;
        }

        tbody.innerHTML = filtered.map(p => `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td><span class="badge badge-paid">${p.category}</span></td>
                <td class="amount-cell">₹${p.salePrice.toFixed(2)}</td>
                <td><span class="badge ${p.stockQty > 0 ? 'badge-paid' : 'badge-unpaid'}">${p.stockQty} in stock</span></td>
                <td>
                    <button type="button" class="btn btn-primary btn-sm" onclick="app.pickProductToPos(${p.id})">
                        <i class="fa-solid fa-plus"></i> Select
                    </button>
                </td>
            </tr>
        `).join('');
    }

    async pickProductToPos(productId) {
        const prod = await window.db.get('inventory', productId);
        if (!prod) return;

        document.getElementById('itemCategory').value = prod.category || 'Mobile';
        document.getElementById('itemName').value = prod.name || '';
        document.getElementById('itemRate').value = prod.salePrice || 0;
        document.getElementById('itemQty').value = 1;
        document.getElementById('itemDiscount').value = 0;

        if (prod.imeiList && prod.imeiList.length > 0) {
            document.getElementById('itemImei').value = prod.imeiList[0];
        } else {
            document.getElementById('itemImei').value = '';
        }

        this.closeModal('productSelectModal');
        this.switchTab('pos');
        document.getElementById('itemQty').focus();
        this.showToast(`${prod.name} select ho gaya!`, 'info');
    }

    // ==========================================
    // CUSTOMERS & KHATA (UDHAR)
    // ==========================================
    async renderKhata() {
        const query = (document.getElementById('khataSearchInput').value || '').trim().toLowerCase();
        const filter = document.getElementById('khataBalanceFilter').value;

        const allCustomers = await window.db.getAll('customers');
        let totalUdhar = 0;

        for (const c of allCustomers) {
            totalUdhar += (c.pendingBalance || 0);
        }

        const totalUdharBadge = document.getElementById('totalUdharBadge');
        if (totalUdharBadge) totalUdharBadge.textContent = `Total Baaki Udhar: ₹ ${totalUdhar.toLocaleString('en-IN')}`;

        const filtered = allCustomers.filter(c => {
            if (filter === 'due_only' && (!c.pendingBalance || c.pendingBalance <= 0)) return false;
            if (filter === 'cleared' && c.pendingBalance > 0) return false;
            if (query) {
                const matchName = (c.name || '').toLowerCase().includes(query);
                const matchPhone = (c.phone || '').toLowerCase().includes(query);
                if (!matchName && !matchPhone) return false;
            }
            return true;
        });

        const tbody = document.getElementById('khataTableBody');
        if (!tbody) return;

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" style="text-align: center; color: var(--text-dim); padding: 32px;">
                        Koi customer record nahi mila.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map((c, index) => `
            <tr>
                <td>${index + 1}</td>
                <td><strong>${c.name}</strong></td>
                <td>${c.phone || '-'}</td>
                <td>${c.address || '-'}</td>
                <td class="amount-cell">₹${(c.totalSpent || 0).toFixed(2)}</td>
                <td class="amount-cell" style="font-size: 15px; font-weight: 800; color: ${c.pendingBalance > 0 ? '#f87171' : '#34d399'};">
                    ₹${(c.pendingBalance || 0).toFixed(2)}
                </td>
                <td>
                    <div class="action-btn-group">
                        ${c.pendingBalance > 0 ? `
                            <button class="btn btn-success btn-sm" onclick="app.openKhataPaymentModal(${c.id})">
                                <i class="fa-solid fa-hand-holding-dollar"></i> Jama Karein
                            </button>
                        ` : '<span class="badge badge-paid">Hisaab Chukta</span>'}
                    </div>
                </td>
            </tr>
        `).join('');
    }

    async openKhataPaymentModal(customerId) {
        const cust = await window.db.get('customers', customerId);
        if (!cust) return;

        document.getElementById('khataCustId').value = cust.id;
        document.getElementById('khataCustName').textContent = cust.name;
        document.getElementById('khataCustPhone').textContent = cust.phone ? `Mob: ${cust.phone}` : '';
        document.getElementById('khataCustBalance').textContent = `₹ ${cust.pendingBalance.toFixed(2)}`;
        document.getElementById('khataPayAmount').value = cust.pendingBalance;
        document.getElementById('khataPayAmount').max = cust.pendingBalance;

        this.openModal('khataPayModal');
    }

    async handleKhataPayment(e) {
        e.preventDefault();
        const custId = parseInt(document.getElementById('khataCustId').value, 10);
        const amount = parseFloat(document.getElementById('khataPayAmount').value) || 0;
        const mode = document.getElementById('khataPayMode').value;
        const note = document.getElementById('khataPayNote').value.trim();

        if (amount <= 0) {
            this.showToast('Jama rashi 0 se zyada honi chahiye', 'error');
            return;
        }

        try {
            await window.db.recordKhataPayment(custId, amount, mode, note);
            this.showToast(`₹${amount} Jama ho gaye!`, 'success');
            this.closeModal('khataPayModal');
            await this.renderKhata();
        } catch (err) {
            this.showToast('Payment save karne me error: ' + err.message, 'error');
        }
    }

    // ==========================================
    // REPORTS & ANALYTICS
    // ==========================================
    async renderAnalytics() {
        const range = document.getElementById('analyticsDateRange').value;
        const allBills = await window.db.getAll('bills');

        const todayStr = new Date().toISOString().split('T')[0];
        const currentMonthStr = todayStr.substring(0, 7);

        const filtered = allBills.filter(b => {
            if (range === 'today' && b.date !== todayStr) return false;
            if (range === 'this_month' && (!b.date || !b.date.startsWith(currentMonthStr))) return false;
            return true;
        });

        let totalSales = 0;
        let totalPaid = 0;
        let totalDue = 0;
        let upiTotal = 0;
        let cashTotal = 0;
        let cardTotal = 0;
        let creditTotal = 0;
        let estimatedCost = 0;

        for (const b of filtered) {
            totalSales += (b.grandTotal || 0);
            totalPaid += (b.paidAmount || 0);
            totalDue += (b.balanceAmount || 0);

            if (b.paymentMode === 'UPI') upiTotal += b.paidAmount;
            else if (b.paymentMode === 'Cash') cashTotal += b.paidAmount;
            else if (b.paymentMode === 'Card') cardTotal += b.paidAmount;
            else if (b.paymentMode === 'Credit') creditTotal += b.balanceAmount;

            // Estimate cost based on items
            for (const item of (b.items || [])) {
                estimatedCost += (item.purchasePrice || (item.rate * 0.85)) * (item.qty || 1);
            }
        }

        const grossProfit = Math.max(0, totalSales - estimatedCost);

        document.getElementById('anaTotalSales').textContent = `₹ ${totalSales.toLocaleString('en-IN')}`;
        document.getElementById('anaGrossProfit').textContent = `₹ ${grossProfit.toLocaleString('en-IN')}`;
        document.getElementById('anaUpiCollection').textContent = `₹ ${upiTotal.toLocaleString('en-IN')}`;
        document.getElementById('anaPendingDue').textContent = `₹ ${totalDue.toLocaleString('en-IN')}`;

        document.getElementById('anaCashBreakdown').textContent = `₹ ${cashTotal.toLocaleString('en-IN')}`;
        document.getElementById('anaUpiBreakdown').textContent = `₹ ${upiTotal.toLocaleString('en-IN')}`;
        document.getElementById('anaCardBreakdown').textContent = `₹ ${cardTotal.toLocaleString('en-IN')}`;
        document.getElementById('anaCreditBreakdown').textContent = `₹ ${creditTotal.toLocaleString('en-IN')}`;
    }

    async updateTodaySaleBadge() {
        const allBills = await window.db.getAll('bills');
        const todayStr = new Date().toISOString().split('T')[0];
        const todayBills = allBills.filter(b => b.date === todayStr);

        const total = todayBills.reduce((acc, b) => acc + (b.grandTotal || 0), 0);
        const badge = document.getElementById('sidebarTodaySale');
        if (badge) badge.textContent = `₹ ${total.toLocaleString('en-IN')}`;
    }

    // ==========================================
    // BACKUP & RESTORE
    // ==========================================
    async downloadBackupFile() {
        try {
            const backupJson = await window.db.exportBackup();
            const blob = new Blob([backupJson], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `VEENA_PHONEX_Backup_${new Date().toISOString().split('T')[0]}.json`;
            a.click();
            URL.revokeObjectURL(url);
            this.showToast('Backup file download ho gayi!', 'success');
        } catch (err) {
            this.showToast('Backup download me samasya aayi: ' + err.message, 'error');
        }
    }

    async handleRestoreBackup(e) {
        const file = e.target.files[0];
        if (!file) return;

        const confirmRestore = confirm('Dhyan dein: Is backup file ko import karne se purana data replace ho jayega. Kya aap aage badhna chahte hain?');
        if (!confirmRestore) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                await window.db.importBackup(event.target.result);
                this.showToast('Data Safaltapurvak Restore Ho Gaya!', 'success');
                setTimeout(() => window.location.reload(), 1200);
            } catch (err) {
                this.showToast('Backup Restore Fail Ho Gaya: ' + err.message, 'error');
            }
        };
        reader.readAsText(file);
    }

    // ==========================================
    // UI MODAL & TOAST HELPERS
    // ==========================================
    openModal(id) {
        const modal = document.getElementById(id);
        if (modal) modal.classList.add('active');
    }

    closeModal(id) {
        const modal = document.getElementById(id);
        if (modal) modal.classList.remove('active');
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let icon = 'fa-info-circle';
        if (type === 'success') icon = 'fa-circle-check';
        else if (type === 'error') icon = 'fa-triangle-exclamation';

        toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
            toast.style.transition = 'all 0.3s';
            setTimeout(() => toast.remove(), 300);
        }, 3500);
    }

    setupKeyboardShortcuts() {
        window.addEventListener('keydown', (e) => {
            // Ctrl + P to Print
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
                if (this.currentTab === 'pos') {
                    e.preventDefault();
                    this.processBill(true);
                }
            }
        });
    }
}

// Global App Instance
window.app = new MobileBillingApp();
document.addEventListener('DOMContentLoaded', () => {
    window.app.init();
});
