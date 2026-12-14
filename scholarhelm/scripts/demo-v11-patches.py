# V11 (owner, 14 December 2026): see docs/design/V11-OWNER-PROMPT.md.
# Words: "A smarter school journey for Jamaica", "Powered by Steven Scale Solutions".
rep("v11 tagline on Who are you", '<p class="brand-foot">A Smarter School Journey for Jamaica<br><span>Powered by Steven Scale Solutions &amp; SynFurnTech</span></p>',
    '<p class="brand-foot">A smarter school journey for Jamaica<br><span>Powered by Steven Scale Solutions</span></p>')
rep("v11 tagline on sign in", '<p class="brand-foot">ScholarHelm JA · Learn · Track · Achieve<br><span>Powered by Steven Scale Solutions &amp; SynFurnTech</span></p>',
    '<p class="brand-foot">A smarter school journey for Jamaica<br><span>Powered by Steven Scale Solutions</span></p>')
rep("v11 hero line", 'authHero("ScholarHelm JA", "Learn · Track · Achieve")', 'authHero("ScholarHelm JA", "A smarter school journey for Jamaica")')
_n = html.count("S Automation")
if _n < 5: fail("[v11] S Automation count %d" % _n)
html = html.replace("S Automation", "Assistant"); log.append("v11 S Automation -> Assistant (%d)" % _n)
if "SynFurnTech" in html: fail("[v11] SynFurnTech still present")
# The greeting is plain and centred: no picture behind it.
rep("v11 plain greeting", 'return `<div class="home-hero hs-${sc.slot}">${sc.svg}<span class="hh-date">',
    'return `<div class="home-hero x11-hero"><span class="hh-date">', count=2)
