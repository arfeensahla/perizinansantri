import React, { useState, useEffect, useContext, useRef } from 'react';
import {
    Search, CheckCircle, XCircle, Camera, User, Clock, ShieldCheck,
    Loader2, MapPin, Bus, Users, CheckSquare, Square, AlertTriangle,
    ClipboardCheck, Home
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';
import { AuthContext } from '../../App';
import { Html5Qrcode } from 'html5-qrcode';

// Helper: Cek apakah waktu scan keluar jatuh pada hari yang sama dengan hari ini (WIB)
const isKeluarHariIni = (waktuKeluar) => {
    if (!waktuKeluar) return false;
    const tglKeluar = new Date(waktuKeluar).toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' });
    const tglHariIni = new Date().toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta' });
    return tglKeluar === tglHariIni;
};

const formatJamWIB = (waktu) => {
    if (!waktu) return '-';
    return new Date(waktu).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta'
    });
};

const ScanQR = ({ menuContext }) => {
    const { user } = useContext(AuthContext);

    // 'camera' | 'manual' | 'search_name'
    const [scanMode, setScanMode] = useState('camera');
    const [manualCode, setManualCode] = useState('');

    // 'idle' | 'scanning' | 'liburan_confirm' | 'konsulat_confirm' | 'success_auto' | 'error'
    const [scanStatus, setScanStatus] = useState('idle');
    const [scanResult, setScanResult] = useState(null);
    const [isSubmittingConfirm, setIsSubmittingConfirm] = useState(false);

    // --- State Khusus Tiket Liburan Individu ---
    const [liburanConfirmData, setLiburanConfirmData] = useState(null);

    // --- State Khusus Rombongan Konsulat (Checklist) ---
    const [konsulatConfirmData, setKonsulatConfirmData] = useState(null);
    const [konsulatPhase, setKonsulatPhase] = useState('BERANGKAT'); // 'BERANGKAT' | 'KEMBALI'
    const [selectedMemberIds, setSelectedMemberIds] = useState([]);
    const [searchMemberQuery, setSearchMemberQuery] = useState('');

    // --- State Pencarian Nama Santri (Tanpa QR) ---
    const [activePeriode, setActivePeriode] = useState(null);
    const [listTiketPeriode, setListTiketPeriode] = useState([]);
    const [isLoadingSearchList, setIsLoadingSearchList] = useState(false);
    const [nameSearchQuery, setNameSearchQuery] = useState('');

    const html5QrCodeRef = useRef(null);
    const isProcessingRef = useRef(false);

    const isPosKesantrian = menuContext?.includes('Kesantrian');
    const posName = isPosKesantrian ? 'Pos Kesantrian / Panitia (Tahap 1)' : 'Pos Keamanan Gerbang (Tahap 2)';

    // ==========================================
    // MUAT DATA PERIODE LIBURAN AKTIF (UNTUK CARI NAMA)
    // ==========================================
    useEffect(() => {
        fetchActivePeriodeLiburan();
    }, []);

    const fetchActivePeriodeLiburan = async () => {
        setIsLoadingSearchList(true);
        try {
            const { data: periodeData } = await supabase
                .from('periode_liburan')
                .select('*')
                .eq('is_active', true)
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (periodeData) {
                setActivePeriode(periodeData);
                const { data: tiketData } = await supabase
                    .from('perpulangan_liburan')
                    .select(`
                        *,
                        santri ( id, nama_lengkap, kota_asal, kelas ( nama_kelas ) ),
                        rombongan_konsulat ( id, nama_rombongan, kode_konsulat )
                    `)
                    .eq('periode_id', periodeData.id);

                const formatted = (tiketData || [])
                    .map(t => ({
                        ...t,
                        nama_santri: t.santri?.nama_lengkap || '-',
                        kelas: t.santri?.kelas?.nama_kelas || '-',
                        kota_asal: t.santri?.kota_asal || '-',
                        nama_konsulat: t.rombongan_konsulat?.nama_rombongan || null
                    }))
                    .sort((a, b) => a.nama_santri.localeCompare(b.nama_santri, 'id'));

                setListTiketPeriode(formatted);
            }
        } catch (err) {
            console.error('Gagal memuat data liburan aktif:', err);
        } finally {
            setIsLoadingSearchList(false);
        }
    };

    // ==========================================
    // MESIN KAMERA & SCANNER OTOMATIS
    // ==========================================
    useEffect(() => {
        if (scanMode === 'camera' && scanStatus === 'idle') {
            isProcessingRef.current = false;
            const startCamera = async () => {
                try {
                    const container = document.getElementById('qr-reader-container');
                    if (!container) return;

                    html5QrCodeRef.current = new Html5Qrcode('qr-reader-container');

                    await html5QrCodeRef.current.start(
                        { facingMode: 'environment' },
                        { fps: 10, qrbox: { width: 250, height: 250 } },
                        (decodedText) => {
                            if (isProcessingRef.current) return;
                            isProcessingRef.current = true;

                            if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
                                html5QrCodeRef.current.stop().then(() => {
                                    routeQRCode(decodedText);
                                }).catch(() => {
                                    routeQRCode(decodedText);
                                });
                            } else {
                                routeQRCode(decodedText);
                            }
                        },
                        () => { /* Abaikan error frame */ }
                    );
                } catch (err) {
                    console.error('Kamera gagal diakses:', err);
                }
            };

            const timer = setTimeout(startCamera, 300);

            return () => {
                clearTimeout(timer);
                if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
                    html5QrCodeRef.current.stop().catch(console.error);
                }
            };
        }
    }, [scanMode, scanStatus]);

    const handleClear = () => {
        isProcessingRef.current = false;
        setScanStatus('idle');
        setScanResult(null);
        setLiburanConfirmData(null);
        setKonsulatConfirmData(null);
        setSelectedMemberIds([]);
        setSearchMemberQuery('');
        setManualCode('');
    };

    useEffect(() => {
        handleClear();
    }, [menuContext]);

    // ==========================================
    // ROUTER KODE QR (IZIN REGULER VS LIBURAN VS KONSULAT)
    // ==========================================
    const handleSearchQR = (e) => {
        if (e) e.preventDefault();
        routeQRCode(manualCode);
    };

    const routeQRCode = async (rawCode) => {
        if (!rawCode || !rawCode.trim()) return;
        const cleanCode = rawCode.replace(/[\r\n\s]+/g, '').trim().toUpperCase();
        setManualCode(cleanCode);
        setScanStatus('scanning');
        setScanResult(null);

        if (cleanCode.startsWith('KSL-')) {
            await processKonsulatQR(cleanCode);
        } else if (cleanCode.startsWith('LBR-')) {
            await processLiburanIndividuQR(cleanCode);
        } else {
            await processRegulerPermitQR(cleanCode);
        }
    };

    // ==========================================
    // HELPER TUTUP IZIN REGULER TERBUKA SAAT KEMBALI LIBURAN
    // ==========================================
    const closeOpenRegularPermits = async (santriIds, waktuSekarang) => {
        if (!santriIds || santriIds.length === 0) return;
        try {
            const { data: openPermits } = await supabase
                .from('perizinan')
                .select('id, waktu_scan_security_kembali')
                .in('santri_id', santriIds)
                .in('status', ['DISETUJUI', 'DI_LUAR', 'TERLAMBAT']);

            if (openPermits && openPermits.length > 0) {
                for (const p of openPermits) {
                    await supabase
                        .from('perizinan')
                        .update({
                            status: 'SELESAI',
                            waktu_scan_security_kembali: p.waktu_scan_security_kembali || waktuSekarang,
                            waktu_kembali_aktual: waktuSekarang
                        })
                        .eq('id', p.id);
                }
            }
        } catch (err) {
            console.error('Gagal menutup izin reguler terbuka saat kembali liburan:', err);
        }
    };

    // ==========================================
    // 1. LOGIKA TIKET LIBURAN INDIVIDU (LBR-...)
    // ==========================================
    const processLiburanIndividuQR = async (cleanCode) => {
        try {
            const { data: tiket, error } = await supabase
                .from('perpulangan_liburan')
                .select(`
                    *,
                    santri ( nama_lengkap, kota_asal, kelas ( nama_kelas ) ),
                    rombongan_konsulat ( nama_rombongan, kode_konsulat ),
                    periode_liburan ( id, nama_periode, tanggal_mulai, batas_kembali )
                `)
                .eq('kode_tiket', cleanCode)
                .maybeSingle();

            if (error) throw error;

            if (!tiket) {
                setScanResult({ errorMessage: `Tiket liburan tidak ditemukan untuk kode: [ ${cleanCode} ].` });
                setScanStatus('error');
                return;
            }

            prepareLiburanConfirmation(tiket);
        } catch (err) {
            console.error(err);
            setScanResult({ errorMessage: `Gagal memeriksa tiket liburan: ${err.message}` });
            setScanStatus('error');
        }
    };

    const prepareLiburanConfirmation = (tiket) => {
        const status = tiket.status || 'BELUM_PULANG';
        let nextStatus = '';
        let actionLabel = '';
        let stageTitle = '';
        let errorMessage = '';

        if (isPosKesantrian) {
            // POS PANITIA / KESANTRIAN
            if (status === 'BELUM_PULANG') {
                nextStatus = 'SIAP_PULANG';
                stageTitle = 'Tahap 1 Berangkat • Cek Kerapihan';
                actionLabel = 'Konfirmasi Lolos Kerapihan (Siap Pulang)';
            } else if (status === 'SIAP_PULANG') {
                errorMessage = 'Santri ini sudah lolos cek kerapihan Panitia. Silakan arahkan santri menuju Pos Security Gerbang.';
            } else if (status === 'SUDAH_PULANG' || status === 'PULANG_AWAL') {
                errorMessage = 'PELANGGARAN ALUR: Santri belum melakukan scan kedatangan di Pos Security Gerbang.';
            } else if (status === 'TIBA_DI_GERBANG') {
                nextStatus = 'SUDAH_KEMBALI';
                stageTitle = 'Tahap 2 Kembali • Cek Barang & Kerapihan';
                actionLabel = 'Konfirmasi Lolos Pemeriksaan (Selesai)';
            } else if (status === 'SUDAH_KEMBALI') {
                errorMessage = 'Santri ini sudah menyelesaikan seluruh proses kedatangan pasca liburan.';
            }
        } else {
            // POS SECURITY GERBANG
            if (status === 'BELUM_PULANG') {
                errorMessage = 'PELANGGARAN ALUR: Santri belum dicek kerapihan oleh Panitia. Arahkan kembali ke Pos Panitia.';
            } else if (status === 'SIAP_PULANG') {
                nextStatus = 'SUDAH_PULANG';
                stageTitle = 'Tahap 2 Berangkat • Keluar Gerbang';
                actionLabel = 'Konfirmasi Keluar Pondok (Sudah Pulang)';
            } else if (status === 'SUDAH_PULANG' || status === 'PULANG_AWAL') {
                // KUNCI WAKTU BEDA HARI: Cegah double-scan langsung jadi TIBA DI GERBANG di hari yang sama
                if (isKeluarHariIni(tiket.waktu_scan_security_pulang)) {
                    const jamKeluar = formatJamWIB(tiket.waktu_scan_security_pulang);
                    errorMessage = `Santri ini baru saja tercatat keluar gerbang hari ini pukul ${jamKeluar} WIB. Scan kedatangan (Tiba di Gerbang) hanya dapat dilakukan di hari berikutnya.`;
                } else {
                    nextStatus = 'TIBA_DI_GERBANG';
                    stageTitle = status === 'PULANG_AWAL'
                        ? 'Tahap 1 Kembali • Tiba di Gerbang (Ex-Pulang Awal)'
                        : 'Tahap 1 Kembali • Tiba di Gerbang';
                    actionLabel = 'Konfirmasi Tiba di Gerbang';
                }
            } else if (status === 'TIBA_DI_GERBANG') {
                errorMessage = 'Santri sudah tercatat tiba di gerbang. Arahkan santri ke meja Panitia Kedatangan untuk pemeriksaan barang.';
            } else if (status === 'SUDAH_KEMBALI') {
                errorMessage = 'Santri ini sudah menyelesaikan seluruh proses kedatangan pasca liburan.';
            }
        }

        if (errorMessage) {
            setScanResult({ errorMessage });
            setScanStatus('error');
            return;
        }

        const batasKembali = tiket.periode_liburan?.batas_kembali || activePeriode?.batas_kembali;
        const isLateNow = nextStatus === 'TIBA_DI_GERBANG' && batasKembali
            ? new Date().getTime() > new Date(batasKembali).getTime()
            : false;

        setLiburanConfirmData({
            tiket,
            nextStatus,
            stageTitle,
            actionLabel,
            isLateNow,
            batasKembali
        });
        setScanStatus('liburan_confirm');
    };

    const handleConfirmLiburanIndividu = async () => {
        if (!liburanConfirmData) return;
        setIsSubmittingConfirm(true);
        const { tiket, nextStatus, isLateNow } = liburanConfirmData;
        const waktuSekarang = new Date().toISOString();
        const namaSantri = tiket.santri?.nama_lengkap || tiket.nama_santri || 'Santri';

        try {
            let updatePayload = { status: nextStatus };
            let auditAksi = '';
            let auditKeterangan = '';

            if (nextStatus === 'SIAP_PULANG') {
                updatePayload.waktu_scan_panitia_pulang = waktuSekarang;
                updatePayload.panitia_pulang_id = user?.id || null;
                auditAksi = 'LIBURAN_PANITIA_PULANG';
                auditKeterangan = `Liburan: ${namaSantri} lolos cek kerapihan Panitia (SIAP PULANG).`;
            } else if (nextStatus === 'SUDAH_PULANG') {
                updatePayload.waktu_scan_security_pulang = waktuSekarang;
                updatePayload.security_pulang_id = user?.id || null;
                auditAksi = 'LIBURAN_SECURITY_PULANG';
                auditKeterangan = `Liburan: ${namaSantri} keluar gerbang pondok (SUDAH PULANG).`;
            } else if (nextStatus === 'TIBA_DI_GERBANG') {
                updatePayload.waktu_scan_security_kembali = waktuSekarang;
                updatePayload.security_kembali_id = user?.id || null;
                updatePayload.is_terlambat = isLateNow;
                auditAksi = 'LIBURAN_SECURITY_KEMBALI';
                auditKeterangan = `Liburan: ${namaSantri} tiba di gerbang (${isLateNow ? 'TERLAMBAT' : 'TEPAT WAKTU'}).`;
            } else if (nextStatus === 'SUDAH_KEMBALI') {
                updatePayload.waktu_scan_panitia_kembali = waktuSekarang;
                updatePayload.panitia_kembali_id = user?.id || null;
                auditAksi = 'LIBURAN_PANITIA_KEMBALI';
                auditKeterangan = `Liburan: ${namaSantri} lolos cek barang & kerapihan kedatangan (SUDAH KEMBALI).`;
            }

            const { error: updateErr } = await supabase
                .from('perpulangan_liburan')
                .update(updatePayload)
                .eq('id', tiket.id);

            if (updateErr) throw updateErr;

            // Jika santri kembali dari masa liburan, tutup otomatis izin reguler yang masih terbuka (jika sebelumnya pulang awal)
            if (nextStatus === 'TIBA_DI_GERBANG' && tiket.santri_id) {
                await closeOpenRegularPermits([tiket.santri_id], waktuSekarang);
            }

            if (user?.id) {
                await supabase.from('audit_log').insert([{
                    user_id: user.id,
                    aksi: auditAksi,
                    tabel_terdampak: 'perpulangan_liburan',
                    data_id: tiket.id,
                    keterangan: auditKeterangan
                }]);
            }

            fetchActivePeriodeLiburan();

            setScanResult({
                kode: tiket.kode_tiket,
                santri: namaSantri,
                kelas: tiket.santri?.kelas?.nama_kelas || tiket.kelas || '-',
                jenis: tiket.rombongan_konsulat?.nama_rombongan
                    ? `LIBURAN (${tiket.rombongan_konsulat.nama_rombongan})`
                    : 'PERPULANGAN LIBURAN',
                statusIzin: `${nextStatus.replace(/_/g, ' ')}${isLateNow ? ' (TERLAMBAT)' : ''}`,
                batasWaktu: liburanConfirmData.batasKembali
                    ? new Date(liburanConfirmData.batasKembali).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) + ' WIB'
                    : '-'
            });
            setLiburanConfirmData(null);
            setScanStatus('success_auto');
        } catch (err) {
            console.error(err);
            alert('Gagal menyimpan status liburan: ' + err.message);
        } finally {
            setIsSubmittingConfirm(false);
        }
    };

    // ==========================================
    // 2. LOGIKA QR MASTER KONSULAT (KSL-...)
    // ==========================================
    const processKonsulatQR = async (cleanCode) => {
        try {
            const { data: konsulat, error: kslErr } = await supabase
                .from('rombongan_konsulat')
                .select(`
                    *,
                    periode_liburan ( id, nama_periode, tanggal_mulai, batas_kembali )
                `)
                .eq('kode_konsulat', cleanCode)
                .maybeSingle();

            if (kslErr) throw kslErr;

            if (!konsulat) {
                setScanResult({ errorMessage: `QR Master Konsulat tidak ditemukan untuk kode: [ ${cleanCode} ].` });
                setScanStatus('error');
                return;
            }

            const { data: members, error: memErr } = await supabase
                .from('perpulangan_liburan')
                .select(`
                    *,
                    santri ( id, nama_lengkap, kota_asal, kelas ( nama_kelas ) )
                `)
                .eq('konsulat_id', konsulat.id);

            if (memErr) throw memErr;

            const formattedMembers = (members || [])
                .map(m => ({
                    ...m,
                    nama_santri: m.santri?.nama_lengkap || '-',
                    kelas: m.santri?.kelas?.nama_kelas || '-',
                    kota_asal: m.santri?.kota_asal || '-'
                }))
                .sort((a, b) => a.nama_santri.localeCompare(b.nama_santri, 'id'));

            if (formattedMembers.length === 0) {
                setScanResult({ errorMessage: `Rombongan "${konsulat.nama_rombongan}" belum memiliki anggota santri.` });
                setScanStatus('error');
                return;
            }

            // Deteksi otomatis fase Berangkat vs Kembali (termasuk kunci beda hari untuk Security)
            const isEligibleBerangkat = (m) => isPosKesantrian ? m.status === 'BELUM_PULANG' : m.status === 'SIAP_PULANG';
            const isEligibleKembali = (m) => isPosKesantrian
                ? m.status === 'TIBA_DI_GERBANG'
                : (['SUDAH_PULANG', 'PULANG_AWAL'].includes(m.status) && !isKeluarHariIni(m.waktu_scan_security_pulang));

            const countBerangkat = formattedMembers.filter(isEligibleBerangkat).length;
            const countKembali = formattedMembers.filter(isEligibleKembali).length;

            const initialPhase = (countKembali > 0 && countBerangkat === 0) ? 'KEMBALI' : 'BERANGKAT';

            setKonsulatPhase(initialPhase);
            setKonsulatConfirmData({ konsulat, members: formattedMembers });
            setSelectedMemberIds(
                formattedMembers
                    .filter(initialPhase === 'BERANGKAT' ? isEligibleBerangkat : isEligibleKembali)
                    .map(m => m.id)
            );
            setSearchMemberQuery('');
            setScanStatus('konsulat_confirm');
        } catch (err) {
            console.error(err);
            setScanResult({ errorMessage: `Gagal memuat data konsulat: ${err.message}` });
            setScanStatus('error');
        }
    };

    const handleSwitchKonsulatPhase = (newPhase) => {
        if (!konsulatConfirmData) return;
        setKonsulatPhase(newPhase);
        const isEligible = (m) => {
            if (newPhase === 'BERANGKAT') {
                return isPosKesantrian ? m.status === 'BELUM_PULANG' : m.status === 'SIAP_PULANG';
            }
            return isPosKesantrian
                ? m.status === 'TIBA_DI_GERBANG'
                : (['SUDAH_PULANG', 'PULANG_AWAL'].includes(m.status) && !isKeluarHariIni(m.waktu_scan_security_pulang));
        };

        setSelectedMemberIds(
            konsulatConfirmData.members.filter(isEligible).map(m => m.id)
        );
    };

    const toggleMemberSelection = (memberId) => {
        setSelectedMemberIds(prev =>
            prev.includes(memberId) ? prev.filter(id => id !== memberId) : [...prev, memberId]
        );
    };

    const handleConfirmKonsulatBatch = async () => {
        if (!konsulatConfirmData || selectedMemberIds.length === 0) return;
        setIsSubmittingConfirm(true);

        const { konsulat, members } = konsulatConfirmData;
        const waktuSekarang = new Date().toISOString();

        let nextStatus = '';
        let updatePayload = {};
        let auditAksi = '';

        if (konsulatPhase === 'BERANGKAT') {
            if (isPosKesantrian) {
                nextStatus = 'SIAP_PULANG';
                updatePayload = {
                    status: 'SIAP_PULANG',
                    waktu_scan_panitia_pulang: waktuSekarang,
                    panitia_pulang_id: user?.id || null
                };
                auditAksi = 'KONSULAT_PANITIA_PULANG';
            } else {
                nextStatus = 'SUDAH_PULANG';
                updatePayload = {
                    status: 'SUDAH_PULANG',
                    waktu_scan_security_pulang: waktuSekarang,
                    security_pulang_id: user?.id || null
                };
                auditAksi = 'KONSULAT_SECURITY_PULANG';
            }
        } else {
            if (!isPosKesantrian) {
                const batasKembali = konsulat.periode_liburan?.batas_kembali;
                const isLateNow = batasKembali ? new Date().getTime() > new Date(batasKembali).getTime() : false;
                nextStatus = 'TIBA_DI_GERBANG';
                updatePayload = {
                    status: 'TIBA_DI_GERBANG',
                    waktu_scan_security_kembali: waktuSekarang,
                    security_kembali_id: user?.id || null,
                    is_terlambat: isLateNow
                };
                auditAksi = 'KONSULAT_SECURITY_KEMBALI';
            } else {
                nextStatus = 'SUDAH_KEMBALI';
                updatePayload = {
                    status: 'SUDAH_KEMBALI',
                    waktu_scan_panitia_kembali: waktuSekarang,
                    panitia_kembali_id: user?.id || null
                };
                auditAksi = 'KONSULAT_PANITIA_KEMBALI';
            }
        }

        try {
            const { error: updateErr } = await supabase
                .from('perpulangan_liburan')
                .update(updatePayload)
                .in('id', selectedMemberIds);

            if (updateErr) throw updateErr;

            if (nextStatus === 'TIBA_DI_GERBANG') {
                const returningSantriIds = members
                    .filter(m => selectedMemberIds.includes(m.id))
                    .map(m => m.santri_id)
                    .filter(Boolean);
                await closeOpenRegularPermits(returningSantriIds, waktuSekarang);
            }

            if (user?.id) {
                await supabase.from('audit_log').insert([{
                    user_id: user.id,
                    aksi: auditAksi,
                    tabel_terdampak: 'rombongan_konsulat',
                    data_id: konsulat.id,
                    keterangan: `Rombongan ${konsulat.nama_rombongan}: ${selectedMemberIds.length} santri diperbarui ke ${nextStatus}.`
                }]);
            }

            fetchActivePeriodeLiburan();

            setScanResult({
                kode: konsulat.kode_konsulat,
                santri: `${konsulat.nama_rombongan} (${selectedMemberIds.length} Santri)`,
                kelas: `PJ: ${konsulat.pj_nama || '-'}`,
                jenis: 'ROMBONGAN KONSULAT',
                statusIzin: nextStatus.replace(/_/g, ' '),
                batasWaktu: konsulat.periode_liburan?.batas_kembali
                    ? new Date(konsulat.periode_liburan.batas_kembali).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) + ' WIB'
                    : '-'
            });
            setKonsulatConfirmData(null);
            setScanStatus('success_auto');
        } catch (err) {
            console.error(err);
            alert('Gagal memperbarui status rombongan: ' + err.message);
        } finally {
            setIsSubmittingConfirm(false);
        }
    };

    // ==========================================
    // 3. LOGIKA IZIN REGULER + SINKRON PULANG AWAL LIBURAN
    // ==========================================
    const syncPulangAwalLiburan = async (santriId, namaSantri, waktuSekarang) => {
        try {
            const { data: periodeAktif } = await supabase
                .from('periode_liburan')
                .select('id, nama_periode')
                .eq('is_active', true)
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (!periodeAktif) return false;

            const { data: tiketLiburan } = await supabase
                .from('perpulangan_liburan')
                .select('id, status, kode_tiket')
                .eq('periode_id', periodeAktif.id)
                .eq('santri_id', santriId)
                .maybeSingle();

            if (tiketLiburan && ['BELUM_PULANG', 'SIAP_PULANG'].includes(tiketLiburan.status)) {
                const { error } = await supabase
                    .from('perpulangan_liburan')
                    .update({
                        status: 'PULANG_AWAL',
                        waktu_scan_security_pulang: waktuSekarang,
                        security_pulang_id: user?.id || null
                    })
                    .eq('id', tiketLiburan.id);

                if (!error) {
                    if (user?.id) {
                        await supabase.from('audit_log').insert([{
                            user_id: user.id,
                            aksi: 'LIBURAN_PULANG_AWAL',
                            tabel_terdampak: 'perpulangan_liburan',
                            data_id: tiketLiburan.id,
                            keterangan: `Sinkron Otomatis: ${namaSantri} (${tiketLiburan.kode_tiket}) ditandai PULANG AWAL melalui Izin Reguler.`
                        }]);
                    }
                    fetchActivePeriodeLiburan();
                    return true;
                }
            }
            return false;
        } catch (err) {
            console.error('Gagal sinkronisasi pulang awal liburan:', err);
            return false;
        }
    };

    const processRegulerPermitQR = async (cleanCode) => {
        try {
            let izinData = null;
            const { data: dataKode } = await supabase
                .from('perizinan')
                .select('*, santri(nama_lengkap, kelas(nama_kelas))')
                .eq('kode_izin', cleanCode)
                .maybeSingle();

            if (dataKode) {
                izinData = dataKode;
            } else {
                const { data: dataFallback } = await supabase
                    .from('perizinan')
                    .select('*, santri(nama_lengkap, kelas(nama_kelas))')
                    .order('created_at', { ascending: false })
                    .limit(300);

                if (dataFallback) {
                    izinData = dataFallback.find(item =>
                        (item.kode_izin && item.kode_izin.toUpperCase() === cleanCode) ||
                        (item.id && item.id.toUpperCase().startsWith(cleanCode)) ||
                        (item.id && item.id.toUpperCase().includes(cleanCode))
                    );
                }
            }

            if (!izinData) {
                setScanResult({ errorMessage: `Data tidak ditemukan untuk kode: [ ${cleanCode} ]. Pastikan QR valid.` });
                setScanStatus('error');
                return;
            }

            let actionType = '';
            let errorMessage = '';
            const isRawatJalan = izinData.jenis_izin === 'RAWAT_JALAN_KLINIK';

            if (izinData.status === 'MENUNGGU_PERSETUJUAN') errorMessage = 'Izin belum disetujui oleh Sekretaris Mudir. Tahan santri di Pos.';
            else if (izinData.status === 'DITOLAK') errorMessage = 'Pengajuan izin ini DITOLAK. Santri dilarang keluar.';
            else if (izinData.status === 'DIBATALKAN') errorMessage = 'Pengajuan izin ini telah DIBATALKAN.';
            else if (izinData.status === 'SELESAI') errorMessage = 'Izin ini sudah kedaluwarsa atau telah berstatus SELESAI.';

            if (!errorMessage) {
                if (isRawatJalan) {
                    if (isPosKesantrian) {
                        errorMessage = 'Rawat Jalan didampingi petugas Klinik. Silakan arahkan santri LANGSUNG ke Pos Satpam (Gerbang).';
                    } else {
                        if (izinData.status === 'DISETUJUI') {
                            if (izinData.waktu_berangkat_aktual) errorMessage = 'Santri medis ini sudah tercatat keluar gerbang sebelumnya.';
                            else actionType = 'CHECK_OUT_SECURITY';
                        } else if (izinData.status === 'DI_LUAR' || izinData.status === 'TERLAMBAT') {
                            if (izinData.waktu_kembali_aktual) errorMessage = 'Santri medis ini sudah tercatat kembali sebelumnya.';
                            else actionType = 'CHECK_IN_SECURITY_SELESAI';
                        }
                    }
                } else {
                    if (izinData.status === 'DISETUJUI') {
                        if (isPosKesantrian) {
                            if (izinData.waktu_scan_kesantrian) errorMessage = 'Santri ini sudah melakukan scan keberangkatan di Pos Kesantrian.';
                            else actionType = 'CHECK_OUT_KESANTRIAN';
                        } else {
                            if (!izinData.waktu_scan_kesantrian) errorMessage = 'PELANGGARAN ALUR: Santri belum lapor di Pos Kesantrian tahap 1.';
                            else if (izinData.waktu_berangkat_aktual) errorMessage = 'Santri sudah tercatat keluar gerbang sebelumnya.';
                            else actionType = 'CHECK_OUT_SECURITY';
                        }
                    } else if (izinData.status === 'DI_LUAR' || izinData.status === 'TERLAMBAT') {
                        if (!isPosKesantrian) {
                            if (izinData.waktu_scan_security_kembali) errorMessage = 'Santri sudah scan masuk gerbang sebelumnya.';
                            else actionType = 'CHECK_IN_SECURITY';
                        } else {
                            if (!izinData.waktu_scan_security_kembali) errorMessage = 'PELANGGARAN ALUR: Santri masuk tanpa melewati scan Gerbang Depan.';
                            else actionType = 'CHECK_IN_KESANTRIAN';
                        }
                    }
                }
            }

            if (errorMessage) {
                setScanResult({ errorMessage });
                setScanStatus('error');
                return;
            }

            const waktuSekarang = new Date().toISOString();
            const namaSantri = izinData.santri?.nama_lengkap || 'Unknown';
            let updatePayload = {};
            let auditAksi = '';
            let auditKeterangan = '';

            switch (actionType) {
                case 'CHECK_OUT_KESANTRIAN':
                    updatePayload = { waktu_scan_kesantrian: waktuSekarang };
                    auditAksi = 'SCAN_KELUAR_KESANTRIAN';
                    auditKeterangan = `Keberangkatan: Scan tahap 1 di Kesantrian atas nama ${namaSantri}.`;
                    break;
                case 'CHECK_OUT_SECURITY':
                    updatePayload = { waktu_berangkat_aktual: waktuSekarang, status: 'DI_LUAR' };
                    auditAksi = 'SCAN_KELUAR_GERBANG';
                    auditKeterangan = `Keberangkatan: Scan tahap 2 di Gerbang. Santri ${namaSantri} resmi DI LUAR.`;
                    break;
                case 'CHECK_IN_SECURITY':
                    updatePayload = { waktu_scan_security_kembali: waktuSekarang };
                    auditAksi = 'SCAN_KEMBALI_GERBANG';
                    auditKeterangan = `Kepulangan: Scan tahap 1 masuk Gerbang atas nama ${namaSantri}.`;
                    break;
                case 'CHECK_IN_KESANTRIAN':
                    updatePayload = { waktu_kembali_aktual: waktuSekarang, status: 'SELESAI' };
                    auditAksi = 'SCAN_KEMBALI_KESANTRIAN';
                    auditKeterangan = `Kepulangan: Scan tahap 2 lapor Kesantrian. Izin ${namaSantri} SELESAI.`;
                    break;
                case 'CHECK_IN_SECURITY_SELESAI':
                    updatePayload = { waktu_scan_security_kembali: waktuSekarang, waktu_kembali_aktual: waktuSekarang, status: 'SELESAI' };
                    auditAksi = 'SCAN_KEMBALI_GERBANG_MEDIS';
                    auditKeterangan = `Kepulangan Medis (Rawat Jalan): Scan Gerbang langsung SELESAI atas nama ${namaSantri}.`;
                    break;
                default:
                    throw new Error('Aksi tidak dikenali');
            }

            const { error: updateErr } = await supabase
                .from('perizinan')
                .update(updatePayload)
                .eq('id', izinData.id);

            if (updateErr) {
                setScanResult({ errorMessage: `GAGAL UPDATE DATABASE! Detail: ${updateErr.message}.` });
                setScanStatus('error');
                return;
            }

            // Sinkronisasi otomatis ke tiket liburan jika santri keluar gerbang
            let isSyncedPulangAwal = false;
            if (actionType === 'CHECK_OUT_SECURITY' && !isRawatJalan && izinData.santri_id) {
                isSyncedPulangAwal = await syncPulangAwalLiburan(izinData.santri_id, namaSantri, waktuSekarang);
            }

            if (user && user.id) {
                const { error: auditErr } = await supabase.from('audit_log').insert([{
                    user_id: user.id,
                    aksi: auditAksi,
                    tabel_terdampak: 'perizinan',
                    data_id: izinData.id,
                    keterangan: auditKeterangan
                }]);
                if (auditErr) console.error('Gagal simpan audit log:', auditErr);
            }

            let displayStatus = izinData.status;
            if (actionType === 'CHECK_OUT_SECURITY') {
                displayStatus = isSyncedPulangAwal ? 'DI_LUAR (Sinkron Pulang Awal Liburan)' : 'DI_LUAR';
            } else if (actionType === 'CHECK_IN_KESANTRIAN' || actionType === 'CHECK_IN_SECURITY_SELESAI') {
                displayStatus = 'SELESAI';
            }

            setScanResult({
                id: izinData.id,
                kode: izinData.kode_izin || izinData.id.substring(0, 8).toUpperCase(),
                santri: namaSantri,
                kelas: izinData.santri?.kelas?.nama_kelas || '-',
                jenis: izinData.jenis_izin,
                statusIzin: displayStatus,
                batasWaktu: izinData.batas_waktu ? new Date(izinData.batas_waktu).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }) + ' WIB' : '-',
            });
            setScanStatus('success_auto');

        } catch (err) {
            console.error(err);
            setScanResult({ errorMessage: `Terjadi kesalahan internal sistem: ${err.message}` });
            setScanStatus('error');
        }
    };

    // --- Helper Render Checklist Konsulat ---
    const getKonsulatMemberLockInfo = (member) => {
        const st = member.status || 'BELUM_PULANG';
        if (konsulatPhase === 'BERANGKAT') {
            if (isPosKesantrian) {
                if (st === 'BELUM_PULANG') return { eligible: true, label: 'Siap Dicek', badgeClass: 'bg-emerald-50 text-emerald-700' };
                if (st === 'PULANG_AWAL') return { eligible: false, label: 'Pulang Awal (Izin)', badgeClass: 'bg-indigo-100 text-indigo-700' };
                return { eligible: false, label: st.replace(/_/g, ' '), badgeClass: 'bg-gray-100 text-gray-500' };
            } else {
                if (st === 'SIAP_PULANG') return { eligible: true, label: 'Lolos Panitia', badgeClass: 'bg-emerald-50 text-emerald-700' };
                if (st === 'BELUM_PULANG') return { eligible: false, label: 'Belum Cek Panitia', badgeClass: 'bg-red-100 text-red-700' };
                if (st === 'PULANG_AWAL') return { eligible: false, label: 'Pulang Awal (Izin)', badgeClass: 'bg-indigo-100 text-indigo-700' };
                return { eligible: false, label: 'Sudah Keluar', badgeClass: 'bg-blue-50 text-blue-700' };
            }
        } else {
            if (!isPosKesantrian) {
                if (['SUDAH_PULANG', 'PULANG_AWAL'].includes(st) && isKeluarHariIni(member.waktu_scan_security_pulang)) {
                    return { eligible: false, label: 'Baru Keluar Hari Ini', badgeClass: 'bg-red-100 text-red-700' };
                }
                if (st === 'SUDAH_PULANG') return { eligible: true, label: 'Sedang Liburan', badgeClass: 'bg-emerald-50 text-emerald-700' };
                if (st === 'PULANG_AWAL') return { eligible: true, label: 'Pulang Awal', badgeClass: 'bg-indigo-50 text-indigo-700' };
                if (['TIBA_DI_GERBANG', 'SUDAH_KEMBALI'].includes(st)) {
                    return { eligible: false, label: 'Sudah Tiba Sebelumnya', badgeClass: 'bg-purple-50 text-purple-700' };
                }
                return { eligible: false, label: 'Belum Tercatat Pulang', badgeClass: 'bg-amber-50 text-amber-700' };
            } else {
                if (st === 'TIBA_DI_GERBANG') return { eligible: true, label: 'Sudah Masuk Gerbang', badgeClass: 'bg-emerald-50 text-emerald-700' };
                if (st === 'SUDAH_KEMBALI') return { eligible: false, label: 'Sudah Selesai', badgeClass: 'bg-blue-50 text-blue-700' };
                if (['SUDAH_PULANG', 'PULANG_AWAL'].includes(st)) return { eligible: false, label: 'Belum Scan Gerbang', badgeClass: 'bg-red-100 text-red-700' };
                return { eligible: false, label: st.replace(/_/g, ' '), badgeClass: 'bg-gray-100 text-gray-500' };
            }
        }
    };

    const filteredNameSearch = nameSearchQuery.trim().length >= 2
        ? listTiketPeriode.filter(t =>
            t.nama_santri.toLowerCase().includes(nameSearchQuery.toLowerCase()) ||
            t.kelas.toLowerCase().includes(nameSearchQuery.toLowerCase())
        ).slice(0, 20)
        : [];

    return (
        <div className="animate-fade-in-down p-2 md:p-6 pb-24 max-w-md mx-auto">
            <div className="mb-6 text-center">
                <h2 className="text-2xl font-black text-emerald-800 flex items-center justify-center gap-2">
                    <ShieldCheck size={28} />
                    Validasi Kode QR
                </h2>
                <p className={`text-sm font-bold py-1.5 px-4 rounded-full inline-flex items-center gap-2 mt-3 shadow-sm border ${isPosKesantrian ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>
                    <MapPin size={14} /> {posName}
                </p>
            </div>

            {/* AREA PEMINDAI (SCANNER, INPUT MANUAL, & CARI NAMA LIBURAN) */}
            {(scanStatus === 'idle' || scanStatus === 'scanning') && (
                <div className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden mb-6">
                    <div className="flex border-b border-gray-100 bg-gray-50/50">
                        <button
                            onClick={() => setScanMode('camera')}
                            className={`flex-1 py-3.5 text-xs sm:text-sm font-bold flex justify-center items-center gap-1.5 transition-all ${scanMode === 'camera' ? 'bg-white text-emerald-700 border-b-2 border-emerald-500 shadow-[0_2px_0_0_#10b981]' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}
                        >
                            <Camera size={16} /> Kamera
                        </button>
                        <button
                            onClick={() => setScanMode('manual')}
                            className={`flex-1 py-3.5 text-xs sm:text-sm font-bold flex justify-center items-center gap-1.5 transition-all ${scanMode === 'manual' ? 'bg-white text-emerald-700 border-b-2 border-emerald-500 shadow-[0_2px_0_0_#10b981]' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}
                        >
                            <Search size={16} /> Input Kode
                        </button>
                        <button
                            onClick={() => setScanMode('search_name')}
                            className={`flex-1 py-3.5 text-xs sm:text-sm font-bold flex justify-center items-center gap-1.5 transition-all ${scanMode === 'search_name' ? 'bg-white text-emerald-700 border-b-2 border-emerald-500 shadow-[0_2px_0_0_#10b981]' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'}`}
                        >
                            <User size={16} /> Cari Nama
                        </button>
                    </div>

                    <div className="p-6">
                        {scanMode === 'camera' && (
                            <div className="aspect-square bg-gray-900 rounded-2xl relative overflow-hidden flex flex-col items-center justify-center shadow-inner border border-gray-800">
                                <div id="qr-reader-container" className="w-full h-full object-cover"></div>
                                <div className="absolute top-0 left-0 right-0 h-0.5 bg-emerald-400 shadow-[0_0_15px_3px_rgba(16,185,129,0.7)] animate-[scan_2.5s_ease-in-out_infinite] z-10 pointer-events-none"></div>

                                {scanStatus === 'scanning' && (
                                    <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center z-20 backdrop-blur-sm">
                                        <Loader2 size={46} className="text-emerald-400 animate-spin mb-4" />
                                        <p className="text-white font-black text-sm tracking-widest uppercase">Memproses...</p>
                                    </div>
                                )}
                            </div>
                        )}

                        {scanMode === 'manual' && (
                            <form onSubmit={handleSearchQR} className="space-y-5">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Kode Izin / Tiket Liburan / Konsulat</label>
                                    <input
                                        type="text"
                                        required
                                        value={manualCode}
                                        onChange={(e) => setManualCode(e.target.value)}
                                        placeholder="IZN-... / LBR-... / KSL-..."
                                        className="w-full px-4 py-3.5 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 text-center font-mono text-lg uppercase font-black text-gray-800 tracking-wider transition-all shadow-inner bg-gray-50"
                                        autoComplete="off"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={scanStatus === 'scanning' || !manualCode}
                                    className="w-full py-3.5 bg-emerald-600 text-white rounded-xl font-bold shadow-md hover:bg-emerald-700 transition-colors disabled:opacity-70 flex justify-center items-center gap-2"
                                >
                                    {scanStatus === 'scanning' ? <><Loader2 size={18} className="animate-spin" /> Memeriksa Data...</> : <><Search size={18} /> Validasi Kode</>}
                                </button>
                            </form>
                        )}

                        {scanMode === 'search_name' && (
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                                        Cari Santri Liburan (Tanpa QR / Jemput Terpisah)
                                    </label>
                                    {activePeriode ? (
                                        <div className="text-[11px] text-emerald-700 font-semibold mb-2">
                                            Periode Aktif: {activePeriode.nama_periode}
                                        </div>
                                    ) : (
                                        <div className="text-[11px] text-amber-700 bg-amber-50 p-2 rounded-lg mb-2">
                                            Belum ada periode liburan yang aktif.
                                        </div>
                                    )}
                                    <div className="relative">
                                        <input
                                            type="text"
                                            value={nameSearchQuery}
                                            onChange={(e) => setNameSearchQuery(e.target.value)}
                                            placeholder="Ketik minimal 2 huruf nama santri..."
                                            disabled={!activePeriode || isLoadingSearchList}
                                            className="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:border-emerald-500 text-sm font-medium bg-gray-50"
                                        />
                                        <Search size={18} className="absolute left-3 top-3.5 text-gray-400" />
                                    </div>
                                </div>

                                <div className="max-h-72 overflow-y-auto space-y-2">
                                    {isLoadingSearchList ? (
                                        <div className="py-6 text-center text-xs text-gray-500 flex items-center justify-center gap-2">
                                            <Loader2 size={16} className="animate-spin text-emerald-600" /> Memuat daftar santri...
                                        </div>
                                    ) : nameSearchQuery.trim().length < 2 ? (
                                        <div className="py-6 text-center text-xs text-gray-400">
                                            Ketik nama santri untuk memproses keberangkatan atau kedatangan liburan.
                                        </div>
                                    ) : filteredNameSearch.length === 0 ? (
                                        <div className="py-6 text-center text-xs text-gray-500">
                                            Nama santri tidak ditemukan pada periode liburan ini.
                                        </div>
                                    ) : (
                                        filteredNameSearch.map(item => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => prepareLiburanConfirmation(item)}
                                                className="w-full text-left p-3 rounded-xl border border-gray-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors flex items-center justify-between gap-2"
                                            >
                                                <div>
                                                    <div className="font-bold text-sm text-gray-900">{item.nama_santri}</div>
                                                    <div className="text-[11px] text-gray-500 mt-0.5">
                                                        Kelas {item.kelas} • {item.nama_konsulat || 'Jemput Wali'}
                                                    </div>
                                                </div>
                                                <span className={`px-2 py-1 rounded text-[10px] font-black shrink-0 ${item.status === 'PULANG_AWAL' ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-700'}`}>
                                                    {item.status.replace(/_/g, ' ')}
                                                </span>
                                            </button>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ===================================================================== */}
            {/* KARTU KONFIRMASI TIKET LIBURAN INDIVIDU (TOMBOL MANUAL ANTI SALAH SCAN) */}
            {/* ===================================================================== */}
            {scanStatus === 'liburan_confirm' && liburanConfirmData && (
                <div className="bg-white rounded-3xl shadow-xl border border-blue-200 overflow-hidden animate-fade-in-down">
                    <div className="bg-blue-600 px-6 py-5 text-white">
                        <div className="text-[10px] font-black uppercase tracking-widest text-blue-100">
                            {liburanConfirmData.stageTitle}
                        </div>
                        <h3 className="text-xl font-black mt-1">Konfirmasi Perpulangan Liburan</h3>
                    </div>

                    <div className="p-6 space-y-4">
                        <div className="flex items-center gap-3.5 pb-4 border-b border-gray-100">
                            <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 border border-blue-100 shrink-0">
                                <User size={24} />
                            </div>
                            <div>
                                <div className="font-black text-gray-900 text-lg leading-tight">
                                    {liburanConfirmData.tiket.santri?.nama_lengkap || liburanConfirmData.tiket.nama_santri}
                                </div>
                                <div className="text-xs text-gray-500 font-medium mt-1">
                                    Kelas {liburanConfirmData.tiket.santri?.kelas?.nama_kelas || liburanConfirmData.tiket.kelas} •{' '}
                                    <span className="font-mono font-bold text-blue-600">{liburanConfirmData.tiket.kode_tiket}</span>
                                </div>
                            </div>
                        </div>

                        <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-2.5 text-xs">
                            <div className="flex justify-between items-center">
                                <span className="text-gray-500">Jalur Pulang:</span>
                                <span className="font-bold text-gray-800">
                                    {liburanConfirmData.tiket.rombongan_konsulat?.nama_rombongan ||
                                        liburanConfirmData.tiket.nama_konsulat ||
                                        'Jemput Orang Tua'}
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-gray-500">Status Saat Ini:</span>
                                <span className="font-bold text-gray-700">
                                    {liburanConfirmData.tiket.status.replace(/_/g, ' ')}
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-gray-500">Status Baru:</span>
                                <span className="font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                    {liburanConfirmData.nextStatus.replace(/_/g, ' ')}
                                </span>
                            </div>
                            {liburanConfirmData.nextStatus === 'TIBA_DI_GERBANG' && (
                                <div className="flex justify-between items-center pt-2 border-t border-gray-200">
                                    <span className="text-gray-500">Ketepatan Waktu:</span>
                                    {liburanConfirmData.isLateNow ? (
                                        <span className="font-black text-red-700 bg-red-100 px-2 py-0.5 rounded flex items-center gap-1">
                                            <AlertTriangle size={12} /> TERLAMBAT
                                        </span>
                                    ) : (
                                        <span className="font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                                            TEPAT WAKTU
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="space-y-2.5 pt-2">
                            <button
                                onClick={handleConfirmLiburanIndividu}
                                disabled={isSubmittingConfirm}
                                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {isSubmittingConfirm ? (
                                    <><Loader2 size={18} className="animate-spin" /> Menyimpan...</>
                                ) : (
                                    <><CheckCircle size={18} /> {liburanConfirmData.actionLabel}</>
                                )}
                            </button>
                            <button
                                onClick={handleClear}
                                disabled={isSubmittingConfirm}
                                className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs transition-colors"
                            >
                                Batal / Kembali ke Scanner
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ===================================================================== */}
            {/* KARTU CHECKLIST ROMBONGAN KONSULAT (1 QR MASTER)                      */}
            {/* ===================================================================== */}
            {scanStatus === 'konsulat_confirm' && konsulatConfirmData && (
                <div className="bg-white rounded-3xl shadow-xl border border-blue-200 overflow-hidden animate-fade-in-down">
                    <div className="bg-blue-700 px-5 py-5 text-white">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono font-black px-2 py-0.5 bg-blue-800 rounded">
                                {konsulatConfirmData.konsulat.kode_konsulat}
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200 flex items-center gap-1">
                                <Bus size={13} /> Rombongan Konsulat
                            </span>
                        </div>
                        <h3 className="text-xl font-black mt-2">{konsulatConfirmData.konsulat.nama_rombongan}</h3>
                        <p className="text-xs text-blue-100 mt-0.5">
                            PJ: {konsulatConfirmData.konsulat.pj_nama || '-'} • Total Anggota: {konsulatConfirmData.members.length} Santri
                        </p>
                    </div>

                    <div className="p-5 space-y-4">
                        {/* Toggle Tahap Berangkat / Kedatangan */}
                        <div className="flex bg-gray-100 p-1 rounded-xl">
                            <button
                                type="button"
                                onClick={() => handleSwitchKonsulatPhase('BERANGKAT')}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${konsulatPhase === 'BERANGKAT' ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500'}`}
                            >
                                Tahap Perpulangan
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSwitchKonsulatPhase('KEMBALI')}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${konsulatPhase === 'KEMBALI' ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-500'}`}
                            >
                                Tahap Kedatangan
                            </button>
                        </div>

                        {/* Keterangan Aksi Sesuai Pos */}
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                            <div className="font-black flex items-center gap-1.5">
                                {isPosKesantrian ? <ClipboardCheck size={15} /> : <Home size={15} />}
                                {konsulatPhase === 'BERANGKAT'
                                    ? (isPosKesantrian ? 'Scan 1 Berangkat: Cek Kerapihan Rombongan' : 'Scan 2 Berangkat: Konfirmasi Keluar Gerbang')
                                    : (!isPosKesantrian ? 'Scan 1 Kembali: Konfirmasi Tiba di Gerbang' : 'Scan 2 Kembali: Cek Barang & Kerapihan')
                                }
                            </div>
                            <p className="text-[11px] text-amber-800 mt-1">
                                Hilangkan centang jika ada santri yang tidak ikut rombongan atau belum lolos pemeriksaan.
                            </p>
                        </div>

                        {/* Filter Cepat Anggota Konsulat */}
                        <div className="relative">
                            <input
                                type="text"
                                value={searchMemberQuery}
                                onChange={(e) => setSearchMemberQuery(e.target.value)}
                                placeholder="Filter nama anggota rombongan..."
                                className="w-full pl-9 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs"
                            />
                            <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
                        </div>

                        {/* Daftar Checklist Santri */}
                        <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                            {konsulatConfirmData.members
                                .filter(m => m.nama_santri.toLowerCase().includes(searchMemberQuery.toLowerCase()))
                                .map(member => {
                                    const lockInfo = getKonsulatMemberLockInfo(member);
                                    const isChecked = selectedMemberIds.includes(member.id);

                                    return (
                                        <div
                                            key={member.id}
                                            onClick={() => lockInfo.eligible && toggleMemberSelection(member.id)}
                                            className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition-colors ${!lockInfo.eligible
                                                ? 'bg-gray-50 border-gray-100 opacity-65 cursor-not-allowed'
                                                : isChecked
                                                    ? 'bg-emerald-50/70 border-emerald-300 cursor-pointer'
                                                    : 'bg-white border-gray-200 hover:bg-gray-50 cursor-pointer'
                                                }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                {lockInfo.eligible ? (
                                                    isChecked
                                                        ? <CheckSquare size={18} className="text-emerald-600 shrink-0" />
                                                        : <Square size={18} className="text-gray-400 shrink-0" />
                                                ) : (
                                                    <Square size={18} className="text-gray-300 shrink-0" />
                                                )}
                                                <div className="truncate">
                                                    <div className="font-bold text-xs text-gray-900 truncate">{member.nama_santri}</div>
                                                    <div className="text-[10px] text-gray-500">Kelas {member.kelas} • {member.kota_asal}</div>
                                                </div>
                                            </div>
                                            <span className={`px-2 py-0.5 rounded text-[9px] font-black shrink-0 ${lockInfo.badgeClass}`}>
                                                {lockInfo.label}
                                            </span>
                                        </div>
                                    );
                                })}
                        </div>

                        {/* Tombol Eksekusi Massal */}
                        <div className="space-y-2 pt-2 border-t border-gray-100">
                            <button
                                onClick={handleConfirmKonsulatBatch}
                                disabled={isSubmittingConfirm || selectedMemberIds.length === 0}
                                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {isSubmittingConfirm ? (
                                    <><Loader2 size={18} className="animate-spin" /> Memproses Rombongan...</>
                                ) : (
                                    <><Users size={18} /> Konfirmasi ({selectedMemberIds.length} Santri)</>
                                )}
                            </button>
                            <button
                                onClick={handleClear}
                                disabled={isSubmittingConfirm}
                                className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-bold text-xs transition-colors"
                            >
                                Batal / Kembali ke Scanner
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* AREA HASIL PEMINDAIAN: SUKSES TERSIMPAN */}
            {scanStatus === 'success_auto' && scanResult && (
                <div className="bg-white rounded-3xl shadow-xl border border-emerald-200 overflow-hidden animate-fade-in-down">
                    <div className="bg-emerald-500 px-6 py-8 text-center text-white relative shadow-inner">
                        <CheckCircle size={64} className="mx-auto mb-3 text-white drop-shadow-md" />
                        <h3 className="text-2xl font-black tracking-wide drop-shadow-sm">BERHASIL DIREKAM!</h3>
                        <p className="text-emerald-50 text-xs font-bold tracking-widest uppercase mt-1">Sistem Otomatis Tersinkronisasi</p>
                    </div>

                    <div className="p-6 space-y-5">
                        <div className="flex items-center gap-4 pb-5 border-b border-gray-100">
                            <div className="w-14 h-14 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-600 border border-emerald-100 flex-shrink-0">
                                <User size={28} />
                            </div>
                            <div>
                                <div className="font-black text-gray-900 text-xl leading-tight">{scanResult.santri}</div>
                                <div className="text-sm text-gray-500 font-medium mt-1 flex items-center gap-2">
                                    {scanResult.kelas.startsWith('PJ:') ? scanResult.kelas : `Kelas ${scanResult.kelas}`}{' '}
                                    <span className="text-gray-300">|</span>{' '}
                                    <span className="font-mono font-bold text-emerald-600">{scanResult.kode}</span>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3 text-sm bg-gray-50 p-4 rounded-xl border border-gray-100">
                            <div className="flex justify-between items-center">
                                <span className="text-gray-500">Kategori:</span>
                                <span className="font-bold text-gray-800 bg-white px-2 py-1 rounded border border-gray-200 text-[11px] uppercase tracking-wider">{scanResult.jenis.replace(/_/g, ' ')}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-gray-500">Status Terbaru:</span>
                                <span className="font-black text-emerald-600 tracking-wide">{scanResult.statusIzin}</span>
                            </div>
                            <div className="flex justify-between items-center border-t border-gray-200 pt-3 mt-1">
                                <span className="text-gray-500 flex items-center gap-1"><Clock size={14} /> Batas Waktu:</span>
                                <span className="font-mono font-bold text-gray-800 text-right">{scanResult.batasWaktu}</span>
                            </div>
                        </div>

                        <div className="pt-3">
                            <button onClick={handleClear} className="w-full py-4 text-white font-black bg-gray-800 rounded-xl shadow-lg hover:bg-gray-900 transition-all flex justify-center items-center gap-2">
                                <Camera size={20} /> Pindai QR Berikutnya
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* AREA HASIL PEMINDAIAN: GAGAL / MELANGGAR SOP */}
            {scanStatus === 'error' && (
                <div className="bg-white rounded-3xl shadow-xl border border-red-200 overflow-hidden animate-fade-in-down">
                    <div className="bg-red-500 px-6 py-8 text-center text-white relative shadow-inner">
                        <XCircle size={64} className="mx-auto mb-3 text-white drop-shadow-md" />
                        <h3 className="text-2xl font-black tracking-wide drop-shadow-sm">AKSES DITOLAK</h3>
                    </div>
                    <div className="p-6 text-center">
                        <div className="bg-red-50 border border-red-100 rounded-xl p-4 mb-6">
                            <p className="text-red-800 font-bold text-sm leading-relaxed">
                                {scanResult?.errorMessage}
                            </p>
                        </div>
                        <button onClick={handleClear} className="w-full py-4 text-white font-bold bg-gray-800 rounded-xl shadow-md hover:bg-gray-900 transition-all flex items-center justify-center gap-2">
                            Pindai Ulang Kode Lain
                        </button>
                    </div>
                </div>
            )}

            <style>{`
                @keyframes scan {
                    0% { top: 0; opacity: 0; }
                    10% { opacity: 1; }
                    90% { opacity: 1; }
                    100% { top: 100%; opacity: 0; }
                }
                #qr-reader-container video {
                    object-fit: cover !important;
                    border-radius: 1rem !important;
                }
                #qr-reader-container {
                    border: none !important;
                }
            `}</style>
        </div>
    );
};

export default ScanQR;
