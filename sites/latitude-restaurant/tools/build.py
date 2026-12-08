# usage: python3 tools/build.py   (run from the site folder after editing content/site-data.json or the gallery list below)
# 1. Copies content/site-data.json into the DEFAULT_DATA block at the top of js/main.js (the site works even from file://).
# 2. Writes the image map (content/images.json + the IMG block in js/main.js) from content/images-manifest.json.
# 3. Pre-renders the crowd-favourite cards, the menu, the specials and the gallery into index.html, so the page has real
#    content before JavaScript runs (search engines, slow phones). main.js re-renders them from live data.
import json, re, html, os

E = lambda s: html.escape(str(s), quote=True)
data = json.load(open("content/site-data.json"))
man = json.load(open("content/images-manifest.json"))

IMG = {}
for e in man:
    sizes = sorted(int(k[4:]) for k in e["files"] if k.startswith("webp"))
    IMG[e["name"]] = [e["w"], e["h"], sizes]
json.dump(IMG, open("content/images.json", "w"), separators=(",", ":"))

def picture(key, alt, sizes, lazy=True, cls=""):
    if key.startswith("uploads/"):
        return f'<img class="{cls}" src="{E(key)}" alt="{E(alt)}" loading="lazy" decoding="async">'
    w, h, ws = IMG[key]
    srcset = ", ".join(f"assets/img/{key}-{x}.webp {min(x, w)}w" for x in ws)
    load = ' loading="lazy" decoding="async"' if lazy else ' fetchpriority="high"'
    return (f'<picture><source type="image/webp" srcset="{srcset}" sizes="{sizes}">'
            f'<img{" class=" + chr(34) + cls + chr(34) if cls else ""} src="assets/img/{key}.jpg" width="{w}" height="{h}" alt="{E(alt)}"{load}></picture>')

money = lambda p: (data["settings"].get("currency", "") + f"{float(p):,.0f}") if str(p).strip().replace(".", "", 1).isdigit() else str(p)

def card(it):
    return (f'<article class="card" data-reveal><div class="card__img">{picture(it["image"], it["name"], "(min-width:1000px) 30vw, (min-width:640px) 45vw, 92vw")}</div>'
            f'<div class="card__body"><h3>{E(it["name"])}</h3><p>{E(it["desc"])}</p>'
            f'<button class="card__add" type="button" data-add="{E(it["id"])}">Add to order <span aria-hidden="true">+</span></button></div></article>')

def menu_item(it):
    price = f'<span class="mi__price">{E(money(it["price"]))}</span>' if str(it.get("price", "")).strip() else ""
    tag = f'<span class="tag">{E(it["tag"])}</span>' if it.get("tag") else ""
    sold = "" if it.get("available", True) else '<span class="tag tag--out">Sold out today</span>'
    btn = (f'<button class="mi__add" type="button" data-add="{E(it["id"])}" aria-label="Add {E(it["name"])} to your order">Add <span aria-hidden="true">+</span></button>'
           if it.get("available", True) else "")
    return (f'<li class="mi{"" if it.get("available", True) else " is-out"}" data-cat="{E(it["category"])}">'
            f'<div class="mi__row"><h3 class="mi__name">{E(it["name"])}</h3><span class="mi__dots" aria-hidden="true"></span>{price}</div>'
            f'<p class="mi__desc">{E(it["desc"])}</p><div class="mi__foot">{tag}{sold}{btn}</div></li>')

