import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Calendar, 
  BookOpen, 
  BarChart3, 
  LogOut, 
  CheckCircle2, 
  X,
  XCircle,
  Clock, 
  AlertCircle,
  ChevronRight,
  Plus,
  Save,
  FileText,
  Settings,
  UserPlus,
  ArrowUpCircle,
  Trash2,
  Edit2,
  Printer,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import ERaportView from './ERaportView';
import KKMView from './KKMView';
import EkstrakurikulerView from './EkstrakurikulerView';
import MasterEskulView from './MasterEskulView';
import JurnalView from './JurnalView';
import ModulAjarView from './ModulAjarView';
import ArsipLulusView from './ArsipLulusView';

interface AppContextType {
  showConfirm: (message: string, onConfirm: () => void) => void;
  showToast: (message: string) => void;
}
export const AppContext = React.createContext<AppContextType | null>(null);

// Types
interface User {
  id_user: number;
  nama: string;
  email: string;
  role: 'admin' | 'guru_kelas' | 'guru_mapel' | 'kepala_sekolah';
  nip?: string;
  mapel?: string;
  kelas?: string;
}

interface TahunAjaran {
  id_tahun: number;
  tahun_ajaran: string;
  semester: string;
  status: string;
}

interface Kelas {
  id_kelas_tahun: number;
  nama_kelas: string;
  nama_wali_kelas: string;
  nip_wali_kelas?: string;
  id_tahun: number;
}

interface Siswa {
  id_siswa: number;
  nama: string;
  nis: string;
  nisn?: string;
  jenis_kelamin: string;
  nama_kelas?: string;
  id_kelas_tahun?: number;
  status?: string;
}

interface AttendanceRecord {
  id_siswa: number;
  status: 'Hadir' | 'Sakit' | 'Izin' | 'Alpha';
}

export const filterKelasByUser = (kelasData: any[], user: User | null) => {
  if (!user) return kelasData;
  if (user.role === 'guru_kelas') {
    // Try filtering by id_user first, then by name as fallback
    const filtered = kelasData.filter(k => k.wali_kelas === user.id_user);
    if (filtered.length > 0) return filtered;
    // Case-insensitive and trimmed name comparison
    return kelasData.filter(k => 
      k.nama_wali_kelas?.trim().toLowerCase() === user.nama?.trim().toLowerCase()
    );
  }
  return kelasData;
};

export const getFaseFromKelas = (nama_kelas: string) => {
  if (!nama_kelas) return 'Semua';
  if (nama_kelas.includes('1') || nama_kelas.includes('2')) return 'A';
  if (nama_kelas.includes('3') || nama_kelas.includes('4')) return 'B';
  if (nama_kelas.includes('5') || nama_kelas.includes('6')) return 'C';
  return 'Semua';
};

export const filterMapelsByKelas = (mapels: any[], kelasObj: any) => {
  if (!kelasObj) return mapels;
  const fase = getFaseFromKelas(kelasObj.nama_kelas);
  return mapels.filter(m => {
    if (!m.fase || m.fase === 'Semua') return true;
    const mapelFases = m.fase.split(',').map((f: string) => f.trim());
    return mapelFases.includes(fase) || mapelFases.includes('Semua');
  });
};

