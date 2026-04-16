import React, { useState, useEffect } from 'react';
import { Upload, Trash2, FileText, Eye } from 'lucide-react';
import { getFaseFromKelas, filterKelasByUser } from './App';

export default function ModulAjarView({ activeYear, showAlert, user, showConfirm }: any) {
  const [kelas, setKelas] = useState<any[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<number | null>(null);
  const [mapels, setMapels] = useState<any[]>([]);
  const [selectedMapel, setSelectedMapel] = useState<number | null>(null);
  
  const [modulData, setModulData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  
  const [formData, setFormData] = useState({
    judul: '',
    deskripsi: ''
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [viewingModul, setViewingModul] = useState<any | null>(null);

  useEffect(() => {
    const loadData = async () => {
      setLoadingInitial(true);
      let mapelData: any[] = [];
      try {
        const resMapel = await fetch('/api/mapel');
        mapelData = await resMapel.json();
        setMapels(mapelData);
        if (user.role === 'guru_mapel' && user.mapel) {
          const userMapel = mapelData.find((m: any) => m.nama_mapel === user.mapel);
          if (userMapel) setSelectedMapel(userMapel.id);
        }
      } catch (err) {
        console.error(err);
      }

      if (activeYear) {
        try {
          const resKelas = await fetch(`/api/kelas?yearId=${activeYear.id_tahun}`);
          const kelasData = await resKelas.json();
          let filtered = filterKelasByUser(kelasData, user);
          if (user.role === 'guru_mapel' && user.mapel) {
            const userMapelObj = mapelData.find((m: any) => m.nama_mapel === user.mapel);
            if (userMapelObj) {
              const mapelFases = userMapelObj.fase ? userMapelObj.fase.split(',').map((f: string) => f.trim()) : ['Semua'];
              filtered = filtered.filter((k: any) => {
                const fase = getFaseFromKelas(k.nama_kelas);
                return mapelFases.includes('Semua') || mapelFases.includes(fase);
              });
            }
          }
          setKelas(filtered);
          if (filtered.length > 0) setSelectedKelas(filtered[0].id_kelas_tahun);
        } catch (err) {
          console.error(err);
        }
      }
      setLoadingInitial(false);
    };
    loadData();
  }, [activeYear, user]);

  useEffect(() => {
    if (selectedKelas) {
      fetchModul();
    }
  }, [selectedKelas, selectedMapel]);

  const fetchModul = async () => {
    setLoading(true);
    try {
      let url = `/api/modul-ajar?id_kelas_tahun=${selectedKelas}`;
      if (selectedMapel) url += `&id_mapel=${selectedMapel}`;
      
      const res = await fetch(url);
      const data = await res.json();
      setModulData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      if (file.type !== 'application/pdf') {
        showAlert('Hanya file PDF yang diperbolehkan');
        e.target.value = '';
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedKelas) return showAlert('Pilih kelas terlebih dahulu');
    if (!selectedFile) return showAlert('Pilih file PDF terlebih dahulu');

    setLoading(true);
    try {
      const formDataToSend = new FormData();
      formDataToSend.append('id_guru', user.id_user.toString());
      formDataToSend.append('id_kelas_tahun', selectedKelas.toString());
      if (selectedMapel) formDataToSend.append('id_mapel', selectedMapel.toString());
      formDataToSend.append('judul', formData.judul);
      formDataToSend.append('deskripsi', formData.deskripsi);
      formDataToSend.append('file', selectedFile);

      const res = await fetch('/api/modul-ajar', {
        method: 'POST',
        body: formDataToSend
      });

      if (res.ok) {
        showAlert('Modul Ajar berhasil diupload');
        setFormData({ judul: '', deskripsi: '' });
        setSelectedFile(null);
        // Reset file input
        const fileInput = document.getElementById('file-upload') as HTMLInputElement;
        if (fileInput) fileInput.value = '';
        fetchModul();
      } else {
        const err = await res.json();
        showAlert('Gagal mengupload modul: ' + err.error);
      }
    } catch (err) {
      console.error(err);
      showAlert('Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    showConfirm('Apakah Anda yakin ingin menghapus modul ini?', async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/modul-ajar/${id}`, { method: 'DELETE' });
        if (res.ok) {
          showAlert('Modul berhasil dihapus');
          fetchModul();
        } else {
          showAlert('Gagal menghapus modul');
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    });
  };

  return (
    <div className="space-y-6">
      {loadingInitial ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="text-stone-500 font-medium">Memuat data...</p>
        </div>
      ) : kelas.length === 0 && user.role !== 'kepala_sekolah' ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-6 rounded-2xl text-center">
          <h3 className="font-bold text-lg mb-2">Belum Ada Kelas</h3>
          <p>Anda belum diatur sebagai wali kelas atau guru mapel. Silakan hubungi Admin.</p>
        </div>
      ) : (
        <>
          <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[200px]">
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
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Mata Pelajaran (Opsional)</label>
              <select 
                value={selectedMapel || ''} 
                onChange={e => setSelectedMapel(e.target.value ? Number(e.target.value) : null)}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50"
              >
                <option value="">Semua Mata Pelajaran</option>
                {mapels.map(m => (
                  <option key={m.id} value={m.id}>{m.nama_mapel}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {user.role !== 'kepala_sekolah' && (
              <div className="lg:col-span-1">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-stone-200">
                  <h3 className="font-bold text-stone-800 mb-6 flex items-center gap-2">
                    <Upload className="w-5 h-5 text-emerald-600" />
                    Upload Modul Ajar
                  </h3>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Judul Modul</label>
                      <input 
                        type="text" 
                        required
                        value={formData.judul}
                        onChange={e => setFormData(prev => ({ ...prev, judul: e.target.value }))}
                        className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                        placeholder="Contoh: Modul Matematika Bab 1"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Deskripsi (Opsional)</label>
                      <textarea 
                        rows={3}
                        value={formData.deskripsi}
                        onChange={e => setFormData(prev => ({ ...prev, deskripsi: e.target.value }))}
                        className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                        placeholder="Penjelasan singkat tentang modul"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-400 uppercase mb-2">File PDF</label>
                      <input 
                        type="file" 
                        id="file-upload"
                        accept="application/pdf"
                        required
                        onChange={handleFileChange}
                        className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
                      />
                    </div>
                    <button 
                      type="submit" 
                      disabled={loading}
                      className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 font-bold transition-colors disabled:opacity-50 mt-4"
                    >
                      <Upload className="w-5 h-5" />
                      {loading ? 'Mengupload...' : 'Upload Modul'}
                    </button>
                  </form>
                </div>
              </div>
            )}

            <div className={`lg:col-span-${user.role !== 'kepala_sekolah' ? '2' : '3'}`}>
              <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
                <div className="p-4 border-b border-stone-200 bg-stone-50">
                  <h3 className="font-bold text-stone-800">Daftar Modul Ajar</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-[600px]">
                    <thead className="bg-stone-50 border-b border-stone-200">
                      <tr>
                        <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase">Judul</th>
                        <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase">Tanggal</th>
                        <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {modulData.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-4 py-8 text-center text-stone-500">
                            Belum ada modul ajar
                          </td>
                        </tr>
                      ) : (
                        modulData.map(d => (
                          <tr key={d.id} className="hover:bg-stone-50 transition-colors">
                            <td className="px-4 py-3">
                              <div className="flex items-start gap-3">
                                <div className="p-2 bg-red-50 text-red-600 rounded-lg shrink-0">
                                  <FileText className="w-5 h-5" />
                                </div>
                                <div>
                                  <div className="font-medium text-stone-800">{d.judul}</div>
                                  {d.deskripsi && <div className="text-xs text-stone-500 mt-0.5 line-clamp-1">{d.deskripsi}</div>}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm text-stone-600 whitespace-nowrap">
                              {new Date(d.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </td>
                            <td className="px-4 py-3 text-sm text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => setViewingModul(d)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Lihat Detail"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <a
                                  href={window.location.origin + d.file_url}
                                  download={d.judul + '.pdf'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                  title="Download PDF"
                                >
                                  <Upload className="w-4 h-4 rotate-180" />
                                </a>
                                {user.role !== 'kepala_sekolah' && user.id_user === d.id_guru && (
                                  <button
                                    onClick={() => handleDelete(d.id)}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="Hapus"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {viewingModul && (
            <div className="fixed inset-0 bg-black/80 flex flex-col z-50">
              <div className="flex justify-between items-center p-4 bg-white">
                <h3 className="font-bold text-stone-800">Detail Modul Ajar</h3>
                <div className="flex gap-2">
                  <a 
                    href={viewingModul.file_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
                  >
                    Buka PDF di Tab Baru
                  </a>
                  <button 
                    onClick={() => setViewingModul(null)}
                    className="px-4 py-2 bg-stone-100 text-stone-700 rounded-lg hover:bg-stone-200 font-medium"
                  >
                    Tutup
                  </button>
                </div>
              </div>
              <div className="flex-1 w-full h-full p-4 overflow-y-auto bg-stone-50">
                <div className="max-w-4xl mx-auto bg-white p-6 rounded-xl shadow-sm border border-stone-200">
                  <h2 className="text-2xl font-bold text-stone-900 mb-2">{viewingModul.judul}</h2>
                  <p className="text-stone-600 mb-6">{viewingModul.deskripsi}</p>
                  <div className="w-full h-[600px] rounded-xl border border-stone-200 overflow-hidden">
                    <iframe 
                      src={viewingModul.file_url} 
                      className="w-full h-full"
                      title="PDF Viewer"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
