import React, { useState, useEffect } from 'react';
import {
    Loader2, AlertTriangle, Download, Bus, Clock,
    ShieldCheck, Calendar, Users, Search
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';

const ROMAN_TO_NUM = { VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };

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

const EKonsulatPublik = ({ token }) => {
    const [konsulat, setKonsulat] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');
    const [isDownloading, setIsDownloading] = useState(false);
    const [downloadNote, setDownloadNote] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        const loadKonsulat = async () => {
            if (!token || !token.trim()) {
                setErrorMsg('Tautan QR Master rombongan tidak lengkap atau tidak valid.');
                setIsLoading(false);
                return;
            }

            setIsLoading(true);
            setErrorMsg('');
            try {
                const { data, error } = await supabase.rpc('get_konsulat_liburan_by_token', {
                    p_token: token.trim()
                });

                if (error) throw error;
                if (!data) {
                    setErrorMsg('Data rombongan konsulat tidak ditemukan atau tautan sudah tidak valid.');
                } else {
                    setKonsulat(data);
                }
            } catch (err) {
                console.error('Gagal memuat QR Master konsulat:', err);
                setErrorMsg('Gagal memuat data rombongan. Pastikan koneksi internet stabil lalu muat ulang halaman.');
            } finally {
                setIsLoading(false);
            }
        };

        loadKonsulat();
    }, [token]);

    const listAnggota = Array.isArray(konsulat?.anggota)
        ? [...konsulat.anggota].sort((a, b) => (
            compareKelas(a.kelas, b.kelas) ||
            String(a.nama_santri || '').localeCompare(String(b.nama_santri || ''), 'id')
        ))
        : [];

    const filteredAnggota = listAnggota.filter(item => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        return (
            String(item.nama_santri || '').toLowerCase().includes(q) ||
            String(item.kelas || '').toLowerCase().includes(q) ||
            String(item.kota_asal || '').toLowerCase().includes(q)
        );
    });

    const handleDownloadPng = async () => {
        if (!konsulat || !konsulat.kode_konsulat) return;
        setIsDownloading(true);
        setDownloadNote('');
        try {
            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&margin=16&data=${encodeURIComponent(konsulat.kode_konsulat)}`;
            const response = await fetch(qrUrl);
            if (!response.ok) throw new Error('Gagal mengambil gambar QR.');
            const blob = await response.blob();
            const imgBitmap = await createImageBitmap(blob);

            const canvas = document.createElement('canvas');
            canvas.width = 500;
            canvas.height = 640;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = '#eff6ff';
            ctx.fillRect(0, 0, canvas.width, 84);
            ctx.fillStyle = '#1d4ed8';
            ctx.font = 'bold 20px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('QR MASTER ROMBONGAN KONSULAT', canvas.width / 2, 42);

            ctx.fillStyle = '#1e40af';
            ctx.font = '14px sans-serif';
            ctx.fillText(konsulat.nama_periode || 'Pondok Pesantren Modern Al-Islam', canvas.width / 2, 68, 460);

            ctx.drawImage(imgBitmap, 75, 108, 350, 350);
            if (typeof imgBitmap.close === 'function') imgBitmap.close();

            ctx.fillStyle = '#111827';
            ctx.font = 'bold 26px monospace';
            ctx.fillText(konsulat.kode_konsulat, canvas.width / 2, 502);

            ctx.fillStyle = '#1f2937';
            ctx.font = 'bold 22px sans-serif';
            ctx.fillText(konsulat.nama_rombongan || '-', canvas.width / 2, 544, 460);

            ctx.fillStyle = '#6b7280';
            ctx.font = '16px sans-serif';
            ctx.fillText(`PJ: ${konsulat.pj_nama || '-'} (${listAnggota.length} Santri)`, canvas.width / 2, 576, 460);

            if (konsulat.batas_kembali) {
                const batasStr = new Date(konsulat.batas_kembali).toLocaleString('id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'short'
                });
                ctx.fillStyle = '#b91c1c';
                ctx.font = 'bold 12px sans-serif';
                ctx.fillText(`Batas Kembali: ${batasStr} WIB`, canvas.width / 2, 612, 460);
            }

            const pngBlob = await new Promise((resolve, reject) => {
                canvas.toBlob((res) => (res ? resolve(res) : reject(new Error('Gagal membuat PNG'))), 'image/png');
            });

            const url = URL.createObjectURL(pngBlob);
            const link = document.createElement('a');
            const safeName = String(konsulat.nama_rombongan || 'Konsulat').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_');
            link.download = `QRMaster_${konsulat.kode_konsulat}_${safeName}.png`;
            link.href = url;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            setDownloadNote('Kartu QR Master berhasil diunduh ke perangkat Anda.');
        } catch (err) {
            console.error('Gagal mengunduh PNG:', err);
            setDownloadNote('Gagal mengunduh otomatis. Silakan tekan lama gambar QR atau tangkap layar (screenshot) halaman ini.');
        } finally {
            setIsDownloading(false);
        }
    };

    const getStatusBadge = (status, isTerlambat) => {
        const badges = {
            BELUM_PULANG: 'bg-gray-100 text-gray-600 border-gray-200',
            SIAP_PULANG: 'bg-amber-50 text-amber-800 border-amber-200',
            PULANG_AWAL: 'bg-indigo-50 text-indigo-800 border-indigo-200',
            SUDAH_PULANG: 'bg-blue-50 text-blue-800 border-blue-200',
            TIBA_DI_GERBANG: 'bg-purple-50 text-purple-800 border-purple-200',
            SUDAH_KEMBALI: 'bg-emerald-50 text-emerald-800 border-emerald-200'
        };
        const cls = badges[status] || 'bg-gray-100 text-gray-600 border-gray-200';
        return (
            <div className="flex flex-wrap items-center justify-end gap-1">
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black border ${cls}`}>
                    {String(status || '-').replace(/_/g, ' ')}
                </span>
                {isTerlambat && (
                    <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-red-100 text-red-700">
                        TERLAMBAT
                    </span>
                )}
            </div>
        );
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 font-sans">
                <Loader2 size={44} className="animate-spin text-blue-600 mb-3" />
                <p className="text-sm font-bold text-gray-600">Memuat QR Master Rombongan...</p>
            </div>
        );
    }

    if (errorMsg || !konsulat) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans">
                <div className="bg-white border border-red-200 rounded-3xl shadow-lg max-w-sm w-full p-7 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
                        <AlertTriangle size={30} />
                    </div>
                    <h1 className="text-lg font-black text-gray-900">QR Master Tidak Tersedia</h1>
                    <p className="text-xs text-gray-600 mt-2 leading-relaxed">{errorMsg}</p>
                    <p className="text-[11px] text-gray-400 mt-4">
                        Silakan hubungi Admin pondok jika Anda memerlukan tautan ulang.
                    </p>
                </div>
            </div>
        );
    }

    if (konsulat.is_active === false) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans">
                <div className="bg-white border border-gray-200 rounded-3xl shadow-lg max-w-sm w-full p-7 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-gray-100 text-gray-500 flex items-center justify-center mx-auto mb-4">
                        <Calendar size={30} />
                    </div>
                    <h1 className="text-lg font-black text-gray-900">Periode Liburan Selesai</h1>
                    <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                        QR Master rombongan <strong>{konsulat.nama_rombongan}</strong> untuk <strong>{konsulat.nama_periode}</strong> sudah tidak aktif.
                    </p>
                </div>
            </div>
        );
    }

    const siapAtauKeluarCount = listAnggota.filter(a =>
        ['SIAP_PULANG', 'SUDAH_PULANG', 'PULANG_AWAL', 'TIBA_DI_GERBANG', 'SUDAH_KEMBALI'].includes(a.status)
    ).length;
    const kembaliCount = listAnggota.filter(a => a.status === 'SUDAH_KEMBALI').length;

    return (
        <div className="min-h-screen bg-gradient-to-b from-blue-50 to-gray-100 py-6 px-4 font-sans">
            <div className="max-w-md mx-auto space-y-4">
                {/* Kartu Utama QR Master */}
                <div className="bg-white rounded-3xl shadow-xl border border-blue-100 overflow-hidden">
                    <div className="bg-blue-600 px-6 py-5 text-center text-white">
                        <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-blue-100 mb-1">
                            <ShieldCheck size={14} /> Pondok Pesantren Modern Al-Islam
                        </div>
                        <h1 className="text-lg font-black tracking-wide">QR Master Rombongan</h1>
                        <p className="text-xs text-blue-50 mt-0.5">{konsulat.nama_periode}</p>
                    </div>

                    <div className="p-6 text-center">
                        <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-blue-200 inline-block mb-3">
                            <img
                                src={`https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=12&data=${encodeURIComponent(konsulat.kode_konsulat)}`}
                                alt={`QR Master ${konsulat.kode_konsulat}`}
                                className="w-52 h-52 mx-auto"
                            />
                        </div>
                        <div className="font-mono font-black text-xl text-gray-900 tracking-wider">
                            {konsulat.kode_konsulat}
                        </div>

                        <div className="mt-4 pt-4 border-t border-gray-100 space-y-1">
                            <div className="font-black text-lg text-gray-900 leading-tight flex items-center justify-center gap-1.5">
                                <Bus size={18} className="text-blue-600 shrink-0" />
                                <span>{konsulat.nama_rombongan}</span>
                            </div>
                            <div className="text-xs text-gray-600">
                                PJ / Koordinator: <strong>{konsulat.pj_nama || '-'}</strong>
                            </div>
                        </div>

                        {/* Ringkasan Statistik */}
                        <div className="mt-4 bg-gray-50 rounded-2xl p-3 border border-gray-100 grid grid-cols-3 gap-2 text-center">
                            <div>
                                <div className="text-[10px] font-bold text-gray-400 uppercase">Total</div>
                                <div className="text-lg font-black text-gray-800">{listAnggota.length}</div>
                            </div>
                            <div>
                                <div className="text-[10px] font-bold text-amber-600 uppercase">Siap/Keluar</div>
                                <div className="text-lg font-black text-blue-700">{siapAtauKeluarCount}</div>
                            </div>
                            <div>
                                <div className="text-[10px] font-bold text-emerald-600 uppercase">Kembali</div>
                                <div className="text-lg font-black text-emerald-700">{kembaliCount}</div>
                            </div>
                        </div>

                        {/* Jadwal */}
                        <div className="mt-3 bg-gray-50 rounded-2xl p-3.5 border border-gray-100 text-xs text-left space-y-2">
                            {konsulat.tanggal_mulai && (
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-gray-500">Mulai Pulang</span>
                                    <span className="font-bold text-gray-800 text-right">
                                        {new Date(konsulat.tanggal_mulai).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} WIB
                                    </span>
                                </div>
                            )}
                            {konsulat.batas_kembali && (
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-gray-500 flex items-center gap-1"><Clock size={12} /> Batas Kembali</span>
                                    <span className="font-bold text-red-600 text-right">
                                        {new Date(konsulat.batas_kembali).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} WIB
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="mt-5 space-y-2.5">
                            <button
                                type="button"
                                onClick={handleDownloadPng}
                                disabled={isDownloading}
                                className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-black flex items-center justify-center gap-2 shadow-md transition-colors disabled:opacity-60"
                            >
                                {isDownloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                                {isDownloading ? 'Menyiapkan QR Master...' : 'Unduh QR Master (PNG)'}
                            </button>

                            {downloadNote && (
                                <p className="text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-100 rounded-xl p-2.5">
                                    {downloadNote}
                                </p>
                            )}

                            <p className="text-[11px] text-gray-500 leading-relaxed pt-1">
                                Tunjukkan QR Master ini kepada Panitia dan Pos Security saat keberangkatan maupun kedatangan rombongan untuk verifikasi checklist santri.
                            </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-gray-100 text-[10px] text-gray-400">
                            Tautan bersifat pribadi khusus Koordinator / PJ Rombongan. Mohon jangan disebarluaskan.
                        </div>
                    </div>
                </div>

                {/* Daftar Anggota Rombongan */}
                <div className="bg-white rounded-3xl shadow-lg border border-gray-200 overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between gap-2">
                        <h2 className="text-sm font-black text-gray-800 flex items-center gap-2">
                            <Users size={16} className="text-blue-600" /> Daftar Anggota ({listAnggota.length})
                        </h2>
                    </div>

                    <div className="p-4 space-y-3">
                        {listAnggota.length > 0 && (
                            <div className="relative">
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari nama santri, kelas, atau kota..."
                                    className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500"
                                />
                                <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
                            </div>
                        )}

                        <div className="max-h-96 overflow-y-auto space-y-2 pr-0.5">
                            {filteredAnggota.length === 0 ? (
                                <div className="py-6 text-center text-xs text-gray-500">
                                    {listAnggota.length === 0 ? 'Belum ada santri yang terdaftar di rombongan ini.' : 'Santri tidak ditemukan.'}
                                </div>
                            ) : filteredAnggota.map((item, idx) => (
                                <div
                                    key={`${item.nama_santri}-${idx}`}
                                    className="p-3 rounded-xl border border-gray-100 bg-gray-50/60 flex items-center justify-between gap-2"
                                >
                                    <div className="flex items-start gap-2.5 min-w-0">
                                        <span className="w-5 h-5 rounded-full bg-white border border-gray-200 text-gray-500 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                                            {idx + 1}
                                        </span>
                                        <div className="min-w-0">
                                            <div className="font-bold text-xs text-gray-900 truncate">{item.nama_santri}</div>
                                            <div className="text-[10px] text-gray-500">
                                                Kelas {item.kelas || '-'} • {item.kota_asal || '-'}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="shrink-0">
                                        {getStatusBadge(item.status, item.is_terlambat)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default EKonsulatPublik;
