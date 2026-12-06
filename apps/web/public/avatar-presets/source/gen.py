"""Athenix preset avatars: diverse people + owl mascots, in the Athenix palette.

Every avatar is a 256x256 full-bleed square. The face sits inside the centre
circle, so it works as a circle (chat) or a rounded square (profile page).
"""

import json
import math
import os
import sys

OUT = sys.argv[1] if len(sys.argv) > 1 else "out"

# ---------------------------------------------------------------- palette
NAVY = "#1F2A44"
MIDNIGHT = "#131B2F"
IVORY = "#EDE6D6"
GOLD = "#F2B544"
GOLD_DEEP = "#E0A12E"
INK = "#1B2133"
WHITE = "#FBF8F2"

BG = {
    "navy": NAVY,
    "midnight": MIDNIGHT,
    "slate": "#33467A",
    "sky": "#E7ECFB",
    "mint": "#E3F2EB",
    "goldsoft": "#FBF1DC",
    "gold": GOLD,
    "blush": "#F8E3DA",
    "ivory": IVORY,
}
DARK_BG = {"navy", "midnight", "slate"}

CLOTH = {
    "navy": NAVY,
    "ivory": IVORY,
    "gold": GOLD,
    "sage": "#3F7A62",
    "terracotta": "#C4583F",
    "slate": "#3E5BB3",
    "rose": "#D98C7A",
    "white": WHITE,
}

SKIN = {  # base, shadow, mouth
    "s1": ("#F7D9C4", "#E9BFA3", "#8E3B33"),
    "s2": ("#EFC49F", "#DCA67E", "#86372B"),
    "s3": ("#D9A178", "#C2865D", "#6F2C20"),
    "s4": ("#B57A51", "#9C643F", "#55231A"),
    "s5": ("#8A5737", "#73462A", "#3B1712"),
    "s6": ("#5C3A26", "#4A2D1D", "#2A100C"),
}

HAIR = {
    "black": "#1C1C26",
    "darkbrown": "#3A2A22",
    "brown": "#6A4530",
    "auburn": "#94402A",
    "blonde": "#D8B26A",
    "grey": "#C3C6CE",
    "gold": GOLD,
}


def shade(hex_color, f):
    """f < 0 darkens, f > 0 lightens (0..1)."""
    h = hex_color.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    if f < 0:
        r, g, b = (int(c * (1 + f)) for c in (r, g, b))
    else:
        r, g, b = (int(c + (255 - c) * f) for c in (r, g, b))
    return f"#{r:02X}{g:02X}{b:02X}"


def P(d, fill, extra=""):
    return f'<path d="{d}" fill="{fill}"{extra}/>'


def S(d, stroke, w, extra=""):
    return (f'<path d="{d}" fill="none" stroke="{stroke}" stroke-width="{w}" '
            f'stroke-linecap="round" stroke-linejoin="round"{extra}/>')


def C(cx, cy, r, fill, extra=""):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"{extra}/>'


def E(cx, cy, rx, ry, fill, extra=""):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}"{extra}/>'


# ---------------------------------------------------------------- moon
def crescent(cx, cy, r, color):
    """Athenix crescent: a circle with an offset bite, as in the logo mark."""
    x2, y2, r2 = cx + r * 0.5, cy - r * 0.364, r * 0.818
    d = math.hypot(x2 - cx, y2 - cy)
    a = (r * r - r2 * r2 + d * d) / (2 * d)
    h = math.sqrt(max(r * r - a * a, 0))
    xm, ym = cx + a * (x2 - cx) / d, cy + a * (y2 - cy) / d
    px, py = xm + h * (y2 - cy) / d, ym - h * (x2 - cx) / d
    qx, qy = xm - h * (y2 - cy) / d, ym + h * (x2 - cx) / d
    return (f'<path d="M{px:.2f},{py:.2f} A{r},{r} 0 1 0 {qx:.2f},{qy:.2f} '
            f'A{r2:.2f},{r2:.2f} 0 0 1 {px:.2f},{py:.2f} Z" fill="{color}"/>')


MOON_POS = {"right": (196, 62, 13), "left": (60, 64, 12)}


def background(spec):
    key = spec["bg"]
    out = [f'<rect width="256" height="256" fill="{BG[key]}"/>']
    moon = spec.get("moon", "right")
    if moon:
        x, y, r = MOON_POS[moon] if isinstance(moon, str) else moon
        if key == "gold":
            col = NAVY
        elif key in DARK_BG:
            col = GOLD
        else:
            col = GOLD_DEEP
        out.append(crescent(x, y, r, col))
        if key in DARK_BG:  # two quiet stars beside the moon
            sx = -1 if x > 128 else 1
            out.append(C(x + sx * 26, y - 14, 1.8, IVORY, ' opacity="0.55"'))
            out.append(C(x + sx * 12, y + 24, 1.3, IVORY, ' opacity="0.4"'))
    return "".join(out)


# ---------------------------------------------------------------- body
def neck(skin):
    base, sh, _ = SKIN[skin]
    return (P("M113,128 L143,128 L143,182 L162,198 L128,244 L94,198 L113,182 Z", sh)
            + P("M113,140 Q128,154 143,140 L143,128 L113,128 Z", shade(sh, -0.08)))


NECKLINE = {
    "crew": "Q128,204 150,186",
    "v": "L128,216 L150,186",
    "high": "Q128,196 150,186",
}


def body_path(neckline="crew"):
    return ("M36,272 L36,244 C36,212 66,192 106,186 " + NECKLINE[neckline]
            + " C190,192 220,212 220,244 L220,272 Z")


