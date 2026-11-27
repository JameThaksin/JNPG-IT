// JNPG IT seed catalog (JNPG-R03).
// - 25 products: names/models/specs from the Project Owner's Drive PDFs (Products/<category>/*.pdf).
// - 5 products: FICTIONAL items added with Owner approval (one per category), marked dataSource 'fictional'.
// - ALL prices and stock values are SAMPLE test data approved by the Owner (not real shop prices).
// Prices are integer satang (฿1 = 100 satang).

export type DataSource = 'owner-pdf' | 'fictional';

export interface SeedCategory { slug: string; name: string; description: string; sortOrder: number; searchAliases: string[] }
export interface SeedProduct {
  sku: string; name: string; brand: string; category: string;
  priceSatang: number; stock: number; description: string; specs: string[];
  dataSource: DataSource;
  /** File name in assets/seed-images/products (Drive file id), or null = placeholder. */
  image: string | null;
}

export const categories: SeedCategory[] = [
  { slug: 'monitors', name: 'Monitors', description: 'จอมอนิเตอร์สำหรับทำงานและเล่นเกม', sortOrder: 1, searchAliases: ['จอ', 'หน้าจอ', 'จอคอม', 'จอมอนิเตอร์', 'มอนิเตอร์', 'monitor', 'display', 'screen'] },
  { slug: 'mice', name: 'Mice', description: 'เมาส์เกมมิ่งและเมาส์ไร้สาย', sortOrder: 2, searchAliases: ['เมาส์', 'เม้าส์', 'เม้า', 'เมาท์', 'mouse', 'mice', 'gaming mouse'] },
  { slug: 'keyboards', name: 'Keyboards', description: 'คีย์บอร์ดเมมเบรนและแมคคานิคอล', sortOrder: 3, searchAliases: ['คีย์บอร์ด', 'แป้นพิมพ์', 'keyboard', 'mechanical keyboard', 'แมคคานิคอล'] },
  { slug: 'headsets', name: 'Headsets', description: 'หูฟังเกมมิ่งและหูฟังอินเอียร์', sortOrder: 4, searchAliases: ['หูฟัง', 'เฮดเซ็ต', 'เฮดโฟน', 'headset', 'headphone', 'headphones', 'earphone'] },
  { slug: 'microphones', name: 'Microphones', description: 'ไมโครโฟนสำหรับสตรีมและประชุมออนไลน์', sortOrder: 5, searchAliases: ['ไมค์', 'ไมโครโฟน', 'microphone', 'mic'] },
];

const p = (
  sku: string, name: string, brand: string, category: string, baht: number, stock: number,
  description: string, specs: string[], image: string | null, dataSource: DataSource = 'owner-pdf',
): SeedProduct => ({ sku, name, brand, category, priceSatang: Math.round(baht * 100), stock, description, specs, image, dataSource });

const F = 'Fictional sample product for the course project; not a real item.';

