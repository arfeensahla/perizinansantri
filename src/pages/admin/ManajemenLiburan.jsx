import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
    Calendar, Bus, QrCode, Users, Plus, Search, Download, CheckCircle2,
    Clock, ShieldCheck, ClipboardCheck, Home, AlertTriangle, Loader2,
    X, UserPlus, Trash2, RefreshCw, MapPin, Phone, FileSpreadsheet, LogOut,
    ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Pencil, Eye,
    MessageCircle, Copy, Link2, LayoutGrid, BarChart3
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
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

const toDateTimeLocalValue = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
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

const ManajemenLiburan = () => {
    const [listPeriode, setListPeriode] = useState([]);
    const [selectedPeriodeId, setSelectedPeriodeId] = useState('');
    const [isLoadingPeriode, setIsLoadingPeriode] = useState(true);

    // Tab tampilan statistik: 'GLOBAL' | 'PER_KELAS', sub-tab: 'PERPULANGAN' | 'KEDATANGAN'
    const [statViewMode, setStatViewMode] = useState('GLOBAL');
    const [statKelasPhase, setStatKelasPhase] = useState('PERPULANGAN');

    const [tabAktif, setTabAktif] = useState('MONITORING');
    const [dataTiket, setDataTiket] = useState([]);
    const [dataKonsulat, setDataKonsulat] = useState([]);
    const [isLoadingData, setIsLoadingData] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);

    const [searchQuery, setSearchQuery] = useState('');
    const [filterKelas, setFilterKelas] = useState('SEMUA');
    const [filterStatus, setFilterStatus] = useState('SEMUA');
    const [filterJalur, setFilterJalur] = useState('SEMUA');

    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const [sortConfig, setSortConfig] = useState({ key: 'nama_santri', direction: 'asc' });

    const [isModalPeriodeBuka, setIsModalPeriodeBuka] = useState(false);
    const [editingPeriodeId, setEditingPeriodeId] = useState(null);
    const [formPeriode, setFormPeriode] = useState({ nama_periode: '', tanggal_mulai: '', batas_kembali: '', is_active: true });
    const [isSavingPeriode, setIsSavingPeriode] = useState(false);

    const [periodeUntukHapus, setPeriodeUntukHapus] = useState(null);
    const [konfirmasiHapusChecked, setKonfirmasiHapusChecked] = useState(false);
    const [isDeletingPeriode, setIsDeletingPeriode] = useState(false);

    const [isModalKonsulatBuka, setIsModalKonsulatBuka] = useState(false);
    const [editingKonsulatId, setEditingKonsulatId] = useState(null);
    const [formKonsulat, setFormKonsulat] = useState({ nama_rombongan: '', pj_nama: '', pj_wa: '', kode_konsulat: '' });
    const [isSavingKonsulat, setIsSavingKonsulat] = useState(false);

    const [isModalAnggotaBuka, setIsModalAnggotaBuka] = useState(false);
    const [konsulatTerpilih, setKonsulatTerpilih] = useState(null);
    const [selectedTiketIds, setSelectedTiketIds] = useState([]);
    const [searchAnggota, setSearchAnggota] = useState('');
    const [filterKelasAnggota, setFilterKelasAnggota] = useState('SEMUA');
    const [filterKotaAnggota, setFilterKotaAnggota] = useState('');
    const [isSavingAnggota, setIsSavingAnggota] = useState(false);

    const [konsulatDetail, setKonsulatDetail] = useState(null);
    const [searchAnggotaDetail, setSearchAnggotaDetail] = useState('');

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
    useEffect(() => { fetchPeriode(); }, []);

    useEffect(() => {
        setKonsulatDetail(null);
        setQrPreview(null);
        if (selectedPeriodeId) fetchDetailPeriode(selectedPeriodeId);
        else { setDataTiket([]); setDataKonsulat([]); }
    }, [selectedPeriodeId]);

    useEffect(() => { setCurrentPage(1); }, [searchQuery, filterKelas, filterStatus, filterJalur, selectedPeriodeId]);

    const fetchPeriode = async (preferredId = undefined) => {
        setIsLoadingPeriode(true);
        try {
            const { data, error } = await supabase.from('periode_liburan').select('*').order('created_at', { ascending: false });
            if (error) throw error;
            const rows = data || [];
            setListPeriode(rows);
            if (preferredId === null) {
                setSelectedPeriodeId(rows.length > 0 ? (rows.find(p => p.is_active) || rows[0]).id : '');
            } else if (preferredId) {
                setSelectedPeriodeId(preferredId);
            } else if (rows.length > 0 && !selectedPeriodeId) {
                setSelectedPeriodeId((rows.find(p => p.is_active) || rows[0]).id);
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
                    santri ( id, nama_lengkap, jenis_kelamin, kota_asal, nama_wali, nomor_wa_wali, kelas ( nama_kelas ) ),
                    rombongan_konsulat ( id, nama_rombongan, kode_konsulat )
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
        } catch (err) {
            console.error('Gagal memuat detail liburan:', err);
        } finally {
            setIsLoadingData(false);
        }
    };

    const periodeAktifObj = listPeriode.find(p => p.id === selectedPeriodeId);
    const hasMissingKonsulatToken = dataKonsulat.length > 0 && dataKonsulat.some(k => !k.token_akses);

    // --- Helper Link Pribadi (Wali Santri & PJ Rombongan), WA & Salin ---
    const getBaseOriginPath = () => `${window.location.origin}${window.location.pathname.replace(/\/index\.html$/i, '').replace(/\/+$/, '')}`;
    const getPublicTicketUrl = (item) => (item?.token_akses ? `${getBaseOriginPath()}/?tiket=${encodeURIComponent(item.token_akses)}` : null);
    const getPublicKonsulatUrl = (konsulat) => (konsulat?.token_akses ? `${getBaseOriginPath()}/?konsulat=${encodeURIComponent(konsulat.token_akses)}` : null);

    const formatWaNumber = (rawPhone) => {
        if (!rawPhone || rawPhone === '-') return null;
        let cleaned = String(rawPhone).replace(/\D/g, '');
        if (!cleaned) return null;
        if (cleaned.startsWith('0')) cleaned = '62' + cleaned.slice(1);
        else if (!cleaned.startsWith('62')) cleaned = '62' + cleaned;
        return cleaned;
    };

    const getWaTiketLink = (item) => {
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
        const cleaned = formatWaNumber(konsulat?.pj_wa);
        if (!cleaned) return null;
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

    // --- Periode Liburan (Tambah / Edit / Hapus) ---
    const bukaModalTambahPeriode = () => {
        setEditingPeriodeId(null);
        setFormPeriode({ nama_periode: '', tanggal_mulai: '', batas_kembali: '', is_active: true });
        setIsModalPeriodeBuka(true);
    };

    const bukaModalEditPeriode = (periode) => {
        setEditingPeriodeId(periode.id);
        setFormPeriode({
            nama_periode: periode.nama_periode || '',
            tanggal_mulai: toDateTimeLocalValue(periode.tanggal_mulai),
            batas_kembali: toDateTimeLocalValue(periode.batas_kembali),
            is_active: periode.is_active !== false
        });
        setIsModalPeriodeBuka(true);
    };

    const tutupModalPeriode = () => {
        if (isSavingPeriode) return;
        setIsModalPeriodeBuka(false);
        setEditingPeriodeId(null);
    };

    const handleSimpanPeriode = async (e) => {
        e.preventDefault();
        if (!formPeriode.nama_periode.trim() || !formPeriode.tanggal_mulai || !formPeriode.batas_kembali) {
            return alert('Lengkapi semua data periode liburan.');
        }
        if (new Date(formPeriode.batas_kembali).getTime() <= new Date(formPeriode.tanggal_mulai).getTime()) {
            return alert('Batas waktu kembali harus setelah jadwal mulai perpulangan.');
        }
        setIsSavingPeriode(true);
        try {
            const payload = {
                nama_periode: formPeriode.nama_periode.trim(),
                tanggal_mulai: new Date(formPeriode.tanggal_mulai).toISOString(),
                batas_kembali: new Date(formPeriode.batas_kembali).toISOString(),
                is_active: formPeriode.is_active
            };
            if (editingPeriodeId) {
                const { error } = await supabase.from('periode_liburan').update(payload).eq('id', editingPeriodeId);
                if (error) throw error;
                setIsModalPeriodeBuka(false);
                setEditingPeriodeId(null);
                setFormPeriode({ nama_periode: '', tanggal_mulai: '', batas_kembali: '', is_active: true });
                await fetchPeriode();
            } else {
                const { data, error } = await supabase.from('periode_liburan').insert([payload]).select().single();
                if (error) throw error;
                setIsModalPeriodeBuka(false);
                setFormPeriode({ nama_periode: '', tanggal_mulai: '', batas_kembali: '', is_active: true });
                await fetchPeriode(data.id);
            }
        } catch (err) {
            console.error(err);
            alert(`Gagal ${editingPeriodeId ? 'memperbarui' : 'membuat'} periode liburan: ` + err.message);
        } finally {
            setIsSavingPeriode(false);
        }
    };

    const bukaModalHapusPeriode = (periode) => { setKonfirmasiHapusChecked(false); setPeriodeUntukHapus(periode); };
    const tutupModalHapusPeriode = () => { if (!isDeletingPeriode) { setPeriodeUntukHapus(null); setKonfirmasiHapusChecked(false); } };

    const handleHapusPeriode = async () => {
        if (!periodeUntukHapus || !konfirmasiHapusChecked) return;
        setIsDeletingPeriode(true);
        try {
            const targetId = periodeUntukHapus.id;
            const { error: tiketErr } = await supabase.from('perpulangan_liburan').delete().eq('periode_id', targetId);
            if (tiketErr) throw tiketErr;
            const { error: konsulatErr } = await supabase.from('rombongan_konsulat').delete().eq('periode_id', targetId);
            if (konsulatErr) throw konsulatErr;
            const { error: periodeErr } = await supabase.from('periode_liburan').delete().eq('id', targetId);
            if (periodeErr) throw periodeErr;
            setPeriodeUntukHapus(null);
            setKonfirmasiHapusChecked(false);
            setKonsulatDetail(null);
            setQrPreview(null);
            setTabAktif('MONITORING');
            await fetchPeriode(null);
        } catch (err) {
            console.error('Gagal menghapus periode liburan:', err);
            alert('Gagal menghapus periode liburan: ' + err.message);
        } finally {
            setIsDeletingPeriode(false);
        }
    };

    // --- Generate Tiket Santri Aktif ---
    const handleGenerateTiket = async () => {
        if (!selectedPeriodeId) return;
        setIsGenerating(true);
        try {
            const PAGE_SIZE = 1000;
            const validSantri = [];
            let from = 0;
            while (true) {
                const { data: chunk, error: santriErr } = await supabase.from('santri').select('id, status_santri').order('id', { ascending: true }).range(from, from + PAGE_SIZE - 1);
                if (santriErr) throw santriErr;
                if (!chunk?.length) break;
                chunk.forEach(s => { if (!s.status_santri || s.status_santri === 'AKTIF') validSantri.push(s); });
                if (chunk.length < PAGE_SIZE) break;
                from += PAGE_SIZE;
            }
            const existingIds = new Set(dataTiket.map(t => t.santri_id));
            const santriBaru = validSantri.filter(s => !existingIds.has(s.id));
            if (santriBaru.length === 0) return alert('Seluruh santri aktif sudah memiliki tiket pada periode ini.');
            const payload = santriBaru.map(s => ({
                periode_id: selectedPeriodeId,
                santri_id: s.id,
                kode_tiket: `LBR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
                status: 'BELUM_PULANG'
            }));
            for (let i = 0; i < payload.length; i += 500) {
                const { error: insertErr } = await supabase.from('perpulangan_liburan').insert(payload.slice(i, i + 500));
                if (insertErr) throw insertErr;
            }
            alert(`Berhasil membuat ${santriBaru.length} tiket perpulangan santri!`);
            fetchDetailPeriode(selectedPeriodeId);
        } catch (err) {
            console.error(err);
            alert('Gagal generate tiket: ' + err.message);
        } finally {
            setIsGenerating(false);
        }
    };

    const handleTandaiPulangAwal = async (item) => {
        if (!window.confirm(`Tandai ananda "${item.nama_santri}" sebagai PULANG AWAL? Status ini setara Sudah Pulang sehingga tidak akan dicari saat hari-H dan tetap bisa memakai E-Tiket saat kembali.`)) return;
        try {
            const { error } = await supabase.from('perpulangan_liburan').update({ status: 'PULANG_AWAL', waktu_scan_security_pulang: new Date().toISOString() }).eq('id', item.id);
            if (error) throw error;
            fetchDetailPeriode(selectedPeriodeId);
        } catch (err) {
            alert('Gagal memperbarui status Pulang Awal: ' + err.message);
        }
    };

    // --- Rombongan Konsulat (Tambah / Edit / Hapus / Anggota) ---
    const bukaModalTambahKonsulat = () => {
        setEditingKonsulatId(null);
        setFormKonsulat({ nama_rombongan: '', pj_nama: '', pj_wa: '', kode_konsulat: '' });
        setIsModalKonsulatBuka(true);
    };

    const bukaModalEditKonsulat = (konsulat) => {
        setEditingKonsulatId(konsulat.id);
        setFormKonsulat({
            nama_rombongan: konsulat.nama_rombongan || '',
            pj_nama: konsulat.pj_nama || '',
            pj_wa: konsulat.pj_wa || '',
            kode_konsulat: konsulat.kode_konsulat || ''
        });
        setIsModalKonsulatBuka(true);
    };

    const tutupModalKonsulat = () => {
        if (isSavingKonsulat) return;
        setIsModalKonsulatBuka(false);
        setEditingKonsulatId(null);
    };

    const handleSimpanKonsulat = async (e) => {
        e.preventDefault();
        if (!formKonsulat.nama_rombongan.trim()) return alert('Nama rombongan wajib diisi.');
        setIsSavingKonsulat(true);
        try {
            if (editingKonsulatId) {
                const { error } = await supabase
                    .from('rombongan_konsulat')
                    .update({
                        nama_rombongan: formKonsulat.nama_rombongan.trim(),
                        pj_nama: formKonsulat.pj_nama.trim(),
                        pj_wa: formKonsulat.pj_wa.trim()
                    })
                    .eq('id', editingKonsulatId);
                if (error) throw error;
            } else {
                const kodeUnik = `KSL-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
                const { error } = await supabase
                    .from('rombongan_konsulat')
                    .insert([{
                        periode_id: selectedPeriodeId,
                        kode_konsulat: kodeUnik,
                        nama_rombongan: formKonsulat.nama_rombongan.trim(),
                        pj_nama: formKonsulat.pj_nama.trim(),
                        pj_wa: formKonsulat.pj_wa.trim()
                    }]);
                if (error) throw error;
            }
            setIsModalKonsulatBuka(false);
            setEditingKonsulatId(null);
            setFormKonsulat({ nama_rombongan: '', pj_nama: '', pj_wa: '', kode_konsulat: '' });
            fetchDetailPeriode(selectedPeriodeId);
        } catch (err) {
            console.error(err);
            alert(`Gagal ${editingKonsulatId ? 'memperbarui' : 'menambah'} rombongan konsulat: ` + err.message);
        } finally {
            setIsSavingKonsulat(false);
        }
    };

    const handleHapusKonsulat = async (konsulat) => {
        if (!window.confirm(`Hapus rombongan "${konsulat.nama_rombongan}"? Anggota di dalamnya akan kembali menjadi jalur penjemputan mandiri.`)) return;
        try {
            const { error } = await supabase.from('rombongan_konsulat').delete().eq('id', konsulat.id);
            if (error) throw error;
            if (konsulatDetail?.id === konsulat.id) setKonsulatDetail(null);
            fetchDetailPeriode(selectedPeriodeId);
        } catch {
            alert('Gagal menghapus rombongan.');
        }
    };

    const bukaModalLihatAnggota = (konsulat) => { setSearchAnggotaDetail(''); setKonsulatDetail(konsulat); };

    const handleExportExcelKonsulat = (konsulat) => {
        const anggota = dataTiket
            .filter(t => t.konsulat_id === konsulat.id)
            .sort((a, b) => compareKelas(a.kelas, b.kelas) || a.nama_santri.localeCompare(b.nama_santri, 'id'));
        if (anggota.length === 0) return alert(`Rombongan "${konsulat.nama_rombongan}" belum memiliki anggota santri untuk diekspor.`);
        const fmt = (val) => val ? new Date(val).toLocaleString('id-ID') : '-';
        const sheetRows = [
            ['DAFTAR ANGGOTA ROMBONGAN KONSULAT'],
            ['Periode Liburan', periodeAktifObj?.nama_periode || '-'],
            ['Nama Rombongan', konsulat.nama_rombongan || '-'],
            ['Kode QR Master', konsulat.kode_konsulat || '-'],
            ['Koordinator / PJ', konsulat.pj_nama || '-'],
            ['No. WA PJ', konsulat.pj_wa || '-'],
            ['Jumlah Anggota', `${anggota.length} Santri`],
            [],
            ['No', 'Kode Tiket', 'Nama Santri', 'Kelas', 'Jenis Kelamin', 'Kota Asal', 'No. WA Wali', 'Status Terkini', 'Scan Panitia Pulang', 'Scan Security Pulang', 'Scan Security Kembali', 'Scan Panitia Kembali', 'Keterangan Kembali'],
            ...anggota.map((t, idx) => [
                idx + 1, t.kode_tiket, t.nama_santri, t.kelas, t.gender, t.kota_asal, t.wa_wali,
                t.status.replace(/_/g, ' '), fmt(t.waktu_scan_panitia_pulang), fmt(t.waktu_scan_security_pulang),
                fmt(t.waktu_scan_security_kembali), fmt(t.waktu_scan_panitia_kembali),
                t.is_terlambat ? 'TERLAMBAT' : (t.waktu_scan_security_kembali ? 'TEPAT WAKTU' : '-')
            ])
        ];
        const ws = XLSX.utils.aoa_to_sheet(sheetRows);
        ws['!cols'] = [{ wch: 5 }, { wch: 14 }, { wch: 28 }, { wch: 10 }, { wch: 13 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 16 }];
        const wb = XLSX.utils.book_new();
        const sheetName = String(konsulat.nama_rombongan || 'Anggota').replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Anggota';
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
        const safeFileName = String(konsulat.nama_rombongan || 'Konsulat').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_');
        XLSX.writeFile(wb, `Anggota_${konsulat.kode_konsulat}_${safeFileName}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    const bukaModalAturAnggota = (konsulat) => {
        setKonsulatTerpilih(konsulat);
        setSelectedTiketIds(dataTiket.filter(t => t.konsulat_id === konsulat.id).map(t => t.id));
        setSearchAnggota('');
        setFilterKelasAnggota('SEMUA');
        setFilterKotaAnggota('');
        setIsModalAnggotaBuka(true);
    };

    const togglePilihAnggota = (tiketId) => {
        setSelectedTiketIds(prev => (prev.includes(tiketId) ? prev.filter(id => id !== tiketId) : [...prev, tiketId]));
    };

    const handleSimpanAnggotaKonsulat = async () => {
        if (!konsulatTerpilih) return;
        setIsSavingAnggota(true);
        try {
            const anggotaLama = dataTiket.filter(t => t.konsulat_id === konsulatTerpilih.id).map(t => t.id);
            const lamaSet = new Set(anggotaLama);
            const dilepasIds = anggotaLama.filter(id => !selectedTiketIds.includes(id));
            const ditambahIds = selectedTiketIds.filter(id => !lamaSet.has(id));
            const promises = [];
            if (dilepasIds.length > 0) promises.push(supabase.from('perpulangan_liburan').update({ konsulat_id: null }).in('id', dilepasIds));
            if (ditambahIds.length > 0) promises.push(supabase.from('perpulangan_liburan').update({ konsulat_id: konsulatTerpilih.id }).in('id', ditambahIds));
            await Promise.all(promises);
            setIsModalAnggotaBuka(false);
            fetchDetailPeriode(selectedPeriodeId);
        } catch (err) {
            console.error(err);
            alert('Gagal menyimpan anggota rombongan.');
        } finally {
            setIsSavingAnggota(false);
        }
    };

    // --- Download Kartu QR (Santri & Master Konsulat) ---
    const handleDownloadQR = async () => {
        if (!qrPreview) return;
        setIsDownloadingQr(true);
        try {
            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&margin=16&data=${encodeURIComponent(qrPreview.kode)}`;
            const response = await fetch(qrUrl);
            if (!response.ok) throw new Error('Gagal mengambil gambar QR.');
            const blob = await response.blob();
            const imgBitmap = await createImageBitmap(blob);

            const isKonsulat = qrPreview.tipe === 'KONSULAT';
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
        } catch (err) {
            console.error('Gagal mengunduh QR:', err);
            alert('Gagal mengunduh gambar QR. Pastikan koneksi internet stabil.');
        } finally {
            setIsDownloadingQr(false);
        }
    };

    const handleSort = (key) => {
        setSortConfig(prev => ({ key, direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc' }));
        setCurrentPage(1);
    };

    const getSortIcon = (key) => {
        if (sortConfig.key !== key) return <div className="w-4 h-4 opacity-20"><ChevronUp size={16} /></div>;
        return sortConfig.direction === 'asc' ? <ChevronUp size={16} className="text-emerald-600" /> : <ChevronDown size={16} className="text-emerald-600" />;
    };

    const stats = {
        total: dataTiket.length,
        belumPulang: dataTiket.filter(t => t.status === 'BELUM_PULANG').length,
        siapPulang: dataTiket.filter(t => t.status === 'SIAP_PULANG').length,
        sudahPulang: dataTiket.filter(t => ['SUDAH_PULANG', 'PULANG_AWAL'].includes(t.status)).length,
        pulangAwal: dataTiket.filter(t => t.status === 'PULANG_AWAL').length,
        tibaGerbang: dataTiket.filter(t => t.status === 'TIBA_DI_GERBANG').length,
        sudahKembali: dataTiket.filter(t => t.status === 'SUDAH_KEMBALI').length,
        terlambat: dataTiket.filter(t => t.is_terlambat).length
    };

    const daftarKelasUnik = [...new Set(dataTiket.map(t => t.kelas))].filter(k => k !== '-').sort(compareKelas);

    const statsPerKelas = daftarKelasUnik.map(kelas => {
        const items = dataTiket.filter(t => t.kelas === kelas);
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

    const filteredTiket = dataTiket.filter(t => {
        const q = searchQuery.toLowerCase();
        const matchSearch = t.nama_santri.toLowerCase().includes(q) || t.kode_tiket.toLowerCase().includes(q) || t.kota_asal.toLowerCase().includes(q);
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
        const rows = sortedTiket.map((t, idx) => ({
            'No': idx + 1,
            'Kode Tiket': t.kode_tiket,
            'Nama Santri': t.nama_santri,
            'Kelas': t.kelas,
            'Jenis Kelamin': t.gender,
            'Kota Asal': t.kota_asal,
            'Jalur Pulang': t.nama_konsulat || 'Jemput Orang Tua / Mandiri',
            'Status Terkini': t.status.replace(/_/g, ' '),
            'Scan Panitia Pulang': t.waktu_scan_panitia_pulang ? new Date(t.waktu_scan_panitia_pulang).toLocaleString('id-ID') : '-',
            'Scan Security Pulang': t.waktu_scan_security_pulang ? new Date(t.waktu_scan_security_pulang).toLocaleString('id-ID') : '-',
            'Scan Security Kembali': t.waktu_scan_security_kembali ? new Date(t.waktu_scan_security_kembali).toLocaleString('id-ID') : '-',
            'Scan Panitia Kembali': t.waktu_scan_panitia_kembali ? new Date(t.waktu_scan_panitia_kembali).toLocaleString('id-ID') : '-',
            'Keterangan Kembali': t.is_terlambat ? 'TERLAMBAT' : (t.waktu_scan_security_kembali ? 'TEPAT WAKTU' : '-')
        }));
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Rekap Liburan');
        XLSX.writeFile(wb, `Rekap_${(periodeAktifObj?.nama_periode || 'Liburan').replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`);
    };

    const getStatusBadge = (status, isTerlambat) => {
        const badges = {
            BELUM_PULANG: <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-gray-100 text-gray-600">BELUM PULANG</span>,
            SIAP_PULANG: <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-amber-100 text-amber-800">SIAP PULANG (LOLOS PANITIA)</span>,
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

    const filteredAnggotaModal = dataTiket.filter(t => {
        const matchNama = t.nama_santri.toLowerCase().includes(searchAnggota.toLowerCase());
        const matchKelas = filterKelasAnggota === 'SEMUA' || t.kelas === filterKelasAnggota;
        const matchKota = !filterKotaAnggota.trim() || t.kota_asal.toLowerCase().includes(filterKotaAnggota.toLowerCase());
        return matchNama && matchKelas && matchKota;
    });

    const activeKonsulatDetail = konsulatDetail ? (dataKonsulat.find(k => k.id === konsulatDetail.id) || konsulatDetail) : null;
    const semuaAnggotaDetail = activeKonsulatDetail
        ? dataTiket.filter(t => t.konsulat_id === activeKonsulatDetail.id).sort((a, b) => compareKelas(a.kelas, b.kelas) || a.nama_santri.localeCompare(b.nama_santri, 'id'))
        : [];
    const filteredAnggotaDetail = semuaAnggotaDetail.filter(item => {
        const q = searchAnggotaDetail.trim().toLowerCase();
        if (!q) return true;
        return item.nama_santri.toLowerCase().includes(q) || item.kelas.toLowerCase().includes(q) || item.kota_asal.toLowerCase().includes(q) || String(item.kode_tiket || '').toLowerCase().includes(q);
    });

    const isPreviewKonsulat = qrPreview?.tipe === 'KONSULAT';
    const previewPhone = isPreviewKonsulat ? qrPreview?.item?.pj_wa : qrPreview?.item?.wa_wali;
    const previewPhoneLabel = isPreviewKonsulat ? 'WA PJ' : 'WA Wali';
    const previewPublicUrl = qrPreview?.item ? (isPreviewKonsulat ? getPublicKonsulatUrl(qrPreview.item) : getPublicTicketUrl(qrPreview.item)) : null;

    return (
        <div className="animate-fade-in-down p-2 md:p-6 pb-24 max-w-7xl mx-auto">
            {/* Header & Pemilih Periode */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <Calendar className="text-emerald-600" /> Manajemen Perpulangan Liburan
                    </h2>
                    <p className="text-gray-500 text-sm mt-1">Kontrol QR Code keberangkatan, rombongan konsulat, dan kedatangan pasca liburan.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    {isLoadingPeriode ? (
                        <div className="px-4 py-2 bg-gray-100 rounded-xl text-sm text-gray-500 flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Memuat periode...</div>
                    ) : listPeriode.length > 0 && (
                        <select value={selectedPeriodeId} onChange={(e) => setSelectedPeriodeId(e.target.value)} className="px-4 py-2.5 bg-white border border-gray-300 rounded-xl text-sm font-bold text-gray-800 shadow-sm focus:ring-2 focus:ring-emerald-500">
                            {listPeriode.map(p => <option key={p.id} value={p.id}>{p.nama_periode}{p.is_active ? '' : ' (Nonaktif)'}</option>)}
                        </select>
                    )}
                    <button onClick={bukaModalTambahPeriode} className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold flex items-center gap-2 shadow-sm transition-colors">
                        <Plus size={18} /> Periode Baru
                    </button>
                </div>
            </div>

            {hasMissingKonsulatToken && (
                <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-800 flex items-start gap-2.5">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
                    <span>Kolom <strong>token_akses</strong> belum terdeteksi atau masih kosong pada tabel <code>rombongan_konsulat</code>. Jalankan SQL migrasi agar pesan WA PJ otomatis menyertakan link unduh QR Master.</span>
                </div>
            )}

            {!isLoadingPeriode && listPeriode.length === 0 ? (
                <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center shadow-sm">
                    <Calendar className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                    <h3 className="text-lg font-bold text-gray-800">Belum Ada Periode Liburan</h3>
                    <p className="text-sm text-gray-500 mt-1 mb-5 max-w-md mx-auto">Buat periode liburan terlebih dahulu untuk menghasilkan tiket QR santri dan mengatur rombongan konsulat.</p>
                    <button onClick={bukaModalTambahPeriode} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold inline-flex items-center gap-2"><Plus size={18} /> Buat Periode Pertama</button>
                </div>
            ) : periodeAktifObj && (
                <>
                    {/* Banner Info Periode */}
                    <div className="bg-white border border-gray-200 rounded-2xl p-4 md:p-5 mb-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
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
                        <div className="flex flex-wrap items-center gap-2.5">
                            <button onClick={() => bukaModalEditPeriode(periodeAktifObj)} className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"><Pencil size={14} /> Edit Periode</button>
                            <button onClick={() => bukaModalHapusPeriode(periodeAktifObj)} disabled={isLoadingData} className="px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50" title="Hapus Periode Liburan"><Trash2 size={14} /> Hapus</button>
                            <button onClick={() => fetchDetailPeriode(selectedPeriodeId)} className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"><RefreshCw size={14} /> Segarkan</button>
                            <button onClick={handleGenerateTiket} disabled={isGenerating} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition-colors disabled:opacity-50">
                                {isGenerating ? <Loader2 size={15} className="animate-spin" /> : <QrCode size={15} />}
                                {dataTiket.length === 0 ? 'Generate Tiket Santri Aktif' : 'Sinkronkan Santri Baru'}
                            </button>
                        </div>
                    </div>

                    {/* Tab Setting Tampilan Statistik (Global vs Per Kelas + Sub-Tab Perpulangan/Kedatangan) */}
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

                    {/* AREA STATISTIK: RINGKASAN GLOBAL */}
                    {statViewMode === 'GLOBAL' && (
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
                    {statViewMode === 'PER_KELAS' && (
                        <div className="mb-6">
                            {statsPerKelas.length === 0 ? (
                                <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center text-sm text-gray-500">
                                    Belum ada data santri untuk ditampilkan per kelas.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                    {statsPerKelas.map((k) => {
                                        const isSelectedKelas = filterKelas === k.kelas && tabAktif === 'MONITORING';
                                        return (
                                            <div
                                                key={k.kelas}
                                                onClick={() => {
                                                    setTabAktif('MONITORING');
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
                        <button onClick={() => setTabAktif('MONITORING')} className={`flex-1 py-2.5 text-sm font-bold rounded-lg flex justify-center items-center gap-2 transition-all ${tabAktif === 'MONITORING' ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}><Users size={18} /> Tiket & Status ({dataTiket.length})</button>
                        <button onClick={() => setTabAktif('KONSULAT')} className={`flex-1 py-2.5 text-sm font-bold rounded-lg flex justify-center items-center gap-2 transition-all ${tabAktif === 'KONSULAT' ? 'bg-white text-emerald-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}><Bus size={18} /> Rombongan Konsulat ({dataKonsulat.length})</button>
                    </div>

                    {/* TAB 1: MONITORING TIKET SANTRI */}
                    {tabAktif === 'MONITORING' && (
                        <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
                            <div className="p-4 border-b border-gray-200 flex flex-col lg:flex-row gap-3 justify-between">
                                <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 flex-1">
                                    <div className="relative flex-1 min-w-[200px] max-w-xs">
                                        <input type="text" placeholder="Cari nama, kota, kode tiket..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500" />
                                        <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
                                    </div>
                                    <select value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)} className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700">
                                        <option value="SEMUA">Semua Kelas</option>
                                        {daftarKelasUnik.map(k => <option key={k} value={k}>Kelas {k}</option>)}
                                    </select>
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
                                <table className="w-full text-sm text-left min-w-[950px]">
                                    <thead className="text-[11px] text-gray-500 uppercase tracking-wider bg-gray-50 border-b select-none">
                                        <tr>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('nama_santri')}><div className="flex items-center gap-1.5">Santri {getSortIcon('nama_santri')}</div></th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('kelas')}><div className="flex items-center gap-1.5">Kelas {getSortIcon('kelas')}</div></th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('kota_asal')}><div className="flex items-center gap-1.5">Kota Asal {getSortIcon('kota_asal')}</div></th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('jalur')}><div className="flex items-center gap-1.5">Jalur Perpulangan {getSortIcon('jalur')}</div></th>
                                            <th className="px-5 py-3.5 cursor-pointer hover:bg-gray-100 transition-colors" onClick={() => handleSort('status')}><div className="flex items-center gap-1.5">Status Terkini {getSortIcon('status')}</div></th>
                                            <th className="px-5 py-3.5 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {isLoadingData ? (
                                            <tr><td colSpan="6" className="py-12 text-center text-gray-500"><Loader2 className="w-7 h-7 animate-spin mx-auto text-emerald-500 mb-2" /> Memuat data...</td></tr>
                                        ) : currentTiket.length === 0 ? (
                                            <tr><td colSpan="6" className="py-10 text-center text-gray-500">Data tidak ditemukan. Klik "Generate Tiket Santri Aktif" jika belum dibuat.</td></tr>
                                        ) : currentTiket.map((item) => (
                                            <tr key={item.id} className="border-b border-gray-50 hover:bg-emerald-50/30">
                                                <td className="px-5 py-3.5">
                                                    <div className="font-bold text-gray-900">{item.nama_santri}</div>
                                                    <div className="text-xs text-gray-500 mt-0.5 font-mono">{item.kode_tiket}</div>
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
                                                <td className="px-5 py-3.5 text-right">
                                                    <div className="inline-flex items-center gap-2">
                                                        {['BELUM_PULANG', 'SIAP_PULANG'].includes(item.status) && (
                                                            <button onClick={() => handleTandaiPulangAwal(item)} className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition-colors" title="Tandai Santri Pulang Lebih Awal">
                                                                <LogOut size={13} /> Pulang Awal
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => setQrPreview({ kode: item.kode_tiket, judul: item.nama_santri, subjudul: `Kelas ${item.kelas} • ${item.kota_asal}`, tipe: 'SANTRI', item })}
                                                            className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                                                        >
                                                            <QrCode size={14} /> Lihat QR
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <PaginationControls currentPage={safeCurrentPage} totalPages={totalPages} totalItems={sortedTiket.length} itemsPerPage={itemsPerPage} onPageChange={setCurrentPage} onItemsPerPageChange={setItemsPerPage} />
                        </div>
                    )}

                    {/* TAB 2: ROMBONGAN KONSULAT */}
                    {tabAktif === 'KONSULAT' && (
                        <div className="space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
                                <div>
                                    <h3 className="font-bold text-gray-800">Daftar Rombongan Konsulat</h3>
                                    <p className="text-xs text-gray-500">Satu rombongan menggunakan 1 QR Master untuk scan checklist di Panitia dan Security.</p>
                                </div>
                                <button onClick={bukaModalTambahKonsulat} disabled={dataTiket.length === 0} className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50">
                                    <Plus size={18} /> Tambah Rombongan
                                </button>
                            </div>

                            {dataTiket.length === 0 ? (
                                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center text-sm text-amber-800 font-medium">Klik tombol <b>"Generate Tiket Santri Aktif"</b> di atas terlebih dahulu sebelum menambahkan anggota konsulat.</div>
                            ) : dataKonsulat.length === 0 ? (
                                <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-gray-500 text-sm">Belum ada rombongan konsulat pada periode ini.</div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {dataKonsulat.map(k => {
                                        const anggota = dataTiket.filter(t => t.konsulat_id === k.id);
                                        const siapPulangCount = anggota.filter(a => a.status === 'SIAP_PULANG').length;
                                        const sudahPulangCount = anggota.filter(a => ['SUDAH_PULANG', 'PULANG_AWAL', 'TIBA_DI_GERBANG', 'SUDAH_KEMBALI'].includes(a.status)).length;
                                        const sudahKembaliCount = anggota.filter(a => a.status === 'SUDAH_KEMBALI').length;
                                        const waPjHref = getWaPjLink(k, anggota.length);

                                        return (
                                            <div key={k.id} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:border-emerald-300 transition-colors">
                                                <div>
                                                    <div className="flex items-start justify-between gap-2 mb-3">
                                                        <div>
                                                            <span className="text-[10px] font-mono font-black px-2 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-100">{k.kode_konsulat}</span>
                                                            <h4 className="font-black text-gray-800 text-lg mt-1.5">{k.nama_rombongan}</h4>
                                                        </div>
                                                        <div className="flex items-center gap-1 shrink-0">
                                                            <button onClick={() => bukaModalEditKonsulat(k)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit Rombongan"><Pencil size={16} /></button>
                                                            <button onClick={() => handleHapusKonsulat(k)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Hapus Rombongan"><Trash2 size={16} /></button>
                                                        </div>
                                                    </div>
                                                    <div className="text-xs text-gray-600 space-y-1 mb-4">
                                                        <div>PJ / Koordinator: <strong>{k.pj_nama || '-'}</strong></div>
                                                        {k.pj_wa && <div className="flex items-center gap-1 text-gray-500"><Phone size={12} /> {k.pj_wa}</div>}
                                                    </div>
                                                    <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 grid grid-cols-3 gap-2 text-center mb-4">
                                                        <div><div className="text-[10px] font-bold text-gray-400 uppercase">Total</div><div className="text-base font-black text-gray-800">{anggota.length}</div></div>
                                                        <div><div className="text-[10px] font-bold text-amber-600 uppercase">Siap/Keluar</div><div className="text-base font-black text-blue-700">{siapPulangCount + sudahPulangCount}</div></div>
                                                        <div><div className="text-[10px] font-bold text-emerald-600 uppercase">Kembali</div><div className="text-base font-black text-emerald-700">{sudahKembaliCount}</div></div>
                                                    </div>
                                                </div>

                                                <div className="space-y-2 pt-2 border-t border-gray-100">
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <button onClick={() => bukaModalAturAnggota(k)} className="py-2 px-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"><UserPlus size={14} /> Atur Anggota</button>
                                                        <button onClick={() => bukaModalLihatAnggota(k)} className="py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"><Eye size={14} /> Lihat ({anggota.length})</button>
                                                    </div>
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
                                                            <button
                                                                type="button"
                                                                onClick={() => bukaModalEditKonsulat(k)}
                                                                className="py-2 px-3 bg-gray-50 hover:bg-amber-50 text-gray-500 hover:text-amber-700 border border-dashed border-gray-300 hover:border-amber-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                                                                title="Isi nomor WA PJ agar bisa kirim QR Master"
                                                            >
                                                                <Phone size={13} /> Isi WA PJ
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}

            {/* MODAL LIHAT DETAIL ANGGOTA KONSULAT */}
            {activeKonsulatDetail && createPortal(
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gray-900/65 backdrop-blur-sm animate-fade-in" onClick={() => setKonsulatDetail(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[88vh] animate-slide-up" onClick={(e) => e.stopPropagation()}>
                        <div className="px-5 md:px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-start justify-between gap-3">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[10px] font-mono font-black px-2 py-0.5 bg-blue-100 text-blue-700 rounded">{activeKonsulatDetail.kode_konsulat}</span>
                                    <span className="text-[11px] font-bold text-gray-500">{periodeAktifObj?.nama_periode}</span>
                                </div>
                                <h3 className="font-black text-gray-900 text-lg mt-1">{activeKonsulatDetail.nama_rombongan}</h3>
                                <div className="text-xs text-gray-600 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <span>PJ: <strong>{activeKonsulatDetail.pj_nama || '-'}</strong></span>
                                    {activeKonsulatDetail.pj_wa && <span className="inline-flex items-center gap-1"><Phone size={11} /> {activeKonsulatDetail.pj_wa}</span>}
                                </div>
                            </div>
                            <button onClick={() => setKonsulatDetail(null)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded-lg transition-colors shrink-0"><X size={20} /></button>
                        </div>

                        <div className="p-4 border-b border-gray-100 bg-white">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                <div className="relative flex-1">
                                    <input type="text" placeholder="Cari nama santri, kelas, kota asal, atau kode tiket..." value={searchAnggotaDetail} onChange={(e) => setSearchAnggotaDetail(e.target.value)} className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500" />
                                    <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
                                </div>
                                <button onClick={() => handleExportExcelKonsulat(activeKonsulatDetail)} disabled={semuaAnggotaDetail.length === 0} className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 shrink-0">
                                    <FileSpreadsheet size={14} /> Export Excel
                                </button>
                            </div>
                        </div>

                        <div className="p-4 overflow-y-auto flex-1 bg-gray-50/50 space-y-2">
                            {filteredAnggotaDetail.length === 0 ? (
                                <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-xs text-gray-500">
                                    {semuaAnggotaDetail.length === 0 ? 'Belum ada santri yang terdaftar di rombongan ini. Gunakan tombol Atur Anggota pada kartu rombongan untuk menambahkan.' : 'Anggota tidak ditemukan.'}
                                </div>
                            ) : filteredAnggotaDetail.map((item, idx) => {
                                const waWaliHref = getWaTiketLink(item);
                                return (
                                    <div key={item.id} className="bg-white p-3.5 rounded-xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="flex items-start gap-3 min-w-0">
                                            <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-500 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">{idx + 1}</span>
                                            <div className="min-w-0">
                                                <div className="font-bold text-sm text-gray-900">{item.nama_santri}</div>
                                                <div className="text-[11px] text-gray-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                                    <span className="font-bold text-gray-700">Kelas {item.kelas}</span>
                                                    <span>•</span><span>{item.kota_asal}</span>
                                                    <span>•</span><span className="font-mono text-emerald-700 font-bold">{item.kode_tiket}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2 sm:justify-end shrink-0 pl-9 sm:pl-0">
                                            {getStatusBadge(item.status, item.is_terlambat)}
                                            <button onClick={() => setQrPreview({ kode: item.kode_tiket, judul: item.nama_santri, subjudul: `Kelas ${item.kelas} • ${item.kota_asal}`, tipe: 'SANTRI', item })} className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors"><QrCode size={13} /> QR</button>
                                            {waWaliHref && (
                                                <a href={waWaliHref} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors" title={`Kirim pesan lengkap & link QR ke WA Wali (${item.nama_wali})`}><MessageCircle size={13} /> WA Wali</a>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
                            <span className="text-xs text-gray-500">Menampilkan <strong className="text-gray-800">{filteredAnggotaDetail.length}</strong> dari <strong className="text-gray-800">{semuaAnggotaDetail.length}</strong> santri</span>
                            <button onClick={() => setKonsulatDetail(null)} className="px-4 py-2 text-xs font-bold text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 rounded-xl transition-colors">Tutup</button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL BUAT / EDIT PERIODE */}
            {isModalPeriodeBuka && createPortal(
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm" onClick={tutupModalPeriode}>
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                            <h3 className="font-bold text-gray-800 text-lg">{editingPeriodeId ? 'Edit Periode Liburan' : 'Buat Periode Liburan'}</h3>
                            <button onClick={tutupModalPeriode} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
                        </div>
                        <form onSubmit={handleSimpanPeriode} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Nama Periode Liburan <span className="text-red-500">*</span></label>
                                <input type="text" required placeholder="Contoh: Libur Semester Ganjil 2026" value={formPeriode.nama_periode} onChange={(e) => setFormPeriode({ ...formPeriode, nama_periode: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Jadwal Mulai Perpulangan <span className="text-red-500">*</span></label>
                                <input type="datetime-local" required value={formPeriode.tanggal_mulai} onChange={(e) => setFormPeriode({ ...formPeriode, tanggal_mulai: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Batas Waktu Kembali ke Pondok <span className="text-red-500">*</span></label>
                                <input type="datetime-local" required value={formPeriode.batas_kembali} onChange={(e) => setFormPeriode({ ...formPeriode, batas_kembali: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500" />
                                <p className="text-[11px] text-gray-500 mt-1">Santri yang tiba di gerbang melewati waktu ini otomatis ditandai Terlambat (tidak mengubah status scan yang sudah tercatat).</p>
                            </div>
                            {editingPeriodeId && (
                                <label className="flex items-start gap-2.5 p-3 bg-gray-50 border border-gray-200 rounded-xl cursor-pointer">
                                    <input type="checkbox" checked={formPeriode.is_active} onChange={(e) => setFormPeriode({ ...formPeriode, is_active: e.target.checked })} className="mt-0.5 w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500" />
                                    <div>
                                        <div className="text-sm font-bold text-gray-800">Periode Aktif</div>
                                        <div className="text-[11px] text-gray-500">Nonaktifkan jika masa liburan dan kedatangan sudah selesai.</div>
                                    </div>
                                </label>
                            )}
                            <div className="pt-2 flex justify-end gap-2">
                                <button type="button" onClick={tutupModalPeriode} className="px-4 py-2 text-sm font-bold text-gray-600 hover:bg-gray-100 rounded-xl">Batal</button>
                                <button type="submit" disabled={isSavingPeriode} className="px-5 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50">
                                    {isSavingPeriode ? 'Menyimpan...' : (editingPeriodeId ? 'Simpan Perubahan' : 'Simpan Periode')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL KONFIRMASI HAPUS PERIODE */}
            {periodeUntukHapus && createPortal(
                <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm" onClick={tutupModalHapusPeriode}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
                        <div className="px-6 py-4 border-b border-red-100 bg-red-50 flex items-center justify-between">
                            <h3 className="font-bold text-red-800 text-lg flex items-center gap-2"><AlertTriangle size={20} /> Hapus Periode Liburan</h3>
                            <button onClick={tutupModalHapusPeriode} className="text-red-400 hover:text-red-700"><X size={20} /></button>
                        </div>
                        <div className="p-6 space-y-4">
                            <p className="text-sm text-gray-700 leading-relaxed">Anda akan menghapus periode <strong className="text-gray-900">"{periodeUntukHapus.nama_periode}"</strong> beserta seluruh data yang terhubung di dalamnya:</p>
                            <div className="bg-red-50/70 border border-red-200 rounded-xl p-3.5 text-xs text-red-800 space-y-1">
                                <div>• <strong>{dataTiket.length}</strong> data E-Tiket & status scan santri</div>
                                <div>• <strong>{dataKonsulat.length}</strong> rombongan konsulat & QR Master</div>
                            </div>
                            <p className="text-xs text-gray-500">Tindakan ini permanen dan tidak bisa dikembalikan. Jika hanya ingin mengarsipkan liburan yang sudah selesai, gunakan tombol <b>Edit Periode</b> lalu matikan centang <b>Periode Aktif</b>.</p>
                            <label className="flex items-start gap-2.5 p-3 bg-gray-50 border border-gray-200 rounded-xl cursor-pointer">
                                <input type="checkbox" checked={konfirmasiHapusChecked} onChange={(e) => setKonfirmasiHapusChecked(e.target.checked)} className="mt-0.5 w-4 h-4 text-red-600 rounded focus:ring-red-500" />
                                <span className="text-xs font-bold text-gray-800">Saya memahami seluruh tiket dan rombongan konsulat pada periode ini akan dihapus permanen.</span>
                            </label>
                        </div>
                        <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-2">
                            <button type="button" onClick={tutupModalHapusPeriode} disabled={isDeletingPeriode} className="px-4 py-2 text-sm font-bold text-gray-600 hover:bg-gray-200 rounded-xl disabled:opacity-50">Batal</button>
                            <button type="button" onClick={handleHapusPeriode} disabled={!konfirmasiHapusChecked || isDeletingPeriode} className="px-5 py-2 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                                {isDeletingPeriode ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                                {isDeletingPeriode ? 'Menghapus...' : 'Hapus Permanen'}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL TAMBAH / EDIT KONSULAT */}
            {isModalKonsulatBuka && createPortal(
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm" onClick={tutupModalKonsulat}>
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                            <h3 className="font-bold text-gray-800 text-lg">{editingKonsulatId ? 'Edit Rombongan Konsulat' : 'Tambah Rombongan Konsulat'}</h3>
                            <button onClick={tutupModalKonsulat} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
                        </div>
                        <form onSubmit={handleSimpanKonsulat} className="p-6 space-y-4">
                            {editingKonsulatId && formKonsulat.kode_konsulat && (
                                <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl flex items-center justify-between">
                                    <div>
                                        <div className="text-[10px] font-bold uppercase text-blue-600">Kode QR Master (Tetap)</div>
                                        <div className="text-[11px] text-blue-800">Tidak berubah agar QR yang sudah dibagikan tetap valid.</div>
                                    </div>
                                    <span className="font-mono text-xs font-black px-2.5 py-1 bg-white text-blue-700 border border-blue-200 rounded-lg">{formKonsulat.kode_konsulat}</span>
                                </div>
                            )}
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Nama Rombongan / Bus <span className="text-red-500">*</span></label>
                                <input type="text" required placeholder="Contoh: Konsulat Jakarta - Bus 1" value={formKonsulat.nama_rombongan} onChange={(e) => setFormKonsulat({ ...formKonsulat, nama_rombongan: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Nama Koordinator / PJ</label>
                                <input type="text" placeholder="Contoh: Ustadz Ahmad / Pak Budi" value={formKonsulat.pj_nama} onChange={(e) => setFormKonsulat({ ...formKonsulat, pj_nama: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-1">Nomor WhatsApp PJ</label>
                                <input type="text" placeholder="Contoh: 081234567890" value={formKonsulat.pj_wa} onChange={(e) => setFormKonsulat({ ...formKonsulat, pj_wa: e.target.value })} className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono focus:ring-2 focus:ring-emerald-500" />
                            </div>
                            <div className="pt-2 flex justify-end gap-2">
                                <button type="button" onClick={tutupModalKonsulat} className="px-4 py-2 text-sm font-bold text-gray-600 hover:bg-gray-100 rounded-xl">Batal</button>
                                <button type="submit" disabled={isSavingKonsulat} className="px-5 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50">
                                    {isSavingKonsulat ? 'Menyimpan...' : (editingKonsulatId ? 'Simpan Perubahan' : 'Buat Rombongan')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL ATUR ANGGOTA KONSULAT */}
            {isModalAnggotaBuka && konsulatTerpilih && createPortal(
                <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm" onClick={() => setIsModalAnggotaBuka(false)}>
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[88vh]" onClick={(e) => e.stopPropagation()}>
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
                            <div>
                                <h3 className="font-bold text-gray-800 text-lg">Anggota: {konsulatTerpilih.nama_rombongan}</h3>
                                <p className="text-xs text-gray-500">Terpilih: <strong className="text-emerald-700">{selectedTiketIds.length} Santri</strong></p>
                            </div>
                            <button onClick={() => setIsModalAnggotaBuka(false)} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
                        </div>
                        <div className="p-4 border-b border-gray-100 bg-gray-50/50 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div className="relative">
                                <input type="text" placeholder="Cari nama santri..." value={searchAnggota} onChange={(e) => setSearchAnggota(e.target.value)} className="w-full pl-8 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-xs" />
                                <Search size={14} className="absolute left-2.5 top-2.5 text-gray-400" />
                            </div>
                            <select value={filterKelasAnggota} onChange={(e) => setFilterKelasAnggota(e.target.value)} className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium">
                                <option value="SEMUA">Semua Kelas</option>
                                {daftarKelasUnik.map(k => <option key={k} value={k}>Kelas {k}</option>)}
                            </select>
                            <div className="relative">
                                <input type="text" placeholder="Filter kota asal..." value={filterKotaAnggota} onChange={(e) => setFilterKotaAnggota(e.target.value)} className="w-full pl-8 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-xs" />
                                <MapPin size={14} className="absolute left-2.5 top-2.5 text-gray-400" />
                            </div>
                        </div>
                        <div className="p-4 overflow-y-auto flex-1 space-y-1.5">
                            {filteredAnggotaModal.map(santri => {
                                const isChecked = selectedTiketIds.includes(santri.id);
                                const diKonsulatLain = santri.konsulat_id && santri.konsulat_id !== konsulatTerpilih.id;
                                return (
                                    <label key={santri.id} className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors ${isChecked ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-gray-100 hover:bg-gray-50'}`}>
                                        <div className="flex items-center gap-3">
                                            <input type="checkbox" checked={isChecked} onChange={() => togglePilihAnggota(santri.id)} className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500" />
                                            <div>
                                                <div className="font-bold text-sm text-gray-800">{santri.nama_santri}</div>
                                                <div className="text-[11px] text-gray-500">Kelas {santri.kelas} • Asal: <b>{santri.kota_asal}</b></div>
                                            </div>
                                        </div>
                                        {diKonsulatLain && !isChecked && <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-800 rounded">Di: {santri.nama_konsulat}</span>}
                                    </label>
                                );
                            })}
                        </div>
                        <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-2">
                            <button onClick={() => setIsModalAnggotaBuka(false)} className="px-4 py-2 text-sm font-bold text-gray-600 hover:bg-gray-200 rounded-xl">Batal</button>
                            <button onClick={handleSimpanAnggotaKonsulat} disabled={isSavingAnggota} className="px-5 py-2 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50">
                                {isSavingAnggota ? 'Menyimpan...' : `Simpan Anggota (${selectedTiketIds.length})`}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL PREVIEW QR (RINGKAS: 1 TOMBOL UTAMA UNDUH PNG) */}
            {qrPreview && createPortal(
                <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm animate-fade-in" onClick={() => setQrPreview(null)}>
                    <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden text-center animate-slide-up" onClick={(e) => e.stopPropagation()}>
                        <div className={`px-6 py-4 border-b flex items-center justify-between ${isPreviewKonsulat ? 'bg-blue-50 border-blue-100' : 'bg-emerald-50 border-emerald-100'}`}>
                            <span className={`text-xs font-black uppercase tracking-wider ${isPreviewKonsulat ? 'text-blue-700' : 'text-emerald-700'}`}>
                                {isPreviewKonsulat ? 'QR Master Konsulat' : 'E-Tiket Santri'}
                            </span>
                            <button onClick={() => setQrPreview(null)} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
                        </div>
                        <div className="p-6">
                            <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-gray-200 inline-block mb-4">
                                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=10&data=${encodeURIComponent(qrPreview.kode)}`} alt={qrPreview.kode} className="w-52 h-52 mx-auto" />
                            </div>
                            <div className="font-mono font-black text-xl text-gray-900 tracking-wider">{qrPreview.kode}</div>
                            <div className="font-bold text-base text-gray-800 mt-1">{qrPreview.judul}</div>
                            <div className="text-xs text-gray-500 mt-0.5">{qrPreview.subjudul}</div>

                            {!isPreviewKonsulat && qrPreview.item?.nama_konsulat && (
                                <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold"><Bus size={13} /> {qrPreview.item.nama_konsulat}</div>
                            )}

                            {previewPhone && previewPhone !== '-' && (
                                <div className="mt-4 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                    <span className="text-gray-500">{previewPhoneLabel}: <strong className="text-gray-800 font-mono">{previewPhone}</strong></span>
                                    <button type="button" onClick={() => handleCopyText(previewPhone, `Nomor ${previewPhoneLabel} (${previewPhone}) disalin.`)} className="px-2 py-1 bg-white border border-gray-200 hover:bg-emerald-50 text-emerald-700 rounded-lg font-bold inline-flex items-center gap-1">
                                        <Copy size={12} /> Salin
                                    </button>
                                </div>
                            )}

                            <div className="mt-5 space-y-3">
                                <button type="button" onClick={handleDownloadQR} disabled={isDownloadingQr} className="w-full py-3 bg-gray-900 hover:bg-gray-800 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-60">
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

export default ManajemenLiburan;