def clothing(spec):
    kind = spec["cloth"]
    col = CLOTH[spec["cloth_color"]]
    dark = shade(col, -0.18)
    acc = CLOTH.get(spec.get("cloth_accent", "ivory"), IVORY)
    out = []
    if kind == "tee":
        out.append(P(body_path("crew"), col))
        out.append(S("M107,187 Q128,205 149,187", dark, 4))
    elif kind == "vneck":
        out.append(P(body_path("v"), col))
        out.append(S("M107,187 L128,215 L149,187", dark, 3.5))
    elif kind == "collar":
        out.append(P(body_path("crew"), col))
        out.append(S("M128,204 L128,272", dark, 2.5))
        out.append(C(128, 222, 2.2, dark) + C(128, 242, 2.2, dark))
        out.append(P("M104,184 L128,204 L112,216 L98,192 Z", acc))
        out.append(P("M152,184 L128,204 L144,216 L158,192 Z", acc))
    elif kind == "blazer":
        out.append(P(body_path("v"), col))
        out.append(P("M108,187 L128,232 L148,187 Q128,200 108,187 Z", WHITE))
        out.append(S("M114,190 L128,206 L142,190", shade(WHITE, -0.12), 3))
        out.append(P("M106,186 L92,200 L104,212 L96,224 L128,272 L118,272 L100,226 Z",
                     dark))
        out.append(P("M150,186 L164,200 L152,212 L160,224 L128,272 L138,272 L156,226 Z",
                     dark))
    elif kind == "cardigan":
        out.append(P(body_path("crew"), col))
        out.append(P("M108,187 Q128,206 148,187 L140,272 L116,272 Z", acc))
        out.append(S("M108,187 Q128,206 148,187", shade(acc, -0.15), 3.5))
        out.append(S("M108,188 L118,272", dark, 3) + S("M148,188 L138,272", dark, 3))
        out.append(C(119, 222, 2.2, dark) + C(121, 242, 2.2, dark))
    elif kind == "hoodie":
        out.append(P(body_path("crew"), col))
        out.append(S("M100,186 Q128,214 156,186", dark, 9))
        out.append(S("M118,204 L116,238", acc, 3) + S("M138,204 L140,238", acc, 3))
        out.append(C(116, 240, 3, GOLD) + C(140, 240, 3, GOLD))
    elif kind == "turtleneck":
        out.append(P(body_path("high"), col))
        out.append(P("M112,150 L144,150 L146,192 Q128,200 110,192 Z", col))
        for y in (160, 170, 180):
            out.append(S(f"M114,{y} L142,{y}", dark, 1.8, ' opacity="0.6"'))
    elif kind == "baju":  # Baju Melayu / kurta: mandarin collar + buttons
        out.append(P(body_path("high"), col))
        out.append(P("M108,178 Q128,190 148,178 L150,194 Q128,206 106,194 Z", dark))
        out.append(S("M128,200 L128,272", dark, 2.5))
        for y in (212, 228, 244):
            out.append(C(128, y, 2.8, GOLD))
    elif kind == "gown":  # graduation gown with gold stole
        out.append(P(body_path("v"), col))
        out.append(P("M108,187 L128,224 L148,187 Q128,198 108,187 Z", WHITE))
        out.append(P("M104,186 L94,190 L108,272 L124,272 L126,228 Z", GOLD))
        out.append(P("M152,186 L162,190 L148,272 L132,272 L130,228 Z", GOLD))
    elif kind == "drape":  # covered by a hijab: only the shoulders show
        out.append(P(body_path("crew"), col))
    return '<g transform="translate(0,-8)">' + "".join(out) + "</g>"


# ---------------------------------------------------------------- head
HEAD = "M86,104 C86,74 104,54 128,54 C152,54 170,74 170,104 L170,112 C170,138 152,152 128,152 C104,152 86,138 86,112 Z"


def ears(skin):
    base, sh, _ = SKIN[skin]
    out = []
    for x in (86, 170):
        out.append(E(x, 114, 8.5, 11.5, base))
        out.append(E(x + (-1.5 if x < 128 else 1.5), 114, 4, 6.5, sh))
    return "".join(out)


def head(skin):
    base, sh, _ = SKIN[skin]
    return P(HEAD, base)


FACE = dict(cx=128, eye_y=111, eye_dx=17, brow_y=97, nose_y=121, mouth_y=131,
            cheek_y=126, cheek_dx=27)
FACE_HIJAB = dict(cx=128, eye_y=110, eye_dx=15, brow_y=97, nose_y=120, mouth_y=130,
                  cheek_y=124, cheek_dx=22)


def features(spec, f):
    base, sh, mouth = SKIN[spec["skin"]]
    cx = f["cx"]
    out = []
    brow = spec.get("brow_color") or shade(HAIR.get(spec.get("hair_color", "black"),
                                                    HAIR["black"]), -0.25)
    # cheeks
    if spec.get("cheeks", True):
        for s in (-1, 1):
            out.append(E(cx + s * f["cheek_dx"], f["cheek_y"], 7.5, 4.5, "#F08A7A",
                         ' opacity="0.28"'))
    if "freckles" in spec.get("extras", []):
        for s in (-1, 1):
            for dx, dy in ((-5, -2), (1, 1), (5, -3), (-1, 4)):
                out.append(C(cx + s * f["cheek_dx"] + dx, f["cheek_y"] - 3 + dy, 1.2,
                             shade(sh, -0.2), ' opacity="0.7"'))
    # eyes
    eyes = spec.get("eyes", "open")
    for s in (-1, 1):
        x, y = cx + s * f["eye_dx"], f["eye_y"]
        if eyes == "happy":
            out.append(S(f"M{x - 5.5},{y + 1.5} Q{x},{y - 5} {x + 5.5},{y + 1.5}", INK, 3.4))
        else:
            out.append(E(x, y, 4.4, 5.4, INK))
            out.append(C(x + 1.5, y - 1.9, 1.5, "#FFFFFF"))
            if eyes == "lashes":
                ox = x + s * 4.2
                out.append(S(f"M{ox},{y - 2.5} L{ox + s * 3.5},{y - 5}", INK, 2.2))
    # brows
    by = f["brow_y"]
    for s in (-1, 1):
        x = cx + s * f["eye_dx"]
        out.append(S(f"M{x - s * 7},{by + 1.5} Q{x},{by - 2.5} {x + s * 7},{by + 0.5}",
                     brow, 3.4))
    # nose
    ny = f["nose_y"]
    out.append(S(f"M{cx - 2},{ny - 6} Q{cx - 5},{ny + 2} {cx + 1},{ny + 2}",
                 shade(sh, -0.1), 2.6))
    if "bindi" in spec.get("extras", []):
        out.append(C(cx, by - 5, 2.6, "#C4352B"))
    # mouth
    my = f["mouth_y"]
    m = spec.get("mouth", "grin")
    if m == "grin":
        out.append(P(f"M{cx - 10},{my} Q{cx},{my + 2.5} {cx + 10},{my} "
                     f"Q{cx + 9},{my + 11} {cx},{my + 11} Q{cx - 9},{my + 11} {cx - 10},{my} Z",
                     mouth))
        out.append(P(f"M{cx - 5},{my + 8.6} Q{cx},{my + 5.5} {cx + 5},{my + 8.6} "
                     f"Q{cx},{my + 11} {cx - 5},{my + 8.6} Z", "#E27D70"))
    else:
        w = 9 if m == "smile" else 6.5
        out.append(S(f"M{cx - w},{my + 1} Q{cx},{my + 8} {cx + w},{my + 1}", mouth, 3.2))
    return "".join(out)


