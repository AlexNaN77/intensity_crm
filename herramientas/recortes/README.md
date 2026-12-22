# Recortes para el perchero 3D

Cada prenda cuelga recortada en «Arma tu fit» y en el taller de Outfits. Una prenda nueva sin recorte cuelga como foto impresa, así que esto no es urgente: se corre cuando entra un drop.

```bash
cd herramientas/recortes
npm install                      # una sola vez, baja unos 700 MB
pip install numpy pillow
python3 recortes.py /ruta/a/public_html          # solo las que faltan o cambiaron de foto
python3 recortes.py /ruta/a/public_html 80 151   # vuelve a hacer estas
```

Después revisa los `.webp` nuevos en `images/prendas/`, crea la copia con huella de `js/22-prendas-datos.js`, actualiza `#fitsArchivos` en `index.html` y sube a Hostinger `images/prendas/`, `js/`, `fit/prendas.json` e `index.html`. El CRM los toma solo.

- La foto debe traer la prenda sola, sobre fondo liso. Si solo hay foto con modelo, agrega el id a `SIN`.
- Prenda blanca sobre fondo claro: el recorte automático se la puede comer. Revísala y, si falla, recórtala a mano en `trabajo/png/` con el mismo nombre.
- `trabajo/` guarda lo descargado y no se sube al repositorio.
