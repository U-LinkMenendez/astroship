"""Deriva el índice de búsqueda del ZIP público de números exteriores 2023.

Fuente: INEGI, Información vectorial de localidades amanzanadas y números
exteriores 2023, municipio de Mérida, UPC 794551090817.
https://www.inegi.org.mx/app/biblioteca/ficha.html?upc=794551090817
https://www.inegi.org.mx/contenidos/inegi/doc/terminos_info.pdf

Requiere pyshp y pyproj. Ejecutar con la ruta del ZIP oficial como único argumento.
"""

from collections import defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import json
import re
import shutil
import sys
import unicodedata

import shapefile
from pyproj import CRS, Transformer


LOCALIDADES = ("0001", "0075", "0077", "0084", "0088", "0093", "0121", "0135")
CAMPOS = (
    "TIPOVIAL", "NOMVIAL", "NUMEXT", "TIPOASEN", "NOMASEN", "CP",
    "NOM_LOC", "NOMREF1", "NOMREF2",
)
PARTES = 64
DESTINO = Path(__file__).resolve().parents[1] / "public" / "pande" / "domicilios"


def limpiar(valor):
    texto = str(valor or "").strip()
    return "" if texto.upper() in {"ND", "NINGUNO", "NO DISPONIBLE"} else texto


def clave(nombre):
    sin_acentos = unicodedata.normalize("NFKD", nombre).encode("ascii", "ignore").decode()
    con_espacios = re.sub(r"[^a-z0-9]+", " ", sin_acentos.lower()).strip()
    return re.sub(r"(?<=\d) +([a-wz])\b", r"\1", con_espacios)


def registros(archivo, localidad):
    codigo = "31050" + localidad
    capa = f"31050_vla_ne_mg_2022/{codigo}/conjunto_de_datos/{codigo}ne"
    proyeccion = CRS.from_wkt(archivo.read(capa + ".prj").decode("ascii"))
    lng_lat = Transformer.from_crs(proyeccion, "EPSG:4326", always_xy=True)
    with TemporaryDirectory() as temporal:
        ruta = Path(temporal) / "domicilios"
        for extension in (".shp", ".dbf"):
            with archivo.open(capa + extension) as fuente, ruta.with_suffix(extension).open("wb") as copia:
                shutil.copyfileobj(fuente, copia)
        with shapefile.Reader(str(ruta), encoding="latin-1") as puntos:
            for ficha in puntos.iterShapeRecords(fields=list(CAMPOS)):
                dato = ficha.record.as_dict()
                nombre = limpiar(dato["NOMVIAL"])
                if not nombre or not ficha.shape.points:
                    continue
                lng, lat = lng_lat.transform(*ficha.shape.points[0])
                if not (20.4 < lat < 21.5 and -90 < lng < -89):
                    continue
                via = " ".join(filter(None, (limpiar(dato["TIPOVIAL"]).title(), nombre.title())))
                zona = limpiar(dato["NOMASEN"]).title()
                localidad = limpiar(dato["NOM_LOC"]).title()
                postal = limpiar(dato["CP"])
                cruzamientos = tuple(limpiar(dato[campo]).title() for campo in ("NOMREF1", "NOMREF2"))
                numero = limpiar(dato["NUMEXT"]).upper()
                if clave(numero) in ("sn", "s n"):
                    numero = ""
                yield clave(nombre), (via, zona, postal, localidad, *cruzamientos), (
                    numero, round(lat, 5), round(lng, 5),
                )


def escribir_json(ruta, contenido):
    with ruta.open("w", encoding="utf-8", newline="\n") as archivo:
        json.dump(contenido, archivo, ensure_ascii=False, separators=(",", ":"))
        archivo.write("\n")


def generar(zip_fuente):
    calles = defaultdict(lambda: defaultdict(set))
    with ZipFile(zip_fuente) as archivo:
        for localidad in LOCALIDADES:
            for nombre, grupo, punto in registros(archivo, localidad):
                calles[nombre][grupo].add(punto)

    indice = {}
    particiones = [{} for _ in range(PARTES)]
    for orden, (nombre, grupos) in enumerate(sorted(calles.items())):
        parte = orden % PARTES
        indice[nombre] = parte
        particiones[parte][nombre] = [
            [*grupo, sorted(puntos)] for grupo, puntos in sorted(grupos.items())
        ]

    DESTINO.mkdir(parents=True, exist_ok=True)
    escribir_json(DESTINO / "indice-2023.json", indice)
    for numero, contenido in enumerate(particiones):
        escribir_json(DESTINO / f"calles-2023-{numero}.json", contenido)
    print(f"Calles indexadas: {len(indice)}. Partes: {PARTES}.")


if __name__ == "__main__":
    generar(sys.argv[1])
