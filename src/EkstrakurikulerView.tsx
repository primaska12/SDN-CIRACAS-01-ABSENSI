import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Save, Loader2, Edit2, X, Trash2 } from 'lucide-react';

interface EkstrakurikulerViewProps {
  activeYear: any;
  showAlert: (msg: string) => void;
  user: any;
}

export default function EkstrakurikulerView({ activeYear, showAlert, user }: EkstrakurikulerViewProps) {
  const [years, setYears] = useState<any[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [kelas, setKelas] = useState<any[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<number | null>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [ekskulData, setEkskulData] = useState<Record<string, { predikat: string, keterangan: string }>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<Record<string, string>>({});
  
  const [deskripsiList, setDeskripsiList] = useState<any[]>([]);
  const [showDeskripsiModal, setShowDeskripsiModal] = useState(false);
  const [newDeskripsi, setNewDeskripsi] = useState('');

  const rawKegiatanList = settings.ekskul_list ? settings.ekskul_list.split(',').map(s => s.trim()).filter(Boolean) : ['Hadro', 'Marawis', 'PMR'];
  
  let kegiatanList = rawKegiatanList;
  if (user.role !== 'admin') {
    if (settings.ekskul_pembina) {
      try {
        const pembinaMap = JSON.parse(settings.ekskul_pembina);
        kegiatanList = rawKegiatanList.filter(k => pembinaMap[k] === user.id_user);
      } catch (e) {
        kegiatanList = [];
      }
    } else {
      kegiatanList = [];
    }
  }

  const [selectedKegiatan, setSelectedKegiatan] = useState<string>('');
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkPredikat, setBulkPredikat] = useState('');
  const [bulkKeterangan, setBulkKeterangan] = useState('');

  const toggleStudent = (id: string) => {
    setSelectedStudents(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  };

  const toggleAllStudents = () => {
    if (selectedStudents.length === students.length) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(students.map(s => s.id_siswa.toString()));
    }
  };

  const handleBulkApply = () => {
    if (selectedStudents.length === 0) return;
    
    setEkskulData(prev => {
      const newData = { ...prev };
      selectedStudents.forEach(idStr => {
        const id = parseInt(idStr);
        newData[id] = {
          predikat: bulkPredikat || newData[id]?.predikat || '',
          keterangan: bulkKeterangan || newData[id]?.keterangan || ''
        };
      });
      return newData;
    });
    
    setShowBulkModal(false);
    setBulkPredikat('');
    setBulkKeterangan('');
    setSelectedStudents([]);
    showAlert('Perubahan massal diterapkan. Jangan lupa klik Simpan Nilai.');
  };

  useEffect(() => {
    fetch('/api/settings').then(res => res.json()).then(data => {
      setSettings(data);
      const list = data.ekskul_list ? data.ekskul_list.split(',').map((s: string) => s.trim()).filter(Boolean) : ['Hadro', 'Marawis', 'PMR'];
      
      let filteredList = list;
      if (user.role !== 'admin') {
        if (data.ekskul_pembina) {
          try {
            const pembinaMap = JSON.parse(data.ekskul_pembina);
            filteredList = list.filter((k: string) => pembinaMap[k] === user.id_user);
          } catch (e) {
            filteredList = [];
          }
        } else {
          filteredList = [];
        }
      }
      
      if (filteredList.length > 0) setSelectedKegiatan(filteredList[0]);
    });
    fetch('/api/tahun-ajaran').then(res => res.json()).then(data => {
      let filteredData = Array.isArray(data) ? data : [];
      if (user.role === 'guru_kelas' && activeYear) {
        filteredData = filteredData.filter((y: any) => y.tahun_ajaran === activeYear.tahun_ajaran);
      }
      setYears(filteredData);
      if (activeYear) setSelectedYear(activeYear.id_tahun);
    });
  }, [activeYear, user]);

  useEffect(() => {
    if (selectedYear) {
      fetch(`/api/kelas?yearId=${selectedYear}`).then(res => res.json()).then(data => {
        // Filter classes if needed based on user role
        let filtered = data;
        if (user.role === 'guru_kelas') {
          filtered = data.filter((k: any) => k.wali_kelas === user.id_user);
        }
        setKelas(filtered);
        if (filtered.length > 0) {
          setSelectedKelas(filtered[0].id_kelas_tahun);
        }
      });
    }
  }, [selectedYear, user]);

  useEffect(() => {
    if (selectedKelas && selectedYear && selectedKegiatan) {
      fetchData();
      fetchDeskripsiList();
    }
  }, [selectedKelas, selectedYear, selectedKegiatan]);

  const fetchDeskripsiList = async () => {
    if (!selectedKegiatan) return;
    try {
      const res = await fetch(`/api/deskripsi-ekskul?kegiatan=${selectedKegiatan}`);
      const data = await res.json();
      setDeskripsiList(data);
    } catch (err) {
      console.error('Failed to fetch deskripsi ekskul', err);
    }
  };

  const handleAddDeskripsi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedKegiatan || !newDeskripsi.trim()) return;
    try {
      await fetch('/api/deskripsi-ekskul', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kegiatan: selectedKegiatan, deskripsi: newDeskripsi })
      });
      setNewDeskripsi('');
      fetchDeskripsiList();
    } catch (err) {
      console.error(err);
      showAlert('Gagal menambahkan deskripsi');
    }
  };

  const handleDeleteDeskripsi = async (id: number) => {
    try {
      await fetch(`/api/deskripsi-ekskul/${id}`, { method: 'DELETE' });
      fetchDeskripsiList();
    } catch (err) {
      console.error(err);
      showAlert('Gagal menghapus deskripsi');
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const yearObj = years.find(y => y.id_tahun === selectedYear);
      if (!yearObj) return;

      const statusQuery = user.role !== 'admin' ? '&status=Aktif' : '';
      const [studentsRes, ekskulRes] = await Promise.all([
        fetch(`/api/siswa?id_kelas_tahun=${selectedKelas}${statusQuery}`),
        fetch(`/api/ekstrakurikuler?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`)
      ]);

      const studentsData = await studentsRes.json();
      const ekskulDataRaw = await ekskulRes.json();

      setStudents(Array.isArray(studentsData) ? studentsData : []);
      
      const ekskulMap: Record<string, { predikat: string, keterangan: string }> = {};
      if (Array.isArray(ekskulDataRaw)) {
        ekskulDataRaw.forEach(e => {
          if (e.kegiatan === selectedKegiatan) {
            ekskulMap[e.siswa_id] = { predikat: e.predikat, keterangan: e.keterangan || '' };
          }
        });
      }
      setEkskulData(ekskulMap);
    } catch (err) {
      console.error(err);
      showAlert('Gagal mengambil data ekstrakurikuler');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!selectedKelas || !selectedYear || !selectedKegiatan) return;
    setSaving(true);
    try {
      const yearObj = years.find(y => y.id_tahun === selectedYear);
      if (!yearObj) return;

      const dataToSave = students.map(s => ({
        siswa_id: s.id_siswa,
        semester: yearObj.semester,
        tahun_ajaran: yearObj.tahun_ajaran,
        kegiatan: selectedKegiatan,
        predikat: ekskulData[s.id_siswa]?.predikat || '',
        keterangan: ekskulData[s.id_siswa]?.keterangan || ''
      }));

      const res = await fetch('/api/ekstrakurikuler/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: dataToSave })
      });

      if (!res.ok) throw new Error('Failed to save');
      showAlert('Data ekstrakurikuler berhasil disimpan');
    } catch (err) {
      console.error(err);
      showAlert('Gagal menyimpan data ekstrakurikuler');
    } finally {
      setSaving(false);
    }
  };

  const handlePredikatChange = (siswaId: number, val: string) => {
    setEkskulData(prev => ({
      ...prev,
      [siswaId]: { ...prev[siswaId], predikat: val }
    }));
  };

  const handleKeteranganChange = (siswaId: number, val: string) => {
    setEkskulData(prev => ({
      ...prev,
      [siswaId]: { ...prev[siswaId], keterangan: val }
    }));
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {kelas.length === 0 && user.role === 'guru_kelas' ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-6 rounded-2xl text-center">
          <h3 className="font-bold text-lg mb-2">Belum Ada Kelas</h3>
          <p>Anda belum diatur sebagai wali kelas. Silakan hubungi Admin untuk pengaturan kelas.</p>
        </div>
      ) : (
        <>
      <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex flex-wrap gap-4 items-end">
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tahun Ajaran</label>
          <select 
            value={selectedYear || ''} 
            onChange={e => setSelectedYear(Number(e.target.value))}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50"
          >
            {years.map(y => (
              <option key={y.id_tahun} value={y.id_tahun}>{y.tahun_ajaran} - {y.semester}</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Kelas</label>
          <select 
            value={selectedKelas || ''} 
            onChange={e => setSelectedKelas(Number(e.target.value))}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50"
          >
            {kelas.map(k => (
              <option key={k.id_kelas_tahun} value={k.id_kelas_tahun}>{k.nama_kelas}</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Ekstrakurikuler</label>
          {kegiatanList.length === 0 ? (
            <div className="w-full px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 text-red-600 text-sm">
              Anda belum ditugaskan sebagai pembina.
            </div>
          ) : (
            <select 
              value={selectedKegiatan} 
              onChange={e => setSelectedKegiatan(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50"
            >
              {kegiatanList.map(k => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-stone-200 flex justify-between items-center bg-stone-50">
          <div className="flex items-center gap-4">
            <h3 className="font-bold text-stone-800">Input Nilai Ekstrakurikuler: {selectedKegiatan}</h3>
          </div>
          <button 
            onClick={handleSave}
            disabled={saving || loading || students.length === 0 || kegiatanList.length === 0}
            className="bg-emerald-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-emerald-700 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
            Simpan Nilai
          </button>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[800px]">
            <thead className="bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase w-16 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <input 
                      type="checkbox" 
                      checked={students.length > 0 && selectedStudents.length === students.length}
                      onChange={toggleAllStudents}
                      className="rounded border-stone-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    {selectedStudents.length > 0 && (
                      <button
                        onClick={() => setShowBulkModal(true)}
                        className="text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded text-[10px] uppercase tracking-wider font-bold transition-colors"
                        title="Terapkan ke siswa terpilih"
                      >
                        Bulk Edit ({selectedStudents.length})
                      </button>
                    )}
                  </div>
                </th>
                <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase w-16 text-center">No</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Nama Siswa</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase w-48">Predikat</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">
                  <div className="flex items-center gap-2">
                    Keterangan
                    {selectedKegiatan && (
                      <button onClick={() => setShowDeskripsiModal(true)} className="text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1 rounded transition-colors" title="Kelola Deskripsi">
                        <Edit2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-stone-500">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-emerald-500" />
                    Memuat data siswa...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-stone-500">
                    Tidak ada siswa di kelas ini.
                  </td>
                </tr>
              ) : (
                students.map((s, idx) => (
                  <tr key={s.id_siswa} className="hover:bg-stone-50/50 transition-colors">
                    <td className="px-6 py-4 text-center">
                      <input 
                        type="checkbox" 
                        checked={selectedStudents.includes(s.id_siswa.toString())}
                        onChange={() => toggleStudent(s.id_siswa.toString())}
                        className="rounded border-stone-300 text-emerald-600 focus:ring-emerald-500"
                      />
                    </td>
                    <td className="px-6 py-4 text-sm text-stone-500 text-center">{idx + 1}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-stone-800">
                      {s.nama}
                      {s.status === 'Lulus' && <span className="ml-2 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold uppercase">Lulus</span>}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={ekskulData[s.id_siswa]?.predikat || ''}
                        onChange={(e) => handlePredikatChange(s.id_siswa, e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="">- Pilih -</option>
                        <option value="A">A (Sangat Baik)</option>
                        <option value="B">B (Baik)</option>
                        <option value="C">C (Cukup)</option>
                        <option value="D">D (Kurang)</option>
                      </select>
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={ekskulData[s.id_siswa]?.keterangan || ''}
                        onChange={(e) => handleKeteranganChange(s.id_siswa, e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="">-- Pilih Keterangan --</option>
                        {deskripsiList.map(d => (
                          <option key={d.id} value={d.deskripsi}>{d.deskripsi}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showDeskripsiModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-stone-100 flex justify-between items-center">
              <h3 className="text-lg font-bold text-stone-800">Kelola Deskripsi: {selectedKegiatan}</h3>
              <button onClick={() => setShowDeskripsiModal(false)} className="text-stone-400 hover:text-stone-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 flex-1 overflow-y-auto space-y-6">
              <form onSubmit={handleAddDeskripsi} className="flex gap-3">
                <input 
                  type="text" 
                  required 
                  placeholder="Deskripsi Baru..."
                  value={newDeskripsi} 
                  onChange={e => setNewDeskripsi(e.target.value)} 
                  className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" 
                />
                <button type="submit" className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap">Tambah</button>
              </form>
              
              <div className="border border-stone-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-stone-50 border-b border-stone-200">
                    <tr>
                      <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase">Deskripsi</th>
                      <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase text-right w-20">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {deskripsiList.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="px-4 py-8 text-center text-stone-500 text-sm">Belum ada deskripsi untuk ekstrakurikuler ini.</td>
                      </tr>
                    ) : (
                      deskripsiList.map(d => (
                        <tr key={d.id} className="hover:bg-stone-50 transition-colors">
                          <td className="px-4 py-3 text-sm text-stone-700">{d.deskripsi}</td>
                          <td className="px-4 py-3 text-right">
                            <button onClick={() => handleDeleteDeskripsi(d.id)} className="text-stone-400 hover:text-red-600 p-2 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {showBulkModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-6 border-b border-stone-100 flex justify-between items-center">
              <h3 className="text-lg font-bold text-stone-800">Terapkan Massal</h3>
              <button onClick={() => setShowBulkModal(false)} className="text-stone-400 hover:text-stone-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6">
              <p className="text-sm text-stone-600 mb-4">Pilih predikat dan keterangan untuk {selectedStudents.length} siswa terpilih:</p>
              
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Predikat</label>
                  <select
                    value={bulkPredikat}
                    onChange={(e) => setBulkPredikat(e.target.value)}
                    className="w-full border border-stone-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                  >
                    <option value="">-- Jangan Ubah --</option>
                    <option value="A">A (Sangat Baik)</option>
                    <option value="B">B (Baik)</option>
                    <option value="C">C (Cukup)</option>
                    <option value="D">D (Kurang)</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Keterangan</label>
                  <select
                    value={bulkKeterangan}
                    onChange={(e) => setBulkKeterangan(e.target.value)}
                    className="w-full border border-stone-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                  >
                    <option value="">-- Jangan Ubah --</option>
                    {deskripsiList.map(d => (
                      <option key={d.id} value={d.deskripsi}>{d.deskripsi}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button onClick={() => setShowBulkModal(false)} className="px-4 py-2 text-stone-600 hover:bg-stone-100 rounded-xl font-medium transition-colors">Batal</button>
                <button onClick={handleBulkApply} disabled={!bulkPredikat && !bulkKeterangan} className="bg-emerald-600 text-white px-6 py-2 rounded-xl font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50">
                  Terapkan
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
      </>
      )}
    </motion.div>
  );
}
