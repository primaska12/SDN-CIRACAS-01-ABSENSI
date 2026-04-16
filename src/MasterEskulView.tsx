import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, Trash2, Save, Activity, User } from 'lucide-react';

export default function MasterEskulView({ showAlert }: { showAlert: (msg: string) => void }) {
  const [ekskulList, setEkskulList] = useState<string[]>([]);
  const [ekskulPembina, setEkskulPembina] = useState<Record<string, number>>({});
  const [teachers, setTeachers] = useState<any[]>([]);
  const [newEkskul, setNewEkskul] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/settings').then(res => res.json()).then(data => {
      if (data.ekskul_list) {
        setEkskulList(data.ekskul_list.split(',').map((s: string) => s.trim()).filter(Boolean));
      } else {
        setEkskulList(['Hadro', 'Marawis', 'PMR']);
      }
      if (data.ekskul_pembina) {
        try {
          setEkskulPembina(JSON.parse(data.ekskul_pembina));
        } catch (e) {
          setEkskulPembina({});
        }
      }
    });
    fetch('/api/users').then(res => res.json()).then(data => {
      setTeachers(data.filter((u: any) => u.role === 'guru_mapel' || u.role === 'guru_kelas'));
    });
  }, []);

  const handleAdd = () => {
    if (!newEkskul.trim()) return;
    if (ekskulList.includes(newEkskul.trim())) {
      showAlert('Ekstrakurikuler sudah ada');
      return;
    }
    setEkskulList([...ekskulList, newEkskul.trim()]);
    setNewEkskul('');
  };

  const handleDelete = (index: number) => {
    const newList = [...ekskulList];
    const deletedEkskul = newList.splice(index, 1)[0];
    setEkskulList(newList);
    
    const newPembina = { ...ekskulPembina };
    delete newPembina[deletedEkskul];
    setEkskulPembina(newPembina);
  };

  const handlePembinaChange = (ekskul: string, teacherId: number) => {
    setEkskulPembina(prev => ({
      ...prev,
      [ekskul]: teacherId
    }));
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          ekskul_list: ekskulList.join(', '),
          ekskul_pembina: JSON.stringify(ekskulPembina)
        })
      });
      showAlert('Daftar Ekstrakurikuler berhasil disimpan');
    } catch (err) {
      showAlert('Gagal menyimpan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 max-w-3xl">
      <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-600" />
            Master Ekstrakurikuler
          </h3>
          <button 
            onClick={handleSave}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 font-medium transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" /> {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>

        <div className="flex gap-2 mb-6">
          <input 
            type="text" 
            value={newEkskul}
            onChange={e => setNewEkskul(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleAdd(); }}
            placeholder="Nama Ekstrakurikuler Baru..."
            className="flex-1 px-4 py-2 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button 
            onClick={handleAdd}
            className="px-4 py-2 bg-stone-800 text-white rounded-xl hover:bg-stone-900 font-medium transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Tambah
          </button>
        </div>

        <div className="space-y-3">
          {ekskulList.map((ekskul, idx) => (
            <div key={idx} className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-stone-50 rounded-xl border border-stone-100 gap-4">
              <span className="font-medium text-stone-700 w-full sm:w-1/3">{ekskul}</span>
              <div className="w-full sm:flex-1 flex items-center gap-3">
                <User className="w-4 h-4 text-stone-400 shrink-0" />
                <select
                  value={ekskulPembina[ekskul] || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val) {
                      handlePembinaChange(ekskul, parseInt(val));
                    } else {
                      const newPembina = { ...ekskulPembina };
                      delete newPembina[ekskul];
                      setEkskulPembina(newPembina);
                    }
                  }}
                  className="flex-1 px-3 py-2 border border-stone-200 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
                >
                  <option value="">-- Pilih Guru Pembina --</option>
                  {teachers.map(t => (
                    <option key={t.id_user} value={t.id_user}>{t.nama}</option>
                  ))}
                </select>
                <button 
                  onClick={() => handleDelete(idx)}
                  className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                  title="Hapus Ekstrakurikuler"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {ekskulList.length === 0 && (
            <div className="text-center py-8 text-stone-400 text-sm">
              Belum ada ekstrakurikuler
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
