export const MediaManager = {
    dbName: 'UkiBodyBuildMedia',
    storeName: 'media_store',
    db: null,
    urlCache: new Map(), // To prevent recreating object URLs repeatedly
    urlPending: new Map(), // Odczyt w toku: równoczesne wywołania dostają ten sam adres (jeden obiekt URL)

    init: () => {
        return new Promise((resolve, reject) => {
            if (MediaManager.db) return resolve(MediaManager.db);
            const request = indexedDB.open(MediaManager.dbName, 1);
            
            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(MediaManager.storeName)) {
                    db.createObjectStore(MediaManager.storeName, { keyPath: 'id' });
                }
            };
            
            request.onsuccess = (e) => {
                MediaManager.db = e.target.result;
                resolve(MediaManager.db);
            };
            
            request.onerror = (e) => {
                console.error("MediaManager IndexedDB Error:", e.target.error);
                reject(e.target.error);
            };
        });
    },

    saveMedia: async (dataDataUrlOrBlob) => {
        await MediaManager.init();
        const uuid = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).substr(2);
        const id = 'media://' + uuid;
        
        let blob = dataDataUrlOrBlob;
        
        if (typeof dataDataUrlOrBlob === 'string' && dataDataUrlOrBlob.startsWith('data:')) {
            blob = await (await fetch(dataDataUrlOrBlob)).blob();
        }

        const put = (record) => new Promise((resolve, reject) => {
            try {
                const tx = MediaManager.db.transaction(MediaManager.storeName, 'readwrite');
                const store = tx.objectStore(MediaManager.storeName);
                const req = store.put(record);
                req.onsuccess = () => resolve(id);
                req.onerror = () => reject(req.error);
            } catch (e) {
                reject(e);
            }
        });

        try {
            return await put({ id, blob });
        } catch (e) {
            // Safari w oknie prywatnym (i WebKit w testach) nie zapisuje Blob w IndexedDB: zapis jako bajty.
            if (!(blob instanceof Blob)) throw e;
            return put({ id, bytes: await blob.arrayBuffer(), type: blob.type });
        }
    },

    getMediaBlob: async (id) => {
        await MediaManager.init();
        return new Promise((resolve, reject) => {
            const tx = MediaManager.db.transaction(MediaManager.storeName, 'readonly');
            const store = tx.objectStore(MediaManager.storeName);
            const req = store.get(id);
            req.onsuccess = () => {
                const r = req.result;
                if (r && r.blob) resolve(r.blob);
                else if (r && r.bytes) resolve(new Blob([r.bytes], { type: r.type || '' }));
                else resolve(null);
            };
            req.onerror = () => reject(req.error);
        });
    },
    
    getMediaUrl: async (idOrBase64) => {
        if (!idOrBase64) return null;
        if (idOrBase64.startsWith('data:')) return idOrBase64; // Fallback for old data
        
        if (MediaManager.urlCache.has(idOrBase64)) {
            return MediaManager.urlCache.get(idOrBase64);
        }
        if (MediaManager.urlPending.has(idOrBase64)) {
            return MediaManager.urlPending.get(idOrBase64);
        }

        const pending = MediaManager.getMediaBlob(idOrBase64).then((blob) => {
            // Plik usunięty w trakcie odczytu (deleteMedia zdjął wpis): bez adresu.
            if (!blob || MediaManager.urlPending.get(idOrBase64) !== pending) return null;
            const url = URL.createObjectURL(blob);
            MediaManager.urlCache.set(idOrBase64, url);
            return url;
        }).finally(() => {
            if (MediaManager.urlPending.get(idOrBase64) === pending) MediaManager.urlPending.delete(idOrBase64);
        });
        MediaManager.urlPending.set(idOrBase64, pending);
        return pending;
    },

    getBase64: async (idOrBase64) => {
        if (!idOrBase64) return null;
        if (idOrBase64.startsWith('data:')) return idOrBase64;
        
        const blob = await MediaManager.getMediaBlob(idOrBase64);
        if (!blob) return null;

        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    },

    // Kopia zapasowa: wszystkie pliki jako [{ id, data: 'data:…' }] (zdjęcia sylwetki, diety, treningów, avatar, tapeta).
    exportAll: async () => {
        await MediaManager.init();
        const records = await new Promise((resolve, reject) => {
            const tx = MediaManager.db.transaction(MediaManager.storeName, 'readonly');
            const req = tx.objectStore(MediaManager.storeName).getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = () => reject(req.error);
        });
        const out = [];
        for (const r of records) {
            const blob = r.blob || (r.bytes ? new Blob([r.bytes], { type: r.type || '' }) : null);
            if (!r.id || !blob) continue;
            const data = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(blob);
            });
            out.push({ id: r.id, data });
        }
        return out;
    },

    // Odtworzenie z kopii: pliki wracają pod tymi samymi identyfikatorami media://. Zwraca liczbę zapisanych.
    importAll: async (list) => {
        if (!Array.isArray(list)) return 0;
        await MediaManager.init();
        let n = 0;
        for (const item of list) {
            if (!item || typeof item.id !== 'string' || !item.id.startsWith('media://')) continue;
            if (typeof item.data !== 'string' || !item.data.startsWith('data:')) continue;
            const blob = await (await fetch(item.data)).blob();
            await MediaManager._putRecord({ id: item.id, blob });
            MediaManager.urlPending.delete(item.id);
            if (MediaManager.urlCache.has(item.id)) {
                URL.revokeObjectURL(MediaManager.urlCache.get(item.id));
                MediaManager.urlCache.delete(item.id);
            }
            n += 1;
        }
        return n;
    },

    // Zapis wpisu; Safari w oknie prywatnym (i WebKit w testach) nie zapisuje Blob w IndexedDB: wtedy jako bajty.
    _putRecord: async ({ id, blob }) => {
        const put = (record) => new Promise((resolve, reject) => {
            try {
                const tx = MediaManager.db.transaction(MediaManager.storeName, 'readwrite');
                const req = tx.objectStore(MediaManager.storeName).put(record);
                req.onsuccess = () => resolve(id);
                req.onerror = () => reject(req.error);
            } catch (e) {
                reject(e);
            }
        });
        try {
            return await put({ id, blob });
        } catch (e) {
            if (!(blob instanceof Blob)) throw e;
            return put({ id, bytes: await blob.arrayBuffer(), type: blob.type });
        }
    },

    deleteMedia: async (id) => {
        if (!id || !id.startsWith('media://')) return;
        await MediaManager.init();
        return new Promise((resolve, reject) => {
            const tx = MediaManager.db.transaction(MediaManager.storeName, 'readwrite');
            const store = tx.objectStore(MediaManager.storeName);
            const req = store.delete(id);
            req.onsuccess = () => {
                MediaManager.urlPending.delete(id);
                if (MediaManager.urlCache.has(id)) {
                    URL.revokeObjectURL(MediaManager.urlCache.get(id));
                    MediaManager.urlCache.delete(id);
                }
                resolve();
            };
            req.onerror = () => reject(req.error);
        });
    }
};
window.MediaManager = MediaManager;
