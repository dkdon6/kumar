/**
 * IndexedDB + LocalStorage Dual-Engine Database for VEENA PHONEX
 * Bulletproof offline storage: Automatically falls back to LocalStorage
 * if IndexedDB is blocked or restricted on file:/// origins.
 */
const DB_NAME = 'VeenaPhonexDB';
const DB_VERSION = 1;

class LocalStorageStore {
    constructor() {
        this.prefix = 'vp_db_';
    }

    _getKey(storeName) {
        return this.prefix + storeName;
    }

    _getList(storeName) {
        try {
            const data = localStorage.getItem(this._getKey(storeName));
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('LocalStorage read error:', e);
            return [];
        }
    }

    _saveList(storeName, list) {
        try {
            localStorage.setItem(this._getKey(storeName), JSON.stringify(list));
        } catch (e) {
            console.error('LocalStorage write error:', e);
        }
    }

    async add(storeName, data) {
        const list = this._getList(storeName);
        const newId = Date.now() + Math.floor(Math.random() * 1000);
        const record = { ...data, id: data.id || newId };
        list.push(record);
        this._saveList(storeName, list);
        return record.id;
    }

    async put(storeName, data) {
        const list = this._getList(storeName);
        if (storeName === 'settings') {
            const idx = list.findIndex(item => item.key === data.key);
            if (idx >= 0) list[idx] = data;
            else list.push(data);
        } else {
            const idx = list.findIndex(item => item.id === data.id);
            if (idx >= 0) list[idx] = data;
            else {
                if (!data.id) data.id = Date.now() + Math.floor(Math.random() * 1000);
                list.push(data);
            }
        }
        this._saveList(storeName, list);
        return data.id || data.key;
    }

    async get(storeName, id) {
        const list = this._getList(storeName);
        if (storeName === 'settings') {
            return list.find(item => item.key === id);
        }
        return list.find(item => item.id === Number(id) || item.id === id);
    }

    async getAll(storeName) {
        return this._getList(storeName);
    }

    async delete(storeName, id) {
        const list = this._getList(storeName);
        const filtered = list.filter(item => item.id !== Number(id) && item.id !== id);
        this._saveList(storeName, filtered);
        return true;
    }

    async count(storeName) {
        return this._getList(storeName).length;
    }

    async clear(storeName) {
        this._saveList(storeName, []);
    }
}

class AppDatabase {
    constructor() {
        this.db = null;
        this.useLocalStorage = false;
        this.ls = new LocalStorageStore();
    }

    async init() {
        try {
            if (!window.indexedDB) {
                throw new Error('IndexedDB not supported in this browser');
            }
            await this.initIndexedDB();
        } catch (err) {
            console.warn('IndexedDB failed or blocked (using LocalStorage fallback):', err);
            this.useLocalStorage = true;
        }

        await this.initDefaultSettings();
        await this.initDemoDataIfEmpty();
        return true;
    }