# ---------------------------------------------------------------- facial hair
def beard(spec, kind):
    col = HAIR[spec.get("beard_color", spec.get("hair_color", "black"))]
    if kind == "full":
        return (P("M84,104 L86,114 C86,146 104,168 128,168 C152,168 170,146 170,114 L172,104 "
                  "C166,122 160,130 150,130 C142,124 114,124 106,130 C96,130 90,122 84,104 Z",
                  col)
                + P("M110,128 Q128,119 146,128 Q140,133 128,130 Q116,133 110,128 Z", col))
    if kind == "short":
        return (P("M86,110 L86,116 C86,142 104,158 128,158 C152,158 170,142 170,116 L170,110 "
                  "C166,126 158,134 148,136 C140,130 116,130 108,136 C98,134 90,126 86,110 Z",
                  col, ' opacity="0.92"')
                + P("M111,128 Q128,121 145,128 Q140,132 128,130 Q116,132 111,128 Z", col))
    if kind == "stubble":
        return P("M88,114 C88,140 106,152 128,152 C150,152 168,140 168,114 "
                 "C160,130 150,136 128,136 C106,136 96,130 88,114 Z",
                 shade(col, -0.25), ' opacity="0.3"')
    if kind == "moustache":
        return P("M111,128 Q128,120 145,128 Q140,133 128,130 Q116,133 111,128 Z", col)
    return ""


