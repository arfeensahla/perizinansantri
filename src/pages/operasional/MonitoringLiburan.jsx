import React, { useState, useEffect, useContext, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
    Calendar, Bus, QrCode, Users, Search, CheckCircle2, Clock,
    ShieldCheck, ClipboardCheck, Home, AlertTriangle, Loader2,
    RefreshCw, FileSpreadsheet, Phone, MessageCircle, X, Download,
    ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Eye, Share2, Copy, Link2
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

const sortTiketData = (data, config) => {
    return [...data].sort((a, b) => {
        let comparison = 0;

        if (config.key === 'kelas') {
            comparison = compareKelas(a.kelas, b.kelas);
        } else if (config.key === 'status') {
            comparison = (STATUS_ORDER[a.status] || 99) - (STATUS_ORDER[b.status] || 99);
        } else if (config.key === 'jalur') {
            const valA = a.nama_konsulat || 'Jemput Orang Tua';
            const valB = b.nama_konsulat || 'Jemput Orang Tua';
            comparison = valA.localeCompare(valB, 'id');
        } else {
            const valA = String(a[config.key] || '');
            const valB = String(b[config.key] || '');
            comparison = valA.localeCompare(valB, 'id', { numeric: true });
        }

        if (comparison === 0 && config.key !== 'nama_santri') {
            return String(a.nama_santri || '').localeCompare(String(b.nama_santri || ''), 'id');
        }

        return config.direction === 'asc' ? comparison : -comparison;
    });
};

const PaginationControls = ({ currentPage, totalPages, totalItems, itemsPerPage, onPageChange, onItemsPerPageChange }) => {
    const [inputPage, setInputPage] = useState(currentPage);

    useEffect(() => {
        setInputPage(currentPage);
    }, [currentPage]);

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
                <div>
                    Menampilkan <span className="font-bold text-gray-900">{startItem}-{endItem}</span> dari{' '}
                    <span className="font-bold text-gray-900">{totalItems}</span> data
                </div>
                <div className="flex items-center gap-2 border-l border-gray-300 pl-4">
                    <span className="hidden sm:inline">Per halaman:</span>
                    <select
                        value={itemsPerPage}
                        onChange={(e) => {
                            onItemsPerPageChange(Number(e.target.value));
                            onPageChange(1);
                        }}
                        className="px-2 py-1.5 border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-700 font-bold shadow-sm"
                    >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                        <option value={100}>100</option>
                    </select>
                </div>
            </div>
            <div className="flex items-center gap-1.5">
                <button
                    onClick={() => onPageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
                >
                    <ChevronLeft size={16} />
                </button>
                <div className="text-xs font-medium text-gray-600 px-2 flex items-center gap-2">
                    <span className="hidden sm:inline">Halaman</span>
                    <input
                        type="number"
                        value={inputPage}
                        onChange={(e) => setInputPage(e.target.value)}
                        onBlur={handlePageSubmit}
                        onKeyDown={handlePageSubmit}
                        className="w-12 px-1 py-1.5 text-center border border-gray-300 rounded-lg text-gray-900 font-bold focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 shadow-inner [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        min={1}
                        max={totalPages}
                        title="Ketik lalu Enter"
                    />
                    <span>dari <span className="font-bold text-gray-900">{totalPages}</span></span>
                </div>
                <button
                    onClick={() => onPageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
                >
                    <ChevronRight size={16} />
                </button>
            </div>
        </div>
    );
};

const MonitoringLiburan = () => {
    const { user } = useContext(AuthContext);
    const isAdmin = user?.role === 'ADMIN';
    const isSekretaris = user?.role === 'SEKRETARIS_MUDIR';
    const isWalikelas = user?.role === 'WALIKELAS';
    const showShareColumn = isAdmin || isWalikelas;

    // --- State Periode ---
    const [listPeriode, setListPeriode] = useState([]);
    const [selectedPeriodeId, setSelectedPeriodeId] = useState('');
    const [isLoadingPeriode, setIsLoadingPeriode] = useState(true);

    // --- State Data ---
    const [tabAktif, setTabAktif] = useState('SANTRI'); // 'SANTRI' | 'KONSULAT'
    const [dataTiket, setDataTiket] = useState([]);
    const [dataKonsulat, setDataKonsulat] = useState([]);
    const [isLoadingData, setIsLoadingData] = useState(false);

    // --- State Kelas Bimbingan (Khusus Walikelas) ---
    const [kelasBimbingan, setKelasBimbingan] = useState([]);
    const [hanyaKelasSaya, setHanyaKelasSaya] = useState(true);

    // --- Filter ---
    const [searchQuery, setSearchQuery] = useState('');
    const [filterKelas, setFilterKelas] = useState('SEMUA');
    const [filterStatus, setFilterStatus] = useState('SEMUA');
    const [filterJalur, setFilterJalur] = useState('SEMUA');

    // --- State Sorting & Pagination ---
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const [sortConfig, setSortConfig] = useState({ key: 'nama_santri', direction: 'asc' });

    // --- Modal Detail Anggota Rombongan Konsulat ---
    const [konsulatDetail, setKonsulatDetail] = useState(null);
    const [tabAnggotaModal, setTabAnggotaModal] = useState('KELAS_SAYA'); // 'KELAS_SAYA' | 'SEMUA'
    const [searchAnggotaModal, setSearchAnggotaModal] = useState('');

    // --- Preview QR & Share State ---
    const [qrPreview, setQrPreview] = useState(null);
    const [busyTiketId, setBusyTiketId] = useState(null);
    const [noticeMsg, setNoticeMsg] = useState('');
    const qrBlobCacheRef = useRef(new Map());
    const noticeTimerRef = useRef(null);

    const showNotice = (msg) => {
        setNoticeMsg(msg);
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(() => setNoticeMsg(''), 6000);
    };

    useEffect(() => {
        return () => {
            if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        };
    }, []);

    useEffect(() => {
        fetchPeriode();
        if (isWalikelas && user?.id) {
            fetchKelasWalikelas(user.id);
        }
    }, [user]);

    useEffect(() => {
        setKonsulatDetail(null);
        setQrPreview(null);
        qrBlobCacheRef.current.clear();
        if (selectedPeriodeId) {
            fetchDetailPeriode(selectedPeriodeId);
        } else {
            setDataTiket([]);
            setDataKonsulat([]);
        }
    }, [selectedPeriodeId]);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, filterKelas, filterStatus, filterJalur, selectedPeriodeId, hanyaKelasSaya]);

    const fetchKelasWalikelas = async (userId) => {
        try {
            const { data } = await supabase
                .from('kelas')
                .select('id, nama_kelas')
                .eq('wali_kelas_id', userId);

            if (data && data.length > 0) {
                setKelasBimbingan(data.map(k => k.nama_kelas));
            }
        } catch (err) {
            console.error('Gagal memuat kelas bimbingan:', err);
        }
    };

    const fetchPeriode = async () => {
        setIsLoadingPeriode(true);
        try {
            const { data, error } = await supabase
                .from('periode_liburan')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;
            setListPeriode(data || []);
            if (data && data.length > 0 && !selectedPeriodeId) {
                const aktif = data.find(p => p.is_active) || data[0];
                setSelectedPeriodeId(aktif.id);
            }
        } catch (err) {
            console.error('Gagal memuat periode liburan:', err);
        } finally {
            setIsLoadingPeriode(false);
        }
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
                    santri (
                        id, nama_lengkap, jenis_kelamin, kota_asal, nama_wali, nomor_wa_wali,
                        kelas ( nama_kelas )
                    ),
                    rombongan_konsulat ( id, nama_rombongan, kode_konsulat, pj_nama )
                `)
                .eq('periode_id', periodeId)
                .order('id', { ascending: true })
                .range(from, from + PAGE_SIZE - 1);

            if (error) throw error;
            if (!data || data.length === 0) break;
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
                supabase
                    .from('rombongan_konsulat')
                    .select('*')
                    .eq('periode_id', periodeId)
                    .order('nama_rombongan', { ascending: true })
            ]);

            if (konsulatRes.error) throw konsulatRes.error;

            const formattedTiket = tiketRows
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
                .sort((a, b) => a.nama_santri.localeCompare(b.nama_santri, 'id'));

            setDataTiket(formattedTiket);
            setDataKonsulat(konsulatRes.data || []);
        } catch (err) {
            console.error('Gagal memuat detail monitoring liburan:', err);
        } finally {
            setIsLoadingData(false);
        }
    };

    const periodeAktifObj = listPeriode.find(p => p.id === selectedPeriodeId);
    const hasMissingToken = dataTiket.length > 0 && dataTiket.some(t => !t.token_akses);

    // --- ATURAN HAK AKSES ---
    // Tiket QR, kode tiket, link unduh & WA Wali: hanya ADMIN & WALIKELAS (kelas sendiri)
    const canAccessTiketDanWa = (item) => {
        if (isAdmin) return true;
        if (isWalikelas) return Boolean(item && kelasBimbingan.includes(item.kelas));
        return false;
    };

    // Nomor WA PJ & tombol WA PJ: ADMIN, SEKRETARIS_MUDIR, & WALIKELAS (rombongan yg memuat santri kelasnya)
    const canContactPj = (konsulatId) => {
        if (isAdmin || isSekretaris) return true;
        if (isWalikelas && kelasBimbingan.length > 0) {
            return dataTiket.some(t => t.konsulat_id === konsulatId && kelasBimbingan.includes(t.kelas));
        }
        return false;
    };

    // --- Helper Link E-Tiket Pribadi, WhatsApp & Gambar Kartu QR PNG ---
    const getPublicTicketUrl = (item) => {
        if (!canAccessTiketDanWa(item) || !item?.token_akses) return null;
        const baseUrl = window.location.origin + window.location.pathname.replace(/\/+$/, '');
        return `${baseUrl}/?tiket=${encodeURIComponent(item.token_akses)}`;
    };

    const formatWaNumber = (rawPhone) => {
        if (!rawPhone || rawPhone === '-') return null;
        let cleaned = String(rawPhone).replace(/\D/g, '');
        if (!cleaned) return null;
        if (cleaned.startsWith('0')) cleaned = '62' + cleaned.slice(1);
        else if (!cleaned.startsWith('62')) cleaned = '62' + cleaned;
        return cleaned;
    };

    const buildWaTiketText = (item) => {
        const namaPeriode = periodeAktifObj?.nama_periode || 'Perpulangan Liburan';
        const batasStr = periodeAktifObj?.batas_kembali
            ? new Date(periodeAktifObj.batas_kembali).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }) + ' WIB'
            : '-';
        const jalur = item.nama_konsulat
            ? `Rombongan ${item.nama_konsulat}`
            : 'Penjemputan Orang Tua / Wali';
        const ticketUrl = getPublicTicketUrl(item);

        const bagianLink = ticketUrl
            ? `\n\n*Unduh Kartu QR:*\n${ticketUrl}\n\nMohon klik tautan di atas untuk melihat & mengunduh kartu QR ananda, lalu tunjukkan kepada Panitia dan Pos Security saat penjemputan maupun kedatangan kembali ke pondok. Tautan ini bersifat pribadi, mohon tidak dibagikan ke pihak lain. Terima kasih.`
            : `\n\nMohon tunjukkan kartu QR terlampir kepada Panitia dan Pos Security saat penjemputan maupun kedatangan kembali ke pondok. Terima kasih.`;

        return (
            `Assalamu'alaikum Wr. Wb.\n` +
            `Berikut informasi E-Tiket *${namaPeriode}* untuk ananda:\n\n` +
            `• *Nama:* ${item.nama_santri}\n` +
            `• *Kelas:* ${item.kelas}\n` +
            `• *Kode Tiket:* ${item.kode_tiket}\n` +
            `• *Jalur Pulang:* ${jalur}\n` +
            `• *Batas Kembali:* ${batasStr}` +
            bagianLink
        );
    };

    const getWaTiketLink = (item) => {
        if (!canAccessTiketDanWa(item)) return null;
        const cleaned = formatWaNumber(item?.wa_wali);
        if (!cleaned) return null;
        return `https://wa.me/${cleaned}?text=${encodeURIComponent(buildWaTiketText(item))}`;
    };

    const getWaPjLink = (konsulat) => {
        if (!konsulat?.pj_wa || !canContactPj(konsulat.id)) return null;
        const cleaned = formatWaNumber(konsulat.pj_wa);
        if (!cleaned) return null;

        const labelKode = isAdmin && konsulat.kode_konsulat ? ` (${konsulat.kode_konsulat})` : '';
        const pesan = `Assalamu'alaikum Wr. Wb. Bapak/Ibu PJ *${konsulat.nama_rombongan}*${labelKode}, saya ingin berkoordinasi terkait rombongan santri.`;
        return `https://wa.me/${cleaned}?text=${encodeURIComponent(pesan)}`;
    };

    const getQrCacheKey = (item) => (
        `${periodeAktifObj?.nama_periode || ''}|${item.kode_tiket}|${item.nama_santri}|${item.kelas}|${item.kota_asal}|${item.nama_konsulat || ''}`
    );

    const createPngFile = (pngBlob, item) => {
        const safeName = String(item.nama_santri || 'Santri')
            .replace(/[^\w\s-]/g, '')
            .trim()
            .replace(/\s+/g, '_');
        return new File([pngBlob], `ETiket_${item.kelas}_${safeName}.png`, { type: 'image/png' });
    };

    const generateTiketPngBlob = async (item) => {
        const cacheKey = getQrCacheKey(item);
        if (qrBlobCacheRef.current.has(cacheKey)) {
            return qrBlobCacheRef.current.get(cacheKey);
        }

        const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&margin=16&data=${encodeURIComponent(item.kode_tiket)}`;
        const response = await fetch(qrUrl);
        if (!response.ok) throw new Error('Gagal memuat gambar QR dari server.');
        const blob = await response.blob();
        const imgBitmap = await createImageBitmap(blob);

        const canvas = document.createElement('canvas');
        canvas.width = 500;
        canvas.height = 640;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#ecfdf5';
        ctx.fillRect(0, 0, canvas.width, 80);
        ctx.fillStyle = '#047857';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('E-TIKET PERPULANGAN SANTRI', canvas.width / 2, 42);

        ctx.fillStyle = '#065f46';
        ctx.font = '14px sans-serif';
        ctx.fillText(periodeAktifObj?.nama_periode || 'Pondok Pesantren Modern Al-Islam', canvas.width / 2, 66, 460);

        ctx.drawImage(imgBitmap, 75, 105, 350, 350);
        if (typeof imgBitmap.close === 'function') imgBitmap.close();

        ctx.fillStyle = '#111827';
        ctx.font = 'bold 26px monospace';
        ctx.fillText(item.kode_tiket, canvas.width / 2, 500);

        ctx.fillStyle = '#1f2937';
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText(item.nama_santri, canvas.width / 2, 542, 460);

        ctx.fillStyle = '#6b7280';
        ctx.font = '16px sans-serif';
        ctx.fillText(`Kelas ${item.kelas} • ${item.kota_asal}`, canvas.width / 2, 572, 460);

        if (item.nama_konsulat) {
            ctx.fillStyle = '#1d4ed8';
            ctx.font = 'bold 14px sans-serif';
            ctx.fillText(`Jalur: ${item.nama_konsulat}`, canvas.width / 2, 602, 460);
        }

        const pngBlob = await new Promise((resolve, reject) => {
            canvas.toBlob((result) => {
                if (result) resolve(result);
                else reject(new Error('Gagal membuat file gambar PNG.'));
            }, 'image/png');
        });

        qrBlobCacheRef.current.set(cacheKey, pngBlob);
        return pngBlob;
    };

    useEffect(() => {
        if (qrPreview && canAccessTiketDanWa(qrPreview)) {
            generateTiketPngBlob(qrPreview).catch(() => { });
        }
    }, [qrPreview, selectedPeriodeId]);

    // --- Salin Teks / Link ---
    const handleCopyText = async (text, successLabel) => {
        if (!text) return;
        try {
            await navigator.clipboard.writeText(String(text));
            showNotice(successLabel);
        } catch {
            showNotice(`Gagal menyalin otomatis: ${text}`);
        }
    };

    // --- Alternatif: Bagikan File Gambar QR + Teks via Share Sheet HP ---
    const handleShareWaWithQr = async (item) => {
        if (!canAccessTiketDanWa(item)) return;
        const pesan = buildWaTiketText(item);

        const cachedBlob = qrBlobCacheRef.current.get(getQrCacheKey(item));
        if (cachedBlob && navigator.share && navigator.canShare) {
            const cachedFile = createPngFile(cachedBlob, item);
            if (navigator.canShare({ files: [cachedFile] })) {
                navigator.share({
                    files: [cachedFile],
                    text: pesan,
                    title: `E-Tiket ${item.nama_santri}`
                }).catch((err) => {
                    if (err?.name !== 'AbortError') {
                        showNotice('Menu bagikan tidak bisa dibuka. Gunakan tombol "Kirim WA (Teks + Link QR)".');
                    }
                });
                return;
            }
        }

        setBusyTiketId(item.id);
        try {
            const pngBlob = await generateTiketPngBlob(item);
            const file = createPngFile(pngBlob, item);

            if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    files: [file],
                    text: pesan,
                    title: `E-Tiket ${item.nama_santri}`
                });
                return;
            }

            showNotice('Browser tidak mendukung lampir file otomatis. Gunakan tombol "Kirim WA (Teks + Link QR)" atau "Unduh PNG".');
        } catch (err) {
            if (err?.name === 'AbortError') return;
            if (err?.name === 'NotAllowedError') {
                showNotice('Kartu QR siap. Ketuk tombol Bagikan sekali lagi.');
                return;
            }
            console.error('Gagal membagikan QR:', err);
            showNotice('Gagal membuka menu bagikan otomatis. Gunakan tombol "Kirim WA (Teks + Link QR)".');
        } finally {
            setBusyTiketId(null);
        }
    };

    // --- Modal Detail Anggota Konsulat ---
    const bukaModalAnggotaKonsulat = (konsulat, anggotaKelasSayaCount) => {
        setKonsulatDetail(konsulat);
        setSearchAnggotaModal('');
        if (isWalikelas && kelasBimbingan.length > 0 && anggotaKelasSayaCount > 0) {
            setTabAnggotaModal('KELAS_SAYA');
        } else {
            setTabAnggotaModal('SEMUA');
        }
    };

    const handleExportExcelAnggotaKonsulat = (konsulat, listAnggota, cakupanLabel) => {
        if (listAnggota.length === 0) return alert('Tidak ada data anggota untuk diekspor.');

        const allowPjInfo = canContactPj(konsulat.id);
        const fmtWaktu = (val) => val ? new Date(val).toLocaleString('id-ID') : '-';

        const metaRows = [
            ['DAFTAR ANGGOTA ROMBONGAN KONSULAT'],
            ['Periode Liburan', periodeAktifObj?.nama_periode || '-'],
            ['Nama Rombongan', konsulat.nama_rombongan || '-']
        ];
        if (isAdmin) {
            metaRows.push(['Kode QR Master', konsulat.kode_konsulat || '-']);
        }
        metaRows.push(['Koordinator / PJ', konsulat.pj_nama || '-']);
        if (allowPjInfo) {
            metaRows.push(['No. WA PJ', konsulat.pj_wa || '-']);
        }
        metaRows.push(
            ['Cakupan Data', cakupanLabel],
            ['Jumlah Anggota', `${listAnggota.length} Santri`],
            []
        );

        const headerRow = showShareColumn
            ? [
                'No', 'Kode Tiket', 'Nama Santri', 'Kelas', 'Jenis Kelamin',
                'Kota Asal', 'No. WA Wali', 'Status Terkini',
                'Scan Panitia Pulang', 'Scan Security Pulang',
                'Scan Security Kembali', 'Scan Panitia Kembali', 'Keterangan Kembali'
            ]
            : [
                'No', 'Nama Santri', 'Kelas', 'Jenis Kelamin',
                'Kota Asal', 'Status Terkini',
                'Scan Panitia Pulang', 'Scan Security Pulang',
                'Scan Security Kembali', 'Scan Panitia Kembali', 'Keterangan Kembali'
            ];

        const dataRows = listAnggota.map((t, idx) => {
            const allowAccess = canAccessTiketDanWa(t);
            const ketKembali = t.is_terlambat ? 'TERLAMBAT' : (t.waktu_scan_security_kembali ? 'TEPAT WAKTU' : '-');
            if (showShareColumn) {
                return [
                    idx + 1,
                    allowAccess ? t.kode_tiket : '-',
                    t.nama_santri,
                    t.kelas,
                    t.gender,
                    t.kota_asal,
                    allowAccess ? t.wa_wali : '-',
                    t.status.replace(/_/g, ' '),
                    fmtWaktu(t.waktu_scan_panitia_pulang),
                    fmtWaktu(t.waktu_scan_security_pulang),
                    fmtWaktu(t.waktu_scan_security_kembali),
                    fmtWaktu(t.waktu_scan_panitia_kembali),
                    ketKembali
                ];
            }
            return [
                idx + 1,
                t.nama_santri,
                t.kelas,
                t.gender,
                t.kota_asal,
                t.status.replace(/_/g, ' '),
                fmtWaktu(t.waktu_scan_panitia_pulang),
                fmtWaktu(t.waktu_scan_security_pulang),
                fmtWaktu(t.waktu_scan_security_kembali),
                fmtWaktu(t.waktu_scan_panitia_kembali),
                ketKembali
            ];
        });

        const ws = XLSX.utils.aoa_to_sheet([...metaRows, headerRow, ...dataRows]);
        ws['!cols'] = showShareColumn
            ? [
                { wch: 5 }, { wch: 14 }, { wch: 28 }, { wch: 10 }, { wch: 13 },
                { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 20 }, { wch: 20 },
                { wch: 20 }, { wch: 20 }, { wch: 16 }
            ]
            : [
                { wch: 5 }, { wch: 28 }, { wch: 10 }, { wch: 13 },
                { wch: 18 }, { wch: 18 }, { wch: 20 }, { wch: 20 },
                { wch: 20 }, { wch: 20 }, { wch: 16 }
            ];

        const wb = XLSX.utils.book_new();
        const sheetName = String(konsulat.nama_rombongan || 'Anggota')
            .replace(/[\\/?*[\]:]/g, ' ')
            .trim()
            .slice(0, 31) || 'Anggota';
        XLSX.utils.book_append_sheet(wb, ws, sheetName);

        const safeFileName = String(konsulat.nama_rombongan || 'Konsulat')
            .replace(/[^\w\s-]/g, '')
            .trim()
            .replace(/\s+/g, '_');
        const safeCakupan = String(cakupanLabel).replace(/[^\w]/g, '_');
        const prefixKode = isAdmin ? `${konsulat.kode_konsulat}_` : '';

        XLSX.writeFile(wb, `Anggota_${prefixKode}${safeFileName}_${safeCakupan}.xlsx`);
    };

    // --- Download Kartu QR PNG ---
    const handleDownloadQR = async () => {
        if (!qrPreview || !canAccessTiketDanWa(qrPreview)) return;
        setBusyTiketId(qrPreview.id);
        try {
            const pngBlob = await generateTiketPngBlob(qrPreview);
            const url = URL.createObjectURL(pngBlob);
            const link = document.createElement('a');
            link.download = `ETiket_${qrPreview.kelas}_${String(qrPreview.nama_santri).replace(/[^\w\s-]/g, '').replace(/\s+/g, '_')}.png`;
            link.href = url;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch {
            alert('Gagal mengunduh gambar QR. Pastikan koneksi internet stabil.');
        } finally {
            setBusyTiketId(null);
        }
    };

    // --- Helper Sorting ---
    const handleSort = (key) => {
        let direction = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
        setSortConfig({ key, direction });
        setCurrentPage(1);
    };

    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return <div className="w-4 h-4 opacity-20"><ChevronUp size={16} /></div>;
        return sortConfig.direction === 'asc'
            ? <ChevronUp size={16} className="text-emerald-600" />
            : <ChevronDown size={16} className="text-emerald-600" />;
    };

    // --- Basis Data Sesuai Scope Walikelas vs Umum ---
    const isScopedKelasSaya = isWalikelas && hanyaKelasSaya && kelasBimbingan.length > 0;

    const scopedTiket = isScopedKelasSaya
        ? dataTiket.filter(t => kelasBimbingan.includes(t.kelas))
        : dataTiket;

    const scopedKonsulat = isScopedKelasSaya
        ? dataKonsulat.filter(k =>
            dataTiket.some(t => t.konsulat_id === k.id && kelasBimbingan.includes(t.kelas))
        )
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

    const daftarKelasUnik = [...new Set(scopedTiket.map(t => t.kelas))]
        .filter(k => k !== '-')
        .sort(compareKelas);

    const filteredTiket = scopedTiket.filter(t => {
        const q = searchQuery.toLowerCase();
        const matchSearch =
            t.nama_santri.toLowerCase().includes(q) ||
            (canAccessTiketDanWa(t) && String(t.kode_tiket || '').toLowerCase().includes(q)) ||
            t.kota_asal.toLowerCase().includes(q);
        const matchKelas = filterKelas === 'SEMUA' || t.kelas === filterKelas;
        const matchStatus = filterStatus === 'SEMUA'
            || (filterStatus === 'TERLAMBAT' ? t.is_terlambat
                : filterStatus === 'SUDAH_PULANG' ? ['SUDAH_PULANG', 'PULANG_AWAL'].includes(t.status)
                    : t.status === filterStatus);
        const matchJalur =
            filterJalur === 'SEMUA' ||
            (filterJalur === 'KONSULAT' && t.konsulat_id !== null) ||
            (filterJalur === 'MANDIRI' && t.konsulat_id === null);

        return matchSearch && matchKelas && matchStatus && matchJalur;
    });

    const sortedTiket = sortTiketData(filteredTiket, sortConfig);
    const totalPages = Math.ceil(sortedTiket.length / itemsPerPage) || 1;
    const safeCurrentPage = Math.min(currentPage, totalPages);
    const currentTiket = sortedTiket.slice((safeCurrentPage - 1) * itemsPerPage, safeCurrentPage * itemsPerPage);

    const handleExportExcel = () => {
        if (sortedTiket.length === 0) return alert('Tidak ada data untuk diekspor.');
        const rows = sortedTiket.map((t, idx) => {
            const allowAccess = canAccessTiketDanWa(t);
            return {
                'No': idx + 1,
                ...(showShareColumn ? { 'Kode Tiket': allowAccess ? t.kode_tiket : '-' } : {}),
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
                ...(showShareColumn ? { 'No. WA Wali': allowAccess ? t.wa_wali : '-' } : {})
            };
        });

        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Monitoring Liburan');
        const label = isScopedKelasSaya
            ? `Kelas_${kelasBimbingan.join('_')}`
            : 'Semua_Kelas';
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
                {isTerlambat && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-red-100 text-red-700">TERLAMBAT</span>
                )}
            </div>
        );
    };

    // --- Data Dinamis untuk Modal Detail Anggota Konsulat ---
    const semuaAnggotaModal = konsulatDetail
        ? dataTiket
            .filter(t => t.konsulat_id === konsulatDetail.id)
            .sort((a, b) => {
                const klsCmp = compareKelas(a.kelas, b.kelas);
                if (klsCmp !== 0) return klsCmp;
                return String(a.nama_santri || '').localeCompare(String(b.nama_santri || ''), 'id');
            })
        : [];

    const anggotaKelasSayaModal = isWalikelas && kelasBimbingan.length > 0
        ? semuaAnggotaModal.filter(a => kelasBimbingan.includes(a.kelas))
        : [];

    const isModalModeKelasSaya = isWalikelas && kelasBimbingan.length > 0 && tabAnggotaModal === 'KELAS_SAYA';
    const activeAnggotaBase = isModalModeKelasSaya ? anggotaKelasSayaModal : semuaAnggotaModal;

    const filteredAnggotaModal = activeAnggotaBase.filter(item => {
        const q = searchAnggotaModal.trim().toLowerCase();
        if (!q) return true;
        return (
            item.nama_santri.toLowerCase().includes(q) ||
            item.kelas.toLowerCase().includes(q) ||
            item.kota_asal.toLowerCase().includes(q) ||
            (canAccessTiketDanWa(item) && String(item.kode_tiket || '').toLowerCase().includes(q))
        );
    });

    const headerTitle = showShareColumn ? 'E-Tiket & Monitoring Liburan' : 'Monitoring Perpulangan Liburan';
    const headerSubtitle = isAdmin
        ? 'Kelola akses E-Tiket QR serta pantau status keberangkatan dan kedatangan santri secara real-time.'
        : isWalikelas
            ? 'Bagikan E-Tiket QR ke wali santri dan pantau status kepulangan maupun kedatangan kelas Anda.'
            : 'Pantauan status keberangkatan dan kedatangan santri pasca liburan secara real-time (mode monitoring).';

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
                                <option key={p.id} value={p.id}>
                                    {p.nama_periode}{p.is_active ? '' : ' (Nonaktif)'}
                                </option>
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

            {/* Peringatan jika kolom token_akses belum dibuat di Supabase */}
            {showShareColumn && hasMissingToken && (
                <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-800 flex items-start gap-2.5">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                    <span>
                        Kolom <strong>token_akses</strong> belum terdeteksi di tabel <code>perpulangan_liburan</code>. Jalankan SQL migrasi terlebih dahulu agar pesan WhatsApp otomatis menyertakan link unduh kartu QR.
                    </span>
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
                    {/* Banner Info Periode & Toggle Scope Walikelas */}
                    <div className="bg-white border border-gray-200 rounded-2xl p-4 md:p-5 mb-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <span className="text-base font-black text-gray-800">{periodeAktifObj.nama_periode}</span>
                                {periodeAktifObj.is_active ? (
                                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[10px] font-bold">AKTIF</span>
                                ) : (
                                    <span className="px-2 py-0.5 bg-gray-100 text-gray-600 border border-gray-200 rounded text-[10px] font-bold">NONAKTIF</span>
                                )}
                            </div>
                            <div className="text-xs text-gray-500 flex flex-wrap gap-x-4 gap-y-1">
                                <span>Mulai Pulang: <strong className="text-gray-700">{new Date(periodeAktifObj.tanggal_mulai).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</strong></span>
                                <span>Batas Kembali: <strong className="text-red-600">{new Date(periodeAktifObj.batas_kembali).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</strong></span>
                            </div>
                        </div>

                        {isWalikelas && kelasBimbingan.length > 0 && (
                            <div className="flex bg-gray-100 p-1 rounded-xl self-start md:self-auto">
                                <button
                                    onClick={() => { setHanyaKelasSaya(true); setFilterKelas('SEMUA'); }}
                                    className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all ${hanyaKelasSaya ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                >
                                    Kelas Saya ({kelasBimbingan.join(', ')})
                                </button>
                                <button
                                    onClick={() => { setHanyaKelasSaya(false); setFilterKelas('SEMUA'); }}
                                    className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-all ${!hanyaKelasSaya ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                >
                                    Semua Kelas
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Kartu Statistik 5 Tahap */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
                        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
                            <div className="text-[11px] font-bold text-gray-400 uppercase">Total Santri</div>
                            <div className="text-2xl font-black text-gray-800 mt-1">{stats.total}</div>
                        </div>
                        <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
                            <div className="text-[11px] font-bold text-gray-400 uppercase flex items-center gap-1"><Clock size={12} /> Belum Pulang</div>
                            <div className="text-2xl font-black text-gray-600 mt-1">{stats.belumPulang}</div>
                        </div>
                        <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200 shadow-sm">
                            <div className="text-[11px] font-bold text-amber-700 uppercase flex items-center gap-1"><ClipboardCheck size={12} /> Siap Pulang</div>
                            <div className="text-2xl font-black text-amber-800 mt-1">{stats.siapPulang}</div>
                        </div>
                        <div className="bg-blue-50/70 p-4 rounded-2xl border border-blue-200 shadow-sm">
                            <div className="text-[11px] font-bold text-blue-700 uppercase flex items-center gap-1"><ShieldCheck size={12} /> Sudah Pulang</div>
                            <div className="text-2xl font-black text-blue-800 mt-1">{stats.sudahPulang}</div>
                            {stats.pulangAwal > 0 && (
                                <div className="text-[10px] font-bold text-indigo-700 mt-0.5">
                                    Termasuk {stats.pulangAwal} Pulang Awal
                                </div>
                            )}
                        </div>
                        <div className="bg-purple-50/70 p-4 rounded-2xl border border-purple-200 shadow-sm">
                            <div className="text-[11px] font-bold text-purple-700 uppercase flex items-center gap-1"><Home size={12} /> Tiba Gerbang</div>
                            <div className="text-2xl font-black text-purple-800 mt-1">{stats.tibaGerbang}</div>
                        </div>
                        <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200 shadow-sm">
                            <div className="text-[11px] font-bold text-emerald-700 uppercase flex items-center gap-1"><CheckCircle2 size={12} /> Sudah Kembali</div>
                            <div className="text-2xl font-black text-emerald-800 mt-1">{stats.sudahKembali}</div>
                            {stats.terlambat > 0 && (
                                <div className="text-[10px] font-bold text-red-600 mt-0.5 flex items-center gap-1">
                                    <AlertTriangle size={10} /> {stats.terlambat} Terlambat
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Tab Navigasi */}
                    <div className="flex bg-gray-100 p-1 rounded-xl mb-6 max-w-md">
                        <button
                            onClick={() => setTabAktif('SANTRI')}
                            className={`flex-1 py-2.5 text-sm font-bold rounded-lg flex justify-center items-center gap-2 transition-all ${tabAktif === 'SANTRI' ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            <Users size={18} /> {showShareColumn ? `E-Tiket & Status (${scopedTiket.length})` : `Status Santri (${scopedTiket.length})`}
                        </button>
                        <button
                            onClick={() => setTabAktif('KONSULAT')}
                            className={`flex-1 py-2.5 text-sm font-bold rounded-lg flex justify-center items-center gap-2 transition-all ${tabAktif === 'KONSULAT' ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            <Bus size={18} /> Rombongan Konsulat ({scopedKonsulat.length})
                        </button>
                    </div>

                    {/* ==================== TAB 1: E-TIKET & STATUS SANTRI ==================== */}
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

                                    {!isScopedKelasSaya && (
                                        <select
                                            value={filterKelas}
                                            onChange={(e) => setFilterKelas(e.target.value)}
                                            className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700"
                                        >
                                            <option value="SEMUA">Semua Kelas</option>
                                            {daftarKelasUnik.map(k => <option key={k} value={k}>Kelas {k}</option>)}
                                        </select>
                                    )}

                                    <select
                                        value={filterJalur}
                                        onChange={(e) => setFilterJalur(e.target.value)}
                                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700"
                                    >
                                        <option value="SEMUA">Semua Jalur</option>
                                        <option value="KONSULAT">Rombongan Konsulat</option>
                                        <option value="MANDIRI">Jemput Orang Tua</option>
                                    </select>

                                    <select
                                        value={filterStatus}
                                        onChange={(e) => setFilterStatus(e.target.value)}
                                        className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700"
                                    >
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

                                <button
                                    onClick={handleExportExcel}
                                    className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                                >
                                    <FileSpreadsheet size={16} /> Ekspor Excel
                                </button>
                            </div>

                            <div className="overflow-x-auto">
                                <table className={`w-full text-sm text-left ${showShareColumn ? 'min-w-[950px]' : 'min-w-[720px]'}`}>
                                    <thead className="text-[11px] text-gray-500 uppercase tracking-wider bg-gray-50 border-b select-none">
                                        <tr>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('nama_santri')}>
                                                <div className="flex items-center gap-1.5">Santri {getSortIcon('nama_santri')}</div>
                                            </th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('kelas')}>
                                                <div className="flex items-center gap-1.5">Kelas {getSortIcon('kelas')}</div>
                                            </th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('kota_asal')}>
                                                <div className="flex items-center gap-1.5">Kota Asal {getSortIcon('kota_asal')}</div>
                                            </th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('jalur')}>
                                                <div className="flex items-center gap-1.5">Jalur Perpulangan {getSortIcon('jalur')}</div>
                                            </th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('status')}>
                                                <div className="flex items-center gap-1.5">Status Terkini {getSortIcon('status')}</div>
                                            </th>
                                            {showShareColumn && (
                                                <th className="px-5 py-3.5 text-right">Bagikan E-Tiket</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {isLoadingData ? (
                                            <tr>
                                                <td colSpan={showShareColumn ? 6 : 5} className="py-12 text-center text-gray-500">
                                                    <Loader2 className="w-7 h-7 animate-spin mx-auto text-emerald-500 mb-2" /> Memuat data...
                                                </td>
                                            </tr>
                                        ) : currentTiket.length === 0 ? (
                                            <tr>
                                                <td colSpan={showShareColumn ? 6 : 5} className="py-10 text-center text-gray-500">
                                                    Data santri tidak ditemukan pada filter ini.
                                                </td>
                                            </tr>
                                        ) : currentTiket.map((item) => {
                                            const allowAction = canAccessTiketDanWa(item);
                                            const waHref = allowAction ? getWaTiketLink(item) : null;
                                            return (
                                                <tr key={item.id} className="border-b border-gray-50 hover:bg-emerald-50/30">
                                                    <td className="px-5 py-3.5">
                                                        <div className="font-bold text-gray-900">{item.nama_santri}</div>
                                                        {allowAction && (
                                                            <div className="text-xs text-emerald-700 mt-0.5 font-mono font-bold">{item.kode_tiket}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3.5 font-bold text-gray-700">
                                                        {item.kelas !== '-' ? `Kelas ${item.kelas}` : '-'}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-gray-700 font-medium">{item.kota_asal}</td>
                                                    <td className="px-5 py-3.5">
                                                        {item.nama_konsulat ? (
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-100 text-xs font-bold">
                                                                <Bus size={13} /> {item.nama_konsulat}
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs text-gray-500 font-medium">Jemput Orang Tua</span>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3.5">{getStatusBadge(item.status, item.is_terlambat)}</td>
                                                    {showShareColumn && (
                                                        <td className="px-5 py-3.5 text-right">
                                                            {allowAction ? (
                                                                <div className="inline-flex items-center gap-2">
                                                                    <button
                                                                        onClick={() => setQrPreview(item)}
                                                                        className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                                                                    >
                                                                        <QrCode size={14} /> Kartu QR
                                                                    </button>
                                                                    {waHref ? (
                                                                        <a
                                                                            href={waHref}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors shadow-sm"
                                                                            title={`Kirim pesan lengkap & link unduh QR ke WA Wali (${item.nama_wali})`}
                                                                        >
                                                                            <MessageCircle size={14} /> Kirim WA
                                                                        </a>
                                                                    ) : (
                                                                        <span className="text-[10px] text-gray-400 italic px-2" title="Nomor WA Wali belum diisi">
                                                                            No. WA kosong
                                                                        </span>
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

                    {/* ==================== TAB 2: ROMBONGAN KONSULAT (READ-ONLY + LIHAT ANGGOTA) ==================== */}
                    {tabAktif === 'KONSULAT' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {isLoadingData ? (
                                <div className="col-span-full bg-white border border-gray-200 rounded-2xl p-10 text-center text-gray-500 text-sm">
                                    <Loader2 className="w-7 h-7 animate-spin mx-auto text-emerald-500 mb-2" /> Memuat rombongan konsulat...
                                </div>
                            ) : scopedKonsulat.length === 0 ? (
                                <div className="col-span-full bg-white border border-gray-200 rounded-2xl p-10 text-center text-gray-500 text-sm space-y-3">
                                    {isScopedKelasSaya && dataKonsulat.length > 0 ? (
                                        <>
                                            <p>Belum ada santri kelas <strong>{kelasBimbingan.join(', ')}</strong> yang terdaftar pada rombongan konsulat.</p>
                                            <button
                                                onClick={() => setHanyaKelasSaya(false)}
                                                className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold transition-colors"
                                            >
                                                Lihat Semua Rombongan ({dataKonsulat.length})
                                            </button>
                                        </>
                                    ) : (
                                        <p>Belum ada rombongan konsulat pada periode ini.</p>
                                    )}
                                </div>
                            ) : scopedKonsulat.map(k => {
                                const anggota = dataTiket
                                    .filter(t => t.konsulat_id === k.id)
                                    .sort((a, b) => {
                                        const klsCmp = compareKelas(a.kelas, b.kelas);
                                        if (klsCmp !== 0) return klsCmp;
                                        return String(a.nama_santri || '').localeCompare(String(b.nama_santri || ''), 'id');
                                    });

                                const anggotaKelasSaya = isWalikelas && kelasBimbingan.length > 0
                                    ? anggota.filter(a => kelasBimbingan.includes(a.kelas))
                                    : [];

                                const basisStats = isScopedKelasSaya ? anggotaKelasSaya : anggota;
                                const siapAtauKeluar = basisStats.filter(a => ['SIAP_PULANG', 'SUDAH_PULANG', 'PULANG_AWAL', 'TIBA_DI_GERBANG', 'SUDAH_KEMBALI'].includes(a.status)).length;
                                const sudahKembaliCount = basisStats.filter(a => a.status === 'SUDAH_KEMBALI').length;
                                const allowPjContact = canContactPj(k.id);
                                const waPjHref = allowPjContact ? getWaPjLink(k) : null;

                                return (
                                    <div key={k.id} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-emerald-300 transition-colors">
                                        <div>
                                            {isAdmin && (
                                                <span className="text-[10px] font-mono font-black px-2 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-100">
                                                    {k.kode_konsulat}
                                                </span>
                                            )}
                                            <h4 className={`font-black text-gray-800 text-lg ${isAdmin ? 'mt-1.5' : ''}`}>
                                                {k.nama_rombongan}
                                            </h4>

                                            <div className="text-xs text-gray-600 space-y-1 mt-2 mb-3">
                                                <div>PJ / Koordinator: <strong>{k.pj_nama || '-'}</strong></div>
                                                {allowPjContact && k.pj_wa && (
                                                    <div className="flex items-center gap-1.5 text-gray-500">
                                                        <Phone size={12} /> {k.pj_wa}
                                                    </div>
                                                )}
                                                {isWalikelas && anggotaKelasSaya.length > 0 && (
                                                    <div className="pt-1">
                                                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[10px] font-bold">
                                                            {anggotaKelasSaya.length} Santri Kelas Anda (dari {anggota.length} total)
                                                        </span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Pratinjau cepat nama santri kelas bimbingan */}
                                            {isWalikelas && anggotaKelasSaya.length > 0 && (
                                                <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-2.5 mb-3 space-y-1">
                                                    <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-wide">
                                                        Santri Kelas Anda:
                                                    </div>
                                                    {anggotaKelasSaya.slice(0, 3).map(s => (
                                                        <div key={s.id} className="text-xs text-gray-700 flex items-center justify-between gap-2">
                                                            <span className="font-medium truncate">{s.nama_santri}</span>
                                                            <span className="text-[9px] font-black text-gray-500 shrink-0 uppercase">
                                                                {s.status.replace(/_/g, ' ')}
                                                            </span>
                                                        </div>
                                                    ))}
                                                    {anggotaKelasSaya.length > 3 && (
                                                        <div className="text-[10px] font-bold text-emerald-700 pt-0.5">
                                                            + {anggotaKelasSaya.length - 3} santri lainnya
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 grid grid-cols-3 gap-2 text-center mb-4">
                                                <div>
                                                    <div className="text-[10px] font-bold text-gray-400 uppercase">
                                                        {isScopedKelasSaya ? 'Kelas Anda' : 'Total'}
                                                    </div>
                                                    <div className="text-base font-black text-gray-800">{basisStats.length}</div>
                                                </div>
                                                <div>
                                                    <div className="text-[10px] font-bold text-amber-600 uppercase">Siap/Keluar</div>
                                                    <div className="text-base font-black text-blue-700">{siapAtauKeluar}</div>
                                                </div>
                                                <div>
                                                    <div className="text-[10px] font-bold text-emerald-600 uppercase">Kembali</div>
                                                    <div className="text-base font-black text-emerald-700">{sudahKembaliCount}</div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="pt-2 border-t border-gray-100 flex items-center gap-2">
                                            <button
                                                onClick={() => bukaModalAnggotaKonsulat(k, anggotaKelasSaya.length)}
                                                className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                                            >
                                                <Eye size={14} />
                                                {isScopedKelasSaya
                                                    ? `Lihat Anggota (${anggotaKelasSaya.length})`
                                                    : `Lihat Anggota (${anggota.length})`}
                                            </button>
                                            {waPjHref && (
                                                <a
                                                    href={waPjHref}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="py-2 px-3 bg-green-50 hover:bg-green-100 text-green-700 border border-green-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors shrink-0"
                                                    title={`Hubungi PJ: ${k.pj_nama || k.pj_wa}`}
                                                >
                                                    <MessageCircle size={14} /> WA PJ
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            )}

            {/* ==================== MODAL DETAIL ANGGOTA ROMBONGAN KONSULAT ==================== */}
            {konsulatDetail && createPortal(
                <div
                    className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gray-900/65 backdrop-blur-sm animate-fade-in"
                    onClick={() => setKonsulatDetail(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[88vh] animate-slide-up"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header Modal */}
                        <div className="px-5 md:px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-start justify-between gap-3">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {isAdmin && (
                                        <span className="text-[10px] font-mono font-black px-2 py-0.5 bg-blue-100 text-blue-700 rounded">
                                            {konsulatDetail.kode_konsulat}
                                        </span>
                                    )}
                                    <span className="text-[11px] font-bold text-gray-500">
                                        {periodeAktifObj?.nama_periode}
                                    </span>
                                </div>
                                <h3 className="font-black text-gray-900 text-lg mt-1">{konsulatDetail.nama_rombongan}</h3>
                                <div className="text-xs text-gray-600 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <span>PJ: <strong>{konsulatDetail.pj_nama || '-'}</strong></span>
                                    {canContactPj(konsulatDetail.id) && konsulatDetail.pj_wa && (
                                        <span className="inline-flex items-center gap-1">
                                            <Phone size={11} /> {konsulatDetail.pj_wa}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <button
                                onClick={() => setKonsulatDetail(null)}
                                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded-lg transition-colors shrink-0"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Toolbar Modal: Toggle Kelas Saya / Semua, Pencarian & Export Excel */}
                        <div className="p-4 border-b border-gray-100 bg-white space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                {isWalikelas && kelasBimbingan.length > 0 && (
                                    <div className="flex bg-gray-100 p-1 rounded-xl">
                                        <button
                                            onClick={() => setTabAnggotaModal('KELAS_SAYA')}
                                            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${tabAnggotaModal === 'KELAS_SAYA' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                        >
                                            Kelas Saya ({anggotaKelasSayaModal.length})
                                        </button>
                                        <button
                                            onClick={() => setTabAnggotaModal('SEMUA')}
                                            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${tabAnggotaModal === 'SEMUA' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                                        >
                                            Semua Anggota ({semuaAnggotaModal.length})
                                        </button>
                                    </div>
                                )}

                                <div className="flex items-center gap-2 sm:ml-auto">
                                    {getWaPjLink(konsulatDetail) && (
                                        <a
                                            href={getWaPjLink(konsulatDetail)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="px-3 py-2 bg-green-50 hover:bg-green-100 text-green-700 border border-green-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                                        >
                                            <MessageCircle size={14} /> WA PJ
                                        </a>
                                    )}
                                    <button
                                        onClick={() => handleExportExcelAnggotaKonsulat(
                                            konsulatDetail,
                                            activeAnggotaBase,
                                            isModalModeKelasSaya ? `Kelas ${kelasBimbingan.join(', ')}` : 'Semua Anggota'
                                        )}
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
                                    placeholder={isAdmin || isModalModeKelasSaya ? 'Cari nama santri, kelas, kota asal, atau kode tiket...' : 'Cari nama santri, kelas, atau kota asal...'}
                                    value={searchAnggotaModal}
                                    onChange={(e) => setSearchAnggotaModal(e.target.value)}
                                    className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500"
                                />
                                <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
                            </div>
                        </div>

                        {/* List Anggota */}
                        <div className="p-4 overflow-y-auto flex-1 bg-gray-50/50 space-y-2">
                            {filteredAnggotaModal.length === 0 ? (
                                <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-xs text-gray-500">
                                    {isModalModeKelasSaya && anggotaKelasSayaModal.length === 0
                                        ? `Tidak ada santri kelas ${kelasBimbingan.join(', ')} di rombongan ini.`
                                        : 'Anggota tidak ditemukan.'}
                                </div>
                            ) : (
                                filteredAnggotaModal.map((item, idx) => {
                                    const isKelasSayaItem = isWalikelas && kelasBimbingan.includes(item.kelas);
                                    const allowAction = canAccessTiketDanWa(item);
                                    const waWaliHref = allowAction ? getWaTiketLink(item) : null;
                                    return (
                                        <div
                                            key={item.id}
                                            className={`bg-white p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isKelasSayaItem && !isModalModeKelasSaya ? 'border-emerald-300 bg-emerald-50/20' : 'border-gray-200'}`}
                                        >
                                            <div className="flex items-start gap-3 min-w-0">
                                                <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-500 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                                                    {idx + 1}
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="font-bold text-sm text-gray-900">{item.nama_santri}</span>
                                                        {isKelasSayaItem && !isModalModeKelasSaya && (
                                                            <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-700 rounded text-[9px] font-black">
                                                                KELAS ANDA
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-[11px] text-gray-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                                        <span className="font-bold text-gray-700">Kelas {item.kelas}</span>
                                                        <span>•</span>
                                                        <span>{item.kota_asal}</span>
                                                        {allowAction && (
                                                            <>
                                                                <span>•</span>
                                                                <span className="font-mono text-emerald-700 font-bold">{item.kode_tiket}</span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2 sm:justify-end shrink-0 pl-9 sm:pl-0">
                                                {getStatusBadge(item.status, item.is_terlambat)}
                                                {allowAction && (
                                                    <>
                                                        <button
                                                            onClick={() => setQrPreview(item)}
                                                            className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                                                        >
                                                            <QrCode size={13} /> QR
                                                        </button>
                                                        {waWaliHref && (
                                                            <a
                                                                href={waWaliHref}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="px-2.5 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                                                                title={`Kirim pesan lengkap & link QR ke WA Wali (${item.nama_wali})`}
                                                            >
                                                                <MessageCircle size={13} /> WA Wali
                                                            </a>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {/* Footer Modal */}
                        <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
                            <span className="text-xs text-gray-500">
                                Menampilkan <strong className="text-gray-800">{filteredAnggotaModal.length}</strong> dari{' '}
                                <strong className="text-gray-800">{activeAnggotaBase.length}</strong> santri
                            </span>
                            <button
                                onClick={() => setKonsulatDetail(null)}
                                className="px-4 py-2 text-xs font-bold text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 rounded-xl transition-colors"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Modal Preview, Kirim WA (Teks + Link Unduh QR), Salin Link, & Unduh PNG */}
            {qrPreview && canAccessTiketDanWa(qrPreview) && createPortal(
                <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm animate-fade-in" onClick={() => setQrPreview(null)}>
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden text-center animate-slide-up max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                        <div className="px-6 py-4 border-b bg-emerald-50 border-emerald-100 flex items-center justify-between sticky top-0 z-10">
                            <span className="text-xs font-black uppercase tracking-wider text-emerald-700">E-Tiket Perpulangan Santri</span>
                            <button onClick={() => setQrPreview(null)} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
                        </div>
                        <div className="p-6">
                            <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-gray-200 inline-block mb-4">
                                <img
                                    src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=10&data=${encodeURIComponent(qrPreview.kode_tiket)}`}
                                    alt={qrPreview.kode_tiket}
                                    className="w-48 h-48 mx-auto"
                                />
                            </div>
                            <div className="font-mono font-black text-xl text-gray-900 tracking-wider">{qrPreview.kode_tiket}</div>
                            <div className="font-bold text-base text-gray-800 mt-1">{qrPreview.nama_santri}</div>
                            <div className="text-xs text-gray-500 mt-0.5">Kelas {qrPreview.kelas} • {qrPreview.kota_asal}</div>
                            {qrPreview.nama_konsulat && (
                                <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold">
                                    <Bus size={13} /> {qrPreview.nama_konsulat}
                                </div>
                            )}

                            {qrPreview.wa_wali && qrPreview.wa_wali !== '-' && (
                                <div className="mt-4 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                    <span className="text-gray-500">WA Wali: <strong className="text-gray-800 font-mono">{qrPreview.wa_wali}</strong></span>
                                    <button
                                        type="button"
                                        onClick={() => handleCopyText(qrPreview.wa_wali, `Nomor WA wali (${qrPreview.wa_wali}) disalin.`)}
                                        className="px-2 py-1 bg-white border border-gray-200 hover:bg-emerald-50 text-emerald-700 rounded-lg font-bold inline-flex items-center gap-1"
                                    >
                                        <Copy size={12} /> Salin
                                    </button>
                                </div>
                            )}

                            <div className="mt-5 space-y-2.5">
                                {getWaTiketLink(qrPreview) && (
                                    <a
                                        href={getWaTiketLink(qrPreview)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-full py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors"
                                    >
                                        <MessageCircle size={17} /> Kirim WA (Teks + Link QR)
                                    </a>
                                )}

                                {getPublicTicketUrl(qrPreview) && (
                                    <button
                                        type="button"
                                        onClick={() => handleCopyText(getPublicTicketUrl(qrPreview), 'Link E-Tiket pribadi disalin ke clipboard.')}
                                        className="w-full py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                                    >
                                        <Link2 size={15} /> Salin Link Unduh E-Tiket
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={() => handleShareWaWithQr(qrPreview)}
                                    disabled={busyTiketId === qrPreview.id}
                                    className="w-full py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                                >
                                    {busyTiketId === qrPreview.id ? <Loader2 size={15} className="animate-spin" /> : <Share2 size={15} />}
                                    Bagikan File Gambar QR + Teks
                                </button>

                                <button
                                    type="button"
                                    onClick={handleDownloadQR}
                                    disabled={busyTiketId === qrPreview.id}
                                    className="w-full py-2.5 bg-gray-900 hover:bg-gray-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-60"
                                >
                                    <Download size={15} /> Unduh Kartu QR (PNG)
                                </button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Notifikasi Toast Ringan */}
            {noticeMsg && createPortal(
                <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[100000] max-w-sm w-[92vw] px-4 py-3 bg-gray-900 text-white text-xs font-semibold rounded-2xl shadow-xl border border-gray-700 flex items-center justify-between gap-3">
                    <span>{noticeMsg}</span>
                    <button onClick={() => setNoticeMsg('')} className="text-gray-400 hover:text-white shrink-0">
                        <X size={14} />
                    </button>
                </div>,
                document.body
            )}
        </div>
    );
};

export default MonitoringLiburan;