# Gallery: (kind, key, caption). kind "img" uses assets/img/<key>*, kind "video" uses assets/video/<key>.mp4 + assets/img/<key>-poster.jpg
GALLERY = [
    ("video", "loop-arrival", "Pulling up under the string lights"),
    ("img", "facade", "The front of Latitude at night"),
    ("img", "tacos", "Tacos with lettuce, cheddar and fresh salsa"),
    ("video", "loop-seafood-boil", "Seafood boil, packed to go"),
    ("img", "curry-shrimp", "Curry shrimp with white rice and cabbage salad"),
    ("img", "blue-cocktail", "A frozen blue cocktail on the bar"),
    ("video", "loop-latitude-wall", "The glowing Latitude Bar & Grill wall"),
    ("img", "steamed-fish", "Steamed fish with okra, carrots and peppers"),
    ("img", "taco-spread", "A table spread of tacos, guac, sour cream and drinks"),
    ("img", "wray-nephew", "Wray & Nephew White Overproof Rum, poured over ice"),
    ("video", "loop-quesadillas", "Quesadillas, golden and crispy"),
    ("img", "shrimp-pasta", "Creamy shrimp penne"),
    ("img", "wings", "Sticky glazed wings"),
    ("img", "sign-dine-in", "Dine in and take out, delivery available"),
    ("img", "hennessy", "Hennessy VS with cups of ice"),
    ("img", "pizza", "Two loaded pizzas"),
    ("video", "loop-the-bar", "Behind the bar"),
    ("img", "jerk-chicken-plate", "Chicken with rice and peas and slaw"),
    ("img", "omelette-pancakes", "Omelette with mini pancakes and syrup"),
    ("img", "frozen-cocktail", "A frozen chocolate cocktail"),
    ("img", "shrimp-corn-plate", "Shrimp with corn, potato and fresh tomato"),
    ("img", "stew-plate", "Saucy chicken with rice and peas"),
    ("img", "bar-night", "A glass at the bar with the big screen behind"),
    ("img", "fish-pot", "Whole fish cooking in the pot"),
    ("img", "fried-plate", "A golden fried plate with fresh salad"),
    ("video", "loop-lounge-room", "The Lounge Room"),
    ("img", "bar-shelf", "The bar shelf, the big screen and the beer cooler"),
]

def tile(i, g):
    kind, key, cap = g
    if kind == "img":
        w, h, ws = IMG[key]
        inner = picture(key, cap, "(min-width:1100px) 25vw, (min-width:700px) 33vw, 50vw")
        full = f"assets/img/{key}-{ws[-1]}.webp"
        return (f'<li><button class="tile" type="button" data-i="{i}" data-kind="img" data-full="{full}" data-fallback="assets/img/{key}.jpg" '
                f'data-cap="{E(cap)}" aria-label="Open photo: {E(cap)}">{inner}</button></li>')
    from PIL import Image
    pw, ph = Image.open(f"assets/img/{key}-poster.jpg").size
    return (f'<li><button class="tile tile--video" type="button" data-i="{i}" data-kind="video" data-full="assets/video/{key}.mp4" '
            f'data-poster="assets/img/{key}-poster.jpg" data-cap="{E(cap)}" aria-label="Play video: {E(cap)}">'
            f'<video muted loop playsinline preload="none" width="{pw}" height="{ph}" poster="assets/img/{key}-poster.jpg" data-src="assets/video/{key}.mp4" aria-hidden="true"></video>'
            f'<img class="tile__poster" src="assets/img/{key}-poster.jpg" width="{pw}" height="{ph}" alt="{E(cap)}" loading="lazy" decoding="async">'
            f'<span class="tile__play" aria-hidden="true"></span></button></li>')

def special(s):
    return f'<li><span class="sp__day">{E(s["day"])}</span><strong>{E(s["title"])}</strong><span class="sp__desc">{E(s["desc"])}</span></li>'

items = data["items"]
# Categories are {"name", "menu"}: menu is "food", "bar" or "soft" (soft drinks). Plain names (older files) get a guessed
# menu, the same guess the site, the server and the dashboard make.
def guess(n):
    if re.search(r"\b(sodas?|soft|juices?|waters?|malts?|energy|coconut|smoothies?|teas?|coffees?)\b", n, re.I): return "soft"
    return "bar" if re.search(r"bar|drink|rum|beer|wine|whisk|vodka|gin|liqueur|cocktail|stout|spirit", n, re.I) else "food"