# ---------------------------------------------------------------- hair
def hair(spec):
    """Returns (behind_head, front_of_head). behind_head is drawn after the body."""
    st = spec.get("hair")
    hc = HAIR.get(spec.get("hair_color", "black"), HAIR["black"])
    hd = shade(hc, -0.22) if spec.get("hair_color") != "grey" else shade(hc, -0.15)
    hl = shade(hc, 0.18)
    back, front = [], []

    if st == "short":
        front.append(P("M83,108 C78,62 100,40 130,40 C160,40 180,60 173,108 "
                       "C171,96 168,86 162,78 C146,84 120,82 100,72 C96,84 90,96 83,108 Z", hc))
    elif st == "sidepart":
        front.append(P("M83,110 C74,62 98,36 132,36 C166,36 184,60 173,110 "
                       "C172,92 168,80 160,72 C134,76 112,68 102,56 C100,74 92,94 83,110 Z", hc))
        front.append(S("M104,58 C118,64 138,64 158,58", hl, 2.5, ' opacity="0.5"'))
    elif st == "buzz":
        front.append(P("M86,100 C86,68 104,50 128,50 C152,50 170,68 170,100 "
                       "C167,86 160,76 150,72 C136,67 120,67 106,72 C96,76 89,86 86,100 Z",
                       hc, ' opacity="0.9"'))
    elif st == "curlytop":
        front.append(P("M86,104 C86,80 96,66 110,62 L146,62 C160,66 170,80 170,104 "
                       "C166,92 160,84 150,80 C136,77 120,77 106,80 C96,84 90,92 86,104 Z", hc,
                       ' opacity="0.85"'))
        for x, y, r in ((96, 72, 12), (106, 58, 13), (121, 50, 13), (137, 50, 13),
                        (151, 57, 13), (161, 71, 12), (128, 64, 14), (112, 70, 10),
                        (145, 70, 10)):
            front.append(C(x, y, r, hc))
    elif st == "afro":
        for i in range(18):
            a = 2 * math.pi * i / 18
            if math.sin(a) > 0.45:
                continue
            back.append(C(round(128 + 56 * math.cos(a), 1), round(94 + 54 * math.sin(a), 1),
                          14, hc))
        back.append(C(128, 90, 56, hc))
        front.append(P("M84,106 C82,64 102,46 128,46 C154,46 174,64 172,106 "
                       "C167,90 160,80 150,76 C136,72 120,72 106,76 C96,80 89,90 84,106 Z", hc))
    elif st == "long":
        back.append(P("M76,100 C76,56 100,38 128,38 C156,38 180,56 180,100 L183,204 "
                      "Q183,214 173,214 L154,214 Q147,214 147,204 L147,150 L109,150 L109,204 "
                      "Q109,214 102,214 L83,214 Q73,214 73,204 Z", hc))
        front.append(P("M80,152 C72,108 78,44 128,44 C178,44 184,108 176,152 L168,152 "
                       "C168,110 160,78 128,64 C96,78 88,110 88,152 Z", hc))
        front.append(S("M128,46 L128,62", hd, 2.2))
    elif st == "longside":
        back.append(P("M76,100 C76,56 100,38 128,38 C156,38 180,56 180,100 L183,206 "
                      "Q183,216 173,216 L154,216 Q147,216 147,206 L147,150 L109,150 L109,206 "
                      "Q109,216 102,216 L83,216 Q73,216 73,206 Z", hc))
        front.append(P("M80,150 C72,104 80,42 132,42 C176,42 184,96 176,150 L168,150 "
                       "C168,112 164,92 158,84 C134,88 110,80 100,66 C94,80 88,104 88,150 Z",
                       hc))
        front.append(S("M100,66 C116,78 138,84 158,84", hl, 2.2, ' opacity="0.45"'))
    elif st == "bob":
        back.append(P("M74,104 C74,56 100,40 128,40 C156,40 182,56 182,104 L184,152 "
                      "Q184,162 174,162 L82,162 Q72,162 72,152 Z", hc))
        front.append(P("M79,154 C73,110 76,48 128,48 C180,48 183,110 177,154 L168,154 "
                       "C168,122 166,100 164,90 C140,93 116,93 92,90 C90,100 88,122 88,154 Z",
                       hc))
    elif st == "ponytail":
        back.append(P("M156,62 C198,66 204,120 192,164 C186,182 170,184 168,172 "
                      "C182,140 180,104 160,92 Z", hc))
        back.append(P("M154,66 L166,60 L170,74 L158,80 Z", GOLD))
        back.append(E(128, 92, 46, 44, hc))
        front.append(P("M84,106 C80,62 102,44 128,44 C154,44 176,62 172,106 "
                       "C168,86 156,72 128,68 C100,72 88,86 84,106 Z", hc))
        front.append(S("M100,64 C112,58 140,56 156,64", hl, 2.2, ' opacity="0.45"'))
    elif st == "bun":
        back.append(C(128, 38, 19, hc))
        back.append(S("M112,52 Q128,58 144,52", GOLD, 4))
        back.append(E(128, 92, 46, 44, hc))
        front.append(P("M84,106 C80,62 102,46 128,46 C154,46 176,62 172,106 "
                       "C168,86 156,72 128,70 C100,72 88,86 84,106 Z", hc))
    elif st == "manbun":
        back.append(C(128, 42, 14, hc))
        back.append(E(128, 92, 45, 43, hc))
        front.append(P("M84,104 C80,62 102,46 128,46 C154,46 176,62 172,104 "
                       "C168,86 154,74 128,72 C102,74 88,86 84,104 Z", hc))
        front.append(S("M104,62 C118,56 138,56 152,62", hl, 2.2, ' opacity="0.45"'))
    elif st == "quiff":
        front.append(P("M84,106 C80,74 88,52 104,44 C112,34 134,30 150,36 C168,42 178,62 174,84 "
                       "C174,92 173,100 172,106 C170,94 166,86 160,80 C146,80 128,76 112,68 "
                       "C104,80 92,90 84,106 Z", hc))
        front.append(S("M106,50 C120,40 142,38 158,46", hl, 2.4, ' opacity="0.5"'))
        front.append(S("M112,68 C128,76 146,80 160,80", hd, 2, ' opacity="0.35"'))
    elif st == "pixie":
        front.append(P("M84,106 C78,60 102,40 132,40 C162,40 180,62 172,106 "
                       "C170,92 166,84 160,80 C148,86 128,80 116,70 C108,86 96,92 84,106 Z",
                       hc))
        front.append(P("M116,70 C112,84 104,92 96,96 C102,84 106,76 108,66 Z", hc))
    elif st == "braids":
        back.append(P("M74,100 C74,54 100,36 128,36 C156,36 182,54 182,100 L186,214 "
                      "Q186,222 176,222 L152,222 Q146,222 146,212 L146,150 L110,150 L110,212 "
                      "Q110,222 104,222 L80,222 Q70,222 70,214 Z", hc))
        for x in (78, 87, 96, 105, 151, 160, 169, 178):
            back.append(S(f"M{x},150 L{x},218", hd, 2.2))
        for x in (87, 169):
            back.append(f'<rect x="{x - 4.5}" y="196" width="9" height="6" rx="2" fill="{GOLD}"/>')
        front.append(P("M80,150 C72,106 78,44 128,44 C178,44 184,106 176,150 L168,150 "
                       "C168,108 160,76 128,64 C96,76 88,108 88,150 Z", hc))
        for x in (84, 172):
            front.append(S(f"M{x},96 L{x},150", hd, 2))
        front.append(S("M128,46 L128,62", hd, 2.2))
    elif st == "wavy":
        back.append(P("M76,100 C74,54 100,38 128,38 C156,38 182,54 180,100 "
                      "C188,126 176,146 186,170 C194,190 180,212 166,212 L154,212 "
                      "Q147,212 147,202 L147,150 L109,150 L109,202 Q109,212 102,212 L90,212 "
                      "C76,212 62,190 70,170 C80,146 68,126 76,100 Z", hc))
        front.append(P("M80,150 C70,104 80,42 134,42 C178,42 186,98 176,150 "
                       "C170,132 172,112 166,96 C152,90 132,84 116,70 C110,84 98,92 90,100 "
                       "C88,118 92,134 80,150 Z", hc))
        front.append(S("M116,70 C130,84 150,90 166,96", hl, 2.2, ' opacity="0.45"'))
    elif st == "wavymed":
        back.append(P("M78,100 C76,56 100,40 128,40 C156,40 180,56 178,100 "
                      "C184,118 178,136 172,146 L84,146 C78,136 72,118 78,100 Z", hc))
        front.append(P("M82,128 C74,90 84,44 132,42 C176,42 184,84 174,128 "
                       "C170,110 170,96 164,88 C148,86 128,78 116,64 C110,80 96,88 90,96 "
                       "C88,108 88,118 82,128 Z", hc))
        front.append(S("M116,64 C128,78 146,84 164,88", hl, 2.2, ' opacity="0.5"'))
    elif st == "curlylong":
        pts = [(80, 74), (98, 54), (120, 44), (142, 46), (162, 58), (178, 78),
               (184, 104), (186, 130), (184, 156), (178, 182), (164, 198), (150, 198),
               (78, 104), (72, 130), (72, 156), (78, 182), (92, 198), (106, 198)]
        for x, y in pts:
            back.append(C(x, y, 17, hc))
        back.append(P("M76,90 C80,56 104,40 128,40 C152,40 176,56 180,90 L184,190 "
                      "L148,196 L148,150 L108,150 L108,196 L72,190 Z", hc))
        for x, y, r in ((92, 78, 13), (106, 64, 13), (122, 58, 12), (138, 58, 12),
                        (152, 64, 13), (165, 78, 13)):
            front.append(C(x, y, r, hc))
        front.append(P("M80,140 C76,110 78,90 86,80 L94,96 C90,110 90,124 90,140 Z", hc))
        front.append(P("M176,140 C180,110 178,90 170,80 L162,96 C166,110 166,124 166,140 Z",
                       hc))
    elif st == "shortcurly":
        for x, y, r in ((88, 92, 13), (94, 72, 14), (110, 56, 14), (128, 50, 14),
                        (146, 56, 14), (162, 72, 14), (168, 92, 13), (86, 112, 10),
                        (170, 112, 10)):
            back.append(C(x, y, r, hc))
        front.append(P("M84,104 C82,66 102,50 128,50 C154,50 174,66 172,104 "
                       "C166,88 156,78 140,76 C124,80 110,80 98,78 C92,84 88,94 84,104 Z", hc))
        for x, y, r in ((100, 70, 11), (116, 62, 11), (132, 60, 11), (148, 64, 11),
                        (160, 76, 10)):
            front.append(C(x, y, r, hc))
    elif st == "locs":
        back.append(E(128, 90, 48, 48, hc))
        for x0, x1, y1 in ((80, 72, 206), (90, 86, 214), (100, 100, 210),
                           (176, 184, 206), (166, 170, 214), (156, 156, 210)):
            back.append(S(f"M{x0},110 Q{(x0 + x1) / 2 - (4 if x0 < 128 else -4)},160 {x1},{y1}",
                          hc, 11))
        front.append(P("M84,106 C80,62 102,44 128,44 C154,44 176,62 172,106 "
                       "C168,86 156,72 128,68 C100,72 88,86 84,106 Z", hc))
        for x in (104, 118, 132, 146):
            front.append(S(f"M{x},50 Q{x + 2},60 {x - 2},70", hd, 2, ' opacity="0.7"'))
        front.append(P("M112,48 L144,48 L146,56 L110,56 Z", GOLD))
    elif st == "sides":  # short hair at the sides only (under a cap)
        front.append(P("M84,110 C82,92 84,80 90,74 L100,74 C94,84 92,96 92,110 Z", hc))
        front.append(P("M172,110 C174,92 172,80 166,74 L156,74 C162,84 164,96 164,110 Z", hc))
    elif st == "bald":
        front.append(E(112, 70, 12, 6, "#FFFFFF", ' opacity="0.18" transform="rotate(-20 112 70)"'))
    return "".join(back), "".join(front)


