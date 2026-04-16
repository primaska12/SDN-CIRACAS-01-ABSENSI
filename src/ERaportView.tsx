import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Save, FileText, Download, Plus, Trash2, ChevronLeft, ChevronRight, Edit2, X } from 'lucide-react';

export default function ERaportView({ activeYear, showAlert, showConfirm, user, forceStudentId, forceYearId, forceKelasId }: any) {
  const [years, setYears] = useState<any[]>([]);
  const [selectedYear, setSelectedYear] = useState<number | null>(forceYearId || null);
  const [kelas, setKelas] = useState<any[]>([]);
  const [selectedKelas, setSelectedKelas] = useState<number | null>(forceKelasId || null);
  const [students, setStudents] = useState<any[]>([]);
  const [studentStatuses, setStudentStatuses] = useState<Record<number, boolean>>({});
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Lulus' | 'Perbaikan'>('Aktif');
  const [mapels, setMapels] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({});
  const [kepsekData, setKepsekData] = useState({ nama: '', nip: '' });
  const [loading, setLoading] = useState(false);

  // Student specific data
  const [nilai, setNilai] = useState<any[]>([]);
  const [absensi, setAbsensi] = useState({ S: 0, I: 0, A: 0 });
  const [ekskul, setEkskul] = useState<any[]>([]);
  const [catatan, setCatatan] = useState('');
  const [kenaikan, setKenaikan] = useState('');
  const [kokurikuler, setKokurikuler] = useState('');
  const [tanggalRapor, setTanggalRapor] = useState(new Date().toISOString().split('T')[0]);

  const [allCatatan, setAllCatatan] = useState<Record<number, any>>({});
  const [allEkskul, setAllEkskul] = useState<Record<number, any[]>>({});
  const [templates, setTemplates] = useState<any[]>([]);
  const [showTemplateModal, setShowTemplateModal] = useState<'Kokurikuler' | 'Catatan_Wali_Kelas' | null>(null);
  const [newTemplate, setNewTemplate] = useState('');
  const [showEkskulModal, setShowEkskulModal] = useState<number | null>(null);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [showBulkModal, setShowBulkModal] = useState<'Kokurikuler' | 'Catatan_Wali_Kelas' | null>(null);
  const [bulkValue, setBulkValue] = useState('');

  useEffect(() => {
    fetch('/api/tahun-ajaran').then(res => res.json()).then(data => {
      let filteredData = Array.isArray(data) ? data : [];
      if (user.role === 'guru_kelas' && activeYear) {
        filteredData = filteredData.filter((y: any) => y.tahun_ajaran === activeYear.tahun_ajaran);
      }
      setYears(filteredData);
      if (!forceYearId && activeYear) setSelectedYear(activeYear.id_tahun);
    }).catch(() => setYears([]));
    fetch('/api/mapel').then(res => res.json()).then(data => setMapels(Array.isArray(data) ? data : [])).catch(() => setMapels([]));
    fetch('/api/settings').then(res => res.json()).then(setSettings).catch(() => setSettings({}));
    fetch('/api/kepala-sekolah').then(res => res.json()).then(setKepsekData).catch(() => setKepsekData({ nama: '', nip: '' }));
    loadTemplates();
  }, [activeYear, user]);

  const loadTemplates = () => {
    fetch('/api/template-catatan').then(res => res.json()).then(data => setTemplates(Array.isArray(data) ? data : [])).catch(() => setTemplates([]));
  };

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

  const loadStudentStatuses = async () => {
    if (!selectedKelas || !selectedYear) return;
    const yearObj = years.find(y => y.id_tahun === selectedYear);
    if (!yearObj) return;

    try {
      const res = await fetch(`/api/raport-status?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        const statusMap: Record<number, boolean> = {};
        data.forEach((s: any) => {
          statusMap[s.id_siswa] = s.isComplete;
        });
        setStudentStatuses(statusMap);
      }
    } catch (err) {
      console.error('Failed to load student statuses', err);
    }
  };

  const loadClassData = async () => {
    if (!selectedKelas || !selectedYear) return;
    const yearObj = years.find(y => y.id_tahun === selectedYear);
    if (!yearObj) return;

    try {
      const resCatatan = await fetch(`/api/raport-catatan?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const dataCatatan = await resCatatan.json();
      const catatanMap: Record<number, any> = {};
      if (Array.isArray(dataCatatan)) {
        dataCatatan.forEach(c => {
          catatanMap[c.siswa_id] = c;
        });
      }
      setAllCatatan(catatanMap);

      const resEkskul = await fetch(`/api/ekstrakurikuler?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const dataEkskul = await resEkskul.json();
      const ekskulMap: Record<number, any[]> = {};
      if (Array.isArray(dataEkskul)) {
        dataEkskul.forEach(e => {
          if (!ekskulMap[e.siswa_id]) ekskulMap[e.siswa_id] = [];
          ekskulMap[e.siswa_id].push(e);
        });
      }
      setAllEkskul(ekskulMap);
    } catch (err) {
      console.error(err);
    }
  };

  const [kkmData, setKkmData] = useState<any[]>([]);

  useEffect(() => {
    if (selectedKelas) {
      setLoading(true);
      const statusQuery = user.role !== 'admin' ? '&status=Aktif' : '';
      fetch(`/api/siswa?id_kelas_tahun=${selectedKelas}${statusQuery}`)
        .then(res => res.json())
        .then(data => {
          setStudents(Array.isArray(data) ? data : []);
          setSelectedStudent(null);
          loadStudentStatuses();
          loadClassData();
        })
        .catch(() => setStudents([]))
        .finally(() => setLoading(false));
        
      fetch(`/api/kkm?kelas_tahun_id=${selectedKelas}`)
        .then(res => res.json())
        .then(data => setKkmData(Array.isArray(data) ? data : []))
        .catch(() => setKkmData([]));
    } else {
      setStudents([]);
      setSelectedStudent(null);
      setStudentStatuses({});
      setAllCatatan({});
      setAllEkskul({});
      setKkmData([]);
    }
  }, [selectedKelas, selectedYear]);

  useEffect(() => {
    if (selectedStudent && selectedYear && selectedKelas) {
      loadStudentData(selectedStudent.id_siswa);
    }
  }, [selectedStudent, selectedYear, selectedKelas]);

  const toggleStudentSelection = (siswaId: string) => {
    setSelectedStudents(prev => 
      prev.includes(siswaId) 
        ? prev.filter(id => id !== siswaId)
        : [...prev, siswaId]
    );
  };

  const toggleAllStudents = () => {
    if (selectedStudents.length === filteredStudents.length) {
      setSelectedStudents([]);
    } else {
      setSelectedStudents(filteredStudents.map(s => s.id_siswa.toString()));
    }
  };

  const handleBulkSubmit = async () => {
    if (!bulkValue || selectedStudents.length === 0 || !showBulkModal) return;
    
    const yearObj = years.find(y => y.id_tahun === selectedYear);
    if (!yearObj) return;

    setLoading(true);
    try {
      const updatedCatatanObj = { ...allCatatan };
      
      await Promise.all(selectedStudents.map(async (siswaIdStr) => {
        const siswaId = parseInt(siswaIdStr);
        const existingCatatan = allCatatan[siswaId] || {};
        
        const payload = {
          siswa_id: siswaId,
          kelas_tahun_id: selectedKelas,
          semester: yearObj.semester,
          tahun_ajaran: yearObj.tahun_ajaran,
          catatan: showBulkModal === 'Catatan_Wali_Kelas' ? bulkValue : (existingCatatan.catatan || ''),
          keterangan_kenaikan: existingCatatan.keterangan_kenaikan || '',
          kokurikuler: showBulkModal === 'Kokurikuler' ? bulkValue : (existingCatatan.kokurikuler || '')
        };

        await fetch('/api/raport-catatan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        
        updatedCatatanObj[siswaId] = { ...existingCatatan, ...payload };
      }));

      setAllCatatan(updatedCatatanObj);
      showAlert(`${showBulkModal.replace(/_/g, ' ')} berhasil diterapkan ke siswa terpilih.`);
      setShowBulkModal(null);
      setSelectedStudents([]);
      setBulkValue('');
      loadStudentStatuses(); // Refresh data
    } catch (err) {
      console.error(err);
      showAlert(`Gagal menyimpan ${showBulkModal.replace(/_/g, ' ')} massal.`);
    } finally {
      setLoading(false);
    }
  };

  const loadStudentData = async (siswaId: number) => {
    setLoading(true);
    try {
      const yearObj = years.find(y => y.id_tahun === selectedYear);
      if (!yearObj) return;

      // Fetch Nilai
      const resNilai = await fetch(`/api/nilai?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const dataNilai = await resNilai.json();
      setNilai(Array.isArray(dataNilai) ? dataNilai.filter((n: any) => n.siswa_id === siswaId) : []);

      // Fetch Absensi
      const resAbs = await fetch(`/api/absensi/semester?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const dataAbs = await resAbs.json();
      const studentAbs = Array.isArray(dataAbs) ? dataAbs.filter((a: any) => a.id_siswa === siswaId) : [];
      let s = 0, i = 0, a = 0;
      studentAbs.forEach((abs: any) => {
        if (abs.status === 'Sakit') s++;
        if (abs.status === 'Izin') i++;
        if (abs.status === 'Alpha') a++;
      });
      setAbsensi({ S: s, I: i, A: a });

      // Fetch Ekskul
      const resEkskul = await fetch(`/api/ekstrakurikuler?siswa_id=${siswaId}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const dataEkskul = await resEkskul.json();
      setEkskul(Array.isArray(dataEkskul) ? dataEkskul : []);

      // Fetch Catatan
      const resCatatan = await fetch(`/api/raport-catatan?siswa_id=${siswaId}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const dataCatatan = await resCatatan.json();
      setCatatan(dataCatatan.catatan || '');
      setKenaikan(dataCatatan.keterangan_kenaikan || '');
      setKokurikuler(dataCatatan.kokurikuler || '');

    } catch (err) {
      console.error(err);
      showAlert('Gagal memuat data siswa.');
    } finally {
      setLoading(false);
    }
  };

  const autoSaveCatatan = async () => {
    if (!selectedStudent || !selectedYear) return;
    const yearObj = years.find(y => y.id_tahun === selectedYear);
    try {
      await fetch('/api/raport-catatan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siswa_id: selectedStudent.id_siswa,
          semester: yearObj.semester,
          tahun_ajaran: yearObj.tahun_ajaran,
          catatan,
          keterangan_kenaikan: kenaikan,
          kokurikuler
        })
      });
      loadStudentStatuses(); // Update status after saving
    } catch (err) {
      console.error('Auto-save failed', err);
    }
  };

  const saveCatatan = async () => {
    if (!selectedStudent || !selectedYear) return;
    const yearObj = years.find(y => y.id_tahun === selectedYear);
    try {
      await fetch('/api/raport-catatan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siswa_id: selectedStudent.id_siswa,
          semester: yearObj.semester,
          tahun_ajaran: yearObj.tahun_ajaran,
          catatan,
          keterangan_kenaikan: kenaikan,
          kokurikuler
        })
      });
      showAlert('Catatan berhasil disimpan');
      loadStudentStatuses(); // Update status after saving
    } catch (err) {
      showAlert('Gagal menyimpan catatan');
    }
  };

  const generateAllPDF = async () => {
    if (!selectedYear || !selectedKelas || filteredStudents.length === 0) return;
    const yearObj = years.find(y => y.id_tahun === selectedYear);
    const kelasObj = kelas.find(k => k.id_kelas_tahun === selectedKelas);
    if (!yearObj || !kelasObj) return;

    const incompleteStudents = filteredStudents.filter(s => studentStatuses[s.id_siswa] === false);
    if (incompleteStudents.length > 0) {
      showConfirm(`Ada ${incompleteStudents.length} siswa yang datanya belum lengkap. Tetap cetak massal?`, () => {
        doGenerateAllPDF(yearObj, kelasObj);
      });
    } else {
      doGenerateAllPDF(yearObj, kelasObj);
    }
  };

  const doGenerateAllPDF = async (yearObj: any, kelasObj: any) => {
    setLoading(true);
    try {
      // Fetch all data for the class
      const resNilai = await fetch(`/api/nilai?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const allNilai = await resNilai.json();

      const resAbs = await fetch(`/api/absensi/semester?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const allAbs = await resAbs.json();

      const resEkskul = await fetch(`/api/ekstrakurikuler?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const allEkskul = await resEkskul.json();

      const resCatatan = await fetch(`/api/raport-catatan?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const allCatatan = await resCatatan.json();

      const doc = new jsPDF('p', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();

      for (let i = 0; i < filteredStudents.length; i++) {
        const student = filteredStudents[i];
        if (i > 0) doc.addPage();

        const studentNilai = Array.isArray(allNilai) ? allNilai.filter((n: any) => n.siswa_id === student.id_siswa) : [];
        const studentAbsRaw = Array.isArray(allAbs) ? allAbs.filter((a: any) => a.id_siswa === student.id_siswa) : [];
        let s = 0, iz = 0, a = 0;
        studentAbsRaw.forEach((abs: any) => {
          if (abs.status === 'Sakit') s++;
          if (abs.status === 'Izin') iz++;
          if (abs.status === 'Alpha') a++;
        });
        const studentAbsensi = { S: s, I: iz, A: a };
        const studentEkskul = Array.isArray(allEkskul) ? allEkskul.filter((e: any) => e.siswa_id === student.id_siswa) : [];
        const studentCatatanObj = Array.isArray(allCatatan) ? allCatatan.find((c: any) => c.siswa_id === student.id_siswa) : null;
        const studentCatatan = studentCatatanObj?.catatan || '';
        const studentKokurikuler = studentCatatanObj?.kokurikuler || '';
        const studentKeteranganKenaikan = studentCatatanObj?.keterangan_kenaikan || '';

        let studentStartPage = (doc.internal as any).getCurrentPageInfo().pageNumber;
        const drawnPages = new Set();
        const drawHeader = (data: any) => {
          const pageNum = data.pageNumber || (doc.internal as any).getCurrentPageInfo().pageNumber;
          const pageId = `${student.id_siswa}_${pageNum}`;
          if (drawnPages.has(pageId)) return;
          drawnPages.add(pageId);

          doc.setFontSize(10);
          doc.setFont('helvetica', 'normal');
          doc.text('Nama Peserta Didik', 14, 20); doc.text(`: ${student.nama}`, 50, 20);
          doc.text('NISN', 14, 25); doc.text(`: ${student.nisn || '-'}`, 50, 25);
          doc.text('Sekolah', 14, 30); doc.text(`: ${settings.nama_sekolah || '-'}`, 50, 30);
          doc.text('Alamat', 14, 35); doc.text(`: ${settings.alamat_sekolah || '-'}`, 50, 35);
          
          let fase = 'C';
          const nk = kelasObj.nama_kelas.toLowerCase();
          if (nk.includes('1') || nk.includes('satu') || nk.includes('2') || nk.includes('dua') || nk.startsWith('i ') || nk.startsWith('ii ') || nk === 'i' || nk === 'ii') fase = 'A';
          else if (nk.includes('3') || nk.includes('tiga') || nk.includes('4') || nk.includes('empat') || nk.startsWith('iii ') || nk.startsWith('iv ') || nk === 'iii' || nk === 'iv') fase = 'B';
          else if (nk.includes('5') || nk.includes('lima') || nk.includes('6') || nk.includes('enam') || nk.startsWith('v ') || nk.startsWith('vi ') || nk === 'v' || nk === 'vi') fase = 'C';

          doc.text('Kelas', 120, 20); doc.text(`: ${kelasObj.nama_kelas}`, 155, 20);
          doc.text('Fase', 120, 25); doc.text(`: ${fase}`, 155, 25);
          doc.text('Semester', 120, 30); doc.text(`: ${yearObj.semester.toLowerCase() === 'ganjil' ? '1 (Ganjil)' : '2 (Genap)'}`, 155, 30);
          doc.text('Tahun Pelajaran', 120, 35); doc.text(`: ${yearObj.tahun_ajaran}`, 155, 35);
          
          doc.line(14, 40, pageWidth - 14, 40);
          
          // Only show LAPORAN HASIL BELAJAR on the first page of this student
          if (pageNum === studentStartPage) {
            doc.setFontSize(12);
            doc.setFont('helvetica', 'bold');
            doc.text('LAPORAN HASIL BELAJAR', pageWidth / 2, 50, { align: 'center' });
          }

          // Footer
          const pageHeight = doc.internal.pageSize.height || (doc.internal.pageSize.getHeight ? doc.internal.pageSize.getHeight() : 297);
          doc.setLineWidth(0.1);
          doc.line(14, pageHeight - 15, pageWidth - 14, pageHeight - 15);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'normal');
          doc.text(`Kelas ${kelasObj.nama_kelas} | ${student.nama} | ${student.nis || '-'}`, 14, pageHeight - 10);
          doc.text(`Halaman : ${pageNum - studentStartPage + 1}`, pageWidth - 25, pageHeight - 10);
        };

        // Table Nilai
        const tableNilaiBody: any[] = [];
        const getPhase = (namaKelas: string) => {
          if (!namaKelas) return 'Semua';
          const num = parseInt(namaKelas.replace(/\D/g, ''));
          if (num === 1 || num === 2) return 'A';
          if (num === 3 || num === 4) return 'B';
          if (num === 5 || num === 6) return 'C';
          return 'Semua';
        };
        const currentPhase = getPhase(kelasObj.nama_kelas);
        const filteredMapels = mapels.filter(m => {
          if (!m.fase || m.fase === 'Semua') return true;
          const mapelFases = m.fase.split(',').map((f: string) => f.trim());
          return mapelFases.includes(currentPhase) || mapelFases.includes('Semua');
        });

        const mapelWajib = filteredMapels.filter(m => !m.kategori || m.kategori === 'Wajib');
        const mapelPilihan = filteredMapels.filter(m => m.kategori === 'Pilihan');

        if (mapelWajib.length > 0) {
          tableNilaiBody.push([{ content: 'Mata Pelajaran Wajib', colSpan: 4, styles: { fontStyle: 'bold', fillColor: [240, 240, 240], halign: 'left' } }]);
          mapelWajib.forEach((m, idx) => {
            const n = studentNilai.find((x: any) => x.mapel_id === m.id);
            tableNilaiBody.push([idx + 1, m.nama_mapel, n ? { content: n.nilai, styles: { textColor: [0, 0, 0] } } : '', n ? n.capaian_kompetensi : '']);
          });
        }

        if (mapelPilihan.length > 0) {
          tableNilaiBody.push([{ content: 'Mata Pelajaran Pilihan', colSpan: 4, styles: { fontStyle: 'bold', fillColor: [240, 240, 240], halign: 'left' } }]);
          mapelPilihan.forEach((m, idx) => {
            const n = studentNilai.find((x: any) => x.mapel_id === m.id);
            tableNilaiBody.push([idx + 1, m.nama_mapel, n ? { content: n.nilai, styles: { textColor: [0, 0, 0] } } : '', n ? n.capaian_kompetensi : '']);
          });
        }

        autoTable(doc, {
          startY: 55,
          head: [['No', 'Mata Pelajaran', 'Nilai Akhir', 'Capaian Kompetensi']],
          body: tableNilaiBody,
          theme: 'grid',
          styles: { fontSize: 9, cellPadding: 3 },
          headStyles: { fillColor: [255, 255, 255], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
          bodyStyles: { lineWidth: 0.1, lineColor: 0 },
          columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 1: { cellWidth: 45 }, 2: { cellWidth: 20, halign: 'center' } },
          rowPageBreak: 'auto',
          margin: { top: 45 },
          didDrawPage: drawHeader
        });

        let finalY = (doc as any).lastAutoTable.finalY + 10;
        
        autoTable(doc, {
          startY: finalY,
          head: [['Kokurikuler']],
          body: [[studentKokurikuler || '-']],
          theme: 'grid',
          styles: { fontSize: 9, cellPadding: 3 },
          headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
          bodyStyles: { lineWidth: 0.1, lineColor: 0 },
          margin: { top: 45 },
          didDrawPage: drawHeader
        });

        finalY = (doc as any).lastAutoTable.finalY + 10;
        
        const tableEkskulBody = studentEkskul.length > 0 ? studentEkskul.map((e: any, idx: number) => [
          idx + 1, e.kegiatan, e.keterangan || '-'
        ]) : [['-', '-', '-']];

        autoTable(doc, {
          startY: finalY,
          head: [['No', 'Ekstrakurikuler', 'Keterangan']],
          body: tableEkskulBody,
          theme: 'grid',
          styles: { fontSize: 9, cellPadding: 3 },
          headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
          bodyStyles: { lineWidth: 0.1, lineColor: 0 },
          columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 1: { cellWidth: 60 }, 2: { cellWidth: 'auto' } },
          margin: { top: 45 },
          didDrawPage: drawHeader
        });

        finalY = (doc as any).lastAutoTable.finalY + 10;
        
        if (finalY > 200) {
          doc.addPage();
          drawHeader({ pageNumber: doc.getNumberOfPages(), table: { startY: 45 } });
          finalY = 50;
        }

        const startYKetidakhadiran = finalY;

        // Calculate the height of the Ketidakhadiran table
        // It has 1 header row and 3 body rows.
        // Default cell padding is 3, font size is 9.
        // Approximate height: (1 + 3) * (9 * 1.15 / 2.83465 + 3 * 2) ≈ 4 * (3.65 + 6) ≈ 38.6
        // Let's set a fixed minCellHeight for the body of Catatan Wali Kelas to match the 3 rows of Ketidakhadiran.
        // 3 rows * (9 * 1.15 / 2.83465 + 6) ≈ 29
        const ketidakhadiranBodyHeight = 29;

        autoTable(doc, {
          startY: startYKetidakhadiran,
          head: [[{ content: 'Ketidakhadiran', colSpan: 2 }]],
          body: [
            ['Sakit', `: ${studentAbsensi.S} hari`],
            ['Izin', `: ${studentAbsensi.I} hari`],
            ['Tanpa Keterangan', `: ${studentAbsensi.A} hari`]
          ],
          theme: 'grid',
          styles: { fontSize: 9, cellPadding: 3 },
          headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
          bodyStyles: { lineWidth: 0.1, lineColor: 0, valign: 'top' },
          columnStyles: { 
            0: { cellWidth: 35 }, 
            1: { cellWidth: 25 }
          },
          margin: { left: 14, top: 45 },
          tableWidth: 60,
          didDrawPage: drawHeader
        });

        const endYKetidakhadiran = (doc as any).lastAutoTable.finalY;

        autoTable(doc, {
          startY: startYKetidakhadiran,
          head: [['Catatan Wali Kelas']],
          body: [[studentCatatan || '-']],
          theme: 'grid',
          styles: { fontSize: 9, cellPadding: 3 },
          headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
          bodyStyles: { lineWidth: 0.1, lineColor: 0, valign: 'top', minCellHeight: endYKetidakhadiran - startYKetidakhadiran - 9 }, // 9 is approx header height
          margin: { left: 84, top: 45 },
          tableWidth: pageWidth - 98,
          didDrawPage: drawHeader
        });

        const endYCatatan = (doc as any).lastAutoTable.finalY;
        const finalYAfterSideBySide = Math.max(endYKetidakhadiran, endYCatatan);

        autoTable(doc, {
          startY: finalYAfterSideBySide + 10,
          head: [['Tanggapan Orang Tua/Wali Murid']],
          body: [['\n\n\n']],
          theme: 'grid',
          styles: { fontSize: 9, cellPadding: 3, minCellHeight: 25 },
          headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
          bodyStyles: { lineWidth: 0.1, lineColor: 0 },
          margin: { top: 45, left: 14 },
          tableWidth: pageWidth - 28,
          didDrawPage: drawHeader
        });

        finalY = (doc as any).lastAutoTable.finalY + 10;

        if (yearObj.semester.toLowerCase() === 'genap' || yearObj.semester === '2') {
          if (finalY > 200) {
            doc.addPage();
            drawHeader({ pageNumber: doc.getNumberOfPages(), table: { startY: 45 } });
            finalY = 50;
          }
          autoTable(doc, {
            startY: finalY,
            head: [['Keterangan Kenaikan Kelas']],
            body: [[studentKeteranganKenaikan || 'Naik Kelas']],
            theme: 'grid',
            styles: { fontSize: 9, cellPadding: 3 },
            headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
            bodyStyles: { lineWidth: 0.1, lineColor: 0, fontStyle: 'bold', halign: 'center' },
            margin: { top: 45, left: 14 },
            tableWidth: pageWidth - 28,
            didDrawPage: drawHeader
          });
          finalY = (doc as any).lastAutoTable.finalY + 10;
        }

        if (finalY > 220) {
          doc.addPage();
          drawHeader({ pageNumber: doc.getNumberOfPages(), table: { startY: 45 } });
          finalY = 50;
        }

        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        const today = tanggalRapor ? new Date(tanggalRapor) : new Date();
        const dateStr = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(today);
        
        doc.text('Mengetahui', 30, finalY, { align: 'center' });
        doc.text('Orang Tua/Wali,', 30, finalY + 5, { align: 'center' });
        doc.text('...............................', 30, finalY + 30, { align: 'center' });

        doc.text(`Jakarta, ${dateStr}`, pageWidth - 40, finalY, { align: 'center' });
        doc.text('Wali Kelas,', pageWidth - 40, finalY + 5, { align: 'center' });
        doc.setFont('helvetica', 'bold');
        doc.text(kelasObj.nama_wali_kelas || '...............................', pageWidth - 40, finalY + 30, { align: 'center' });
        doc.setLineWidth(0.3);
        doc.line(pageWidth - 70, finalY + 31, pageWidth - 10, finalY + 31);
        doc.setFont('helvetica', 'normal');
        doc.text(`NIP. ${kelasObj.nip_wali_kelas || '-'}`, pageWidth - 40, finalY + 35, { align: 'center' });

        doc.text('Mengetahui', pageWidth / 2, finalY + 45, { align: 'center' });
        doc.text('Kepala Sekolah', pageWidth / 2, finalY + 50, { align: 'center' });
        doc.setFont('helvetica', 'bold');
        doc.text(kepsekData.nama || '...............................', pageWidth / 2, finalY + 75, { align: 'center' });
        doc.setLineWidth(0.3);
        doc.line(pageWidth / 2 - 30, finalY + 76, pageWidth / 2 + 30, finalY + 76);
        doc.setFont('helvetica', 'normal');
        doc.text(`NIP. ${kepsekData.nip || '-'}`, pageWidth / 2, finalY + 81, { align: 'center' });
      }

      doc.save(`Raport_Kelas_${kelasObj.nama_kelas}_${yearObj.tahun_ajaran.replace('/', '-')}_${yearObj.semester}.pdf`);
    } catch (err) {
      console.error(err);
      showAlert('Gagal mencetak raport massal');
    } finally {
      setLoading(false);
    }
  };

  const handleCatatanChange = async (siswaId: number, field: string, value: string) => {
    if (!selectedYear) return;
    const yearObj = years.find(y => y.id_tahun === selectedYear);
    if (!yearObj) return;

    const currentCatatan = allCatatan[siswaId] || {};
    const updatedCatatan = { ...currentCatatan, [field]: value };
    
    setAllCatatan(prev => ({ ...prev, [siswaId]: updatedCatatan }));

    try {
      await fetch('/api/raport-catatan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siswa_id: siswaId,
          semester: yearObj.semester,
          tahun_ajaran: yearObj.tahun_ajaran,
          catatan: updatedCatatan.catatan || '',
          keterangan_kenaikan: updatedCatatan.keterangan_kenaikan || '',
          kokurikuler: updatedCatatan.kokurikuler || ''
        })
      });
      loadStudentStatuses();
    } catch (err) {
      console.error('Failed to save catatan', err);
    }
  };

  const handleAddTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showTemplateModal || !newTemplate.trim()) return;
    try {
      await fetch('/api/template-catatan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipe: showTemplateModal, deskripsi: newTemplate.trim() })
      });
      setNewTemplate('');
      loadTemplates();
    } catch (err) {
      showAlert('Gagal menambahkan template');
    }
  };

  const handleDeleteTemplate = async (id: number) => {
    try {
      await fetch(`/api/template-catatan/${id}`, { method: 'DELETE' });
      loadTemplates();
    } catch (err) {
      showAlert('Gagal menghapus template');
    }
  };

  const generatePDF = (siswaId: number, isPreview = false) => {
    if (!selectedYear || !selectedKelas) {
      showAlert('Pilih tahun ajaran dan kelas terlebih dahulu');
      return;
    }
    const yearObj = years.find(y => y.id_tahun === selectedYear);
    const kelasObj = kelas.find(k => k.id_kelas_tahun === selectedKelas);
    const student = students.find(s => s.id_siswa === siswaId);
    
    if (!yearObj || !kelasObj || !student) {
      console.error('Missing data:', { yearObj, kelasObj, student });
      showAlert('Data tidak lengkap untuk membuat PDF');
      return;
    }
    
    doGeneratePDF(student, yearObj, kelasObj, isPreview);
  };

  const doGeneratePDF = async (student: any, yearObj: any, kelasObj: any, isPreview = false) => {
    setLoading(true);
    try {
      // Fetch Nilai
      const resNilai = await fetch(`/api/nilai?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const dataNilai = await resNilai.json();
      const studentNilai = Array.isArray(dataNilai) ? dataNilai.filter((n: any) => n.siswa_id === student.id_siswa) : [];

      // Fetch Absensi
      const resAbs = await fetch(`/api/absensi/semester?kelas_tahun_id=${selectedKelas}&semester=${yearObj.semester}&tahun_ajaran=${yearObj.tahun_ajaran}`);
      const dataAbs = await resAbs.json();
      const studentAbsArr = Array.isArray(dataAbs) ? dataAbs.filter((a: any) => a.id_siswa === student.id_siswa) : [];
      let s = 0, i = 0, a = 0;
      studentAbsArr.forEach((abs: any) => {
        if (abs.status === 'Sakit') s++;
        if (abs.status === 'Izin') i++;
        if (abs.status === 'Alpha') a++;
      });
      const studentAbsensi = { S: s, I: i, A: a };

      const studentEkskul = allEkskul[student.id_siswa] || [];
      const studentCatatanObj = allCatatan[student.id_siswa] || {};
      const catatan = studentCatatanObj.catatan || '';
      const kokurikuler = studentCatatanObj.kokurikuler || '';
      const kenaikan = studentCatatanObj.keterangan_kenaikan || '';

      const doc = new jsPDF('p', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
    
    const drawnPages = new Set();
    const drawHeader = (data: any) => {
      const pageNum = data.pageNumber || (doc.internal as any).getCurrentPageInfo().pageNumber;
      if (drawnPages.has(pageNum)) return;
      drawnPages.add(pageNum);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text('Nama Peserta Didik', 14, 20); doc.text(`: ${student.nama}`, 50, 20);
      doc.text('NISN', 14, 25); doc.text(`: ${student.nisn || '-'}`, 50, 25);
      doc.text('Sekolah', 14, 30); doc.text(`: ${settings.nama_sekolah || '-'}`, 50, 30);
      doc.text('Alamat', 14, 35); doc.text(`: ${settings.alamat_sekolah || '-'}`, 50, 35);
      
      let fase = 'C';
      const nk = kelasObj.nama_kelas.toLowerCase();
      if (nk.includes('1') || nk.includes('satu') || nk.includes('2') || nk.includes('dua') || nk.startsWith('i ') || nk.startsWith('ii ') || nk === 'i' || nk === 'ii') fase = 'A';
      else if (nk.includes('3') || nk.includes('tiga') || nk.includes('4') || nk.includes('empat') || nk.startsWith('iii ') || nk.startsWith('iv ') || nk === 'iii' || nk === 'iv') fase = 'B';
      else if (nk.includes('5') || nk.includes('lima') || nk.includes('6') || nk.includes('enam') || nk.startsWith('v ') || nk.startsWith('vi ') || nk === 'v' || nk === 'vi') fase = 'C';

      doc.text('Kelas', 120, 20); doc.text(`: ${kelasObj.nama_kelas}`, 155, 20);
      doc.text('Fase', 120, 25); doc.text(`: ${fase}`, 155, 25);
      doc.text('Semester', 120, 30); doc.text(`: ${yearObj.semester.toLowerCase() === 'ganjil' ? '1 (Ganjil)' : '2 (Genap)'}`, 155, 30);
      doc.text('Tahun Pelajaran', 120, 35); doc.text(`: ${yearObj.tahun_ajaran}`, 155, 35);
      
      doc.line(14, 40, pageWidth - 14, 40);
      
      if (pageNum === 1) {
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.text('LAPORAN HASIL BELAJAR', pageWidth / 2, 50, { align: 'center' });
      }
    };

    // Table Nilai
    const tableNilaiBody: any[] = [];
    
    // Group Mapel
    const getPhase = (namaKelas: string) => {
      if (!namaKelas) return 'Semua';
      const num = parseInt(namaKelas.replace(/\D/g, ''));
      if (num === 1 || num === 2) return 'A';
      if (num === 3 || num === 4) return 'B';
      if (num === 5 || num === 6) return 'C';
      return 'Semua';
    };
    const currentPhase = getPhase(kelasObj.nama_kelas);
    const filteredMapels = mapels.filter(m => {
      if (!m.fase || m.fase === 'Semua') return true;
      const mapelFases = m.fase.split(',').map((f: string) => f.trim());
      return mapelFases.includes(currentPhase) || mapelFases.includes('Semua');
    });

    const mapelWajib = filteredMapels.filter(m => !m.kategori || m.kategori === 'Wajib');
    const mapelPilihan = filteredMapels.filter(m => m.kategori === 'Pilihan');

    if (mapelWajib.length > 0) {
      tableNilaiBody.push([{ content: 'Mata Pelajaran Wajib', colSpan: 4, styles: { fontStyle: 'bold', fillColor: [240, 240, 240], halign: 'left' } }]);
      mapelWajib.forEach((m, idx) => {
        const n = studentNilai.find((x: any) => x.mapel_id === m.id);
        tableNilaiBody.push([
          idx + 1,
          m.nama_mapel,
          n ? { content: n.nilai, styles: { textColor: [0, 0, 0] } } : '',
          n ? n.capaian_kompetensi : ''
        ]);
      });
    } else {
      tableNilaiBody.push([{ content: 'Tidak ada data mata pelajaran wajib', colSpan: 4, styles: { halign: 'center', fontStyle: 'italic' } }]);
    }

    if (mapelPilihan.length > 0) {
      tableNilaiBody.push([{ content: 'Mata Pelajaran Pilihan', colSpan: 4, styles: { fontStyle: 'bold', fillColor: [240, 240, 240], halign: 'left' } }]);
      mapelPilihan.forEach((m, idx) => {
        const n = studentNilai.find((x: any) => x.mapel_id === m.id);
        tableNilaiBody.push([
          idx + 1,
          m.nama_mapel,
          n ? { content: n.nilai, styles: { textColor: [0, 0, 0] } } : '',
          n ? n.capaian_kompetensi : ''
        ]);
      });
    } else {
      tableNilaiBody.push([{ content: 'Tidak ada data mata pelajaran pilihan', colSpan: 4, styles: { halign: 'center', fontStyle: 'italic' } }]);
    }

    autoTable(doc, {
      startY: 55,
      head: [['No', 'Mata Pelajaran', 'Nilai Akhir', 'Capaian Kompetensi']],
      body: tableNilaiBody,
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [255, 255, 255], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
      bodyStyles: { lineWidth: 0.1, lineColor: 0 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 45 },
        2: { cellWidth: 20, halign: 'center' }
      },
      rowPageBreak: 'auto',
      margin: { top: 45 },
      didDrawPage: drawHeader
    });

    // Table Kokurikuler
    let finalY = (doc as any).lastAutoTable.finalY + 10;
    
    autoTable(doc, {
      startY: finalY,
      head: [['Kokurikuler']],
      body: [[kokurikuler || '-']],
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
      bodyStyles: { lineWidth: 0.1, lineColor: 0 },
      margin: { top: 45 },
      didDrawPage: drawHeader
    });

    // Table Ekstrakurikuler
    finalY = (doc as any).lastAutoTable.finalY + 10;
    
    const tableEkskulBody = studentEkskul.length > 0 ? studentEkskul.map((e: any, idx: number) => [
      idx + 1, e.kegiatan, e.keterangan || '-'
    ]) : [['-', '-', '-']];

    autoTable(doc, {
      startY: finalY,
      head: [['No', 'Ekstrakurikuler', 'Keterangan']],
      body: tableEkskulBody,
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
      bodyStyles: { lineWidth: 0.1, lineColor: 0 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 60 },
        2: { cellWidth: 'auto' }
      },
      margin: { top: 45 },
      didDrawPage: drawHeader
    });

    // Table Ketidakhadiran & Catatan Wali Kelas (Side by Side)
    finalY = (doc as any).lastAutoTable.finalY + 10;
    
    // Check if we need a new page for the rest
    if (finalY > 200) {
      doc.addPage();
      drawHeader({ pageNumber: doc.getNumberOfPages(), table: { startY: 45 } });
      finalY = 50;
    }

    const startYKetidakhadiran = finalY;

    // Calculate the height of the Ketidakhadiran table
    const ketidakhadiranBodyHeight = 29;

    // Ketidakhadiran
    autoTable(doc, {
      startY: startYKetidakhadiran,
      head: [[{ content: 'Ketidakhadiran', colSpan: 2 }]],
      body: [
        ['Sakit', `: ${studentAbsensi.S} hari`],
        ['Izin', `: ${studentAbsensi.I} hari`],
        ['Tanpa Keterangan', `: ${studentAbsensi.A} hari`]
      ],
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
      bodyStyles: { lineWidth: 0.1, lineColor: 0, valign: 'top' },
      columnStyles: { 
        0: { cellWidth: 35 }, 
        1: { cellWidth: 25 }
      },
      margin: { left: 14, top: 45 },
      tableWidth: 60,
      didDrawPage: drawHeader
    });

    const endYKetidakhadiran = (doc as any).lastAutoTable.finalY;

    // Catatan Wali Kelas
    autoTable(doc, {
      startY: startYKetidakhadiran,
      head: [['Catatan Wali Kelas']],
      body: [[catatan || '-']],
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
      bodyStyles: { lineWidth: 0.1, lineColor: 0, valign: 'top', minCellHeight: endYKetidakhadiran - startYKetidakhadiran - 9 }, // 9 is approx header height
      margin: { left: 84, top: 45 },
      tableWidth: pageWidth - 98,
      didDrawPage: drawHeader
    });

    const endYCatatan = (doc as any).lastAutoTable.finalY;

    // Tanggapan Orang Tua
    finalY = Math.max(endYKetidakhadiran, endYCatatan) + 10;
    
    autoTable(doc, {
      startY: finalY,
      head: [['Tanggapan Orang Tua/Wali Murid']],
      body: [['\n\n\n']],
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
      bodyStyles: { lineWidth: 0.1, lineColor: 0 },
      margin: { left: 14 },
      tableWidth: pageWidth - 28,
      didDrawPage: drawHeader
    });

    finalY = (doc as any).lastAutoTable.finalY + 10;

    if (yearObj.semester.toLowerCase() === 'genap' || yearObj.semester === '2') {
      if (finalY > 200) {
        doc.addPage();
        drawHeader({});
        finalY = 45;
      }
      autoTable(doc, {
        startY: finalY,
        head: [['Keterangan Kenaikan Kelas']],
        body: [[kenaikan || 'Naik Kelas']],
        theme: 'grid',
        styles: { fontSize: 9, cellPadding: 3 },
        headStyles: { fillColor: [240, 240, 240], textColor: 0, fontStyle: 'bold', halign: 'center', lineWidth: 0.1, lineColor: 0 },
        bodyStyles: { lineWidth: 0.1, lineColor: 0, fontStyle: 'bold', halign: 'center' },
        margin: { top: 45, left: 14 },
        tableWidth: pageWidth - 28,
        didDrawPage: drawHeader
      });
      finalY = (doc as any).lastAutoTable.finalY + 20;
    } else {
      finalY += 10;
    }

    if (finalY > 220) {
      doc.addPage();
      drawHeader({});
      finalY = 45;
    }

    // Signatures
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    // Orang Tua
    doc.text('Mengetahui', 30, finalY, { align: 'center' });
    doc.text('Orang Tua/Wali,', 30, finalY + 5, { align: 'center' });
    doc.text('...............................', 30, finalY + 30, { align: 'center' });

    // Wali Kelas
    const today = tanggalRapor ? new Date(tanggalRapor) : new Date();
    const formattedDate = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(today);
    doc.text(`Jakarta, ${formattedDate}`, pageWidth - 40, finalY, { align: 'center' });
    doc.text('Wali Kelas,', pageWidth - 40, finalY + 5, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(kelasObj.nama_wali_kelas || '...............................', pageWidth - 40, finalY + 30, { align: 'center' });
    doc.setLineWidth(0.3);
    doc.line(pageWidth - 70, finalY + 31, pageWidth - 10, finalY + 31);
    doc.setFont('helvetica', 'normal');
    doc.text(`NIP. ${kelasObj.nip_wali_kelas || '-'}`, pageWidth - 40, finalY + 35, { align: 'center' });

    // Kepala Sekolah
    doc.text('Mengetahui', pageWidth / 2, finalY + 45, { align: 'center' });
    doc.text('Kepala Sekolah', pageWidth / 2, finalY + 50, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(kepsekData.nama || '...............................', pageWidth / 2, finalY + 75, { align: 'center' });
    doc.setLineWidth(0.3);
    doc.line(pageWidth / 2 - 30, finalY + 76, pageWidth / 2 + 30, finalY + 76);
    doc.setFont('helvetica', 'normal');
    doc.text(`NIP. ${kepsekData.nip || '-'}`, pageWidth / 2, finalY + 81, { align: 'center' });

    // Footer
    const pageCount = doc.getNumberOfPages();
    const pageHeight = doc.internal.pageSize.height || (doc.internal.pageSize.getHeight ? doc.internal.pageSize.getHeight() : 297);
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setLineWidth(0.1);
      doc.line(14, pageHeight - 15, pageWidth - 14, pageHeight - 15);
      doc.setFontSize(8);
      doc.text(`Kelas ${kelasObj.nama_kelas} | ${student.nama} | ${student.nis || '-'}`, 14, pageHeight - 10);
      doc.text(`Halaman : ${i}`, pageWidth - 25, pageHeight - 10);
    }

    if (isPreview) {
      const blob = doc.output('blob');
      const url = URL.createObjectURL(blob);
      const newWindow = window.open(url, '_blank');
      if (!newWindow) {
        showAlert('Pop-up diblokir. Izinkan pop-up untuk melihat preview.');
      }
    } else {
      const safeName = student.nama.replace(/[^a-zA-Z0-9 ]/g, '');
      doc.save(`Raport_${safeName}_${kelasObj.nama_kelas}_${yearObj.semester}.pdf`);
    }
    } catch (err: any) {
      console.error('PDF Generation Error:', err);
      showAlert(`Gagal mencetak raport: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const isAllowedToEdit = user.role === 'admin' || user.role === 'guru_kelas';
  const currentYearObj = years.find(y => y.id_tahun === selectedYear);

  const filteredStudents = students.filter(s => {
    if (forceStudentId) return s.id_siswa === forceStudentId;
    if (statusFilter === 'Semua') return true;
    return s.status === statusFilter;
  });

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {!forceStudentId && (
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
            <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Status Siswa</label>
            <select 
              value={statusFilter} 
              onChange={e => setStatusFilter(e.target.value as any)}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50"
            >
              <option value="Semua">Semua Status</option>
              <option value="Aktif">Aktif</option>
              <option value="Lulus">Lulus</option>
            </select>
          </div>
          <div className="flex-1 min-w-[150px]">
            <label className="block text-xs font-bold text-stone-400 uppercase mb-2">Tanggal Raport</label>
            <input 
              type="date" 
              value={tanggalRapor}
              onChange={e => setTanggalRapor(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500 bg-stone-50"
            />
          </div>
        </div>
      )}
      
      <div className="flex justify-end">
        {selectedKelas && filteredStudents.length > 0 && !forceStudentId && (
          <div className="flex-none">
            <button 
              onClick={generateAllPDF}
              className="flex items-center justify-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 font-medium transition-colors h-full"
            >
              <Download className="w-5 h-5" /> Cetak Massal
            </button>
          </div>
        )}
      </div>

      {selectedKelas && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1000px]">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200">
                  <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200 w-12 text-center">
                    <input 
                      type="checkbox" 
                      checked={selectedStudents.length === filteredStudents.length && filteredStudents.length > 0}
                      onChange={toggleAllStudents}
                      className="rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200 w-12 text-center">No</th>
                  <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200 w-48">Nama Siswa</th>
                  <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200 w-64 text-center">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="flex items-center gap-2">
                        Kokurikuler
                        {isAllowedToEdit && (
                          <button onClick={() => setShowTemplateModal('Kokurikuler')} className="text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1 rounded transition-colors" title="Kelola Template Kokurikuler">
                            <Edit2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {isAllowedToEdit && selectedStudents.length > 0 && (
                        <button onClick={() => setShowBulkModal('Kokurikuler')} className="text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded text-[10px] uppercase tracking-wider font-bold transition-colors" title="Terapkan ke siswa terpilih">
                          Bulk Edit ({selectedStudents.length})
                        </button>
                      )}
                    </div>
                  </th>
                  <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200 w-64 text-center">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="flex items-center gap-2">
                        Catatan Wali Kelas
                        {isAllowedToEdit && (
                          <button onClick={() => setShowTemplateModal('Catatan_Wali_Kelas')} className="text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 p-1 rounded transition-colors" title="Kelola Template Catatan">
                            <Edit2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      {isAllowedToEdit && selectedStudents.length > 0 && (
                        <button onClick={() => setShowBulkModal('Catatan_Wali_Kelas')} className="text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded text-[10px] uppercase tracking-wider font-bold transition-colors" title="Terapkan ke siswa terpilih">
                          Bulk Edit ({selectedStudents.length})
                        </button>
                      )}
                    </div>
                  </th>
                  {currentYearObj && (currentYearObj.semester.toLowerCase() === 'genap' || currentYearObj.semester === '2') && (
                    <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase border-r border-stone-200 w-48 text-center">Kenaikan Kelas</th>
                  )}
                  <th className="px-4 py-3 text-xs font-bold text-stone-500 uppercase text-center w-32">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {loading ? (
                  <tr><td colSpan={8} className="px-4 py-8 text-center text-stone-500">Memuat data...</td></tr>
                ) : filteredStudents.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-8 text-center text-stone-500">Tidak ada data siswa</td></tr>
                ) : (
                  filteredStudents.map((s, idx) => {
                    const status = studentStatuses[s.id_siswa];
                    const indicator = status === true ? '✅ ' : (status === false ? '⚠️ ' : '');
                    const catatanObj = allCatatan[s.id_siswa] || {};
                    
                    return (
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
                          {indicator}{s.nama}
                          {s.status === 'Lulus' && <span className="ml-2 text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-bold uppercase">Lulus</span>}
                          <div className="text-xs text-stone-400 font-normal mt-1">{s.nisn || s.nis}</div>
                        </td>
                        <td className="px-4 py-3 border-r border-stone-200 text-center">
                          <select
                            value={catatanObj.kokurikuler || ''}
                            onChange={(e) => handleCatatanChange(s.id_siswa, 'kokurikuler', e.target.value)}
                            disabled={!isAllowedToEdit}
                            className="w-full px-2 py-1.5 rounded border border-stone-200 text-sm outline-none focus:ring-1 focus:ring-emerald-500 bg-white disabled:bg-stone-50 disabled:text-stone-500"
                          >
                            <option value="">- Pilih Kokurikuler -</option>
                            {templates.filter(t => t.tipe === 'Kokurikuler').map(t => (
                              <option key={t.id} value={t.deskripsi}>{t.deskripsi}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 border-r border-stone-200 text-center">
                          <select
                            value={catatanObj.catatan || ''}
                            onChange={(e) => handleCatatanChange(s.id_siswa, 'catatan', e.target.value)}
                            disabled={!isAllowedToEdit}
                            className="w-full px-2 py-1.5 rounded border border-stone-200 text-sm outline-none focus:ring-1 focus:ring-emerald-500 bg-white disabled:bg-stone-50 disabled:text-stone-500"
                          >
                            <option value="">- Pilih Catatan -</option>
                            {templates.filter(t => t.tipe === 'Catatan_Wali_Kelas').map(t => (
                              <option key={t.id} value={t.deskripsi}>{t.deskripsi}</option>
                            ))}
                          </select>
                        </td>
                        {currentYearObj && (currentYearObj.semester.toLowerCase() === 'genap' || currentYearObj.semester === '2') && (
                          <td className="px-4 py-3 border-r border-stone-200 text-center">
                            <select
                              value={catatanObj.keterangan_kenaikan || ''}
                              onChange={(e) => handleCatatanChange(s.id_siswa, 'keterangan_kenaikan', e.target.value)}
                              disabled={!isAllowedToEdit}
                              className="w-full px-2 py-1.5 rounded border border-stone-200 text-sm outline-none focus:ring-1 focus:ring-emerald-500 bg-white disabled:bg-stone-50 disabled:text-stone-500"
                            >
                              <option value="">- Pilih -</option>
                              <option value="Naik ke kelas ...">Naik ke kelas ...</option>
                              <option value="Tinggal di kelas ...">Tinggal di kelas ...</option>
                              <option value="Lulus">Lulus</option>
                              <option value="Tidak Lulus">Tidak Lulus</option>
                            </select>
                          </td>
                        )}
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button 
                              onClick={() => generatePDF(s.id_siswa, true)}
                              className="p-1.5 text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded transition-colors"
                              title="Preview Raport"
                            >
                              <FileText className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => generatePDF(s.id_siswa, false)}
                              className="p-1.5 text-emerald-600 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 rounded transition-colors"
                              title="Download Raport"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Template Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="p-6 border-b border-stone-100 flex justify-between items-center">
              <h3 className="font-bold text-lg text-stone-900">Kelola Template {showTemplateModal.replace(/_/g, ' ')}</h3>
              <button onClick={() => setShowTemplateModal(null)} className="text-stone-400 hover:text-stone-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <form onSubmit={handleAddTemplate} className="flex gap-2">
                <input 
                  type="text" 
                  value={newTemplate}
                  onChange={e => setNewTemplate(e.target.value)}
                  placeholder="Tambah template baru..."
                  className="flex-1 px-4 py-2 rounded-xl border border-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 font-medium">
                  Tambah
                </button>
              </form>
              
              <div className="max-h-60 overflow-y-auto space-y-2">
                {templates.filter(t => t.tipe === showTemplateModal).map(t => (
                  <div key={t.id} className="flex justify-between items-center p-3 bg-stone-50 rounded-xl border border-stone-100">
                    <span className="text-sm text-stone-700">{t.deskripsi}</span>
                    <button onClick={() => handleDeleteTemplate(t.id)} className="text-red-500 hover:text-red-700 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {templates.filter(t => t.tipe === showTemplateModal).length === 0 && (
                  <p className="text-center text-sm text-stone-500 py-4">Belum ada template.</p>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {showBulkModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="p-6 border-b border-stone-100 flex justify-between items-center">
              <h3 className="text-lg font-bold text-stone-800">Terapkan {showBulkModal.replace(/_/g, ' ')}</h3>
              <button onClick={() => setShowBulkModal(null)} className="text-stone-400 hover:text-stone-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6">
              <p className="text-sm text-stone-600 mb-4">Pilih {showBulkModal.replace(/_/g, ' ').toLowerCase()} untuk {selectedStudents.length} siswa terpilih:</p>
              <select
                value={bulkValue}
                onChange={(e) => setBulkValue(e.target.value)}
                className="w-full border border-stone-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all mb-6"
              >
                <option value="">-- Pilih Template --</option>
                {templates.filter(t => t.tipe === showBulkModal).map(t => (
                  <option key={t.id} value={t.deskripsi}>{t.deskripsi}</option>
                ))}
              </select>
              <div className="flex justify-end gap-3">
                <button onClick={() => setShowBulkModal(null)} className="px-4 py-2 text-stone-600 hover:bg-stone-100 rounded-xl font-medium transition-colors">Batal</button>
                <button onClick={handleBulkSubmit} disabled={!bulkValue || loading} className="bg-emerald-600 text-white px-6 py-2 rounded-xl font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50">
                  {loading ? 'Menyimpan...' : 'Terapkan'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