    async initIndexedDB() {
        return new Promise((resolve, reject) => {
            try {
                const request = indexedDB.open(DB_NAME, DB_VERSION);

                request.onupgradeneeded = (event) => {
                    const db = event.target.result;

                    // 1. Bills / Invoices Store
                    if (!db.objectStoreNames.contains('bills')) {
                        const billStore = db.createObjectStore('bills', { keyPath: 'id', autoIncrement: true });
                        billStore.createIndex('invoiceNo', 'invoiceNo', { unique: true });
                        billStore.createIndex('customerPhone', 'customerPhone', { unique: false });
                        billStore.createIndex('customerName', 'customerName', { unique: false });
                        billStore.createIndex('date', 'date', { unique: false });
                        billStore.createIndex('paymentStatus', 'paymentStatus', { unique: false });
                        billStore.createIndex('createdAt', 'createdAt', { unique: false });
                    }

                    // 2. Inventory / Products Store
                    if (!db.objectStoreNames.contains('inventory')) {
                        const invStore = db.createObjectStore('inventory', { keyPath: 'id', autoIncrement: true });
                        invStore.createIndex('name', 'name', { unique: false });
                        invStore.createIndex('category', 'category', { unique: false });
                        invStore.createIndex('barcode', 'barcode', { unique: false });
                    }

                    // 3. Customers Store (Khata / Ledger)
                    if (!db.objectStoreNames.contains('customers')) {
                        const custStore = db.createObjectStore('customers', { keyPath: 'id', autoIncrement: true });
                        custStore.createIndex('phone', 'phone', { unique: false });
                        custStore.createIndex('name', 'name', { unique: false });
                    }

                    // 4. Ledger Transactions (Payments & settlements)
                    if (!db.objectStoreNames.contains('transactions')) {
                        const transStore = db.createObjectStore('transactions', { keyPath: 'id', autoIncrement: true });
                        transStore.createIndex('customerId', 'customerId', { unique: false });
                        transStore.createIndex('billId', 'billId', { unique: false });
                        transStore.createIndex('date', 'date', { unique: false });
                    }

                    // 5. App & Shop Settings Store
                    if (!db.objectStoreNames.contains('settings')) {
                        db.createObjectStore('settings', { keyPath: 'key' });
                    }
                };

                request.onsuccess = (event) => {
                    this.db = event.target.result;
                    resolve(this.db);
                };

                request.onerror = (event) => {
                    reject(event.target.error || new Error('IndexedDB permission denied'));
                };

                request.onblocked = () => {
                    console.warn('IndexedDB open blocked');
                };
            } catch (e) {
                reject(e);
            }
        });
    }

    // Default Settings for VEENA PHONEX
    async initDefaultSettings() {
        const defaultSettings = [
            { key: 'shopName', value: 'VEENA PHONEX' },
            { key: 'tagline', value: 'All Types of Mobiles, Accessories & Repairs' },
            { key: 'address', value: 'Main Market, Station Road, Near City Center' },
            { key: 'phone1', value: '9876543210' },
            { key: 'phone2', value: '9123456780' },
            { key: 'email', value: 'veenaphonex@gmail.com' },
            { key: 'gstin', value: '08AAAAA0000A1Z5' },
            { key: 'upiId', value: 'veenaphonex@upi' },
            { key: 'upiName', value: 'VEENA PHONEX' },
            { key: 'invoicePrefix', value: 'VP-' },
            { key: 'nextInvoiceNumber', value: 1001 },
            { key: 'defaultPrintMode', value: 'a4' }, // 'a4', 'a5', 'thermal80', 'thermal58'
            { key: 'termsConditions', value: '1. Goods once sold will not be taken back.\n2. 1-Year brand warranty on new phones (Claim via authorized service center).\n3. No warranty on water damage, broken screens, or burnt components.\n4. Original bill required for any warranty claim.\n5. Thank you for shopping with VEENA PHONEX!' },
            { key: 'bankDetails', value: 'Bank: State Bank of India\nA/C No: 123456789012\nIFSC: SBIN0001234\nAccount Name: VEENA PHONEX' }
        ];

        for (const item of defaultSettings) {
            const existing = await this.getSetting(item.key);
            if (existing === undefined) {
                await this.setSetting(item.key, item.value);
            }
        }
    }

