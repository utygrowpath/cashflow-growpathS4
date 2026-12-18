# Design Direction: UTY Growpath Expo Cashflow

Panduan ini menetapkan arah visual untuk aplikasi cashflow hari pelaksanaan UTY Growpath Expo. Aplikasi ini mengambil identitas visual dari website utama, tetapi seluruh pola dan komponennya dirancang untuk pencatatan serta pemantauan keuangan operasional.

## 1. Arah visual

- **Karakter:** hangat, jelas, tenang, dan dapat dipercaya.
- **Hubungan dengan website utama:** gunakan palet krem, navy, terracotta, dan emas yang sama. Hindari menyalin susunan halaman, komponen promosi, motif khusus halaman, atau aset dari website utama.
- **Prioritas antarmuka:** keterbacaan nominal dan status transaksi lebih penting daripada dekorasi. Gunakan ruang kosong untuk memisahkan informasi dan menegaskan hierarki.
- **Kepadatan:** dashboard dan daftar transaksi boleh lebih padat daripada website utama, tetapi setiap baris dan kontrol harus tetap mudah dibaca serta disentuh.
- **Dials:** ENERGY 1, RHYTHM 1, MOTION 1. Utamakan pola yang konsisten, tampilan tenang, dan gerakan seperlunya.

## 2. Warna

Gunakan token berikut sebagai dasar. Warna status harus selalu disertai label teks, bukan dibedakan melalui warna saja.

| Token | Warna | Penggunaan |
| --- | --- | --- |
| Warm Cream | `#fff9f0` | Latar halaman dan area kerja utama |
| Soft Ivory | `#fffdf8` | Permukaan kartu dan panel |
| Charcoal | `#30302f` | Teks utama dan judul |
| Royal Navy | `#2b4869` | Navigasi aktif, heading, dan aksi utama |
| Terracotta | `#8d493a` | Aksen sekunder dan penanda yang membutuhkan perhatian |
| Amber | `#d98a1c` | Fokus keyboard dan sorotan terbatas |
| Warm Border | `#eadbbd` | Garis pemisah, batas input, dan batas kartu |
| Descriptive Text | `#625b54` | Teks penjelas pada permukaan terang |

- Pastikan kontras teks memenuhi WCAG AA pada setiap kombinasi warna yang digunakan. Jangan mengasumsikan warna teks putih cocok untuk semua warna aksen.
- Pemasukan dan pengeluaran harus memiliki label eksplisit. Jika warna dipakai sebagai petunjuk tambahan, gunakan simbol atau teks yang menyatakan jenis transaksi.
- Hindari penggunaan banyak warna status sekaligus. Warna status harus konsisten di kartu ringkasan, tabel, filter, dan detail transaksi.

## 3. Tipografi dan angka

- Gunakan Geist Sans untuk seluruh teks antarmuka, termasuk angka dan kode. Gunakan angka tabular untuk menjaga perataan digit tanpa mengganti keluarga font.
- Gunakan judul yang ringkas dan hierarki yang jelas. Hindari heading dekoratif atau huruf kapital dengan jarak huruf berlebihan.
- Nominal uang harus mudah dipindai, disejajarkan secara konsisten, dan menggunakan format lokal Indonesia. Contoh format harus mengikuti aturan mata uang yang dipilih aplikasi, bukan ditulis berbeda antarhalaman.
- Tanggal dan waktu menggunakan format lokal yang konsisten. Tampilkan zona waktu secara jelas bila transaksi dapat dicatat dari lokasi atau perangkat dengan zona waktu berbeda.
- Gunakan angka tabular untuk kolom nominal bila tersedia agar digit tersusun rapi.

## 4. Layout dan komponen

### Dashboard

- Mulai dengan ringkasan yang membantu petugas menjawab: berapa saldo saat ini, berapa uang masuk, dan berapa uang keluar.
- Tampilkan periode atau waktu pembaruan data di dekat ringkasan agar konteks angka tidak ambigu.
- Aksi utama seperti mencatat transaksi harus terlihat tanpa mengalahkan informasi saldo.
- Hindari grafik yang tidak membantu keputusan operasional. Jika grafik digunakan, beri judul, rentang waktu, label sumbu, dan ringkasan yang dapat dipahami tanpa membaca warna.

### Transaksi

- Daftar transaksi adalah area kerja utama. Utamakan waktu, keterangan, kategori, jenis transaksi, nominal, dan status sesuai informasi yang benar-benar tersedia.
- Gunakan tabel pada layar lebar. Pada layar sempit, susun transaksi sebagai baris atau kartu yang tetap menampilkan informasi penting tanpa memaksa pengguna mencari melalui kolom yang terpotong.
- Filter dan pencarian harus menyatakan cakupan hasil yang sedang ditampilkan. Sediakan cara yang jelas untuk menghapus filter.
- Bedakan transaksi masuk dan keluar lewat label yang mudah dipahami serta penempatan informasi yang konsisten.
- Jangan membuat informasi saldo, kategori, status, atau ringkasan yang tidak berasal dari data aplikasi.

### Formulir transaksi