export const products: SeedProduct[] = [
  // Monitors (Monitor.pdf)
  p('JNPG-MON-001', 'AOC 22B40HM/67 21.45" VA FHD 120Hz', 'AOC', 'monitors', 2990, 12, 'จอ 21.45" Full HD พาเนล VA รีเฟรชเรต 120Hz (OC) พร้อม Adaptive Sync และเทคโนโลยีถนอมสายตา', ['VA 1920×1080', '120Hz OC (100Hz native)', '1ms', 'HDMI + VGA', 'Adaptive Sync', 'VESA 100×100', 'รับประกัน 3 ปี'], '1VvIVVs9mFIKviIceEdBZDm3UNqcvPOEV.jpg'),
  p('JNPG-MON-002', 'ViewSonic VA220A-H 21.5" VA FHD 120Hz', 'ViewSonic', 'monitors', 2790, 8, 'จอ 21.5" Full HD พร้อม Eye ProTech และ ViewMode เหมาะทั้งบ้านและสำนักงาน', ['VA ป้องกันแสงสะท้อน 1920×1080', '120Hz', '1ms (MPRT)', 'HDMI + VGA', 'VESA 75×75', 'รับประกัน 3 ปี'], '1MxX-vXIslYHeaWOiUwrqAwOg3Fs1G57i.jpg'),
  p('JNPG-MON-003', 'Acer SA243Y P1WMIX 23.8" IPS FHD 144Hz', 'Acer', 'monitors', 3490, 0, 'มอนิเตอร์บาง 7.2 มม. ดีไซน์ ZeroFrame จอ IPS สีสันเป็นธรรมชาติ พร้อม VisionCare', ['IPS 1920×1080', '144Hz', '1ms VRB', 'HDMI + VGA', 'Adaptive Sync', 'VESA 100×100', 'รับประกัน 3 ปี'], '1NsnWNyw7klMAk-tXiW_lxyBeV8sEMYhn.jpg'),
  p('JNPG-MON-004', 'ViewSonic VX2479A-HD-PRO 23.8" IPS FHD 240Hz', 'ViewSonic', 'monitors', 4990, 6, 'จอเกมมิ่ง IPS 240Hz ตอบสนอง 1ms พร้อม AMD FreeSync', ['IPS Anti-glare 1920×1080', '240Hz 1ms', '2×HDMI + 1×DP', 'AMD FreeSync', 'VESA 100×100', 'รับประกัน 3 ปี'], '1rgF4Yvbz8ggLdj9ZSrDd7A3WC4MBKT5F.jpg'),
  p('JNPG-MON-005', 'Gigabyte G25F2A 24.5" IPS FHD 240Hz', 'Gigabyte', 'monitors', 5490, 4, 'มอนิเตอร์เกมมิ่ง 240Hz พร้อม FreeSync Premium ขาตั้งปรับได้ครบ', ['IPS 1920×1080', '240Hz 1ms', '2×HDMI + 1×DP', 'AMD FreeSync Premium', 'ปรับสูง/หมุน/เอียง', 'รับประกัน 3 ปี'], '1wJ6FU3rAD1Ni8NvnNze1qeT1OUF3gZal.jpg'),
  p('JNPG-MON-006', 'JNPG Sample 27" QHD Office Monitor', 'JNPG Sample', 'monitors', 6290, 5, F, ['27" QHD (sample)', '75Hz (sample)', 'HDMI (sample)'], null, 'fictional'),

  // Mice (mouse.pdf)
  p('JNPG-MSE-001', 'NUBWO Plesios NM-89M Macro Gaming Mouse', 'NUBWO', 'mice', 390, 30, 'เมาส์เกมมิ่งมีสาย 7 ปุ่ม ปรับ DPI 800-6400 ไฟ 6 รูปแบบ', ['7 ปุ่ม', '800–6400 DPI', '1000Hz', 'สาย 1.8 ม.', '140 กรัม', 'รับประกัน 1 ปี'], '11XMYneg_FVQ4bL1CU9mnImfC-iTkW4Em.jpg'),
  p('JNPG-MSE-002', 'NUBWO X213 Cronyx Wireless Mouse (Black)', 'NUBWO', 'mice', 690, 18, 'เมาส์ไร้สาย 3 โหมด คลิกเงียบ ไฟ RGB ใช้งานได้ถึง 30 ชั่วโมง', ['8 ปุ่ม', 'Bluetooth 5.0 / 2.4GHz / USB-C', '400–4800 DPI', '500 mAh', 'Silent click', 'รับประกัน 2 ปี'], '1QJNyObmH7KHKo4TdMIKmoPIspxAM8rFG.jpg'),
  p('JNPG-MSE-003', 'AJAZZ x Nacodex NJ07 Ultra Wireless Mouse (White)', 'AJAZZ', 'mice', 1590, 10, 'เมาส์น้ำหนักเบา ~65 กรัม เซนเซอร์ PAW3950 รองรับ 3 การเชื่อมต่อ', ['Wired / 2.4GHz / Bluetooth', 'PAW3950', 'สูงสุด 42000 DPI', '300 mAh', 'รับประกัน 1 ปี'], '1vQzf5zk9LvrRhblg3AqvLOx1FL3BHPwQ.jpg'),
  p('JNPG-MSE-004', 'ATK Dragonfly A9 Air Ultimate+ (Phantom Orange)', 'ATK', 'mice', 2290, 0, 'เมาส์ไร้สาย 47 กรัม Polling 8000Hz เซนเซอร์ PAW3955', ['Wired / 2.4GHz', 'PAW3955', '8000Hz', '1–50000 DPI', 'แบต 300 ชม.', 'รับประกัน 1 ปี'], '1ebCqR-nj0JdM_nL0Lxtxiyn0eU1jPR9f.jpg'),
  p('JNPG-MSE-005', 'Logitech G Pro X2 Superstrike (Lunar Eclipse)', 'Logitech', 'mice', 5490, 3, 'เมาส์ไร้สาย LIGHTSPEED สูงสุด 8000Hz น้ำหนัก 61 กรัม', ['LIGHTSPEED 8000Hz', '100–44000 DPI', '61 กรัม', 'แบต 90 ชม.', 'รับประกัน 2 ปี'], '17q7n4V3CJVrZb3tEpXMW6Mzo_PjiL1ON.webp'),
  p('JNPG-MSE-006', 'JNPG Sample Silent Office Mouse', 'JNPG Sample', 'mice', 290, 40, F, ['Wireless 2.4GHz (sample)', 'Silent click (sample)'], null, 'fictional'),

  // Keyboards (keboard.pdf)
  p('JNPG-KBD-001', 'EGA Type K10 Membrane RGB EN/TH (Blue-White)', 'EGA', 'keyboards', 590, 25, 'คีย์บอร์ดเมมเบรน ไฟ RGB แป้นไทย/อังกฤษ สาย USB-C ถอดได้', ['Membrane', 'RGB', 'EN/TH', 'ANSI', 'USB-C detachable', 'รับประกัน 2 ปี'], '1cXqfia-olX2_E_VBWn30RWtZ4EqkOdXq.jpg'),
  p('JNPG-KBD-002', 'SIGNO KB-727P Marcuse Red Switch Mini RGB (White-Pink)', 'SIGNO', 'keyboards', 1090, 14, 'คีย์บอร์ดแมคคานิคอล Full-size Red Switch ฝาอะลูมิเนียม 26-key anti-ghosting', ['Red Switch (Linear)', 'Full-size', 'Mini RGB', 'EN/TH', 'Hot-swap 3 ขา', 'รับประกัน 2 ปี'], '1lg_BeAYSYR2e8fgwUFeIgkV1t0UMnP91.jpg'),
  p('JNPG-KBD-003', 'Fantech MK894 Maxpower II Yellow Switch RGB (White)', 'Fantech', 'keyboards', 1490, 9, 'คีย์บอร์ด 104 ปุ่ม ไฟ RGB ที่รองข้อมือถอดได้ ปุ่มหมุนปรับเสียง', ['Yellow Switch (Linear)', 'Full-size 104', 'RGB', 'Hot-swap 3/5 ขา', 'รับประกัน 2 ปี'], '1qDvFk4o0PJ9_pPgWxvsVOMWBJCT2v6W3.jpg'),
  p('JNPG-KBD-004', 'Fantech MK896 Atom Pro106D Berry Frost ARGB (Zoro)', 'Fantech', 'keyboards', 2990, 0, 'คีย์บอร์ดไร้สาย 3 โหมด ลาย Zoro (One Piece) พร้อมจอ Smart LCD และ Gasket Mount', ['Berry Frost (Linear)', '106 ปุ่ม', 'Wired / 2.4GHz / Bluetooth', 'Smart LCD', 'รับประกัน 1 ปี'], '1C5i33uV_R64XFLgA-aq_lZ5_AFSvUOk7.jpg'),
  p('JNPG-KBD-005', 'Cooler Master MK770 Hybrid RGB Kailh Box V2 Red (Macaron)', 'Cooler Master', 'keyboards', 3590, 5, 'คีย์บอร์ด 98 ปุ่ม 3 การเชื่อมต่อ Hot-swap โทนสี Macaron', ['Kailh Box V2 Red', '98 ปุ่ม', 'Wired / 2.4GHz / BT 5.1', 'Hot-swap', 'รับประกัน 2 ปี'], '1KCC8WdtGVORY1jOSRuehE2EJkEMvPRNg.jpg'),
  p('JNPG-KBD-006', 'JNPG Sample Compact 75% Keyboard', 'JNPG Sample', 'keyboards', 1290, 11, F, ['75% layout (sample)', 'Wired USB-C (sample)'], null, 'fictional'),

  // Headsets (HEADphone.pdf)
  p('JNPG-HPH-001', 'EGA Lite H105 Gaming Headset (Black)', 'EGA', 'headsets', 490, 20, 'หูฟังเกมมิ่ง USB ไฟ LED ไมค์หมุนได้ 360° หูแมวถอดได้', ['USB', 'Over-ear', 'LED', 'ไมค์หมุน 360°', 'รับประกัน 1 ปี'], '1kZ8iQr09HFGqxX-b2XDV9vEhvx2lPt9l.jpg'),
  p('JNPG-HPH-002', 'Fantech HG29 Headset (Black)', 'Fantech', 'headsets', 790, 15, 'หูฟังไดรเวอร์ 50 มม. เชื่อมต่อ USB 2.0 น้ำหนัก 230 กรัม', ['Driver 50mm', '20–20kHz', '32Ω', 'Omni mic', 'USB 2.0', 'รับประกัน 2 ปี'], '19QUK-PYLVPr2f5L4FszDntgDYKvGDg9O.jpg'),
  p('JNPG-HPH-003', 'HyperX Cloud Mini (Black)', 'HyperX', 'headsets', 1490, 0, 'หูฟังน้ำหนักเบา จำกัดเสียงต่ำกว่า 85dB ไมค์บูมพับเก็บได้', ['<85dB', 'Flip-up mic', 'Multi-platform', 'รับประกัน 2 ปี'], '1FnumAp728MfyXtnENRvpUHvfZD3BugNY.jpg'),
  p('JNPG-HPH-004', 'AULA G7 Wireless Gaming Headset (Pink)', 'AULA', 'headsets', 1290, 7, 'หูฟังไร้สาย 2.4GHz / Bluetooth / 3.5mm ไดรเวอร์ 40 มม.', ['3.5mm / 2.4GHz / Bluetooth', 'Driver 40mm', '20–20kHz', 'รับประกัน 2 ปี'], '148P9-XVEYAYtWIeQk9NRnH2AS9c0wDqw.jpg'),
  p('JNPG-HPH-005', 'HyperX Cloud Earbuds III (Red) BN7S0AA', 'HyperX', 'headsets', 790, 22, 'หูฟังอินเอียร์ 3.5mm พร้อมปุ่มมัลติฟังก์ชันและปิดไมค์', ['3.5mm', '20–20kHz', 'Inline mic mute', 'รับประกัน 2 ปี'], '1kfq0G80x72sot_GCZFBV-P4fYasjPyFw.jpg'),
  p('JNPG-HPH-006', 'JNPG Sample Study Headset', 'JNPG Sample', 'headsets', 390, 16, F, ['USB (sample)', 'Noise-reducing mic (sample)'], null, 'fictional'),

  // Microphones (MICROPHONE.pdf)
  p('JNPG-MIC-001', 'ONIKUMA HOKO M630 (Pink)', 'ONIKUMA', 'microphones', 790, 13, 'ไมค์ตั้งโต๊ะ มีแผ่นกันเสียงลม ถอดจากฐานได้ แตะเพื่อปิดเสียง', ['Desktop', 'Pop filter', 'Touch mute', 'รับประกัน 2 ปี'], '13i1E6J8Z96B7NdWERWVCQuLBMRIfA21h.jpg'),
  p('JNPG-MIC-002', 'ONIKUMA HOKO M730 RGB (White)', 'ONIKUMA', 'microphones', 1290, 9, 'ไมค์ RGB เหมาะกับสตรีม ประชุมออนไลน์ และสร้างคอนเทนต์', ['RGB', 'Streaming / meetings', 'รับประกัน 2 ปี'], '1tBlXNfJsXhpVGFdzIncZN2pQDX1BE2sy.jpg'),
  p('JNPG-MIC-003', 'Razer Seiren V3 Mini (White)', 'Razer', 'microphones', 2190, 0, 'ไมค์คอนเดนเซอร์ 14 มม. รูปแบบรับเสียง Supercardioid แตะเพื่อปิดเสียง', ['14mm condenser', 'Supercardioid', 'Tap-to-mute + LED', 'รับประกัน 1 ปี'], '1qYlVztbsKLR6VuSw2th3YZASurZVlcDz.jpg'),
  p('JNPG-MIC-004', 'HyperX QuadCast 2 (Black)', 'HyperX', 'microphones', 4990, 4, 'ไมค์คุณภาพระดับสตูดิโอ เซนเซอร์แตะปิดเสียง ไฟแสดงสถานะ', ['Studio quality', 'Tap-to-mute', 'Onboard controls', 'รับประกัน 2 ปี'], '1o05p5vpnGbk-udVfuJ0IZRUf3pRQa7Z6.jpg'),
  p('JNPG-MIC-005', 'Maono PD100X RGB', 'Maono', 'microphones', 1990, 6, 'ไมค์ไดนามิก USB-C และ XLR ไฟ RGB ปุ่ม mute สัมผัส มีช่องหูฟัง', ['Dynamic', 'USB-C + XLR', 'RGB', 'Gain / monitor knobs', 'รับประกัน 1 ปี'], '1-ag1u0kAPyU63dv2bLjVb7_s8cuRPQfE.jpg'),
  p('JNPG-MIC-006', 'JNPG Sample Clip-on Mic', 'JNPG Sample', 'microphones', 250, 0, F, ['Clip-on (sample)', '3.5mm (sample)'], null, 'fictional'),
];

export interface SeedPromotion { key: string; title: string; alt: string; image: string; sortOrder: number }

/** Promotion banners from the Owner's Drive folder "Promotion" (file in assets/seed-images/promotions). */
export const promotions: SeedPromotion[] = [
  { key: 'promotion-1', title: 'JNPG IT Promotion', alt: 'JNPG IT promotion banner', image: 'promotion1.jpg', sortOrder: 1 },
];
