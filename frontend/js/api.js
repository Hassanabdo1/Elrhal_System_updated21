/* =====================================================================
   API LAYER — الجسر بين الواجهة والسيرفر (Node.js + SQLite)
   كل التواصل مع الباك إند يمر من هنا فقط.
===================================================================== */
const Api = {
  base: 'api',

  async login(username, password) {
    const res = await fetch(`${this.base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ username, password })
    });
    if (!res.ok) return null;
    return res.json();
  },

  async logout() {
    try {
      await fetch(`${this.base}/auth/logout`, { method: 'POST', credentials: 'same-origin' });
    } catch (e) { /* ignore network errors on logout */ }
  },

  async me() {
    const res = await fetch(`${this.base}/auth/me`, { credentials: 'same-origin' });
    if (!res.ok) return null;
    return res.json();
  },

  async getState() {
    const res = await fetch(`${this.base}/state`, { credentials: 'same-origin' });
    if (!res.ok) throw new Error('unauthorized');
    return res.json();
  },

  async saveState(data) {
    try {
      const res = await fetch(`${this.base}/state`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(data)
      });
      if (!res.ok) console.error('فشل حفظ البيانات على السيرفر:', res.status);
    } catch (e) {
      console.error('تعذر الاتصال بالسيرفر لحفظ البيانات:', e);
    }
  },

  // تصدير نسخة احتياطية كاملة من بيانات النظام (أدمن فقط) — بيرجع ملف جاهز للتحميل
  async exportBackup() {
    const res = await fetch(`${this.base}/state/export`, { credentials: 'same-origin' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'فشل تصدير النسخة الاحتياطية');
    }
    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="(.+)"/);
    const filename = match ? match[1] : `alrahal-backup-${Date.now()}.json`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
  },

  // استيراد نسخة احتياطية واستبدال كل بيانات النظام الحالية بها (أدمن فقط)
  async importBackup(jsonObject) {
    const res = await fetch(`${this.base}/state/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(jsonObject)
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok || !result.ok) {
      throw new Error(result.error || 'فشل استيراد النسخة الاحتياطية');
    }
    return result;
  }
};
