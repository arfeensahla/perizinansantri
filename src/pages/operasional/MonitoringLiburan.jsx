import React, { useState, useEffect, useContext, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
    Calendar, Bus, QrCode, Users, Search, CheckCircle2, Clock,
    ShieldCheck, ClipboardCheck, Home, AlertTriangle, Loader2,
    RefreshCw, FileSpreadsheet, Phone, MessageCircle, X, Download,
    ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Eye, Copy, Link2,
    LayoutGrid, BarChart3
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import { AuthContext } from '../../App';
import * as XLSX from 'xlsx';

const ROMAN_TO_NUM = { VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };

const STATUS_ORDER = {
    BELUM_PULANG: 1,
    SIAP_PULANG: 2,
    PULANG_AWAL: 3,
    SUDAH_PULANG: 4,
    TIBA_DI_GERBANG: 5,
    SUDAH_KEMBALI: 6
};

const compareKelas = (kelasA, kelasB) => {
    const splitA = String(kelasA || '').split('-');
    const splitB = String(kelasB || '').split('-');
    const rawGradeA = splitA[0]?.trim().toUpperCase();
    const rawGradeB = splitB[0]?.trim().toUpperCase();
    const gradeA = ROMAN_TO_NUM[rawGradeA] || parseInt(rawGradeA, 10) || rawGradeA;
    const gradeB = ROMAN_TO_NUM[rawGradeB] || parseInt(rawGradeB, 10) || rawGradeB;
    if (gradeA !== gradeB) {
        if (typeof gradeA === 'number' && typeof gradeB === 'number') return gradeA - gradeB;
        return String(gradeA).localeCompare(String(gradeB), 'id', { numeric: true });
    }
    const subA = splitA[1]?.trim() || '';
    const subB = splitB[1]?.trim() || '';
    if (subA !== subB) return subA.localeCompare(subB, 'id', { numeric: true });
    return String(kelasA || '').localeCompare(String(kelasB || ''), 'id', { numeric: true });
};

const sortTiketData = (data, config) => [...data].sort((a, b) => {
    let cmp = 0;
    if (config.key === 'kelas') cmp = compareKelas(a.kelas, b.kelas);
    else if (config.key === 'status') cmp = (STATUS_ORDER[a.status] || 99) - (STATUS_ORDER[b.status] || 99);
    else if (config.key === 'jalur') cmp = (a.nama_konsulat || 'Jemput Orang Tua').localeCompare(b.nama_konsulat || 'Jemput Orang Tua', 'id');
    else cmp = String(a[config.key] || '').localeCompare(String(b[config.key] || ''), 'id', { numeric: true });
    if (cmp === 0 && config.key !== 'nama_santri') {
        return String(a.nama_santri || '').localeCompare(String(b.nama_santri || ''), 'id');
    }
    return config.direction === 'asc' ? cmp : -cmp;
});

const PaginationControls = ({ currentPage, totalPages, totalItems, itemsPerPage, onPageChange, onItemsPerPageChange }) => {
    const [inputPage, setInputPage] = useState(currentPage);
    useEffect(() => { setInputPage(currentPage); }, [currentPage]);

    const handlePageSubmit = (e) => {
        if (e.key === 'Enter' || e.type === 'blur') {
            let newPage = parseInt(inputPage, 10);
            if (isNaN(newPage) || newPage < 1) newPage = 1;
            if (newPage > totalPages) newPage = totalPages;
            onPageChange(newPage);
            setInputPage(newPage);
        }
    };

    if (totalItems === 0) return null;
    const startItem = (currentPage - 1) * itemsPerPage + 1;
    const endItem = Math.min(currentPage * itemsPerPage, totalItems);

    return (
        <div className="flex flex-col md:flex-row items-center justify-between px-6 py-4 bg-gray-50 border-t border-gray-200 gap-4">
            <div className="flex items-center gap-4 text-xs text-gray-500 font-medium w-full md:w-auto justify-between md:justify-start">
                <div>Menampilkan <span className="font-bold text-gray-900">{startItem}-{endItem}</span> dari <span className="font-bold text-gray-900">{totalItems}</span> data</div>
                <div className="flex items-center gap-2 border-l border-gray-300 pl-4">
                    <span className="hidden sm:inline">Per halaman:</span>
                    <select
                        value={itemsPerPage}
                        onChange={(e) => { onItemsPerPageChange(Number(e.target.value)); onPageChange(1); }}
                        className="px-2 py-1.5 border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700 font-bold shadow-sm"
                    >
                        <option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option>
                    </select>
                </div>
            </div>
            <div className="flex items-center gap-1.5">
                <button onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"><ChevronLeft size={16} /></button>
                <div className="text-xs font-medium text-gray-600 px-2 flex items-center gap-2">
                    <span className="hidden sm:inline">Halaman</span>
                    <input
                        type="number"
                        value={inputPage}
                        onChange={(e) => setInputPage(e.target.value)}
                        onBlur={handlePageSubmit}
                        onKeyDown={handlePageSubmit}
                        min={1}
                        max={totalPages}
                        title="Ketik lalu Enter"
                        className="w-12 px-1 py-1.5 text-center border border-gray-300 rounded-lg text-gray-900 font-bold focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 shadow-inner [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span>dari <span className="font-bold text-gray-900">{totalPages}</span></span>
                </div>
                <button onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages} className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"><ChevronRight size={16} /></button>
            </div>
        </div>
    );
};