    // Initialize sample starter inventory if empty
    async initDemoDataIfEmpty() {
        try {
            const invCount = await this.count('inventory');
            if (invCount === 0) {
                const sampleProducts = [
                    { name: 'Redmi Note 13 5G (8GB/256GB)', category: 'Mobile', brand: 'Redmi', model: 'Note 13 5G', purchasePrice: 15500, salePrice: 17999, stockQty: 6, imeiList: ['864912048593012', '864912048593013'], barcode: '864912048593012' },
                    { name: 'Samsung Galaxy M34 5G (6GB/128GB)', category: 'Mobile', brand: 'Samsung', model: 'M34 5G', purchasePrice: 14200, salePrice: 16499, stockQty: 4, imeiList: ['354891048572190'], barcode: '354891048572190' },
                    { name: 'Realme 12 Pro 5G (8GB/256GB)', category: 'Mobile', brand: 'Realme', model: '12 Pro 5G', purchasePrice: 21000, salePrice: 23999, stockQty: 5, imeiList: ['863920194857291'], barcode: '863920194857291' },
                    { name: 'Boat Rockerz 255 Pro+ Neckband', category: 'Accessory', brand: 'Boat', model: '255 Pro+', purchasePrice: 750, salePrice: 1199, stockQty: 18, imeiList: [], barcode: '8906080340123' },
                    { name: 'Original 65W Fast Charger (Type-C)', category: 'Accessory', brand: 'Generic', model: '65W SuperVOOC/Warp', purchasePrice: 450, salePrice: 899, stockQty: 25, imeiList: [], barcode: '8901234567890' },
                    { name: '9D Premium Tempered Glass Screen Guard', category: 'Accessory', brand: 'Universal', model: 'All Models', purchasePrice: 25, salePrice: 150, stockQty: 80, imeiList: [], barcode: 'SCREEN9D' },
                    { name: 'Silicone Shockproof Back Cover', category: 'Accessory', brand: 'Universal', model: 'Transparent/Matte', purchasePrice: 40, salePrice: 199, stockQty: 65, imeiList: [], barcode: 'COVER01' },
                    { name: 'Mobile Screen Replacement (Combo Display)', category: 'Service', brand: 'Service', model: 'OG Quality Combo', purchasePrice: 900, salePrice: 1800, stockQty: 999, imeiList: [], barcode: 'SRV-DISPLAY' },
                    { name: 'Mobile Charging Port Repair / Replacement', category: 'Service', brand: 'Service', model: 'CC Board/Socket', purchasePrice: 80, salePrice: 350, stockQty: 999, imeiList: [], barcode: 'SRV-PORT' }
                ];

                for (const prod of sampleProducts) {
                    await this.add('inventory', prod);
                }
            }
        } catch (e) {
            console.error('Demo data init warning:', e);
        }
    }

    // Generic DB Helpers (with auto-fallback to LocalStorage)
    getStore(storeName, mode = 'readonly') {
        const tx = this.db.transaction(storeName, mode);
        return tx.objectStore(storeName);
    }

    async add(storeName, data) {
        if (this.useLocalStorage) {
            return this.ls.add(storeName, data);
        }
        return new Promise((resolve, reject) => {
            try {
                const store = this.getStore(storeName, 'readwrite');
                const req = store.add(data);
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            } catch (e) {
                this.useLocalStorage = true;
                resolve(this.ls.add(storeName, data));
            }
        });
    }

    async put(storeName, data) {
        if (this.useLocalStorage) {
            return this.ls.put(storeName, data);
        }
        return new Promise((resolve, reject) => {
            try {
                const store = this.getStore(storeName, 'readwrite');
                const req = store.put(data);
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            } catch (e) {
                this.useLocalStorage = true;
                resolve(this.ls.put(storeName, data));
            }
        });
    }

    async get(storeName, id) {
        if (this.useLocalStorage) {
            return this.ls.get(storeName, id);
        }
        return new Promise((resolve, reject) => {
            try {
                const store = this.getStore(storeName, 'readonly');
                const req = store.get(id);
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            } catch (e) {
                this.useLocalStorage = true;
                resolve(this.ls.get(storeName, id));
            }
        });
    }

    async getAll(storeName) {
        if (this.useLocalStorage) {
            return this.ls.getAll(storeName);
        }
        return new Promise((resolve, reject) => {
            try {
                const store = this.getStore(storeName, 'readonly');
                const req = store.getAll();
                req.onsuccess = () => resolve(req.result || []);
                req.onerror = () => reject(req.error);
            } catch (e) {
                this.useLocalStorage = true;
                resolve(this.ls.getAll(storeName));
            }
        });
    }

    async delete(storeName, id) {
        if (this.useLocalStorage) {
            return this.ls.delete(storeName, id);
        }
        return new Promise((resolve, reject) => {
            try {
                const store = this.getStore(storeName, 'readwrite');
                const req = store.delete(id);
                req.onsuccess = () => resolve(true);
                req.onerror = () => reject(req.error);
            } catch (e) {
                this.useLocalStorage = true;
                resolve(this.ls.delete(storeName, id));
            }
        });
    }