# ---------------------------------------------------------------- headwear
def headwear(spec):
    kind = spec.get("headwear")
    col = CLOTH.get(spec.get("headwear_color", "navy"), spec.get("headwear_color", NAVY))
    dark = shade(col, -0.2)
    if kind == "turban":
        return (P("M80,98 C76,58 98,30 128,28 C158,30 180,58 176,98 "
                  "C162,90 146,86 128,94 C110,86 94,90 80,98 Z", col)
                + S("M84,80 C100,58 128,48 168,62", dark, 3)
                + S("M82,92 C104,70 136,60 174,78", dark, 3)
                + S("M94,50 C110,44 140,40 160,48", dark, 3)
                + P("M128,94 L120,86 L128,64 L136,86 Z", dark, ' opacity="0.5"'))
    if kind == "songkok":
        return (P("M86,90 L90,46 Q128,36 166,46 L170,90 Q128,80 86,90 Z", "#17171F")
                + S("M92,52 Q128,44 164,52", "#3A3A48", 2.5)
                + S("M88,84 Q128,74 168,84", "#2B2B36", 2))
    if kind == "beanie":
        return (P("M82,92 C80,52 104,34 128,34 C152,34 176,52 174,92 Z", col)
                + f'<rect x="78" y="78" width="100" height="20" rx="9" fill="{dark}"/>'
                + "".join(S(f"M{x},82 L{x},94", shade(dark, -0.15), 2.2)
                          for x in range(88, 172, 10))
                + C(128, 30, 10, IVORY))
    if kind == "gradcap":
        return (P("M92,64 L92,82 Q128,94 164,82 L164,64 Z", shade(NAVY, -0.25))
                + P("M128,30 L198,52 L128,74 L58,52 Z", NAVY)
                + P("M128,30 L198,52 L128,58 L58,52 Z", shade(NAVY, 0.1))
                + C(128, 52, 3.5, GOLD)
                + S("M128,52 L184,60 L186,92", GOLD, 2.6)
                + P("M181,90 L191,90 L193,108 L179,108 Z", GOLD))
    if kind == "headphones":
        return (S("M76,116 C72,44 184,44 180,116", col, 7)
                + f'<rect x="68" y="98" width="20" height="36" rx="9" fill="{col}"/>'
                + f'<rect x="168" y="98" width="20" height="36" rx="9" fill="{col}"/>'
                + f'<rect x="72" y="106" width="6" height="20" rx="3" fill="{GOLD}"/>'
                + f'<rect x="178" y="106" width="6" height="20" rx="3" fill="{GOLD}"/>')
    return ""


def hijab_layers(spec):
    """Back drape (after body) and the face frame (after face)."""
    col = CLOTH.get(spec["hijab_color"], spec["hijab_color"])
    dark = shade(col, -0.16)
    inner = CLOTH.get(spec.get("hijab_inner", "ivory"), IVORY)
    drape = (P("M128,38 C162,38 186,62 186,100 L186,140 C186,166 198,184 216,204 "
               "C198,228 162,240 128,240 C94,240 58,228 40,204 C58,184 70,166 70,140 "
               "L70,100 C70,62 94,38 128,38 Z", col)
             + S("M96,160 C104,190 124,206 152,214", dark, 3)
             + S("M160,150 C166,176 176,192 196,204", dark, 3, ' opacity="0.7"'))
    face_shape = ("M96,104 C96,80 110,66 128,66 C146,66 160,80 160,104 L160,112 "
                  "C160,136 146,150 128,150 C110,150 96,136 96,112 Z")
    frame = (P("M98,92 C102,74 114,64 128,64 C142,64 154,74 158,92 "
               "C150,80 140,74 128,74 C116,74 106,80 98,92 Z", inner)
             + S(face_shape, dark, 3.5))
    pin = C(158, 146, 4, GOLD) if spec.get("hijab_pin", True) else ""
    return drape, face_shape, frame + pin


def owl_hood(spec):
    """The Athenix owl outline as a hoodie hood: ear tufts and a shield shape."""
    col = CLOTH[spec.get("hood_color", "navy")]
    line = IVORY if col in (NAVY, MIDNIGHT) else NAVY
    s, ox, oy = 2.286, 64, 30

    def m(x, y):
        return f"{ox + (x - 32) * s:.1f},{oy + (y - 40) * s:.1f}"

    d = (f"M{m(32, 40)} L{m(45, 49)} Q{m(60, 44)} {m(75, 49)} L{m(88, 40)} "
         f"L{m(86, 68)} Q{m(84, 100)} {m(60, 108)} Q{m(36, 100)} {m(34, 68)} Z")
    back = (P(d, col, f' stroke="{col}" stroke-width="6" stroke-linejoin="round"')
            + S(d, line, 4.5, ' opacity="0.9"')
            + E(128, 112, 50, 58, shade(col, -0.3)))
    front = ""
    return back, front