const MonitoringLiburan = () => {
    const { user } = useContext(AuthContext);
    const isAdmin = user?.role === 'ADMIN';
    const isSekretaris = user?.role === 'SEKRETARIS_MUDIR';
    const isWalikelas = user?.role === 'WALIKELAS';
    const canAccessKonsulatMaster = isAdmin || isSekretaris;
    const showShareColumn = isAdmin || isWalikelas;

    const [listPeriode, setListPeriode] = useState([]);
    const [selectedPeriodeId, setSelectedPeriodeId] = useState('');
    const [isLoadingPeriode, setIsLoadingPeriode] = useState(true);

    // Tab tampilan statistik: 'GLOBAL' | 'PER_KELAS', sub-tab: 'PERPULANGAN' | 'KEDATANGAN'
    const [statViewMode, setStatViewMode] = useState('GLOBAL');
    const [statKelasPhase, setStatKelasPhase] = useState('PERPULANGAN');

    const [tabAktif, setTabAktif] = useState('SANTRI');
    const [dataTiket, setDataTiket] = useState([]);
    const [dataKonsulat, setDataKonsulat] = useState([]);
    const [isLoadingData, setIsLoadingData] = useState(false);

    const [kelasBimbingan, setKelasBimbingan] = useState([]);

    const [searchQuery, setSearchQuery] = useState('');
    const [filterKelas, setFilterKelas] = useState('SEMUA');
    const [filterStatus, setFilterStatus] = useState('SEMUA');
    const [filterJalur, setFilterJalur] = useState('SEMUA');

    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const [sortConfig, setSortConfig] = useState({ key: 'nama_santri', direction: 'asc' });

    const [konsulatDetail, setKonsulatDetail] = useState(null);
    const [searchAnggotaModal, setSearchAnggotaModal] = useState('');

    const [qrPreview, setQrPreview] = useState(null);
    const [isDownloadingQr, setIsDownloadingQr] = useState(false);
    const [noticeMsg, setNoticeMsg] = useState('');
    const noticeTimerRef = useRef(null);

    const showNotice = (msg) => {
        setNoticeMsg(msg);
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(() => setNoticeMsg(''), 4500);
    };

    useEffect(() => () => { if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current); }, []);

    useEffect(() => {
        fetchPeriode();
        if (isWalikelas && user?.id) fetchKelasWalikelas(user.id);
    }, [user]);

    useEffect(() => {
        setKonsulatDetail(null);
        setQrPreview(null);
        if (selectedPeriodeId) fetchDetailPeriode(selectedPeriodeId);
        else { setDataTiket([]); setDataKonsulat([]); }
    }, [selectedPeriodeId]);

    useEffect(() => { setCurrentPage(1); }, [searchQuery, filterKelas, filterStatus, filterJalur, selectedPeriodeId]);

    const fetchKelasWalikelas = async (userId) => {
        try {
            const { data } = await supabase.from('kelas').select('id, nama_kelas').eq('wali_kelas_id', userId);
            if (data?.length > 0) setKelasBimbingan(data.map(k => k.nama_kelas));
        } catch (err) { console.error('Gagal memuat kelas bimbingan:', err); }
    };

    const fetchPeriode = async () => {
        setIsLoadingPeriode(true);
        try {
            const { data, error } = await supabase.from('periode_liburan').select('*').order('created_at', { ascending: false });
            if (error) throw error;
            setListPeriode(data || []);
            if (data?.length > 0 && !selectedPeriodeId) {
                setSelectedPeriodeId((data.find(p => p.is_active) || data[0]).id);
            }
        } catch (err) { console.error('Gagal memuat periode liburan:', err); }
        finally { setIsLoadingPeriode(false); }
    };

    const fetchAllTiketPeriode = async (periodeId) => {
        const PAGE_SIZE = 1000;
        let allRows = [];
        let from = 0;
        while (true) {
            const { data, error } = await supabase
                .from('perpulangan_liburan')
                .select(`
                    *,
                    santri ( id, nama_lengkap, jenis_kelamin, kota_asal, nama_wali, nomor_wa_wali, kelas ( nama_kelas ) ),
                    rombongan_konsulat ( id, nama_rombongan, kode_konsulat, pj_nama )
                `)
                .eq('periode_id', periodeId)
                .order('id', { ascending: true })
                .range(from, from + PAGE_SIZE - 1);
            if (error) throw error;
            if (!data?.length) break;
            allRows = allRows.concat(data);
            if (data.length < PAGE_SIZE) break;
            from += PAGE_SIZE;
        }
        return allRows;
    };

    const fetchDetailPeriode = async (periodeId) => {
        setIsLoadingData(true);
        try {
            const [tiketRows, konsulatRes] = await Promise.all([
                fetchAllTiketPeriode(periodeId),
                supabase.from('rombongan_konsulat').select('*').eq('periode_id', periodeId).order('nama_rombongan', { ascending: true })
            ]);
            if (konsulatRes.error) throw konsulatRes.error;
            setDataTiket(
                tiketRows
                    .map(t => ({
                        ...t,
                        nama_santri: t.santri?.nama_lengkap || '-',
                        kelas: t.santri?.kelas?.nama_kelas || '-',
                        gender: t.santri?.jenis_kelamin || '-',
                        kota_asal: t.santri?.kota_asal || '-',
                        nama_wali: t.santri?.nama_wali || '-',
                        wa_wali: t.santri?.nomor_wa_wali || '-',
                        nama_konsulat: t.rombongan_konsulat?.nama_rombongan || null
                    }))
                    .sort((a, b) => a.nama_santri.localeCompare(b.nama_santri, 'id'))
            );
            setDataKonsulat(konsulatRes.data || []);
        } catch (err) { console.error('Gagal memuat detail monitoring liburan:', err); }
        finally { setIsLoadingData(false); }
    };

    const periodeAktifObj = listPeriode.find(p => p.id === selectedPeriodeId);
    const hasMissingToken = showShareColumn && dataTiket.length > 0 && dataTiket.some(t => !t.token_akses);
    const hasMissingKonsulatToken = canAccessKonsulatMaster && dataKonsulat.length > 0 && dataKonsulat.some(k => !k.token_akses);

    // --- HAK AKSES ---
    const canAccessTiketDanWa = (item) => {
        if (isAdmin) return true;
        if (isWalikelas) return Boolean(item && kelasBimbingan.includes(item.kelas));
        return false;
    };

    const canContactPj = (konsulatId) => {
        if (canAccessKonsulatMaster) return true;
        if (isWalikelas && kelasBimbingan.length > 0) {
            return dataTiket.some(t => t.konsulat_id === konsulatId && kelasBimbingan.includes(t.kelas));
        }
        return false;
    };

    const getBaseOriginPath = () => `${window.location.origin}${window.location.pathname.replace(/\/index\.html$/i, '').replace(/\/+$/, '')}`;
    const getPublicTicketUrl = (item) => (canAccessTiketDanWa(item) && item?.token_akses ? `${getBaseOriginPath()}/?tiket=${encodeURIComponent(item.token_akses)}` : null);
    const getPublicKonsulatUrl = (konsulat) => (canAccessKonsulatMaster && konsulat?.token_akses ? `${getBaseOriginPath()}/?konsulat=${encodeURIComponent(konsulat.token_akses)}` : null);

    const formatWaNumber = (rawPhone) => {
        if (!rawPhone || rawPhone === '-') return null;
        let cleaned = String(rawPhone).replace(/\D/g, '');
        if (!cleaned) return null;
        if (cleaned.startsWith('0')) cleaned = '62' + cleaned.slice(1);
        else if (!cleaned.startsWith('62')) cleaned = '62' + cleaned;
        return cleaned;
    };

    const getWaTiketLink = (item) => {
        if (!canAccessTiketDanWa(item)) return null;
        const cleaned = formatWaNumber(item?.wa_wali);
        if (!cleaned) return null;

        const namaPeriode = periodeAktifObj?.nama_periode || 'Perpulangan Liburan';
        const batasStr = periodeAktifObj?.batas_kembali
            ? new Date(periodeAktifObj.batas_kembali).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }) + ' WIB'
            : '-';
        const jalur = item.nama_konsulat ? `Rombongan ${item.nama_konsulat}` : 'Penjemputan Orang Tua / Wali';
        const ticketUrl = getPublicTicketUrl(item);

        const bagianLink = ticketUrl
            ? `\n\n*Unduh Kartu QR:*\n${ticketUrl}\n\nMohon klik tautan di atas untuk melihat & mengunduh kartu QR ananda, lalu tunjukkan kepada Panitia dan Pos Security saat penjemputan maupun kedatangan kembali ke pondok. Tautan ini bersifat pribadi, mohon tidak dibagikan ke pihak lain. Terima kasih.`
            : `\n\nMohon tunjukkan kartu QR terlampir kepada Panitia dan Pos Security saat penjemputan maupun kedatangan kembali ke pondok. Terima kasih.`;

        const pesan =
            `Assalamu'alaikum Wr. Wb.\n` +
            `Berikut informasi E-Tiket *${namaPeriode}* untuk ananda:\n\n` +
            `• *Nama:* ${item.nama_santri}\n` +
            `• *Kelas:* ${item.kelas}\n` +
            `• *Kode Tiket:* ${item.kode_tiket}\n` +
            `• *Jalur Pulang:* ${jalur}\n` +
            `• *Batas Kembali:* ${batasStr}` +
            bagianLink;

        return `https://wa.me/${cleaned}?text=${encodeURIComponent(pesan)}`;
    };

    const getWaPjLink = (konsulat, totalAnggota = 0) => {
        if (!konsulat?.pj_wa || !canContactPj(konsulat.id)) return null;
        const cleaned = formatWaNumber(konsulat.pj_wa);
        if (!cleaned) return null;

        if (canAccessKonsulatMaster) {
            const namaPeriode = periodeAktifObj?.nama_periode || 'Perpulangan Liburan';
            const mulaiStr = periodeAktifObj?.tanggal_mulai
                ? new Date(periodeAktifObj.tanggal_mulai).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }) + ' WIB'
                : '-';
            const batasStr = periodeAktifObj?.batas_kembali
                ? new Date(periodeAktifObj.batas_kembali).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }) + ' WIB'
                : '-';
            const konsulatUrl = getPublicKonsulatUrl(konsulat);

            const bagianLink = konsulatUrl
                ? `\n\n*Unduh QR Master Rombongan:*\n${konsulatUrl}\n\nMohon klik tautan di atas untuk melihat daftar anggota & mengunduh QR Master rombongan. Tunjukkan QR Master tersebut kepada Panitia dan Pos Security saat keberangkatan maupun kedatangan rombongan. Tautan ini bersifat pribadi khusus PJ/Koordinator, mohon tidak dibagikan ke pihak lain. Terima kasih.`
                : `\n\nMohon tunjukkan QR Master rombongan kepada Panitia dan Pos Security saat keberangkatan maupun kedatangan rombongan. Terima kasih.`;

            const pesan =
                `Assalamu'alaikum Wr. Wb.\n` +
                `Yth. Bapak/Ibu *${konsulat.pj_nama || 'PJ / Koordinator'}*,\n` +
                `Berikut informasi QR Master Rombongan *${namaPeriode}*:\n\n` +
                `• *Rombongan:* ${konsulat.nama_rombongan}\n` +
                `• *Kode Master:* ${konsulat.kode_konsulat}\n` +
                `• *Jumlah Anggota:* ${totalAnggota} Santri\n` +
                `• *Mulai Pulang:* ${mulaiStr}\n` +
                `• *Batas Kembali:* ${batasStr}` +
                bagianLink;

            return `https://wa.me/${cleaned}?text=${encodeURIComponent(pesan)}`;
        }

        const pesanKoordinasi = `Assalamu'alaikum Wr. Wb. Bapak/Ibu PJ *${konsulat.nama_rombongan}*, saya ingin berkoordinasi terkait rombongan santri.`;
        return `https://wa.me/${cleaned}?text=${encodeURIComponent(pesanKoordinasi)}`;
    };

    const handleCopyText = async (text, successLabel) => {
        if (!text) return;
        try {
            await navigator.clipboard.writeText(String(text));
            showNotice(successLabel);
        } catch {
            showNotice(`Gagal menyalin otomatis: ${text}`);
        }
    };

    const handleDownloadQR = async () => {
        if (!qrPreview) return;
        const isKonsulat = qrPreview.tipe === 'KONSULAT';
        if (isKonsulat ? !canAccessKonsulatMaster : !canAccessTiketDanWa(qrPreview.item)) return;

        setIsDownloadingQr(true);
        try {
            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&margin=16&data=${encodeURIComponent(qrPreview.kode)}`;
            const response = await fetch(qrUrl);
            if (!response.ok) throw new Error('Gagal mengambil gambar QR.');
            const blob = await response.blob();
            const imgBitmap = await createImageBitmap(blob);

            const canvas = document.createElement('canvas');
            canvas.width = 500;
            canvas.height = isKonsulat ? 640 : 660;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = isKonsulat ? '#eff6ff' : '#ecfdf5';
            ctx.fillRect(0, 0, canvas.width, 84);
            ctx.fillStyle = isKonsulat ? '#1d4ed8' : '#047857';
            ctx.font = 'bold 20px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(isKonsulat ? 'QR MASTER ROMBONGAN KONSULAT' : 'E-TIKET PERPULANGAN SANTRI', canvas.width / 2, 42);
            ctx.fillStyle = isKonsulat ? '#1e40af' : '#065f46';
            ctx.font = '14px sans-serif';
            ctx.fillText(periodeAktifObj?.nama_periode || 'Pondok Pesantren Modern Al-Islam', canvas.width / 2, 68, 460);

            ctx.drawImage(imgBitmap, 75, 108, 350, 350);
            if (typeof imgBitmap.close === 'function') imgBitmap.close();

            ctx.fillStyle = '#111827';
            ctx.font = 'bold 26px monospace';
            ctx.fillText(qrPreview.kode, canvas.width / 2, 502);
            ctx.fillStyle = '#1f2937';
            ctx.font = 'bold 22px sans-serif';
            ctx.fillText(qrPreview.judul, canvas.width / 2, 544, 460);
            ctx.fillStyle = '#6b7280';
            ctx.font = '16px sans-serif';
            ctx.fillText(qrPreview.subjudul, canvas.width / 2, 574, 460);

            if (!isKonsulat && qrPreview.item) {
                const jalurLabel = qrPreview.item.nama_konsulat ? `Jalur: ${qrPreview.item.nama_konsulat}` : 'Jalur: Penjemputan Orang Tua / Wali';
                ctx.fillStyle = qrPreview.item.nama_konsulat ? '#1d4ed8' : '#047857';
                ctx.font = 'bold 14px sans-serif';
                ctx.fillText(jalurLabel, canvas.width / 2, 606, 460);
            }

            if (periodeAktifObj?.batas_kembali) {
                const batasStr = new Date(periodeAktifObj.batas_kembali).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
                ctx.fillStyle = '#b91c1c';
                ctx.font = 'bold 12px sans-serif';
                ctx.fillText(`Batas Kembali: ${batasStr} WIB`, canvas.width / 2, isKonsulat ? 612 : 636, 460);
            }

            const pngBlob = await new Promise((resolve, reject) => {
                canvas.toBlob((res) => (res ? resolve(res) : reject(new Error('Gagal membuat PNG'))), 'image/png');
            });

            const url = URL.createObjectURL(pngBlob);
            const link = document.createElement('a');
            const safeJudul = String(qrPreview.judul || 'QR').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_');
            link.download = `${isKonsulat ? 'QRMaster' : 'ETiket'}_${qrPreview.kode}_${safeJudul}.png`;
            link.href = url;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            showNotice('Gambar QR berhasil diunduh.');
        } catch {
            alert('Gagal mengunduh gambar QR. Pastikan koneksi internet stabil.');
        } finally {
            setIsDownloadingQr(false);
        }
    };

    const bukaModalAnggotaKonsulat = (konsulat) => {
        setKonsulatDetail(konsulat);
        setSearchAnggotaModal('');
    };

    const handleExportExcelAnggotaKonsulat = (konsulat, listAnggota, cakupanLabel) => {
        if (listAnggota.length === 0) return alert('Tidak ada data anggota untuk diekspor.');
        const allowPjInfo = canContactPj(konsulat.id);
        const fmt = (val) => val ? new Date(val).toLocaleString('id-ID') : '-';

        const metaRows = [
            ['DAFTAR ANGGOTA ROMBONGAN KONSULAT'],
            ['Periode Liburan', periodeAktifObj?.nama_periode || '-'],
            ['Nama Rombongan', konsulat.nama_rombongan || '-'],
            ...(canAccessKonsulatMaster ? [['Kode QR Master', konsulat.kode_konsulat || '-']] : []),
            ['Koordinator / PJ', konsulat.pj_nama || '-'],
            ...(allowPjInfo ? [['No. WA PJ', konsulat.pj_wa || '-']] : []),
            ['Cakupan Data', cakupanLabel],
            ['Jumlah Anggota', `${listAnggota.length} Santri`],
            []
        ];

        const headerRow = showShareColumn
            ? ['No', 'Kode Tiket', 'Nama Santri', 'Kelas', 'Jenis Kelamin', 'Kota Asal', 'No. WA Wali', 'Status Terkini', 'Scan Panitia Pulang', 'Scan Security Pulang', 'Scan Security Kembali', 'Scan Panitia Kembali', 'Keterangan Kembali']
            : ['No', 'Nama Santri', 'Kelas', 'Jenis Kelamin', 'Kota Asal', 'Status Terkini', 'Scan Panitia Pulang', 'Scan Security Pulang', 'Scan Security Kembali', 'Scan Panitia Kembali', 'Keterangan Kembali'];

        const dataRows = listAnggota.map((t, idx) => {
            const allow = canAccessTiketDanWa(t);
            const ket = t.is_terlambat ? 'TERLAMBAT' : (t.waktu_scan_security_kembali ? 'TEPAT WAKTU' : '-');
            return showShareColumn
                ? [idx + 1, allow ? t.kode_tiket : '-', t.nama_santri, t.kelas, t.gender, t.kota_asal, allow ? t.wa_wali : '-', t.status.replace(/_/g, ' '), fmt(t.waktu_scan_panitia_pulang), fmt(t.waktu_scan_security_pulang), fmt(t.waktu_scan_security_kembali), fmt(t.waktu_scan_panitia_kembali), ket]
                : [idx + 1, t.nama_santri, t.kelas, t.gender, t.kota_asal, t.status.replace(/_/g, ' '), fmt(t.waktu_scan_panitia_pulang), fmt(t.waktu_scan_security_pulang), fmt(t.waktu_scan_security_kembali), fmt(t.waktu_scan_panitia_kembali), ket];
        });

        const ws = XLSX.utils.aoa_to_sheet([...metaRows, headerRow, ...dataRows]);
        ws['!cols'] = showShareColumn
            ? [{ wch: 5 }, { wch: 14 }, { wch: 28 }, { wch: 10 }, { wch: 13 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 16 }]
            : [{ wch: 5 }, { wch: 28 }, { wch: 10 }, { wch: 13 }, { wch: 18 }, { wch: 18 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 16 }];

        const wb = XLSX.utils.book_new();
        const sheetName = String(konsulat.nama_rombongan || 'Anggota').replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Anggota';
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
        const safeFile = String(konsulat.nama_rombongan || 'Konsulat').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_');
        const safeScope = String(cakupanLabel).replace(/[^\w]/g, '_');
        XLSX.writeFile(wb, `Anggota_${canAccessKonsulatMaster ? `${konsulat.kode_konsulat}_` : ''}${safeFile}_${safeScope}.xlsx`);
    };

    const handleSort = (key) => {
        setSortConfig(prev => ({ key, direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc' }));
        setCurrentPage(1);
    };

    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return <div className="w-4 h-4 opacity-20"><ChevronUp size={16} /></div>;
        return sortConfig.direction === 'asc' ? <ChevronUp size={16} className="text-emerald-600" /> : <ChevronDown size={16} className="text-emerald-600" />;
    };

    // Walikelas selalu terkunci pada kelas bimbingannya saja
    const isScopedKelasSaya = isWalikelas;
    const scopedTiket = isScopedKelasSaya ? dataTiket.filter(t => kelasBimbingan.includes(t.kelas)) : dataTiket;
    const scopedKonsulat = isScopedKelasSaya
        ? dataKonsulat.filter(k => dataTiket.some(t => t.konsulat_id === k.id && kelasBimbingan.includes(t.kelas)))
        : dataKonsulat;

    const stats = {
        total: scopedTiket.length,
        belumPulang: scopedTiket.filter(t => t.status === 'BELUM_PULANG').length,
        siapPulang: scopedTiket.filter(t => t.status === 'SIAP_PULANG').length,
        sudahPulang: scopedTiket.filter(t => ['SUDAH_PULANG', 'PULANG_AWAL'].includes(t.status)).length,
        pulangAwal: scopedTiket.filter(t => t.status === 'PULANG_AWAL').length,
        tibaGerbang: scopedTiket.filter(t => t.status === 'TIBA_DI_GERBANG').length,
        sudahKembali: scopedTiket.filter(t => t.status === 'SUDAH_KEMBALI').length,
        terlambat: scopedTiket.filter(t => t.is_terlambat).length
    };

    const daftarKelasUnik = [...new Set(scopedTiket.map(t => t.kelas))].filter(k => k !== '-').sort(compareKelas);

    const statsPerKelas = daftarKelasUnik.map(kelas => {
        const items = scopedTiket.filter(t => t.kelas === kelas);
        return {
            kelas,
            total: items.length,
            belumPulang: items.filter(t => t.status === 'BELUM_PULANG').length,
            siapPulang: items.filter(t => t.status === 'SIAP_PULANG').length,
            sudahPulang: items.filter(t => ['SUDAH_PULANG', 'PULANG_AWAL'].includes(t.status)).length,
            pulangAwal: items.filter(t => t.status === 'PULANG_AWAL').length,
            tibaGerbang: items.filter(t => t.status === 'TIBA_DI_GERBANG').length,
            sudahKembali: items.filter(t => t.status === 'SUDAH_KEMBALI').length,
            terlambat: items.filter(t => t.is_terlambat).length
        };
    });

    const filteredTiket = scopedTiket.filter(t => {
        const q = searchQuery.toLowerCase();
        const matchSearch = t.nama_santri.toLowerCase().includes(q)
            || (canAccessTiketDanWa(t) && String(t.kode_tiket || '').toLowerCase().includes(q))
            || t.kota_asal.toLowerCase().includes(q);
        const matchKelas = filterKelas === 'SEMUA' || t.kelas === filterKelas;
        const matchStatus = filterStatus === 'SEMUA'
            || (filterStatus === 'TERLAMBAT' ? t.is_terlambat
                : filterStatus === 'SUDAH_PULANG' ? ['SUDAH_PULANG', 'PULANG_AWAL'].includes(t.status)
                    : t.status === filterStatus);
        const matchJalur = filterJalur === 'SEMUA'
            || (filterJalur === 'KONSULAT' && t.konsulat_id !== null)
            || (filterJalur === 'MANDIRI' && t.konsulat_id === null);
        return matchSearch && matchKelas && matchStatus && matchJalur;
    });

    const sortedTiket = sortTiketData(filteredTiket, sortConfig);
    const totalPages = Math.ceil(sortedTiket.length / itemsPerPage) || 1;
    const safeCurrentPage = Math.min(currentPage, totalPages);
    const currentTiket = sortedTiket.slice((safeCurrentPage - 1) * itemsPerPage, safeCurrentPage * itemsPerPage);

    const handleExportExcel = () => {
        if (sortedTiket.length === 0) return alert('Tidak ada data untuk diekspor.');
        const rows = sortedTiket.map((t, idx) => {
            const allow = canAccessTiketDanWa(t);
            return {
                'No': idx + 1,
                ...(showShareColumn ? { 'Kode Tiket': allow ? t.kode_tiket : '-' } : {}),
                'Nama Santri': t.nama_santri,
                'Kelas': t.kelas,
                'Kota Asal': t.kota_asal,
                'Jalur Pulang': t.nama_konsulat || 'Jemput Orang Tua',
                'Status Terkini': t.status.replace(/_/g, ' '),
                'Scan Panitia Pulang': t.waktu_scan_panitia_pulang ? new Date(t.waktu_scan_panitia_pulang).toLocaleString('id-ID') : '-',
                'Scan Security Pulang': t.waktu_scan_security_pulang ? new Date(t.waktu_scan_security_pulang).toLocaleString('id-ID') : '-',
                'Scan Security Kembali': t.waktu_scan_security_kembali ? new Date(t.waktu_scan_security_kembali).toLocaleString('id-ID') : '-',
                'Scan Panitia Kembali': t.waktu_scan_panitia_kembali ? new Date(t.waktu_scan_panitia_kembali).toLocaleString('id-ID') : '-',
                'Ketepatan Kembali': t.is_terlambat ? 'TERLAMBAT' : (t.waktu_scan_security_kembali ? 'TEPAT WAKTU' : '-'),
                ...(showShareColumn ? { 'No. WA Wali': allow ? t.wa_wali : '-' } : {})
            };
        });
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Monitoring Liburan');
        const label = isScopedKelasSaya ? `Kelas_${kelasBimbingan.join('_')}` : 'Semua_Kelas';
        XLSX.writeFile(wb, `Monitoring_Liburan_${label}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    const getStatusBadge = (status, isTerlambat) => {
        const badges = {
            BELUM_PULANG: <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-gray-100 text-gray-600">BELUM PULANG</span>,
            SIAP_PULANG: <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">SIAP PULANG</span>,
            SUDAH_PULANG: <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-blue-100 text-blue-800">SUDAH PULANG</span>,
            PULANG_AWAL: <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-800">PULANG AWAL</span>,
            TIBA_DI_GERBANG: <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-purple-100 text-purple-800">TIBA DI GERBANG</span>,
            SUDAH_KEMBALI: <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">SUDAH KEMBALI</span>
        };
        return (
            <div className="flex flex-wrap items-center gap-1">
                {badges[status] || <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-[10px] font-bold">{status}</span>}
                {isTerlambat && <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-red-100 text-red-700">TERLAMBAT</span>}
            </div>
        );
    };

    const activeKonsulatDetail = konsulatDetail
        ? (dataKonsulat.find(k => k.id === konsulatDetail.id) || konsulatDetail)
        : null;

    const semuaAnggotaModal = activeKonsulatDetail
        ? dataTiket.filter(t => t.konsulat_id === activeKonsulatDetail.id).sort((a, b) => compareKelas(a.kelas, b.kelas) || a.nama_santri.localeCompare(b.nama_santri, 'id'))
        : [];
    const anggotaKelasSayaModal = isWalikelas ? semuaAnggotaModal.filter(a => kelasBimbingan.includes(a.kelas)) : [];
    const activeAnggotaBase = isWalikelas ? anggotaKelasSayaModal : semuaAnggotaModal;
    const filteredAnggotaModal = activeAnggotaBase.filter(item => {
        const q = searchAnggotaModal.trim().toLowerCase();
        if (!q) return true;
        return item.nama_santri.toLowerCase().includes(q)
            || item.kelas.toLowerCase().includes(q)
            || item.kota_asal.toLowerCase().includes(q)
            || (canAccessTiketDanWa(item) && String(item.kode_tiket || '').toLowerCase().includes(q));
    });

    const headerTitle = showShareColumn ? 'E-Tiket & Monitoring Liburan' : 'Monitoring Perpulangan Liburan';
    const headerSubtitle = isAdmin
        ? 'Kelola akses E-Tiket QR serta pantau status keberangkatan dan kedatangan santri secara real-time.'
        : isSekretaris
            ? 'Lihat anggota rombongan, bagikan QR Master ke PJ, serta pantau status keberangkatan dan kedatangan santri.'
            : isWalikelas
                ? 'Bagikan E-Tiket QR ke wali santri dan pantau status kepulangan maupun kedatangan kelas Anda.'
                : 'Pantauan status keberangkatan dan kedatangan santri pasca liburan secara real-time (mode monitoring).';

    const isPreviewKonsulat = qrPreview?.tipe === 'KONSULAT';
    const canViewQrPreview = qrPreview
        ? (isPreviewKonsulat ? canAccessKonsulatMaster : canAccessTiketDanWa(qrPreview.item))
        : false;
    const previewPhone = isPreviewKonsulat ? qrPreview?.item?.pj_wa : qrPreview?.item?.wa_wali;
    const previewPhoneLabel = isPreviewKonsulat ? 'WA PJ' : 'WA Wali';
    const previewPublicUrl = qrPreview?.item
        ? (isPreviewKonsulat ? getPublicKonsulatUrl(qrPreview.item) : getPublicTicketUrl(qrPreview.item))
        : null;

    const showPerKelasSwitcher = !isWalikelas || statsPerKelas.length > 1;

    return (
        <div className="animate-fade-in-down p-2 md:p-6 pb-24 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <Bus className="text-emerald-600" /> {headerTitle}
                    </h2>
                    <p className="text-gray-500 text-sm mt-1">{headerSubtitle}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    {isLoadingPeriode ? (
                        <div className="px-4 py-2 bg-gray-100 rounded-xl text-sm text-gray-500 flex items-center gap-2">
                            <Loader2 size={16} className="animate-spin" /> Memuat periode...
                        </div>
                    ) : listPeriode.length > 0 && (
                        <select
                            value={selectedPeriodeId}
                            onChange={(e) => setSelectedPeriodeId(e.target.value)}
                            className="px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-bold text-gray-800 shadow-sm focus:ring-2 focus:ring-emerald-500"
                        >
                            {listPeriode.map(p => (
                                <option key={p.id} value={p.id}>{p.nama_periode}{p.is_active ? '' : ' (Nonaktif)'}</option>
                            ))}
                        </select>
                    )}
                    <button
                        onClick={() => selectedPeriodeId && fetchDetailPeriode(selectedPeriodeId)}
                        className="px-3.5 py-2.5 bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 rounded-xl text-sm font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                    >
                        <RefreshCw size={15} /> Segarkan
                    </button>
                </div>
            </div>

            {hasMissingToken && (
                <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-800 flex items-start gap-2.5">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                    <span>Kolom <strong>token_akses</strong> belum terisi pada sebagian tiket santri. Jalankan SQL migrasi agar pesan WA otomatis menyertakan link unduh kartu QR.</span>
                </div>
            )}

            {hasMissingKonsulatToken && (
                <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-800 flex items-start gap-2.5">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                    <span>Kolom <strong>token_akses</strong> belum terdeteksi atau masih kosong pada tabel <code>rombongan_konsulat</code>. Jalankan SQL migrasi agar pesan WA PJ otomatis menyertakan link unduh QR Master.</span>
                </div>
            )}

            {!isLoadingPeriode && listPeriode.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center shadow-sm">
                    <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                    <h3 className="text-lg font-bold text-gray-700">Belum Ada Jadwal Perpulangan Liburan</h3>
                    <p className="text-sm text-gray-500 mt-1">Admin belum membuat periode perpulangan liburan.</p>
                </div>
            ) : periodeAktifObj && (
                <>
                    {/* Banner Info Periode */}
                    <div className="bg-white border border-gray-200 rounded-2xl p-4 md:p-5 mb-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <span className="text-base font-black text-gray-800">{periodeAktifObj.nama_periode}</span>
                                <span className={`px-2 py-0.5 border rounded text-[10px] font-bold ${periodeAktifObj.is_active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-gray-100 text-gray-600 border-gray-200'}`}>
                                    {periodeAktifObj.is_active ? 'AKTIF' : 'NONAKTIF'}
                                </span>
                            </div>
                            <div className="text-xs text-gray-500 flex flex-wrap gap-x-4 gap-y-1">
                                <span>Mulai Pulang: <strong className="text-gray-700">{new Date(periodeAktifObj.tanggal_mulai).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</strong></span>
                                <span>Batas Kembali: <strong className="text-red-600">{new Date(periodeAktifObj.batas_kembali).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</strong></span>
                            </div>
                        </div>
                        {isWalikelas && kelasBimbingan.length > 0 && (
                            <div className="px-3.5 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold self-start md:self-auto">
                                Kelas Bimbingan: {kelasBimbingan.join(', ')}
                            </div>
                        )}
                    </div>

                    {/* Tab Setting Tampilan Statistik (Global vs Per Kelas + Sub-Tab Perpulangan/Kedatangan) */}
                    {showPerKelasSwitcher && (
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 mb-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="inline-flex bg-gray-100 p-1 rounded-xl w-fit border border-gray-200/70">
                                    <button
                                        type="button"
                                        onClick={() => setStatViewMode('GLOBAL')}
                                        className={`px-3.5 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all ${statViewMode === 'GLOBAL' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                    >
                                        <BarChart3 size={14} /> Ringkasan Global
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setStatViewMode('PER_KELAS')}
                                        className={`px-3.5 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all ${statViewMode === 'PER_KELAS' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                    >
                                        <LayoutGrid size={14} /> Per Kelas ({statsPerKelas.length})
                                    </button>
                                </div>

                                {statViewMode === 'PER_KELAS' && (
                                    <div className="inline-flex bg-blue-50/70 p-1 rounded-xl w-fit border border-blue-200/70">
                                        <button
                                            type="button"
                                            onClick={() => setStatKelasPhase('PERPULANGAN')}
                                            className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all ${statKelasPhase === 'PERPULANGAN' ? 'bg-white text-blue-700 shadow-sm' : 'text-blue-700/70 hover:text-blue-800'}`}
                                        >
                                            <ShieldCheck size={13} /> Perpulangan
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setStatKelasPhase('KEDATANGAN')}
                                            className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all ${statKelasPhase === 'KEDATANGAN' ? 'bg-white text-emerald-700 shadow-sm' : 'text-blue-700/70 hover:text-blue-800'}`}
                                        >
                                            <Home size={13} /> Kedatangan
                                        </button>
                                    </div>
                                )}
                            </div>
                            {statViewMode === 'PER_KELAS' && (
                                <span className="text-[11px] text-gray-500 font-medium">
                                    Klik salah satu kartu kelas untuk memfilter tabel di bawahnya.
                                </span>
                            )}
                        </div>
                    )}

                    {/* AREA STATISTIK: RINGKASAN GLOBAL */}
                    {(!showPerKelasSwitcher || statViewMode === 'GLOBAL') && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
                            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm"><div className="text-[11px] font-bold text-gray-400 uppercase">Total Santri</div><div className="text-2xl font-black text-gray-800 mt-1">{stats.total}</div></div>
                            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm"><div className="text-[11px] font-bold text-gray-400 uppercase flex items-center gap-1"><Clock size={12} /> Belum Pulang</div><div className="text-2xl font-black text-gray-600 mt-1">{stats.belumPulang}</div></div>
                            <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200 shadow-sm"><div className="text-[11px] font-bold text-amber-700 uppercase flex items-center gap-1"><ClipboardCheck size={12} /> Siap Pulang</div><div className="text-2xl font-black text-amber-800 mt-1">{stats.siapPulang}</div></div>
                            <div className="bg-blue-50/70 p-4 rounded-2xl border border-blue-200 shadow-sm">
                                <div className="text-[11px] font-bold text-blue-700 uppercase flex items-center gap-1"><ShieldCheck size={12} /> Sudah Pulang</div>
                                <div className="text-2xl font-black text-blue-800 mt-1">{stats.sudahPulang}</div>
                                {stats.pulangAwal > 0 && <div className="text-[10px] font-bold text-indigo-700 mt-0.5">Termasuk {stats.pulangAwal} Pulang Awal</div>}
                            </div>
                            <div className="bg-purple-50/70 p-4 rounded-2xl border border-purple-200 shadow-sm"><div className="text-[11px] font-bold text-purple-700 uppercase flex items-center gap-1"><Home size={12} /> Tiba Gerbang</div><div className="text-2xl font-black text-purple-800 mt-1">{stats.tibaGerbang}</div></div>
                            <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200 shadow-sm">
                                <div className="text-[11px] font-bold text-emerald-700 uppercase flex items-center gap-1"><CheckCircle2 size={12} /> Sudah Kembali</div>
                                <div className="text-2xl font-black text-emerald-800 mt-1">{stats.sudahKembali}</div>
                                {stats.terlambat > 0 && <div className="text-[10px] font-bold text-red-600 mt-0.5 flex items-center gap-1"><AlertTriangle size={10} /> {stats.terlambat} Terlambat</div>}
                            </div>
                        </div>
                    )}

                    {/* AREA STATISTIK: KARTU PER KELAS (DIPISAH PERPULANGAN & KEDATANGAN) */}
                    {showPerKelasSwitcher && statViewMode === 'PER_KELAS' && (
                        <div className="mb-6">
                            {statsPerKelas.length === 0 ? (
                                <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-sm text-gray-500">
                                    Belum ada data santri untuk ditampilkan per kelas.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                    {statsPerKelas.map((k) => {
                                        const isSelectedKelas = filterKelas === k.kelas && tabAktif === 'SANTRI';
                                        return (
                                            <div
                                                key={k.kelas}
                                                onClick={() => {
                                                    setTabAktif('SANTRI');
                                                    setFilterKelas(prev => (prev === k.kelas ? 'SEMUA' : k.kelas));
                                                }}
                                                className={`bg-white p-4 rounded-2xl border shadow-sm cursor-pointer transition-all hover:shadow-md ${isSelectedKelas ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-gray-200 hover:border-emerald-300'}`}
                                            >
                                                <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-gray-100">
                                                    <div className="font-black text-gray-800 text-sm">Kelas {k.kelas}</div>
                                                    <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full text-[11px] font-black">
                                                        {k.total} Santri
                                                    </span>
                                                </div>

                                                {statKelasPhase === 'PERPULANGAN' ? (
                                                    <>
                                                        <div className="grid grid-cols-3 gap-2 text-center">
                                                            <div className="bg-gray-50 rounded-xl p-2 border border-gray-100">
                                                                <div className="text-[10px] font-bold text-gray-400 uppercase">Belum</div>
                                                                <div className="text-lg font-black text-gray-700 mt-0.5">{k.belumPulang}</div>
                                                            </div>
                                                            <div className="bg-amber-50/80 rounded-xl p-2 border border-amber-100">
                                                                <div className="text-[10px] font-bold text-amber-700 uppercase">Siap</div>
                                                                <div className="text-lg font-black text-amber-800 mt-0.5">{k.siapPulang}</div>
                                                            </div>
                                                            <div className="bg-blue-50/80 rounded-xl p-2 border border-blue-100">
                                                                <div className="text-[10px] font-bold text-blue-700 uppercase">Pulang</div>
                                                                <div className="text-lg font-black text-blue-800 mt-0.5">{k.sudahPulang}</div>
                                                            </div>
                                                        </div>
                                                        {k.pulangAwal > 0 && (
                                                            <div className="mt-2.5 pt-2 border-t border-gray-100 text-[10px] font-bold text-indigo-700">
                                                                Termasuk {k.pulangAwal} Pulang Awal
                                                            </div>
                                                        )}
                                                    </>
                                                ) : (
                                                    <>
                                                        <div className="grid grid-cols-3 gap-2 text-center">
                                                            <div className="bg-blue-50/70 rounded-xl p-2 border border-blue-100">
                                                                <div className="text-[10px] font-bold text-blue-700 uppercase">Di Luar</div>
                                                                <div className="text-lg font-black text-blue-800 mt-0.5">{k.sudahPulang}</div>
                                                            </div>
                                                            <div className="bg-purple-50/80 rounded-xl p-2 border border-purple-100">
                                                                <div className="text-[10px] font-bold text-purple-700 uppercase">Gerbang</div>
                                                                <div className="text-lg font-black text-purple-800 mt-0.5">{k.tibaGerbang}</div>
                                                            </div>
                                                            <div className="bg-emerald-50/80 rounded-xl p-2 border border-emerald-100">
                                                                <div className="text-[10px] font-bold text-emerald-700 uppercase">Kembali</div>
                                                                <div className="text-lg font-black text-emerald-800 mt-0.5">{k.sudahKembali}</div>
                                                            </div>
                                                        </div>
                                                        {k.terlambat > 0 && (
                                                            <div className="mt-2.5 pt-2 border-t border-gray-100 text-[10px] font-bold text-red-600 flex items-center gap-1">
                                                                <AlertTriangle size={11} /> {k.terlambat} Santri Terlambat
                                                            </div>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Tab Navigasi */}
                    <div className="flex bg-gray-100 p-1 rounded-xl mb-6 max-w-md">
                        <button onClick={() => setTabAktif('SANTRI')} className={`flex-1 py-2.5 text-sm font-bold rounded-lg flex justify-center items-center gap-2 transition-all ${tabAktif === 'SANTRI' ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                            <Users size={18} /> {showShareColumn ? `E-Tiket & Status (${scopedTiket.length})` : `Status Santri (${scopedTiket.length})`}
                        </button>
                        <button onClick={() => setTabAktif('KONSULAT')} className={`flex-1 py-2.5 text-sm font-bold rounded-lg flex justify-center items-center gap-2 transition-all ${tabAktif === 'KONSULAT' ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                            <Bus size={18} /> Rombongan Konsulat ({scopedKonsulat.length})
                        </button>
                    </div>

                    {/* TAB 1: E-TIKET & STATUS */}
                    {tabAktif === 'SANTRI' && (
                        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
                            <div className="p-4 border-b border-gray-200 flex flex-col lg:flex-row gap-3 justify-between">
                                <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 flex-1">
                                    <div className="relative flex-1 min-w-[200px] max-w-xs">
                                        <input
                                            type="text"
                                            placeholder={isAdmin || isScopedKelasSaya ? 'Cari nama, kota, kode tiket...' : 'Cari nama atau kota...'}
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500"
                                        />
                                        <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
                                    </div>
                                    {(!isScopedKelasSaya || daftarKelasUnik.length > 1) && (
                                        <select value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)} className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700">
                                            <option value="SEMUA">{isScopedKelasSaya ? 'Semua Kelas Bimbingan' : 'Semua Kelas'}</option>
                                            {daftarKelasUnik.map(k => <option key={k} value={k}>Kelas {k}</option>)}
                                        </select>
                                    )}
                                    <select value={filterJalur} onChange={(e) => setFilterJalur(e.target.value)} className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700">
                                        <option value="SEMUA">Semua Jalur</option>
                                        <option value="KONSULAT">Rombongan Konsulat</option>
                                        <option value="MANDIRI">Jemput Orang Tua</option>
                                    </select>
                                    <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700">
                                        <option value="SEMUA">Semua Status</option>
                                        <option value="BELUM_PULANG">Belum Pulang</option>
                                        <option value="SIAP_PULANG">Siap Pulang</option>
                                        <option value="SUDAH_PULANG">Sudah Pulang (Semua)</option>
                                        <option value="PULANG_AWAL">Hanya Pulang Awal</option>
                                        <option value="TIBA_DI_GERBANG">Tiba di Gerbang</option>
                                        <option value="SUDAH_KEMBALI">Sudah Kembali</option>
                                        <option value="TERLAMBAT">Terlambat Kembali</option>
                                    </select>
                                </div>
                                <button onClick={handleExportExcel} className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors">
                                    <FileSpreadsheet size={16} /> Ekspor Excel
                                </button>
                            </div>

                            <div className="overflow-x-auto">
                                <table className={`w-full text-sm text-left ${showShareColumn ? 'min-w-[950px]' : 'min-w-[720px]'}`}>
                                    <thead className="text-[11px] text-gray-500 uppercase tracking-wider bg-gray-50 border-b select-none">
                                        <tr>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('nama_santri')}><div className="flex items-center gap-1.5">Santri {getSortIcon('nama_santri')}</div></th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('kelas')}><div className="flex items-center gap-1.5">Kelas {getSortIcon('kelas')}</div></th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('kota_asal')}><div className="flex items-center gap-1.5">Kota Asal {getSortIcon('kota_asal')}</div></th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('jalur')}><div className="flex items-center gap-1.5">Jalur Perpulangan {getSortIcon('jalur')}</div></th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('status')}><div className="flex items-center gap-1.5">Status Terkini {getSortIcon('status')}</div></th>
                                            {showShareColumn && <th className="px-5 py-3.5 text-right">Bagikan E-Tiket</th>}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {isLoadingData ? (
                                            <tr><td colSpan={showShareColumn ? 6 : 5} className="py-12 text-center text-gray-500"><Loader2 className="w-7 h-7 animate-spin mx-auto text-emerald-500 mb-2" /> Memuat data...</td></tr>
                                        ) : currentTiket.length === 0 ? (
                                            <tr><td colSpan={showShareColumn ? 6 : 5} className="py-10 text-center text-gray-500">Data santri tidak ditemukan pada filter ini.</td></tr>
                                        ) : currentTiket.map((item) => {
                                            const allow = canAccessTiketDanWa(item);
                                            const waHref = allow ? getWaTiketLink(item) : null;
                                            return (
                                                <tr key={item.id} className="border-b border-gray-50 hover:bg-emerald-50/30">
                                                    <td className="px-5 py-3.5">
                                                        <div className="font-bold text-gray-900">{item.nama_santri}</div>
                                                        {allow && <div className="text-xs text-emerald-700 mt-0.5 font-mono font-bold">{item.kode_tiket}</div>}
                                                    </td>
                                                    <td className="px-5 py-3.5 font-bold text-gray-700">{item.kelas !== '-' ? `Kelas ${item.kelas}` : '-'}</td>
                                                    <td className="px-5 py-3.5 text-gray-700 font-medium">{item.kota_asal}</td>
                                                    <td className="px-5 py-3.5">
                                                        {item.nama_konsulat ? (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-xs font-bold"><Bus size={13} /> {item.nama_konsulat}</span>
                                                        ) : (
                                                            <span className="text-xs text-gray-500 font-medium">Jemput Orang Tua</span>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3.5">{getStatusBadge(item.status, item.is_terlambat)}</td>
                                                    {showShareColumn && (
                                                        <td className="px-5 py-3.5 text-right">
                                                            {allow ? (
                                                                <div className="inline-flex items-center gap-2">
                                                                    <button
                                                                        onClick={() => setQrPreview({ kode: item.kode_tiket, judul: item.nama_santri, subjudul: `Kelas ${item.kelas} • ${item.kota_asal}`, tipe: 'SANTRI', item })}
                                                                        className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                                                                    >
                                                                        <QrCode size={14} /> Kartu QR
                                                                    </button>
                                                                    {waHref ? (
                                                                        <a href={waHref} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors shadow-sm" title={`Kirim pesan lengkap & link QR ke WA Wali (${item.nama_wali})`}>
                                                                            <MessageCircle size={14} /> Kirim WA
                                                                        </a>
                                                                    ) : (
                                                                        <span className="text-[10px] text-gray-400 italic px-2">No. WA kosong</span>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <span className="text-[11px] text-gray-400 italic">Khusus Walikelas</span>
                                                            )}
                                                        </td>
                                                    )}
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            <PaginationControls
                                currentPage={safeCurrentPage}
                                totalPages={totalPages}
                                totalItems={sortedTiket.length}
                                itemsPerPage={itemsPerPage}
                                onPageChange={setCurrentPage}
                                onItemsPerPageChange={setItemsPerPage}
                            />
                        </div>
                    )}

                    {/* TAB 2: ROMBONGAN KONSULAT */}
                    {tabAktif === 'KONSULAT' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {isLoadingData ? (
                                <div className="col-span-full bg-white border border-gray-200 rounded-2xl p-10 text-center text-gray-500 text-sm">
                                    <Loader2 className="w-7 h-7 animate-spin mx-auto text-emerald-500 mb-2" /> Memuat rombongan konsulat...
                                </div>
                            ) : scopedKonsulat.length === 0 ? (
                                <div className="col-span-full bg-white border border-gray-200 rounded-2xl p-10 text-center text-gray-500 text-sm">
                                    {isScopedKelasSaya ? (
                                        <p>Belum ada santri kelas <strong>{kelasBimbingan.join(', ') || '-'}</strong> yang terdaftar pada rombongan konsulat.</p>
                                    ) : <p>Belum ada rombongan konsulat pada periode ini.</p>}
                                </div>
                            ) : scopedKonsulat.map(k => {
                                const anggota = dataTiket.filter(t => t.konsulat_id === k.id).sort((a, b) => compareKelas(a.kelas, b.kelas) || a.nama_santri.localeCompare(b.nama_santri, 'id'));
                                const anggotaKelasSaya = isWalikelas ? anggota.filter(a => kelasBimbingan.includes(a.kelas)) : [];
                                const basisStats = isScopedKelasSaya ? anggotaKelasSaya : anggota;
                                const siapAtauKeluar = basisStats.filter(a => ['SIAP_PULANG', 'SUDAH_PULANG', 'PULANG_AWAL', 'TIBA_DI_GERBANG', 'SUDAH_KEMBALI'].includes(a.status)).length;
                                const sudahKembaliCount = basisStats.filter(a => a.status === 'SUDAH_KEMBALI').length;
                                const allowPj = canContactPj(k.id);
                                const waPjHref = allowPj ? getWaPjLink(k, anggota.length) : null;

                                return (
                                    <div key={k.id} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-emerald-300 transition-colors">
                                        <div>
                                            {canAccessKonsulatMaster && (
                                                <span className="text-[10px] font-mono font-black px-2 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-100">{k.kode_konsulat}</span>
                                            )}
                                            <h4 className={`font-black text-gray-800 text-lg ${canAccessKonsulatMaster ? 'mt-1.5' : ''}`}>{k.nama_rombongan}</h4>
                                            <div className="text-xs text-gray-600 space-y-1 mt-2 mb-3">
                                                <div>PJ / Koordinator: <strong>{k.pj_nama || '-'}</strong></div>
                                                {allowPj && k.pj_wa && <div className="flex items-center gap-1.5 text-gray-500"><Phone size={12} /> {k.pj_wa}</div>}
                                                {isWalikelas && anggotaKelasSaya.length > 0 && (
                                                    <div className="pt-1">
                                                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[10px] font-bold">
                                                            {anggotaKelasSaya.length} Santri Kelas Anda
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                            {isWalikelas && anggotaKelasSaya.length > 0 && (
                                                <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-2.5 mb-3 space-y-1">
                                                    <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-wide">Santri Kelas Anda:</div>
                                                    {anggotaKelasSaya.slice(0, 3).map(s => (
                                                        <div key={s.id} className="text-xs text-gray-700 flex items-center justify-between gap-2">
                                                            <span className="font-medium truncate">{s.nama_santri}</span>
                                                            <span className="text-[9px] font-black text-gray-500 shrink-0 uppercase">{s.status.replace(/_/g, ' ')}</span>
                                                        </div>
                                                    ))}
                                                    {anggotaKelasSaya.length > 3 && <div className="text-[10px] font-bold text-emerald-700 pt-0.5">+ {anggotaKelasSaya.length - 3} santri lainnya</div>}
                                                </div>
                                            )}
                                            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 grid grid-cols-3 gap-2 text-center mb-4">
                                                <div><div className="text-[10px] font-bold text-gray-400 uppercase">{isScopedKelasSaya ? 'Kelas Anda' : 'Total'}</div><div className="text-base font-black text-gray-800">{basisStats.length}</div></div>
                                                <div><div className="text-[10px] font-bold text-amber-600 uppercase">Siap/Keluar</div><div className="text-base font-black text-blue-700">{siapAtauKeluar}</div></div>
                                                <div><div className="text-[10px] font-bold text-emerald-600 uppercase">Kembali</div><div className="text-base font-black text-emerald-700">{sudahKembaliCount}</div></div>
                                            </div>
                                        </div>

                                        {canAccessKonsulatMaster ? (
                                            <div className="space-y-2 pt-2 border-t border-gray-100">
                                                <button onClick={() => bukaModalAnggotaKonsulat(k)} className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors">
                                                    <Eye size={14} /> Lihat Anggota ({anggota.length})
                                                </button>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <button
                                                        onClick={() => setQrPreview({ kode: k.kode_konsulat, judul: k.nama_rombongan, subjudul: `PJ: ${k.pj_nama || '-'} (${anggota.length} Santri)`, tipe: 'KONSULAT', item: k })}
                                                        className="py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                                                    >
                                                        <QrCode size={14} /> QR Master
                                                    </button>
                                                    {waPjHref ? (
                                                        <a
                                                            href={waPjHref}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="py-2 px-3 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                                                            title={`Kirim pesan lengkap & link QR Master ke WA PJ (${k.pj_nama || k.pj_wa})`}
                                                        >
                                                            <MessageCircle size={14} /> Kirim WA PJ
                                                        </a>
                                                    ) : (
                                                        <span className="py-2 px-3 bg-gray-50 text-gray-400 border border-dashed border-gray-200 rounded-xl text-[11px] italic flex items-center justify-center">
                                                            No. WA PJ kosong
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="pt-2 border-t border-gray-100 flex items-center gap-2">
                                                <button onClick={() => bukaModalAnggotaKonsulat(k)} className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors">
                                                    <Eye size={14} /> Lihat Anggota ({isScopedKelasSaya ? anggotaKelasSaya.length : anggota.length})
                                                </button>
                                                {waPjHref && (
                                                    <a href={waPjHref} target="_blank" rel="noopener noreferrer" className="py-2 px-3 bg-green-50 hover:bg-green-100 text-green-700 border border-green-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors shrink-0">
                                                        <MessageCircle size={14} /> WA PJ
                                                    </a>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            )}

            {/* MODAL DETAIL ANGGOTA KONSULAT */}
            {activeKonsulatDetail && createPortal(
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gray-900/65 backdrop-blur-sm animate-fade-in" onClick={() => setKonsulatDetail(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[88vh] animate-slide-up" onClick={(e) => e.stopPropagation()}>
                        <div className="px-5 md:px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-start justify-between gap-3">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {canAccessKonsulatMaster && <span className="text-[10px] font-mono font-black px-2 py-0.5 bg-blue-100 text-blue-700 rounded">{activeKonsulatDetail.kode_konsulat}</span>}
                                    <span className="text-[11px] font-bold text-gray-500">{periodeAktifObj?.nama_periode}</span>
                                </div>
                                <h3 className="font-black text-gray-900 text-lg mt-1">{activeKonsulatDetail.nama_rombongan}</h3>
                                <div className="text-xs text-gray-600 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <span>PJ: <strong>{activeKonsulatDetail.pj_nama || '-'}</strong></span>
                                    {canContactPj(activeKonsulatDetail.id) && activeKonsulatDetail.pj_wa && <span className="inline-flex items-center gap-1"><Phone size={11} /> {activeKonsulatDetail.pj_wa}</span>}
                                </div>
                            </div>
                            <button onClick={() => setKonsulatDetail(null)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded-lg transition-colors shrink-0"><X size={20} /></button>
                        </div>

                        <div className="p-4 border-b border-gray-100 bg-white space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                {isWalikelas && kelasBimbingan.length > 0 && (
                                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl w-fit">
                                        Santri Kelas {kelasBimbingan.join(', ')} ({anggotaKelasSayaModal.length})
                                    </span>
                                )}
                                <div className="flex items-center gap-2 sm:ml-auto">
                                    {!canAccessKonsulatMaster && getWaPjLink(activeKonsulatDetail, semuaAnggotaModal.length) && (
                                        <a href={getWaPjLink(activeKonsulatDetail, semuaAnggotaModal.length)} target="_blank" rel="noopener noreferrer" className="px-3 py-2 bg-green-50 hover:bg-green-100 text-green-700 border border-green-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors"><MessageCircle size={14} /> WA PJ</a>
                                    )}
                                    <button
                                        onClick={() => handleExportExcelAnggotaKonsulat(activeKonsulatDetail, activeAnggotaBase, isWalikelas ? `Kelas ${kelasBimbingan.join(', ')}` : 'Semua Anggota')}
                                        disabled={activeAnggotaBase.length === 0}
                                        className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                                    >
                                        <FileSpreadsheet size={14} /> Export Excel
                                    </button>
                                </div>
                            </div>
                            <div className="relative">
                                <input
                                    type="text"
                                    placeholder={isAdmin || isWalikelas ? 'Cari nama santri, kelas, kota asal, atau kode tiket...' : 'Cari nama santri, kelas, atau kota asal...'}
                                    value={searchAnggotaModal}
                                    onChange={(e) => setSearchAnggotaModal(e.target.value)}
                                    className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                                />
                                <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
                            </div>
                        </div>

                        <div className="p-4 overflow-y-auto flex-1 bg-gray-50/50 space-y-2">
                            {filteredAnggotaModal.length === 0 ? (
                                <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-xs text-gray-500">
                                    {activeAnggotaBase.length === 0
                                        ? (isWalikelas
                                            ? `Tidak ada santri kelas ${kelasBimbingan.join(', ') || '-'} di rombongan ini.`
                                            : 'Belum ada santri yang terdaftar di rombongan ini.')
                                        : 'Anggota tidak ditemukan.'}
                                </div>
                            ) : filteredAnggotaModal.map((item, idx) => {
                                const allow = canAccessTiketDanWa(item);
                                const waWaliHref = allow ? getWaTiketLink(item) : null;
                                return (
                                    <div key={item.id} className="bg-white p-3.5 rounded-xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="flex items-start gap-3 min-w-0">
                                            <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-500 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">{idx + 1}</span>
                                            <div className="min-w-0">
                                                <div className="font-bold text-sm text-gray-900">{item.nama_santri}</div>
                                                <div className="text-[11px] text-gray-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                                    <span className="font-bold text-gray-700">Kelas {item.kelas}</span>
                                                    <span>•</span><span>{item.kota_asal}</span>
                                                    {allow && <><span>•</span><span className="font-mono text-emerald-700 font-bold">{item.kode_tiket}</span></>}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2 sm:justify-end shrink-0 pl-9 sm:pl-0">
                                            {getStatusBadge(item.status, item.is_terlambat)}
                                            {allow && (
                                                <>
                                                    <button
                                                        onClick={() => setQrPreview({ kode: item.kode_tiket, judul: item.nama_santri, subjudul: `Kelas ${item.kelas} • ${item.kota_asal}`, tipe: 'SANTRI', item })}
                                                        className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                                                    >
                                                        <QrCode size={13} /> QR
                                                    </button>
                                                    {waWaliHref && (
                                                        <a href={waWaliHref} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors"><MessageCircle size={13} /> WA Wali</a>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
                            <span className="text-xs text-gray-500">Menampilkan <strong className="text-gray-800">{filteredAnggotaModal.length}</strong> dari <strong className="text-gray-800">{activeAnggotaBase.length}</strong> santri</span>
                            <button onClick={() => setKonsulatDetail(null)} className="px-4 py-2 text-xs font-bold text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 rounded-xl transition-colors">Tutup</button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL PREVIEW QR (SANTRI & QR MASTER KONSULAT) */}
            {qrPreview && canViewQrPreview && createPortal(
                <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm animate-fade-in" onClick={() => setQrPreview(null)}>
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden text-center animate-slide-up" onClick={(e) => e.stopPropagation()}>
                        <div className={`px-6 py-4 border-b flex items-center justify-between ${isPreviewKonsulat ? 'bg-blue-50 border-blue-100' : 'bg-emerald-50 border-emerald-100'}`}>
                            <span className={`text-xs font-black uppercase tracking-wider ${isPreviewKonsulat ? 'text-blue-700' : 'text-emerald-700'}`}>
                                {isPreviewKonsulat ? 'QR Master Konsulat' : 'E-Tiket Perpulangan Santri'}
                            </span>
                            <button onClick={() => setQrPreview(null)} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
                        </div>
                        <div className="p-6">
                            <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-gray-200 inline-block mb-4">
                                <img
                                    src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=10&data=${encodeURIComponent(qrPreview.kode)}`}
                                    alt={qrPreview.kode}
                                    className="w-52 h-52 mx-auto"
                                />
                            </div>
                            <div className="font-mono font-black text-xl text-gray-900 tracking-wider">{qrPreview.kode}</div>
                            <div className="font-bold text-base text-gray-800 mt-1">{qrPreview.judul}</div>
                            <div className="text-xs text-gray-500 mt-0.5">{qrPreview.subjudul}</div>

                            {!isPreviewKonsulat && qrPreview.item?.nama_konsulat && (
                                <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold">
                                    <Bus size={13} /> {qrPreview.item.nama_konsulat}
                                </div>
                            )}

                            {previewPhone && previewPhone !== '-' && (
                                <div className="mt-4 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                    <span className="text-gray-500">{previewPhoneLabel}: <strong className="text-gray-800 font-mono">{previewPhone}</strong></span>
                                    <button
                                        type="button"
                                        onClick={() => handleCopyText(previewPhone, `Nomor ${previewPhoneLabel} (${previewPhone}) disalin.`)}
                                        className="px-2 py-1 bg-white border border-gray-200 hover:bg-emerald-50 text-emerald-700 rounded-lg font-bold inline-flex items-center gap-1"
                                    >
                                        <Copy size={12} /> Salin
                                    </button>
                                </div>
                            )}

                            <div className="mt-5 space-y-3">
                                <button
                                    type="button"
                                    onClick={handleDownloadQR}
                                    disabled={isDownloadingQr}
                                    className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-60"
                                >
                                    {isDownloadingQr ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                                    {isDownloadingQr ? 'Menyiapkan PNG...' : 'Unduh Gambar QR (PNG)'}
                                </button>

                                {previewPublicUrl && (
                                    <button
                                        type="button"
                                        onClick={() => handleCopyText(previewPublicUrl, `Link ${isPreviewKonsulat ? 'QR Master rombongan' : 'e-tiket pribadi'} disalin ke clipboard.`)}
                                        className="text-xs font-bold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1.5"
                                    >
                                        <Link2 size={13} /> {isPreviewKonsulat ? 'Salin link QR Master' : 'Salin link e-tiket'}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {noticeMsg && createPortal(
                <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[100000] max-w-sm w-[92vw] px-4 py-3 bg-gray-900 text-white text-xs font-semibold rounded-2xl shadow-xl border border-gray-700 flex items-center justify-between gap-3">
                    <span>{noticeMsg}</span>
                    <button onClick={() => setNoticeMsg('')} className="text-gray-400 hover:text-white shrink-0"><X size={14} /></button>
                </div>,
                document.body
            )}
        </div>
    );
};

export default MonitoringLiburan;
