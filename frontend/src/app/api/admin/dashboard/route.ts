import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
)

interface GrafikPoint {
  label: string
  sublabel: string
  omzet: number
  transaksi: number
}

interface TransaksiLaporanItem {
  id_pesanan: string
  nomor_pesanan: string
  waktu: string
  jenis_pesanan: string
  nomor_meja: string | null
  metode_pembayaran: string
  total_harga: number
  rincian_menu: string
}

function getJakartaParts(date: Date) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const parts = formatter.formatToParts(date)
  const map: Record<string, string> = {}
  for (const p of parts) {
    map[p.type] = p.value
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour === '24' ? '0' : map.hour),
    minute: Number(map.minute),
    dateStr: `${map.year}-${map.month}-${map.day}`,
    timeStr: `${map.hour === '24' ? '00' : map.hour}:${map.minute}`,
  }
}

export async function GET(req: NextRequest) {
  try {
    const periodeParam = req.nextUrl.searchParams.get('periode')
    const periode: 'hari_ini' | 'bulan_ini' =
      periodeParam === 'bulan_ini' ? 'bulan_ini' : 'hari_ini'

    const nowJakarta = getJakartaParts(new Date())
    const pad2 = (n: number) => String(n).padStart(2, '0')

    let startIso: string
    let endIso: string
    let daysInMonth = 30

    if (periode === 'bulan_ini') {
      daysInMonth = new Date(nowJakarta.year, nowJakarta.month, 0).getDate()
      startIso = `${nowJakarta.year}-${pad2(nowJakarta.month)}-01T00:00:00+07:00`
      endIso = `${nowJakarta.year}-${pad2(nowJakarta.month)}-${pad2(daysInMonth)}T23:59:59.999+07:00`
    } else {
      startIso = `${nowJakarta.dateStr}T00:00:00+07:00`
      endIso = `${nowJakarta.dateStr}T23:59:59.999+07:00`
    }

    // Ambil transaksi berstatus 'dibayar' sesuai periode (Bab 6 SDD: Batal & Refund tidak dihitung)
    const { data: pesananDibayar, error: errPesanan } = await supabase
      .from('pesanan')
      .select(`
        id_pesanan,
        nomor_pesanan,
        jenis_pesanan,
        nomor_meja,
        total_harga,
        dibuat_pada,
        pembayaran (metode_pembayaran, jumlah_dibayar, divalidasi_pada),
        detail_pesanan (
          jumlah,
          menu (nama_menu)
        )
      `)
      .eq('status_pesanan', 'dibayar')
      .gte('dibuat_pada', startIso)
      .lte('dibuat_pada', endIso)
      .order('dibuat_pada', { ascending: true })

    if (errPesanan) {
      return NextResponse.json({ error: errPesanan.message }, { status: 500 })
    }

    let totalOmzet = 0
    const jumlahTransaksi = pesananDibayar?.length || 0
    let totalPorsiTerjual = 0
    const hitungPerMenu: Record<string, number> = {}
    const hitungPerMetode: Record<string, number> = { tunai: 0, qris: 0 }

    // Siapkan kerangka grafik:
    // - 'hari_ini': jam operasional 09:00 s.d. 22:00 WIB (keramaian per jam)
    // - 'bulan_ini': tanggal 1 s.d. akhir bulan berjalan (omzet & transaksi harian)
    const grafikMap = new Map<number, GrafikPoint>()

    if (periode === 'hari_ini') {
      for (let jam = 9; jam <= 22; jam++) {
        grafikMap.set(jam, {
          label: `${pad2(jam)}.00`,
          sublabel: `Pukul ${pad2(jam)}:00 - ${pad2(jam)}:59 WIB`,
          omzet: 0,
          transaksi: 0,
        })
      }
    } else {
      for (let tgl = 1; tgl <= daysInMonth; tgl++) {
        grafikMap.set(tgl, {
          label: `${tgl}`,
          sublabel: `Tgl ${pad2(tgl)}/${pad2(nowJakarta.month)}/${nowJakarta.year}`,
          omzet: 0,
          transaksi: 0,
        })
      }
    }

    const daftarTransaksi: TransaksiLaporanItem[] = []

    for (const pesanan of pesananDibayar || []) {
      const nominalPesanan = Number(pesanan.total_harga || 0)
      totalOmzet += nominalPesanan

      const pembayaranRaw = (pesanan as {
        pembayaran?:
          | Array<{
              metode_pembayaran: string
              divalidasi_pada?: string | null
            } | null>
          | {
              metode_pembayaran: string
              divalidasi_pada?: string | null
            }
          | null
      }).pembayaran

      const firstPembayaran = Array.isArray(pembayaranRaw)
        ? pembayaranRaw.find(Boolean)
        : pembayaranRaw

      const metode = (firstPembayaran?.metode_pembayaran ?? '').toLowerCase()
      if (metode === 'tunai' || metode === 'qris') {
        hitungPerMetode[metode] = (hitungPerMetode[metode] ?? 0) + nominalPesanan
      }

      const rawDetails = (pesanan.detail_pesanan ?? []) as Array<{
        jumlah?: number | string | null
        menu?:
          | { nama_menu?: string | null }
          | Array<{ nama_menu?: string | null }>
          | null
      }>

      const ringkasanItemList: string[] = []
      for (const item of rawDetails) {
        const jumlah = Number(item.jumlah ?? 0)
        const menuObj = Array.isArray(item.menu) ? item.menu[0] : item.menu
        const namaMenu = menuObj?.nama_menu?.trim() || 'Menu Lainnya'

        totalPorsiTerjual += jumlah
        hitungPerMenu[namaMenu] = (hitungPerMenu[namaMenu] ?? 0) + jumlah
        if (jumlah > 0) {
          ringkasanItemList.push(`${namaMenu} x${jumlah}`)
        }
      }

      const waktuSumber = firstPembayaran?.divalidasi_pada || pesanan.dibuat_pada
      const waktuJkt = getJakartaParts(new Date(waktuSumber))

      if (periode === 'hari_ini') {
        // Kelompokkan ke slot jam operasional 09..22 (jam di luar rentang digabung ke batas terdekat)
        const slotJam = Math.min(22, Math.max(9, waktuJkt.hour))
        const target = grafikMap.get(slotJam)
        if (target) {
          target.transaksi += 1
          target.omzet += nominalPesanan
        }
      } else {
        const target = grafikMap.get(waktuJkt.day)
        if (target) {
          target.transaksi += 1
          target.omzet += nominalPesanan
        }
      }

      daftarTransaksi.push({
        id_pesanan: String(pesanan.id_pesanan ?? ''),
        nomor_pesanan: String(pesanan.nomor_pesanan ?? '-'),
        waktu:
          periode === 'hari_ini'
            ? `${waktuJkt.timeStr} WIB`
            : `${pad2(waktuJkt.day)}/${pad2(waktuJkt.month)} ${waktuJkt.timeStr}`,
        jenis_pesanan:
          pesanan.jenis_pesanan === 'takeaway' ? 'Takeaway' : 'Dine-in',
        nomor_meja: pesanan.nomor_meja ? String(pesanan.nomor_meja) : null,
        metode_pembayaran:
          metode === 'qris' ? 'QRIS' : metode === 'tunai' ? 'Tunai' : '-',
        total_harga: nominalPesanan,
        rincian_menu: ringkasanItemList.join(', ') || '-',
      })
    }

    let menuTerlaris = { nama: '-', porsi: 0 }
    for (const [nama, porsi] of Object.entries(hitungPerMenu)) {
      if (porsi > menuTerlaris.porsi) {
        menuTerlaris = { nama, porsi }
      }
    }

    const grafikSeries = Array.from(grafikMap.values())

    return NextResponse.json({
      periode,
      tanggal_cetak: `${pad2(nowJakarta.day)}/${pad2(nowJakarta.month)}/${nowJakarta.year} ${nowJakarta.timeStr} WIB`,
      ringkasan: {
        omzet: totalOmzet,
        transaksi: jumlahTransaksi,
        porsi_terjual: totalPorsiTerjual,
        menu_terlaris: menuTerlaris,
        rekap_metode_pembayaran: {
          tunai: hitungPerMetode.tunai,
          qris: hitungPerMetode.qris,
        },
      },
      grafik_series: grafikSeries,
      transaksi_laporan: daftarTransaksi,
    })
  } catch {
    return NextResponse.json(
      { error: 'Gagal memuat data dashboard' },
      { status: 500 },
    )
  }
}