# ---------------------------------------------------------------- glasses etc.
def accessories(spec, f):
    out = []
    cx, ey, dx = f["cx"], f["eye_y"], f["eye_dx"]
    for ex in spec.get("extras", []):
        name, _, arg = ex.partition(":")
        col = {"gold": GOLD, "ivory": IVORY, "navy": NAVY, "ink": INK}.get(arg, GOLD)
        if name == "glasses_round":
            for s in (-1, 1):
                out.append(C(cx + s * dx, ey, 12.5, "#FFFFFF",
                             f' fill-opacity="0.14" stroke="{col}" stroke-width="3.6"'))
            out.append(S(f"M{cx - dx + 12.5},{ey - 2} Q{cx},{ey - 7} {cx + dx - 12.5},{ey - 2}",
                         col, 3.2))
            out.append(S(f"M{cx - dx - 12.5},{ey - 2} L86,{ey - 4}", col, 3))
            out.append(S(f"M{cx + dx + 12.5},{ey - 2} L170,{ey - 4}", col, 3))
        elif name == "glasses_square":
            for s in (-1, 1):
                x = cx + s * dx
                out.append(f'<rect x="{x - 13}" y="{ey - 10}" width="26" height="20" rx="6" '
                           f'fill="#FFFFFF" fill-opacity="0.14" stroke="{col}" stroke-width="3.6"/>')
            out.append(S(f"M{cx - dx + 13},{ey - 3} Q{cx},{ey - 7} {cx + dx - 13},{ey - 3}",
                         col, 3.2))
            out.append(S(f"M{cx - dx - 13},{ey - 4} L86,{ey - 5}", col, 3))
            out.append(S(f"M{cx + dx + 13},{ey - 4} L170,{ey - 5}", col, 3))
        elif name == "earrings_hoop":
            out.append(C(85, 131, 6, "none", f' stroke="{GOLD}" stroke-width="2.8"'))
            out.append(C(171, 131, 6, "none", f' stroke="{GOLD}" stroke-width="2.8"'))
        elif name == "earrings_stud":
            out.append(C(85, 124, 3.4, GOLD) + C(171, 124, 3.4, GOLD))
        elif name == "hearing_aid":
            out.append(P("M174,100 C184,100 186,116 178,126 L174,122 C180,114 178,106 172,106 Z",
                         col))
    return "".join(out)


# ---------------------------------------------------------------- composition
def person(spec):
    pid = spec["id"]
    layers = [background(spec)]
    hood_back = hood_front = ""
    if spec.get("headwear") == "owlhood":
        hood_back, hood_front = owl_hood(spec)
        layers.append(hood_back)

    hijab = "hijab_color" in spec
    hb, hf = hair(spec) if not hijab else ("", "")

    if not hijab:
        layers.append(neck(spec["skin"]))
    layers.append(clothing(spec))
    if hijab:
        drape, face_shape, frame = hijab_layers(spec)
        layers.append(drape)
        layers.append(P(face_shape, SKIN[spec["skin"]][0]))
        layers.append(features(spec, FACE_HIJAB))
        layers.append(frame)
        layers.append(accessories(spec, FACE_HIJAB))
    else:
        layers.append(hb)
        layers.append(ears(spec["skin"]))
        layers.append(head(spec["skin"]))
        layers.append(P("M96,144 Q128,162 160,144 Q150,152 128,154 Q106,152 96,144 Z",
                        SKIN[spec["skin"]][1], ' opacity="0"'))
        for b in spec.get("beard", []):
            layers.append(beard(spec, b))
        layers.append(features(spec, FACE))
        layers.append(hf)
        layers.append(hood_front)
        layers.append(headwear(spec) if spec.get("headwear") not in (None, "owlhood") else "")
        layers.append(accessories(spec, FACE))

    body = "".join(layers)
    return svg_doc(pid, spec["label"], body)


def svg_doc(pid, label, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" '
            f'height="256" role="img" aria-label="{label}"><title>{label}</title>{body}</svg>')


