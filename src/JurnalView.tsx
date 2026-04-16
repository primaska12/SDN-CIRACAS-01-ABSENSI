import React, { useState, useEffect } from 'react';
import { Save, Printer, Calendar as CalendarIcon, Search, Trash2 } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { filterMapelsByKelas, getFaseFromKelas, filterKelasByUser } from './App';

export default function JurnalView({ activeYear, showAlert, user, showConfirm }: any) {
  const [kelas, setKelas] = useState<any[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<number | null>(null);
  const [mapels, setMapels] = useState<any[]>([]);
  const [selectedMapel, setSelectedMapel] = useState<number | null>(null);
  
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYearFilter, setSelectedYearFilter] = useState<number>(new Date().getFullYear());
  
  const [jurnalData, setJurnalData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [settings, setSettings] = useState<any>({});

  const [formData, setFormData] = useState({
    tanggal: new Date().toISOString().split('T')[0],
    materi: '',
    tujuan: '',
    kegiatan: '',
    refleksi: ''
  });

  const [kepsekData, setKepsekData] = useState({ nama: '', nip: '' });
  const [viewingJurnal, setViewingJurnal] = useState<any>(null);

  useEffect(() => {
    fetch('/api/settings').then(res => res.json()).then(setSettings);
    fetch('/api/kepala-sekolah').then(res => res.json()).then(setKepsekData);
  }, []);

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
    if (selectedKelas && selectedMonth && selectedYearFilter) {
      fetchJurnal(true);
    }
  }, [selectedKelas, selectedMonth, selectedYearFilter, selectedMapel]);

  const fetchJurnal = async (shouldPopulate = false) => {
    setLoading(true);
    try {
      let url = `/api/jurnal?id_kelas_tahun=${selectedKelas}&bulan=${selectedMonth}&tahun=${selectedYearFilter}`;
      if (selectedMapel) url += `&id_mapel=${selectedMapel}`;
      
      const res = await fetch(url);
      const data = await res.json();
      setJurnalData(data);

      if (shouldPopulate) {
        // Check if there's an entry for selected date to populate form
        const entryForDate = data.find((d: any) => d.tanggal.split('T')[0] === formData.tanggal);
        if (entryForDate) {
          setFormData({
            tanggal: entryForDate.tanggal.split('T')[0],
            materi: entryForDate.materi || '',
            tujuan: entryForDate.tujuan || '',
            kegiatan: entryForDate.kegiatan || '',
            refleksi: entryForDate.refleksi || ''
          });
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDate = e.target.value;
    setFormData(prev => ({ ...prev, tanggal: newDate }));
    
    // Auto-update month/year filter if date changes to different month
    const dateObj = new Date(newDate);
    setSelectedMonth(dateObj.getMonth() + 1);
    setSelectedYearFilter(dateObj.getFullYear());

    // Populate form if entry exists
    const entryForDate = jurnalData.find((d: any) => d.tanggal.split('T')[0] === newDate);
    if (entryForDate) {
      setFormData({
        tanggal: entryForDate.tanggal.split('T')[0],
        materi: entryForDate.materi || '',
        tujuan: entryForDate.tujuan || '',
        kegiatan: entryForDate.kegiatan || '',
        refleksi: entryForDate.refleksi || ''
      });
    } else {
      setFormData(prev => ({
        ...prev,
        tanggal: newDate,
        materi: '',
        tujuan: '',
        kegiatan: '',
        refleksi: ''
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedKelas) return showAlert('Pilih kelas terlebih dahulu');

    setLoading(true);
    try {
      const res = await fetch('/api/jurnal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          id_guru: user.id_user,
          id_kelas_tahun: selectedKelas,
          id_mapel: selectedMapel || null
        })
      });

      if (res.ok) {
        showAlert('Jurnal berhasil disimpan');
        setFormData({
          tanggal: new Date().toISOString().split('T')[0],
          materi: '',
          tujuan: '',
          kegiatan: '',
          refleksi: ''
        });
        fetchJurnal(false);
      } else {
        const err = await res.json();
        showAlert('Gagal menyimpan jurnal: ' + err.error);
      }
    } catch (err) {
      console.error(err);
      showAlert('Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  const [editingJurnal, setEditingJurnal] = useState<any>(null);

  const handleDelete = async (id: number) => {
    showConfirm('Apakah Anda yakin ingin menghapus jurnal ini?', async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/jurnal/${id}`, { method: 'DELETE' });
        if (res.ok) {
          showAlert('Jurnal berhasil dihapus');
          fetchJurnal(false);
        } else {
          const err = await res.json();
          showAlert('Gagal menghapus jurnal: ' + (err.error || 'Unknown error'));
        }
      } catch (err) {
        console.error(err);
        showAlert('Terjadi kesalahan');
      } finally {
        setLoading(false);
      }
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingJurnal) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/jurnal/${editingJurnal.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tanggal: editingJurnal.tanggal,
          materi: editingJurnal.materi,
          tujuan: editingJurnal.tujuan,
          kegiatan: editingJurnal.kegiatan,
          refleksi: editingJurnal.refleksi
        })
      });

      if (res.ok) {
        showAlert('Jurnal berhasil diupdate');
        setEditingJurnal(null);
        fetchJurnal(false);
      } else {
        const err = await res.json();
        showAlert('Gagal mengupdate jurnal: ' + err.error);
      }
    } catch (err) {
      console.error(err);
      showAlert('Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  const printJurnal = () => {
    if (!selectedKelas) return showAlert('Pilih kelas terlebih dahulu');
    if (jurnalData.length === 0) return showAlert('Tidak ada data jurnal untuk bulan ini');

    const doc = new jsPDF('l', 'mm', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();
    const kelasObj = kelas.find(k => k.id_kelas_tahun === selectedKelas);
    const mapelObj = mapels.find(m => m.id === selectedMapel);
    
    const monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const monthName = monthNames[selectedMonth - 1];

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('JURNAL HARIAN PEMBELAJARAN', pageWidth / 2, 15, { align: 'center' });
    
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(`Sekolah: ${settings.nama_sekolah || ''}`, 15, 25);
    doc.text(`Kelas: ${kelasObj?.nama_kelas || ''}`, 15, 31);
    doc.text(`Bulan: ${monthName} ${selectedYearFilter}`, 15, 37);
    
    if (selectedMapel) {
      doc.text(`Mata Pelajaran: ${mapelObj?.nama_mapel || ''}`, pageWidth - 15, 25, { align: 'right' });
    }
    doc.text(`Tahun Ajaran: ${activeYear?.tahun_ajaran || ''}`, pageWidth - 15, 31, { align: 'right' });

    const tableData = jurnalData.map((d, index) => [
      index + 1,
      new Date(d.tanggal).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      d.materi || '-',
      d.tujuan || '-',
      d.kegiatan || '-',
      d.refleksi || '-'
    ]);

    autoTable(doc, {
      startY: 45,
      head: [['No', 'Hari/Tanggal', 'Materi Pembelajaran', 'Tujuan Pembelajaran', 'Kegiatan Pembelajaran', 'Catatan/Refleksi']],
      body: tableData,
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [20, 184, 166], textColor: 255, fontStyle: 'bold', halign: 'center' },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { cellWidth: 35 },
        2: { cellWidth: 45 },
        3: { cellWidth: 45 },
        4: { cellWidth: 80 },
        5: { cellWidth: 45 }
      }
    });

    const finalY = (doc as any).lastAutoTable.finalY || 45;
    
    doc.setFontSize(10);
    const today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    doc.text(`Mengetahui,`, 30, finalY + 20);
    doc.text(`Kepala Sekolah`, 30, finalY + 25);
    doc.text(`${kepsekData.nama || settings.nama_kepsek || '.......................'}`, 30, finalY + 45);
    doc.text(`NIP. ${kepsekData.nip || settings.nip_kepsek || '.......................'}`, 30, finalY + 50);

    doc.text(`${settings.kota || 'Jakarta'}, ${today}`, pageWidth - 80, finalY + 20);
    doc.text(selectedMapel ? `Guru Mata Pelajaran` : `Guru Kelas`, pageWidth - 80, finalY + 25);
    
    const namaGuru = jurnalData.length > 0 ? jurnalData[0].nama_guru : (user.role === 'kepala_sekolah' ? '.......................' : user.nama);
    
    doc.text(`${namaGuru || '.......................'}`, pageWidth - 80, finalY + 45);
    doc.text(`NIP. ${user.role === 'kepala_sekolah' ? '.......................' : (user.nip || '.......................')}`, pageWidth - 80, finalY + 50);

    doc.save(`Jurnal_Harian_${kelasObj?.nama_kelas}_${monthName}_${selectedYearFilter}.pdf`);
  };

  return (
    <div className="space-y-6">
      {loadingInitial ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="text-stone-500 font-medium">Memuat data...</p>
        </div>
      ) : kelas.length === 0 && user.role === 'guru_kelas' ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-6 rounded-2xl text-center">
          <h3 className="font-bold text-lg mb-2">Belum Ada Kelas</h3>
          <p>Anda belum diatur sebagai wali kelas. Silakan hubungi Admin untuk pengaturan kelas.</p>
        </div>
      ) : (
        <>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-stone-800">Jurnal Harian Pembelajaran</h2>
          <p className="text-stone-500 text-sm mt-1">Isi dan kelola jurnal harian pembelajaran</p>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-stone-200 flex flex-col md:flex-row flex-wrap gap-4 items-stretch md:items-end">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Kelas</label>
          <select 
            value={selectedKelas || ''} 
            onChange={e => setSelectedKelas(Number(e.target.value))}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {kelas.map(k => (
              <option key={k.id_kelas_tahun} value={k.id_kelas_tahun}>{k.nama_kelas}</option>
            ))}
          </select>
        </div>
        
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Mata Pelajaran</label>
          <select 
            value={selectedMapel || ''} 
            onChange={e => setSelectedMapel(e.target.value ? Number(e.target.value) : null)}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="">Semua Mata Pelajaran</option>
            {filterMapelsByKelas(mapels, kelas.find(k => k.id_kelas_tahun === selectedKelas)).map((m: any) => (
              <option key={m.id} value={m.id}>{m.nama_mapel}</option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Bulan</label>
          <select 
            value={selectedMonth} 
            onChange={e => setSelectedMonth(Number(e.target.value))}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {Array.from({length: 12}, (_, i) => i + 1).map(m => (
              <option key={m} value={m}>{new Date(2000, m - 1, 1).toLocaleDateString('id-ID', { month: 'long' })}</option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[120px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tahun</label>
          <input 
            type="number" 
            value={selectedYearFilter} 
            onChange={e => setSelectedYearFilter(Number(e.target.value))}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <button 
          onClick={printJurnal}
          className="w-full md:w-auto flex items-center justify-center gap-2 px-6 py-2.5 bg-stone-800 text-white rounded-xl hover:bg-stone-900 font-medium transition-colors"
        >
          <Printer className="w-4 h-4" /> Cetak PDF
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {user.role !== 'kepala_sekolah' && (
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-6">
              <h3 className="text-lg font-bold text-stone-800 mb-4 flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-emerald-600" />
                Input Jurnal
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Mata Pelajaran</label>
                  <select 
                    value={selectedMapel || ''} 
                    onChange={e => setSelectedMapel(e.target.value ? Number(e.target.value) : null)}
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">Pilih Mata Pelajaran</option>
                    {filterMapelsByKelas(mapels, kelas.find(k => k.id_kelas_tahun === selectedKelas)).map((m: any) => (
                      <option key={m.id} value={m.id}>{m.nama_mapel}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tanggal</label>
                  <input 
                    type="date" 
                    required
                    value={formData.tanggal}
                    onChange={handleDateChange}
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Materi Pembelajaran</label>
                  <input 
                    type="text" 
                    required
                    value={formData.materi}
                    onChange={e => setFormData({...formData, materi: e.target.value})}
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Contoh: Tema 1 Subtema 2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tujuan Pembelajaran</label>
                  <textarea 
                    required
                    rows={3}
                    value={formData.tujuan}
                    onChange={e => setFormData({...formData, tujuan: e.target.value})}
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                    placeholder="Siswa dapat..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Kegiatan Pembelajaran</label>
                  <textarea 
                    required
                    rows={4}
                    value={formData.kegiatan}
                    onChange={e => setFormData({...formData, kegiatan: e.target.value})}
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                    placeholder="1. Pendahuluan... 2. Inti... 3. Penutup..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Catatan / Refleksi</label>
                  <textarea 
                    rows={2}
                    value={formData.refleksi}
                    onChange={e => setFormData({...formData, refleksi: e.target.value})}
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                    placeholder="Catatan kejadian penting atau refleksi pembelajaran"
                  />
                </div>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 font-bold transition-colors disabled:opacity-50"
                >
                  <Save className="w-5 h-5" />
                  {loading ? 'Menyimpan...' : 'Simpan Jurnal'}
                </button>
              </form>
            </div>
          </div>
        )}

        <div className={user.role === 'kepala_sekolah' ? "lg:col-span-3" : "lg:col-span-2"}>
          <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
            <div className="p-4 border-b border-stone-200 bg-stone-50">
              <h3 className="font-bold text-stone-800">Riwayat Jurnal Bulan Ini</h3>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[1000px]">
                <table className="w-full text-left">
                  <thead className="bg-stone-50 border-b border-stone-200">
                    <tr>
                      <th className="px-3 md:px-4 py-3 text-xs font-bold text-stone-400 uppercase w-20 md:w-24">Tanggal</th>
                      {user.role === 'kepala_sekolah' && <th className="px-3 md:px-4 py-3 text-xs font-bold text-stone-400 uppercase">Guru</th>}
                      <th className="px-3 md:px-4 py-3 text-xs font-bold text-stone-400 uppercase">Mata Pelajaran</th>
                      <th className="px-3 md:px-4 py-3 text-xs font-bold text-stone-400 uppercase">Materi</th>
                      <th className="hidden md:table-cell px-4 py-3 text-xs font-bold text-stone-400 uppercase">Kegiatan</th>
                      {user.role !== 'kepala_sekolah' && <th className="px-3 md:px-4 py-3 text-xs font-bold text-stone-400 uppercase text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {jurnalData.length === 0 ? (
                      <tr>
                        <td colSpan={user.role === 'kepala_sekolah' ? 5 : 5} className="px-4 py-8 text-center text-stone-500">
                          Belum ada jurnal di bulan ini
                        </td>
                      </tr>
                    ) : (
                      jurnalData.map(d => (
                        <tr 
                          key={d.id} 
                          className="hover:bg-stone-50 transition-colors"
                        >
                          <td className="px-3 md:px-4 py-3 text-xs md:text-sm font-medium text-stone-700 whitespace-nowrap">
                            {new Date(d.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                          </td>
                          {user.role === 'kepala_sekolah' && (
                            <td className="px-3 md:px-4 py-3 text-xs md:text-sm text-stone-600 font-medium">
                              {d.nama_guru}
                            </td>
                          )}
                          <td className="px-3 md:px-4 py-3 text-xs md:text-sm text-stone-600">
                            {d.nama_mapel || 'Harian'}
                          </td>
                          <td className="px-3 md:px-4 py-3 text-xs md:text-sm text-stone-600">
                            <div className="font-medium text-stone-800 line-clamp-1">{d.materi}</div>
                            <div className="text-[10px] md:text-xs text-stone-500 line-clamp-1 mt-0.5">{d.tujuan}</div>
                            <div className="md:hidden text-[10px] text-stone-400 mt-1 line-clamp-1 italic">{d.kegiatan}</div>
                          </td>
                          <td className="hidden md:table-cell px-4 py-3 text-sm text-stone-600">
                            <div className="line-clamp-2">{d.kegiatan}</div>
                          </td>
                          {user.role !== 'kepala_sekolah' && (
                            <td className="px-3 md:px-4 py-3 text-sm text-right">
                              <div className="flex items-center justify-end gap-1 md:gap-2">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDelete(d.id);
                                  }}
                                  className="text-red-600 hover:text-red-700 font-medium text-[10px] md:text-xs px-2 md:px-3 py-1 md:py-1.5 bg-red-50 rounded-lg"
                                >
                                  <Trash2 className="w-3 h-3 md:w-4 md:h-4" />
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setViewingJurnal(d);
                                  }}
                                  className="text-blue-600 hover:text-blue-700 font-medium text-[10px] md:text-xs px-2 md:px-3 py-1 md:py-1.5 bg-blue-50 rounded-lg"
                                >
                                  Lihat
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setEditingJurnal(d);
                                  }}
                                  className="text-emerald-600 hover:text-emerald-700 font-medium text-[10px] md:text-xs px-2 md:px-3 py-1 md:py-1.5 bg-emerald-50 rounded-lg"
                                >
                                  Edit
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {viewingJurnal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h3 className="text-xl font-bold text-stone-800">Detail Jurnal Harian</h3>
                <p className="text-stone-500 text-sm mt-1">
                  {new Date(viewingJurnal.tanggal).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              </div>
              <button 
                onClick={() => setViewingJurnal(null)}
                className="text-stone-400 hover:text-stone-600 transition-colors"
              >
                Tutup
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-bold text-stone-400 uppercase mb-1">Guru</h4>
                <p className="text-stone-800 font-medium">{viewingJurnal.nama_guru}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="text-xs font-bold text-stone-400 uppercase mb-1">Kelas</h4>
                  <p className="text-stone-800">{kelas.find(k => k.id_kelas_tahun === selectedKelas)?.nama_kelas || '-'}</p>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-stone-400 uppercase mb-1">Mata Pelajaran</h4>
                  <p className="text-stone-800">{mapels.find(m => m.id === selectedMapel)?.nama_mapel || 'Harian (Guru Kelas)'}</p>
                </div>
              </div>
              <div className="border-t border-stone-100 pt-4">
                <h4 className="text-xs font-bold text-stone-400 uppercase mb-2">Materi Pembelajaran</h4>
                <p className="text-stone-800 whitespace-pre-wrap">{viewingJurnal.materi}</p>
              </div>
              <div className="border-t border-stone-100 pt-4">
                <h4 className="text-xs font-bold text-stone-400 uppercase mb-2">Tujuan Pembelajaran</h4>
                <p className="text-stone-800 whitespace-pre-wrap">{viewingJurnal.tujuan}</p>
              </div>
              <div className="border-t border-stone-100 pt-4">
                <h4 className="text-xs font-bold text-stone-400 uppercase mb-2">Kegiatan Pembelajaran</h4>
                <p className="text-stone-800 whitespace-pre-wrap">{viewingJurnal.kegiatan}</p>
              </div>
              {viewingJurnal.refleksi && (
                <div className="border-t border-stone-100 pt-4">
                  <h4 className="text-xs font-bold text-stone-400 uppercase mb-2">Catatan / Refleksi</h4>
                  <p className="text-stone-800 whitespace-pre-wrap">{viewingJurnal.refleksi}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {editingJurnal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <h3 className="text-xl font-bold text-stone-800 mb-4">Edit Jurnal</h3>
            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tanggal</label>
                <input 
                  type="date" 
                  required
                  value={editingJurnal.tanggal ? editingJurnal.tanggal.split('T')[0] : ''}
                  onChange={e => setEditingJurnal({...editingJurnal, tanggal: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Materi Pembelajaran</label>
                <input 
                  type="text" 
                  required
                  value={editingJurnal.materi || ''}
                  onChange={e => setEditingJurnal({...editingJurnal, materi: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tujuan Pembelajaran</label>
                <textarea 
                  required
                  rows={3}
                  value={editingJurnal.tujuan || ''}
                  onChange={e => setEditingJurnal({...editingJurnal, tujuan: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Kegiatan Pembelajaran</label>
                <textarea 
                  required
                  rows={4}
                  value={editingJurnal.kegiatan || ''}
                  onChange={e => setEditingJurnal({...editingJurnal, kegiatan: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Catatan / Refleksi</label>
                <textarea 
                  rows={2}
                  value={editingJurnal.refleksi || ''}
                  onChange={e => setEditingJurnal({...editingJurnal, refleksi: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button 
                  type="button"
                  onClick={() => setEditingJurnal(null)}
                  className="px-6 py-2.5 bg-stone-100 text-stone-700 rounded-xl hover:bg-stone-200 font-bold transition-colors"
                >
                  Batal
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 font-bold transition-colors disabled:opacity-50"
                >
                  {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