    async count(storeName) {
        if (this.useLocalStorage) {
            return this.ls.count(storeName);
        }
        return new Promise((resolve, reject) => {
            try {
                const store = this.getStore(storeName, 'readonly');
                const req = store.count();
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            } catch (e) {
                this.useLocalStorage = true;
                resolve(this.ls.count(storeName));
            }
        });
    }

    // Settings helpers
    async getSetting(key) {
        if (this.useLocalStorage) {
            const res = await this.ls.get('settings', key);
            return res ? res.value : undefined;
        }
        return new Promise((resolve) => {
            try {
                const store = this.getStore('settings', 'readonly');
                const req = store.get(key);
                req.onsuccess = () => resolve(req.result ? req.result.value : undefined);
                req.onerror = () => resolve(undefined);
            } catch (e) {
                this.useLocalStorage = true;
                this.getSetting(key).then(resolve);
            }
        });
    }

    async getAllSettings() {
        const list = await this.getAll('settings');
        const map = {};
        for (const item of list) {
            if (item && item.key) map[item.key] = item.value;
        }
        return map;
    }

    async setSetting(key, value) {
        return this.put('settings', { key, value });
    }

    // Next Invoice Number Generator
    async generateNextInvoiceNumber() {
        try {
            const prefix = (await this.getSetting('invoicePrefix')) || 'VP-';
            let num = (await this.getSetting('nextInvoiceNumber')) || 1001;
            
            const bills = await this.getAll('bills');
            const existingNos = new Set(bills.map(b => b.invoiceNo));

            let candidate = `${prefix}${num}`;
            while (existingNos.has(candidate)) {
                num++;
                candidate = `${prefix}${num}`;
            }

            await this.setSetting('nextInvoiceNumber', num + 1);
            return candidate;
        } catch (e) {
            return `VP-${Math.floor(1000 + Math.random() * 9000)}`;
        }
    }

    // Customer Khata & Balances
    async findOrCreateCustomer(name, phone, address = '') {
        if (!phone && !name) return null;
        
        const cleanPhone = (phone || '').trim();
        const cleanName = (name || '').trim();
        const customers = await this.getAll('customers');
        
        let customer = customers.find(c => (cleanPhone && c.phone === cleanPhone) || (cleanName && c.name.toLowerCase() === cleanName.toLowerCase()));

        if (!customer) {
            const newCust = {
                name: cleanName || 'Cash Customer',
                phone: cleanPhone,
                address: address || '',
                totalSpent: 0,
                pendingBalance: 0,
                createdAt: new Date().toISOString()
            };
            const id = await this.add('customers', newCust);
            return { ...newCust, id };
        } else {
            if (address && !customer.address) {
                customer.address = address;
                await this.put('customers', customer);
            }
            return customer;
        }
    }

    // Deduct stock for billed items
    async adjustInventoryStock(items, isReversal = false) {
        try {
            const inventory = await this.getAll('inventory');
            for (const item of items) {
                if (!item.name) continue;
                const factor = isReversal ? 1 : -1;
                const qtyChange = (Number(item.qty) || 1) * factor;

                const product = inventory.find(p => p.id === item.productId || p.name.toLowerCase() === item.name.toLowerCase());
                if (product && product.category !== 'Service') {
                    product.stockQty = Math.max(0, (product.stockQty || 0) + qtyChange);
                    
                    if (item.imei && Array.isArray(product.imeiList)) {
                        if (!isReversal) {
                            product.imeiList = product.imeiList.filter(im => im !== item.imei);
                        } else if (!product.imeiList.includes(item.imei)) {
                            product.imeiList.push(item.imei);
                        }
                    }
                    await this.put('inventory', product);
                }
            }
        } catch (e) {
            console.warn('Stock adjustment warning:', e);
        }
    }

