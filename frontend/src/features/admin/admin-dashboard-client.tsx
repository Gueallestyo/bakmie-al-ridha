"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "@/features/auth/auth-actions";
import MobileAdminDrawer from "@/components/layout/mobile-admin-drawer";
import ProfileInfoModal from "@/components/auth/profile-info-modal";

type PeriodKey = "hari_ini" | "bulan_ini";

interface DashboardSummary {
  omzet: number;
  transaksi: number;
  porsi_terjual: number;
  menu_terlaris: { nama: string; porsi: number };
  rekap_metode_pembayaran: { tunai: number; qris: number };
}

interface GrafikSeriesItem {
  label: string;
  sublabel: string;
  omzet: number;
  transaksi: number;
}

interface TransaksiLaporanItem {
  id_pesanan: string;
  nomor_pesanan: string;
  waktu: string;
  jenis_pesanan: string;
  nomor_meja: string | null;
  metode_pembayaran: string;
  total_harga: number;
  rincian_menu: string;
}

interface DashboardApiResponse {
  periode: PeriodKey;
  tanggal_cetak: string;
  ringkasan: DashboardSummary;
  grafik_series: GrafikSeriesItem[];
  transaksi_laporan: TransaksiLaporanItem[];
}

function formatRupiah(angka: number): string {
  return `Rp${angka.toLocaleString("id-ID")}`;
}

function sanitizePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      current = word.slice(0, maxChars);
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word.slice(0, maxChars);
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildLaporanPdfBlob(params: {
  periodeLabel: string;
  tanggalCetak: string;
  summary: DashboardSummary;
  transaksiList: TransaksiLaporanItem[];
}): Blob {
  const { periodeLabel, tanggalCetak, summary, transaksiList } = params;
  const pageWidth = 595;
  const pageHeight = 842;
  const marginLeft = 40;
  const startY = 795;
  const minY = 50;
  const lineHeight = 14;

  const pagesContent: string[][] = [[]];
  let currentY = startY;

  const addLine = (
    text: string,
    options?: {
      bold?: boolean;
      size?: number;
      x?: number;
      gapAfter?: number;
    },
  ) => {
    const size = options?.size ?? 10;
    const x = options?.x ?? marginLeft;
    const fontKey = options?.bold ? "/F2" : "/F1";
    const gap = options?.gapAfter ?? lineHeight;

    if (currentY - gap < minY) {
      pagesContent.push([]);
      currentY = startY;
    }

    const safe = sanitizePdfText(text);
    pagesContent[pagesContent.length - 1].push(
      `BT ${fontKey} ${size} Tf ${x} ${currentY} Td (${safe}) Tj ET`,
    );
    currentY -= gap;
  };

  const addDivider = (gapAfter = 10) => {
    if (currentY - gapAfter < minY) {
      pagesContent.push([]);
      currentY = startY;
    }
    pagesContent[pagesContent.length - 1].push(
      `0.85 0.85 0.85 RG 1 w ${marginLeft} ${currentY + 4} m ${pageWidth - marginLeft} ${currentY + 4} l S`,
    );
    currentY -= gapAfter;
  };

  // Header Dokumen
  addLine("BAKMIE AL-RIDHA", { bold: true, size: 16, gapAfter: 18 });
  addLine(`LAPORAN PENJUALAN & OMZET (${periodeLabel.toUpperCase()})`, {
    bold: true,
    size: 12,
    gapAfter: 15,
  });
  addLine(`Dicetak pada: ${tanggalCetak}`, { size: 9, gapAfter: 12 });
  addDivider(14);

  // Ringkasan Periode
  addLine("RINGKASAN PENDAPATAN (TRANSAKSI DIBAYAR)", {
    bold: true,
    size: 10.5,
    gapAfter: 15,
  });
  addLine(`Total Omzet          : ${formatRupiah(summary.omzet)}`, {
    bold: true,
    size: 10,
  });
  addLine(`Jumlah Transaksi     : ${summary.transaksi} pesanan dibayar`, {
    size: 10,
  });
  addLine(`Total Porsi Terjual  : ${summary.porsi_terjual} porsi`, {
    size: 10,
  });
  addLine(
    `Menu Terlaris        : ${summary.menu_terlaris.nama} (${summary.menu_terlaris.porsi} porsi)`,
    { size: 10 },
  );
  addLine(
    `Pembayaran Tunai     : ${formatRupiah(summary.rekap_metode_pembayaran.tunai)}`,
    { size: 10 },
  );
  addLine(
    `Pembayaran QRIS      : ${formatRupiah(summary.rekap_metode_pembayaran.qris)}`,
    { size: 10, gapAfter: 14 },
  );
  addDivider(14);

  // Rincian Transaksi
  addLine("RINCIAN TRANSAKSI DIBAYAR", {
    bold: true,
    size: 10.5,
    gapAfter: 15,
  });

  if (transaksiList.length === 0) {
    addLine(
      `Belum ada transaksi berstatus Dibayar pada periode ${periodeLabel}.`,
      { size: 9.5, gapAfter: 14 },
    );
  } else {
    transaksiList.forEach((trx, index) => {
      const lokasi =
        trx.jenis_pesanan === "Dine-in" && trx.nomor_meja
          ? `Dine-in (Meja ${trx.nomor_meja})`
          : trx.jenis_pesanan;
      addLine(
        `${index + 1}. No. ${trx.nomor_pesanan} | ${trx.waktu} | ${lokasi} | ${trx.metode_pembayaran} | ${formatRupiah(trx.total_harga)}`,
        { bold: true, size: 9.5, gapAfter: 13 },
      );
      const wrappedItems = wrapText(`   Menu: ${trx.rincian_menu}`, 88);
      wrappedItems.forEach((line, lineIdx) => {
        addLine(line, {
          size: 9,
          gapAfter: lineIdx === wrappedItems.length - 1 ? 14 : 12,
        });
      });
    });
  }

  // Susun objek PDF 1.4
  const objects: string[] = [];
  const addObject = (body: string): number => {
    objects.push(body);
    return objects.length;
  };

  const catalogObjId = addObject(""); // placeholder 1
  const pagesObjId = addObject(""); // placeholder 2
  const fontRegularId = addObject(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  );
  const fontBoldId = addObject(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  );

  const pageObjIds: number[] = [];
  for (const pageLines of pagesContent) {
    const streamData = pageLines.join("\n");
    const contentId = addObject(
      `<< /Length ${streamData.length} >>\nstream\n${streamData}\nendstream`,
    );
    const pageId = addObject(
      `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageObjIds.push(pageId);
  }

  objects[catalogObjId - 1] = `<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`;
  objects[pagesObjId - 1] =
    `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjIds.length} >>`;

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];

  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObjId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: "application/pdf" });
}

export default function AdminDashboardClient() {
  const router = useRouter();
  const [period, setPeriod] = useState<PeriodKey>("hari_ini");
  const [periodOpen, setPeriodOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false);
  const [printingPdf, setPrintingPdf] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [grafik, setGrafik] = useState<GrafikSeriesItem[]>([]);
  const [transaksiLaporan, setTransaksiLaporan] = useState<
    TransaksiLaporanItem[]
  >([]);
  const [tanggalCetak, setTanggalCetak] = useState<string>("");
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSelectedPointIdx(null);
    try {
      const res = await fetch(`/api/admin/dashboard?periode=${period}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as DashboardApiResponse & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Gagal memuat data dashboard.");
      }
      setSummary(data.ringkasan);
      setGrafik(data.grafik_series ?? []);
      setTransaksiLaporan(data.transaksi_laporan ?? []);
      setTanggalCetak(data.tanggal_cetak ?? "");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data dashboard.",
      );
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  function handleCetakLaporanPdf() {
    if (!summary || printingPdf) return;
    setPrintingPdf(true);
    setPdfNotice(null);

    try {
      const periodeText = period === "hari_ini" ? "Hari Ini" : "Bulan Ini";
      const blob = buildLaporanPdfBlob({
        periodeLabel: periodeText,
        tanggalCetak:
          tanggalCetak ||
          new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }),
        summary,
        transaksiList: transaksiLaporan,
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const fileSlug = period === "hari_ini" ? "hari-ini" : "bulan-ini";
      const todaySlug = new Date()
        .toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })
        .replace(/-/g, "");
      link.href = url;
      link.download = `Laporan-Bakmie-Al-Ridha-${fileSlug}-${todaySlug}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      setPdfNotice(`Laporan PDF (${periodeText}) berhasil dibuat dan diunduh.`);
    } catch {
      setError("Gagal membuat file PDF laporan.");
    } finally {
      setPrintingPdf(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F9F7F6] p-4 flex items-center justify-center">
        <p className="text-zinc-600">Memuat data dashboard…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-zinc-50 p-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white p-6 rounded-xl shadow-sm border border-zinc-200 text-center">
          <h1 className="text-xl font-bold text-zinc-900">Gagal Memuat</h1>
          <p className="text-zinc-600 mt-2">{error}</p>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="mt-4 px-4 py-2 border border-red-200 rounded-lg text-red-700 hover:bg-red-50 transition-colors"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  const currentSummary = summary;

  // Metrik grafik:
  // - 'hari_ini': jumlah pesanan per jam (semakin ramai semakin tinggi)
  // - 'bulan_ini': omzet harian per tanggal sepanjang bulan berjalan
  const metricValues = grafik.map((item) =>
    period === "hari_ini" ? item.transaksi : item.omzet,
  );
  const rawMax = metricValues.length > 0 ? Math.max(...metricValues) : 0;
  const maxVal = rawMax > 0 ? rawMax : 1;
  const minVal = 0;

  // Lebar dinamis agar grafik bisa di-scroll horizontal dengan nyaman di layar mobile
  const stepWidth = period === "hari_ini" ? 54 : 44;
  const padX = 24;
  const padTop = 24;
  const padBottom = 26;
  const chartHeight = 152;
  const chartWidth = Math.max(
    330,
    padX * 2 + Math.max(1, grafik.length - 1) * stepWidth,
  );

  const points = grafik.map((item, idx) => {
    const val = period === "hari_ini" ? item.transaksi : item.omzet;
    const x = padX + (idx * (chartWidth - padX * 2)) / (grafik.length - 1 || 1);
    const ratio = rawMax > 0 ? (val - minVal) / (maxVal - minVal) : 0;
    const y =
      chartHeight - padBottom - ratio * (chartHeight - padTop - padBottom);
    return { ...item, val, x, y };
  });

  const linePath = points
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`,
    )
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${chartHeight - padBottom} L ${points[0].x.toFixed(1)} ${chartHeight - padBottom} Z`
      : "";

  const activePoint =
    selectedPointIdx !== null && points[selectedPointIdx]
      ? points[selectedPointIdx]
      : null;

  async function handleLogout() {
    setSigningOut(true);
    await signOut();
    router.replace("/auth/login");
  }

  const periodLabel = period === "hari_ini" ? "Hari ini" : "Bulan ini";

  return (
    <div className="min-h-screen bg-[#F9F7F6] flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen bg-white shadow-sm flex flex-col relative pb-24">
        <header className="sticky top-0 z-20 bg-white px-4 h-14 flex items-center justify-between border-b border-zinc-100">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              className="p-1.5 -ml-1.5 rounded-lg text-[#B82025] hover:bg-red-50 transition-colors"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <span className="font-bold text-[17px] tracking-tight text-[#B82025]">
              Bakmie Al Ridha
            </span>
          </div>

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            aria-label="Profil Admin"
            className="w-9 h-9 rounded-full bg-[#2C3E4C] flex items-center justify-center overflow-hidden ring-2 ring-red-100"
          >
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
              <circle cx="16" cy="11" r="5" fill="#F3C6A5" />
              <path
                d="M11 10.5C11 7.8 13.2 6 16 6C18.8 6 21 10.5C20.2 9.2 18.5 8.6 16 8.6C13.5 8.6 11.8 9.2 11 10.5Z"
                fill="#1F2933"
              />
              <path
                d="M7 27C7 22.4 10.8 19.5 16 19.5C21.2 19.5 25 27"
                fill="#1E293B"
              />
              <path d="M14.5 19.5L16 24L17.5 19.5H14.5Z" fill="#FFFFFF" />
            </svg>
          </button>
        </header>

        <section className="bg-gradient-to-r from-[#D32F2F] via-[#B71C1C] to-[#8E1418] px-5 pt-5 pb-7 rounded-b-[28px] text-white shadow-sm">
          <h1 className="text-[24px] font-bold leading-tight tracking-tight">
            Dashboard
          </h1>
          <p className="text-[13px] text-red-100/90 mt-0.5 font-normal">
            Admin/Owner
          </p>
        </section>

        <main className="px-4 pt-5 space-y-4 flex-1">
          <div className="flex items-center justify-between relative">
            <h2 className="text-[17px] font-bold text-zinc-900">Ringkasan</h2>

            <div className="relative">
              <button
                type="button"
                onClick={() => setPeriodOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-zinc-200 bg-white text-[12px] font-semibold text-[#C62828] shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:border-red-200 transition-colors"
              >
                <span>{periodLabel}</span>
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 12 12"
                  fill="currentColor"
                  className={`transition-transform ${periodOpen ? "rotate-180" : ""}`}
                >
                  <path d="M2.5 4.5L6 8.5L9.5 4.5H2.5Z" />
                </svg>
              </button>

              {periodOpen && (
                <div className="absolute right-0 mt-1.5 w-40 bg-white rounded-xl shadow-lg border border-zinc-100 py-1 z-30">
                  {[
                    { key: "hari_ini", label: "Hari ini" },
                    { key: "bulan_ini", label: "Bulan ini" },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setPeriod(item.key as PeriodKey);
                        setPeriodOpen(false);
                        setPdfNotice(null);
                      }}
                      className={`w-full text-left px-3.5 py-2 text-xs font-medium transition-colors ${
                        period === item.key
                          ? "bg-red-50 text-[#C62828] font-semibold"
                          : "text-zinc-700 hover:bg-zinc-50"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {currentSummary && (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl p-3.5 bg-gradient-to-br from-[#D32F2F] via-[#B71C1C] to-[#8C1317] text-white shadow-sm">
                <p className="text-[11px] text-red-100 font-medium">
                  Omzet {period === "hari_ini" ? "hari ini" : "bulan ini"}
                </p>
                <p className="text-[19px] font-extrabold tracking-tight mt-1 leading-snug">
                  {formatRupiah(currentSummary.omzet)}
                </p>
                <p className="text-[10.5px] text-red-100/85 mt-1">
                  Transaksi Dibayar
                </p>
              </div>

              <div className="rounded-2xl p-3.5 bg-[#FFF4D8] text-[#7C4A03]">
                <p className="text-[11px] font-medium text-[#8D5808]">
                  Transaksi
                </p>
                <p className="text-[22px] font-extrabold tracking-tight mt-0.5 leading-snug">
                  {currentSummary.transaksi}
                </p>
                <p className="text-[10.5px] text-[#8D5808]/90 mt-1">
                  Pesanan Dibayar
                </p>
              </div>

              <div className="rounded-2xl p-3.5 bg-[#E6F1FC] text-[#1557B0]">
                <p className="text-[11px] font-medium text-[#1D63C1]">
                  Porsi terjual
                </p>
                <p className="text-[22px] font-extrabold tracking-tight mt-0.5 leading-snug">
                  {currentSummary.porsi_terjual}
                </p>
                <p className="text-[10.5px] text-[#1D63C1]/90 mt-1">
                  Semua menu
                </p>
              </div>

              <div className="rounded-2xl p-3.5 bg-[#E6F4EA] text-[#1E6F34]">
                <p className="text-[11px] font-medium text-[#247A3C]">
                  Menu terlaris
                </p>
                <p className="text-[17px] font-extrabold tracking-tight mt-1 leading-tight truncate">
                  {currentSummary.menu_terlaris.nama}
                </p>
                <p className="text-[10.5px] text-[#247A3C]/90 mt-1.5">
                  {currentSummary.menu_terlaris.porsi} porsi
                </p>
              </div>

              <div className="rounded-2xl p-3.5 bg-[#E3F2FD] text-[#1E40AF]">
                <p className="text-[11px] font-medium text-[#1E40AF]">Tunai</p>
                <p className="text-[19px] font-extrabold tracking-tight mt-0.5 leading-snug">
                  {formatRupiah(currentSummary.rekap_metode_pembayaran.tunai)}
                </p>
                <p className="text-[10.5px] text-[#1E40AF]/90 mt-1">
                  Pembayaran tunai
                </p>
              </div>

              <div className="rounded-2xl p-3.5 bg-[#FCE7F3] text-[#BE123C]">
                <p className="text-[11px] font-medium text-[#BE123C]">QRIS</p>
                <p className="text-[19px] font-extrabold tracking-tight mt-0.5 leading-snug">
                  {formatRupiah(currentSummary.rekap_metode_pembayaran.qris)}
                </p>
                <p className="text-[10.5px] text-[#BE123C]/90 mt-1">
                  Pembayaran QRIS
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-0.5">
            <Link
              href="/kasir"
              className="h-11 rounded-full bg-gradient-to-r from-[#D32F2F] to-[#9A171B] text-white text-[13px] font-bold flex items-center justify-center gap-2 shadow-sm hover:opacity-95 transition-opacity"
            >
              <span className="w-4 h-4 rounded-full bg-zinc-900/25 flex items-center justify-center text-white text-xs leading-none">
                +
              </span>
              <span>Buka Kasir</span>
            </Link>

            <button
              type="button"
              onClick={handleCetakLaporanPdf}
              disabled={printingPdf}
              className="h-11 rounded-full border-[1.5px] border-[#C62828] bg-white text-[#C62828] text-[13px] font-bold flex items-center justify-center gap-2 hover:bg-red-50/60 disabled:opacity-60 transition-colors"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              <span>{printingPdf ? "Mencetak…" : "Cetak Laporan"}</span>
            </button>
          </div>

          {pdfNotice && (
            <div
              role="status"
              className="rounded-xl border border-[#BDE5C8] bg-[#E3F5E8] px-3.5 py-2 text-[11.5px] font-semibold text-[#1D7A36]"
            >
              {pdfNotice}
            </div>
          )}

          <section className="rounded-2xl border border-[#F3E2DF] bg-white p-4 shadow-[0_1px_3px_rgba(183,28,28,0.04)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-bold text-zinc-900">
                  Ringkasan Penjualan
                </h3>
                <p className="text-[11.5px] text-zinc-500 mt-0.5">
                  {period === "hari_ini"
                    ? "Keramaian pesanan per jam (09.00 - 22.00 WIB)"
                    : "Tren omzet harian sepanjang bulan ini"}
                </p>
              </div>
            </div>

            {activePoint && (
              <div className="mt-2.5 rounded-xl bg-[#FDF4F3] border border-[#F3E2DF] px-3 py-2 text-[11.5px] flex items-center justify-between gap-2">
                <span className="font-semibold text-zinc-800">
                  {activePoint.sublabel}
                </span>
                <span className="font-bold text-[#B82025]">
                  {activePoint.transaksi} pesanan ·{" "}
                  {formatRupiah(activePoint.omzet)}
                </span>
              </div>
            )}

            {/* Area grafik bisa di-scroll ke kanan dan ke kiri */}
            <div className="mt-3 overflow-x-auto pb-1">
              <div style={{ width: `${chartWidth}px` }}>
                <svg
                  width={chartWidth}
                  height={chartHeight}
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="block overflow-visible"
                  role="img"
                  aria-label="Grafik ringkasan penjualan"
                >
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#C62828"
                        stopOpacity="0.20"
                      />
                      <stop
                        offset="100%"
                        stopColor="#C62828"
                        stopOpacity="0.02"
                      />
                    </linearGradient>
                  </defs>

                  {[
                    padTop,
                    (padTop + (chartHeight - padBottom)) / 2,
                    chartHeight - padBottom,
                  ].map((yPos) => (
                    <line
                      key={yPos}
                      x1={padX}
                      y1={yPos}
                      x2={chartWidth - padX}
                      y2={yPos}
                      stroke="#EAD7D5"
                      strokeWidth="1"
                    />
                  ))}

                  {areaPath && <path d={areaPath} fill="url(#salesFill)" />}

                  {linePath && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#C62828"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {points.map((pt, idx) => {
                    const isSelected = selectedPointIdx === idx;
                    const topLabel =
                      pt.val > 0
                        ? period === "hari_ini"
                          ? `${pt.transaksi}`
                          : `${Math.round(pt.omzet / 1000)}rb`
                        : "";

                    return (
                      <g
                        key={pt.label}
                        className="cursor-pointer"
                        onClick={() =>
                          setSelectedPointIdx((prev) =>
                            prev === idx ? null : idx,
                          )
                        }
                      >
                        {topLabel && (
                          <text
                            x={pt.x}
                            y={pt.y - 8}
                            textAnchor="middle"
                            fontSize="9.5"
                            fontWeight="700"
                            fill="#9A171B"
                          >
                            {topLabel}
                          </text>
                        )}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isSelected ? "5.2" : "3.8"}
                          fill={isSelected ? "#C62828" : "#FFFFFF"}
                          stroke="#C62828"
                          strokeWidth="2.2"
                        />
                        <text
                          x={pt.x}
                          y={chartHeight - 6}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight={isSelected ? "700" : "500"}
                          fill={isSelected ? "#B82025" : "#71717A"}
                        >
                          {pt.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          </section>
        </main>

        <nav
          aria-label="Navigasi Utama Admin"
          className="fixed bottom-0 w-full max-w-[430px] bg-white border-t border-zinc-100 px-6 py-2 flex items-center justify-between z-20"
        >
          <Link
            href="/admin"
            className="flex flex-col items-center gap-1 text-[#C62828]"
          >
            <span className="px-4 py-1 rounded-full bg-[#FBE9E7] flex items-center justify-center">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <rect x="3" y="3" width="8" height="8" rx="1.5" />
                <rect x="13" y="3" width="8" height="5" rx="1.5" />
                <rect x="13" y="10" width="8" height="11" rx="1.5" />
                <rect x="3" y="13" width="8" height="8" rx="1.5" />
              </svg>
            </span>
            <span className="text-[11px] font-bold">Dashboard</span>
          </Link>

          <Link
            href="/admin/kelola-data"
            className="flex flex-col items-center gap-1 text-zinc-600 hover:text-[#C62828] transition-colors"
          >
            <span className="px-4 py-1 rounded-full flex items-center justify-center">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
              </svg>
            </span>
            <span className="text-[11px] font-medium">Kelola Data</span>
          </Link>

          <Link
            href="/admin/menu"
            className="flex flex-col items-center gap-1 text-zinc-600 hover:text-[#C62828] transition-colors"
          >
            <span className="px-4 py-1 rounded-full flex items-center justify-center">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <circle cx="4" cy="6" r="1" fill="currentColor" />
                <circle cx="4" cy="12" r="1" fill="currentColor" />
                <circle cx="4" cy="18" r="1" fill="currentColor" />
              </svg>
            </span>
            <span className="text-[11px] font-medium">Kuota</span>
          </Link>
        </nav>

        <MobileAdminDrawer
          open={drawerOpen}
          activeKey="dashboard"
          userRole="admin"
          signingOut={signingOut}
          onClose={() => setDrawerOpen(false)}
          onLogout={handleLogout}
        />

        <ProfileInfoModal
          open={profileOpen}
          fallbackRole="admin"
          signingOut={signingOut}
          onClose={() => setProfileOpen(false)}
          onLogout={handleLogout}
        />
      </div>
    </div>
  );
}
