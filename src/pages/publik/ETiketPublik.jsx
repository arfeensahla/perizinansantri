import React, { useState, useEffect } from 'react';
import {
    Loader2, AlertTriangle, Download, Bus, Clock, CheckCircle2,
    ShieldCheck, MapPin, Calendar
} from 'lucide-react';
import { supabase } from '../../services/supabaseClient';

const ETiketPublik = ({ token }) => {
    const [tiket, setTiket] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');
    const [isDownloading, setIsDownloading] = useState(false);
    const [downloadNote, setDownloadNote] = useState('');

    useEffect(() => {
        const loadTiket = async () => {
            if (!token || !token.trim()) {
                setErrorMsg('Tautan e-tiket tidak lengkap atau tidak valid.');
                setIsLoading(false);
                return;
            }

            setIsLoading(true);
            setErrorMsg('');
            try {
                const { data, error } = await supabase.rpc('get_tiket_liburan_by_token', {
                    p_token: token.trim()
                });

                if (error) throw error;
                if (!data) {
                    setErrorMsg('E-Tiket tidak ditemukan atau tautan sudah tidak valid.');
                } else {
                    setTiket(data);
                }
            } catch (err) {
                console.error('Gagal memuat e-tiket:', err);
                setErrorMsg('Gagal memuat data e-tiket. Pastikan koneksi internet stabil lalu coba muat ulang.');
            } finally {
                setIsLoading(false);
            }
        };

        loadTiket();
    }, [token]);

    const handleDownloadPng = async () => {
        if (!tiket) return;
        setIsDownloading(true);
        setDownloadNote('');
        try {
            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&margin=16&data=${encodeURIComponent(tiket.kode_tiket)}`;
            const response = await fetch(qrUrl);
            if (!response.ok) throw new Error('Gagal mengambil gambar QR.');
            const blob = await response.blob();
            const imgBitmap = await createImageBitmap(blob);

            const canvas = document.createElement('canvas');
            canvas.width = 500;
            canvas.height = 660;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = '#ecfdf5';
            ctx.fillRect(0, 0, canvas.width, 84);
            ctx.fillStyle = '#047857';
            ctx.font = 'bold 20px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('E-TIKET PERPULANGAN SANTRI', canvas.width / 2, 42);

            ctx.fillStyle = '#065f46';
            ctx.font = '14px sans-serif';
            ctx.fillText(tiket.nama_periode || 'Pondok Pesantren Modern Al-Islam', canvas.width / 2, 68, 460);

            ctx.drawImage(imgBitmap, 75, 108, 350, 350);
            if (typeof imgBitmap.close === 'function') imgBitmap.close();

            ctx.fillStyle = '#111827';
            ctx.font = 'bold 26px monospace';
            ctx.fillText(tiket.kode_tiket, canvas.width / 2, 502);

            ctx.fillStyle = '#1f2937';
            ctx.font = 'bold 22px sans-serif';
            ctx.fillText(tiket.nama_santri || '-', canvas.width / 2, 544, 460);

            ctx.fillStyle = '#6b7280';
            ctx.font = '16px sans-serif';
            ctx.fillText(`Kelas ${tiket.kelas || '-'} • ${tiket.kota_asal || '-'}`, canvas.width / 2, 574, 460);

            const jalurLabel = tiket.nama_rombongan
                ? `Jalur: ${tiket.nama_rombongan}`
                : 'Jalur: Penjemputan Orang Tua / Wali';
            ctx.fillStyle = tiket.nama_rombongan ? '#1d4ed8' : '#047857';
            ctx.font = 'bold 14px sans-serif';
            ctx.fillText(jalurLabel, canvas.width / 2, 606, 460);

            if (tiket.batas_kembali) {
                const batasStr = new Date(tiket.batas_kembali).toLocaleString('id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'short'
                });
                ctx.fillStyle = '#b91c1c';
                ctx.font = 'bold 12px sans-serif';
                ctx.fillText(`Batas Kembali: ${batasStr} WIB`, canvas.width / 2, 636, 460);
            }

            const pngBlob = await new Promise((resolve, reject) => {
                canvas.toBlob((res) => (res ? resolve(res) : reject(new Error('Gagal membuat PNG'))), 'image/png');
            });

            const url = URL.createObjectURL(pngBlob);
            const link = document.createElement('a');
            const safeName = String(tiket.nama_santri || 'Santri').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_');
            link.download = `ETiket_${tiket.kelas || 'Santri'}_${safeName}.png`;
            link.href = url;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            setDownloadNote('Kartu QR berhasil diunduh ke perangkat Anda.');
        } catch (err) {
            console.error('Gagal mengunduh PNG:', err);
            setDownloadNote('Gagal mengunduh otomatis. Silakan tekan lama gambar QR atau tangkap layar (screenshot) halaman ini.');
        } finally {
            setIsDownloading(false);
        }
    };

    const getStatusLabel = (status) => {
        const map = {
            BELUM_PULANG: { label: 'BELUM PULANG', cls: 'bg-gray-100 text-gray-700 border-gray-200' },
            SIAP_PULANG: { label: 'SIAP PULANG (LOLOS PANITIA)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
            PULANG_AWAL: { label: 'PULANG AWAL', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
            SUDAH_PULANG: { label: 'SUDAH PULANG', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
            TIBA_DI_GERBANG: { label: 'TIBA DI GERBANG', cls: 'bg-purple-50 text-purple-800 border-purple-200' },
            SUDAH_KEMBALI: { label: 'SUDAH KEMBALI', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
        };
        return map[status] || { label: String(status || '-').replace(/_/g, ' '), cls: 'bg-gray-100 text-gray-700 border-gray-200' };
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 font-sans">
                <Loader2 size={44} className="animate-spin text-emerald-600 mb-3" />
                <p className="text-sm font-bold text-gray-600">Memuat E-Tiket Santri...</p>
            </div>
        );
    }

    if (errorMsg || !tiket) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans">
                <div className="bg-white border border-red-200 rounded-3xl shadow-lg max-w-sm w-full p-7 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
                        <AlertTriangle size={30} />
                    </div>
                    <h1 className="text-lg font-black text-gray-900">E-Tiket Tidak Tersedia</h1>
                    <p className="text-xs text-gray-600 mt-2 leading-relaxed">{errorMsg}</p>
                    <p className="text-[11px] text-gray-400 mt-4">
                        Silakan hubungi Walikelas jika Anda memerlukan tautan ulang.
                    </p>
                </div>
            </div>
        );
    }

    if (tiket.is_active === false) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4 font-sans">
                <div className="bg-white border border-gray-200 rounded-3xl shadow-lg max-w-sm w-full p-7 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-gray-100 text-gray-500 flex items-center justify-center mx-auto mb-4">
                        <Calendar size={30} />
                    </div>
                    <h1 className="text-lg font-black text-gray-900">Periode Liburan Selesai</h1>
                    <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                        E-Tiket untuk <strong>{tiket.nama_periode}</strong> atas nama <strong>{tiket.nama_santri}</strong> sudah tidak aktif.
                    </p>
                </div>
            </div>
        );
    }

    const statusInfo = getStatusLabel(tiket.status);
    const isSelesai = tiket.status === 'SUDAH_KEMBALI';

    return (
        <div className="min-h-screen bg-gradient-to-b from-emerald-50 to-gray-100 flex items-center justify-center p-4 font-sans">
            <div className="bg-white rounded-3xl shadow-xl border border-emerald-100 w-full max-w-sm overflow-hidden">
                {/* Header */}
                <div className="bg-emerald-600 px-6 py-5 text-center text-white">
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-100 mb-1">
                        <ShieldCheck size={14} /> Pondok Pesantren Modern Al-Islam
                    </div>
                    <h1 className="text-lg font-black tracking-wide">E-Tiket Perpulangan Santri</h1>
                    <p className="text-xs text-emerald-50 mt-0.5">{tiket.nama_periode}</p>
                </div>

                <div className="p-6 text-center">
                    {isSelesai ? (
                        <div className="py-6 space-y-3">
                            <CheckCircle2 size={60} className="mx-auto text-emerald-500" />
                            <h2 className="text-lg font-black text-gray-900">Alhamdulillah, Sudah Kembali</h2>
                            <p className="text-xs text-gray-600 leading-relaxed">
                                Ananda <strong>{tiket.nama_santri}</strong> (Kelas {tiket.kelas || '-'}) telah tercatat kembali di pondok dan menyelesaikan proses pemeriksaan.
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Gambar QR */}
                            <div className="bg-white p-4 rounded-2xl border-2 border-dashed border-emerald-200 inline-block mb-3">
                                <img
                                    src={`https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=12&data=${encodeURIComponent(tiket.kode_tiket)}`}
                                    alt={`QR ${tiket.kode_tiket}`}
                                    className="w-52 h-52 mx-auto"
                                />
                            </div>
                            <div className="font-mono font-black text-xl text-gray-900 tracking-wider">{tiket.kode_tiket}</div>
                        </>
                    )}

                    {/* Identitas Santri */}
                    <div className="mt-4 pt-4 border-t border-gray-100 space-y-1">
                        <div className="font-black text-lg text-gray-900 leading-tight">{tiket.nama_santri}</div>
                        <div className="text-xs text-gray-500 font-medium flex items-center justify-center gap-1.5">
                            <span>Kelas {tiket.kelas || '-'}</span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1"><MapPin size={12} /> {tiket.kota_asal || '-'}</span>
                        </div>
                        <div className="pt-2 flex flex-wrap justify-center gap-1.5">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${statusInfo.cls}`}>
                                {statusInfo.label}
                            </span>
                            {tiket.nama_rombongan ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-black">
                                    <Bus size={12} /> {tiket.nama_rombongan}
                                </span>
                            ) : (
                                <span className="px-2.5 py-1 rounded-full bg-gray-50 text-gray-600 border border-gray-200 text-[10px] font-bold">
                                    Jemput Orang Tua / Wali
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Jadwal */}
                    <div className="mt-4 bg-gray-50 rounded-2xl p-3.5 border border-gray-100 text-xs text-left space-y-2">
                        {tiket.tanggal_mulai && (
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-gray-500">Mulai Pulang</span>
                                <span className="font-bold text-gray-800 text-right">
                                    {new Date(tiket.tanggal_mulai).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} WIB
                                </span>
                            </div>
                        )}
                        {tiket.batas_kembali && (
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-gray-500 flex items-center gap-1"><Clock size={12} /> Batas Kembali</span>
                                <span className="font-bold text-red-600 text-right">
                                    {new Date(tiket.batas_kembali).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} WIB
                                </span>
                            </div>
                        )}
                    </div>

                    {!isSelesai && (
                        <div className="mt-5 space-y-2.5">
                            <button
                                type="button"
                                onClick={handleDownloadPng}
                                disabled={isDownloading}
                                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-black flex items-center justify-center gap-2 shadow-md transition-colors disabled:opacity-60"
                            >
                                {isDownloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                                {isDownloading ? 'Menyiapkan Kartu QR...' : 'Unduh Kartu QR (PNG)'}
                            </button>

                            {downloadNote && (
                                <p className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl p-2.5">
                                    {downloadNote}
                                </p>
                            )}

                            <p className="text-[11px] text-gray-500 leading-relaxed pt-1">
                                Tunjukkan kartu QR ini kepada Panitia dan Pos Security saat penjemputan maupun kedatangan kembali ke pondok.
                            </p>
                        </div>
                    )}

                    <div className="mt-4 pt-3 border-t border-gray-100 text-[10px] text-gray-400">
                        Tautan bersifat pribadi khusus wali santri. Mohon jangan disebarluaskan.
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ETiketPublik;
