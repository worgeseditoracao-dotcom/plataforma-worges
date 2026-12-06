const carregarAcervo = (() => {
  let pending;
  const from = async (url, options) => {
    const response = await fetch(url, options);
    if (!response.ok) throw new Error("Acervo indisponível");
    const publications = await response.json();
    if (!Array.isArray(publications)) throw new Error("Formato inválido do acervo");
    return publications;
  };
  return () => {
    pending ??= from(
        "https://rraitizanntzdurqdqkm.supabase.co/rest/v1/catalogo_publicado?select=*&order=date.desc.nullslast,id.asc",
        { headers: { apikey: "sb_publishable_VvOy5B3haLBPS7sIyfZ9gg_bHiBRbiy" }, signal: AbortSignal.timeout(3000) }
      ).catch(() => from("/acervo-publicado.json"))
      .then(publications => publications.map(book => ({
        ...book,
        year: book.year == null ? null : String(book.year),
        authors: Array.isArray(book.authors) ? book.authors : [],
      })));
    return pending;
  };
})();