cats = [c if isinstance(c, dict) and c.get("menu") in ("food", "bar", "soft") else {"name": c["name"] if isinstance(c, dict) else c, "menu": guess(c["name"] if isinstance(c, dict) else c)} for c in data["categories"]]
cats_of = lambda m: [c["name"] for c in cats if c["menu"] == m and any(i["category"] == c["name"] for i in items)]

def drink(it):
    ok = it.get("available", True)
    price = f'<span class="di__price">{E(money(it["price"]))}</span>' if str(it.get("price", "")).strip() else ""
    desc = f'<span class="di__desc">{E(it["desc"])}</span>' if it.get("desc") else ""
    btn = (f'<button class="di__add" type="button" data-add="{E(it["id"])}" aria-label="Add {E(it["name"])} to your order"><span aria-hidden="true">+</span></button>'
           if ok else '<span class="tag tag--out">Sold out</span>')
    return f'<li class="di{"" if ok else " is-out"}"><div class="di__main"><span class="di__name">{E(it["name"])}</span>{desc}</div>{price}{btn}</li>'

# Each drink category can have a photo (picked in the dashboard). It sits at the top of the group, under the group's name.
cat_img = {c["name"]: c.get("image", "") for c in cats}
DSIZES = "(min-width:1240px) 380px, (min-width:1130px) 31vw, (min-width:700px) 46vw, 92vw"
def dgroup(c):
    key = cat_img.get(c) or ""
    ph = picture(key, "", DSIZES) if key in IMG or key.startswith("uploads/") else ""
    head = f'<div class="dgroup__head">{ph}<h3 class="dgroup__title">{E(c)}</h3></div>' if ph else f'<h3 class="dgroup__title">{E(c)}</h3>'
    return f'<div class="dgroup{" has-img" if ph else ""}">{head}<ul>' + "".join(drink(i) for i in items if i["category"] == c) + "</ul></div>"

def drinks(m):
    return "".join(dgroup(c) for c in cats_of(m)) or '<p class="dempty">Ask us on WhatsApp what\'s cold today.</p>'

blocks = {
    "cards": "".join(card(it) for it in [i for i in items if i.get("featured") and i.get("image") and i.get("available", True)][:6]),
    "menu": "".join(menu_item(it) for c in cats_of("food") for it in items if it["category"] == c),
    "chips": '<button type="button" class="chip is-on" data-cat="" aria-pressed="true">All</button>' + "".join(
        f'<button type="button" class="chip" data-cat="{E(c)}" aria-pressed="false">{E(c)}</button>' for c in cats_of("food")),
    "bar": drinks("bar"),
    "soft": drinks("soft"),
    "drinksphoto": picture("bar-full", "The bar at Latitude: the big screen showing Happy Hour every Tuesday, the bottle shelf and the ice-cold coolers", "(min-width:1280px) 1200px, 94vw"),
    "specials": "".join(special(s) for s in data["specials"] if s.get("on")),
    "gallery": "".join(tile(i, g) for i, g in enumerate(GALLERY)),
}
page = open("index.html").read()
for k, v in blocks.items():
    page, n = re.subn(rf"(<!--{k}:start-->).*?(<!--{k}:end-->)", lambda m: m.group(1) + v + m.group(2), page, flags=re.S)
    assert n == 1, f"marker {k} not found in index.html"
open("index.html", "w").write(page)

js = open("js/main.js").read()
js, n1 = re.subn(r"/\*data:start\*/.*?/\*data:end\*/", lambda m: "/*data:start*/" + json.dumps(data, separators=(",", ":"), ensure_ascii=False) + "/*data:end*/", js, flags=re.S)
js, n2 = re.subn(r"/\*img:start\*/.*?/\*img:end\*/", lambda m: "/*img:start*/" + json.dumps(IMG, separators=(",", ":")) + "/*img:end*/", js, flags=re.S)
assert n1 == 1 and n2 == 1, "data/img markers not found in js/main.js"
open("js/main.js", "w").write(js)
print("built:", {k: len(v) for k, v in blocks.items()}, "images:", len(IMG))