    // Save Complete Bill
    async saveBill(billData) {
        // 1. Customer Khata update
        const customer = await this.findOrCreateCustomer(billData.customerName, billData.customerPhone, billData.customerAddress);
        if (customer) {
            billData.customerId = customer.id;
            customer.totalSpent = (customer.totalSpent || 0) + billData.grandTotal;
            if (billData.balanceAmount > 0) {
                customer.pendingBalance = (customer.pendingBalance || 0) + billData.balanceAmount;
            }
            await this.put('customers', customer);
        }

        // 2. Adjust Stock
        if (billData.items && billData.items.length > 0) {
            await this.adjustInventoryStock(billData.items, false);
        }

        // 3. Save Bill
        billData.createdAt = billData.createdAt || new Date().toISOString();
        billData.updatedAt = new Date().toISOString();
        const billId = await this.add('bills', billData);
        billData.id = billId;

        // 4. Record initial payment transaction if any
        if (billData.paidAmount > 0) {
            await this.add('transactions', {
                customerId: billData.customerId || null,
                customerName: billData.customerName,
                billId: billId,
                invoiceNo: billData.invoiceNo,
                amount: billData.paidAmount,
                mode: billData.paymentMode,
                type: 'INVOICE_PAYMENT',
                note: `Payment for Bill #${billData.invoiceNo}`,
                date: billData.date || new Date().toLocaleDateString('en-GB'),
                timestamp: Date.now()
            });
        }

        return billData;
    }

    // Record Khata Settlement Payment
    async recordKhataPayment(customerId, amount, paymentMode, note = '') {
        const customer = await this.get('customers', customerId);
        if (!customer) throw new Error('Customer not found');

        const payAmt = Number(amount) || 0;
        customer.pendingBalance = Math.max(0, (customer.pendingBalance || 0) - payAmt);
        await this.put('customers', customer);

        const tx = {
            customerId: customer.id,
            customerName: customer.name,
            customerPhone: customer.phone,
            amount: payAmt,
            mode: paymentMode || 'Cash',
            type: 'KHATA_SETTLEMENT',
            note: note || 'Khata Udhar Settlement',
            date: new Date().toLocaleDateString('en-GB'),
            timestamp: Date.now()
        };
        await this.add('transactions', tx);
        return { customer, tx };
    }

    // Full Export to JSON
    async exportBackup() {
        const data = {
            version: '1.0',
            exportedAt: new Date().toISOString(),
            shop: 'VEENA PHONEX',
            settings: await this.getAllSettings(),
            bills: await this.getAll('bills'),
            inventory: await this.getAll('inventory'),
            customers: await this.getAll('customers'),
            transactions: await this.getAll('transactions')
        };
        return JSON.stringify(data, null, 2);
    }

    // Full Import from JSON
    async importBackup(jsonString) {
        const data = JSON.parse(jsonString);
        if (!data || typeof data !== 'object') throw new Error('Invalid backup file format');

        if (this.useLocalStorage) {
            await this.ls.clear('bills');
            await this.ls.clear('inventory');
            await this.ls.clear('customers');
            await this.ls.clear('transactions');
            await this.ls.clear('settings');
        } else {
            const clearStore = async (name) => {
                return new Promise((res) => {
                    try {
                        const store = this.getStore(name, 'readwrite');
                        const req = store.clear();
                        req.onsuccess = () => res();
                        req.onerror = () => res();
                    } catch (e) {
                        res();
                    }
                });
            };
            await clearStore('bills');
            await clearStore('inventory');
            await clearStore('customers');
            await clearStore('transactions');
        }

        if (data.settings) {
            for (const [key, value] of Object.entries(data.settings)) {
                await this.setSetting(key, value);
            }
        }
        if (Array.isArray(data.bills)) {
            for (const b of data.bills) await this.put('bills', b);
        }
        if (Array.isArray(data.inventory)) {
            for (const p of data.inventory) await this.put('inventory', p);
        }
        if (Array.isArray(data.customers)) {
            for (const c of data.customers) await this.put('customers', c);
        }
        if (Array.isArray(data.transactions)) {
            for (const t of data.transactions) await this.put('transactions', t);
        }

        return true;
    }
}

// Global DB instance
window.db = new AppDatabase();