# ---------------------------------------------------------------- owls
def owl(spec):
    """The Athenix owl mark, centred for an avatar, with small variations."""
    bgk = spec["bg"]
    line = {"ivory": IVORY, "navy": NAVY, "gold": GOLD}[spec.get("line", "ivory")]
    eye = GOLD if spec.get("eye") is None else spec["eye"]
    accent = GOLD if bgk in DARK_BG else (NAVY if bgk == "gold" else GOLD_DEEP)
    s, cx0, cy0 = 1.72, 60, 74
    tx, ty = 128, 136

    def m(x, y):
        return f"{tx + (x - cx0) * s:.1f},{ty + (y - cy0) * s:.1f}"

    def mx(x):
        return tx + (x - cx0) * s

    def my(y):
        return ty + (y - cy0) * s

    w = 4.5 * s
    out = [f'<rect width="256" height="256" fill="{BG[bgk]}"/>']
    moon_col = accent
    if spec.get("moon", True):
        out.append(crescent(190, 58, 15, moon_col))
        if bgk in DARK_BG:
            out.append(C(164, 40, 1.8, IVORY, ' opacity="0.55"'))
            out.append(C(214, 92, 1.3, IVORY, ' opacity="0.4"'))
    body = (f"M{m(32, 40)} L{m(45, 49)} Q{m(60, 44)} {m(75, 49)} L{m(88, 40)} "
            f"L{m(86, 68)} Q{m(84, 100)} {m(60, 108)} Q{m(36, 100)} {m(34, 68)} Z")
    if spec.get("fill"):
        out.append(P(body, spec["fill"]))
    out.append(S(body, line, w))
    for ex in (48.5, 71.5):
        out.append(C(f"{mx(ex):.1f}", f"{my(68):.1f}", f"{10 * s:.1f}",
                     spec.get("eye_bg", "none"), f' stroke="{line}" stroke-width="{w}"'))
        out.append(C(f"{mx(ex):.1f}", f"{my(68):.1f}", f"{4 * s:.1f}", eye))
    out.append(P(f"M{m(56.5, 81)} L{m(63.5, 81)} L{m(60, 87)} Z", line))

    extra = spec.get("extra")
    if extra == "gradcap":
        out.append(P(f"M{m(47, 46)} L{m(47, 38)} Q{m(60, 34)} {m(73, 38)} L{m(73, 46)} "
                     f"Q{m(60, 42)} {m(47, 46)} Z", "#BFB59F" if line == IVORY else shade(NAVY, -0.25)))
        out.append(P(f"M{m(60, 22)} L{m(84, 30)} L{m(60, 38)} L{m(36, 30)} Z",
                     IVORY if line == IVORY else NAVY))
        out.append(C(f"{mx(60):.1f}", f"{my(30):.1f}", "3.4", GOLD))
        out.append(S(f"M{m(60, 30)} L{m(80, 33)} L{m(81, 46)}", GOLD, 2.6))
        out.append(P(f"M{mx(81) - 5:.1f},{my(46):.1f} L{mx(81) + 5:.1f},{my(46):.1f} "
                     f"L{mx(81) + 6:.1f},{my(53):.1f} L{mx(81) - 6:.1f},{my(53):.1f} Z", GOLD))
    elif extra == "headphones":
        out.append(S(f"M{m(30, 70)} C{m(26, 18)} {m(94, 18)} {m(90, 70)}", accent, 7))
        for x in (29, 91):
            out.append(f'<rect x="{mx(x) - 10:.1f}" y="{my(60):.1f}" width="20" height="36" '
                       f'rx="9" fill="{accent}"/>')
    elif extra == "book":
        bx, by = 128, my(113)
        out.append(P(f"M{bx},{by - 4} C{bx - 22},{by - 14} {bx - 48},{by - 12} {bx - 62},{by - 4} "
                     f"L{bx - 62},{by + 18} C{bx - 48},{by + 10} {bx - 22},{by + 10} {bx},{by + 20} Z",
                     IVORY if line == NAVY else IVORY))
        out.append(P(f"M{bx},{by - 4} C{bx + 22},{by - 14} {bx + 48},{by - 12} {bx + 62},{by - 4} "
                     f"L{bx + 62},{by + 18} C{bx + 48},{by + 10} {bx + 22},{by + 10} {bx},{by + 20} Z",
                     IVORY))
        out.append(S(f"M{bx - 62},{by - 4} C{bx - 48},{by - 12} {bx - 22},{by - 14} {bx},{by - 4} "
                     f"C{bx + 22},{by - 14} {bx + 48},{by - 12} {bx + 62},{by - 4} "
                     f"L{bx + 62},{by + 18} C{bx + 48},{by + 10} {bx + 22},{by + 10} {bx},{by + 20} "
                     f"C{bx - 22},{by + 10} {bx - 48},{by + 10} {bx - 62},{by + 18} Z", NAVY, 3.4))
        out.append(S(f"M{bx},{by - 4} L{bx},{by + 20}", NAVY, 3))
        for k in (0, 1):
            out.append(S(f"M{bx - 50},{by + 2 + k * 7} C{bx - 36},{by - 3 + k * 7} "
                         f"{bx - 20},{by - 3 + k * 7} {bx - 10},{by + 3 + k * 7}", accent, 2.4))
            out.append(S(f"M{bx + 10},{by + 3 + k * 7} C{bx + 20},{by - 3 + k * 7} "
                         f"{bx + 36},{by - 3 + k * 7} {bx + 50},{by + 2 + k * 7}", accent, 2.4))
    elif extra == "scarf":
        sc = CLOTH["terracotta"]
        out.append(P(f"M{m(37, 86)} Q{m(60, 98)} {m(83, 86)} L{m(82, 94)} Q{m(60, 106)} "
                     f"{m(38, 94)} Z", sc))
        out.append(P(f"M{m(68, 96)} L{m(76, 94)} L{m(80, 112)} L{m(70, 113)} Z", shade(sc, -0.12)))

    if extra != "book":
        out.append(S(f"M{m(22, 113)} L{m(98, 113)}", accent, w))
    return svg_doc(spec["id"], spec["label"], "".join(out))


