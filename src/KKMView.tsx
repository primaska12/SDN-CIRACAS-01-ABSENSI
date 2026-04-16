import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Save } from 'lucide-react';

const getFaseFromKelas = (nama_kelas: string) => {
  if (!nama_kelas) return 'Semua';
  if (nama_kelas.includes('1') || nama_kelas.includes('2')) return 'A';
  if (nama_kelas.includes('3') || nama_kelas.includes('4')) return 'B';
  if (nama_kelas.includes('5') || nama_kelas.includes('6')) return 'C';
  return 'Semua';
};

const filterMapelsByKelas = (mapels: any[], kelasObj: any) => {
  if (!kelasObj) return mapels;
  const fase = getFaseFromKelas(kelasObj.nama_kelas);
  return mapels.filter(m => {
    if (!m.fase || m.fase === 'Semua') return true;
    const mapelFases = m.fase.split(',').map((f: string) => f.trim());
    return mapelFases.includes(fase) || mapelFases.includes('Semua');
  });
};

export default function KKMView({ activeYear, showAlert, user }: any) {
  const [years, setYears] = useState<any[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [kelas, setKelas] = useState<any[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<number | null>(null);
  const [mapels, setMapels] = useState<any[]>([]);
  const [kkmData, setKkmData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch('/api/tahun-ajaran').then(res => res.json()).then(data => {
      let filteredData = Array.isArray(data) ? data : [];
      if (user.role === 'guru_kelas' && activeYear) {
        filteredData = filteredData.filter((y: any) => y.tahun_ajaran === activeYear.tahun_ajaran);
      }
      setYears(filteredData);
      if (activeYear) setSelectedYear(activeYear.id_tahun);
    }).catch(() => setYears([]));
    fetch('/api/mapel').then(res => res.json()).then(data => setMapels(Array.isArray(data) ? data : [])).catch(() => setMapels([]));
  }, [activeYear, user]);

  useEffect(() => {
    if (selectedYear) {
      fetch(`/api/kelas?yearId=${selectedYear}`)
        .then(res => res.json())
        .then(data => {
          let filtered = Array.isArray(data) ? data : [];
          if (user.role === 'guru_kelas' && user.kelas) {
            filtered = filtered.filter((k: any) => k.nama_kelas === user.kelas);
          }
          setKelas(filtered);
          if (filtered.length > 0) setSelectedKelas(filtered[0].id_kelas_tahun);
          else setSelectedKelas(null);
        })
        .catch(() => setKelas([]));
    }
  }, [selectedYear, user]);

  useEffect(() => {
    if (selectedKelas) {
      setLoading(true);
      fetch(`/api/kkm?kelas_tahun_id=${selectedKelas}`)
        .then(res => res.json())
        .then(data => setKkmData(Array.isArray(data) ? data : []))
        .catch(() => setKkmData([]))
        .finally(() => setLoading(false));
    } else {
      setKkmData([]);
    }
  }, [selectedKelas]);

  const handleKkmChange = (mapelId: number, value: string) => {
    const numValue = parseInt(value) || 0;
    setKkmData(prev => {
      const existing = prev.find(k => k.mapel_id === mapelId);
      if (existing) {
        return prev.map(k => k.mapel_id === mapelId ? { ...k, kkm_value: numValue } : k);
      } else {
        return [...prev, { mapel_id: mapelId, kelas_tahun_id: selectedKelas, kkm_value: numValue }];
      }
    });
  };

  const saveKkm = async () => {
    if (!selectedKelas) return;
    setLoading(true);
    try {
      for (const kkm of kkmData) {
        await fetch('/api/kkm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mapel_id: kkm.mapel_id,
            kelas_tahun_id: selectedKelas,
            kkm_value: kkm.kkm_value
          })
        });
      }
      showAlert('Data KKM berhasil disimpan');
    } catch (err) {
      showAlert('Gagal menyimpan data KKM');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="space-y-6"
    >
      {kelas.length === 0 && user.role === 'guru_kelas' ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-6 rounded-2xl text-center">
          <h3 className="font-bold text-lg mb-2">Belum Ada Kelas</h3>
          <p>Anda belum diatur sebagai wali kelas. Silakan hubungi Admin untuk pengaturan kelas.</p>
        </div>
      ) : (
        <>
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-stone-800">Input KKM</h2>
        <button 
          onClick={saveKkm}
          disabled={loading || !selectedKelas}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 font-medium disabled:opacity-50"
        >
          <Save className="w-4 h-4" /> Simpan KKM
        </button>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div>
            <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tahun Ajaran & Semester</label>
            <select 
              value={selectedYear || ''} 
              onChange={e => setSelectedYear(parseInt(e.target.value))}
              className="w-full px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">Pilih Tahun Ajaran</option>
              {years.map(y => (
                <option key={y.id_tahun} value={y.id_tahun}>{y.tahun_ajaran} - {y.semester}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Kelas</label>
            <select 
              value={selectedKelas || ''} 
              onChange={e => setSelectedKelas(parseInt(e.target.value))}
              className="w-full px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
              disabled={!selectedYear || kelas.length === 0}
            >
              <option value="">Pilih Kelas</option>
              {kelas.map(k => (
                <option key={k.id_kelas_tahun} value={k.id_kelas_tahun}>{k.nama_kelas}</option>
              ))}
            </select>
          </div>
        </div>

        {selectedKelas && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[500px]">
              <thead className="text-xs text-stone-600 bg-stone-50 border-b border-stone-200">
                <tr>
                  <th className="px-4 py-3 font-semibold w-16">No</th>
                  <th className="px-4 py-3 font-semibold">Mata Pelajaran</th>
                  <th className="px-4 py-3 font-semibold w-32">Nilai KKM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filterMapelsByKelas(mapels, kelas.find(k => k.id_kelas_tahun === selectedKelas)).length > 0 ? filterMapelsByKelas(mapels, kelas.find(k => k.id_kelas_tahun === selectedKelas)).map((mapel: any, idx: number) => {
                  const kkm = kkmData.find(k => k.mapel_id === mapel.id);
                  return (
                    <tr key={mapel.id} className="hover:bg-stone-50/50 transition-colors">
                      <td className="px-4 py-3 text-stone-600">{idx + 1}</td>
                      <td className="px-4 py-3 font-medium text-stone-900">{mapel.nama_mapel}</td>
                      <td className="px-4 py-3">
                        <input 
                          type="number" 
                          min="0"
                          max="100"
                          value={kkm ? kkm.kkm_value : 75}
                          onChange={e => handleKkmChange(mapel.id, e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </td>
                    </tr>
                  );
                }) : (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-stone-500">Belum ada data mata pelajaran</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </>
      )}
    </motion.div>
  );
}
