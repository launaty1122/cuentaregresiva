"""Descarga la matriz más reciente de cada carrera de la UFLA (SIG público) y junta
las materias que NO están en tu matriz, para cursarlas como optativas.

Uso:
    python herramientas/otras_carreras.py datos/matriz-G022-202301.json datos/otras-carreras.js

Tarda unos minutos: son dos consultas por carrera, con una pausa entre cada una.
"""
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request

sys.path.insert(0, __file__.rsplit("\\", 1)[0].rsplit("/", 1)[0])
from matriz_sig import leer_materias  # noqa: E402

INDICE = "https://sig.ufla.br/modulos/publico/matrizes_curriculares/index.php"


def bajar(url, datos=None):
    cuerpo = urllib.parse.urlencode(datos).encode() if datos else None
    with urllib.request.urlopen(urllib.request.Request(url, data=cuerpo), timeout=60) as r:
        bruto = r.read()
    try:
        return bruto.decode("utf-8")
    except UnicodeDecodeError:
        return bruto.decode("latin-1")


def main():
    propia, salida = sys.argv[1], sys.argv[2]
    mias = {m["cod"] for m in json.load(open(propia, encoding="utf-8"))["materias"]}
    indice = bajar(INDICE)
    cursos = re.findall(r'<option value="(\d+)" title="([^"]+)"', indice)
    print(len(cursos), "carreras")
    otras = {}
    for valor, titulo in cursos:
        nombre = html.unescape(titulo)
        try:
            lista = bajar(INDICE, {"cod_oferta_curso": valor, "enviar": "Consultar"})
            matrices = re.findall(r'cod_matriz_curricular=(\d+)&amp;op=abrir" title="(\d+)', lista)
            if not matrices:
                continue
            cod_matriz, anio = max(matrices, key=lambda x: x[1])
            time.sleep(0.4)
            pagina = bajar(f"{INDICE}?cod_matriz_curricular={cod_matriz}&op=abrir")
            time.sleep(0.4)
        except Exception as e:  # una carrera que falla no frena las demás
            print("  falló", nombre, e)
            continue
        for m in leer_materias(pagina):
            if m["cod"] in mias:
                continue
            o = otras.setdefault(m["cod"], {
                "cod": m["cod"], "nombre": m["nombre"], "creditos": m["creditos"],
                "fuerte": m["fuerte"], "minimo": m["minimo"], "correq": m["correq"],
                "ementa": m["ementa"], "cursos": [],
            })
            o["cursos"].append(f"{nombre} ({anio[:4]}/{anio[4:]}, {m['tipo']})")
        print("  ok", nombre, anio)
    datos = sorted(otras.values(), key=lambda m: m["nombre"])
    with open(salida, "w", encoding="utf-8") as f:
        f.write("/* Materias de otras carreras de la UFLA (SIG público). Generado por herramientas/otras_carreras.py */\n")
        f.write("window.OTRAS=" + json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(len(datos), "materias ->", salida)


if __name__ == "__main__":
    main()
