#!/usr/bin/env python3
"""Produit js/data.js et copie les images des questions pour TESTWEB.

Source : le dossier Testwin03_restructure (questions.txt + images/).
    python outils/build_data.py [dossier_source] [dossier_testweb]

Chaque question de data.js : i = image, b = positions (x, y) des boutons A/B/C dans la scene 1280 x 800,
ok = bonne reponse (0 = A, 1 = B, 2 = C), w/h = taille de l'image (pour recouvrir les numeros dessines).
"""
import csv, json, shutil, sys
from pathlib import Path
from PIL import Image

ICI = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ICI.parent / "Testwin03_restructure"
DST = Path(sys.argv[2]) if len(sys.argv) > 2 else ICI

# code, titre, sous-titre, groupe, nombre attendu
TESTS = {
    1: ("AM", "Annexe 3", "Monteur et démonteur", "R408", 100),
    2: ("AV", "Annexe 4", "Vérificateur", "R408", 100),
    3: ("AU", "Annexe 5", "Utilisateur", "R408", 70),
    4: ("AR", "R457", "Échafaudage roulant", "R457", 75),
    5: ("NT", "NT24", "Tour d'étaiement", "NT24", 28),
}
X_BOUTONS = 1100          # BT_A, BT_B, BT_C de FEN_AM1 : x = 1100


def main():
    lignes = list(csv.DictReader((SRC / "questions.txt").open(encoding="utf-8-sig"), delimiter="\t"))
    (DST / "img" / "q").mkdir(parents=True, exist_ok=True)
    tests = []
    for num, (code, titre, sous, groupe, attendu) in TESTS.items():
        qs = sorted((l for l in lignes if int(l["Questionnaire"]) == num), key=lambda l: int(l["Ordre"]))
        if len(qs) != attendu:
            raise SystemExit(f"{titre} : {len(qs)} questions au lieu de {attendu}")
        sortie = []
        for l in qs:
            rep = l["BonneRep"].strip().upper()
            nb = int(l["NbChoix"])
            if rep not in "ABC" or len(rep) != 1 or "ABC".index(rep) >= nb:
                raise SystemExit(f"{code} {l['Ordre']} : bonne reponse '{rep}' incoherente avec {nb} choix")
            ys = [int(l["YA"]), int(l["YB"]), int(l["YC"])][:nb]
            source = SRC / "images" / l["Image"].replace("\\", "/")
            nom = f"q/{code}_{int(l['Ordre']):03d}.jpg"
            shutil.copyfile(source, DST / "img" / nom)
            w, h = Image.open(source).size
            sortie.append({"i": nom, "w": w, "h": h, "b": [[X_BOUTONS, y] for y in ys], "ok": "ABC".index(rep)})
        tests.append({"code": code, "titre": titre, "sous": sous, "groupe": groupe,
                      "accueil": f"accueil_{code}.jpg", "fin": "fin.jpg", "questions": sortie})
    texte = (
        "// Donnees de TESTWEB : genere par outils/build_data.py a partir de Testwin03_restructure (questions.txt).\n"
        "// Chaque question : i = image, w/h = taille de l'image, b = positions (x, y) des boutons A/B/C dans une scene\n"
        "// de 1280 x 800, ok = bonne reponse (0 = A, 1 = B, 2 = C).\n"
        "const TESTS = " + json.dumps(tests, ensure_ascii=False, separators=(",", ":")).replace('{"code"', '\n {"code"').replace(',"questions":[', ',"questions":[\n  ').replace('},{"i"', '},\n  {"i"') + ";\n"
    )
    (DST / "js").mkdir(exist_ok=True)
    (DST / "js" / "data.js").write_text(texte, encoding="utf-8")
    total = sum(len(t["questions"]) for t in tests)
    print(f"{total} questions, {len(tests)} tests -> {DST / 'js' / 'data.js'}")
    tailles = {}
    for t in tests:
        for q in t["questions"]:
            tailles[(q["w"], q["h"])] = tailles.get((q["w"], q["h"]), 0) + 1
    print("tailles d'image :", tailles)


if __name__ == "__main__":
    main()
