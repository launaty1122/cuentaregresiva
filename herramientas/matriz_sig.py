"""Descarga una matriz curricular pública del SIG-UFLA y la guarda como JSON.

Uso:
    python herramientas/matriz_sig.py 336 datos/matriz-G022-202301.json
    python herramientas/matriz_sig.py 336 datos/matriz-G022-202301.js   (la que usa la app)

El número es el cod_matriz_curricular que aparece en el enlace del SIG
(https://sig.ufla.br/modulos/publico/matrizes_curriculares/index.php).
"""
import html
import json
import re
import sys
import urllib.request

URL = "https://sig.ufla.br/modulos/publico/matrizes_curriculares/index.php?cod_matriz_curricular={}&op=abrir"


def limpiar(fragmento):
    texto = re.sub(r"<[^>]+>", " ", fragmento)
    return re.sub(r"\s+", " ", html.unescape(texto)).strip()


def codigos(celda):
    return re.findall(r"[A-Z]{3}\d{3,4}", limpiar(celda))


def numero(texto):
    texto = texto.strip()
    return int(texto) if texto.isdigit() else None


def leer_cargas(pagina):
    cargas = {}
    for nombre, clave in [
        ("Disciplinas Obrigat", "obligatorias"),
        ("Disciplinas Eletivas", "electivas"),
        ("Supervisionado", "estagio"),
        ("Cient", "complementarias"),
        ("Extens", "extension"),
    ]:
        m = re.search(nombre + r"[^<]*</td>\s*<td>(\d+)</td>", pagina)
        if m:
            cargas[clave] = int(m.group(1))
    return cargas


def leer_materias(pagina):
    materias = []
    tablas = re.findall(r"<table[^>]*>\s*<caption>(.*?)</caption>(.*?)</table>", pagina, flags=re.S)
    for titulo, cuerpo in tablas:
        titulo = limpiar(titulo)
        if titulo.startswith("Disciplinas Obrigat"):
            seccion = "obligatoria"
        elif "Eletivas" in titulo:
            seccion = "electiva"
        else:
            continue
        grupo = None
        for fila in re.findall(r"<tr[^>]*>(.*?)</tr>", cuerpo, flags=re.S):
            celdas = re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", fila, flags=re.S)
            textos = [limpiar(c) for c in celdas]
            if len(textos) == 1:
                m = re.match(r"(\d+)\S* m[óo]dulo", textos[0])
                if m:
                    grupo = int(m.group(1))
                elif textos[0].upper().startswith("SUBGRUPO"):
                    grupo = textos[0].upper().replace("SUBGRUPO", "").strip()
                continue
            if len(celdas) < 7 or not re.fullmatch(r"[A-Z]{3}\d{3,4}", textos[0]):
                continue
            ementa = re.search(r"gerar_ementa\.php\?cod_disciplina=(\d+)", celdas[-1])
            materia = {
                "cod": textos[0],
                "nombre": textos[1],
                "creditos": numero(textos[2]) or 0,
                "pct_min": numero(textos[3]),
                "fuerte": codigos(celdas[4]),
                "minimo": codigos(celdas[5]),
                "correq": codigos(celdas[6]),
                "tipo": seccion,
                "ementa": int(ementa.group(1)) if ementa else None,
            }
            materia["modulo" if seccion == "obligatoria" else "subgrupo"] = grupo
            materias.append(materia)
    return materias


def main():
    cod, salida = sys.argv[1], sys.argv[2]
    with urllib.request.urlopen(URL.format(cod), timeout=60) as r:
        bruto = r.read()
    try:
        pagina = bruto.decode("utf-8")
    except UnicodeDecodeError:
        pagina = bruto.decode("latin-1")
    curso = re.search(r"C&oacute;digo:</strong>\s*([^<]+)", pagina)
    nombre = re.search(r"Nome:</strong>\s*([^<]+)", pagina)
    datos = {
        "fuente": URL.format(cod),
        "curso": curso.group(1).strip() if curso else None,
        "matriz": nombre.group(1).strip() if nombre else None,
        "cargas_horarias": leer_cargas(pagina),
        "materias": leer_materias(pagina),
    }
    with open(salida, "w", encoding="utf-8") as f:
        if salida.endswith(".js"):  # versión que la app carga directo con <script>
            f.write("window.MATRIZ=" + json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + ";\n")
        else:
            json.dump(datos, f, ensure_ascii=False, indent=1)
    print(f"{len(datos['materias'])} materias -> {salida}")


if __name__ == "__main__":
    main()
