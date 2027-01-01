/** Alamat yang tidak ada di situs. Server mengirim halaman ini sebagai 404.html. */
export async function mount(host) {
  host.innerHTML = `
    <section class="ld-error">
      <h1>Halaman tidak ditemukan</h1>
      <p>Alamat ini tidak ada di situs. Pilih halaman lain di menu, atau kembali ke model 3D.</p>
      <p><a href="/">Buka Visualisasi 3D</a></p>
    </section>`;
  return { unmount() {} };
}
