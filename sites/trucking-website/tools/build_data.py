# usage: python3 tools/build_data.py   (run from the site folder)
# Rewrites the DATA block at the top of js/main.js from content/business.json.
# Edit business.json (prices, phone, WhatsApp, hours, trucks) and re-run this,
# or edit the DATA block in js/main.js directly.
import json, re
b = json.load(open("content/business.json", encoding="utf-8"))
data = {
    "name": b["name"], "country": b["country"], "serviceArea": b["service_area"], "timezone": b["timezone"],
    "address": b["address"], "mapQuery": b["map_query"], "phone": b["phone"], "whatsapp": b["whatsapp"], "email": b["email"],
    "hours": b["hours"], "currency": b["currency"], "socials": b["socials"],
    "categories": ["Tippers", "Tractor Heads", "Refrigerated", "Cargo", "Mixers"],
    "catalog": [{k: c[k] for k in ("id", "name", "desc", "price", "category", "tag", "image", "specs")} for c in b["catalog"]],
}
block = ("/* DATA:START (generated from content/business.json by tools/build_data.py; you can also edit it here) */\n"
         "const DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n/* DATA:END */")
js = open("js/main.js", encoding="utf-8").read()
js = re.sub(r"/\* DATA:START.*?/\* DATA:END \*/", lambda m: block, js, count=1, flags=re.S)
open("js/main.js", "w", encoding="utf-8").write(js)
print("DATA block updated:", len(data["catalog"]), "trucks")