- Kelompokkan kolom berdasarkan tugas pengguna dan urutkan mengikuti alur pencatatan.
- Setiap input memiliki label yang terlihat. Tandai kolom wajib, batasan nilai, dan format yang diharapkan sebelum pengguna mengirim formulir.
- Pesan validasi muncul dekat kolom terkait dan menjelaskan cara memperbaikinya.
- Saat formulir dikirim, tunjukkan status penyimpanan. Cegah pengiriman ganda dan jangan mengosongkan input sebelum penyimpanan berhasil.
- Aksi simpan dan batal harus mudah dibedakan. Hindari mengandalkan warna saja untuk membedakan aksi.

### Status dan umpan balik

- Gunakan kata-kata status yang eksplisit, konsisten, dan sesuai proses yang benar-benar diterapkan aplikasi.
- Bedakan status memuat, kosong, berhasil, gagal, belum tersimpan, akses ditolak, dan koneksi terputus bila kondisi tersebut memang dapat terjadi.
- Pesan kesalahan menjelaskan apa yang gagal dan tindakan yang dapat dilakukan. Jangan menyatakan data tersimpan sebelum server mengonfirmasi keberhasilan.
- Perubahan data keuangan harus memberikan umpan balik yang dapat dilihat dan tidak hanya berupa animasi atau perubahan warna.

## 5. Bentuk, jarak, dan elevasi

- Gunakan radius konsisten dengan identitas utama: `rounded-2xl` untuk panel atau kartu besar, `rounded-xl` untuk kontrol, dan radius penuh hanya untuk badge atau filter berbentuk chip.
- Gunakan border `#eadbbd` sebagai pemisah permukaan. Shadow dipakai selektif untuk menunjukkan lapisan, bukan sebagai hiasan pada setiap elemen.
- Tetapkan skala jarak yang konsisten. Beri jarak lebih besar antara kelompok informasi daripada antaritem dalam kelompok yang sama.
- Hindari layout bento dan kartu promosi sebagai pola default. Gunakan ringkasan kartu hanya saat angka tersebut benar-benar penting untuk tugas petugas.

## 6. Interaksi dan gerakan

- Interaksi harus mendukung pencatatan, pencarian, penyaringan, pemeriksaan, atau koreksi data. Jangan membuat kartu dekoratif tampak seperti tombol.
- Tombol, tautan, input, tab, dialog, dan menu harus dapat digunakan dengan keyboard serta memiliki fokus yang terlihat.
- Gunakan hover sebagai umpan balik tambahan, bukan satu-satunya cara untuk mengetahui bahwa kontrol dapat digunakan. Jangan menerapkan efek hover pada elemen yang bukan kontrol jika efek tersebut tidak menambah pemahaman.
- Transisi singkat dan konsisten. Hindari gerak yang mengalihkan perhatian selama petugas membaca atau memasukkan nominal.
- Hormati `prefers-reduced-motion: reduce` dan pastikan informasi tetap dapat dipahami tanpa animasi.

## 7. Responsivitas dan aksesibilitas

- Rancang dari layar kecil ke besar. Pada ponsel, aksi penting dan nominal tidak boleh terpotong atau terdorong keluar layar.
- Area sentuh kontrol utama setidaknya 44 × 44 piksel. Jarak antaraksi destruktif dan aksi rutin harus cukup agar tidak mudah salah tekan.
- Jangan menyembunyikan informasi penting di balik hover. Pastikan tabel atau daftar memiliki cara penggunaan yang jelas pada layar sempit.
- Sediakan label yang dapat dibaca teknologi bantu untuk ikon, status, kontrol, dan nilai yang disajikan secara visual.
- Tampilkan fokus keyboard dengan jelas. Jangan menghapus outline tanpa pengganti yang terlihat.
- Periksa kontras, zoom, pembesaran teks, urutan tab, dan tampilan tanpa warna sebagai bagian dari verifikasi antarmuka.

## 8. Prinsip untuk data keuangan

- Akurasi dan keterlacakan lebih penting daripada animasi atau penyajian dekoratif.
- Jangan mengubah atau membulatkan angka secara diam-diam. Tampilkan satuan dan format nominal secara konsisten.
- Perubahan saldo harus bisa ditelusuri ke data transaksi yang mendasarinya.
- Konfirmasi tindakan yang berisiko mengubah atau membatalkan catatan. Jelaskan dampaknya sebelum pengguna menyetujui.
- Hak akses, proses persetujuan, dan aturan koreksi harus mengikuti kebijakan operasional yang ditetapkan pemilik aplikasi. Dokumen ini tidak menetapkan kebijakan tersebut.

## 9. Batas penggunaan panduan

Dokumen ini mengatur antarmuka aplikasi cashflow. Jangan mengambil komponen, route, file, font variable, logo, motif, atau gambar langsung dari repo website utama.

Aset visual yang tersedia di `public/motif/` serta `public/logo/` boleh digunakan pada aplikasi cashflow, terutama pencantuman logo pada bagian atas. Pilih aset yang mendukung identitas UTY Growpath Expo dan gunakan sebagai elemen pendukung, misalnya pada latar area non-interaktif atau pemisah bagian. Motif tidak boleh mengurangi keterbacaan nominal, status transaksi, label, maupun kontrol; hindari menempatkannya di belakang teks atau informasi yang perlu dipindai dengan cepat. Penggunaan motif bersifat opsional dan tidak perlu dipaksakan ke setiap halaman atau komponen.