export default function App() {
  const [user, setUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [activeYear, setActiveYear] = useState<TahunAjaran | null>(null);
  const [years, setYears] = useState<TahunAjaran[]>([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Custom Modal States
  const [confirmDialog, setConfirmDialog] = useState<{ isOpen: boolean, message: string, onConfirm: () => void }>({ isOpen: false, message: '', onConfirm: () => {} });
  const [alertDialog, setAlertDialog] = useState<{ isOpen: boolean, message: string }>({ isOpen: false, message: '' });

  const showAlert = (message: string) => setAlertDialog({ isOpen: true, message });
  const showConfirm = (message: string, onConfirm: () => void) => setConfirmDialog({ isOpen: true, message, onConfirm });

  useEffect(() => {
    if (user) {
      localStorage.setItem('user', JSON.stringify(user));
      fetchActiveYear();
      fetchYears();
    } else {
      localStorage.removeItem('user');
    }
  }, [user]);

  const fetchActiveYear = async () => {
    const res = await fetch('/api/tahun-ajaran/aktif');
    const data = await res.json();
    setActiveYear(data);
  };

  const fetchYears = async () => {
    const res = await fetch('/api/tahun-ajaran');
    const data = await res.json();
    setYears(data);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
        setActiveTab('dashboard');
      } else {
        showAlert('Login gagal. Gunakan email: admin@school.id, guru@school.id, atau kepsek@school.id');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full border border-stone-200"
        >
          <div className="flex flex-col items-center mb-8">
            <div className="bg-emerald-600 p-4 rounded-2xl mb-4 shadow-lg shadow-emerald-200">
              <BookOpen className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-stone-900 text-center">Sistem Akademik<br/>SDN Ciracas 01</h1>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Email Sekolah</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                placeholder="nama@school.id"
                required
              />
            </div>
            <button 
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-600 text-white py-3 rounded-xl font-semibold hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-100 disabled:opacity-50"
            >
              {loading ? 'Masuk...' : 'Masuk ke Sistem'}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden bg-white border-b border-stone-200 p-4 flex items-center justify-between sticky top-0 z-[60] print:hidden h-16">
        <div className="flex items-center gap-2">
          <div className="bg-emerald-600 p-1.5 rounded-lg">
            <BookOpen className="w-4 h-4 text-white" />
          </div>
          <h1 className="font-bold text-stone-900">Sistem Akademik</h1>
        </div>
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} 
          className="p-2 text-stone-600 hover:bg-stone-100 rounded-lg transition-colors relative z-[70]"
          aria-label="Toggle Menu"
        >
          {isMobileMenuOpen ? <X className="w-6 h-6" /> : <BarChart3 className="w-6 h-6 rotate-90" />}
        </button>
      </div>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-30 md:hidden backdrop-blur-sm"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`fixed md:static inset-y-0 left-0 z-40 w-64 bg-white border-r border-stone-200 flex flex-col transition-transform duration-300 ease-in-out print:hidden shadow-xl md:shadow-none ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="p-6 border-b border-stone-100 flex items-center justify-between md:block">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-600 p-2 rounded-lg">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-bold text-stone-900 leading-tight">Sistem Akademik</h2>
              <p className="text-[10px] text-stone-400 uppercase tracking-wider font-semibold">SDN Ciracas 01</p>
            </div>
          </div>
          <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden p-2 text-stone-400">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="px-6 py-4 md:block">
          <div className="bg-stone-50 p-3 rounded-xl">
            <p className="text-[10px] text-stone-400 uppercase font-bold mb-1">Tahun Aktif</p>
            <p className="text-sm font-semibold text-stone-700">
              {activeYear ? `${activeYear.tahun_ajaran} (${activeYear.semester})` : 'Memuat...'}
            </p>
          </div>
        </div>

        <nav className="flex-1 px-4 py-6 md:py-0 space-y-1 overflow-y-auto">
          <NavItem 
            icon={<BarChart3 className="w-5 h-5" />} 
            label="Dashboard" 
            active={activeTab === 'dashboard'} 
            onClick={() => { setActiveTab('dashboard'); setIsMobileMenuOpen(false); }} 
          />
          
          {(user.role === 'guru_kelas' || user.role === 'guru_mapel') && (
            <>
              <NavItem 
                icon={<CheckCircle2 className="w-5 h-5" />} 
                label="Input Absensi" 
                active={activeTab === 'attendance'} 
                onClick={() => { setActiveTab('attendance'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<BookOpen className="w-5 h-5" />} 
                label="Input Nilai" 
                active={activeTab === 'input_nilai'} 
                onClick={() => { setActiveTab('input_nilai'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<BookOpen className="w-5 h-5" />} 
                label="Ekstrakurikuler" 
                active={activeTab === 'ekstrakurikuler'} 
                onClick={() => { setActiveTab('ekstrakurikuler'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<CheckCircle2 className="w-5 h-5" />} 
                label="Input KKM" 
                active={activeTab === 'input_kkm'} 
                onClick={() => { setActiveTab('input_kkm'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<FileText className="w-5 h-5" />} 
                label="Jurnal Harian" 
                active={activeTab === 'jurnal'} 
                onClick={() => { setActiveTab('jurnal'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<BookOpen className="w-5 h-5" />} 
                label="Modul Ajar" 
                active={activeTab === 'modul_ajar'} 
                onClick={() => { setActiveTab('modul_ajar'); setIsMobileMenuOpen(false); }} 
              />
            </>
          )}

          {user.role === 'kepala_sekolah' && (
            <>
              <NavItem 
                icon={<FileText className="w-5 h-5" />} 
                label="Jurnal Harian" 
                active={activeTab === 'jurnal'} 
                onClick={() => { setActiveTab('jurnal'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<BookOpen className="w-5 h-5" />} 
                label="Monitoring Modul Ajar" 
                active={activeTab === 'modul_ajar'} 
                onClick={() => { setActiveTab('modul_ajar'); setIsMobileMenuOpen(false); }} 
              />
            </>
          )}

          {user.role === 'admin' && (
            <>
              <NavItem 
                icon={<Calendar className="w-5 h-5" />} 
                label="Tahun Ajaran" 
                active={activeTab === 'years'} 
                onClick={() => { setActiveTab('years'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<Users className="w-5 h-5" />} 
                label="Manajemen Siswa" 
                active={activeTab === 'students'} 
                onClick={() => { setActiveTab('students'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<BookOpen className="w-5 h-5" />} 
                label="Arsip Siswa Lulus" 
                active={activeTab === 'arsip_lulus'} 
                onClick={() => { setActiveTab('arsip_lulus'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<UserPlus className="w-5 h-5" />} 
                label="Manajemen Guru" 
                active={activeTab === 'users'} 
                onClick={() => { setActiveTab('users'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<ArrowUpCircle className="w-5 h-5" />} 
                label="Kenaikan Kelas" 
                active={activeTab === 'promotion'} 
                onClick={() => { setActiveTab('promotion'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<Settings className="w-5 h-5" />} 
                label="Pengaturan" 
                active={activeTab === 'settings'} 
                onClick={() => { setActiveTab('settings'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<BookOpen className="w-5 h-5" />} 
                label="Mata Pelajaran" 
                active={activeTab === 'mapel'} 
                onClick={() => { setActiveTab('mapel'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<BookOpen className="w-5 h-5" />} 
                label="Mata Pelajaran Pilihan" 
                active={activeTab === 'mapel_pilihan'} 
                onClick={() => { setActiveTab('mapel_pilihan'); setIsMobileMenuOpen(false); }} 
              />
              <NavItem 
                icon={<Activity className="w-5 h-5" />} 
                label="Master Eskul" 
                active={activeTab === 'master_eskul'} 
                onClick={() => { setActiveTab('master_eskul'); setIsMobileMenuOpen(false); }} 
              />
            </>
          )}

          <NavItem 
            icon={<FileText className="w-5 h-5" />} 
            label="Rekapitulasi" 
            active={activeTab === 'reports'} 
            onClick={() => { setActiveTab('reports'); setIsMobileMenuOpen(false); }} 
          />
          <NavItem 
            icon={<BookOpen className="w-5 h-5" />} 
            label="Leger Nilai" 
            active={activeTab === 'leger'} 
            onClick={() => { setActiveTab('leger'); setIsMobileMenuOpen(false); }} 
          />
          {user.role !== 'kepala_sekolah' && (
            <NavItem 
              icon={<FileText className="w-5 h-5" />} 
              label="e-Raport" 
              active={activeTab === 'eraport'} 
              onClick={() => { setActiveTab('eraport'); setIsMobileMenuOpen(false); }} 
            />
          )}
        </nav>

        <div className="p-4 border-t border-stone-100">
          <div className="flex items-center gap-3 mb-4 px-2">
            <div className="w-8 h-8 bg-stone-200 rounded-full flex items-center justify-center text-stone-600 font-bold text-xs">
              {user.nama.charAt(0)}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-semibold text-stone-900 truncate">{user.nama}</p>
              <p className="text-[10px] text-stone-400 uppercase font-bold">{user.role.replace('_', ' ')}</p>
            </div>
          </div>
          <button 
            onClick={() => { setUser(null); setActiveTab('dashboard'); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto print:overflow-visible">
        <header className="hidden md:flex h-16 bg-white border-b border-stone-200 px-8 items-center justify-between sticky top-0 z-10 print:hidden">
          <h2 className="text-lg font-bold text-stone-900 capitalize">{activeTab.replace('-', ' ')}</h2>
          <div className="flex items-center gap-4">
            <span className="text-sm text-stone-500">{new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
        </header>

        <div className="p-4 md:p-8">
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && (
              <motion.div key="dashboard" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <DashboardView user={user} activeYear={activeYear} showAlert={showAlert} />
              </motion.div>
            )}
            {activeTab === 'attendance' && (
              <motion.div key="attendance" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <AttendanceView user={user} activeYear={activeYear} showAlert={showAlert} showConfirm={showConfirm} />
              </motion.div>
            )}
            {activeTab === 'years' && (
              <motion.div key="years" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <YearsView showAlert={showAlert} showConfirm={showConfirm} onYearChange={fetchActiveYear} />
              </motion.div>
            )}
            {activeTab === 'students' && (
              <motion.div key="students" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <StudentsView activeYear={activeYear} showAlert={showAlert} showConfirm={showConfirm} />
              </motion.div>
            )}
            {activeTab === 'users' && (
              <motion.div key="users" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <UsersManagementView showAlert={showAlert} showConfirm={showConfirm} />
              </motion.div>
            )}
            {activeTab === 'promotion' && (
              <motion.div key="promotion" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <PromotionView activeYear={activeYear} showAlert={showAlert} showConfirm={showConfirm} />
              </motion.div>
            )}
            {activeTab === 'settings' && (
              <motion.div key="settings" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <SettingsView showAlert={showAlert} showConfirm={showConfirm} />
              </motion.div>
            )}
            {activeTab === 'mapel' && (
              <motion.div key="mapel" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <MapelView showAlert={showAlert} showConfirm={showConfirm} />
              </motion.div>
            )}
            {activeTab === 'mapel_pilihan' && (
              <motion.div key="mapel_pilihan" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <MapelView showAlert={showAlert} showConfirm={showConfirm} kategoriFilter="Pilihan" />
              </motion.div>
            )}
            {activeTab === 'master_eskul' && (
              <motion.div key="master_eskul" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <MasterEskulView showAlert={showAlert} />
              </motion.div>
            )}
            {activeTab === 'input_nilai' && (
              <motion.div key="input_nilai" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <InputNilaiView activeYear={activeYear} showAlert={showAlert} user={user} />
              </motion.div>
            )}
            {activeTab === 'ekstrakurikuler' && (
              <motion.div key="ekstrakurikuler" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <EkstrakurikulerView activeYear={activeYear} showAlert={showAlert} user={user} />
              </motion.div>
            )}
            {activeTab === 'input_kkm' && (
              <motion.div key="input_kkm" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <KKMView activeYear={activeYear} showAlert={showAlert} user={user} />
              </motion.div>
            )}
            {activeTab === 'jurnal' && (
              <motion.div key="jurnal" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <JurnalView activeYear={activeYear} showAlert={showAlert} user={user} showConfirm={showConfirm} />
              </motion.div>
            )}
            {activeTab === 'modul_ajar' && (
              <motion.div key="modul_ajar" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <ModulAjarView activeYear={activeYear} showAlert={showAlert} user={user} showConfirm={showConfirm} />
              </motion.div>
            )}
            {activeTab === 'reports' && (
              <motion.div key="reports" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <ReportsView activeYear={activeYear} showAlert={showAlert} showConfirm={showConfirm} user={user} />
              </motion.div>
            )}
            {activeTab === 'leger' && (
              <motion.div key="leger" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <LegerView activeYear={activeYear} showAlert={showAlert} showConfirm={showConfirm} user={user} />
              </motion.div>
            )}
            {activeTab === 'eraport' && (
              <motion.div key="eraport" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <ERaportView activeYear={activeYear} showAlert={showAlert} showConfirm={showConfirm} user={user} />
              </motion.div>
            )}
            {activeTab === 'arsip_lulus' && (
              <motion.div key="arsip_lulus" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }}>
                <ArsipLulusView activeYear={activeYear} showAlert={showAlert} showConfirm={showConfirm} user={user} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Custom Alert Modal */}
      <AnimatePresence>
        {alertDialog.isOpen && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl"
            >
              <h3 className="text-lg font-bold text-stone-900 mb-2">Informasi</h3>
              <p className="text-stone-600 mb-6">{alertDialog.message}</p>
              <div className="flex justify-end">
                <button 
                  onClick={() => setAlertDialog({ isOpen: false, message: '' })}
                  className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-emerald-700 transition-colors"
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Custom Confirm Modal */}
      <AnimatePresence>
        {confirmDialog.isOpen && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl"
            >
              <h3 className="text-lg font-bold text-stone-900 mb-2">Konfirmasi</h3>
              <p className="text-stone-600 mb-6">{confirmDialog.message}</p>
              <div className="flex justify-end gap-3">
                <button 
                  onClick={() => setConfirmDialog({ isOpen: false, message: '', onConfirm: () => {} })}
                  className="px-4 py-2 text-stone-600 hover:bg-stone-100 rounded-xl text-sm font-semibold transition-colors"
                >
                  Batal
                </button>
                <button 
                  onClick={() => {
                    confirmDialog.onConfirm();
                    setConfirmDialog({ isOpen: false, message: '', onConfirm: () => {} });
                  }}
                  className="bg-red-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-red-700 transition-colors"
                >
                  Ya, Lanjutkan
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${
        active 
          ? 'bg-emerald-50 text-emerald-700 font-semibold' 
          : 'text-stone-500 hover:bg-stone-100'
      }`}
    >
      {icon}
      <span className="text-sm">{label}</span>
      {active && <motion.div layoutId="active-pill" className="ml-auto w-1.5 h-1.5 bg-emerald-600 rounded-full" />}
    </button>
  );
}

// --- VIEWS ---

import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  LineChart,
  Line,
  Legend
} from 'recharts';

function DashboardView({ user, activeYear, showAlert }: { user: User, activeYear: TahunAjaran | null, showAlert: (msg: string) => void }) {
  const [stats, setStats] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedKelas, setSelectedKelas] = useState('');
  const [kelasList, setKelasList] = useState<Kelas[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);

  useEffect(() => {
    const loadInitial = async () => {
      setLoadingInitial(true);
      if (activeYear) {
        try {
          const res = await fetch(`/api/kelas?yearId=${activeYear.id_tahun}`);
          const data = await res.json();
          const filtered = filterKelasByUser(data, user);
          setKelasList(filtered);
          if (filtered.length > 0 && user.role === 'guru_kelas') {
            setSelectedKelas(filtered[0].id_kelas_tahun.toString());
          }
        } catch (err) {
          console.error(err);
        }
      }
      setLoadingInitial(false);
    };
    loadInitial();
  }, [activeYear, user]);

  useEffect(() => {
    if (activeYear) {
      if (user.role === 'guru_kelas' && kelasList.length === 0) {
        // Don't fetch stats if guru_kelas has no class assigned
        setStats(null);
        return;
      }

      const params = new URLSearchParams();
      if (selectedDate) params.append('tanggal', selectedDate);
      if (selectedMonth) params.append('bulan', selectedMonth);
      if (selectedSemester) params.append('semester', selectedSemester);
      if (selectedKelas) params.append('id_kelas_tahun', selectedKelas);
      params.append('id_tahun', activeYear.id_tahun.toString());
      if (user.role !== 'admin') {
        params.append('status', 'Aktif');
      }

      fetch(`/api/dashboard-stats-new?${params.toString()}`)
        .then(res => res.json())
        .then(setStats);
    }
  }, [activeYear, selectedDate, selectedMonth, selectedSemester, selectedKelas, user.role, kelasList.length]);

  const COLORS = ['#10b981', '#ef4444', '#f59e0b', '#3b82f6']; // Hadir, Alpha, Izin, Sakit

  const unsubmittedClasses = stats?.kelasStats?.filter((k: any) => k.hadir + k.sakit + k.izin + k.alpha === 0) || [];

  const printDashboard = () => {
    try {
      const content = document.getElementById('dashboard-content');
      if (!content) return;
      
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        showAlert('Pop-up diblokir. Izinkan pop-up untuk mencetak.');
        return;
      }

      // Generate Narrative
      const totalHadir = stats?.komposisi?.hadir || 0;
      const totalSakit = stats?.komposisi?.sakit || 0;
      const totalIzin = stats?.komposisi?.izin || 0;
      const totalAlpha = stats?.komposisi?.alpha || 0;
      const totalAbsen = totalSakit + totalIzin + totalAlpha;
      const totalAll = totalHadir + totalAbsen;
      const hadirPercentage = totalAll > 0 ? ((totalHadir / totalAll) * 100).toFixed(1) : '0';
      
      let trendText = 'stabil';
      if (stats?.trend && stats.trend.length >= 2) {
        const last = stats.trend[stats.trend.length - 1];
        const prev = stats.trend[stats.trend.length - 2];
        const lastAbsen = last.sakit + last.izin + last.alpha;
        const prevAbsen = prev.sakit + prev.izin + prev.alpha;
        if (lastAbsen > prevAbsen) trendText = 'meningkat';
        else if (lastAbsen < prevAbsen) trendText = 'menurun';
      }

      const narrativeHTML = `
        <div class="narrative-report hidden print:block" style="margin-bottom: 30px; line-height: 1.6;">
          <h2 style="text-align: center; margin-bottom: 20px; font-size: 18px; font-weight: bold; text-transform: uppercase;">Laporan Resmi Kehadiran Siswa</h2>
          <p><strong>Ringkasan Kehadiran:</strong> Pada periode ini, tercatat total ${totalAll} data kehadiran. Tingkat kehadiran siswa mencapai <strong>${hadirPercentage}%</strong> (${totalHadir} hadir). Jumlah ketidakhadiran tercatat sebanyak ${totalAbsen} kali, yang terdiri dari ${totalSakit} sakit, ${totalIzin} izin, dan ${totalAlpha} alpha.</p>
          <p><strong>Tren Absensi:</strong> Berdasarkan data terbaru, tren ketidakhadiran siswa menunjukkan grafik yang <strong>${trendText}</strong> dibandingkan periode sebelumnya.</p>
          <p><strong>Kesimpulan Umum:</strong> ${
            Number(hadirPercentage) >= 95 
              ? 'Tingkat kehadiran sangat baik dan perlu dipertahankan. Proses belajar mengajar berjalan optimal.' 
              : Number(hadirPercentage) >= 90 
                ? 'Tingkat kehadiran cukup baik, namun perlu perhatian khusus pada siswa yang sering absen.' 
                : 'Tingkat kehadiran perlu ditingkatkan. Diperlukan evaluasi dan tindak lanjut terhadap siswa dengan tingkat ketidakhadiran tinggi.'
          }</p>
          <hr style="margin-top: 20px; border: 0; border-top: 1px solid #ddd;" />
        </div>
      `;

      printWindow.document.write(`
        <html>
          <head>
            <title>Laporan Dashboard Sistem Akademik</title>
            <style>
              body { font-family: 'Times New Roman', Times, serif; padding: 40px; color: #000; }
              .print\\:hidden { display: none !important; }
              .hidden.print\\:block { display: block !important; }
              table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
              th, td { border: 1px solid #000; padding: 8px; text-align: left; }
              th { background-color: #f2f2f2; }
              .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; }
              .bg-white { background: white; }
              .p-6 { padding: 1.5rem; }
              .rounded-2xl { border-radius: 0; border: 1px solid #000; }
              .shadow-sm { box-shadow: none; }
              .border { border: 1px solid #000; }
              .text-2xl { font-size: 1.5rem; line-height: 2rem; }
              .font-bold { font-weight: bold; }
              .text-stone-500, .text-stone-400 { color: #333; }
              .text-emerald-600, .text-red-500, .text-amber-500, .text-blue-500 { color: #000; }
              .bg-emerald-500, .bg-red-500, .bg-amber-500, .bg-blue-500 { background-color: #ddd; border: 1px solid #000; }
              .flex { display: flex; }
              .justify-between { justify-content: space-between; }
              .items-center { align-items: center; }
              .mb-4 { margin-bottom: 1rem; }
              .mt-4 { margin-top: 1rem; }
              .gap-4 { gap: 1rem; }
              .space-y-4 > * + * { margin-top: 1rem; }
              .w-full { width: 100%; }
              .h-2 { height: 0.5rem; }
              .rounded-full { border-radius: 0; }
              .overflow-hidden { overflow: hidden; }
              svg { max-width: 100%; height: auto; }
              .recharts-wrapper { max-width: 100% !important; height: auto !important; }
              .recharts-surface { max-width: 100%; height: auto; }
              .bg-stone-900 { background-color: #fff; color: #000; border: 1px solid #000; }
              .text-white { color: #000; }
              @media print {
                body { padding: 0; }
                .page-break { page-break-before: always; }
              }
            </style>
          </head>
          <body>
            ${narrativeHTML}
            ${content.innerHTML}
            <script>
              window.onload = () => {
                setTimeout(() => {
                  window.print();
                  window.close();
                }, 1000);
              };
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
    } catch (e) {
      console.error(e);
      showAlert('Gagal mencetak. Coba buka aplikasi di tab baru.');
    }
  };

  const kelasStatsPercent = (stats?.kelasStats || []).map((k: any) => {
    const total_recorded = k.hadir + k.alpha + k.izin + k.sakit;
    if (total_recorded === 0) return { ...k, hadir: 0, alpha: 0, izin: 0, sakit: 0 };
    
    const sakit = isNaN(Math.round((k.sakit / total_recorded) * 100)) ? 0 : Math.round((k.sakit / total_recorded) * 100);
    const izin = isNaN(Math.round((k.izin / total_recorded) * 100)) ? 0 : Math.round((k.izin / total_recorded) * 100);
    const alpha = isNaN(Math.round((k.alpha / total_recorded) * 100)) ? 0 : Math.round((k.alpha / total_recorded) * 100);
    const hadir = 100 - (sakit + izin + alpha);
    
    return {
      ...k,
      hadir,
      alpha,
      izin,
      sakit,
    };
  });

  return (
    <div className="space-y-6" id="dashboard-content">
      {loadingInitial ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="text-stone-500 font-medium">Memuat dashboard...</p>
        </div>
      ) : user.role === 'guru_kelas' && kelasList.length === 0 ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 p-6 rounded-2xl text-center">
          <h3 className="font-bold text-lg mb-2">Belum Ada Kelas</h3>
          <p>Anda belum diatur sebagai wali kelas. Silakan hubungi Admin untuk pengaturan kelas.</p>
        </div>
      ) : (
        <>
      {/* 1. Informasi Periode Aktif */}
      <div className="bg-stone-900 text-white p-6 rounded-2xl shadow-sm flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
          <h2 className="text-sm font-bold text-stone-400 uppercase tracking-wider mb-1">Periode Aktif</h2>
          <p className="text-2xl font-bold">{activeYear?.tahun_ajaran} – Semester {activeYear?.semester?.toLowerCase() === 'ganjil' ? 'Ganjil' : 'Genap'}</p>
        </div>
        <div className="print:hidden" data-html2canvas-ignore>
          <button 
            onClick={printDashboard} 
            className="flex items-center gap-2 px-4 py-2 bg-white text-stone-900 rounded-xl hover:bg-stone-100 font-medium transition-colors"
          >
            <Printer className="w-4 h-4" /> Cetak PDF
          </button>
        </div>
      </div>

      <div className="hidden print:block text-center mb-8 border-b-2 border-stone-900 pb-4">
        <h2 className="text-2xl font-bold text-stone-900 uppercase">Laporan Dashboard Kehadiran</h2>
        <p className="text-stone-600 mt-1">Tahun Ajaran: {activeYear?.tahun_ajaran} - Semester: {activeYear?.semester}</p>
        <p className="text-stone-600">Dicetak pada: {new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      {/* Narasi Laporan Resmi (Hanya tampil saat dicetak) */}
      <div className="hidden print:block mb-8 space-y-4 text-stone-800">
        <h3 className="text-lg font-bold border-b border-stone-300 pb-2">1. Ringkasan Kehadiran Siswa</h3>
        <p>
          Pada periode ini, total siswa yang tercatat adalah <strong>{stats?.totalSiswa || 0}</strong> siswa. 
          Komposisi kehadiran menunjukkan bahwa <strong>{stats?.komposisi?.hadir || 0}</strong> siswa hadir, 
          <strong> {stats?.komposisi?.sakit || 0}</strong> siswa sakit, 
          <strong> {stats?.komposisi?.izin || 0}</strong> siswa izin, dan 
          <strong> {stats?.komposisi?.alpha || 0}</strong> siswa tanpa keterangan (alpha).
          Secara keseluruhan, tingkat kehadiran mencapai <strong>{stats?.persentaseKehadiran || 0}%</strong>.
        </p>

        <h3 className="text-lg font-bold border-b border-stone-300 pb-2 mt-6">2. Tren Absensi</h3>
        {stats?.perbandingan ? (
          <p>
            Berdasarkan perbandingan dengan bulan sebelumnya, tingkat kehadiran pada bulan ini adalah <strong>{stats.perbandingan.bulanIni}%</strong>, 
            mengalami {stats.perbandingan.perubahan >= 0 ? 'peningkatan' : 'penurunan'} sebesar <strong>{Math.abs(stats.perbandingan.perubahan)}%</strong> 
            dari bulan sebelumnya yang berada di angka {stats.perbandingan.bulanLalu}%.
          </p>
        ) : (
          <p>Data perbandingan tren absensi dengan bulan sebelumnya belum tersedia untuk periode ini.</p>
        )}

        <h3 className="text-lg font-bold border-b border-stone-300 pb-2 mt-6">3. Kesimpulan Umum</h3>
        <p>
          {stats?.persentaseKehadiran >= 95 
            ? 'Tingkat kehadiran siswa sangat baik dan berada di atas standar yang diharapkan. Perlu dipertahankan.' 
            : stats?.persentaseKehadiran >= 85 
            ? 'Tingkat kehadiran siswa cukup baik, namun masih ada ruang untuk perbaikan, terutama pada siswa yang sering izin atau alpha.' 
            : 'Tingkat kehadiran siswa perlu mendapat perhatian khusus. Disarankan untuk melakukan evaluasi dan pendekatan kepada siswa yang sering tidak hadir.'}
          {stats?.notifikasi?.alpha?.length > 0 && ` Terdapat ${stats.notifikasi.alpha.length} siswa yang perlu mendapat perhatian khusus karena sering alpha (>3 kali).`}
        </p>
      </div>

      {/* 8. Filter Dashboard */}
      <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex flex-wrap gap-4 items-end print:hidden" data-html2canvas-ignore>
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tanggal (Harian)</label>
          <input 
            type="date" 
            value={selectedDate}
            onChange={(e) => { setSelectedDate(e.target.value); setSelectedMonth(''); setSelectedSemester(''); }}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
          />
        </div>
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Bulan</label>
          <select 
            value={selectedMonth}
            onChange={(e) => { setSelectedMonth(e.target.value); setSelectedDate(''); }}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
          >
            <option value="">Semua Bulan</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
              <option key={m} value={m}>{new Date(2000, m - 1, 1).toLocaleString('id-ID', { month: 'long' })}</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Semester</label>
          <select 
            value={selectedSemester}
            onChange={(e) => { setSelectedSemester(e.target.value); setSelectedDate(''); }}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
          >
            <option value="">Mengikuti Periode Aktif</option>
            <option value="ganjil">Ganjil</option>
            <option value="genap">Genap</option>
          </select>
        </div>
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Kelas</label>
          <select 
            value={selectedKelas}
            onChange={(e) => setSelectedKelas(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
          >
            <option value="">Semua Kelas</option>
            {kelasList.map(k => (
              <option key={k.id_kelas_tahun} value={k.id_kelas_tahun}>{k.nama_kelas}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Insight Otomatis */}
      <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-xl flex items-start gap-3">
        <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600">
          <TrendingUp className="w-5 h-5" />
        </div>
        <div>
          <h4 className="font-bold text-indigo-900 text-sm">Insight Hari Ini</h4>
          <p className="text-xs text-indigo-700 mt-1">
            {stats?.perbandingan ? `Kehadiran ${stats.perbandingan.perubahan >= 0 ? 'meningkat' : 'menurun'} ${Math.abs(stats.perbandingan.perubahan)}% dari bulan lalu. ` : ''}
            {stats?.monitoringGuru && stats.monitoringGuru.filter((g: any) => g.missedToday).length > 0 ? `${stats.monitoringGuru.filter((g: any) => g.missedToday).length} guru belum mengisi absensi hari ini.` : 'Semua guru telah mengisi absensi hari ini.'}
          </p>
        </div>
      </div>

      {/* 9. Analisa Perbandingan Kehadiran */}
      {stats?.perbandingan && (
        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm flex items-center gap-6">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-xl ${stats.perbandingan.perubahan >= 0 ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
              {stats.perbandingan.perubahan >= 0 ? <TrendingUp className="w-6 h-6" /> : <TrendingDown className="w-6 h-6" />}
            </div>
            <div>
              <p className="text-sm font-bold text-stone-500">Perbandingan Kehadiran</p>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-stone-900">{stats.perbandingan.bulanIni}%</span>
                <span className={`text-sm font-bold ${stats.perbandingan.perubahan >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  {stats.perbandingan.perubahan > 0 ? '+' : ''}{stats.perbandingan.perubahan}% dari bulan lalu ({stats.perbandingan.bulanLalu}%)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Ringkasan Kehadiran Hari Ini */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
        {(() => {
          const total = (stats?.komposisi?.hadir || 0) + (stats?.komposisi?.alpha || 0) + (stats?.komposisi?.izin || 0) + (stats?.komposisi?.sakit || 0);
          let pctSakit = 0, pctIzin = 0, pctAlpha = 0, pctHadir = 0;
          if (total > 0) {
            pctSakit = Math.round(((stats?.komposisi?.sakit || 0) / total) * 100);
            pctIzin = Math.round(((stats?.komposisi?.izin || 0) / total) * 100);
            pctAlpha = Math.round(((stats?.komposisi?.alpha || 0) / total) * 100);
            pctHadir = 100 - (pctSakit + pctIzin + pctAlpha);
          }
          return (
            <>
              <StatCard title="Total Siswa" value={stats?.totalSiswa || 0} icon={<Users className="w-5 h-5 text-stone-600" />} color="bg-stone-100" />
              <StatCard 
                title="Hadir" 
                value={`${stats?.komposisi?.hadir || 0} (${pctHadir}%)`} 
                icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />} 
                color="bg-emerald-50" 
                textColor="text-emerald-700" 
              />
              <StatCard 
                title="Alpha" 
                value={`${stats?.komposisi?.alpha || 0} (${pctAlpha}%)`} 
                icon={<XCircle className="w-5 h-5 text-red-600" />} 
                color="bg-red-50" 
                textColor="text-red-700" 
              />
              <StatCard 
                title="Izin" 
                value={`${stats?.komposisi?.izin || 0} (${pctIzin}%)`} 
                icon={<AlertTriangle className="w-5 h-5 text-amber-600" />} 
                color="bg-amber-50" 
                textColor="text-amber-700" 
              />
              <StatCard 
                title="Sakit" 
                value={`${stats?.komposisi?.sakit || 0} (${pctSakit}%)`} 
                icon={<Users className="w-5 h-5 text-blue-600" />} 
                color="bg-blue-50" 
                textColor="text-blue-700" 
              />
            </>
          );
        })()}
      </div>

      {/* 7. Notifikasi Kehadiran */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats?.notifikasi?.alpha?.length > 0 && (
          <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-start gap-3">
            <div className="p-2 bg-red-100 rounded-lg text-red-600">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-red-900 text-sm">Sering Alpha (&gt;3 kali)</h4>
              <ul className="text-xs text-red-700 mt-1 list-disc list-inside">
                {stats.notifikasi.alpha.map((s: any, i: number) => (
                  <li key={i}>{s.nama} ({s.nama_kelas}) - {s.jumlah}x</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {stats?.notifikasi?.izin?.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl flex items-start gap-3">
            <div className="p-2 bg-amber-100 rounded-lg text-amber-600">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-amber-900 text-sm">Sering Izin (&gt;3 kali)</h4>
              <ul className="text-xs text-amber-700 mt-1 list-disc list-inside">
                {stats.notifikasi.izin.map((s: any, i: number) => (
                  <li key={i}>{s.nama} ({s.nama_kelas}) - {s.jumlah}x</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {user.role !== 'kepala_sekolah' && unsubmittedClasses.length > 0 && (
          <div className="bg-stone-50 border border-stone-200 p-4 rounded-xl flex items-start gap-3">
            <div className="p-2 bg-stone-200 rounded-lg text-stone-600">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-stone-900 text-sm">Belum Absen Hari Ini</h4>
              <p className="text-xs text-stone-700 mt-1">{unsubmittedClasses.map((k: any) => k.nama_kelas).join(', ')}</p>
            </div>
          </div>
        )}
      </div>

      {user.role === 'kepala_sekolah' && stats?.monitoringGuru && (
        <>
          {/* Ringkasan Monitoring Guru */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
            <StatCard title="Total Guru" value={stats.monitoringGuru.length} icon={<Users className="w-5 h-5 text-stone-600" />} color="bg-stone-100" />
            <StatCard title="Sudah Mengisi Absensi" value={stats.monitoringGuru.filter((g: any) => !g.missedToday).length} icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />} color="bg-emerald-50" textColor="text-emerald-700" />
            <StatCard title="Belum Mengisi Absensi" value={stats.monitoringGuru.filter((g: any) => g.missedToday).length} icon={<Clock className="w-5 h-5 text-amber-600" />} color="bg-amber-50" textColor="text-amber-700" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            {/* Monitoring Guru List */}
            <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
              <h3 className="font-bold text-stone-900 mb-4">Monitoring Guru (Status Pengisian Absensi)</h3>
              <div className="space-y-3 max-h-80 overflow-y-auto pr-2">
                {stats.monitoringGuru.map((g: any, i: number) => {
                  let statusText = 'Sudah lengkap';
                  let statusColor = 'bg-emerald-100 text-emerald-700';
                  let icon = '🟢';
                  
                  if (g.daysMissed > 2) {
                    statusText = `Belum isi ${g.daysMissed} hari`;
                    statusColor = 'bg-red-100 text-red-700';
                    icon = '🔴';
                  } else if (g.missedToday) {
                    statusText = 'Belum isi hari ini';
                    statusColor = 'bg-amber-100 text-amber-700';
                    icon = '🟡';
                  }

                  return (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl border border-stone-100 bg-stone-50">
                      <div>
                        <p className="font-bold text-stone-800 text-sm">{g.nama_guru} – Kelas {g.nama_kelas}</p>
                      </div>
                      <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${statusColor}`}>
                        <span>{icon}</span> <span className="hidden sm:inline">{statusText}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {stats.monitoringJurnal && (
                <div className="mt-8">
                  <h3 className="font-bold text-stone-900 mb-4">Guru Belum Isi Jurnal Harian (Hari Ini)</h3>
                  <div className="space-y-3 max-h-80 overflow-y-auto pr-2">
                    {stats.monitoringJurnal.length > 0 ? stats.monitoringJurnal.map((g: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-3 rounded-xl border border-stone-100 bg-stone-50">
                        <div>
                          <p className="font-bold text-stone-800 text-sm">{g.nama_guru} – Kelas {g.nama_kelas}</p>
                        </div>
                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-700">
                          <span>🟡</span> <span className="hidden sm:inline">Belum isi jurnal</span>
                        </div>
                      </div>
                    )) : (
                      <div className="p-4 text-center text-stone-500 text-sm bg-stone-50 rounded-xl border border-stone-100">
                        Semua guru telah mengisi jurnal harian hari ini.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Tracking Konsistensi Guru */}
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
                <h3 className="font-bold text-stone-900 mb-4 flex items-center gap-2"><TrendingUp className="w-5 h-5 text-emerald-500"/> Guru Paling Disiplin (Top 3)</h3>
                <div className="space-y-3">
                  {[...stats.monitoringGuru].sort((a, b) => b.consistency - a.consistency).slice(0, 3).map((g: any, i: number) => (
                    <div key={i} className="flex justify-between items-center p-2 hover:bg-stone-50 rounded-lg">
                      <span className="text-sm font-medium text-stone-700">{i+1}. {g.nama_guru}</span>
                      <span className="text-sm font-bold text-emerald-600">{g.consistency}%</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
                <h3 className="font-bold text-stone-900 mb-4 flex items-center gap-2"><TrendingDown className="w-5 h-5 text-red-500"/> Perlu Perhatian (Bottom 3)</h3>
                <div className="space-y-3">
                  {[...stats.monitoringGuru].sort((a, b) => a.consistency - b.consistency).filter(g => {
                    const top3 = [...stats.monitoringGuru].sort((a, b) => b.consistency - a.consistency).slice(0, 3);
                    return !top3.find(t => t.id_guru === g.id_guru);
                  }).slice(0, 3).map((g: any, i: number) => (
                    <div key={i} className="flex justify-between items-center p-2 hover:bg-stone-50 rounded-lg">
                      <span className="text-sm font-medium text-stone-700">{i+1}. {g.nama_guru}</span>
                      <span className="text-sm font-bold text-red-600">{g.consistency}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 3. Grafik Tren Kehadiran */}
        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm print:break-inside-avoid">
          <h3 className="font-bold text-stone-900 mb-6">Tren Kehadiran (7 Hari Terakhir)</h3>
          <div className="h-64 print:h-[300px]">
            {stats?.trend && stats.trend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.trend}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f1f1" />
                  <XAxis dataKey="tanggal" axisLine={false} tickLine={false} fontSize={12} tickFormatter={(val) => val.substring(5)} />
                  <YAxis axisLine={false} tickLine={false} fontSize={12} />
                  <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                  <Legend />
                  <Line type="monotone" dataKey="hadir" name="Hadir" stroke="#10b981" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="alpha" name="Alpha" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="izin" name="Izin" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="sakit" name="Sakit" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-stone-400 text-sm">
                Belum ada data pada periode ini
              </div>
            )}
          </div>
        </div>

        {/* 5. Grafik Kehadiran Per Kelas */}
        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm print:break-inside-avoid">
          <h3 className="font-bold text-stone-900 mb-6">Grafik Kehadiran per Kelas (%)</h3>
          <div className="h-64 print:h-[300px]">
            {kelasStatsPercent && kelasStatsPercent.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={kelasStatsPercent}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f1f1" />
                  <XAxis dataKey="nama_kelas" axisLine={false} tickLine={false} fontSize={12} />
                  <YAxis axisLine={false} tickLine={false} fontSize={12} domain={[0, 100]} tickFormatter={(val) => `${val}%`} />
                  <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} formatter={(value) => `${value}%`} />
                  <Legend />
                  <Bar dataKey="hadir" name="Hadir" fill="#10b981" stackId="a" />
                  <Bar dataKey="alpha" name="Alpha" fill="#ef4444" stackId="a" />
                  <Bar dataKey="izin" name="Izin" fill="#f59e0b" stackId="a" />
                  <Bar dataKey="sakit" name="Sakit" fill="#3b82f6" stackId="a" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-stone-400 text-sm">
                Belum ada data pada periode ini
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 4. Statistik Kehadiran Per Kelas */}
        <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm overflow-x-auto flex flex-col print:break-inside-avoid print:overflow-visible">
          <h3 className="font-bold text-stone-900 mb-4 text-sm">Rekapitulasi Kehadiran (%)</h3>
          <div className="overflow-x-auto flex-1 print:overflow-visible">
            <table className="w-full text-xs text-left min-w-[400px]">
              <thead className="text-[10px] text-stone-600 bg-stone-50 border-b border-stone-200 sticky top-0 uppercase">
                <tr>
                  <th className="px-2 py-2">Kelas</th>
                  <th className="px-2 py-2 text-center">Hadir</th>
                  <th className="px-2 py-2 text-center">Alpha</th>
                  <th className="px-2 py-2 text-center">Izin</th>
                  <th className="px-2 py-2 text-center">Sakit</th>
                  <th className="px-2 py-2 text-center">Total</th>
                </tr>
              </thead>
              <tbody>
                {kelasStatsPercent.map((k: any) => {
                  const totalAbsen = k.hadir + k.sakit + k.izin + k.alpha;
                  return (
                    <tr key={k.nama_kelas} className="border-b border-stone-100 hover:bg-stone-50/50">
                      <td className="px-2 py-2 font-medium">{k.nama_kelas}</td>
                      <td className="px-2 py-2 text-center text-emerald-600 font-bold">{k.hadir}%</td>
                      <td className="px-2 py-2 text-center text-red-600 font-bold">{k.alpha}%</td>
                      <td className="px-2 py-2 text-center text-amber-600 font-bold">{k.izin}%</td>
                      <td className="px-2 py-2 text-center text-blue-600 font-bold">{k.sakit}%</td>
                      <td className="px-2 py-2 text-center font-bold">{totalAbsen > 0 ? '100%' : '0%'}</td>
                    </tr>
                  );
                })}
                {(!kelasStatsPercent || kelasStatsPercent.length === 0) && (
                  <tr>
                    <td colSpan={6} className="text-center py-4 text-stone-500">Tidak ada data kelas</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 6. Daftar Siswa Tidak Hadir Hari Ini */}
        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm overflow-x-auto flex flex-col print:break-inside-avoid print:overflow-visible">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-stone-900">Siswa Tidak Hadir ({stats?.siswaTidakHadir?.length || 0} Siswa)</h3>
            {stats?.siswaTidakHadir?.length > 10 && (
              <span className="px-3 py-1 bg-red-100 text-red-700 text-xs font-bold rounded-full flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Tingkat ketidakhadiran tinggi
              </span>
            )}
          </div>
          <div className="overflow-y-auto flex-1 print:overflow-visible">
            <table className="w-full text-sm text-left min-w-[500px]">
              <thead className="text-xs text-stone-600 bg-stone-50 border-b border-stone-200 sticky top-0">
                <tr>
                  <th className="px-4 py-3">Nama Siswa</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {stats?.siswaTidakHadir?.map((s: any, i: number) => (
                  <tr key={i} className="border-b border-stone-100 hover:bg-stone-50/50">
                    <td className="px-4 py-3 font-medium">
                      {s.nama}
                      {s.status === 'Lulus' && <span className="ml-2 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold uppercase">Lulus</span>}
                    </td>
                    <td className="px-4 py-3">{s.nama_kelas}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 flex-wrap">
                        {s.sakit > 0 && <span className="px-2 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-700">Sakit: {s.sakit}x</span>}
                        {s.izin > 0 && <span className="px-2 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-700">Izin: {s.izin}x</span>}
                        {s.alpha > 0 && <span className="px-2 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700">Alpha: {s.alpha}x</span>}
                      </div>
                    </td>
                  </tr>
                ))}
                {(!stats?.siswaTidakHadir || stats.siswaTidakHadir.length === 0) && (
                  <tr>
                    <td colSpan={3} className="text-center py-4 text-stone-500">Semua siswa hadir</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
}

function AttendanceView({ user, activeYear, showAlert, showConfirm }: { user: User, activeYear: TahunAjaran | null, showAlert: (msg: string) => void, showConfirm: (msg: string, onConfirm: () => void) => void }) {
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<number | null>(null);
  const [mapels, setMapels] = useState<any[]>([]);
  const [selectedMapel, setSelectedMapel] = useState<number | null>(null);
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [attendance, setAttendance] = useState<Record<number, string>>({});
  const [tanggal, setTanggal] = useState(new Date().toISOString().split('T')[0]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      if (activeYear) {
        try {
          const res = await fetch(`/api/kelas?yearId=${activeYear.id_tahun}`);
          const data = await res.json();
          const filtered = filterKelasByUser(data, user);
          setKelas(filtered);
          if (filtered.length > 0) setSelectedKelas(filtered[0].id_kelas_tahun);
        } catch (err) {
          console.error(err);
        }
      }
      try {
        const resMapel = await fetch('/api/mapel');
        const dataMapel = await resMapel.json();
        setMapels(dataMapel);
        if (dataMapel.length > 0) {
          if (user.role === 'guru_mapel' && user.mapel) {
            const m = dataMapel.find((x: any) => x.nama_mapel === user.mapel);
            if (m) setSelectedMapel(m.id);
          } else {
            setSelectedMapel(null);
          }
        }
      } catch (err) {
        console.error(err);
      }
      setLoading(false);
    };
    fetchData();
  }, [activeYear, user]);

  useEffect(() => {
    if (selectedKelas) {
      fetch(`/api/siswa-kelas/${selectedKelas}`)
        .then(res => res.json())
        .then(data => setSiswa(data.filter((s: any) => s.status === 'Aktif')));
      
      const mapelQuery = selectedMapel ? `&id_mapel=${selectedMapel}` : '';
      fetch(`/api/absensi?id_kelas_tahun=${selectedKelas}&tanggal=${tanggal}${mapelQuery}`)
        .then(res => res.json())
        .then(data => {
          const map: Record<number, string> = {};
          if (Array.isArray(data)) {
            data.forEach((r: any) => map[r.id_siswa] = r.status);
          }
          setAttendance(map);
        });
    }
  }, [selectedKelas, tanggal, selectedMapel, user.role]);

  const handleCancel = async () => {
    console.log("handleCancel called", { selectedKelas, activeYear, tanggal, selectedMapel });
    if (!selectedKelas || !activeYear || !tanggal) {
      console.log("handleCancel aborted: missing data", { selectedKelas, activeYear, tanggal });
      showAlert('Data tidak lengkap untuk membatalkan absensi.');
      return;
    }
    
    showConfirm('Apakah Anda yakin ingin membatalkan absensi untuk tanggal ini? Data di rekapitulasi juga akan dihapus.', async () => {
      setSaving(true);
      try {
        const params = new URLSearchParams({
          tanggal,
          id_kelas_tahun: selectedKelas.toString(),
        });
        if (selectedMapel) params.append('id_mapel', selectedMapel.toString());

        console.log("Sending DELETE request to:", `/api/absensi?${params.toString()}`);
        const response = await fetch(`/api/absensi?${params.toString()}`, {
          method: 'DELETE',
        });
        
        if (!response.ok) throw new Error('Gagal membatalkan absensi.');
        
        showAlert('Absensi berhasil dibatalkan.');
        // Refresh data or handle success
      } catch (err) {
        console.error("Error canceling attendance:", err);
        showAlert('Gagal membatalkan absensi.');
      } finally {
        setSaving(false);
      }
    });
  };

  const handleSave = async () => {
    console.log("handleSave called", { selectedKelas, activeYear, attendance, siswa });
    if (!selectedKelas || !activeYear) {
      console.log("handleSave aborted: missing selectedKelas or activeYear");
      return;
    }
    setSaving(true);
    const records = siswa
      .filter(s => {
        const status = attendance[s.id_siswa] || (selectedMapel ? 'Tidak Ikut' : 'Hadir');
        return status !== 'Tidak Ikut';
      })
      .map(s => ({
        id_siswa: s.id_siswa,
        status: attendance[s.id_siswa] || (selectedMapel ? 'Tidak Ikut' : 'Hadir')
      }));

    console.log("Records to save:", records);

    try {
      const response = await fetch('/api/absensi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          records,
          tanggal,
          id_kelas_tahun: selectedKelas,
          id_tahun: activeYear.id_tahun,
          semester: activeYear.semester,
          id_guru: user.id_user,
          id_mapel: selectedMapel || null
        })
      });
      const result = await response.json();
      console.log("Save attendance response:", JSON.stringify(result, null, 2));
      showAlert('Absensi berhasil disimpan!');
    } catch (err) {
      console.error("Error saving attendance:", err);
      showAlert('Gagal menyimpan absensi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="text-stone-500 font-medium">Memuat data...</p>
        </div>
      ) : (
        <>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-2">
            <h2 className="text-2xl font-bold text-stone-800">Input Absensi</h2>
            <p className="text-sm font-medium text-stone-500">
              {new Date(tanggal).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          </div>
          <div className="flex flex-wrap gap-4 items-end bg-white p-6 rounded-2xl border border-stone-200 shadow-sm">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Pilih Kelas</label>
          <select 
            value={selectedKelas || ''} 
            onChange={(e) => setSelectedKelas(Number(e.target.value))}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {kelas.map(k => (
              <option key={k.id_kelas_tahun} value={k.id_kelas_tahun}>{k.nama_kelas}</option>
            ))}
          </select>
        </div>
        {user.role !== 'guru_kelas' && (
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Mata Pelajaran</label>
            <select 
              value={selectedMapel || ''} 
              onChange={(e) => setSelectedMapel(e.target.value ? Number(e.target.value) : null)}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {user.role === 'admin' && <option value="">Harian (Guru Kelas)</option>}
              {filterMapelsByKelas(mapels, kelas.find(k => k.id_kelas_tahun === selectedKelas)).map(m => (
                <option key={m.id} value={m.id}>{m.nama_mapel}</option>
              ))}
            </select>
          </div>
        )}
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tanggal</label>
          <input 
            type="date" 
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <button 
          type="button"
          onClick={handleCancel}
          disabled={saving}
          className="bg-red-600 text-white px-6 py-2.5 rounded-xl font-semibold hover:bg-red-700 transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          <Trash2 className="w-4 h-4" />
          {saving ? 'Membatalkan...' : 'Batalkan Absensi'}
        </button>
        <button 
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-semibold hover:bg-emerald-700 transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Menyimpan...' : 'Simpan Absensi'}
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[500px]">
            <thead className="bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="px-4 py-4 text-xs font-bold text-stone-400 uppercase">NIS</th>
                <th className="px-4 py-4 text-xs font-bold text-stone-400 uppercase">Nama Siswa</th>
                <th className="px-4 py-4 text-xs font-bold text-stone-400 uppercase text-center">Status Kehadiran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {siswa.map(s => (
                <tr key={s.id_siswa} className="hover:bg-stone-50/50 transition-colors">
                  <td className="px-4 py-4 text-sm font-mono text-stone-500">{s.nis}</td>
                  <td className="px-4 py-4 text-sm font-semibold text-stone-800">
                    <div className="max-w-[150px] md:max-w-none truncate md:whitespace-normal">
                      {s.nama}
                    </div>
                    {s.status === 'Lulus' && <span className="ml-2 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold uppercase">Lulus</span>}
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex justify-center gap-1.5 flex-wrap max-w-[320px] mx-auto">
                      {(selectedMapel ? ['Hadir', 'Sakit', 'Izin', 'Alpha', 'Tidak Ikut'] : ['Hadir', 'Sakit', 'Izin', 'Alpha']).map(status => (
                        <button
                          key={status}
                          onClick={() => setAttendance(prev => ({ ...prev, [s.id_siswa]: status }))}
                          className={`px-2 md:px-3 py-1.5 rounded-lg text-[10px] md:text-xs font-bold transition-all ${
                            (attendance[s.id_siswa] || (selectedMapel ? 'Tidak Ikut' : 'Hadir')) === status
                              ? (status === 'Tidak Ikut' ? 'bg-stone-200 text-stone-600' : getStatusColor(status))
                              : 'bg-stone-100 text-stone-400 hover:bg-stone-200'
                          }`}
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}
    </div>
  );
}

function YearsView({ showAlert, showConfirm, onYearChange }: { showAlert: (msg: string) => void, showConfirm: (msg: string, onConfirm: () => void) => void, onYearChange: () => void }) {
  const [years, setYears] = useState<TahunAjaran[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingYear, setEditingYear] = useState<TahunAjaran | null>(null);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    tahun_ajaran: '',
    semester: 'Ganjil',
    status: 'Nonaktif'
  });

  useEffect(() => {
    fetchYears();
  }, []);

  const fetchYears = async () => {
    const res = await fetch('/api/tahun-ajaran');
    const data = await res.json();
    setYears(data);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const url = editingYear ? `/api/tahun-ajaran/${editingYear.id_tahun}` : '/api/tahun-ajaran';
      const method = editingYear ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        setShowModal(false);
        setEditingYear(null);
        setFormData({ tahun_ajaran: '', semester: 'Ganjil', status: 'Nonaktif' });
        fetchYears();
        onYearChange();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="font-bold text-stone-900">Daftar Tahun Ajaran</h3>
        <button 
          onClick={() => { setEditingYear(null); setFormData({ tahun_ajaran: '', semester: 'Ganjil', status: 'Nonaktif' }); setShowModal(true); }}
          className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Tambah Tahun Ajaran
        </button>
      </div>
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left min-w-[600px]">
          <thead className="bg-stone-50 border-b border-stone-200">
            <tr>
              <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Tahun Ajaran</th>
              <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Semester</th>
              <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Status</th>
              <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {years.map(y => (
              <tr key={y.id_tahun}>
                <td className="px-6 py-4 text-sm font-semibold">{y.tahun_ajaran}</td>
                <td className="px-6 py-4 text-sm">{y.semester}</td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${
                    y.status === 'Aktif' ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-500'
                  }`}>
                    {y.status}
                  </span>
                </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => {
                            setEditingYear(y);
                            setFormData({ tahun_ajaran: y.tahun_ajaran, semester: y.semester, status: y.status });
                            setShowModal(true);
                          }}
                          className="text-emerald-600 text-sm font-bold hover:underline"
                        >
                          Edit
                        </button>
                        <button 
                          onClick={() => {
                            showConfirm('Apakah Anda yakin ingin menghapus data ini?', async () => {
                              try {
                                const res = await fetch(`/api/tahun-ajaran/${y.id_tahun}`, { method: 'DELETE' });
                                if (res.ok) {
                                  fetchYears();
                                  onYearChange();
                                  showAlert('Data berhasil dihapus');
                                } else {
                                  const err = await res.json();
                                  showAlert('Gagal menghapus: ' + err.error);
                                }
                              } catch (err) {
                                showAlert('Terjadi kesalahan saat menghapus.');
                              }
                            });
                          }}
                          className="p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-full transition-colors"
                          title="Hapus"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 border border-stone-200">
            <h3 className="text-xl font-bold text-stone-900 mb-6">{editingYear ? 'Edit' : 'Tambah'} Tahun Ajaran</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tahun Ajaran</label>
                <input type="text" required value={formData.tahun_ajaran} onChange={e => setFormData({...formData, tahun_ajaran: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Contoh: 2025/2026" />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Semester</label>
                <select value={formData.semester} onChange={e => setFormData({...formData, semester: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500">
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Status</label>
                <select value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500">
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 font-semibold hover:bg-stone-50 transition-colors">Batal</button>
                <button type="submit" disabled={loading} className="flex-1 bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50">{loading ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function StudentsView({ activeYear, showAlert, showConfirm }: { activeYear: TahunAjaran | null, showAlert: (msg: string) => void, showConfirm: (msg: string, onConfirm: () => void) => void }) {
  const [subTab, setSubTab] = useState<'siswa' | 'kelas' | 'master'>('siswa');
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [selectedKelasFilter, setSelectedKelasFilter] = useState<number | string>('');
  const [statusFilter, setStatusFilter] = useState<'Aktif' | 'Lulus' | 'Perbaikan'>('Aktif');
  const [searchQuery, setSearchQuery] = useState('');
  const [teachers, setTeachers] = useState<any[]>([]);
  const [kelasMaster, setKelasMaster] = useState<any[]>([]);
  const [showAddSiswaModal, setShowAddSiswaModal] = useState(false);
  const [showAddKelasModal, setShowAddKelasModal] = useState(false);
  const [editingKelas, setEditingKelas] = useState<Kelas | null>(null);
  const [editingSiswa, setEditingSiswa] = useState<Siswa | null>(null);
  const [loading, setLoading] = useState(false);
  
  // Form states
  const [siswaFormData, setSiswaFormData] = useState({
    nama: '',
    nis: '',
    nisn: '',
    jenis_kelamin: 'L',
    id_kelas_tahun: ''
  });

  const [kelasFormData, setKelasFormData] = useState({
    id_kelas_master: '',
    wali_kelas: '',
    nama_kelas_baru: ''
  });

  useEffect(() => {
    fetchData();
  }, [activeYear, subTab, selectedKelasFilter, statusFilter]);

  const fetchData = async () => {
    if (subTab === 'siswa') {
      fetchSiswa();
    }
    if (activeYear) {
      fetchKelas();
    }
    fetchTeachers();
    fetchKelasMaster();
  };

  const fetchSiswa = async () => {
    let url = `/api/siswa?status=${statusFilter}`;
    if (selectedKelasFilter) {
      url += `&id_kelas_tahun=${selectedKelasFilter}`;
    } else if (activeYear) {
      url += `&id_tahun=${activeYear.id_tahun}`;
    }
    const res = await fetch(url);
    const data = await res.json();
    setSiswa(data);
  };

  const fetchKelas = async () => {
    const res = await fetch(`/api/kelas?yearId=${activeYear?.id_tahun}`);
    const data = await res.json();
    setKelas(data);
  };

  const fetchTeachers = async () => {
    const res = await fetch('/api/teachers');
    const data = await res.json();
    setTeachers(data);
  };

  const fetchKelasMaster = async () => {
    const res = await fetch('/api/kelas-master');
    const data = await res.json();
    setKelasMaster(data);
  };

  const handleAddSiswa = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const url = editingSiswa ? `/api/siswa/${editingSiswa.id_siswa}` : '/api/siswa';
      const method = editingSiswa ? 'PUT' : 'POST';
      
      const payload = {
        ...siswaFormData,
        id_tahun: activeYear?.id_tahun
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        setShowAddSiswaModal(false);
        setEditingSiswa(null);
        setSiswaFormData({ nama: '', nis: '', nisn: '', jenis_kelamin: 'L', id_kelas_tahun: '' });
        fetchSiswa();
      } else {
        const text = await res.text();
        console.error("Server error response:", text);
        try {
          const err = JSON.parse(text);
          showAlert('Error: ' + err.error);
        } catch (e) {
          showAlert('Error: Server returned an invalid response.');
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSiswa = async (s: Siswa) => {
    showConfirm('Apakah Anda yakin ingin menghapus data ini?', async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/siswa/${s.id_siswa}`, { 
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' }
        });
        if (res.ok) {
          await fetchSiswa();
          showAlert('Data berhasil dihapus');
        } else {
          const err = await res.json();
          showAlert('Gagal menghapus siswa: ' + (err.error || 'Unknown error'));
        }
      } catch (err) {
        showAlert('Terjadi kesalahan koneksi saat menghapus siswa.');
      } finally {
        setLoading(false);
      }
    });
  };

  const handleKelasSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingKelas) {
        const res = await fetch(`/api/kelas-tahun/${editingKelas.id_kelas_tahun}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ wali_kelas: kelasFormData.wali_kelas })
        });
        if (res.ok) {
          setShowAddKelasModal(false);
          setEditingKelas(null);
          setKelasFormData({ id_kelas_master: '', wali_kelas: '', nama_kelas_baru: '' });
          fetchKelas();
        }
      } else {
        let masterId = kelasFormData.id_kelas_master;
        if (kelasFormData.nama_kelas_baru) {
          const resMaster = await fetch('/api/kelas-master', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nama_kelas: kelasFormData.nama_kelas_baru })
          });
          const masterData = await resMaster.json();
          masterId = masterData.id_kelas_master;
        }

        const res = await fetch('/api/kelas-tahun', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id_kelas_master: masterId,
            id_tahun: activeYear?.id_tahun,
            wali_kelas: kelasFormData.wali_kelas
          })
        });

        if (res.ok) {
          setShowAddKelasModal(false);
          setKelasFormData({ id_kelas_master: '', wali_kelas: '', nama_kelas_baru: '' });
          fetchKelas();
          fetchKelasMaster();
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex gap-4 border-b border-stone-200">
        <button 
          onClick={() => setSubTab('siswa')}
          className={`px-4 py-2 text-sm font-bold transition-all ${subTab === 'siswa' ? 'border-b-2 border-emerald-600 text-emerald-600' : 'text-stone-400'}`}
        >
          Daftar Siswa
        </button>
        <button 
          onClick={() => setSubTab('kelas')}
          className={`px-4 py-2 text-sm font-bold transition-all ${subTab === 'kelas' ? 'border-b-2 border-emerald-600 text-emerald-600' : 'text-stone-400'}`}
        >
          Manajemen Kelas
        </button>
        <button 
          onClick={() => setSubTab('master')}
          className={`px-4 py-2 text-sm font-bold transition-all ${subTab === 'master' ? 'border-b-2 border-emerald-600 text-emerald-600' : 'text-stone-400'}`}
        >
          Data Master Kelas
        </button>
      </div>

      {subTab === 'siswa' ? (
        <>
          <div className="flex flex-wrap justify-between items-center gap-4">
            <h3 className="font-bold text-stone-900">Data Master Siswa</h3>
            <div className="flex items-center gap-4 flex-wrap">
              <input 
                type="text"
                placeholder="Cari nama, NIS, NISN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 text-sm min-w-[200px]"
              />
              <select 
                value={statusFilter} 
                onChange={e => setStatusFilter(e.target.value as 'Aktif' | 'Lulus' | 'Perbaikan')}
                className="px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
              >
                <option value="Aktif">Status: Aktif</option>
                <option value="Lulus">Status: Lulus (Alumni)</option>
                <option value="Perbaikan">Status: Perbaikan</option>
              </select>
              <select 
                value={selectedKelasFilter} 
                onChange={e => setSelectedKelasFilter(e.target.value)}
                className="px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 text-sm"
              >
                <option value="">Semua Siswa (Gabungan)</option>
                {kelas.map(k => (
                  <option key={k.id_kelas_tahun} value={k.id_kelas_tahun}>Kelas {k.nama_kelas}</option>
                ))}
              </select>
              <button 
                onClick={() => setShowAddSiswaModal(true)}
                className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 hover:bg-emerald-700 transition-colors"
              >
                <UserPlus className="w-4 h-4" /> Tambah Siswa Baru
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left min-w-[800px]">
              <thead className="bg-stone-50 border-b border-stone-200">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">NIS / NISN</th>
                  <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Nama</th>
                  <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Kelas</th>
                  <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">L/P</th>
                  <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {siswa.filter(s => {
                  const matchesSearch = s.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                        s.nis.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                        (s.nisn && s.nisn.toLowerCase().includes(searchQuery.toLowerCase()));
                  const matchesKelas = selectedKelasFilter ? s.id_kelas_tahun === Number(selectedKelasFilter) : true;
                  return matchesSearch && matchesKelas;
                }).map(s => (
                  <tr key={s.id_siswa} className="hover:bg-stone-50/50 transition-colors">
                    <td className="px-6 py-4 text-sm font-mono text-stone-500">
                      <div>{s.nis}</div>
                      <div className="text-[10px] text-stone-400">{s.nisn || '-'}</div>
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-stone-800">{s.nama}</td>
                    <td className="px-6 py-4 text-sm text-stone-600">{s.nama_kelas || 'Tanpa Kelas'}</td>
                    <td className="px-6 py-4 text-sm text-stone-600">{s.jenis_kelamin}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${s.status === 'Lulus' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {s.status || 'Aktif'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => {
                            setEditingSiswa(s);
                            setSiswaFormData({
                              nama: s.nama,
                              nis: s.nis,
                              nisn: s.nisn || '',
                              jenis_kelamin: s.jenis_kelamin as any,
                              id_kelas_tahun: s.id_kelas_tahun?.toString() || ''
                            });
                            setShowAddSiswaModal(true);
                          }}
                          className="text-emerald-600 hover:text-emerald-800 text-xs font-bold"
                        >
                          Edit
                        </button>
                        <button 
                          onClick={() => handleDeleteSiswa(s)}
                          className="p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-full transition-colors"
                          title="Hapus"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {siswa.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-stone-400 italic">Belum ada data siswa di kelas ini.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : subTab === 'kelas' ? (
        <>
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-stone-900">Manajemen Kelas Tahun Ajaran Aktif</h3>
            <button 
              onClick={() => { setEditingKelas(null); setKelasFormData({ id_kelas_master: '', wali_kelas: '', nama_kelas_baru: '' }); setShowAddKelasModal(true); }}
              className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 hover:bg-emerald-700 transition-colors"
            >
              <Plus className="w-4 h-4" /> Tambah Kelas & Wali
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left min-w-[600px]">
              <thead className="bg-stone-50 border-b border-stone-200">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Nama Kelas</th>
                  <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Wali Kelas</th>
                  <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {kelas.map(k => (
                  <tr key={k.id_kelas_tahun} className="hover:bg-stone-50/50 transition-colors">
                    <td className="px-6 py-4 text-sm font-semibold text-stone-800">{k.nama_kelas}</td>
                    <td className="px-6 py-4 text-sm text-stone-600">{k.nama_wali_kelas}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => {
                            setEditingKelas(k);
                            setKelasFormData({ id_kelas_master: '', wali_kelas: '', nama_kelas_baru: '' });
                            setShowAddKelasModal(true);
                          }}
                          className="text-emerald-600 text-xs font-bold hover:underline"
                        >
                          Edit Wali
                        </button>
                        <button 
                          onClick={() => {
                            showConfirm('Apakah Anda yakin ingin menghapus data ini?', async () => {
                              try {
                                const res = await fetch(`/api/kelas-tahun/${k.id_kelas_tahun}`, { method: 'DELETE' });
                                if (res.ok) {
                                  fetchKelas();
                                  showAlert('Data berhasil dihapus');
                                } else {
                                  const err = await res.json();
                                  showAlert('Gagal menghapus: ' + err.error);
                                }
                              } catch (err) {
                                showAlert('Terjadi kesalahan saat menghapus.');
                              }
                            });
                          }}
                          className="p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-full transition-colors"
                          title="Hapus"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-stone-900">Data Master Kelas (Template)</h3>
            <button 
              onClick={() => { setEditingKelas(null); setKelasFormData({ id_kelas_master: '', wali_kelas: '', nama_kelas_baru: '' }); setShowAddKelasModal(true); }}
              className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 hover:bg-emerald-700 transition-colors"
            >
              <Plus className="w-4 h-4" /> Tambah Master Kelas
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left min-w-[400px]">
              <thead className="bg-stone-50 border-b border-stone-200">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Nama Kelas</th>
                  <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {kelasMaster.map(km => (
                  <tr key={km.id_kelas_master} className="hover:bg-stone-50/50 transition-colors">
                    <td className="px-6 py-4 text-sm font-semibold text-stone-800">{km.nama_kelas}</td>
                    <td className="px-6 py-4">
                      <button 
                        onClick={() => {
                          showConfirm('Apakah Anda yakin ingin menghapus data ini?', async () => {
                            try {
                              const res = await fetch(`/api/kelas-master/${km.id_kelas_master}`, { method: 'DELETE' });
                              if (res.ok) {
                                fetchKelasMaster();
                                showAlert('Data berhasil dihapus');
                              } else {
                                const err = await res.json();
                                showAlert('Gagal menghapus: ' + err.error);
                              }
                            } catch (err) {
                              showAlert('Terjadi kesalahan saat menghapus.');
                            }
                          });
                        }}
                        className="p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-full transition-colors"
                        title="Hapus"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Add Siswa Modal */}
      {showAddSiswaModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 border border-stone-200">
            <h3 className="text-xl font-bold text-stone-900 mb-6">{editingSiswa ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}</h3>
            <form onSubmit={handleAddSiswa} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Nama Lengkap</label>
                <input type="text" required value={siswaFormData.nama} onChange={e => setSiswaFormData({...siswaFormData, nama: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Contoh: Ahmad Fauzi" />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">NIS</label>
                <input type="text" required value={siswaFormData.nis} onChange={e => setSiswaFormData({...siswaFormData, nis: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Nomor Induk Siswa" />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">NISN</label>
                <input type="text" value={siswaFormData.nisn} onChange={e => setSiswaFormData({...siswaFormData, nisn: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Nomor Induk Siswa Nasional" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Jenis Kelamin</label>
                  <select value={siswaFormData.jenis_kelamin} onChange={e => setSiswaFormData({...siswaFormData, jenis_kelamin: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500">
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Pilih Kelas</label>
                  <select value={siswaFormData.id_kelas_tahun} onChange={e => setSiswaFormData({...siswaFormData, id_kelas_tahun: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500">
                    <option value="">- Tanpa Kelas -</option>
                    {kelas.map(k => (
                      <option key={k.id_kelas_tahun} value={k.id_kelas_tahun}>{k.nama_kelas}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => { setShowAddSiswaModal(false); setEditingSiswa(null); setSiswaFormData({ nama: '', nis: '', nisn: '', jenis_kelamin: 'L', id_kelas_tahun: '' }); }} className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 font-semibold hover:bg-stone-50 transition-colors">Batal</button>
                <button type="submit" disabled={loading} className="flex-1 bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50">{loading ? 'Menyimpan...' : (editingSiswa ? 'Update' : 'Simpan')}</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Add/Edit Kelas Modal */}
      {showAddKelasModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 border border-stone-200">
            <h3 className="text-xl font-bold text-stone-900 mb-6">{editingKelas ? 'Edit Wali Kelas' : 'Tambah Kelas & Wali'}</h3>
            <form onSubmit={handleKelasSubmit} className="space-y-4">
              {!editingKelas && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Pilih Master Kelas</label>
                    <select 
                      value={kelasFormData.id_kelas_master} 
                      onChange={e => setKelasFormData({...kelasFormData, id_kelas_master: e.target.value})}
                      className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">- Pilih Master Kelas -</option>
                      {kelasMaster.map(km => (
                        <option key={km.id_kelas_master} value={km.id_kelas_master}>{km.nama_kelas}</option>
                      ))}
                    </select>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-0 flex items-center" aria-hidden="true">
                      <div className="w-full border-t border-stone-200"></div>
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-white px-2 text-stone-400 font-bold">Atau Buat Baru</span>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Nama Kelas Baru</label>
                    <input 
                      type="text" 
                      value={kelasFormData.nama_kelas_baru} 
                      onChange={e => setKelasFormData({...kelasFormData, nama_kelas_baru: e.target.value})}
                      className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                      placeholder="Contoh: 7A, 8B"
                    />
                  </div>
                </>
              )}
              {editingKelas && (
                <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 mb-4">
                  <p className="text-xs font-bold text-stone-400 uppercase mb-1">Kelas</p>
                  <p className="font-bold text-stone-800">{editingKelas.nama_kelas}</p>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Pilih Wali Kelas</label>
                <select 
                  required
                  value={kelasFormData.wali_kelas} 
                  onChange={e => setKelasFormData({...kelasFormData, wali_kelas: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">- Pilih Guru -</option>
                  {teachers.map(t => (
                    <option key={t.id_user} value={t.id_user}>{t.nama}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowAddKelasModal(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 font-semibold hover:bg-stone-50 transition-colors">Batal</button>
                <button type="submit" disabled={loading} className="flex-1 bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50">{loading ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function PromotionView({ activeYear, showAlert, showConfirm }: { activeYear: TahunAjaran | null, showAlert: (msg: string) => void, showConfirm: (msg: string, onConfirm: () => void) => void }) {
  const [years, setYears] = useState<TahunAjaran[]>([]);
  const [sourceYear, setSourceYear] = useState<string>('');
  const [targetYear, setTargetYear] = useState<string>('');
  const [sourceKelas, setSourceKelas] = useState<Kelas[]>([]);
  const [targetKelas, setTargetKelas] = useState<Kelas[]>([]);
  const [selectedSourceKelas, setSelectedSourceKelas] = useState<string>('');
  const [selectedTargetKelas, setSelectedTargetKelas] = useState<string>('');
  const [students, setStudents] = useState<Siswa[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchYears();
  }, []);

  useEffect(() => {
    if (sourceYear) fetchSourceKelas();
  }, [sourceYear]);

  useEffect(() => {
    if (targetYear) fetchTargetKelas();
  }, [targetYear]);

  useEffect(() => {
    if (selectedSourceKelas) fetchStudents();
  }, [selectedSourceKelas]);

  const fetchYears = async () => {
    const res = await fetch('/api/tahun-ajaran');
    const data = await res.json();
    setYears(data);
  };

  const fetchSourceKelas = async () => {
    const res = await fetch(`/api/kelas?yearId=${sourceYear}`);
    const data = await res.json();
    setSourceKelas(data);
  };

  const fetchTargetKelas = async () => {
    const res = await fetch(`/api/kelas?yearId=${targetYear}`);
    const data = await res.json();
    setTargetKelas(data);
  };

  const fetchStudents = async () => {
    const res = await fetch(`/api/siswa?id_kelas_tahun=${selectedSourceKelas}`);
    const data = await res.json();
    setStudents(data.filter((s: any) => s.status === 'Aktif' || s.status === 'Perbaikan'));
    setSelectedStudents([]);
  };

  const handleLulus = async () => {
    if (selectedStudents.length === 0) {
      showAlert('Pilih siswa yang akan diluluskan!');
      return;
    }

    showConfirm(`Luluskan ${selectedStudents.length} siswa terpilih? Data mereka akan diarsipkan sebagai Alumni.`, async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/lulus', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentIds: selectedStudents
          })
        });
        if (res.ok) {
          showAlert('Siswa berhasil diluluskan dan diarsipkan!');
          fetchStudents();
        } else {
          const err = await res.json();
          showAlert('Error: ' + err.error);
        }
      } catch (err) {
        console.error(err);
        showAlert('Terjadi kesalahan saat memproses kelulusan.');
      } finally {
        setLoading(false);
      }
    });
  };

  const handlePromote = async () => {
    if (selectedStudents.length === 0 || !selectedTargetKelas) {
      showAlert('Pilih siswa dan kelas tujuan!');
      return;
    }

    showConfirm(`Promosikan ${selectedStudents.length} siswa ke kelas tujuan?`, async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/promote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentIds: selectedStudents,
            targetKelasTahunId: selectedTargetKelas
          })
        });
        if (res.ok) {
          showAlert('Siswa berhasil dipromosikan!');
          fetchStudents();
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    });
  };

  const toggleStudent = (id: number) => {
    setSelectedStudents(prev => 
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="bg-white p-8 rounded-2xl border border-stone-200 shadow-sm">
        <h3 className="text-xl font-bold text-stone-900 mb-6 flex items-center gap-2">
          <ArrowUpCircle className="w-5 h-5 text-emerald-600" />
          Kenaikan Kelas / Promosi Siswa
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Source Selection */}
          <div className="space-y-4 p-6 bg-stone-50 rounded-2xl border border-stone-100">
            <h4 className="font-bold text-stone-700 text-sm uppercase tracking-wider">Dari (Sumber)</h4>
            <div>
              <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tahun Ajaran</label>
              <select 
                value={sourceYear} 
                onChange={e => setSourceYear(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">- Pilih Tahun -</option>
                {years.map(y => (
                  <option key={y.id_tahun} value={y.id_tahun}>{y.tahun_ajaran} ({y.semester})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Pilih Kelas</label>
              <select 
                disabled={!sourceYear}
                value={selectedSourceKelas} 
                onChange={e => setSelectedSourceKelas(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
              >
                <option value="">- Pilih Kelas -</option>
                {sourceKelas.map(k => (
                  <option key={k.id_kelas_tahun} value={k.id_kelas_tahun}>{k.nama_kelas}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Target Selection */}
          <div className="space-y-4 p-6 bg-emerald-50/30 rounded-2xl border border-emerald-100">
            <h4 className="font-bold text-emerald-700 text-sm uppercase tracking-wider">Ke (Tujuan)</h4>
            <div>
              <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tahun Ajaran</label>
              <select 
                value={targetYear} 
                onChange={e => setTargetYear(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">- Pilih Tahun -</option>
                {years.map(y => (
                  <option key={y.id_tahun} value={y.id_tahun}>{y.tahun_ajaran} ({y.semester})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Pilih Kelas</label>
              <select 
                disabled={!targetYear}
                value={selectedTargetKelas} 
                onChange={e => setSelectedTargetKelas(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
              >
                <option value="">- Pilih Kelas -</option>
                {targetKelas.map(k => (
                  <option key={k.id_kelas_tahun} value={k.id_kelas_tahun}>{k.nama_kelas}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {selectedSourceKelas && (
          <div className="mt-8 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-bold text-stone-900">Pilih Siswa ({selectedStudents.length} terpilih)</h4>
              <div className="flex gap-2">
                <button 
                  onClick={() => setSelectedStudents(students.map(s => s.id_siswa))}
                  className="text-xs font-bold text-emerald-600 hover:underline"
                >
                  Pilih Semua
                </button>
                <button 
                  onClick={() => setSelectedStudents([])}
                  className="text-xs font-bold text-stone-400 hover:underline"
                >
                  Batal Semua
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-h-96 overflow-y-auto p-2 border border-stone-100 rounded-2xl">
              {students.map(s => (
                <div 
                  key={s.id_siswa}
                  onClick={() => toggleStudent(s.id_siswa)}
                  className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${
                    selectedStudents.includes(s.id_siswa) 
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-100' 
                      : 'bg-white border-stone-200 text-stone-600 hover:border-emerald-300'
                  }`}
                >
                  <div className={`w-4 h-4 rounded border flex items-center justify-center ${
                    selectedStudents.includes(s.id_siswa) ? 'bg-white border-white' : 'border-stone-300'
                  }`}>
                    {selectedStudents.includes(s.id_siswa) && <div className="w-2 h-2 bg-emerald-600 rounded-sm" />}
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-sm font-bold truncate">{s.nama}</p>
                    <p className={`text-[10px] ${selectedStudents.includes(s.id_siswa) ? 'text-emerald-100' : 'text-stone-400'}`}>NIS: {s.nis}</p>
                  </div>
                </div>
              ))}
            </div>
            
            <div className="pt-6 border-t border-stone-100 flex justify-end gap-4">
              <button 
                onClick={handleLulus}
                disabled={loading}
                className="bg-amber-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-amber-700 transition-all shadow-lg shadow-amber-100 disabled:opacity-50 disabled:shadow-none flex items-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" />
                {loading ? 'Memproses...' : 'Luluskan Siswa (Arsip)'}
              </button>
              <button 
                onClick={handlePromote}
                disabled={loading}
                className="bg-emerald-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 disabled:opacity-50 disabled:shadow-none flex items-center gap-2"
              >
                <ArrowUpCircle className="w-5 h-5" />
                {loading ? 'Memproses...' : 'Proses Kenaikan Kelas'}
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function UsersManagementView({ showAlert, showConfirm }: { showAlert: (msg: string) => void, showConfirm: (msg: string, onConfirm: () => void) => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const [mapels, setMapels] = useState<any[]>([]);
  const [kelas, setKelas] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    nama: '',
    email: '',
    role: 'guru_kelas' as any,
    nip: '',
    mapel: '',
    kelas: ''
  });

  useEffect(() => {
    fetchUsers();
    fetch('/api/mapel').then(res => res.json()).then(setMapels);
    fetch('/api/kelas-master').then(res => res.json()).then(setKelas);
  }, []);

  const fetchUsers = async () => {
    const res = await fetch('/api/users');
    const data = await res.json();
    setUsers(data);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const url = editingUser ? `/api/users/${editingUser.id_user}` : '/api/users';
      const method = editingUser ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        setShowModal(false);
        setEditingUser(null);
        setFormData({ nama: '', email: '', role: 'guru_kelas', nip: '', mapel: '', kelas: '' });
        fetchUsers();
      } else {
        const text = await res.text();
        console.error("Server error response:", text);
        try {
          const err = JSON.parse(text);
          showAlert('Error: ' + err.error);
        } catch (e) {
          showAlert('Error: Server returned an invalid response.');
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (u: User) => {
    showConfirm('Apakah Anda yakin ingin menghapus data ini?', async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/users/${u.id_user}`, { 
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' }
        });
        if (res.ok) {
          await fetchUsers();
          showAlert('Data berhasil dihapus');
        } else {
          const err = await res.json();
          showAlert('Gagal menghapus: ' + (err.error || 'Unknown error'));
        }
      } catch (err) {
        showAlert('Terjadi kesalahan koneksi saat menghapus.');
      } finally {
        setLoading(false);
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="font-bold text-stone-900">Manajemen Guru & Staff</h3>
        <button 
          onClick={() => { setEditingUser(null); setFormData({ nama: '', email: '', role: 'guru_kelas', nip: '', mapel: '', kelas: '' }); setShowModal(true); }}
          className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 hover:bg-emerald-700 transition-colors"
        >
          <UserPlus className="w-4 h-4" /> Tambah Guru/Staff
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[800px]">
            <thead className="bg-stone-50 border-b border-stone-200">
              <tr>
                <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Nama</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Email</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Role</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">NIP</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Status</th>
                <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {users.map(u => (
                <tr key={u.id_user} className="hover:bg-stone-50/50 transition-colors">
                  <td className="px-6 py-4 text-sm font-semibold text-stone-800">{u.nama}</td>
                  <td className="px-6 py-4 text-sm text-stone-600">{u.email}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1 items-start">
                      <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${
                        u.role === 'admin' ? 'bg-purple-100 text-purple-700' : 
                        u.role === 'kepala_sekolah' ? 'bg-blue-100 text-blue-700' : 
                        'bg-emerald-100 text-emerald-700'
                      }`}>
                        {u.role.replace('_', ' ')}
                      </span>
                      {u.role === 'guru_mapel' && u.mapel && (
                        <span className="text-[10px] text-stone-500 font-medium bg-stone-100 px-2 py-0.5 rounded-full">{u.mapel}</span>
                      )}
                      {u.role === 'guru_kelas' && u.kelas && (
                        <span className="text-[10px] text-stone-500 font-medium bg-stone-100 px-2 py-0.5 rounded-full">Kelas {u.kelas}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm font-mono text-stone-500">{u.nip || '-'}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-700">Aktif</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <button 
                        onClick={() => {
                          setEditingUser(u);
                          setFormData({ nama: u.nama, email: u.email, role: u.role, nip: u.nip || '', mapel: u.mapel || '', kelas: u.kelas || '' });
                          setShowModal(true);
                        }}
                        className="text-emerald-600 hover:text-emerald-800 transition-colors"
                      >
                        Edit
                      </button>
                      <button 
                        onClick={() => handleDelete(u)}
                        className="p-2 text-red-600 hover:text-red-800 hover:bg-red-50 rounded-full transition-colors"
                        title="Hapus"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 border border-stone-200">
            <h3 className="text-xl font-bold text-stone-900 mb-6">{editingUser ? 'Edit' : 'Tambah'} Guru/Staff</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Nama Lengkap</label>
                <input type="text" required value={formData.nama} onChange={e => setFormData({...formData, nama: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Nama Guru" />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Email (Untuk Login)</label>
                <input type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" placeholder="guru@school.id" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Role</label>
                  <select value={formData.role} onChange={e => setFormData({...formData, role: e.target.value as any})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500">
                    <option value="guru_kelas">Wali Kelas</option>
                    <option value="guru_mapel">Guru Mapel</option>
                    <option value="kepala_sekolah">Kepala Sekolah</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">NIP</label>
                  <input type="text" value={formData.nip} onChange={e => setFormData({...formData, nip: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" placeholder="NIP" />
                </div>
              </div>
              {formData.role === 'guru_mapel' && (
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Mata Pelajaran</label>
                  <select value={formData.mapel} onChange={e => setFormData({...formData, mapel: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500">
                    <option value="">- Pilih Mata Pelajaran -</option>
                    {mapels.map(m => (
                      <option key={m.id} value={m.nama_mapel}>{m.nama_mapel}</option>
                    ))}
                  </select>
                </div>
              )}
              {formData.role === 'guru_kelas' && (
                <div>
                  <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Kelas yang Diampu</label>
                  <select value={formData.kelas} onChange={e => setFormData({...formData, kelas: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500">
                    <option value="">- Pilih Kelas -</option>
                    {kelas.map(k => (
                      <option key={k.id_kelas_master} value={k.nama_kelas}>{k.nama_kelas}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 font-semibold hover:bg-stone-50 transition-colors">Batal</button>
                <button type="submit" disabled={loading} className="flex-1 bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50">{loading ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function MapelView({ showAlert, showConfirm, kategoriFilter = 'Wajib' }: { showAlert: (msg: string) => void, showConfirm: (msg: string, onConfirm: () => void) => void, kategoriFilter?: string }) {
  const [mapels, setMapels] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ id: 0, kode_mapel: '', nama_mapel: '', kategori: kategoriFilter, fase: 'Semua' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchMapels();
  }, [kategoriFilter]);

  const fetchMapels = () => {
    fetch('/api/mapel').then(res => res.json()).then(data => {
      setMapels(Array.isArray(data) ? data.filter((m: any) => (m.kategori || 'Wajib') === kategoriFilter) : []);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (formData.id) {
        await fetch(`/api/mapel/${formData.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        showAlert('Mata pelajaran berhasil diupdate!');
      } else {
        const res = await fetch('/api/mapel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        if (!res.ok) {
          const text = await res.text();
          console.error("Server error response for mapel:", text);
          throw new Error('Gagal menyimpan mata pelajaran');
        }
        showAlert('Mata pelajaran berhasil ditambahkan!');
      }
      setShowModal(false);
      setFormData({ id: null, nama_mapel: '', fase: 'Semua' });
      fetchMapels();
    } catch (err) {
      console.error(err);
      showAlert('Gagal menyimpan mata pelajaran.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (id: number) => {
    showConfirm('Apakah Anda yakin ingin menghapus mata pelajaran ini?', async () => {
      try {
        await fetch(`/api/mapel/${id}`, { method: 'DELETE' });
        showAlert('Mata pelajaran berhasil dihapus!');
        fetchMapels();
      } catch (err) {
        console.error(err);
        showAlert('Gagal menghapus mata pelajaran.');
      }
    });
  };

  const openModal = (m?: any) => {
    if (m) {
      setFormData({ id: m.id, kode_mapel: m.kode_mapel, nama_mapel: m.nama_mapel, kategori: m.kategori || kategoriFilter, fase: m.fase || 'Semua' });
    } else {
      setFormData({ id: 0, kode_mapel: '', nama_mapel: '', kategori: kategoriFilter, fase: 'Semua' });
    }
    setShowModal(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-stone-800">Manajemen Mata Pelajaran {kategoriFilter === 'Pilihan' ? 'Pilihan' : 'Wajib'}</h2>
        <button onClick={() => openModal()} className="bg-emerald-600 text-white px-4 py-2 rounded-xl font-semibold hover:bg-emerald-700 transition-colors flex items-center gap-2">
          <Plus className="w-4 h-4" /> Tambah Mapel
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left min-w-[600px]">
          <thead className="bg-stone-50 border-b border-stone-200">
            <tr>
              <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Kode</th>
              <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Nama Mata Pelajaran</th>
              <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Kategori</th>
              <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase">Fase</th>
              <th className="px-6 py-4 text-xs font-bold text-stone-400 uppercase text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {mapels.length === 0 ? (
              <tr><td colSpan={5} className="px-6 py-8 text-center text-stone-500">Belum ada mata pelajaran {kategoriFilter.toLowerCase()}</td></tr>
            ) : mapels.map(m => (
              <tr key={m.id} className="hover:bg-stone-50/50 transition-colors">
                <td className="px-6 py-4 text-sm font-mono text-stone-500">{m.kode_mapel}</td>
                <td className="px-6 py-4 text-sm font-semibold text-stone-800">{m.nama_mapel}</td>
                <td className="px-6 py-4 text-sm text-stone-600">{m.kategori || 'Wajib'}</td>
                <td className="px-6 py-4 text-sm text-stone-600">{m.fase || 'Semua'}</td>
                <td className="px-6 py-4 text-right">
                  <button onClick={() => openModal(m)} className="text-stone-400 hover:text-emerald-600 p-2 transition-colors"><Edit2 className="w-4 h-4" /></button>
                  <button onClick={() => handleDelete(m.id)} className="text-stone-400 hover:text-red-600 p-2 transition-colors"><Trash2 className="w-4 h-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-stone-100 flex justify-between items-center">
              <h3 className="text-lg font-bold text-stone-800">{formData.id ? 'Edit Mapel' : 'Tambah Mapel'}</h3>
              <button onClick={() => setShowModal(false)} className="text-stone-400 hover:text-stone-600"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Kode Mapel</label>
                <input type="text" required value={formData.kode_mapel} onChange={e => setFormData({ ...formData, kode_mapel: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Nama Mapel</label>
                <input type="text" required value={formData.nama_mapel} onChange={e => setFormData({ ...formData, nama_mapel: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Kategori</label>
                <select value={formData.kategori} onChange={e => setFormData({ ...formData, kategori: e.target.value })} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
                  <option value="Wajib">Wajib</option>
                  <option value="Pilihan">Pilihan</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Fase</label>
                <div className="flex flex-wrap gap-3">
                  {['Semua', 'A', 'B', 'C'].map(f => {
                    const isChecked = formData.fase === 'Semua' ? f === 'Semua' : formData.fase.split(',').map((x: string) => x.trim()).includes(f);
                    return (
                      <label key={f} className="flex items-center gap-2 cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={isChecked}
                          onChange={(e) => {
                            if (f === 'Semua') {
                              setFormData({ ...formData, fase: e.target.checked ? 'Semua' : '' });
                            } else {
                              let currentFases = formData.fase === 'Semua' ? [] : formData.fase.split(',').map((x: string) => x.trim()).filter(Boolean);
                              if (e.target.checked) {
                                currentFases.push(f);
                              } else {
                                currentFases = currentFases.filter((x: string) => x !== f);
                              }
                              setFormData({ ...formData, fase: currentFases.length > 0 ? currentFases.join(',') : '' });
                            }
                          }}
                          className="w-4 h-4 text-emerald-600 rounded border-stone-300 focus:ring-emerald-500"
                        />
                        <span className="text-sm text-stone-700">{f === 'Semua' ? 'Semua Fase' : `Fase ${f}`}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 font-semibold hover:bg-stone-50 transition-colors">Batal</button>
                <button type="submit" disabled={loading} className="flex-1 bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50">{loading ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function SettingsView({ showAlert, showConfirm }: { showAlert: (msg: string) => void, showConfirm: (msg: string, onConfirm: () => void) => void }) {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    const res = await fetch('/api/settings');
    const data = await res.json();
    setSettings(data);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
      showAlert('Pengaturan berhasil disimpan!');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white p-8 rounded-2xl border border-stone-200 shadow-sm">
        <h3 className="text-xl font-bold text-stone-900 mb-6 flex items-center gap-2">
          <Settings className="w-5 h-5 text-emerald-600" />
          Pengaturan Sekolah
        </h3>
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Nama Sekolah</label>
              <input 
                type="text" 
                value={settings.nama_sekolah || ''} 
                onChange={e => setSettings({...settings, nama_sekolah: e.target.value})}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Contoh: SDN Ciracas 01"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Alamat Sekolah</label>
              <input 
                type="text" 
                value={settings.alamat_sekolah || ''} 
                onChange={e => setSettings({...settings, alamat_sekolah: e.target.value})}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Jl. Pendidikan No. 123"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-stone-400 uppercase mb-2">URL Logo Sekolah (Kop)</label>
              <input 
                type="text" 
                value={settings.logo_url || ''} 
                onChange={e => setSettings({...settings, logo_url: e.target.value})}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="https://example.com/logo.png"
              />
              <p className="text-[10px] text-stone-400 mt-1 italic">Gunakan URL gambar publik untuk logo pada kop surat.</p>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Daftar Ekstrakurikuler</label>
              <input 
                type="text" 
                value={settings.ekskul_list || ''} 
                onChange={e => setSettings({...settings, ekskul_list: e.target.value})}
                className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                placeholder="Hadro, Marawis, PMR, Pramuka"
              />
              <p className="text-[10px] text-stone-400 mt-1 italic">Pisahkan dengan koma. Contoh: Hadro, Marawis, PMR</p>
            </div>
          </div>
          <button 
            type="submit" 
            disabled={loading}
            className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50"
          >
            {loading ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </form>
      </div>
    </div>
  );
}

function InputNilaiView({ activeYear, showAlert, user }: { activeYear: TahunAjaran | null, showAlert: (msg: string) => void, user: User }) {
  const [years, setYears] = useState<TahunAjaran[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<number | null>(null);
  const [mapels, setMapels] = useState<any[]>([]);
  const [selectedMapel, setSelectedMapel] = useState<number | null>(null);
  const [students, setStudents] = useState<Siswa[]>([]);
  const [nilai, setNilai] = useState<Record<string, number>>({});
  const [capaian, setCapaian] = useState<Record<string, string>>({});
  const [capaianList, setCapaianList] = useState<any[]>([]);
  const [showCapaianModal, setShowCapaianModal] = useState(false);
  const [newCapaian, setNewCapaian] = useState('');
  const [kkmData, setKkmData] = useState<any[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [showBulkCapaianModal, setShowBulkCapaianModal] = useState(false);
  const [bulkCapaian, setBulkCapaian] = useState('');

  useEffect(() => {
    if (selectedKelas) {
      fetch(`/api/kkm?kelas_tahun_id=${selectedKelas}`)
        .then(res => res.json())
        .then(data => setKkmData(Array.isArray(data) ? data : []))
        .catch(() => setKkmData([]));
    } else {
      setKkmData([]);
    }
  }, [selectedKelas]);

  const handleAddCapaian = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMapel || !newCapaian.trim()) return;
    try {
      await fetch('/api/capaian-kompetensi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mapel_id: selectedMapel, deskripsi: newCapaian })
      });
      setNewCapaian('');
      fetchCapaianList();
    } catch (err) {
      console.error(err);
      showAlert('Gagal menambahkan capaian kompetensi');
    }
  };

  const handleDeleteCapaian = async (id: number) => {
    try {
      await fetch(`/api/capaian-kompetensi/${id}`, { method: 'DELETE' });
      fetchCapaianList();
    } catch (err) {
      console.error(err);
      showAlert('Gagal menghapus capaian kompetensi');
    }
  };
  const [loading, setLoading] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);

  useEffect(() => {
    const loadInitial = async () => {
      setLoadingInitial(true);
      try {
        const [resYears, resMapels] = await Promise.all([
          fetch('/api/tahun-ajaran'),
          fetch('/api/mapel')
        ]);
        
        const dataYears = await resYears.json();
        let filteredYears = Array.isArray(dataYears) ? dataYears : [];
        if (user.role === 'guru_kelas' && activeYear) {
          filteredYears = filteredYears.filter((y: any) => y.tahun_ajaran === activeYear.tahun_ajaran);
        }
        setYears(filteredYears);
        if (activeYear) setSelectedYear(activeYear.id_tahun);

        const dataMapels = await resMapels.json();
        setMapels(dataMapels);
        if (dataMapels.length > 0) {
          if (user.role === 'guru_mapel' && user.mapel) {
            const m = dataMapels.find((x: any) => x.nama_mapel === user.mapel);
            if (m) setSelectedMapel(m.id);
          } else {
            setSelectedMapel(dataMapels[0].id);
          }
        }
      } catch (err) {
        console.error(err);
      }
      setLoadingInitial(false);
    };
    loadInitial();
  }, [activeYear, user]);

  useEffect(() => {
    if (selectedYear) {
      fetch(`/api/kelas?yearId=${selectedYear}`).then(res => res.json()).then(data => {
        const filtered = filterKelasByUser(data, user);
        setKelas(filtered);
        if (filtered.length > 0) {
          setSelectedKelas(filtered[0].id_kelas_tahun);
        }
      });
    }
  }, [selectedYear, user]);

  useEffect(() => {
    if (selectedKelas && selectedYear && selectedMapel) {
      fetchData();
      fetchCapaianList();
    }
  }, [selectedKelas, selectedYear, selectedMapel]);

  const fetchCapaianList = async () => {
    if (!selectedMapel) return;
    try {
      const res = await fetch(`/api/capaian-kompetensi?mapel_id=${selectedMapel}`);
      const data = await res.json();
      setCapaianList(data);
    } catch (err) {
      console.error('Failed to fetch capaian kompetensi', err);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const yearObj = years.find(y => y.id_tahun === selectedYear);
      if (!yearObj) return;

      const statusQuery = user.role !== 'admin' ? '&status=Aktif' : '';
      const [studentsRes, nilaiRes] = await Promise.all([
        fetch(`/api/siswa?id_kelas_tahun=${selectedKelas}${statusQuery}`),
        fetch(`/api/nilai?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`)
      ]);

      if (!studentsRes.ok) throw new Error(`studentsRes failed: ${await studentsRes.text()}`);
      if (!nilaiRes.ok) throw new Error(`nilaiRes failed: ${await nilaiRes.text()}`);

      const studentsData = await studentsRes.json();
      const nilaiData = await nilaiRes.json();
      
      setStudents(Array.isArray(studentsData) ? studentsData : []);
      
      const nilaiMap: Record<string, number> = {};
      const capaianMap: Record<string, string> = {};
      if (Array.isArray(nilaiData)) {
        nilaiData.forEach((n: any) => {
          if (n.mapel_id === selectedMapel) {
            nilaiMap[n.siswa_id] = n.nilai;
            capaianMap[n.siswa_id] = n.capaian_kompetensi || '';
          }
        });
      }
      setNilai(nilaiMap);
      setCapaian(capaianMap);

    } catch (err: any) {
      console.error(err);
      showAlert('Gagal memuat data siswa/nilai: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleNilaiChange = async (siswaId: number, value: string) => {
    // Logic to check if user can edit
    const selectedMapelObj = mapels.find(m => m.id === selectedMapel);
    const isMapelKhusus = selectedMapelObj?.kode_mapel === 'PA' || selectedMapelObj?.kode_mapel === 'PJOK';
    const isAllowedToEdit = (user.role === 'admin') || 
                            (user.role === 'guru_kelas' && !isMapelKhusus) || 
                            (user.role === 'guru_mapel' && user.mapel === selectedMapelObj?.nama_mapel);

    if (!isAllowedToEdit) {
      showAlert('Anda tidak memiliki akses untuk menginput nilai mata pelajaran ini.');
      return;
    }

    let numValue = parseInt(value);
    if (isNaN(numValue)) numValue = 0;
    if (numValue > 100) numValue = 100;
    if (numValue < 0) numValue = 0;

    setNilai(prev => ({ ...prev, [siswaId]: numValue }));

    const yearObj = years.find(y => y.id_tahun === selectedYear);
    if (!yearObj || !selectedMapel) return;

    try {
      await fetch('/api/nilai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siswa_id: siswaId,
          mapel_id: selectedMapel,
          semester: yearObj.semester,
          tahun_ajaran: yearObj.tahun_ajaran,
          nilai: numValue,
          capaian_kompetensi: capaian[siswaId] || ''
        })
      });
    } catch (err) {
      console.error(err);
      showAlert('Gagal menyimpan nilai.');
    }
  };

  const handleCapaianChange = async (siswaId: number, value: string) => {
    // Logic to check if user can edit
    const selectedMapelObj = mapels.find(m => m.id === selectedMapel);
    const isMapelKhusus = selectedMapelObj?.kode_mapel === 'PA' || selectedMapelObj?.kode_mapel === 'PJOK';
    const isAllowedToEdit = (user.role === 'admin') || 
                            (user.role === 'guru_kelas' && !isMapelKhusus) || 
                            (user.role === 'guru_mapel' && user.mapel === selectedMapelObj?.nama_mapel);

    if (!isAllowedToEdit) {
      showAlert('Anda tidak memiliki akses untuk menginput capaian kompetensi mata pelajaran ini.');
      return;
    }

    setCapaian(prev => ({ ...prev, [siswaId]: value }));

    const yearObj = years.find(y => y.id_tahun === selectedYear);
    if (!yearObj || !selectedMapel) return;

    try {
      await fetch('/api/nilai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siswa_id: siswaId,
          mapel_id: selectedMapel,
          semester: yearObj.semester,
          tahun_ajaran: yearObj.tahun_ajaran,
          nilai: nilai[siswaId] || 0,
          capaian_kompetensi: value
        })
      });
    } catch (err) {
      console.error(err);
      showAlert('Gagal menyimpan capaian kompetensi.');
    }
  };

  const toggleStudentSelection = (siswaId: string) => {
    setSelectedStudents(prev => 
      prev.includes(siswaId) 
        ? prev.filter(id => id !== siswaId)
        : [...prev, siswaId]
    );
  };

  const toggleAllStudents = () => {
    if (selectedStudents.length === students.length) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(students.map(s => s.id_siswa.toString()));
    }
  };

  const handleBulkCapaianSubmit = async () => {
    if (!bulkCapaian || selectedStudents.length === 0) return;
    
    const yearObj = years.find(y => y.id_tahun === selectedYear);
    if (!yearObj || !selectedMapel) return;

    setLoading(true);
    try {
      await Promise.all(selectedStudents.map(async (siswaIdStr) => {
        const siswaId = parseInt(siswaIdStr);
        setCapaian(prev => ({ ...prev, [siswaId]: bulkCapaian }));
        await fetch('/api/nilai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            siswa_id: siswaId,
            mapel_id: selectedMapel,
            semester: yearObj.semester,
            tahun_ajaran: yearObj.tahun_ajaran,
            nilai: nilai[siswaId] || 0,
            capaian_kompetensi: bulkCapaian
          })
        });
      }));
      showAlert('Capaian kompetensi berhasil diterapkan ke siswa terpilih.');
      setShowBulkCapaianModal(false);
      setSelectedStudents([]);
      setBulkCapaian('');
    } catch (err) {
      console.error(err);
      showAlert('Gagal menyimpan capaian kompetensi massal.');
    } finally {
      setLoading(false);
    }
  };

  const getNilaiColor = (n: number) => {
    const kkm = kkmData.find(k => k.mapel_id === selectedMapel)?.kkm_value || 75;
    if (n < kkm) return 'text-red-600 font-bold';
    return 'text-emerald-600 font-bold';
  };

  const selectedMapelObj = mapels.find(m => m.id === selectedMapel);
  const isMapelKhusus = selectedMapelObj?.kode_mapel === 'PA' || selectedMapelObj?.kode_mapel === 'PJOK';
  
  const isAllowedToEdit = 
    user.role === 'admin' || 
    (user.role === 'guru_kelas' && !isMapelKhusus) || 
    (user.role === 'guru_mapel' && user.mapel === selectedMapelObj?.nama_mapel);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {loadingInitial ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="text-stone-500 font-medium">Memuat data nilai...</p>
        </div>
      ) : kelas.length === 0 && user.role === 'guru_kelas' ? (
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
              <option key={y.id_tahun} value={y.id_tahun}>{y.tahun_ajaran} ({y.semester})</option>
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
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Mata Pelajaran</label>
          <select 
            value={selectedMapel || ''} 
            onChange={e => setSelectedMapel(Number(e.target.value))}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50"
            disabled={user.role === 'guru_mapel'}
          >
            {filterMapelsByKelas(mapels, kelas.find(k => k.id_kelas_tahun === selectedKelas)).map(m => (
              <option key={m.id} value={m.id}>{m.nama_mapel}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[1000px]">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200">
                <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200 w-12 text-center">
                  <input 
                    type="checkbox" 
                    checked={selectedStudents.length === students.length && students.length > 0}
                    onChange={toggleAllStudents}
                    className="rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200 w-16 text-center">No</th>
                <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200">Nama Siswa</th>
                <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200 w-32 text-center">NISN</th>
                <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200 w-32 text-center">NIS</th>
                <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200 text-center w-32">Nilai</th>
                <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase text-center">
                  <div className="flex items-center justify-center gap-2">
                    Capaian Kompetensi
                    {isAllowedToEdit && selectedMapel && (
                      <>
                        <button onClick={() => setShowCapaianModal(true)} className="text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1 rounded transition-colors" title="Kelola Capaian Kompetensi">
                          <Edit2 className="w-3 h-3" />
                        </button>
                        {selectedStudents.length > 0 && (
                          <button onClick={() => setShowBulkCapaianModal(true)} className="text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded text-[10px] uppercase tracking-wider font-bold transition-colors" title="Terapkan ke siswa terpilih">
                            Bulk Edit ({selectedStudents.length})
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-stone-500">Memuat data...</td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-stone-500">Tidak ada data siswa</td></tr>
              ) : (
                students.map((s, idx) => (
                  <tr key={s.id_siswa} className="hover:bg-stone-50 transition-colors">
                    <td className="px-4 py-3 border-r border-stone-200 text-center">
                      <input 
                        type="checkbox" 
                        checked={selectedStudents.includes(s.id_siswa.toString())}
                        onChange={() => toggleStudentSelection(s.id_siswa.toString())}
                        className="rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3 border-r border-stone-200 text-center">{idx + 1}</td>
                    <td className="px-4 py-3 border-r border-stone-200 font-medium">
                      {s.nama}
                      {s.status === 'Lulus' && <span className="ml-2 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold uppercase">Lulus</span>}
                    </td>
                    <td className="px-4 py-3 border-r border-stone-200 text-center">{s.nisn || '-'}</td>
                    <td className="px-4 py-3 border-r border-stone-200 text-center">{s.nis}</td>
                    <td className="px-4 py-3 border-r border-stone-200 text-center">
                      <input 
                        type="number" 
                        min="0" max="100"
                        value={nilai[s.id_siswa] || ''}
                        onChange={(e) => handleNilaiChange(s.id_siswa, e.target.value)}
                        disabled={!isAllowedToEdit}
                        className={`w-16 text-center bg-transparent outline-none ${getNilaiColor(nilai[s.id_siswa] || 0)} ${!isAllowedToEdit ? 'opacity-50 cursor-not-allowed' : 'focus:bg-emerald-50 focus:ring-1 focus:ring-emerald-500 rounded px-2 py-1 border border-stone-200'}`}
                      />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <select
                        value={capaian[s.id_siswa] || ''}
                        onChange={(e) => handleCapaianChange(s.id_siswa, e.target.value)}
                        disabled={!isAllowedToEdit}
                        className={`w-full text-sm bg-transparent outline-none ${!isAllowedToEdit ? 'opacity-50 cursor-not-allowed' : 'focus:bg-emerald-50 focus:ring-1 focus:ring-emerald-500 rounded px-2 py-1 border border-stone-200'}`}
                      >
                        <option value="">-- Pilih Capaian Kompetensi --</option>
                        {capaianList.map(c => (
                          <option key={c.id} value={c.deskripsi}>{c.deskripsi}</option>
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

      {showCapaianModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-stone-100 flex justify-between items-center">
              <h3 className="text-lg font-bold text-stone-800">Kelola Capaian Kompetensi</h3>
              <button onClick={() => setShowCapaianModal(false)} className="text-stone-400 hover:text-stone-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 flex-1 overflow-y-auto space-y-6">
              <form onSubmit={handleAddCapaian} className="flex gap-3">
                <input 
                  type="text" 
                  required 
                  placeholder="Deskripsi Capaian Kompetensi Baru..."
                  value={newCapaian} 
                  onChange={e => setNewCapaian(e.target.value)} 
                  className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" 
                />
                <button type="submit" className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap">Tambah</button>
              </form>
              
              <div className="border border-stone-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-stone-50 border-b border-stone-200">
                    <tr>
                      <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase">Deskripsi</th>
                      <th className="px-4 py-3 text-xs font-bold text-stone-400 uppercase text-right w-24">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {capaianList.length === 0 ? (
                      <tr><td colSpan={2} className="px-4 py-6 text-center text-stone-500 text-sm">Belum ada data capaian kompetensi</td></tr>
                    ) : (
                      capaianList.map(c => (
                        <tr key={c.id} className="hover:bg-stone-50 transition-colors">
                          <td className="px-4 py-3 text-sm text-stone-700">{c.deskripsi}</td>
                          <td className="px-4 py-3 text-right">
                            <button onClick={() => handleDeleteCapaian(c.id)} className="text-stone-400 hover:text-red-600 p-2 transition-colors"><Trash2 className="w-4 h-4" /></button>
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

      {showBulkCapaianModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-6 border-b border-stone-100 flex justify-between items-center">
              <h3 className="text-lg font-bold text-stone-800">Terapkan Capaian Kompetensi</h3>
              <button onClick={() => setShowBulkCapaianModal(false)} className="text-stone-400 hover:text-stone-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6">
              <p className="text-sm text-stone-600 mb-4">Pilih capaian kompetensi untuk {selectedStudents.length} siswa terpilih:</p>
              <select
                value={bulkCapaian}
                onChange={(e) => setBulkCapaian(e.target.value)}
                className="w-full border border-stone-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all mb-6"
              >
                <option value="">-- Pilih Capaian Kompetensi --</option>
                {capaianList.map(c => (
                  <option key={c.id_capaian} value={c.deskripsi}>{c.deskripsi}</option>
                ))}
              </select>
              <div className="flex justify-end gap-3">
                <button onClick={() => setShowBulkCapaianModal(false)} className="px-4 py-2 text-stone-600 hover:bg-stone-100 rounded-xl font-medium transition-colors">Batal</button>
                <button onClick={handleBulkCapaianSubmit} disabled={!bulkCapaian || loading} className="bg-emerald-600 text-white px-6 py-2 rounded-xl font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50">
                  {loading ? 'Menyimpan...' : 'Terapkan'}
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

function LegerView({ activeYear, showAlert, showConfirm, user }: { activeYear: TahunAjaran | null, showAlert: (msg: string) => void, showConfirm: (msg: string, onConfirm: () => void) => void, user: User }) {
  const [years, setYears] = useState<TahunAjaran[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(activeYear?.id_tahun || null);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<number | null>(null);
  const [students, setStudents] = useState<Siswa[]>([]);
  const [mapels, setMapels] = useState<any[]>([]);
  const [nilai, setNilai] = useState<Record<string, number>>({});
  const [absensi, setAbsensi] = useState<Record<string, { S: number, I: number, A: number }>>({});
  const [ekskul, setEkskul] = useState<Record<string, Record<string, string>>>({});
  const [loading, setLoading] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [kepsekData, setKepsekData] = useState({ nama: '', nip: '' });
  const [kkmData, setKkmData] = useState<any[]>([]);

  useEffect(() => {
    const loadInitial = async () => {
      setLoadingInitial(true);
      try {
        const [resYears, resMapels, resSettings, resKepsek] = await Promise.all([
          fetch('/api/tahun-ajaran'),
          fetch('/api/mapel'),
          fetch('/api/settings'),
          fetch('/api/kepala-sekolah')
        ]);
        
        const dataYears = await resYears.json();
        let filteredData = Array.isArray(dataYears) ? dataYears : [];
        if (user.role === 'guru_kelas' && activeYear) {
          filteredData = filteredData.filter((y: any) => y.tahun_ajaran === activeYear.tahun_ajaran);
        }
        setYears(filteredData);
        if (activeYear) setSelectedYear(activeYear.id_tahun);

        setMapels(await resMapels.json());
        setSettings(await resSettings.json());
        setKepsekData(await resKepsek.json());
      } catch (err) {
        console.error(err);
      }
      setLoadingInitial(false);
    };
    loadInitial();
  }, [activeYear]);

  useEffect(() => {
    if (selectedYear) {
      fetch(`/api/kelas?yearId=${selectedYear}`).then(res => res.json()).then(data => {
        const filtered = filterKelasByUser(data, user);
        setKelas(filtered);
        if (filtered.length > 0) setSelectedKelas(filtered[0].id_kelas_tahun);
      });
    }
  }, [selectedYear, user]);

  useEffect(() => {
    if (selectedKelas && selectedYear) {
      fetchData();
      fetch(`/api/kkm?kelas_tahun_id=${selectedKelas}`)
        .then(res => res.json())
        .then(data => setKkmData(Array.isArray(data) ? data : []))
        .catch(() => setKkmData([]));
    } else {
      setKkmData([]);
    }
  }, [selectedKelas, selectedYear]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const yearObj = years.find(y => y.id_tahun === selectedYear);
      if (!yearObj) return;

      const statusQuery = user.role !== 'admin' ? '&status=Aktif' : '';
      const [studentsRes, nilaiRes, absensiRes] = await Promise.all([
        fetch(`/api/siswa?id_kelas_tahun=${selectedKelas}${statusQuery}`),
        fetch(`/api/nilai?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`),
        fetch(`/api/reports/attendance-summary?id_kelas_tahun=${selectedKelas}&month=${new Date().getMonth() + 1}&year=${new Date().getFullYear()}${statusQuery}`)
      ]);

      if (!studentsRes.ok) throw new Error(`studentsRes failed: ${await studentsRes.text()}`);
      if (!nilaiRes.ok) throw new Error(`nilaiRes failed: ${await nilaiRes.text()}`);
      if (!absensiRes.ok) throw new Error(`absensiRes failed: ${await absensiRes.text()}`);

      const studentsData = await studentsRes.json();
      const nilaiData = await nilaiRes.json();
      
      // Fetch full semester absensi
      const semesterAbsensiRes = await fetch(`/api/absensi/semester?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      if (!semesterAbsensiRes.ok) throw new Error(`semesterAbsensiRes failed: ${await semesterAbsensiRes.text()}`);
      const semesterAbsensiData = await semesterAbsensiRes.json();

      // Fetch ekstrakurikuler
      const ekskulRes = await fetch(`/api/ekstrakurikuler?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      if (!ekskulRes.ok) throw new Error(`ekskulRes failed: ${await ekskulRes.text()}`);
      const ekskulData = await ekskulRes.json();

      setStudents(Array.isArray(studentsData) ? studentsData : []);
      
      const nilaiMap: Record<string, number> = {};
      if (Array.isArray(nilaiData)) {
        nilaiData.forEach((n: any) => {
          nilaiMap[`${n.siswa_id}_${n.mapel_id}`] = n.nilai;
        });
      }
      setNilai(nilaiMap);

      const absensiMap: Record<string, { S: number, I: number, A: number }> = {};
      if (Array.isArray(semesterAbsensiData)) {
        semesterAbsensiData.forEach((a: any) => {
          if (!absensiMap[a.id_siswa]) absensiMap[a.id_siswa] = { S: 0, I: 0, A: 0 };
          if (a.status === 'Sakit') absensiMap[a.id_siswa].S++;
          if (a.status === 'Izin') absensiMap[a.id_siswa].I++;
          if (a.status === 'Alpha') absensiMap[a.id_siswa].A++;
        });
      }
      setAbsensi(absensiMap);

      const ekskulMap: Record<string, Record<string, string>> = {};
      if (Array.isArray(ekskulData)) {
        ekskulData.forEach((e: any) => {
          if (!ekskulMap[e.siswa_id]) ekskulMap[e.siswa_id] = {};
          ekskulMap[e.siswa_id][e.kegiatan] = e.predikat;
        });
      }
      setEkskul(ekskulMap);

    } catch (err: any) {
      console.error(err);
      showAlert('Gagal memuat data leger: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const getNilaiColor = (n: number, mapelId: number) => {
    const kkm = kkmData.find(k => k.mapel_id === mapelId)?.kkm_value || 75;
    if (n < kkm) return 'text-red-600 font-bold';
    return 'text-emerald-600 font-bold';
  };

  const getPhase = (namaKelas: string) => {
    if (!namaKelas) return 'Semua';
    const num = parseInt(namaKelas.replace(/\D/g, ''));
    if (num === 1 || num === 2) return 'A';
    if (num === 3 || num === 4) return 'B';
    if (num === 5 || num === 6) return 'C';
    return 'Semua';
  };
  const kelasObj = kelas.find(k => k.id_kelas_tahun === selectedKelas);
  const currentPhase = kelasObj ? getPhase(kelasObj.nama_kelas) : 'Semua';
  const filteredMapels = mapels.filter(m => {
    if (!m.fase || m.fase === 'Semua') return true;
    const mapelFases = m.fase.split(',').map((f: string) => f.trim());
    return mapelFases.includes(currentPhase) || mapelFases.includes('Semua');
  });

  const calculateAverage = (siswaId: number) => {
    let total = 0;
    let count = 0;
    filteredMapels.forEach(m => {
      const val = nilai[`${siswaId}_${m.id}`];
      if (val !== undefined) {
        total += val;
        count++;
      }
    });
    return count > 0 ? (total / count).toFixed(1) : '0.0';
  };

  const sortedStudents = [...students].sort((a, b) => {
    const avgA = parseFloat(calculateAverage(a.id_siswa));
    const avgB = parseFloat(calculateAverage(b.id_siswa));
    return avgB - avgA;
  });

  const exportToExcel = () => {
    if (!selectedKelas || !selectedYear) return;
    try {
      const yearObj = years.find(y => y.id_tahun === selectedYear);
      const kelasObj = kelas.find(k => k.id_kelas_tahun === selectedKelas);
      
      const data: any[][] = [];
      data.push([`LEGER NILAI RAPOR SISWA TAHUN PELAJARAN ${yearObj?.tahun_ajaran} ${yearObj?.semester.toUpperCase()}`]);
      data.push([`SEKOLAH`, `:`, settings.nama_sekolah || '']);
      data.push([`KELAS`, `:`, kelasObj?.nama_kelas || '']);
      data.push([]);

      const ekskulList = settings.ekskul_list ? settings.ekskul_list.split(',').map(s => s.trim()).filter(Boolean) : ['Hadro', 'Marawis', 'PMR'];
      const ekskulHeaders = ekskulList.map(e => e.toUpperCase());

      const header1 = ['NO', 'NAMA SISWA', 'NISN', 'NIS', 'MATA PELAJARAN', ...Array(filteredMapels.length - 1).fill(''), 'KETIDAKHADIRAN', '', '', 'EKSTRAKURIKULER', ...Array(ekskulList.length - 1).fill(''), 'RATA-RATA', 'PERINGKAT'];
      const header2 = ['', '', '', '', ...filteredMapels.map(m => m.kode_mapel), 'SAKIT', 'IZIN', 'ALPHA', ...ekskulHeaders, '', ''];
      
      data.push(header1);
      data.push(header2);

      sortedStudents.forEach((s, idx) => {
        const row = [
          idx + 1,
          s.nama,
          s.nisn || '-',
          s.nis,
          ...filteredMapels.map(m => nilai[`${s.id_siswa}_${m.id}`] || 0),
          absensi[s.id_siswa]?.S || 0,
          absensi[s.id_siswa]?.I || 0,
          absensi[s.id_siswa]?.A || 0,
          ...ekskulList.map(e => ekskul[s.id_siswa]?.[e] || '-'),
          calculateAverage(s.id_siswa),
          idx + 1
        ];
        data.push(row);
      });

      const ws = XLSX.utils.aoa_to_sheet(data);
      
      // Add signature block
      const lastCol = header2.length;
      const emptyRow = Array(lastCol).fill('');
      data.push(emptyRow);
      data.push(emptyRow);
      
      const formattedDate = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      const sigRow1 = Array(lastCol).fill('');
      sigRow1[lastCol - 4] = `Jakarta, ${formattedDate}`;
      data.push(sigRow1);

      const sigRow2 = Array(lastCol).fill('');
      sigRow2[1] = 'Mengetahui,';
      sigRow2[lastCol - 4] = `Wali Kelas ${kelasObj?.nama_kelas || ''}`;
      data.push(sigRow2);

      const sigRow3 = Array(lastCol).fill('');
      sigRow3[1] = 'Kepala Sekolah';
      data.push(sigRow3);

      data.push(emptyRow);
      data.push(emptyRow);
      data.push(emptyRow);

      const sigRow4 = Array(lastCol).fill('');
      sigRow4[1] = kepsekData.nama || '(Belum Dipilih)';
      sigRow4[lastCol - 4] = kelasObj?.nama_wali_kelas || '(Belum Dipilih)';
      data.push(sigRow4);

      const sigRow5 = Array(lastCol).fill('');
      sigRow5[1] = `NIP. ${kepsekData.nip || '-'}`;
      sigRow5[lastCol - 4] = `NIP. ${kelasObj?.nip_wali_kelas || '-'}`;
      data.push(sigRow5);

      // Re-create sheet with signature block
      const wsWithSig = XLSX.utils.aoa_to_sheet(data);
      
      // Merges
      wsWithSig['!merges'] = [
        { s: { r: 4, c: 0 }, e: { r: 5, c: 0 } }, // NO
        { s: { r: 4, c: 1 }, e: { r: 5, c: 1 } }, // NAMA
        { s: { r: 4, c: 2 }, e: { r: 5, c: 2 } }, // NISN
        { s: { r: 4, c: 3 }, e: { r: 5, c: 3 } }, // NIS
        { s: { r: 4, c: 4 }, e: { r: 4, c: 4 + filteredMapels.length - 1 } }, // MATA PELAJARAN
        { s: { r: 4, c: 4 + filteredMapels.length }, e: { r: 4, c: 4 + filteredMapels.length + 2 } }, // KETIDAKHADIRAN
        { s: { r: 4, c: 4 + filteredMapels.length + 3 }, e: { r: 4, c: 4 + filteredMapels.length + 5 } }, // EKSTRAKURIKULER
        { s: { r: 4, c: 4 + filteredMapels.length + 6 }, e: { r: 5, c: 4 + filteredMapels.length + 6 } }, // RATA-RATA
        { s: { r: 4, c: 4 + filteredMapels.length + 7 }, e: { r: 5, c: 4 + filteredMapels.length + 7 } }, // PERINGKAT
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, wsWithSig, "Leger");
      XLSX.writeFile(wb, `Leger_${kelasObj?.nama_kelas}_${yearObj?.tahun_ajaran.replace('/','-')}_${yearObj?.semester}.xlsx`);
    } catch (err) {
      console.error(err);
      showAlert('Gagal mengekspor Excel.');
    }
  };

  const exportToPDF = () => {
    if (!selectedKelas || !selectedYear) return;
    try {
      const yearObj = years.find(y => y.id_tahun === selectedYear);
      const kelasObj = kelas.find(k => k.id_kelas_tahun === selectedKelas);
      
      const doc = new jsPDF('landscape');
      
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text(`LEGER NILAI RAPOR SISWA`, doc.internal.pageSize.getWidth() / 2, 15, { align: 'center' });
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`SEKOLAH: ${settings.nama_sekolah || ''}`, 14, 25);
      doc.text(`KELAS: ${kelasObj?.nama_kelas || ''}`, 14, 30);
      doc.text(`TAHUN PELAJARAN: ${yearObj?.tahun_ajaran} ${yearObj?.semester.toUpperCase()}`, 14, 35);

      const ekskulList = settings.ekskul_list ? settings.ekskul_list.split(',').map(s => s.trim()).filter(Boolean) : ['Hadro', 'Marawis', 'PMR'];
      const ekskulHeaders = ekskulList.map(e => e.substring(0, 3).toUpperCase());

      const head1 = ['NO', 'NAMA SISWA', 'NISN', 'NIS', ...filteredMapels.map(m => m.kode_mapel), 'S', 'I', 'A', ...ekskulHeaders, 'RATA', 'PRK'];
      
      const body = sortedStudents.map((s, idx) => [
        idx + 1,
        s.nama,
        s.nisn || '-',
        s.nis,
        ...filteredMapels.map(m => nilai[`${s.id_siswa}_${m.id}`] || 0),
        absensi[s.id_siswa]?.S || 0,
        absensi[s.id_siswa]?.I || 0,
        absensi[s.id_siswa]?.A || 0,
        ...ekskulList.map(e => ekskul[s.id_siswa]?.[e] || '-'),
        calculateAverage(s.id_siswa),
        idx + 1
      ]);

      autoTable(doc, {
        startY: 40,
        head: [head1],
        body: body,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: [16, 185, 129], textColor: 255, halign: 'center', valign: 'middle' },
        columnStyles: {
          0: { halign: 'center', cellWidth: 10 },
          1: { cellWidth: 40 },
          2: { halign: 'center', cellWidth: 20 },
          3: { halign: 'center', cellWidth: 15 },
        },
        didDrawPage: (data) => {
          // Footer
          const str = 'Halaman ' + doc.getNumberOfPages();
          doc.setFontSize(8);
          doc.text(str, data.settings.margin.left, doc.internal.pageSize.getHeight() - 10);
        }
      });

      const finalY = (doc as any).lastAutoTable.finalY || 40;
      
      if (finalY + 40 > doc.internal.pageSize.getHeight()) {
        doc.addPage();
      }

      const pageWidth = doc.internal.pageSize.getWidth();
      doc.setFontSize(10);
      doc.text(`Mengetahui,`, 40, finalY + 20);
      doc.text(`Kepala Sekolah`, 40, finalY + 25);
      
      const formattedDate = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      doc.text(`Jakarta, ${formattedDate}`, pageWidth - 80, finalY + 20);
      doc.text(`Wali Kelas ${kelasObj?.nama_kelas || ''}`, pageWidth - 80, finalY + 25);

      doc.setFont('helvetica', 'bold');
      doc.text(kepsekData.nama || '(Belum Dipilih)', 40, finalY + 45);
      doc.text(kelasObj?.nama_wali_kelas || '(Belum Dipilih)', pageWidth - 80, finalY + 45);
      
      doc.setFont('helvetica', 'normal');
      doc.text(`NIP. ${kepsekData.nip || '-'}`, 40, finalY + 50);
      doc.text(`NIP. ${kelasObj?.nip_wali_kelas || '-'}`, pageWidth - 80, finalY + 50);
      
      doc.save(`Leger_${kelasObj?.nama_kelas}_${yearObj?.tahun_ajaran.replace('/','-')}_${yearObj?.semester}.pdf`);
    } catch (err) {
      console.error(err);
      showAlert('Gagal mengekspor PDF.');
    }
  };

  const canEdit = user.role === 'admin' || user.role === 'guru_kelas' || user.role === 'guru_mapel';

  const ekskulList = settings.ekskul_list ? settings.ekskul_list.split(',').map(s => s.trim()).filter(Boolean) : ['Hadro', 'Marawis', 'PMR'];

  return (
    <div className="space-y-6">
      {loadingInitial ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="text-stone-500 font-medium">Memuat leger...</p>
        </div>
      ) : kelas.length === 0 && user.role === 'guru_kelas' ? (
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
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
          >
            {years.map(y => (
              <option key={y.id_tahun} value={y.id_tahun}>{y.tahun_ajaran} ({y.semester})</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[150px]">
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
        <div className="flex gap-2">
          <button 
            onClick={exportToExcel}
            disabled={loading || students.length === 0}
            className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50"
          >
            Export Excel
          </button>
          <button 
            onClick={exportToPDF}
            disabled={loading || students.length === 0}
            className="bg-red-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-red-700 transition-colors disabled:opacity-50"
          >
            Export PDF
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left min-w-[1000px]">
            <thead className="text-xs text-stone-600 bg-stone-50 border-b border-stone-200">
              <tr>
                <th rowSpan={2} className="px-4 py-3 border-r border-stone-200 text-center">NO</th>
                <th rowSpan={2} className="px-4 py-3 border-r border-stone-200">NAMA SISWA</th>
                <th rowSpan={2} className="px-4 py-3 border-r border-stone-200 text-center">NISN</th>
                <th rowSpan={2} className="px-4 py-3 border-r border-stone-200 text-center">NIS</th>
                <th colSpan={filteredMapels.length} className="px-4 py-2 border-r border-b border-stone-200 text-center">MATA PELAJARAN</th>
                <th colSpan={3} className="px-4 py-2 border-r border-b border-stone-200 text-center">KETIDAKHADIRAN</th>
                <th colSpan={ekskulList.length || 3} className="px-4 py-2 border-r border-b border-stone-200 text-center">EKSTRAKURIKULER</th>
                <th rowSpan={2} className="px-4 py-3 border-r border-stone-200 text-center">RATA-RATA</th>
                <th rowSpan={2} className="px-4 py-3 text-center">PERINGKAT</th>
              </tr>
              <tr>
                {filteredMapels.map(m => (
                  <th key={m.id} className="px-2 py-2 border-r border-stone-200 text-center" title={m.nama_mapel}>{m.kode_mapel}</th>
                ))}
                <th className="px-2 py-2 border-r border-stone-200 text-center">SAKIT</th>
                <th className="px-2 py-2 border-r border-stone-200 text-center">IZIN</th>
                <th className="px-2 py-2 border-r border-stone-200 text-center">ALPHA</th>
                {ekskulList.map(e => (
                  <th key={e} className="px-2 py-2 border-r border-stone-200 text-center">{e.toUpperCase()}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={15 + filteredMapels.length} className="text-center py-8 text-stone-500">Memuat data...</td></tr>
              ) : sortedStudents.length === 0 ? (
                <tr><td colSpan={15 + filteredMapels.length} className="text-center py-8 text-stone-500">Tidak ada data siswa</td></tr>
              ) : (
                sortedStudents.map((s, idx) => (
                  <tr key={s.id_siswa} className="border-b border-stone-100 hover:bg-stone-50/50">
                    <td className="px-4 py-3 border-r border-stone-200 text-center">{idx + 1}</td>
                    <td className="px-4 py-3 border-r border-stone-200 font-medium">
                      {s.nama}
                      {s.status === 'Lulus' && <span className="ml-2 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold uppercase">Lulus</span>}
                    </td>
                    <td className="px-4 py-3 border-r border-stone-200 text-center">{s.nisn || '-'}</td>
                    <td className="px-4 py-3 border-r border-stone-200 text-center">{s.nis}</td>
                    {filteredMapels.map(m => {
                      return (
                        <td key={m.id} className="px-1 py-1 border-r border-stone-200 text-center">
                          <span className={`w-12 inline-block text-center ${getNilaiColor(nilai[`${s.id_siswa}_${m.id}`] || 0, m.id)}`}>
                            {nilai[`${s.id_siswa}_${m.id}`] || ''}
                          </span>
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 border-r border-stone-200 text-center">{absensi[s.id_siswa]?.S || 0}</td>
                    <td className="px-4 py-3 border-r border-stone-200 text-center">{absensi[s.id_siswa]?.I || 0}</td>
                    <td className="px-4 py-3 border-r border-stone-200 text-center">{absensi[s.id_siswa]?.A || 0}</td>
                    {ekskulList.map(e => (
                      <td key={e} className="px-4 py-3 border-r border-stone-200 text-center font-bold">{ekskul[s.id_siswa]?.[e] || '-'}</td>
                    ))}
                    <td className="px-4 py-3 border-r border-stone-200 text-center font-bold">{calculateAverage(s.id_siswa)}</td>
                    <td className="px-4 py-3 text-center font-bold text-emerald-600">{idx + 1}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}
    </div>
  );
}

function ReportsView({ activeYear, showAlert, showConfirm, user }: { activeYear: TahunAjaran | null, showAlert: (msg: string) => void, showConfirm: (msg: string, onConfirm: () => void) => void, user: User }) {
  const [years, setYears] = useState<TahunAjaran[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(activeYear?.id_tahun || null);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<number | null>(null);
  const [mapels, setMapels] = useState<any[]>([]);
  const [selectedMapel, setSelectedMapel] = useState<number | null>(null);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [signatureDate, setSignatureDate] = useState(new Date().toISOString().split('T')[0]);
  
  // Manual override state
  const [kepsekData, setKepsekData] = useState({ nama: '', nip: '' });
  const [manualHE, setManualHE] = useState('20');
  const [manualHBE, setManualHBE] = useState('20');
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(true);
  
  const [reportData, setReportData] = useState<{
    students: Siswa[],
    attendance: any[],
    daysInMonth: number,
    hariKhusus: any[]
  } | null>(null);

  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [holidayFormData, setHolidayFormData] = useState({ tanggal: '', tipe: 'LU', keterangan: '' });

  useEffect(() => {
    const loadInitialData = async () => {
      setLoadingInitial(true);
      try {
        const [resYears, resMapels, resSettings, resKepsek, resTeachers] = await Promise.all([
          fetch('/api/tahun-ajaran'),
          fetch('/api/mapel'),
          fetch('/api/settings'),
          fetch('/api/kepala-sekolah'),
          fetch('/api/teachers')
        ]);
        
        const dataYears = await resYears.json();
        let filteredYears = Array.isArray(dataYears) ? dataYears : [];
        if (user.role === 'guru_kelas' && activeYear) {
          filteredYears = filteredYears.filter((y: any) => y.tahun_ajaran === activeYear.tahun_ajaran);
        }
        setYears(filteredYears);
        if (activeYear) setSelectedYear(activeYear.id_tahun);

        const dataMapels = await resMapels.json();
        setMapels(dataMapels);
        if (user.role === 'guru_mapel' && user.mapel) {
          const m = dataMapels.find((x: any) => x.nama_mapel === user.mapel);
          if (m) setSelectedMapel(m.id);
        }

        setSettings(await resSettings.json());
        setKepsekData(await resKepsek.json());
        setTeachers(await resTeachers.json());
      } catch (err) {
        console.error(err);
      }
      setLoadingInitial(false);
    };
    loadInitialData();
  }, [activeYear, user]);

  useEffect(() => {
    if (selectedYear) {
      fetch(`/api/kelas?yearId=${selectedYear}`)
        .then(res => res.json())
        .then(data => {
          const filtered = filterKelasByUser(data, user);
          setKelas(filtered);
          if (filtered.length > 0) setSelectedKelas(filtered[0].id_kelas_tahun);
          else setSelectedKelas(null);
        });
    } else {
      setKelas([]);
      setSelectedKelas(null);
    }
  }, [selectedYear, user]);

  const fetchReportData = async () => {
    if (selectedKelas && month && year) {
      const mapelQuery = selectedMapel ? `&id_mapel=${selectedMapel}` : '';
      // Fix: Ensure all active students are included, regardless of role, or adjust based on requirement.
      // The previous logic was potentially filtering out students incorrectly.
      const res = await fetch(`/api/reports/attendance-summary?id_kelas_tahun=${selectedKelas}&month=${month}&year=${year}${mapelQuery}`);
      const data = await res.json();
      console.log("Fetched report data:", JSON.stringify(data, null, 2));
      setReportData(data);
      
      // Fetch HE/HBE from settings
      const settingsRes = await fetch('/api/settings');
      const settingsData = await settingsRes.json();
      setManualHE(settingsData[`he_${month}_${year}`] || '20');
      setManualHBE(settingsData[`hbe_${month}_${year}`] || '20');
    }
  };

  const saveHEHBE = async () => {
    setLoading(true);
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          [`he_${month}_${year}`]: manualHE,
          [`hbe_${month}_${year}`]: manualHBE
        })
      });
      showAlert('HE/HBE berhasil disimpan!');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [selectedKelas, month, year, selectedMapel]);

  const handleHolidaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/hari-khusus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(holidayFormData)
    });
    if (res.ok) {
      setShowHolidayModal(false);
      setHolidayFormData({ tanggal: '', tipe: 'LU', keterangan: '' });
      fetchReportData();
    }
  };

  const deleteHoliday = async (tanggal: string) => {
    showConfirm('Apakah Anda yakin ingin menghapus data ini?', async () => {
      try {
        const res = await fetch(`/api/hari-khusus/${tanggal}`, { method: 'DELETE' });
        if (res.ok) {
          fetchReportData();
          showAlert('Data berhasil dihapus');
        } else {
          const err = await res.json();
          showAlert('Gagal menghapus hari khusus: ' + err.error);
        }
      } catch (err) {
        showAlert('Terjadi kesalahan saat menghapus hari khusus.');
      }
    });
  };

  const currentKelasObj = kelas.find(k => k.id_kelas_tahun === selectedKelas);
  const currentWaliKelas = currentKelasObj?.nama_wali_kelas || '-';

  const calculateClassSummary = () => {
    if (!reportData || !reportData.students || reportData.students.length === 0) return null;
    let totalS = 0, totalI = 0, totalA = 0, totalHadir = 0;
    const days = Array.from({ length: reportData.daysInMonth }, (_, i) => i + 1);
    
    reportData.students.forEach(s => {
      const studentAttendance = reportData.attendance.filter(a => a.id_siswa === s.id_siswa);
      days.forEach(day => {
        const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const holiday = reportData.hariKhusus?.find(h => h.tanggal.startsWith(dateStr));
        const att = studentAttendance.find(a => a.tanggal.startsWith(dateStr));
        if (!holiday && att) {
          if (att.status === 'Hadir') totalHadir++;
          else if (att.status === 'Sakit') totalS++;
          else if (att.status === 'Izin') totalI++;
          else if (att.status === 'Alpha') totalA++;
        }
      });
    });

    const studentCount = reportData.students.length;
    const HE = parseInt(manualHE) || 20;
    const totalHariClass = studentCount * HE;
    
    if (totalHariClass === 0) return { sakit: '0', izin: '0', alpha: '0', hadir: '0', totalHari: HE, totalHadir, totalS, totalI, totalA, pctAlpha: 0, pctHadir: 0 };

    const pctSakit = Math.round((totalS * 100) / totalHariClass);
    const pctIzin = Math.round((totalI * 100) / totalHariClass);
    const pctAlpha = Math.round((totalA * 100) / totalHariClass);
    const pctHadir = 100 - (pctSakit + pctIzin + pctAlpha);

    return {
      sakit: pctSakit.toString(),
      izin: pctIzin.toString(),
      alpha: pctAlpha.toString(),
      hadir: pctHadir.toString(),
      totalHari: HE,
      totalHadir,
      totalS,
      totalI,
      totalA,
      pctAlpha,
      pctHadir
    };
  };

  const classSummary = calculateClassSummary();

  const exportToExcel = () => {
    if (!reportData) return;

    try {
      const days = Array.from({ length: reportData.daysInMonth }, (_, i) => i + 1);
      
      // Create worksheet data
      const data: any[][] = [
        ['DAFTAR HADIR SISWA'],
        [`BULAN: ${new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(new Date(year, month - 1))} ${year}`],
        [`KELAS: ${currentKelasObj?.nama_kelas || '-'} | HE: ${manualHE} | HBE: ${manualHBE}`],
        [],
        ['NO', 'NAMA SISWA', 'NIS', 'NISN', 'L/P', ...days, 'S', 'I', 'A', '% S', '% I', '% A', 'TOTAL HARI', '% HADIR', 'STATUS']
      ];
      
      const students = Array.isArray(reportData.students) ? reportData.students : [];
      const attendance = Array.isArray(reportData.attendance) ? reportData.attendance : [];
      const hariKhusus = Array.isArray(reportData.hariKhusus) ? reportData.hariKhusus : [];

      students.forEach((s, idx) => {
        const studentAttendance = attendance.filter(a => a.id_siswa === s.id_siswa);
        const row: any[] = [idx + 1, s.nama, s.nis, s.nisn || '-', s.jenis_kelamin];
        
        let sCount = 0, iCount = 0, aCount = 0, hCount = 0;
        days.forEach(day => {
          const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const holiday = hariKhusus.find(h => h.tanggal === dateStr);
          const att = studentAttendance.find(a => a.tanggal === dateStr);
          
          if (holiday) {
            row.push(holiday.tipe);
          } else if (att) {
            if (att.status === 'Hadir') { row.push('v'); hCount++; }
            else if (att.status === 'Sakit') { row.push('S'); sCount++; }
            else if (att.status === 'Izin') { row.push('I'); iCount++; }
            else if (att.status === 'Alpha') { row.push('A'); aCount++; }
          } else {
            row.push('');
          }
        });
        
        const totalHari = parseInt(manualHBE) || (hCount + sCount + iCount + aCount);
        const pctHadir = totalHari > 0 ? Math.round((hCount / totalHari) * 100) : 0;
        const pctSakit = totalHari > 0 ? Math.round((sCount / totalHari) * 100) : 0;
        const pctIzin = totalHari > 0 ? Math.round((iCount / totalHari) * 100) : 0;
        const pctAlpha = totalHari > 0 ? Math.round((aCount / totalHari) * 100) : 0;
        const status = pctAlpha > 10 ? 'Bermasalah' : 'Aman';
        
        row.push(sCount, iCount, aCount, `${pctSakit}%`, `${pctIzin}%`, `${pctAlpha}%`, totalHari, `${pctHadir}%`, status);
        data.push(row);
      });

      data.push([]);
      data.push(['RINGKASAN KELAS']);
      data.push(['Total Hari', classSummary?.totalHari || 0]);
      data.push(['Total Hadir', classSummary?.totalHadir || 0]);
      data.push(['Total Sakit', classSummary?.totalS || 0]);
      data.push(['Total Izin', classSummary?.totalI || 0]);
      data.push(['Total Alpha', classSummary?.totalA || 0]);
      data.push(['% Hadir', `${Math.round(classSummary?.pctHadir || 0)}%`]);
      data.push(['% Sakit', `${Math.round(Number(classSummary?.sakit) || 0)}%`]);
      data.push(['% Izin', `${Math.round(Number(classSummary?.izin) || 0)}%`]);
      data.push(['% Alpha', `${Math.round(classSummary?.pctAlpha || 0)}%`]);
      data.push(['Status Kelas', (classSummary?.pctAlpha || 0) > 10 ? 'Bermasalah' : 'Aman']);
      data.push([]);
      
      const formattedSignatureDate = new Date(signatureDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      
      // Add signature block
      const lastCol = 5 + days.length + 4;
      const sigRow1 = Array(lastCol).fill('');
      sigRow1[lastCol - 5] = 'Jakarta, ' + formattedSignatureDate;
      data.push(sigRow1);

      const sigRow2 = Array(lastCol).fill('');
      sigRow2[3] = 'Mengetahui,';
      sigRow2[lastCol - 5] = 'Wali Kelas ' + (currentKelasObj?.nama_kelas || '');
      data.push(sigRow2);

      const sigRow3 = Array(lastCol).fill('');
      sigRow3[3] = 'Kepala Sekolah';
      data.push(sigRow3);

      data.push([]);
      data.push([]);

      const sigRow4 = Array(lastCol).fill('');
      sigRow4[3] = kepsekData.nama;
      sigRow4[lastCol - 5] = currentWaliKelas;
      data.push(sigRow4);

      const sigRow5 = Array(lastCol).fill('');
      sigRow5[3] = 'NIP. ' + (kepsekData.nip || '-');
      sigRow5[lastCol - 5] = 'NIP. ' + (teachers.find(t => t.nama === currentWaliKelas)?.nip || '-');
      data.push(sigRow5);

      const ws = XLSX.utils.aoa_to_sheet(data);
      
      // Apply some basic column widths
      const wscols = [
        { wch: 5 },  // NO
        { wch: 25 }, // NAMA
        { wch: 15 }, // NIS
        { wch: 15 }, // NISN
        { wch: 5 },  // L/P
        ...days.map(() => ({ wch: 3 })), // Days
        { wch: 4 },  // S
        { wch: 4 },  // I
        { wch: 4 },  // A
        { wch: 10 }, // TOTAL HARI
        { wch: 10 }, // % HADIR
        { wch: 10 }, // % ALPHA
        { wch: 15 }  // STATUS
      ];
      ws['!cols'] = wscols;

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Absensi");
      XLSX.writeFile(wb, `Absensi_${currentKelasObj?.nama_kelas}_${month}_${year}.xlsx`);
    } catch (err) {
      console.error('Excel Export Error:', err);
      showAlert('Gagal mengekspor Excel. Silakan coba lagi.');
    }
  };

  const exportToPDF = () => {
    if (!reportData) return;
    try {
      const doc = new jsPDF({ orientation: 'landscape' });
      const pageWidth = doc.internal.pageSize.width;
      
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('DAFTAR HADIR SISWA', pageWidth / 2, 15, { align: 'center' });
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      const monthName = new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(new Date(year, month - 1));
      doc.text(`Bulan: ${monthName} ${year} | Kelas: ${currentKelasObj?.nama_kelas || '-'} | HE: ${manualHE} | HBE: ${manualHBE}`, pageWidth / 2, 22, { align: 'center' });

      const days = Array.from({ length: reportData.daysInMonth }, (_, i) => i + 1);
      const headers = [['NO', 'NAMA SISWA', 'NIS', 'NISN', 'L/P', ...days.map(d => d.toString()), 'S', 'I', 'A', '% S', '% I', '% A', 'TOTAL', '% HADIR', 'STATUS']];
      
      const students = Array.isArray(reportData.students) ? reportData.students : [];
      const attendance = Array.isArray(reportData.attendance) ? reportData.attendance : [];
      const hariKhusus = Array.isArray(reportData.hariKhusus) ? reportData.hariKhusus : [];

      const rows = students.map((s, idx) => {
        const studentAttendance = attendance.filter(a => a.id_siswa === s.id_siswa);
        const row: any[] = [idx + 1, s.nama, s.nis, s.nisn || '-', s.jenis_kelamin];
        
        let sCount = 0, iCount = 0, aCount = 0, hCount = 0;
        days.forEach(day => {
          const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const holiday = hariKhusus.find(h => h.tanggal === dateStr);
          const att = studentAttendance.find(a => a.tanggal === dateStr);
          
          if (holiday) {
            row.push(holiday.tipe);
          } else if (att) {
            if (att.status === 'Hadir') { row.push('v'); hCount++; }
            else if (att.status === 'Sakit') { row.push('S'); sCount++; }
            else if (att.status === 'Izin') { row.push('I'); iCount++; }
            else if (att.status === 'Alpha') { row.push('A'); aCount++; }
          } else {
            row.push('');
          }
        });
        
        const HE = parseInt(manualHE) || 20;
        const studentCount = reportData.students.length;
        const totalHariClass = studentCount * HE;
        
        const pctHadir = totalHariClass > 0 ? Math.round((hCount * 100) / totalHariClass) : 0;
        const pctSakit = totalHariClass > 0 ? Math.round((sCount * 100) / totalHariClass) : 0;
        const pctIzin = totalHariClass > 0 ? Math.round((iCount * 100) / totalHariClass) : 0;
        const pctAlpha = totalHariClass > 0 ? Math.round((aCount * 100) / totalHariClass) : 0;
        const status = pctAlpha > 10 ? 'Bermasalah' : 'Aman';
        
        row.push(sCount, iCount, aCount, `${pctSakit}%`, `${pctIzin}%`, `${pctAlpha}%`, HE, `${pctHadir}%`, status);
        return row;
      });

      autoTable(doc, {
        head: headers,
        body: rows,
        startY: 30,
        theme: 'grid',
        styles: { fontSize: 6, cellPadding: 0.5 },
        headStyles: { fillColor: [240, 240, 240], textColor: [0, 0, 0], fontStyle: 'bold' },
        columnStyles: {
          0: { cellWidth: 6 },
          1: { cellWidth: 'auto' },
          2: { cellWidth: 12 },
          3: { cellWidth: 12 },
          4: { cellWidth: 6 }
        },
        didParseCell: function(data: any) {
          // Add colors to S, I, A cells
          if (data.section === 'body') {
            const val = data.cell.raw;
            if (val === 'S') data.cell.styles.fillColor = [255, 251, 235]; // Amber-50
            if (val === 'I') data.cell.styles.fillColor = [239, 246, 255]; // Blue-50
            if (val === 'A') data.cell.styles.fillColor = [254, 242, 242]; // Red-50
            if (val === 'LU') data.cell.styles.fillColor = [254, 242, 242]; // Red-50
          }
        }
      });

      const finalY = (doc as any).lastAutoTable.finalY + 15;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('RINGKASAN KELAS', 14, finalY);
      doc.setFont('helvetica', 'normal');
      doc.text(`Total Hari: ${classSummary?.totalHari || 0}`, 14, finalY + 5);
      doc.text(`Total Hadir: ${classSummary?.totalHadir || 0}`, 14, finalY + 10);
      doc.text(`Total Sakit: ${classSummary?.totalS || 0}`, 14, finalY + 15);
      doc.text(`Total Izin: ${classSummary?.totalI || 0}`, 14, finalY + 20);
      doc.text(`Total Alpha: ${classSummary?.totalA || 0}`, 14, finalY + 25);
      doc.text(`% Hadir: ${Math.round(classSummary?.pctHadir || 0)}%`, 100, finalY + 10);
      doc.text(`% Sakit: ${Math.round(Number(classSummary?.sakit) || 0)}%`, 100, finalY + 15);
      doc.text(`% Izin: ${Math.round(Number(classSummary?.izin) || 0)}%`, 100, finalY + 20);
      doc.text(`% Alpha: ${Math.round(classSummary?.pctAlpha || 0)}%`, 100, finalY + 25);
      
      const statusText = (classSummary?.pctAlpha || 0) > 10 ? 'Bermasalah' : 'Aman';
      doc.text(`Status Kelas: ${statusText}`, 14, finalY + 35);

      doc.text('Mengetahui,', 40, finalY + 45);
      doc.text('Kepala Sekolah', 40, finalY + 50);
      
      const formattedDate = new Date(signatureDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      doc.text(`Jakarta, ${formattedDate}`, pageWidth - 80, finalY + 45);
      doc.text(`Wali Kelas ${currentKelasObj?.nama_kelas || ''}`, pageWidth - 80, finalY + 50);

      doc.setFont('helvetica', 'bold');
      doc.text(kepsekData.nama, 40, finalY + 70);
      doc.text(currentWaliKelas, pageWidth - 80, finalY + 70);
      
      doc.setFont('helvetica', 'normal');
      doc.text(`NIP. ${kepsekData.nip || '-'}`, 40, finalY + 75);
      const waliObj = teachers.find(t => t.nama === currentWaliKelas);
      doc.text(`NIP. ${waliObj?.nip || '-'}`, pageWidth - 80, finalY + 75);

      doc.save(`Absensi_${currentKelasObj?.nama_kelas}_${month}_${year}.pdf`);
    } catch (err) {
      console.error('PDF Export Error:', err);
      showAlert('Gagal mengekspor PDF. Pastikan data sudah lengkap.');
    }
  };

  return (
    <div className="space-y-6">
      {loadingInitial ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <div className="w-12 h-12 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <p className="text-stone-500 font-medium">Memuat laporan...</p>
        </div>
      ) : kelas.length === 0 && user.role === 'guru_kelas' ? (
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
              <option key={y.id_tahun} value={y.id_tahun}>{y.tahun_ajaran} ({y.semester})</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Bulan</label>
          <select value={month} onChange={e => setMonth(Number(e.target.value))} className="w-full px-4 py-2.5 rounded-xl border border-stone-200">
            {Array.from({ length: 12 }, (_, i) => i + 1)
              .map(m => (
              <option key={m} value={m}>{new Intl.DateTimeFormat('id-ID', { month: 'long' }).format(new Date(2000, m - 1))}</option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tahun</label>
          <select value={year} onChange={e => setYear(Number(e.target.value))} className="w-full px-4 py-2.5 rounded-xl border border-stone-200">
            {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tgl Tanda Tangan</label>
          <input type="date" value={signatureDate} onChange={e => setSignatureDate(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-stone-200" />
        </div>
        <div className="flex-1 min-w-[150px]">
          <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Kelas</label>
          <select 
            value={selectedKelas || ''} 
            onChange={e => setSelectedKelas(Number(e.target.value))}
            className="w-full px-4 py-2.5 rounded-xl border border-stone-200"
          >
            {kelas.map(k => (
              <option key={k.id_kelas_tahun} value={k.id_kelas_tahun}>{k.nama_kelas}</option>
            ))}
          </select>
        </div>
        {user.role !== 'guru_kelas' && (
          <div className="flex-1 min-w-[150px]">
            <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Mata Pelajaran</label>
            <select 
              value={selectedMapel || ''} 
              onChange={e => setSelectedMapel(e.target.value ? Number(e.target.value) : null)}
              disabled={user.role === 'guru_mapel'}
              className={`w-full px-4 py-2.5 rounded-xl border border-stone-200 ${user.role === 'guru_mapel' ? 'bg-stone-50' : ''}`}
            >
              {user.role !== 'guru_mapel' && <option value="">Harian (Guru Kelas)</option>}
              {filterMapelsByKelas(mapels, kelas.find(k => k.id_kelas_tahun === selectedKelas)).map(m => (
                <option key={m.id} value={m.id}>{m.nama_mapel}</option>
              ))}
            </select>
          </div>
        )}
        <div className="flex gap-2">
          <button 
            onClick={exportToExcel} 
            disabled={!reportData || reportData.students.length === 0}
            className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-semibold flex items-center gap-2 hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Excel
          </button>
          <button 
            onClick={exportToPDF} 
            disabled={!reportData || reportData.students.length === 0}
            className="bg-red-600 text-white px-4 py-2.5 rounded-xl font-semibold flex items-center gap-2 hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            PDF
          </button>
          <button onClick={() => setShowHolidayModal(true)} className="bg-stone-800 text-white px-4 py-2.5 rounded-xl font-semibold flex items-center gap-2 hover:bg-stone-900 transition-colors">
            <Calendar className="w-4 h-4" /> Hari Khusus & HE/HBE
          </button>
        </div>
      </div>
      
      <div className="bg-white p-4 md:p-8 rounded-2xl border border-stone-200 shadow-sm overflow-x-auto">
        <div className="min-w-[1500px]">
          <div className="flex flex-col items-center justify-center mb-8 border-b-2 border-stone-900 pb-6 text-center">
            <div className="w-full">
              <h4 className="text-lg font-bold text-stone-900">DAFTAR HADIR SISWA</h4>
              <p className="text-stone-500 text-xs uppercase tracking-widest">TA {activeYear?.tahun_ajaran} - Semester {activeYear?.semester}</p>
              <p className="text-stone-500 text-xs mt-1">HE: {manualHE} | HBE: {manualHBE}</p>
            </div>
          </div>

          <table className="w-full border-collapse border border-stone-300 text-[10px]">
            <thead>
              <tr className="bg-stone-50">
                <th rowSpan={2} className="border border-stone-300 p-1">NO</th>
                <th rowSpan={2} className="border border-stone-300 p-1">NAMA SISWA</th>
                <th rowSpan={2} className="border border-stone-300 p-1">NIS / NISN</th>
                <th rowSpan={2} className="border border-stone-300 p-1">L/P</th>
                <th colSpan={reportData?.daysInMonth || 31} className="border border-stone-300 p-1 text-center">TANGGAL</th>
                <th colSpan={3} className="border border-stone-300 p-1 text-center">ABSEN</th>
                <th colSpan={3} className="border border-stone-300 p-1 text-center">ABSEN (%)</th>
                <th rowSpan={2} className="border border-stone-300 p-1 text-center">TOTAL HARI</th>
                <th rowSpan={2} className="border border-stone-300 p-1 text-center">% HADIR</th>
                <th rowSpan={2} className="border border-stone-300 p-1 text-center">STATUS</th>
              </tr>
              <tr className="bg-stone-50">
                {Array.from({ length: reportData?.daysInMonth || 31 }, (_, i) => (
                  <th key={i} className="border border-stone-300 p-0.5 w-6 text-center">{i + 1}</th>
                ))}
                <th className="border border-stone-300 p-1 w-6 text-center">S</th>
                <th className="border border-stone-300 p-1 w-6 text-center">I</th>
                <th className="border border-stone-300 p-1 w-6 text-center">A</th>
                <th className="border border-stone-300 p-1 w-6 text-center">% S</th>
                <th className="border border-stone-300 p-1 w-6 text-center">% I</th>
                <th className="border border-stone-300 p-1 w-6 text-center">% A</th>
              </tr>
            </thead>
            <tbody>
              {reportData?.students.map((s, idx) => {
                const studentAttendance = reportData.attendance.filter(a => a.id_siswa === s.id_siswa);
                let sCount = 0, iCount = 0, aCount = 0, hCount = 0;
                return (
                  <tr key={s.id_siswa}>
                    <td className="border border-stone-300 p-1 text-center">{idx + 1}</td>
                    <td className="border border-stone-300 p-1 font-semibold">
                      {s.nama}
                      {s.status === 'Lulus' && <span className="ml-2 text-[8px] bg-amber-100 text-amber-700 px-1 py-0.5 rounded-full font-bold uppercase">Lulus</span>}
                    </td>
                    <td className="border border-stone-300 p-1 text-center">
                      <div>{s.nis}</div>
                      <div className="text-[8px] text-stone-400">{s.nisn || '-'}</div>
                    </td>
                    <td className="border border-stone-300 p-1 text-center">{s.jenis_kelamin}</td>
                    {Array.from({ length: reportData.daysInMonth }, (_, i) => {
                      const day = i + 1;
                      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                      console.log("Checking date:", dateStr, "against attendance:", studentAttendance);
                      const holiday = reportData.hariKhusus?.find(h => h.tanggal.startsWith(dateStr));
                      const att = studentAttendance.find(a => a.tanggal.startsWith(dateStr));
                      let display = '';
                      let bgColor = '';

                      if (holiday) {
                        display = holiday.tipe;
                        bgColor = holiday.tipe === 'LU' ? 'bg-red-100 text-red-600 font-bold' : 'bg-stone-100 text-stone-600 font-bold';
                      } else if (att) {
                        if (att.status === 'Hadir') {
                          display = 'v';
                          hCount++;
                        }
                        else if (att.status === 'Sakit') { 
                          display = 'S'; 
                          sCount++; 
                          bgColor = 'bg-amber-100 text-amber-700 font-bold';
                        }
                        else if (att.status === 'Izin') { 
                          display = 'I'; 
                          iCount++; 
                          bgColor = 'bg-blue-100 text-blue-700 font-bold';
                        }
                        else if (att.status === 'Alpha') { 
                          display = 'A'; 
                          aCount++; 
                          bgColor = 'bg-red-100 text-red-700 font-bold';
                        }
                      }
                      return <td key={i} className={`border border-stone-300 p-0.5 text-center ${bgColor}`}>{display}</td>;
                    })}
                    {(() => {
                      const HE = parseInt(manualHE) || 20;
                      const studentCount = reportData.students.length;
                      const totalHariClass = studentCount * HE;
                      
                      const pctHadir = totalHariClass > 0 ? Math.round((hCount * 100) / totalHariClass) : 0;
                      const pctSakit = totalHariClass > 0 ? Math.round((sCount * 100) / totalHariClass) : 0;
                      const pctIzin = totalHariClass > 0 ? Math.round((iCount * 100) / totalHariClass) : 0;
                      const pctAlpha = totalHariClass > 0 ? Math.round((aCount * 100) / totalHariClass) : 0;
                      const isBermasalah = pctAlpha > 10;
                      return (
                        <>
                          <td className="border border-stone-300 p-1 text-center font-bold">{sCount || ''}</td>
                          <td className="border border-stone-300 p-1 text-center font-bold">{iCount || ''}</td>
                          <td className="border border-stone-300 p-1 text-center font-bold">{aCount || ''}</td>
                          <td className="border border-stone-300 p-1 text-center bg-amber-50">{pctSakit || ''}</td>
                          <td className="border border-stone-300 p-1 text-center bg-blue-50">{pctIzin || ''}</td>
                          <td className="border border-stone-300 p-1 text-center bg-red-50">{pctAlpha || ''}</td>
                          <td className="border border-stone-300 p-1 text-center font-bold">{HE}</td>
                          <td className="border border-stone-300 p-1 text-center font-bold text-emerald-600">{pctHadir}%</td>
                          <td className={`border border-stone-300 p-1 text-center font-bold ${isBermasalah ? 'text-red-600 bg-red-50' : 'text-emerald-600 bg-emerald-50'}`}>
                            {isBermasalah ? 'Bermasalah' : 'Aman'}
                          </td>
                        </>
                      );
                    })()}
                  </tr>
                );
              })}
            </tbody>
          </table>

          {classSummary && (
            <div className="mt-8 p-6 bg-stone-50 rounded-2xl border border-stone-200">
              <h5 className="text-sm font-bold text-stone-900 mb-4 uppercase text-center tracking-wider">Rekapitulasi Kehadiran Kelas</h5>
              <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                <div className="bg-white p-4 rounded-xl border border-stone-200 text-center shadow-sm">
                  <div className="text-xs text-stone-500 uppercase font-bold mb-1">Total Hari</div>
                  <div className="text-2xl font-black text-stone-800">{classSummary.totalHari}</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-stone-200 text-center shadow-sm">
                  <div className="text-xs text-stone-500 uppercase font-bold mb-1">Hadir</div>
                  <div className="text-2xl font-black text-emerald-600">{classSummary.totalHadir}</div>
                  <div className="text-xs text-stone-400 font-medium">{Math.round(Number(classSummary.hadir))}%</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-stone-200 text-center shadow-sm">
                  <div className="text-xs text-stone-500 uppercase font-bold mb-1">Sakit</div>
                  <div className="text-2xl font-black text-amber-500">{classSummary.totalS}</div>
                  <div className="text-xs text-stone-400 font-medium">{Math.round(Number(classSummary.sakit))}%</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-stone-200 text-center shadow-sm">
                  <div className="text-xs text-stone-500 uppercase font-bold mb-1">Izin</div>
                  <div className="text-2xl font-black text-blue-500">{classSummary.totalI}</div>
                  <div className="text-xs text-stone-400 font-medium">{Math.round(Number(classSummary.izin))}%</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-stone-200 text-center shadow-sm">
                  <div className="text-xs text-stone-500 uppercase font-bold mb-1">Alpha</div>
                  <div className="text-2xl font-black text-red-500">{classSummary.totalA}</div>
                  <div className="text-xs text-stone-400 font-medium">{Math.round(Number(classSummary.alpha))}%</div>
                </div>
                <div className={`p-4 rounded-xl border text-center shadow-sm flex flex-col justify-center ${classSummary.pctAlpha > 10 ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'}`}>
                  <div className={`text-xs uppercase font-bold mb-1 ${classSummary.pctAlpha > 10 ? 'text-red-600' : 'text-emerald-600'}`}>Status Kelas</div>
                  <div className={`text-lg font-black ${classSummary.pctAlpha > 10 ? 'text-red-700' : 'text-emerald-700'}`}>
                    {classSummary.pctAlpha > 10 ? 'Bermasalah' : 'Aman'}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-12 mt-12">
            <div className="text-center">
              <p className="text-sm text-stone-600 mb-20">Mengetahui,<br/>Kepala Sekolah</p>
              <div className="space-y-1">
                <p className="font-bold text-stone-900 underline">{kepsekData.nama || '(Belum Dipilih)'}</p>
                <p className="text-xs text-stone-500">NIP. {kepsekData.nip || '-'}</p>
              </div>
            </div>
            <div className="text-center">
              <p className="text-sm text-stone-600 mb-20">Jakarta, {new Date(signatureDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}<br/>Wali Kelas {currentKelasObj?.nama_kelas || ''}</p>
              <div className="space-y-1">
                <p className="font-bold text-stone-900 underline">{currentWaliKelas}</p>
                <p className="text-xs text-stone-500">NIP. {teachers.find(t => t.nama === currentWaliKelas)?.nip || '-'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showHolidayModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 border border-stone-200">
            <h3 className="text-xl font-bold text-stone-900 mb-6">Pengaturan Hari Khusus & HE/HBE</h3>
            
            <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-stone-50 rounded-xl border border-stone-100">
              <div>
                <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">Hari Efektif (HE)</label>
                <input type="text" value={manualHE} onChange={e => setManualHE(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm" placeholder="Contoh: 20 hari" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-stone-400 uppercase mb-1">Hari Belajar Efektif (HBE)</label>
                <input type="text" value={manualHBE} onChange={e => setManualHBE(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-stone-200 text-sm" placeholder="Contoh: 20 hari" />
              </div>
              <div className="col-span-2">
                <button onClick={saveHEHBE} className="w-full bg-stone-800 text-white py-2 rounded-lg text-xs font-bold hover:bg-stone-900 transition-colors">
                  Simpan HE/HBE
                </button>
              </div>
            </div>

            <form onSubmit={handleHolidaySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tanggal Libur</label>
                <input type="date" required value={holidayFormData.tanggal} onChange={e => setHolidayFormData({...holidayFormData, tanggal: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tipe</label>
                <select value={holidayFormData.tipe} onChange={e => setHolidayFormData({...holidayFormData, tipe: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500">
                  <option value="LU">LU (Libur Umum)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Keterangan</label>
                <input type="text" value={holidayFormData.keterangan} onChange={e => setHolidayFormData({...holidayFormData, keterangan: e.target.value})} className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Contoh: Libur Nasional" />
              </div>
              
              <div className="max-h-40 overflow-y-auto border border-stone-100 rounded-xl p-2 space-y-1">
                <p className="text-[10px] font-bold text-stone-400 uppercase mb-2">Daftar Hari Khusus Bulan Ini</p>
                {reportData?.hariKhusus.map(h => (
                  <div key={h.tanggal} className="flex items-center justify-between text-xs p-2 bg-stone-50 rounded-lg">
                    <span>{h.tanggal} - <strong>{h.tipe}</strong></span>
                    <button 
                      type="button" 
                      onClick={() => deleteHoliday(h.tanggal)} 
                      className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                      title="Hapus"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setShowHolidayModal(false)} className="flex-1 px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 font-semibold hover:bg-stone-50 transition-colors">Tutup</button>
                <button type="submit" className="flex-1 bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-semibold hover:bg-emerald-700 transition-colors">Tambah Libur</button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
      </>
      )}
    </div>
  );
}

// --- HELPERS ---

function StatCard({ title, value, subtitle, icon, color, textColor = "text-stone-900" }: any) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex items-start justify-between">
      <div>
        <p className="text-xs font-bold text-stone-400 uppercase mb-1">{title}</p>
        <p className={`text-2xl font-bold ${textColor}`}>{value}</p>
        {subtitle && <p className="text-xs text-stone-500 mt-1">{subtitle}</p>}
      </div>
      <div className={`${color} p-3 rounded-xl`}>
        {icon}
      </div>
    </div>
  );
}

function getStatusColor(status: string) {
  switch (status) {
    case 'Hadir': return 'bg-emerald-600 text-white shadow-lg shadow-emerald-100';
    case 'Sakit': return 'bg-amber-500 text-white shadow-lg shadow-amber-100';
    case 'Izin': return 'bg-blue-500 text-white shadow-lg shadow-blue-100';
    case 'Alpha': return 'bg-red-500 text-white shadow-lg shadow-red-100';
    default: return 'bg-stone-100 text-stone-400';
  }
}