# ---------------------------------------------------------------- the set
PEOPLE = [
    dict(id="01", label="Woman wearing a rose hijab", tags=["woman", "hijab"],
         bg="navy", skin="s2", hijab_color="rose", cloth="drape", cloth_color="ivory",
         eyes="lashes"),
    dict(id="02", label="Man with side-parted black hair and round gold glasses",
         tags=["man", "glasses"], bg="navy", skin="s2", hair="sidepart", hair_color="black",
         cloth="tee", cloth_color="ivory", extras=["glasses_round:gold"], mouth="smile"),
    dict(id="03", label="Woman with long straight black hair in a navy blazer",
         tags=["woman", "long hair"], bg="sky", skin="s3", hair="long", hair_color="black",
         cloth="blazer", cloth_color="navy", extras=["earrings_stud"], eyes="lashes"),
    dict(id="04", label="Man with an afro in a gold hoodie", tags=["man", "afro"],
         bg="blush", skin="s6", hair="afro", hair_color="black", cloth="hoodie",
         cloth_color="gold", cloth_accent="navy", moon=(206, 44, 10)),
    dict(id="05", label="Sikh man with a navy turban and full beard",
         tags=["man", "turban", "beard"], bg="mint", skin="s4", hair=None,
         hair_color="black", headwear="turban", headwear_color="navy", beard=["full"],
         cloth="collar", cloth_color="slate", cloth_accent="white"),
    dict(id="06", label="Woman with a hair bun and gold hoop earrings",
         tags=["woman", "bun", "earrings"], bg="goldsoft", skin="s5", hair="bun",
         hair_color="black", cloth="tee", cloth_color="sage",
         extras=["earrings_hoop"], eyes="lashes"),
    dict(id="07", label="Person in an Athenix owl-ear hoodie", tags=["neutral", "hoodie", "owl"],
         bg="gold", skin="s1", hair="pixie", hair_color="darkbrown", headwear="owlhood",
         hood_color="navy", cloth="hoodie", cloth_color="navy", cloth_accent="ivory",
         moon=(214, 84, 10), eyes="happy"),
    dict(id="08", label="Man with a buzz cut and short beard", tags=["man", "beard"],
         bg="sky", skin="s5", hair="buzz", hair_color="black", beard=["short"],
         cloth="tee", cloth_color="navy", mouth="smile"),
    dict(id="09", label="Woman with long curly hair", tags=["woman", "curly hair"],
         bg="slate", skin="s4", hair="curlylong", hair_color="darkbrown",
         cloth="vneck", cloth_color="ivory", eyes="lashes", moon="left"),
    dict(id="10", label="Woman with a black bob and fringe in a gold cardigan",
         tags=["woman", "bob"], bg="midnight", skin="s2", hair="bob", hair_color="black",
         cloth="cardigan", cloth_color="gold", cloth_accent="ivory", eyes="happy"),
    dict(id="11", label="Man with curly hair and square glasses",
         tags=["man", "curly hair", "glasses"], bg="goldsoft", skin="s6", hair="curlytop",
         hair_color="black", cloth="collar", cloth_color="navy", cloth_accent="ivory",
         extras=["glasses_square:navy"], mouth="smile"),
    dict(id="12", label="Woman with a brown ponytail in a navy hoodie",
         tags=["woman", "ponytail"], bg="mint", skin="s1", hair="ponytail",
         hair_color="brown", cloth="hoodie", cloth_color="navy", cloth_accent="ivory",
         eyes="lashes", moon="left"),
    dict(id="13", label="Older man with a grey beard and round glasses",
         tags=["man", "older", "beard", "glasses"], bg="ivory", skin="s3", hair="bald",
         hair_color="grey", beard=["full"], beard_color="grey", brow_color="#8E929C",
         cloth="blazer", cloth_color="navy", extras=["glasses_round:navy"]),
    dict(id="14", label="Woman with long box braids", tags=["woman", "braids"],
         bg="blush", skin="s6", hair="braids", hair_color="black", cloth="tee",
         cloth_color="sage", extras=["earrings_stud"], eyes="lashes"),
    dict(id="15", label="Woman wearing a navy hijab", tags=["woman", "hijab"],
         bg="sky", skin="s4", hijab_color="navy", hijab_inner="gold", cloth="drape",
         cloth_color="ivory", eyes="happy"),
    dict(id="16", label="Man wearing a songkok and baju Melayu", tags=["man", "songkok"],
         bg="mint", skin="s3", hair="sides", hair_color="black", headwear="songkok",
         beard=["moustache"], cloth="baju", cloth_color="navy", mouth="smile"),
    dict(id="17", label="Woman with long wavy auburn hair and freckles",
         tags=["woman", "long hair", "freckles"], bg="navy", skin="s1", hair="wavy",
         hair_color="auburn", cloth="tee", cloth_color="gold", extras=["freckles"],
         eyes="lashes", moon="left"),
    dict(id="18", label="Man with a man bun and headphones", tags=["man", "headphones"],
         bg="goldsoft", skin="s2", hair="manbun", hair_color="darkbrown",
         headwear="headphones", headwear_color="navy", cloth="tee", cloth_color="navy",
         eyes="happy", moon="left"),
    dict(id="19", label="Older woman with short grey curls and round glasses",
         tags=["woman", "older", "glasses"], bg="slate", skin="s5", hair="shortcurly",
         hair_color="grey", brow_color="#9A9EA8", cloth="cardigan",
         cloth_color="terracotta", cloth_accent="ivory", extras=["glasses_round:gold"],
         mouth="smile"),
    dict(id="20", label="Graduate in a mortarboard cap with a gold tassel",
         tags=["neutral", "graduate"], bg="ivory", skin="s3", hair="sides",
         hair_color="darkbrown", headwear="gradcap", cloth="gown", cloth_color="navy",
         moon=(48, 110, 11), eyes="happy"),
    dict(id="21", label="Woman with side-swept black hair and a bindi",
         tags=["woman", "long hair", "bindi"], bg="navy", skin="s4", hair="longside",
         hair_color="black", cloth="tee", cloth_color="terracotta",
         extras=["bindi", "earrings_stud"], eyes="lashes", moon="left"),
    dict(id="22", label="Man with wavy blond hair and stubble", tags=["man", "stubble"],
         bg="blush", skin="s1", hair="quiff", hair_color="blonde", beard=["stubble"],
         brow_color="#9C7A3E", cloth="tee", cloth_color="navy", mouth="smile"),
    dict(id="23", label="Person in a gold beanie with a hearing aid",
         tags=["neutral", "beanie", "hearing aid"], bg="midnight", skin="s5",
         hair="sides", hair_color="black", headwear="beanie", headwear_color="gold",
         cloth="hoodie", cloth_color="ivory", cloth_accent="navy",
         extras=["hearing_aid:ivory"], moon="left"),
    dict(id="24", label="Man with long locs", tags=["man", "locs"], bg="mint", skin="s6",
         hair="locs", hair_color="black", cloth="tee", cloth_color="slate", mouth="smile"),
]

OWLS = [
    dict(id="25", label="Athenix owl", tags=["owl", "mascot"], bg="navy", line="ivory"),
    dict(id="26", label="Athenix owl on gold", tags=["owl", "mascot"], bg="goldsoft",
         line="navy"),
    dict(id="27", label="Athenix owl in a graduation cap", tags=["owl", "mascot", "graduate"],
         bg="midnight", line="ivory", extra="gradcap"),
    dict(id="28", label="Athenix owl with headphones", tags=["owl", "mascot", "headphones"],
         bg="sky", line="navy", extra="headphones"),
    dict(id="29", label="Athenix owl reading a book", tags=["owl", "mascot", "book"],
         bg="mint", line="navy", extra="book"),
    dict(id="30", label="Athenix owl with a scarf", tags=["owl", "mascot"], bg="gold",
         line="navy", fill=IVORY, eye_bg=WHITE, eye=NAVY, extra="scarf"),
]


def main():
    os.makedirs(os.path.join(OUT, "svg"), exist_ok=True)
    manifest = []
    for spec in PEOPLE + OWLS:
        svg = owl(spec) if spec in OWLS else person(spec)
        name = f"athenix-avatar-{spec['id']}"
        with open(os.path.join(OUT, "svg", name + ".svg"), "w") as fh:
            fh.write(svg)
        manifest.append(dict(id=name, file=f"{name}.svg", alt=spec["label"],
                             tags=spec["tags"],
                             kind="owl" if spec in OWLS else "person"))
    with open(os.path.join(OUT, "manifest.json"), "w") as fh:
        json.dump(manifest, fh, indent=2)
    print(len(manifest), "avatars")


if __name__ == "__main__":
    main()
