/** Alamat gambar sampul; versinya berubah tiap sampul diganti */
export const coverUrl = (id: number, version: number) => `/api/library/books/${id}/cover?v=${version}`
