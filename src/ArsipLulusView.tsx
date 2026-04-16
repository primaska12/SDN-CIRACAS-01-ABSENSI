import React, { useState, useEffect } from 'react';
import { Search, FileText, RefreshCw, AlertCircle } from 'lucide-react';
import ERaportView from './ERaportView';

export default function ArsipLulusView({ activeYear, showAlert, showConfirm, user }: any) {
  const [students, setStudents] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [studentHistory, setStudentHistory] = useState<any[]>([]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  
  // For rendering ERaportView inside modal
  const [printYear, setPrintYear] = useState<number | null>(null);
  const [printKelas, setPrintKelas] = useState<number | null>(null);
  const [showRaport, setShowRaport] = useState(false);

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/siswa?status=Lulus,Perbaikan');
      const data = await res.json();
      setStudents(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (id: number, newStatus: string) => {
    showConfirm(`Apakah Anda yakin ingin mengubah status siswa ini menjadi ${newStatus}?`, async () => {
      try {
        const res = await fetch(`/api/siswa/${id}/status`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus })
        });
        if (res.ok) {
          showAlert('Status berhasil diubah');
          fetchStudents();
        } else {
          showAlert('Gagal mengubah status');
        }
      } catch (err) {
        console.error(err);
        showAlert('Terjadi kesalahan');
      }
    });
  };

  const openHistory = async (student: any) => {
    setSelectedStudent(student);
    try {
      const res = await fetch(`/api/siswa/${student.id_siswa}/history`);
      const data = await res.json();
      setStudentHistory(data);
      setShowHistoryModal(true);
    } catch (err) {
      console.error(err);
      showAlert('Gagal mengambil riwayat kelas');
    }
  };

  const filteredStudents = students.filter(s => 
    s.nama.toLowerCase().includes(search.toLowerCase()) || 
    s.nis.includes(search) || 
    (s.nisn && s.nisn.includes(search))
  );

  if (showRaport && selectedStudent && printYear && printKelas) {
    return (
      <div className="space-y-4">
        <button 
          onClick={() => setShowRaport(false)}
          className="px-4 py-2 bg-stone-200 text-stone-700 rounded-xl hover:bg-stone-300 font-medium transition-colors"
        >
          &larr; Kembali ke Arsip
        </button>
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Mode Cetak Arsip Lulus</p>
            <p className="text-sm">Anda sedang melihat e-raport untuk <strong>{selectedStudent.nama}</strong>. Silakan gunakan tombol cetak di bawah ini.</p>
          </div>
        </div>
        <ERaportView 
          activeYear={activeYear} 
          showAlert={showAlert} 
          showConfirm={showConfirm} 
          user={user} 
          forceStudentId={selectedStudent.id_siswa}
          forceYearId={printYear}
          forceKelasId={printKelas}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-stone-800">Arsip Siswa Lulus</h2>
          <p className="text-stone-500 text-sm mt-1">Data siswa yang telah lulus (Read-only)</p>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-stone-200 flex flex-wrap gap-4 items-center">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input 
            type="text" 
            placeholder="Cari nama, NIS, atau NISN..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[600px]">
            <thead className="bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase">NIS / NISN</th>
                <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase">Nama Siswa</th>
                <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase">L/P</th>
                <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase">Status</th>
                <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-stone-500">Memuat data...</td></tr>
              ) : filteredStudents.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-stone-500">Tidak ada data siswa lulus</td></tr>
              ) : (
                filteredStudents.map(s => (
                  <tr key={s.id_siswa} className="hover:bg-stone-50 transition-colors">
                    <td className="px-4 py-3 text-sm text-stone-600">
                      <div className="font-medium text-stone-800">{s.nis}</div>
                      <div className="text-xs text-stone-500">{s.nisn || '-'}</div>
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-stone-800">{s.nama}</td>
                    <td className="px-4 py-3 text-sm text-stone-600">{s.jenis_kelamin}</td>
                    <td className="px-4 py-3 text-sm">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${s.status === 'Lulus' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button 
                          onClick={() => openHistory(s)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100 transition-colors text-sm font-medium"
                        >
                          <FileText className="w-4 h-4" /> Cetak Raport
                        </button>
                        {user.role === 'admin' && s.status === 'Lulus' && (
                          <button 
                            onClick={() => handleStatusChange(s.id_siswa, 'Perbaikan')}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-700 rounded-lg hover:bg-amber-100 transition-colors text-sm font-medium"
                            title="Ubah status ke Perbaikan untuk mengedit data"
                          >
                            <RefreshCw className="w-4 h-4" /> Perbaikan
                          </button>
                        )}
                        {user.role === 'admin' && s.status === 'Perbaikan' && (
                          <button 
                            onClick={() => handleStatusChange(s.id_siswa, 'Lulus')}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100 transition-colors text-sm font-medium"
                            title="Ubah status ke Lulus"
                          >
                            <RefreshCw className="w-4 h-4" /> Lulus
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

      {showHistoryModal && selectedStudent && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-stone-100 flex justify-between items-center bg-stone-50">
              <div>
                <h3 className="text-xl font-bold text-stone-800">Riwayat Kelas</h3>
                <p className="text-sm text-stone-500 mt-1">{selectedStudent.nama} ({selectedStudent.nis})</p>
              </div>
              <button onClick={() => setShowHistoryModal(false)} className="text-stone-400 hover:text-stone-600">
                &times;
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              {studentHistory.length === 0 ? (
                <p className="text-center text-stone-500">Tidak ada riwayat kelas ditemukan.</p>
              ) : (
                <div className="space-y-3">
                  {studentHistory.map((h, i) => (
                    <div key={i} className="flex items-center justify-between p-4 border border-stone-200 rounded-xl hover:border-emerald-200 hover:bg-emerald-50/50 transition-colors">
                      <div>
                        <p className="font-bold text-stone-800">Kelas {h.nama_kelas}</p>
                        <p className="text-sm text-stone-500">Tahun Ajaran {h.tahun_ajaran} - Semester {h.semester}</p>
                      </div>
                      <button 
                        onClick={() => {
                          setPrintYear(h.id_tahun);
                          setPrintKelas(h.id_kelas_tahun);
                          setShowRaport(true);
                          setShowHistoryModal(false);
                        }}
                        className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium text-sm transition-colors"
                      >
                        Buka Raport
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-6 border-t border-stone-100 bg-stone-50 flex justify-end">
              <button 
                onClick={() => setShowHistoryModal(false)}
                className="px-6 py-2.5 text-stone-600 hover:bg-stone-200 rounded-xl font-medium transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
